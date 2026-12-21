const MiB = 1024 * 1024;
const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

export function check(condition, code = 'unavailable') {
    if (!condition) throw Object.assign(new Error(code), { code });
}

export function json(bytes) {
    return JSON.parse(decoder.decode(bytes));
}

async function verify(bytes, hash) {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    check(Array.from(digest, b => b.toString(16).padStart(2, '0')).join('') === hash);
}

async function bounded(stream, limit) {
    const reader = stream.getReader();
    const chunks = [];
    let size = 0;
    try {
        while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            size += value.byteLength;
            check(size <= limit);
            chunks.push(value);
        }
    } catch (error) {
        reader.cancel().catch(() => {});
        throw error;
    }
    const bytes = new Uint8Array(size);
    let cursor = 0;
    for (const chunk of chunks) {
        bytes.set(chunk, cursor);
        cursor += chunk.length;
    }
    return bytes;
}

// Intervals are half-open throughout the index, inclusive on the HTTP wire.
async function request(url, limit, interval) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    try {
        const headers = {};
        if (interval) headers.Range = 'bytes=' + interval.start + '-' + (interval.end - 1);
        const response = await fetch(url, {
            headers, signal: controller.signal, redirect: 'error', credentials: 'omit',
            referrerPolicy: 'no-referrer', cache: 'no-store',
        });
        check(response.status !== 429 && response.status !== 403, 'throttled');
        if (interval) {
            const { start, end, total } = interval;
            check(response.status === 206);
            check(response.headers.get('Content-Range') === 'bytes ' + start + '-' + (end - 1) + '/' + total);
            const length = response.headers.get('Content-Length');
            check(length === null || length === String(limit));
            check(!response.headers.has('Content-Encoding'));
        } else check(response.status === 200);
        const bytes = await bounded(response.body, limit);
        if (interval) check(bytes.length === limit);
        return bytes;
    } finally {
        // Also cancels an ignored range (HTTP 200) without reading its body.
        controller.abort();
        clearTimeout(timer);
    }
}

const files = ['dir.gz', 'positions.gz', 'hotdir.gz', 'hot.gz', 'and.gz', 'ids.gz', 'textdir.gz', 'text.gz'];

export class Store {
    static async open(previous) {
        const pointer = json(await request(new URL('search-manifest.json', import.meta.url), 4096));
        const url = new URL(pointer.manifest);
        check(url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === '127.0.0.1'));
        check(!url.search && !url.hash && !url.username && !url.password);
        if (previous?.url.href === url.href && previous.hash === pointer.sha256) return previous;
        const contents = await request(url, 4 * MiB);
        await verify(contents, pointer.sha256);
        const m = json(contents);
        check(m.schema === 1 && Number.isSafeInteger(m.rows) && m.rows > 0 && m.rows <= 2000000);
        check(/^[a-zA-Z0-9_-]+$/.test(m.release) && url.pathname.endsWith('/' + m.release + '/manifest.json'));
        for (const name of files) {
            const f = m.files[name];
            check(Number.isSafeInteger(f.bytes) && f.bytes >= 0 && /^[0-9a-f]{64}$/.test(f.sha256));
        }
        for (const cuts of [m.idcuts, m.textcuts]) check(cuts.length === Math.ceil(m.rows / 512) + 1);
        return new Store(url, pointer.sha256, m);
    }

    constructor(url, hash, manifest) {
        this.url = url;
        this.hash = hash;
        this.manifest = manifest;
        this.cache = new Map();
        this.inflight = new Map();
        this.size = 0;
    }

    // A Store and its decoded-block LRU belong to exactly one verified release.
    async read(name, start, end, ahead) {
        const key = [name, start, end].join('/');
        if (this.cache.has(key)) {
            const hit = this.cache.get(key);
            this.cache.delete(key);
            this.cache.set(key, hit);
            return hit;
        }
        // Nearby results often share one ID block and one text directory.
        if (this.inflight.has(key)) return this.inflight.get(key);
        const pending = this.decode(key, name, start, end, ahead);
        this.inflight.set(key, pending);
        try {
            return await pending;
        } finally {
            this.inflight.delete(key);
        }
    }

    async decode(key, name, start, end, ahead) {
        const { bytes: total, sha256 } = this.manifest.files[name];
        const whole = start === undefined;
        const limit = whole ? total : end - start;
        check(limit > 0 && limit <= 8 * MiB);
        if (!whole) check(Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end <= total);
        // A broad query can touch hundreds of adjacent gzip members. Keep
        // one small lookahead window per query term, decoding members singly.
        let data;
        const url = new URL(name, this.url);
        if (ahead) {
            if (!ahead.bytes || start < ahead.start || end > ahead.end) {
                const stop = ahead.stop;
                check(Number.isSafeInteger(stop) && stop >= end && stop <= total && stop - start <= 8 * MiB);
                ahead.bytes = await request(url, stop - start, { start, end: stop, total });
                ahead.start = start;
                ahead.end = stop;
            }
            data = ahead.bytes.subarray(start - ahead.start, end - ahead.start);
        } else {
            data = await request(url, limit, whole ? null : { start, end, total });
        }
        if (whole) {
            check(data.length === total);
            await verify(data, sha256);
        }
        const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'));
        const decoded = await bounded(stream, 8 * MiB);
        while (this.size + decoded.length > 12 * MiB) {
            const oldest = this.cache.keys().next().value;
            this.size -= this.cache.get(oldest).length;
            this.cache.delete(oldest);
        }
        this.cache.set(key, decoded);
        this.size += decoded.length;
        return decoded;
    }
}

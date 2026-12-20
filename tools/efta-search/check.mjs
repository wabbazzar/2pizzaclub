// node tools/efta-search/check.mjs [build directory [https://CDN/release/]]
// With no arguments the entire check runs offline on the synthetic fixture.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { createReadStream, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkJourney } from './journey.mjs';
import { fixture } from './fixture.mjs';

const { chromium, webkit } = createRequire(import.meta.url)('playwright');
const journey = process.argv.includes('--journey');
const [, , out, hosted] = process.argv.filter(arg => arg !== '--journey');
if (journey) assert(out, 'Pass the reviewed build directory to --journey');
const release = out && join(out, 'release');
const sample = !out && fixture();
const manifest = out ? readFileSync(join(release, 'manifest.json')) : sample.get('manifest.json');
const m = JSON.parse(manifest);
const oracle = out && JSON.parse(execFileSync('python3', [
    '-B', fileURLToPath(new URL('./oracle.py', import.meta.url)), out,
], { maxBuffer: 32 * 1024 * 1024 }));

// Instrument only the served test copy. Observe actual worker offsets without
// shipping an API that sends all matches to the UI for broad searches.
const audit = `
const send = self.postMessage.bind(self);
const groups = Matches.prototype.groups;
const request = self.fetch.bind(self);
let hits = [], sizes = {}, calls = 0;
Matches.prototype.groups = async function* (row) {
    for await (const keys of groups.call(this, row)) {
        if (!row && this.words.join(' ') !== 'and') {
            for (const key of keys) hits.push(key);
        }
        yield keys;
    }
};
self.fetch = async (url, options) => {
    const response = await request(url, options);
    const file = new URL(url).pathname.split('/').pop();
    if (file !== 'search-manifest.json') calls++;
    const n = Number(response.headers.get('Content-Length'));
    sizes[file] = (sizes[file] || 0) + n;
    return response;
};
self.postMessage = payload => {
    if (payload.value) payload.value.audit = { hits, sizes, calls };
    send(payload);
    hits = [];
    sizes = {};
    calls = 0;
};
`;

let fault, pointer;
function local(pathname) {
    const file = pathname.split('/').pop();
    if (file === 'test') return ['text/html', '<!doctype html><title>Archive check</title>'];
    if (file === 'search-manifest.json') return ['application/json', JSON.stringify(pointer)];
    if (journey && /^\/efta\/(?:[a-z-]+\.(?:css|js|json))?$/.test(pathname)) {
        const name = file || 'index.html';
        const types = { js: 'text/javascript', css: 'text/css', json: 'application/json', html: 'text/html' };
        try {
            return [types[name.split('.').pop()], readFileSync(new URL('../../efta/' + name, import.meta.url))];
        } catch {
            return;
        }
    }
    if (['record-search.js', 'record-worker.js', 'record-store.js', 'unicode61.js'].includes(file)) {
        const src = readFileSync(new URL('../../efta/' + file, import.meta.url), 'utf8');
        return ['text/javascript', src + (file === 'record-worker.js' ? audit : '')];
    }
}

async function serve(handler) {
    const server = createServer(handler);
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    return server;
}

const site = await serve((req, res) => {
    if (!pointer && req.url === '/efta/search-manifest.json') return res.writeHead(404).end();
    const resource = local(req.url);
    if (!resource) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': resource[0] }).end(resource[1]);
});
const origin = hosted ? 'https://2pizzaclub.com' : 'http://127.0.0.1:' + site.address().port;
const cdn = await serve((req, res) => {
    const name = req.url.split('/').pop();
    const size = name === 'manifest.json' ? manifest.length : m.files[name]?.bytes;
    if (!size || req.url !== '/' + m.release + '/' + name) return res.writeHead(404).end();
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Content-Encoding');
    res.setHeader('Access-Control-Allow-Headers', 'Range');
    if (req.method === 'OPTIONS') return res.writeHead(204).end();
    const range = /^bytes=(\d+)-(\d+)$/.exec(req.headers.range);
    let start = 0, end = size - 1;
    if (range) {
        start = Number(range[1]);
        end = Number(range[2]);
        if (start > end || end >= size) return res.writeHead(416).end();
        if (typeof fault === 'number') return res.writeHead(fault).end();
        if (fault === 'ignored') {
            res.writeHead(200, { 'Content-Length': size });
            res.flushHeaders(); // An ignored range must fail before consuming the pack.
            return;
        }
        if (fault !== 'hidden') {
            const total = size + Number(fault === 'total');
            const from = start + Number(fault === 'offset');
            res.setHeader('Content-Range', 'bytes ' + from + '-' + end + '/' + total);
        }
        if (fault === 'short') end--;
    } else if (!['manifest.json', 'dir.gz', 'hotdir.gz'].includes(name)) {
        return res.writeHead(400).end();
    }
    res.writeHead(range ? 206 : 200, { 'Content-Length': end - start + 1 });
    if (out) return createReadStream(join(release, name), { start, end }).pipe(res);
    const bytes = Buffer.from(sample.get(name).subarray(start, end + 1));
    if (range && fault === 'corrupt') bytes[0] ^= 1;
    res.end(bytes);
});
const base = hosted ? hosted.replace(/\/$/, '') : 'http://127.0.0.1:' + cdn.address().port + '/' + m.release;
pointer = { manifest: base + '/manifest.json', sha256: createHash('sha256').update(manifest).digest('hex') };

async function verify(engine) {
    const browser = await engine.launch();
    const name = engine.name();
    try {
        const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true });
        if (journey) {
            return await checkJourney({ page, name, origin, pointer, oracle, hosted });
        }
        const unexpected = [];
        page.on('pageerror', e => unexpected.push(e.message));
        page.on('request', req => {
            const url = new URL(req.url());
            if (url.search || ![origin, new URL(base).origin].includes(url.origin)) unexpected.push(req.url());
        });
        if (hosted) {
            // Simulate the Pages origin so CloudFront sees production CORS.
            await page.context().route(origin + '/efta/**', route => {
                const [contentType, body] = local(new URL(route.request().url()).pathname);
                return route.fulfill({ contentType, body });
            });
        }
        await page.goto(origin + '/efta/test');
        await page.evaluate(async () => {
            const { RecordSearch } = await import('./record-search.js');
            window.client = new RecordSearch();
        });
        const reset = () => page.evaluate(() => client.cancel());
        const search = (query, forms = false) => page.evaluate(
            args => client.search(args.query, { forms: args.forms }).catch(e => ({ error: e.code || e.name })),
            { query, forms });
        const passage = (row, i = 0) => page.evaluate(([r, n]) => client.passage(r, n), [row, i]);
        if (!out) {
            for (const value of [403, 429, 404, 'hidden', 'offset', 'total', 'short', 'ignored', 'corrupt']) {
                await reset();
                fault = value;
                const result = await search('pizza');
                assert.equal(result.error, [403, 429].includes(value) ? 'throttled' : 'unavailable', String(value));
                fault = null;
                assert.equal((await search('pizza')).count, 11);
            }
            await reset();
            assert.equal((await search('...')).error, 'empty');
            assert.equal((await search('a '.repeat(33))).error, 'tooLong');
            assert.equal(await page.evaluate(async () => {
                const pending = client.search('pizza').catch(e => e.name);
                client.cancel();
                return pending;
            }), 'AbortError');
            const exact = await search('"GRAPE    sóda"');
            assert.equal(exact.count, 9);
            assert.equal((await passage(1)).match, 'grape soda');
            assert.equal((await passage(1, 1)).field, 'alternate');
            assert.equal((await search('pizza')).count, 11);
            assert.equal((await passage(1)).before, '<b>');
            assert.equal((await passage(1, 1)).match, 'Pizza');
            assert.equal((await page.evaluate(() => client.page(2))).results[0].row, 11);
            assert.equal((await search('pizza', true)).count, 12);
            assert.equal((await search('pizza')).count, 11);
            // A previously cached client stays on its release until a new search.
            const active = pointer;
            pointer = null;
            assert.equal((await page.evaluate(() => client.page(2))).results[0].row, 11);
            assert.equal((await search('pizza')).error, 'unavailable');
            pointer = { ...active, sha256: '0'.repeat(64) };
            assert.equal((await search('pizza')).error, 'unavailable');
            pointer = active;
            assert.equal((await search('pizza pizza')).count, 1);
            assert.equal((await search('pizza and grape soda')).count, 9);
            assert.equal((await search('and')).count, 9);
            assert.equal((await search('b')).count, 1);
            assert.equal((await search('de\u0301position')).count, 1);
            assert.equal((await search('before after')).count, 0);
            assert.equal((await search('house-oversight 028536')).results[0].page, 42);
            assert.equal((await search('empty 001')).count, 1);
            const empty = await passage(13);
            assert.equal(empty.field, 'id');
            assert(empty.idOnly);
            console.log(name, 'fixture OK, rejected 403 429 404 hidden offset total short ignored corrupt, retries OK');
        } else {
            let totalRequests = 0;
            for (const [i, answer] of oracle.answers.entries()) {
                await reset(); // cold-cache byte budget for every case
                const { query, forms, first, hits, count } = answer;
                const result = await search(query, forms);
                assert.equal(result.error, undefined, query + ' ' + result.error);
                assert.equal(result.count, count, query);
                assert.deepEqual(result.results.map(r => [r.row, r.id, r.dataset]), first, query);
                assert.deepEqual(result.audit.hits, hits, query);
                const { sizes } = result.audit;
                const bytes = ['positions.gz', 'hot.gz', 'and.gz', 'ids.gz']
                    .reduce((n, file) => n + (sizes[file] || 0), 0);
                assert(!sizes['text.gz'] && !sizes['textdir.gz']);
                if (i < 5) {
                    assert(bytes > 0 && bytes <= (i < 4 ? 150000 : 1000000), query + ' ' + bytes);
                    assert(sizes['dir.gz'] > 0 && sizes['hotdir.gz'] > 0);
                }
                let excerptBytes = 0, excerptCalls = 0;
                const calls = result.audit.calls;
                if (count) {
                    const excerpt = await passage(first[0][0]);
                    assert(excerpt.match.length > 0);
                    excerptCalls = excerpt.audit.calls;
                    excerptBytes = Object.values(excerpt.audit.sizes).reduce((a, b) => a + b, 0);
                }
                totalRequests += calls + excerptCalls;
                console.log(JSON.stringify({ name, query, forms, count, calls, excerptCalls, occurrences: hits.length, bytes,
                    setup: sizes['dir.gz'] + sizes['hotdir.gz'] + sizes['manifest.json'], excerptBytes }));
            }
            if (!hosted) {
                const result = await search('and');
                assert.equal(result.count, oracle.common);
                console.log(name, 'and requests', result.audit.calls);
            }
            console.log(name, 'suite requests', totalRequests);
            console.log(name, '20 exact and 3 unions OK', hosted ? 'hosted' : 'and=' + oracle.common);
        }
        assert.deepEqual(unexpected, []);
    } finally {
        await browser.close();
    }
}

try {
    for (const engine of [chromium, webkit]) await verify(engine);
} finally {
    for (const server of [site, cdn]) {
        server.close();
        server.closeAllConnections();
    }
}

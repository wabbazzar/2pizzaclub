import { check, json, Store } from './record-store.js';
import { folds } from './unicode61.js';

const fields = ['id', 'body', 'alternate'];
// Exact safe integers: 21 row bits, two field bits, 25 token-offset bits.
const ROW = 2 ** 27;
const FIELD = 2 ** 25;
const variants = new Map([
    ['pizza', ['pizza', 'pizzas']],
    ['rothschild', ['rothschild', 'rothschilds']],
    ['jerky', ['jerky', 'jerkys', 'jerkies']],
]);

function fold(cp) {
    if (cp < 128) {
        if (cp >= 65 && cp <= 90) return cp + 32;
        return (cp >= 48 && cp <= 57) || (cp >= 97 && cp <= 122) ? cp : null;
    }
    let lo = 0, hi = folds.length / 2;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (folds[mid * 2] < cp) lo = mid + 1;
        else hi = mid;
    }
    const delta = folds[lo * 2 + 1];
    return typeof delta === 'number' ? cp + delta : delta;
}

function tokenize(text) {
    const tokens = [];
    let i = 0, start = 0, word = '';
    for (const char of text) {
        const cp = fold(char.codePointAt(0));
        if (cp === null) {
            if (word) tokens.push({ word, start, end: i });
            word = '';
        } else if (cp !== false) {
            if (!word) start = i;
            word += String.fromCodePoint(cp);
        }
        i += char.length;
    }
    if (word) tokens.push({ word, start, end: i });
    return tokens;
}

function compare(a, b) {
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
        if (a[i] !== b[i]) return a[i] - b[i];
    }
    return a.length - b.length;
}

async function directory(store) {
    const data = await store.read('dir.gz');
    const view = new DataView(data.buffer);
    const entries = [];
    for (let i = 0; i < data.length;) {
        const offset = Number(view.getBigUint64(i, true));
        const length = view.getUint32(i + 8, true);
        entries.push({ offset, key: data.subarray(i + 12, i + 12 + length) });
        i += length + 12;
        check(i <= data.length);
    }
    check(entries[0].offset === 0 && entries.at(-1).offset === store.manifest.files['positions.gz'].bytes);
    return { entries, hot: json(await store.read('hotdir.gz')) };
}

function cursor(data) {
    let i = 0;
    function number() {
        let result = 0;
        for (let scale = 1; scale <= 128 ** 4; scale *= 128) {
            check(i < data.length);
            const byte = data[i++];
            result += (byte & 127) * scale;
            if (byte < 128) return result;
        }
        check(false);
    }
    return {
        number,
        more: () => i < data.length,
        slice() {
            const length = number();
            check(length > 0 && i + length <= data.length);
            const start = i;
            i += length;
            return data.subarray(start, i);
        },
    };
}

async function posting(store, word) {
    const { entries, hot } = store.directory;
    if (word === 'and') return { file: 'and.gz', cuts: store.manifest.cuts };
    if (Object.hasOwn(hot, word)) return { file: 'hot.gz', cuts: hot[word] };
    const target = new TextEncoder().encode(word);
    let lo = 0, hi = entries.length - 1;
    while (lo + 1 < hi) {
        const mid = (lo + hi) >> 1;
        if (compare(entries[mid].key, target) <= 0) lo = mid;
        else hi = mid;
    }
    const reader = cursor(await store.read('positions.gz', entries[lo].offset, entries[lo + 1].offset));
    while (reader.more()) {
        const key = reader.slice(), data = reader.slice();
        if (!compare(key, target)) return { data };
    }
    return { data: new Uint8Array() };
}

// Align every word to the prospective phrase start. Subtracting within a
// field prevents matches crossing IDs, fields, or extraction separator gaps.
function intersect(data, index, anchors, rows) {
    const reader = cursor(data);
    const output = new Float64Array(Math.min(data.length, anchors?.length ?? Infinity));
    let row = 0, col = 0, pos = 0, count = 0, k = 0, previous = 0;
    while (reader.more()) {
        const code = reader.number();
        if (code % 2) pos += Math.floor(code / 2);
        else {
            row += Math.floor(code / 6);
            col = (code / 2) % 3;
            pos = reader.number();
        }
        const key = row * ROW + col * FIELD + pos;
        check(row > 0 && row <= rows && pos < FIELD && key > previous);
        previous = key;
        if (pos < index) continue;
        const start = key - index;
        if (anchors) {
            while (k < anchors.length && anchors[k] < start) k++;
            if (k === anchors.length) break;
            if (anchors[k] !== start) continue;
        }
        output[count++] = start;
    }
    return output.slice(0, count);
}

async function chunk(store, file, cuts, n, ahead, relevant) {
    check(cuts[n + 1] >= cuts[n]);
    if (cuts[n] === cuts[n + 1]) return new Uint8Array();
    if (ahead) {
        let end = n + 1;
        while (end + 1 < cuts.length && cuts[end + 1] - cuts[n] <= 256 * 1024 &&
               (!relevant || relevant.has(end))) end++;
        ahead.stop = cuts[end];
    }
    return store.read(file, cuts[n], cuts[n + 1], ahead);
}

// Choose one continuous excerpt around a verified hit. A paragraph or a
// statement line often stands on its own. Fall back to a short word window.
function snippet(text, tokens, offset, length, matchesAt) {
    const start = tokens[offset].start, end = tokens[offset + length - 1].end;
    let left = Math.max(0, Math.min(start - 85, text.length - 200));
    let right = Math.min(text.length, Math.max(end + 115, 200));
    const before = text.slice(left, start);
    const after = text.slice(end, right);
    const lineStart = left + before.lastIndexOf('\n') + 1;
    const lineEnd = end + after.split('\n', 1)[0].length;
    if (/\$[\d,.]+\s*$/.test(text.slice(lineStart, lineEnd))) {
        left = lineStart;
        right = lineEnd;
    } else {
        const paragraph = /\r?\n[ \t]*\r?\n/;
        const from = start - before.split(paragraph).at(-1).length;
        const to = end + after.split(paragraph, 1)[0].length;
        if (to - from >= 24) {
            left = from;
            right = to;
        }
    }
    // Stop at an attachment or signature delimiter following the match.
    const footer = text.slice(end, right).search(/<\?xml\b|\n(?:--\s*\n|[*_=-]{8})/i);
    if (footer >= 0) right = end + footer;
    const prefix = text.slice(left, start);
    const parts = [left && text[left - 1] !== '\n' ? '…' + prefix.replace(/^\S*\s+/, '') : prefix];
    let cursor = start;
    for (let i = offset; i < tokens.length && tokens[i].start < right; i++) {
        if (!matchesAt(i)) continue;
        const stop = tokens[i + length - 1].end;
        if (stop > right) break;
        if (i !== offset) parts.push(text.slice(cursor, tokens[i].start));
        parts.push(text.slice(tokens[i].start, stop));
        cursor = stop;
        i += length - 1;
    }
    const suffix = text.slice(cursor, right);
    parts.push(right < text.length && text[right] !== '\n' && footer < 0
        ? suffix.replace(/\s+\S*$/, '') + '…' : suffix);
    return parts;
}

class Matches {
    constructor(store, words, forms) {
        this.store = store;
        this.words = words;
        this.forms = forms && words.length === 1 && variants.get(words[0]);
        this.counts = new Uint32Array(store.manifest.rows + 1);
    }

    async prepare() {
        const { store, words, forms } = this;
        store.directory ??= await directory(store);
        const ordinary = [];
        this.frequent = [];
        this.anchors = null;
        for (const [i, word] of (forms || words).entries()) {
            const part = await posting(store, word);
            if (part.data) ordinary.push({ ...part, index: forms ? 0 : i });
            else this.frequent.push({ ...part, index: i });
        }
        const { rows } = store.manifest;
        if (forms) {
            // All supported variants have ordinary postings in schema 1.
            check(!this.frequent.length);
            const lists = ordinary.map(p => intersect(p.data, 0, null, rows));
            const union = new Float64Array(lists.reduce((n, list) => n + list.length, 0));
            let i = 0;
            for (const list of lists) {
                union.set(list, i);
                i += list.length;
            }
            this.anchors = union.sort();
        } else {
            ordinary.sort((a, b) => a.data.length - b.data.length);
            for (const part of ordinary) {
                this.anchors = intersect(part.data, part.index, this.anchors, rows);
                if (!this.anchors.length) return;
            }
        }
    }

    // Sparse terms limit which frequent-word blocks to read. A broad query
    // streams all blocks, retaining only per-row counts between blocks.
    async *groups(onlyRow) {
        const { rows } = this.store.manifest;
        if (!this.frequent.length) {
            yield this.anchors;
            return;
        }
        const windows = new Map();
        const relevant = this.anchors && new Set();
        if (relevant) {
            for (const key of this.anchors) relevant.add(Math.floor(key / (4096 * ROW)));
        }
        if (!onlyRow) {
            for (const { cuts } of this.frequent) windows.set(cuts, {});
        }
        let start = 0;
        const first = onlyRow ? Math.floor(onlyRow / 4096) : 0;
        const last = onlyRow ? first : Math.floor(rows / 4096);
        for (let n = first; n <= last; n++) {
            let keys = null;
            if (this.anchors) {
                while (start < this.anchors.length && this.anchors[start] < n * 4096 * ROW) start++;
                const lo = start;
                while (start < this.anchors.length && this.anchors[start] < (n + 1) * 4096 * ROW) start++;
                if (start === lo) continue;
                keys = this.anchors.subarray(lo, start);
            }
            for (const { file, cuts, index } of this.frequent) {
                const data = await chunk(this.store, file, cuts, n, windows.get(cuts), relevant);
                keys = intersect(data, index, keys, rows);
                if (!keys.length) break;
            }
            yield keys;
        }
    }

    async run() {
        await this.prepare();
        this.count = 0;
        for await (const keys of this.groups()) {
            for (const key of keys) {
                if (!this.counts[Math.floor(key / ROW)]++) this.count++;
            }
        }
    }

    async record(row) {
        const n = Math.floor((row - 1) / 512);
        const block = json(await chunk(this.store, 'ids.gz', this.store.manifest.idcuts, n));
        const [id, dataset, page, volume = null] = block[(row - 1) % 512];
        check(typeof id === 'string' && typeof dataset === 'string' && (page === null || Number.isInteger(page)));
        return { row, id, dataset, page, volume, occurrences: this.counts[row] };
    }

    async page(requested) {
        const page = Math.max(1, Math.min(requested, Math.ceil(this.count / 10)));
        const results = [];
        let skip = (page - 1) * 10;
        for (let row = 1; row < this.counts.length && results.length < 10; row++) {
            if (this.counts[row] && skip-- <= 0) results.push(this.record(row));
        }
        const plurals = this.words.length === 1 ? variants.get(this.words[0])?.slice(1) : undefined;
        return { count: this.count, page, results: await Promise.all(results), plurals, release: this.store.manifest.release };
    }

    async passage(row, occurrence, preview = false) {
        check(Number.isInteger(occurrence) && occurrence >= 0 && occurrence < this.counts[row]);
        let skip = occurrence;
        for await (const keys of this.groups(row)) {
            for (const key of keys) {
                if (Math.floor(key / ROW) !== row || skip-- > 0) continue;
                const col = Math.floor(key % ROW / FIELD);
                const pos = key % FIELD;
                const record = await this.record(row);
                const blocks = await this.textBlocks(row);
                const { text, offset, variant } = col === 0 ?
                    { text: record.id, offset: pos, variant: 0 } : await this.context(blocks, col, pos);
                const tokens = tokenize(text);
                const matchesAt = index => this.words.every((word, i) => {
                    const actual = tokens[index + i]?.word;
                    return this.forms ? this.forms.includes(actual) : word === actual;
                });
                check(matchesAt(offset));
                const start = tokens[offset].start, end = tokens[offset + this.words.length - 1].end;
                const match = text.slice(start, end);
                if (col === 0) {
                    // A hit in the identifier needs an opening excerpt, if the release has text.
                    const limit = preview ? 200 : 1800;
                    let opening = '';
                    for (const block of blocks) {
                        if (block[1] !== blocks[0][1] || block[2] !== blocks[0][2] || opening.length >= limit) break;
                        opening += await this.blockText(block);
                    }
                    return {
                        ...record, occurrence, field: 'id', variant, idOnly: !blocks.length,
                        before: text.slice(0, start), match, after: text.slice(end),
                        opening: opening.length > limit ? opening.slice(0, limit).replace(/\s+\S*$/, '') + '…' : opening,
                    };
                }
                if (preview) {
                    return { field: fields[col], parts: snippet(text, tokens, offset, this.words.length, matchesAt) };
                }
                return {
                    ...record, occurrence, field: fields[col], variant,
                    before: (start > 800 ? '…' : '') + text.slice(Math.max(0, start - 800), start),
                    match,
                    after: text.slice(end, end + 1200) + (end + 1200 < text.length ? '…' : ''),
                };
            }
        }
        check(false);
    }

    async textBlocks(row) {
        const { store } = this;
        const n = Math.floor((row - 1) / 512);
        const blocks = json(await chunk(store, 'textdir.gz', store.manifest.textcuts, n));
        return blocks.filter(([r]) => r === row);
    }

    async blockText([, , , , , lo, hi]) {
        const data = await this.store.read('text.gz', lo, hi);
        return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(data);
    }

    async context(blocks, col, position) {
        const first = blocks.findIndex(([, c, , start, end]) =>
            c === col && start <= position && position < end);
        check(first >= 0);
        const [, , variant, start] = blocks[first];
        let text = '', end = start;
        for (let i = first; end < position + this.words.length; i++) {
            const [, c, v, a, b] = blocks[i];
            check(c === col && v === variant && a === end && b > a);
            text += await this.blockText(blocks[i]);
            end = b;
        }
        return { text, variant, offset: position - start };
    }
}

let store, matches;
self.onmessage = async ({ data }) => {
    try {
        if (data.type === 'search') {
            matches = null;
            check(data.query.length <= 512, 'tooLong');
            const words = tokenize(data.query).map(t => t.word);
            check(words.length && !data.query.includes('\0'), 'empty');
            check(words.length <= 32, 'tooLong');
            store = await Store.open(store);
            matches = new Matches(store, words, data.forms);
            await matches.run();
        }
        if (data.type === 'previews') {
            const value = await Promise.all(data.rows.map(row => matches.passage(row, 0, true).catch(() => null)));
            self.postMessage({ value });
            return;
        }
        const value = data.type === 'passage' ?
            await matches.passage(data.row, data.occurrence) : await matches.page(data.page);
        self.postMessage({ value });
    } catch (error) {
        const code = typeof error.code === 'string' ? error.code : 'unavailable';
        self.postMessage({ error: navigator.onLine ? code : 'offline' });
    }
};

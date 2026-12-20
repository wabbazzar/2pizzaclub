// Tiny deterministic schema-1 release for offline browser tests.
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';

function number(value) {
    const bytes = [];
    while (value >= 128) {
        bytes.push((value & 127) | 128);
        value >>>= 7;
    }
    return Buffer.from([...bytes, value]);
}

function list(events) {
    const values = [];
    let row = 0, col = -1, pos = 0;
    for (const [r, c, p] of events) {
        if (row === r && col === c) values.push(number(2 * (p - pos) + 1));
        else values.push(number(6 * (r - row) + 2 * c), number(p));
        row = r;
        col = c;
        pos = p;
    }
    return Buffer.concat(values);
}

export function fixture() {
    const files = new Map();
    const ids = [], blocks = [], text = [], terms = new Map();
    const docs = [
        ['EFTA02647479', 'grape soda', '<b>Pizza and grape soda. Pizza!</b>'],
        ...Array.from({ length: 8 }, (_, n) => ['SAMPLE' + n, 'pizza and grape soda']),
        ['HOUSE_OVERSIGHT_028536', 'pizza pizza'],
        ['FINAL', 'pizza'],
        ['PLURAL', 'pizzas'],
        ['EMPTY_001'],
        ['ACCENT', 'Dépôsition, déjà vu'],
        ['BOUNDARY', '', 'before', 'after'],
    ];
    let offset = 0;
    for (const [index, doc] of docs.entries()) {
        const row = index + 1;
        ids.push([doc[0], index === 9 ? 'HouseOversightEstate' : 'dataset_11', index === 9 ? 42 : null, index === 9 ? '001' : null]);
        let pos = 0;
        for (const [field, value] of doc.entries()) {
            const col = Math.min(2, field);
            pos = field > 2 ? pos + 1 : 0;
            const pieces = value === 'grape soda' ? ['grape ', 'soda'] : [value];
            for (const part of pieces) {
                if (!part) continue;
                const start = pos;
                for (const [token] of part.matchAll(/[\p{L}0-9]+/gu)) {
                    const word = token.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
                    if (!terms.has(word)) terms.set(word, []);
                    terms.get(word).push([row, col, pos++]);
                }
                if (!col) continue;
                const bytes = gzipSync(part);
                text.push(bytes);
                blocks.push([row, col, Math.max(0, field - 2), start, pos, offset, offset + bytes.length]);
                offset += bytes.length;
            }
        }
    }
    files.set('text.gz', Buffer.concat(text));
    files.set('textdir.gz', gzipSync(JSON.stringify(blocks)));
    files.set('ids.gz', gzipSync(JSON.stringify(ids)));
    const cuts = name => [0, files.get(name).length];
    for (const [term, name] of [['and', 'and.gz'], ['b', 'hot.gz']]) {
        files.set(name, gzipSync(list(terms.get(term))));
        terms.delete(term);
    }
    files.set('hotdir.gz', gzipSync(JSON.stringify({ b: cuts('hot.gz') })));
    const sorted = [...terms.keys()].sort();
    const packed = Buffer.concat(sorted.flatMap(term => {
        const word = Buffer.from(term), data = list(terms.get(term));
        return [number(word.length), word, number(data.length), data];
    }));
    files.set('positions.gz', gzipSync(packed));
    const first = Buffer.from(sorted[0]);
    const dir = Buffer.alloc(24 + first.length);
    dir.writeUInt32LE(first.length, 8);
    first.copy(dir, 12);
    dir.writeBigUInt64LE(BigInt(files.get('positions.gz').length), 12 + first.length);
    files.set('dir.gz', gzipSync(dir));
    const manifest = {
        schema: 1, release: 'fixture-v1', rows: docs.length,
        files: Object.fromEntries([...files].map(([name, data]) => [
            name, { bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') },
        ])),
        idcuts: cuts('ids.gz'), cuts: cuts('and.gz'), textcuts: cuts('textdir.gz'),
    };
    files.set('manifest.json', Buffer.from(JSON.stringify(manifest)));
    return files;
}

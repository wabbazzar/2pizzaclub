"""Replay benchmark losses and count residual masks without printing records."""
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
import json
from pathlib import Path
import sqlite3
import sys

from export import ADDRESS, BOUNDARY, CUE, EMAIL, NUMBER, ROWS, SENTENCE, TOKENIZER
from export import mask_address, readonly, review


def scan(args):
    path, start = args
    db = readonly(path)
    stats = Counter()
    rows = db.execute('select id,body,alternate from documents where rowid between ? and ?',
                      (start, start + 4095))
    home = str(Path.home())
    for key, body, alternate in rows:
        stats['rows'] += 1
        if '/' in key or '\\' in key or '@' in key:
            stats['unexpected_key'] += 1
        for text in [body or ''] + (alternate or '').split(BOUNDARY):
            if home in text or '/mnt/vault/' in text:
                stats['internal_paths'] += 1
            if BOUNDARY.strip() in text:
                stats['unexpected_separator'] += 1
            if '@' in text and EMAIL.search(text):
                stats['email'] += 1
            if CUE.search(text):
                stats['identity'] += 1
            if NUMBER.search(text):
                stats['number'] += 1
            if ADDRESS.search(text):
                stats['address'] += 1
    db.close()
    return stats


def mask_passages(text):
    return ''.join('[redacted]' if CUE.search(piece) else piece
                   for piece in SENTENCE.split(text)) if CUE.search(text) else text


def mask_email(text):
    while '@' in text and EMAIL.search(text):
        text = EMAIL.sub('[redacted]', text)
    return text


def explain(args):
    # Limit replay to lost IDs. Each successive SQLite index contains the
    # records still matching after all preceding transformations.
    path, query, lost = args
    if not lost:
        return {}
    source = readonly(path)
    docs = {row: source.execute('select body,alternate from documents where rowid=?',
                                (row,)).fetchone() for row in lost}
    source.close()
    stats = {}
    stages = [('identity', mask_passages), ('email', mask_email),
              ('number', lambda t: NUMBER.sub('[redacted]', t)),
              ('address', lambda t: ADDRESS.sub(mask_address, t)),
              ('repeat', lambda t: review(t, Counter()))]
    for name, mask in stages:
        db = sqlite3.connect(':memory:')
        db.execute(f"create virtual table idx using fts5(body,alternate,tokenize='{TOKENIZER}')")
        for row, (body, alt) in docs.items():
            docs[row] = mask(body or ''), BOUNDARY.join(mask(v) for v in (alt or '').split(BOUNDARY))
        db.executemany('insert into idx(rowid,body,alternate) values(?,?,?)',
                       ((row, *values) for row, values in docs.items()))
        keep = {d for d, in db.execute('select rowid from idx where idx match ?', ('"'+query+'"',))}
        db.close()
        stats[name] = len(docs) - len(keep)
        docs = {k: v for k, v in docs.items() if k in keep}
        if not docs:
            break
    if docs:
        raise ValueError('unexplained record loss', query, len(docs))
    return stats


def main(snap, out):
    root = snap/'research'
    queries = json.loads((root/'queries.json').read_bytes())
    before = json.loads((root/'answers.json').read_bytes())
    after = json.loads((out/'answers.json').read_bytes())
    jobs = []
    for q, raw, current in zip(queries, before, after, strict=True):
        original = {p >> 27 for p in raw}
        reviewed = {p >> 27 for p in current}
        if reviewed - original:
            raise ValueError('unexpected records', q)
        jobs.append((snap/'search.sqlite3', q, original - reviewed))
    with ProcessPoolExecutor(14) as pool:
        explanations = dict(zip(queries, pool.map(explain, jobs), strict=True))
        print('Lost records', json.dumps(explanations), flush=True)
        stats = Counter()
        for result in pool.map(scan, [(out/'public.sqlite3', i) for i in range(1, ROWS + 1, 4096)]):
            stats.update(result)
        print('Reviewed fields', json.dumps(stats), flush=True)
        if stats != {'rows': ROWS}:
            raise ValueError('unexpected coverage or residual detector hits')


if __name__ == '__main__':
    main(*(Path(arg).resolve() for arg in sys.argv[1:]))

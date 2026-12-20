"""Verify the private 2026-12-20 baseline. Only aggregate results go to stdout."""
import argparse
import csv
import hashlib
import json
import os
from pathlib import Path
import re
import sqlite3
import sys

HERE = Path(__file__).resolve().parent
REVISION = "3ae22f4d6aa0993093e95d7e46b45ac2c780c7a0"
TOKENIZER = "unicode61 remove_diacritics 2"
FORMS = {"pizza": ["pizza", "pizzas"], "rothschild": ["rothschild", "rothschilds"],
         "jerky": ["jerky", "jerkys", "jerkies"]}


def check(ok, label):
    if not ok:
        raise ValueError(label)


def read(path):
    return json.loads(path.read_bytes())


def key(value):
    return re.sub(r'(_djvu|\.pdf)$', '', value.replace('\\', '/').split('/')[-1], flags=re.I)


def verify_file(path, digest):
    with path.open('rb') as stream:
        check(hashlib.file_digest(stream, 'sha256').hexdigest() == digest, f"SHA256 {path.name}")


def sources(root, volumes):
    import duckdb
    check(duckdb.__version__ == '2.0.1', 'Use DuckDB 2.0.1')
    hashes = {name: sha for sha, name in (line.split() for line in (HERE / 'inputs.sha256').read_text().splitlines())}
    local = set()
    digest = hashlib.sha256()
    with (root.parent / 'corpus.jsonl').open('rb') as stream:
        for line in stream:
            digest.update(line)
            local.add(key(json.loads(line)['id']))
    check(digest.hexdigest() == hashes.pop('../corpus.jsonl'), 'SHA256 corpus.jsonl')
    check(len(local) == 1051405, 'local IDs')
    for i in range(1, 13):
        name = f'../../raw/estate/pdfs/{i:03}.pdf'
        if not volumes:
            hashes.pop(name, None)
        else:
            check(name in hashes, f'missing PDF hash {i}')
    for name, sha in hashes.items():
        verify_file(root / name, sha)
    paths = []
    for item in read(root / 'sources/files.json'):
        path = root / 'sources' / Path(item['path']).name
        verify_file(path, item['lfs']['oid'])
        paths.append(str(path))
    check(len(set(paths)) == 18, 'supplement file count')
    print(f'SHA256 verified {len(hashes)+1} snapshot inputs and {len(paths)} LFS files', flush=True)
    with duckdb.connect(config={'threads': 2}) as raw:
        raw.read_parquet(paths, union_by_name=True).create_view('supplement')
        result = raw.execute("""SELECT file_key FROM supplement
            WHERE regexp_full_match(dataset, 'DataSet[0-9]+|HouseOversightEstate|IMAGES[0-9]+')""")
        extra = set()
        while rows := result.fetchmany(10000):
            extra.update(key(name) for name, in rows)
    new = len(extra - local)
    print(f'local={len(local)} supplement={len(extra)} new={new}', flush=True)
    check((len(extra), new) == (1417671, 366287), 'supplement IDs')
    local.update(extra)
    return local


def site_ids(site, indexed):
    refs = set()
    for page in read(site / 'findings.json')['pages']:
        for row in page['rows']:
            if row.get('doc_id'):
                refs.add(row['doc_id'])
            refs.update(row.get('sample_doc_ids') or [])
            refs.update(s['doc_id'] for s in row.get('samples') or [])
    for group in read(site / 'crossref.json')['page']['groups']:
        for row in group['rows']:
            refs.update(s['bates'] for s in row['sources'])
    messages = read(site / 'messages.json')
    refs.update(m['doc_id'] for m in messages['imessages'])
    refs.update(m['id'] for t in messages['threads'] for m in t['messages'])
    files = {p.stem for p in (site / 'docs').glob('*.json')}
    curated = refs & files
    check(sorted(curated) == read(site / 'document-ids.json'), 'stale document index')
    check(refs - files == set(read(site / 'catalog.json')['missing']) == {'EFTA02156437'}, 'missing excerpt list')
    check((len(curated), len(files)) == (8260, 10094), 'site counts')
    check({key(k) for k in refs | files} <= indexed, 'missing site IDs')
    print(f'curated={len(curated)} references={len(refs)} excerpts={len(files)} missing_from_snapshot=0')


def coverage(root, db, ids):
    pages = set()
    for volume in range(1, 13):
        with (root / f'house-{volume:03}.jsonl').open() as stream:
            for n, line in enumerate(stream, 1):
                page = json.loads(line)
                check((page['volume'], page['page']) == (f'{volume:03}', n), 'House page order')
                pages.add((page['volume'], n, page['id']))
    check(pages == set(db.execute('SELECT volume,page,id FROM house_pages')), 'page mappings')
    house = {k for _, _, k in pages}
    check(len(house) == len(pages) == 23124, 'House count')
    print(f'House={len(house)} new={len(house - ids)}')
    ids.update(house)
    indexed = {k for k, in db.execute('SELECT id FROM documents')}
    check(ids == indexed, f'ID differences missing={len(ids-indexed)} unexpected={len(indexed-ids)}')
    site_ids(Path('efta'), indexed)
    counts = db.execute("""SELECT count(*),sum(body<>'' OR coalesce(alternate,'')<>''),count(alternate)
                           FROM documents""").fetchone()
    print(f'records={counts[0]} text={counts[1]} empty={counts[0]-counts[1]} alternate={counts[2]}')
    check(counts == (1437923, 1437713, 1008181), 'coverage')
    check(dict(db.execute('SELECT * FROM metadata'))['revision'] == REVISION, 'revision')


def phrase(db, query):
    db.execute('DELETE FROM q')
    db.execute('INSERT INTO q VALUES(?)', (query,))
    terms = [t for t, in db.execute('SELECT term FROM tokens ORDER BY offset')]
    # FTS5 MATCH determines record IDs. Independently intersect vocabulary positions
    # in the same column. Restrict common words to matching rows inside SQLite.
    db.execute('DELETE FROM hits')
    db.execute('INSERT INTO hits SELECT rowid FROM idx WHERE idx MATCH ?', ('"' + query.replace('"', '""') + '"',))
    hits = {d for d, in db.execute('SELECT doc FROM hits')}
    starts = None
    for i, term in enumerate(terms):
        rows = db.execute('SELECT doc,col,offset FROM vocab WHERE term=? AND doc IN hits', (term,))
        positions = {(d, c, p-i) for d, c, p in rows}
        starts = positions if starts is None else starts & positions
    starts = starts or set()
    check(hits == {d for d, _, _ in starts}, 'MATCH vs positions')
    return starts


def setup(db):
    db.executescript(f"""
        CREATE VIRTUAL TABLE temp.q USING fts5(t, tokenize='{TOKENIZER}');
        CREATE VIRTUAL TABLE temp.tokens USING fts5vocab(q,instance);
        CREATE VIRTUAL TABLE temp.vocab USING fts5vocab(main,idx,instance);
        CREATE TEMP TABLE hits(doc INTEGER PRIMARY KEY);
    """)


def codes(positions):
    # Snapshot research/reference.py uses 25 bits for offsets and two for field.
    return sorted((d << 27) + (('id','body','alternate').index(c) << 25) + p for d,c,p in positions)


def benchmark(root, db):
    setup(db)
    queries = read(root / 'queries.json')
    answers = read(root / 'answers.json')
    forms = read(root / 'forms.json')
    with (root / 'benchmarks.csv').open() as stream:
        cases = list(csv.DictReader(stream))
    check(len(queries) == 20 and forms.keys() == FORMS.keys(), 'benchmark suite')
    for q, answer, case in zip(queries, answers, cases, strict=True):
        data = phrase(db, q)
        rows = {d for d, _, _ in data}
        check(q == case['Query'] and len(rows) == int(case['Exact IDs']), f'{q} count')
        check(codes(data) == answer and len(data) == int(case['Occurrences across indexed fields']), f'{q} positions')
        if q == 'grape soda':
            ids = set(db.execute('SELECT id,dataset FROM documents WHERE rowid IN hits'))
            check(('EFTA02647479', 'dataset_11') in ids, 'DS11 example')
        print(f'{q!r} records={len(rows)} starts={len(data)}')
        if q in forms:
            form = forms[q]
            check(form['terms'] == FORMS[q], 'variant terms')
            for term in FORMS[q][1:]:
                data.update(phrase(db, term))
            count = len({d for d, _, _ in data})
            check(count == form['records'] == int(case['IDs with explicit variants']), f'{q} union')
            check(codes(data) == form['positions'], f'{q} variant positions')
            print(f'{q!r} variants={count} starts={len(data)}')


def fixture():
    with sqlite3.connect(':memory:') as db:
        db.execute(f"CREATE VIRTUAL TABLE idx USING fts5(id,body,alternate,tokenize='{TOKENIZER}')")
        data = read(HERE / 'reference-fixture.json')
        db.executemany('INSERT INTO idx VALUES(?,?,?)', data['rows'])
        setup(db)
        for q, expected in data['cases'].items():
            check(sorted(phrase(db, q)) == sorted(map(tuple, expected)), q)
        print(f"fixture cases={len(data['cases'])}")


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('snapshot', nargs='?', type=Path)
    cli.add_argument('--volumes', action='store_true', help='also check the 12 source PDFs')
    args = cli.parse_args()
    if args.snapshot is None:
        if args.volumes:
            cli.error('--volumes requires a snapshot')
        fixture()
    else:
        try:
            import duckdb
        except ImportError:
            os.execvp('uv', ['uv', 'run', '--offline', '--no-project', '--with', 'duckdb==2.0.1', 'python', '-B', *sys.argv])
        fixture()
        root = args.snapshot.resolve()
        ids = sources(root, args.volumes)
        with sqlite3.connect((root / 'search.sqlite3').as_uri() + '?mode=ro&immutable=1', uri=True) as db:
            coverage(root, db, ids)
            benchmark(root / 'research', db)

"""Build the 20 December 2026 archive search release outside the web root."""
import argparse
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
import ctypes as ct
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import sqlite3
import struct
import subprocess
import tempfile
import time
import zlib

ROWS = 1437923
WITH_TEXT = 1437713
SOURCE = '3ae22f4d6aa0993093e95d7e46b45ac2c780c7a0'
BOUNDARY = '\nvariantboundary\n'
TOKENIZER = 'unicode61 remove_diacritics 2'
HERE = Path(__file__).resolve().parent

# Mask complete passages containing identity cues. Never infer omitted text or join extractions.
# A visible token prevents an exact phrase from spanning a removed contact.
CUE = re.compile(r'\b(?:victim[s]?|witness(?:es)?|complainants?|minor (?:child|girl|boy)|'
                 r'jane doe|john doe|date of birth|d\.?o\.?b\.?|social security|ssn|'
                 r'home address|residential address|resides? at|lives? at|passport (?:no|number))\b', re.I)
EMAIL = re.compile(r'(?<![\w.+%-])[\w.+%\-\']+\s*@\s*[\w.-]+')
NUMBER = re.compile(r'(?<!\d)(?:\+?1[ .-]?)?(?:\(\s*)?\d{3}\s*\)?[ .-]*\d{3}[ .-]*\d{4}(?!\d)'
                    r'|(?<!\d)\d{3}[ .-]?\d{2}[ .-]?\d{4}(?!\d)'
                    r'|\+\d(?:[ .()-]*\d){7,14}(?!\d)')
# Keep the street searchable after removing building and unit identifiers.
# Explicit residential identity cues above still suppress the entire passage.
ADDRESS = re.compile(r'\b\d{1,6}[a-z]?([ \t]+(?:[\w.-]+[ \t]+){1,5}?'
                     r'(?:st(?:reet)?|avenue|ave|boulevard|blvd|road|rd|drive|dr|lane|ln|'
                     r'court|ct|place|pl|terrace|highway|hwy|parkway|pkwy|way)\b)'
                     r'((?:[., \t]*(?:(?:apartment|apt|unit|suite|ste|floor|fl|building|bldg)'
                     r'\.?[ \t]+#?|#)[ \t]*[\w-]+)*)', re.I)
SENTENCE = re.compile(r'(\n|(?<=[!?])[ \t]+|(?<=[a-z]{4}\.)[ \t]+(?=[A-Z]))')


def mask_address(match):
    street = re.sub(r'\b\d+[a-z]?\b', '[redacted]', match[1], flags=re.I)
    return '[redacted]' + street + (' [redacted]' if match[2] else '')


def review(text, stats):
    # Substituting a number or contact can expose a word boundary and
    # reveal an identity cue. Reapply the complete pass until stable.
    while True:
        masked = review_once(text, stats)
        if masked == text:
            return masked
        text = masked


def review_once(text, stats):
    if not text:
        return text
    if CUE.search(text):
        pieces = SENTENCE.split(text)
        for i in range(0, len(pieces), 2):
            if CUE.search(pieces[i]):
                pieces[i] = '[redacted]'
                stats['identity_passages'] += 1
        text = ''.join(pieces)
    # Adjacent contacts and malformed URL escapes can expose another
    # match after substitution. Iterate until no further changes remain.
    while True:
        if '@' in text:
            text, count = EMAIL.subn('[redacted]', text)
            stats['emails'] += count
            if count:
                continue
        text, count = NUMBER.subn('[redacted]', text)
        stats['numbers'] += count
        text, count = ADDRESS.subn(mask_address, text)
        stats['addresses'] += count
        if not count:
            return text


def readonly(path):
    db = sqlite3.connect(path.as_uri() + '?mode=ro&immutable=1', uri=True)
    db.execute('pragma mmap_size=17179869184')
    return db


def batch(args):
    path, start = args
    db = readonly(path)
    stats = Counter()
    result = []
    for row, key, source, body, alt in db.execute(
            'select rowid,* from documents where rowid between ? and ? order by rowid',
            (start, start + 1023)):
        primary = review(body, stats)
        secondary = BOUNDARY.join(review(v, stats) for v in alt.split(BOUNDARY)) if alt else alt
        stats['changed'] += (primary, secondary) != (body, alt)
        stats['with_text'] += bool(primary or secondary)
        stats['rows'] += 1
        result.append((row, key, source, primary, secondary))
    db.close()
    return result, stats


def reviewed(snap, out):
    # Avoid millions of random seeks if the input is on a spinning disk.
    # Keep this private copy only during the review transaction.
    with tempfile.TemporaryDirectory(dir=out) as temp:
        source = Path(temp) / 'source.sqlite3'
        shutil.copyfile(snap/'search.sqlite3', source)
        build_reviewed(source, out)


def build_reviewed(source, out):
    raw = readonly(source)
    if dict(raw.execute('select * from metadata'))['revision'] != SOURCE:
        raise ValueError('unexpected supplemental revision')
    path = out / 'public.sqlite3'
    tmp = out / 'reviewing.sqlite3'
    if path.exists() or tmp.exists():
        raise FileExistsError('Use a fresh private build directory')
    stats = Counter()
    start = time.monotonic()
    with ProcessPoolExecutor(19) as pool:
        jobs = pool.map(batch, ((source, n) for n in range(1, ROWS + 1, 1024)))
        db = sqlite3.connect(tmp)
        db.executescript(f"""
            pragma journal_mode=off;
            pragma synchronous=off;
            pragma cache_size=-524288;
            create table documents(id text primary key,dataset text,body text,alternate text);
            create virtual table idx using fts5(id,body,alternate,content=documents,
                                                tokenize='{TOKENIZER}');
            create table metadata(name text primary key,value text);
            create table house_pages(volume text,page integer,id text,primary key(volume,page));
            create index by_page_id on house_pages(id);
        """)
        db.executemany('insert into house_pages values(?,?,?)', raw.execute('select * from house_pages'))
        db.executemany('insert into metadata values(?,?)', raw.execute('select * from metadata'))
        for rows, counts in jobs:
            db.executemany('insert into documents(rowid,id,dataset,body,alternate) values(?,?,?,?,?)', rows)
            stats.update(counts)
            if stats['rows'] % 131072 == 0:
                print(stats['rows'], round(time.monotonic() - start, 1), flush=True)
    if stats['rows'] != ROWS or stats['with_text'] != WITH_TEXT:
        raise ValueError(stats)
    print(stats, round(time.monotonic() - start, 1), flush=True)
    (out / 'review.json').write_text(json.dumps(stats))
    db.commit()
    db.execute("insert into idx(idx) values('rebuild')")
    db.commit()
    db.close()
    tmp.rename(path)
    print('Reviewed database ready', round(time.monotonic() - start, 1), flush=True)


def compile_codec(out):
    # Use a system SQLite development header, or the copy bundled on Ice.
    header = Path('/usr/local/lib/node_modules/@covibes/zeroshot/node_modules/'
                  'better-sqlite3/deps/sqlite3')
    subprocess.run(['g++', '-std=c++17', '-O3', '-fPIC', '-shared', '-idirafter', header,
                    HERE/'codec.cpp', '-l:libsqlite3.so.0', '-o', out/'codec.so'], check=True)


def initialize(out):
    global codec, db, pages
    path = out / 'public.sqlite3'
    codec = ct.CDLL(str(out/'codec.so'))
    codec.initialize.restype = codec.scan.restype = codec.finished.restype = None
    codec.split.restype = ct.POINTER(ct.c_int)
    codec.initialize(os.fsencode(path))
    db = readonly(path)
    # Only unambiguous page references, never infer page from identifier.
    pages = {k: (p, v) for k, p, v in db.execute('select id,page,volume from house_pages')}


def chunks(text):
    size = ct.c_int()
    ptr = codec.split(text, len(text), ct.byref(size))
    offsets = ptr[:size.value]
    for i in range(0, len(offsets) - 2, 2):
        a, start, b, end = offsets[i:i + 4]
        yield start, end, text[a:b]


def documents(start):
    return db.execute('select rowid,* from documents where rowid between ? and ? order by rowid',
                      (start, start + 511))


def fields(body, alternate):
    for col, field in enumerate((body, alternate), 1):
        if not field:
            continue
        origin = 0
        for variant, value in enumerate(field.split(BOUNDARY)):
            end = 0
            if value:
                for start, end, data in chunks(value.encode()):
                    yield col, variant, origin + start, origin + end, data
            origin += end + 1  # FTS indexes the private separator as one token


def gzip(data):
    return zlib.compress(data, 5, wbits=31)


def packed(value):
    return gzip(json.dumps(value, separators=(',', ':')).encode())


def text_block(start):
    entries, ids, data = [], [], bytearray()
    for row, key, source, body, alt in documents(start):
        ids.append([key, source, *pages.get(key, (None, None))])
        for col, variant, first, end, text in fields(body, alt):
            lo = len(data)
            data.extend(gzip(text))
            entries.append([row, col, variant, first, end, lo, len(data)])
    return ids, entries, data


def text_pack(pool, release):
    idcuts, textcuts = [0], [0]
    with (release/'ids.gz').open('xb') as ids, (release/'textdir.gz').open('xb') as offsets, \
            (release/'text.gz').open('xb') as text:
        for labels, entries, data in pool.map(text_block, range(1, ROWS + 1, 512)):
            for entry in entries:
                entry[-2] += text.tell()
                entry[-1] += text.tell()
            text.write(data)
            ids.write(packed(labels))
            offsets.write(packed(entries))
            idcuts.append(ids.tell())
            textcuts.append(offsets.tell())
    return {'idcuts': idcuts, 'textcuts': textcuts}


BUCKETS = ROWS // 4096 + 1
LETTERS = [b''] + [bytes([x]) for x in b'0123456789abcdefghijklmnopqrstuvwxyz'] + [b'{', b'\xff']
SHARDS = list(zip(LETTERS, LETTERS[1:]))


def postings(args):
    out, bounds = args
    codec.scan(*bounds)
    head, data, size, n = ct.c_void_p(), ct.c_void_p(), ct.c_int(), ct.c_int()
    path = out / ('shard-' + bounds[0].hex())
    entries = []
    with path.open('xb') as f:
        while kind := codec.encode(ct.byref(data), ct.byref(size), ct.byref(head), ct.byref(n)):
            key = ct.string_at(head, n.value)
            if kind == 1:
                block = gzip(ct.string_at(data, size.value))
                entries.append((key, len(block)))
                f.write(block)
            else:
                sizes = []
                for i in range(BUCKETS):
                    length = codec.slice(i, ct.byref(data))
                    block = gzip(ct.string_at(data, length)) if length else b''
                    f.write(block)
                    sizes.append(len(block))
                entries.append((key, sizes))
    return path, entries


def position_pack(pool, out, release):
    directory = bytearray()
    hot = {}
    with (release/'positions.gz').open('xb') as cold, (release/'and.gz').open('xb') as common, \
            (release/'hot.gz').open('xb') as frequent:
        for path, entries in pool.map(postings, [(out, bounds) for bounds in SHARDS]):
            with path.open('rb') as f:
                for key, size in entries:
                    if isinstance(size, int):
                        directory.extend(struct.pack('<QI', cold.tell(), len(key)) + key)
                        cold.write(f.read(size))
                    else:
                        dest = common if key == b'and' else frequent
                        cuts = [dest.tell()]
                        for n in size:
                            dest.write(f.read(n))
                            cuts.append(dest.tell())
                        hot[key.decode()] = cuts
            path.unlink()
        directory.extend(struct.pack('<QI', cold.tell(), 0))
    (release/'dir.gz').write_bytes(gzip(directory))
    cuts = hot.pop('and')
    (release/'hotdir.gz').write_bytes(packed(hot))
    return {'cuts': cuts}


def decode(stream, lo, hi):
    if hi <= lo:
        raise ValueError('empty range')
    stream.seek(lo)
    dec = zlib.decompressobj(31)
    raw = dec.decompress(stream.read(hi-lo))
    if not dec.eof or dec.unused_data or stream.tell() != hi:
        raise ValueError('incomplete or misaligned member')
    return raw


def check_text(args):
    release, block, ids, offsets = args
    with (release/'ids.gz').open('rb') as f:
        labels = json.loads(decode(f, *ids))
    with (release/'textdir.gz').open('rb') as f:
        index = decode(f, *offsets)
    entries = iter(json.loads(index))
    count = chunks_checked = maximum = tokens = boundaries = 0
    first = last = None
    with (release/'text.gz').open('rb') as f:
        for row, key, source, body, alt in documents(block * 512 + 1):
            if labels[count] != [key, source, *pages.get(key, (None, None))] or row != block*512 + count + 1:
                raise ValueError('ID mismatch', row)
            count += 1
            boundaries += (alt or '').count(BOUNDARY)
            # Count ID tokens independently. The private separator is the
            # sole difference between public positions and FTS offsets.
            tokens += sum(end-start for start, end, _ in chunks(key.encode()))
            for col, variant, start, end, expected in fields(body, alt):
                tokens += end - start
                *meta, lo, hi = next(entries)
                if first is None:
                    first = lo
                if last is not None and lo != last:
                    raise ValueError('misaligned text block')
                if meta != [row, col, variant, start, end] or decode(f, lo, hi) != expected:
                    raise ValueError('passage mismatch', row)
                last = hi
                maximum = max(maximum, hi-lo, len(expected))
                chunks_checked += 1
    if count != len(labels) or next(entries, None) is not None:
        raise ValueError('extra entries')
    return first, last, count, chunks_checked, maximum, len(index), tokens, boundaries


def directory(release, cuts):
    raw = zlib.decompress((release/'dir.gz').read_bytes(), 31)
    cold, i = [], 0
    while i < len(raw):
        lo, n = struct.unpack_from('<QI', raw, i)
        i += 12
        cold.append((raw[i:i+n], lo))
        i += n
    if i != len(raw) or cold[0][1] or cold[-1] != (b'', (release/'positions.gz').stat().st_size):
        raise ValueError('invalid position directory')
    blocks = {}
    for (key, lo), (following, hi) in zip(cold, cold[1:]):
        if not key or (following and key >= following):
            raise ValueError('invalid block key')
        blocks[key] = [('positions.gz', lo, hi, -1)]
    hot = json.loads(zlib.decompress((release/'hotdir.gz').read_bytes(), 31))
    if 'and' in hot:
        raise ValueError('duplicate frequent key')
    hot['and'] = cuts
    last = {'hot.gz': 0, 'and.gz': 0}
    for name, offsets in hot.items():
        path = 'and.gz' if name == 'and' else 'hot.gz'
        key = name.encode()
        if key in blocks or len(offsets) != BUCKETS + 1 or offsets[0] != last[path]:
            raise ValueError('invalid hot term directory')
        last[path] = offsets[-1]
        blocks[key] = [(path, lo, hi, i) for i, (lo, hi) in
                       enumerate(zip(offsets, offsets[1:])) if hi != lo]
        if not blocks[key]:
            raise ValueError('empty hot term')
    if any((release/name).stat().st_size != size for name, size in last.items()):
        raise ValueError('trailing bytes')
    return sorted(blocks.items())


def check_positions(args):
    release, bounds, blocks = args
    codec.scan(*bounds)
    count = hot = cold = 0
    terms = ct.c_int()
    streams = {name: (release/name).open('rb') for name in ('positions.gz', 'and.gz', 'hot.gz')}
    for key, parts in blocks:
        if parts[0][3] >= 0:
            terms.value += 1
        for path, lo, hi, index in parts:
            data = decode(streams[path], lo, hi)
            count += codec.verify(key, len(key), data, len(data), index, ct.byref(terms))
            if index >= 0:
                hot = max(hot, len(data))
            else:
                cold = max(cold, len(data))
    codec.finished()
    for f in streams.values():
        f.close()
    return terms.value, count, hot, cold


def verify(pool, release, manifest):
    blocks = directory(release, manifest['cuts'])
    jobs = [(release, (lo, hi), [(k, v) for k, v in blocks if lo <= k < hi]) for lo, hi in SHARDS]
    checks = pool.map(check_positions, jobs)
    ids, text = manifest['idcuts'], manifest['textcuts']
    for cuts, name in [(ids, 'ids.gz'), (text, 'textdir.gz')]:
        if len(cuts) != (ROWS+511)//512 + 1 or cuts[0] or cuts[-1] != (release/name).stat().st_size:
            raise ValueError('cut count or length mismatch')
    jobs = [(release, i, ids[i:i+2], text[i:i+2]) for i in range(len(ids)-1)]
    rows = chunks_checked = maxtext = maxdir = offset = tokens = boundaries = 0
    for first, last, n, count, size, index, words, gaps in pool.map(check_text, jobs):
        tokens += words
        boundaries += gaps
        if count:
            if first != offset:
                raise ValueError('text pack gap or overlap')
            offset = last
        rows += n
        chunks_checked += count
        maxtext = max(maxtext, size)
        maxdir = max(maxdir, index)
    if rows != ROWS or offset != (release/'text.gz').stat().st_size:
        raise ValueError('missing rows or trailing text')
    terms, positions, hot, cold = zip(*checks)
    maxima = dict(hot=max(hot), positions=max(cold), text=maxtext, textdir=maxdir)
    if sum(positions) != tokens or max(maxima.values()) > 8 * 1024**2:
        raise ValueError('token count or browser block limit', sum(positions), tokens, maxima)
    result = dict(rows=rows, gaps=boundaries, terms=sum(terms), positions=sum(positions),
                  chunks=chunks_checked, maxima=maxima)
    print('Verified', result, flush=True)
    return result


def deltas(snap, out):
    from reference import setup, phrase, codes, read
    root = snap/'research'
    reviewed_db = readonly(out/'public.sqlite3')
    setup(reviewed_db)
    queries = read(root/'queries.json')
    forms = read(root/'forms.json')
    answers, changes, variants = [], [], {}

    def compare(name, raw, reviewed):
        before, after = set(raw), set(reviewed)
        original = {v >> 27 for v in before}
        current = {v >> 27 for v in after}
        if current - original:
            raise ValueError('review unexpectedly introduced a matching record', name)
        changes.append(dict(query=name, raw=len(original), reviewed=len(current),
                            removed=len(original - current), added=len(current - original),
                            rawStarts=len(before), reviewedStarts=len(after),
                            removedStarts=len(before - after), addedStarts=len(after - before)))
    for query, baseline in zip(queries, read(root/'answers.json'), strict=True):
        hits = phrase(reviewed_db, query)
        answers.append(codes(hits))
        compare(query, baseline, answers[-1])
        if query in forms:
            terms = forms[query]['terms']
            for term in terms[1:]:
                hits.update(phrase(reviewed_db, term))
            variants[query] = dict(terms=terms, positions=codes(hits),
                                   records=len({d for d, _, _ in hits}))
            compare(query+' variants', forms[query]['positions'], variants[query]['positions'])
    for name, data in [('answers', answers), ('forms', variants), ('changes', changes)]:
        (out/(name+'.json')).write_text(json.dumps(data))
    print('Redaction deltas', json.dumps(changes), flush=True)


def checksum(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def pack(snap, out, release_id):
    compile_codec(out)
    release = out/'release'
    release.mkdir()
    manifest = dict(schema=1, release=release_id, tokenizer=TOKENIZER,
                    sources=dict(snapshot='20261220', supplemental=SOURCE,
                                 corpus='1d8a402396f6b579892808d902bd122079fab736261eb0a9dfb39f7dc7811b22',
                                 houseVolumes=12),
                    codecs=dict(positions='varint+gzip', text='utf8+gzip', ids='json+gzip'))
    with ProcessPoolExecutor(16, initializer=initialize, initargs=(out,)) as pool:
        comparison = pool.submit(deltas, snap, out)
        manifest.update(position_pack(pool, out, release))
        print('Position pack complete', flush=True)
        manifest.update(text_pack(pool, release))
        print('Text pack complete', flush=True)
        comparison.result()
        manifest.update(verify(pool, release, manifest))
    manifest['withText'] = json.loads((out/'review.json').read_bytes())['with_text']
    manifest['files'] = {f.name: dict(bytes=f.stat().st_size, sha256=checksum(f))
                         for f in sorted(release.iterdir())}
    (release/'manifest.json').write_text(json.dumps(manifest, separators=(',', ':')))
    print('Verified bytes', sum(f['bytes'] for f in manifest['files'].values()), flush=True)


def main():
    os.umask(0o077)
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('snapshot', type=Path)
    cli.add_argument('output', type=Path)
    cli.add_argument('--release', default='20261220-v3')
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument('--verify', action='store_true', help='recheck a completed export without repacking')
    mode.add_argument('--resume', action='store_true', help='continue after the completed review stage')
    args = cli.parse_args()
    snap, out = args.snapshot.resolve(), args.output.resolve()
    if not re.fullmatch('[a-zA-Z0-9_-]+', args.release):
        cli.error('invalid release name')
    if HERE.parent.name == 'tools' and out.is_relative_to(HERE.parent.parent):
        cli.error('output must be outside the repository')
    out.mkdir(exist_ok=True)
    if args.verify:
        release = out / 'release'
        manifest = json.loads((release / 'manifest.json').read_bytes())
        if manifest['release'] != args.release or manifest['schema'] != 1:
            cli.error('unexpected release or schema')
        for name, entry in manifest['files'].items():
            path = release / name
            if path.parent != release or path.is_symlink() or path.stat().st_size != entry['bytes'] or checksum(path) != entry['sha256']:
                raise ValueError('unexpected file or checksum', name)
        compile_codec(out)
        with ProcessPoolExecutor(16, initializer=initialize, initargs=(out,)) as pool:
            result = verify(pool, release, manifest)
        if any(manifest[key] != value for key, value in result.items()):
            raise ValueError('manifest counts differ')
        return
    if args.resume:
        stats = json.loads((out/'review.json').read_bytes())
        if (stats['rows'], stats['with_text']) != (ROWS, WITH_TEXT) or not (out/'public.sqlite3').is_file():
            cli.error('missing review checkpoint')
    else:
        reviewed(snap, out)
    pack(snap, out, args.release)


if __name__ == '__main__':
    main()

"""Find cited material in the local 2pizzaclub archive. No network or downloads."""
import argparse
from contextlib import closing
from itertools import islice
import json
from pathlib import Path
import re
import sqlite3
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
SNAPSHOT = Path.home() / 'data/epstein-files/work/search-20261220/search.sqlite3'
SCOPES = ('evidence', 'captures', 'messages', 'findings', 'docs', 'snapshot')
STOP = set("""a about after an and are as at before by can compare did do does for from
give had has have how in into is it me of on or our say says show tell that the their
they this to was were what when where which who why with happened happen""".split())


def read(path):
    return json.loads(path.read_bytes())


def hit(identifier, kind, path, text, status, sources=()):
    return dict(id=identifier, kind=kind, path=path, text=text, status=status,
                sources=list(sources))


def sources(items):
    for source in items:
        if source['type'] in ('reel', 'capture') or '/reel/' in (source.get('url') or ''):
            continue
        yield {k: source.get(k) for k in ('type', 'label', 'quote', 'url')}


def reviewed(root, events):
    records = read(root / 'bundle.json')['records']
    for event in events:
        rec = records[event['record'] + '.json']
        src = rec['sources'][event['source']]
        if src.get('url') != event['url']:
            raise ValueError(f"Source mismatch in {event['id']}. Check tools/check-911.mjs.")
        refs = list(sources([src]))
        if refs and rec['status'] != 'draft':
            row = hit(rec['id'], 'event', '911/events.json#' + event['id'],
                      event['text'], rec['status'], refs)
            row.update({k: event[k] for k in ('title', 'date', 'published')})
            if event.get('before'):
                row['date'] = 'before ' + row['date']
            yield row
    for name, rec in records.items():
        refs = list(sources(rec['sources']))
        if refs and rec['status'] != 'draft':
            yield hit(rec['id'], 'evidence', 'sources/evidence/' + name,
                      rec['claim'], rec['status'], refs)
    narrative = read(root / 'chapters/narrative.json')
    if narrative['enabled'] and not narrative['draft']:
        for section in ('eras', 'anchors'):
            for key, text in narrative[section].items():
                yield hit(key, 'chapter', f'chapters/narrative.json#/{section}/{key}',
                          text, 'editorial context')


def terms(text):
    text = re.sub(r'\b(?:9/11|september 11(?:th)?)\b', 'sept11', text.lower())
    text = re.sub(r'\bworld trade center\b', 'wtc', text)
    text = re.sub(r'\bwtc\s*7\b', 'building 7', text)
    text = re.sub(r'\bfound\b', 'recover', text)
    words = re.findall(r'[^\W_]+', text)
    # Light suffix normalization for retrieval only. Keep numbers such as Building 7.
    return {re.sub(r'(?<=\w{4})(?:ing|ed|es|s|e)$', '', w)
            for w in words if w not in STOP and (len(w) > 1 or w.isdigit())}


def ranked(question, entries):
    # Require every content word per clause. Interleave comparison sides, giving
    # preference to the claim itself over a match confined to a citation title.
    clauses = [terms(part) for part in re.split(r'\s+(?:and|vs\.?|versus)\s+',
                                               question, flags=re.I)]
    clauses = [clause for clause in clauses if clause]
    groups = [[] for _ in clauses]
    for row in entries:
        title = terms(row.get('title', ''))
        body = terms(row['text']) | title
        quotes = terms(' '.join(s['quote'] or '' for s in row['sources']))
        labels = terms(' '.join(s['label'] for s in row['sources']))
        all_words = body | quotes | labels
        if row['kind'] == 'event':
            all_words.add('sept11')
        for clause, group in zip(clauses, groups):
            if clause <= all_words:
                score = (clause <= body, len(title & clause), clause <= quotes,
                         len(body & clause), row['kind'] != 'chapter', -len(body))
                group.append((score, row))
    # Avoid presenting a one-sided comparison as a complete answer.
    if any(not group for group in groups):
        return
    for group in groups:
        group.sort(key=lambda pair: pair[0], reverse=True)
    seen = set()
    for i in range(max(map(len, groups), default=0)):
        for group in groups:
            if i < len(group):
                row = group[i][1]
                if row['path'] not in seen:
                    yield row
                    seen.add(row['path'])


def lead_text(root, scope):
    if scope == 'captures':
        for key in read(root / 'bundle.json')['captures']:
            path = f'sources/captures/{key}/transcript.txt'
            yield key, path, (root / path).read_text(encoding='utf8')
    elif scope == 'docs':
        directory = root / 'efta/docs'
        if not directory.is_dir():
            raise FileNotFoundError(directory)
        for path in sorted(directory.glob('*.json')):
            doc = read(path)
            yield doc['id'], str(path.relative_to(root)), doc['text']
    elif scope == 'messages':
        data = read(root / 'efta/messages.json')
        for i, msg in enumerate(data['imessages']):
            yield msg['doc_id'], f'efta/messages.json#/imessages/{i}', msg['text']
        for i, thread in enumerate(data['threads']):
            for j, msg in enumerate(thread['messages']):
                yield msg['id'], f'efta/messages.json#/threads/{i}/messages/{j}', msg['subject']
    elif scope == 'findings':
        for i, page in enumerate(read(root / 'efta/findings.json')['pages']):
            for j, row in enumerate(page['rows']):
                path = f'efta/findings.json#/pages/{i}/rows/{j}'
                for field, text in row.items():
                    if isinstance(text, str):
                        yield row.get('doc_id', path), f'{path}/{field}', text
                for k, sample in enumerate(row.get('samples', [])):
                    yield sample['doc_id'], f'{path}/samples/{k}/context', sample['context']


def leads(question, scope, root):
    phrase = re.compile(r'\s+'.join(map(re.escape, question.split())), re.I)
    for identifier, path, text in lead_text(root, scope):
        match = phrase.search(text or '')
        if match or str(identifier).lower() == question.lower():
            start = max(match.start() - 120, 0) if match else 0
            end = match.end() + 160 if match else 280
            yield hit(identifier, 'lead', path, (text or '')[start:end], 'unreviewed')


def snapshot_hits(question, snapshot, limit):
    # Same literal phrase and row order as the private reference search.
    expression = '"' + question.replace('"', '""') + '"'
    uri = snapshot.resolve().as_uri() + '?mode=ro&immutable=1'
    with closing(sqlite3.connect(uri, uri=True)) as db:
        rows = db.execute("""SELECT d.id, snippet(idx,-1,'','','…',32)
                             FROM idx JOIN documents d ON d.rowid=idx.rowid
                             WHERE idx MATCH ? ORDER BY idx.rowid LIMIT ?""",
                          (expression, limit))
        return [hit(key, 'document', 'search.sqlite3#' + key, snippet, 'unreviewed')
                for key, snippet in rows]


def search(question, scope='evidence', limit=6, *, root=ROOT, snapshot=SNAPSHOT):
    question = question.strip()
    if not any(c.isalnum() for c in question) or '\x00' in question:
        raise ValueError('Enter a name, phrase or question.')
    if scope not in SCOPES or not 1 <= limit <= 50:
        raise ValueError('Choose a listed scope and a limit from 1 to 50.')
    timeline = None
    if scope == 'evidence':
        path = root / '911/events.json'
        events = read(path) if path.exists() else []
        rows = list(islice(ranked(question, reviewed(root, events)), limit))
        available = {e['record'] for e in events}
        ids = dict.fromkeys(r['id'] for r in rows if r['id'] in available)
        if ids:
            timeline = '/911/?records=' + ','.join(map(quote, ids))
    elif scope == 'snapshot':
        rows = snapshot_hits(question, snapshot, limit)
    else:
        rows = list(islice(leads(question, scope, root), limit))
    return dict(question=question, scope=scope, results=rows, timeline=timeline)


def print_results(data):
    if not data['results']:
        print(f"No match in {data['scope']}. Try a shorter phrase.")
        return
    if data['scope'] != 'evidence':
        print('Unreviewed matches. A mention alone establishes no connection.')
    for i, row in enumerate(data['results'], 1):
        print(f"\n[{i}] {row['id']} · {row['path']} ({row['status']})")
        if row['kind'] == 'event':
            print(row['title'], '·', row['date'], '· source', row['published'] or 'undated')
        print(''.join(c if c.isprintable() or c == '\n' else ' ' for c in row['text']))
        for source in row['sources']:
            print(f"  {source['type']} · {source['label']}")
            if source['quote']:
                print(f"    “{source['quote']}”")
    if data['timeline']:
        print('\nOpen selection:', data['timeline'])


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('question')
    cli.add_argument('--scope', choices=SCOPES, default='evidence')
    cli.add_argument('--snapshot', type=Path, default=SNAPSHOT)
    cli.add_argument('--limit', type=int, default=6)
    cli.add_argument('--json', action='store_true')
    args = cli.parse_args()
    try:
        result = search(args.question, args.scope, args.limit, snapshot=args.snapshot)
    except (ValueError, OSError, IndexError, KeyError, sqlite3.Error) as error:
        cli.error(str(error))
    if args.json:
        print(json.dumps(result, ensure_ascii=False))
    else:
        print_results(result)

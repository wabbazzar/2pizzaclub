"""Offline smoke tests using public records and a synthetic private archive."""
from contextlib import closing
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest

from ask import ROOT, read, search
from answer import packet, select, answer


class EvidenceTests(unittest.TestCase):
    def test_zim_and_provenance(self):
        result = search('When did Zim move?')
        self.assertEqual(result['timeline'], '/911/?records=2001-zim-001')
        self.assertTrue(result['results'])
        self.assertIn('two weeks', result['results'][0]['text'])
        for row in result['results']:
            self.assertNotIn('one week', row['text'])
            self.assertNotIn('notes', row)
            self.assertTrue(row['sources'])
            for src in row['sources']:
                self.assertNotIn(src['type'], ['reel', 'capture'])
        self.assertTrue(any('announced in April' in (s['quote'] or '')
                            for row in result['results'] for s in row['sources']))

    def test_comparison(self):
        result = search('Compare Lutnick and Silverstein', limit=2)
        ids = [row['id'] for row in result['results']]
        self.assertEqual(ids[0], '2001-lutnick-kindergarten-001')
        self.assertTrue(ids[1].startswith('2001-silverstein-'))
        self.assertEqual(result['timeline'], '/911/?records=' + ','.join(ids))

    def test_multiple_views(self):
        ids = {r['id'] for r in search('airline put options')['results']}
        self.assertTrue({'2001-put-options-001', '2001-put-options-002'} <= ids)

    def test_no_matching_record(self):
        for question in ('When did NORAD scramble jets on 9/11?', 'Zim and qzxvplaceholder'):
            result = search(question)
            self.assertEqual(result['results'], [])
            self.assertIsNone(result['timeline'])

    def test_invalid_input(self):
        for q, n in [('??', 1), ('Zim', 0), ('Zim', 51)]:
            with self.assertRaises(ValueError):
                search(q, limit=n)

    def test_isolated_lead(self):
        result = search('couple of weeks', 'captures', limit=50)
        self.assertIn('DVOtv6QCTFf', [row['id'] for row in result['results']])
        self.assertTrue(all(r['status'] == 'unreviewed' for r in result['results']))
        self.assertIsNone(result['timeline'])

    def test_source_resolution(self):
        records = read(ROOT / 'bundle.json')['records']
        events = [r for r in search('Building 7')['results'] if r['kind'] == 'event']
        self.assertTrue(events)
        for row in events:
            labels = [s['label'] for s in records[row['id'] + '.json']['sources']]
            self.assertEqual(len(row['sources']), 1)
            self.assertIn(row['sources'][0]['label'], labels)


class AnswerTests(unittest.TestCase):
    def test_only_supplied_text(self):
        rows = search('Zim')['results']
        entries = packet(rows)
        self.assertTrue(entries)
        text, row, _ = entries[1]
        self.assertEqual(text, row['text'])
        self.assertEqual(select([1, 1], entries), [entries[1]])
        for refs in ([0], [True], [1.0], ['fabricated'], [max(entries) + 1]):
            with self.assertRaises(ValueError):
                select(refs, entries)
        self.assertEqual(packet([{'kind':'lead'}, {'kind':'document'}]), {})
        self.assertEqual(answer('unused', 'When did NORAD scramble?', rows), [])

    def test_duplicate_evidence(self):
        rows = search('When did Zim move?')['results']
        entries = packet(rows)
        quotes = [text for text, _, source in entries.values() if source]
        self.assertEqual(len(quotes), len(set(quotes)))
        refs = [i for i, (_, _, source) in entries.items() if not source]
        self.assertEqual(len(select(refs[:3], entries)), 1)


class LocalArchiveTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)

    def test_curated_scopes(self):
        files = {
            'docs/example.json': {'id': 'example', 'text': 'wild flowers'},
            'findings.json': {'pages': [{'rows': [
                {'doc_id': 'example', 'quote': 'wild flowers'}]}]},
            'messages.json': {'imessages': [
                {'doc_id': 'example', 'text': 'wild\nflowers'}], 'threads': []},
        }
        for name, data in files.items():
            path = self.root / 'efta' / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(data))
            scope = name.split('/')[0].split('.')[0]
            rows = search('Wild flowers', scope, root=self.root)['results']
            self.assertEqual([r['id'] for r in rows], ['example'])
            self.assertEqual(rows[0]['status'], 'unreviewed')

    def test_snapshot_literal_and_read_only(self):
        dbpath = self.root / 'search.sqlite3'
        with self.assertRaises(sqlite3.OperationalError):
            search('flowers', 'snapshot', snapshot=dbpath)
        self.assertFalse(dbpath.exists())
        with closing(sqlite3.connect(dbpath)) as db:
            db.executescript("""
                CREATE TABLE documents(id TEXT);
                CREATE VIRTUAL TABLE idx USING fts5(body);
                INSERT INTO documents VALUES ('example');
                INSERT INTO idx VALUES ('wild flowers');
            """)
        before = dbpath.read_bytes()
        rows = search('wild flowers', 'snapshot', snapshot=dbpath)['results']
        self.assertEqual([r['id'] for r in rows], ['example'])
        self.assertFalse(search('wild OR roses', 'snapshot', snapshot=dbpath)['results'])
        self.assertEqual(dbpath.read_bytes(), before)


if __name__ == '__main__':
    unittest.main()

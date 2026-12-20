"""Offline sanitizer, token gaps, oversized texts, frequent and damaged blocks."""
from collections import Counter
from concurrent.futures import ProcessPoolExecutor
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest

import export


class ExportTest(unittest.TestCase):
    def test_review(self):
        stats = Counter()
        raw = ('[REDACTED]\nVictim name: Example\nWitness 2 Example\n'
               'Email example@example.com or +1 (202) 555-0123\n'
               'SSN 000-00-0000\n123 Example Street\n'
               'Singular identifier EFTA00000000\n')
        self.assertEqual(export.review(raw, stats),
                         '[REDACTED]\n[redacted]\n[redacted]\n'
                         'Email [redacted] or [redacted]\n[redacted]\n[redacted] Example Street\n'
                         'Singular identifier EFTA00000000\n')
        self.assertEqual(stats, {'identity_passages': 3, 'addresses': 1, 'emails': 1, 'numbers': 1})

    def test_precision(self):
        for original, expected in [
                ('Open sentence. Witness Jane Doe called. Next sentence.',
                 'Open sentence. [redacted] Next sentence.'),
                ('Home address 32 Oak Avenue', '[redacted]'),
                ('17 Oak Park Rd, Apt. #17B', '[redacted] Oak Park Rd [redacted]'),
                ('12 Maple Ct #5', '[redacted] Maple Ct [redacted]'),
                ('000-00-0000', '[redacted]')]:
            self.assertEqual(export.review(original, Counter()), expected)
        chained = 'a@example.com%20b@example.com'
        clean = export.review(chained, Counter())
        self.assertNotIn('@', clean)
        self.assertEqual(export.review(clean, Counter()), clean)

    def test_contact_can_expose_identity_cue(self):
        for text in ('DOB000-00-0000 Attachments', 'SSN000000000', 'Victim2025550123'):
            stats = Counter()
            clean = export.review(text, stats)
            self.assertEqual(clean, '[redacted]')
            self.assertEqual(stats['numbers'], 1)
            self.assertEqual(stats['identity_passages'], 1)
            self.assertEqual(export.review(clean, Counter()), clean)

    def test_codec(self):
        with tempfile.TemporaryDirectory() as temp:
            out = Path(temp)
            release = out/'release'
            release.mkdir()
            export.compile_codec(out)
            db = sqlite3.connect(out/'search.sqlite3')
            db.executescript(f"""
                create table documents(id,dataset,body,alternate);
                create table house_pages(volume,page,id);
                insert into house_pages values('007',2,'ID0');
                create table metadata(name,value);
                insert into metadata values('revision','{export.SOURCE}');
            """)
            count = 4100
            db.executemany('insert into documents values(?,?,?,?)', (
                ('ID'+str(i), 'sample', 'and the ' * 130, None) for i in range(count)))
            db.execute('update documents set alternate=? where rowid=1',
                       ('café ' * 20000 + export.BOUNDARY + 'soda',))
            db.execute("update documents set body=body||'first.last@example.com' where rowid=2")
            db.commit()
            db.close()
            original = export.ROWS, export.WITH_TEXT
            export.ROWS = export.WITH_TEXT = count
            try:
                export.reviewed(out, out)
                self.assertEqual(json.loads((out/'review.json').read_bytes())['changed'], 1)
                with ProcessPoolExecutor(3, initializer=export.initialize, initargs=(out,)) as pool:
                    meta = export.position_pack(pool, out, release)
                    meta.update(export.text_pack(pool, release))
                    checked = export.verify(pool, release, meta)
                    self.assertEqual(checked['positions'], count * 261 + 20002)
                    self.assertEqual(checked['terms'], count + 5)
                    self.assertGreater(checked['chunks'], count + 2)
                    with (release/'text.gz').open('r+b') as f:
                        f.truncate(10)
                    with self.assertRaises(ValueError):
                        export.verify(pool, release, meta)
            finally:
                export.ROWS, export.WITH_TEXT = original


if __name__ == '__main__':
    unittest.main()

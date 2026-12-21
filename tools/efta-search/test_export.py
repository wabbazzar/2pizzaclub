"""Source fidelity, token gaps, oversized texts, frequent and damaged blocks."""
from concurrent.futures import ProcessPoolExecutor
import json
from pathlib import Path
import sqlite3
import tempfile
import unittest

import export


class ExportTest(unittest.TestCase):
    def test_source_copy(self):
        with tempfile.TemporaryDirectory() as temp:
            out = Path(temp)
            original = out/'search.sqlite3'
            original.write_bytes(b'unchanged source')
            export.stage(out, out)
            copy = out/'public.sqlite3'
            self.assertEqual(copy.read_bytes(), original.read_bytes())
            with self.assertRaises(FileExistsError):
                export.stage(out, out)
            copy.write_bytes(b'modified')
            with self.assertRaisesRegex(ValueError, 'differs from the original'):
                export.check_source(out, out)
            self.assertEqual(original.read_bytes(), b'unchanged source')

    def test_codec(self):
        with tempfile.TemporaryDirectory() as temp:
            out = Path(temp)
            release = out/'release'
            release.mkdir()
            export.compile_codec(out)
            db = sqlite3.connect(out/'search.sqlite3')
            db.executescript(f"""
                create table documents(id,dataset,body,alternate);
                create virtual table idx using fts5(id,body,alternate,content=documents,
                                                    tokenize='{export.TOKENIZER}');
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
            # Preserve both existing redactions and strings that used to trigger replacements.
            primary = 'Witness [REDACTED] · first.last@example.com\n123 Example Street'
            alternate = '  Victim rights. (202) 555-0123\r\n'
            db.execute('update documents set body=?, alternate=? where rowid=2', (primary, alternate))
            db.execute("insert into idx(idx) values('rebuild')")
            db.execute("create virtual table vocab using fts5vocab(idx,instance)")
            positions, terms = db.execute(
                "select count(*), count(distinct term) from vocab where term!='variantboundary'"
            ).fetchone()
            db.commit()
            db.close()
            original = export.ROWS, export.WITH_TEXT
            export.ROWS = export.WITH_TEXT = count
            try:
                export.stage(out, out)
                with ProcessPoolExecutor(3, initializer=export.initialize, initargs=(out,)) as pool:
                    meta = export.position_pack(pool, out, release)
                    meta.update(export.text_pack(pool, release))
                    checked = export.verify(pool, release, meta)
                    self.assertEqual(checked['positions'], positions)
                    self.assertEqual(checked['terms'], terms)
                    self.assertEqual(checked['gaps'], 1)
                    with (release/'textdir.gz').open('rb') as directory:
                        entries = json.loads(export.decode(directory, *meta['textcuts'][:2]))
                    with (release/'text.gz').open('rb') as stream:
                        actual = [export.decode(stream, lo, hi).decode()
                                  for row, *_, lo, hi in entries if row == 2]
                    self.assertEqual(actual, [primary, alternate])
                    self.assertGreater(checked['chunks'], count + 2)
                    with (release/'text.gz').open('r+b') as f:
                        f.truncate(10)
                    with self.assertRaises(ValueError):
                        export.verify(pool, release, meta)
            finally:
                export.ROWS, export.WITH_TEXT = original


if __name__ == '__main__':
    unittest.main()

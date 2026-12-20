"""Independent raw-query answers for check.mjs. Writes no extracted text."""
import json
from pathlib import Path
import sqlite3
import sys

path = Path(sys.argv[1]).resolve() / 'public.sqlite3'
db = sqlite3.connect(path.as_uri() + '?mode=ro&immutable=1', uri=True)
db.executescript("""
    pragma mmap_size=17179869184;
    create virtual table temp.terms using fts5vocab(main,idx,instance);
    create virtual table temp.query using fts5(t,tokenize='unicode61 remove_diacritics 2');
    create virtual table temp.words using fts5vocab(temp,query,instance);
""")
forms = {'pizza': ['pizza', 'pizzas'], 'rothschild': ['rothschild', 'rothschilds'],
         'jerky': ['jerky', 'jerkys', 'jerkies']}
cases = ['grape soda', 'pizza', 'rothschild', 'jerky', 'pizza and grape soda', 'soda grape',
         'beef jerky', 'zorro ranch', 'little st. james', 'flight manifest',
         'non-prosecution agreement', 'déposition', 'Ghislaine Maxwell', 'EFTA02647479',
         'HOUSE_OVERSIGHT_028536', 'pizzas', 'birthday', 'grape   SODA', 'grade soda',
         'zzqnomatch3754109']


def answer(query, plural):
    expression = ' OR '.join('"' + v + '"' for v in (forms[query] if plural else [query]))
    rows = [row for row, in db.execute('select rowid from idx where idx match ? order by rowid',
                                       (expression,))]
    wanted = set(rows)
    db.execute('delete from query')
    db.execute('insert into query values(?)', (query,))
    tokens = forms[query] if plural else [w for w, in db.execute('select term from words order by offset')]
    hits = None
    for n, token in enumerate(tokens):
        offsets = {row * 2**27 + ('id', 'body', 'alternate').index(col) * 2**25 + pos - (0 if plural else n)
                   for row, col, pos in db.execute('select doc,col,offset from terms where term=?', (token,))
                   if row in wanted}
        hits = offsets if hits is None else hits | offsets if plural else hits & offsets
    assert wanted == {h // 2**27 for h in hits}
    first = [db.execute('select rowid, id, dataset from documents where rowid=?', (row,)).fetchone()
             for row in rows[:10]]
    return dict(query=query, forms=plural, count=len(rows), first=first, hits=sorted(hits))


if __name__ == '__main__':
    answers = [answer(q, False) for q in cases] + [answer(q, True) for q in forms]
    common = db.execute("select count(*) from idx where idx match 'and'").fetchone()[0]
    print(json.dumps(dict(answers=answers, common=common), separators=(',', ':')))

# Building the search files

Run the source inventory in the tool README before exporting. This build targets the 20 December 2026 snapshot. Use a fresh private directory on an SSD outside the site. Allow 30 GB free for staging, the reviewed database, scratch blocks and output. Ice uses Linux, Python 3.12 with SQLite FTS5, g++ with C++17, SQLite development headers and libsqlite3.so.0. The compiler also checks Ice's existing bundled SQLite header when system headers are unavailable.

```sh
umask 077
SNAP=$HOME/data/epstein-files/work/search-20261220
OUT=/tmp/efta-004
S=tools/efta-search
python3 -B "$S/test_export.py"
python3 -B "$S/export.py" "$SNAP" "$OUT"
python3 -B "$S/export.py" "$SNAP" "$OUT" --verify
python3 -B "$S/audit.py" "$SNAP" "$OUT"
cat "$OUT/review.json"
python3 -m json.tool "$OUT/changes.json"
node "$S/check.mjs" "$OUT"
```

The default release is `20261220-v3`. Use `--release 20261220-v4` for a subsequent build with a new output directory. The builder refuses to replace a completed review or a release directory. If stopped between review and packing, run the same export command with `--resume` only against the completed `public.sqlite3` and `review.json` from this run. Start fresh after any review rule or source change. Do not serve the output root or commit build products. Only files named in `release/manifest.json` and the manifest itself are candidates for delivery under the immutable release name.

## Review and evidence

The builder copies the source database privately for fast read-only access and preserves the original row IDs, collections and House page mappings. A first pass processes each extraction separately before rebuilding the FTS index. It masks passages containing victim, witness and other identity cues. It removes building and unit details from street addresses while retaining street names. It replaces likely email addresses, telephone numbers and SSNs with `[redacted]`, repeating the complete pass until no further changes occur. Existing redactions remain concealed. The placeholder supplies one token so exact phrases cannot span removed contacts. The detector can miss names and OCR errors, and it can suppress unrelated text or numbers. Inspect the detector counts and query changes before authorizing a release. Any manual corrections belong in a repeatable pre-index review followed by a fresh build.

`review.json` counts records changed and masks by type. `changes.json` compares record IDs and starting positions for all 20 exact queries and three explicit unions against the original research baseline. A start includes the row, field and token offset. Masking text before a hit can shift its offset while retaining the record. `answers.json` and `forms.json` retain the reviewed vectors for a private comparison. The audit checks detector residue and replays masks in order for each lost exact record, attributing the loss to the stage at which the last occurrence disappears. Keep these files, the database and all logs private.

The manifest is written last. The verifier decodes the release ranges, compares every position to a fresh scan of the reviewed SQLite FTS5 instance vocabulary, checks every ID and passage against the reviewed rows and counts tokens independently. A missing or misaligned block, offset mismatch, unexpected new benchmark ID or count discrepancy fails the build. Actual maximum block sizes are recorded in the manifest. Test coverage includes a deliberately truncated pack, repeated terms, a frequent term spanning row groups, a long extraction, accents, separator gaps and synthetic identity cues.

## Schema 1

All intervals are half-open. The object names ending in `.gz` identify binary files containing gzip members. Serve without a Content-Encoding header. Each selected interval decodes independently.

- `idcuts` and `textcuts` identify members in `ids.gz` and `textdir.gz` for groups of 512 rows starting at row 1. Labels contain ID, collection, page and volume. Unknown references are null.
- A text directory holds arrays of row, column, variant, start token, end token, byte start and byte end in `text.gz`. Text members are UTF-8. They split at token boundaries after 64 KiB or 16,384 tokens. Columns 0, 1 and 2 designate ID, body and alternate. Variants start at zero in each column. The private alternate separator consumes a token offset but appears in neither pack. No phrase crosses that gap.
- `dir.gz` gives the first term of each ordinary block in `positions.gz`. Each entry begins with a little-endian uint64 byte offset and uint32 key length, then UTF-8 key bytes. A zero-length sentinel supplies the file length. A block contains length-prefixed terms and length-prefixed postings, using unsigned base-128 varints throughout.
- A new row or column uses code `6 * rowDelta + 2 * column` followed by the absolute token offset. Other postings use `2 * tokenDelta + 1`. A list begins at row zero. Lists over 512 KiB split into independent groups by `floor(row / 4096)`. `cuts` indexes the word “and” in `and.gz`. The JSON object in `hotdir.gz` maps other frequent terms to cut arrays in `hot.gz`.

## Release comparison

Counts below come from the 20261220-v3 build. Record counts deduplicate IDs. Starts count all matching positions across fields. The raw and reviewed results differ when a passage or a contact matches a redaction rule. Words preceding a match can also be masked, shifting its token position. The compression check compares every decoded position to the reviewed database.

| Query | Raw IDs | Reviewed IDs | Raw starts | Reviewed starts |
|---|---:|---:|---:|---:|
| `grape soda` | 9 | 9 | 19 | 19 |
| `pizza` | 986 | 985 | 3539 | 3530 |
| `pizza variants` | 1021 | 1020 | 3664 | 3655 |
| `rothschild` | 11961 | 11960 | 57693 | 57680 |
| `rothschild variants` | 12005 | 12004 | 57864 | 57851 |
| `jerky` | 402 | 402 | 1132 | 1132 |
| `jerky variants` | 402 | 402 | 1140 | 1140 |
| `pizza and grape soda` | 8 | 8 | 17 | 17 |
| `soda grape` | 0 | 0 | 0 | 0 |
| `beef jerky` | 154 | 154 | 339 | 339 |
| `zorro ranch` | 4550 | 4543 | 14728 | 14711 |
| `little st. james` | 3551 | 3549 | 14540 | 14490 |
| `flight manifest` | 98 | 97 | 395 | 390 |
| `non-prosecution agreement` | 3143 | 3028 | 29209 | 26212 |
| `déposition` | 4754 | 4587 | 47831 | 45486 |
| `Ghislaine Maxwell` | 16586 | 16383 | 79926 | 77815 |
| `EFTA02647479` | 1 | 1 | 2 | 2 |
| `HOUSE_OVERSIGHT_028536` | 1 | 1 | 4 | 4 |
| `pizzas` | 64 | 64 | 125 | 125 |
| `birthday` | 13226 | 13186 | 34318 | 33911 |
| `grape   SODA` | 9 | 9 | 19 | 19 |
| `grade soda` | 0 | 0 | 0 | 0 |
| `zzqnomatch3754109` | 0 | 0 | 0 | 0 |

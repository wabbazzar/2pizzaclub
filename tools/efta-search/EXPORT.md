# Building the search files

Run the source inventory in the tool README before exporting. This build targets the 20 December 2026 snapshot. Use a fresh private directory on an SSD outside the site. Allow 30 GB free for a staged database, scratch blocks and output. Ice uses Linux, Python 3.12 with SQLite FTS5, g++ with C++17, SQLite development headers and libsqlite3.so.0. The compiler also checks Ice's existing bundled SQLite header when system headers are unavailable.

```sh
umask 077
SNAP=$HOME/data/epstein-files/work/search-20261220
OUT=/tmp/efta-raw-20261220-v4
S=tools/efta-search
python3 -B "$S/test_export.py"
python3 -B "$S/export.py" "$SNAP" "$OUT"
python3 -B "$S/export.py" "$SNAP" "$OUT" --verify
node "$S/check.mjs" "$OUT"
```

The default release is `20261220-v4`. Give each later build a fresh output directory and a new release name with `--release`. Use the same release name for `--verify`. The publisher accepts names of the form `YYYYMMDD-vN` and refuses overwrites.

## Source fidelity

The builder makes a private byte-for-byte copy of the original SQLite database on the SSD. It reads the existing FTS5 positions and both text extractions directly, preserving redactions already in the supplied text. Before packing or verifying, the builder compares the staged database checksum with the source and checks every query and plural union against the pinned reference positions.

Verification decodes every block and checks terms, rows, fields, offsets and IDs against SQLite. It also concatenates decoded text by field and compares the bytes with the original extraction. Only the synthetic separator between alternative extracts is omitted. Its position remains a gap so a phrase cannot cross extracts. A failure stops the release. The tests include existing redactions, whitespace, punctuation, overlapping terms and truncated data.

The manifest is written last. Only the files listed in the manifest and the manifest itself go to the CDN. Keep the SQLite copy, staging files and logs private.

## Schema 1

All intervals are half-open. The object names ending in `.gz` identify binary files containing gzip members. Serve without a Content-Encoding header. Each selected interval decodes independently.

- `idcuts` and `textcuts` identify members in `ids.gz` and `textdir.gz` for groups of 512 rows starting at row 1. Labels contain ID, collection, page and volume. Unknown references are null.
- A text directory holds arrays of row, column, variant, start token, end token, byte start and byte end in `text.gz`. Text members are UTF-8. They split at token boundaries after 64 KiB or 16,384 tokens. Columns 0, 1 and 2 designate ID, body and alternate. Variants start at zero in each column. The private alternate separator consumes a token offset but appears in neither pack. No phrase crosses that gap.
- `dir.gz` gives the first term of each ordinary block in `positions.gz`. Each entry begins with a little-endian uint64 byte offset and uint32 key length, then UTF-8 key bytes. A zero-length sentinel supplies the file length. A block contains length-prefixed terms and length-prefixed postings, using unsigned base-128 varints throughout.
- A new row or column uses code `6 * rowDelta + 2 * column` followed by the absolute token offset. Other postings use `2 * tokenDelta + 1`. A list begins at row zero. Lists over 512 KiB split into independent groups by `floor(row / 4096)`. `cuts` indexes the word “and” in `and.gz`. The JSON object in `hotdir.gz` maps other frequent terms to cut arrays in `hot.gz`.

## Release comparison

The v4 columns give the original snapshot counts. The previous v3 export applied additional masking. Each ID counts once per query. Starts count individual matches across fields and transcriptions.

| Query | v4 IDs | v3 IDs | v4 starts | v3 starts |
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

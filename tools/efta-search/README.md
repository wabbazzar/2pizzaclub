# Archive search reference

Run from the repository root. The synthetic test uses Python 3.11+ and SQLite with FTS5. It exercises repeated terms, diacritics, punctuation, whitespace, alternate-only hits, an ID-only record and a phrase that must never cross text fields.

```sh
python3 -B tools/efta-search/reference.py
SNAP="$HOME/data/epstein-files/work/search-20261220"
python3 -B tools/efta-search/reference.py "$SNAP"
python3 -B tools/efta-search/reference.py "$SNAP" --volumes
```

The full check uses DuckDB 2.0.1. With no installed module the script runs `uv` offline against its local cache. To prepare that environment once, use `uv run --no-project --with duckdb==2.0.1 python -c 'import duckdb'`. The default full check hashes every input to the index build. The last command also reads about 17 GB of source PDFs used to generate the page extracts. The checker opens the snapshot read-only and never sends queries over the network.

## Pinned baseline

| Input | Distinct IDs | New IDs |
|---|---:|---:|
| Local `../corpus.jsonl`, including parsed emails | 1,051,405 | 1,051,405 |
| Supplemental files | 1,417,671 | 366,287 |
| House pages | 23,124 | 20,231 |
| Merged snapshot | 1,437,923 | |

The merge strips directory names and terminal `.pdf` or `_djvu` from keys. Of the resulting IDs, 1,437,713 have nonempty text, 210 have only an identifier, and 1,008,181 have an alternate extraction. An ID can represent a page, document or volume. Text quality varies and includes OCR errors and stamp-only pages. A match establishes no facts about a person.

The checker reconstructs the curated set from Findings, cross-references and Messages. Of 8,261 distinct references, 8,260 have a local excerpt. The missing excerpt for `EFTA02156437` is documented in `catalog.json`. The merged database covers all 8,261 IDs and all 10,094 excerpt identifiers. This checks ID coverage only. A site excerpt may differ from an extraction.

The checker compares the full source union and every House page mapping to SQLite. It executes 20 exact phrases and three explicit variant unions. It compares FTS5 match IDs to complete token positions by field and row, then checks these positions and counts against the pinned research files. The raw reference includes internal variant separators. Keep those out of the public index, record redaction and separator changes separately, and verify export against the reviewed database.

## Rebuild privately on Ice

1. Keep the original snapshot and its research files unchanged. Use `umask 077` and a new sibling directory under `work/`. Keep temporary files, reports, extracted text, databases and packs outside the repository and every web root. Verify the existing snapshot with `--volumes` before rebuilding. `inputs.sha256` pins the local copies of the scripts, benchmark data, manifest, local corpus, 12 PDFs and 12 JSONL extracts. The local digests record snapshot identity. Only the 18 supplemental Parquet files use the upstream LFS SHA-256 values in the pinned `sources/files.json`.
2. Use `../corpus.jsonl` from the local mirror and `../../raw/estate/pdfs/001.pdf` through `012.pdf`. Keep the manifest and all listed files under `sources/` by basename. If restoring the supplement, use [kabasshouse/epstein-data at revision 3ae22f4](https://huggingface.co/datasets/kabasshouse/epstein-data/tree/3ae22f4d6aa0993093e95d7e46b45ac2c780c7a0/data/documents) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The build selects DataSet1–12, HouseOversightEstate and IMAGES, normalizes IDs and combines text variants. Retain the credit and describe changes in About.
3. Use the original snapshot scripts. `pages.py` expects the site checkout at `~/code/2pizzaclub/efta`. Run it once on the freshly built database. `estate.py` reuses existing JSONL, so start with no page extracts. A unique stamp provides the page ID, otherwise the volume and physical page provide one.

```sh
set -eu
umask 077
NEW=$(mktemp -d "$SNAP/../search-rebuild-XXXXXXXX")
cp "$SNAP"/build.py "$SNAP"/estate.py "$SNAP"/pages.py "$NEW/"
ln -s "$SNAP/sources" "$NEW/sources"
ln -s "$SNAP/research" "$NEW/research"
uv run --no-project --with duckdb==2.0.1 python -B "$NEW/build.py"
uv run --no-project --with pymupdf==1.26.7 python -B "$NEW/estate.py"
python3 -B "$NEW/pages.py"
python3 -B tools/efta-search/reference.py "$NEW" --volumes
```

See [review, export, decoding and measured differences](EXPORT.md) for the browser release.

The build performs FTS integrity checks and the nine-ID phrase test. The independent checker also pins row order through the reference offsets. Investigate any differences before release. Preserve source redactions, run the project's personal-information review before publication and derive both public positions and excerpts from that same reviewed content. See [AWS operations](aws/README.md) for delivery.

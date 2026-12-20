# 004 — Search the Epstein archive in the browser with S3 and CloudFront

- **Status:** Draft
- **Priority:** High
- **Type:** feature
- **Created:** 2026-12-20
- **Owner:** wabbazzar
- **Estimated Points:** 29 (3 + 5 + 5 + 5 + 3 + 5 + 3)
- **Refs:** [Live archive](https://2pizzaclub.com/efta/) · [CloudFront plans](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/flat-rate-pricing-plan.html) · [Range requests](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/RangeGETs.html) · [S3 origin access control](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html)

## Summary

Let anyone search the released Epstein records by phrase, word or document ID and open a matching passage without signing in. Keep the site on GitHub Pages, build the index offline on Ice, and serve the versioned search files from Amazon S3 through CloudFront so public traffic cannot reach Ice or disrupt its other services.

## Problem / Background

At `a6cca5a`, entering `grape soda` in Messages → iMessages with All senders returns zero matches. That count describes the curated messages in `efta/conversations.js:57–58,79–103`. Findings searches selected fields and 8,260 referenced IDs (`efta/findings.js:29–46`, `efta/build-index.mjs:51–73`). Neither path searches all extracted document text. The local reference returns nine distinct records, including Data Set 11 record `EFTA02647479`.

The 2026-12-20 reference lives on Ice under `~/data/epstein-files/work/search-20261220/` (called **snapshot** below). Use `README.md`, `build.py`, `estate.py`, `pages.py`, `coverage.txt` and `verification.txt` there. The older `corpus.jsonl` described in `CLAUDE.md:212–222` alone misses 366,287 supplemental IDs. The merged snapshot covers 1,437,923 IDs, 1,437,713 with nonempty text, including all 10,094 site excerpts. Some IDs represent individual House pages, others entire documents or volumes.

Snapshot `research/README.md:7–28`, `benchmarks.csv` and `roundtrip.txt` document a lossless positional index. The prototype used pre-tokenized inputs and simulated browser range responses. Its roughly 1.41 GB index and 1.43 GB text pack are sizing references. Production still needs raw user input, on-demand excerpts, actual AWS delivery and integration with the site. Keep large files outside Git and Pages (`CLAUDE.md:335–337`).

## Decisions

| Decision | Scope |
|---|---|
| Owner confirmed | Anonymous public search. No account, login, Ice endpoint or runtime dependency on Ice. Use private S3 with a public CloudFront distribution and abuse protection. Preserve both text extractions and match locations. |
| Hosting default | Start on the CloudFront Free flat-rate plan using its assigned HTTPS hostname. Keep existing DNS and Pages unchanged. Track S3 operations, overlapping releases and traffic separately. Confirm plan eligibility and account at execution. No automatic paid upgrade. |
| Search default | Use the existing Findings input with an explicit **Search all records** action or Enter. Keep instant curated results. Add the same action to both Messages tabs for any nonempty query, including zero results. Pass only the query to a dedicated `#records&q=…` view under Findings. |
| Matching default | Exact whole tokens in order, with or without outer quotes. Offer **Include plural forms** separately for documented variants. Count distinct record IDs. Use stable snapshot order, ten results at a time. Load excerpts only when opened. |
| Release default | Keep the previous working version available for rollback. First release can revert to curated-only search. No new DNS, paid plan or unrelated infrastructure changes in this scope. |

## Design Thesis

A reader on a phone should be able to move from a phrase to the source passage and back while always knowing which collection the count describes.

- Reuse `efta/archive.css:1–27`. Paper `#fffcf4`, ink `#171f34`, blue actions and focus `#193eb2`, muted status text `#505c72`, dividers `#d3d6db`, yellow match highlight `#ffde59`. Keep Noto Serif Display headings, 16px Lato body and monospace source identifiers.
- Show query and scope first, then the record count, source collection and ID, then **Read passage**. The yellow mark identifies the actual match in the excerpt. Stack controls at 320px, allow inline controls on wider screens, retain the 620px reading column. Preserve visible keyboard focus, text contrast and reduced motion.
- The current generic “No matches” can sound archive-wide (`efta/ui.js:67–74`). Label local counts by collection. Show “Searching all records…”, “No records match this phrase” or “Record search unavailable” with Retry as appropriate. Keep the four navigation tabs. A fifth tab would crowd the mobile bar.

## Technical Requirements

### Corpus and release format

- Create `tools/efta-search/` for repeatable offline export, reference fixtures and release tooling. Start with snapshot `search.sqlite3` and `research/{postings.cpp,shards.py,blocks.py,pack.py,roundtrip.cpp}`. Document rebuilding from the local corpus, the [pinned supplemental collection](https://huggingface.co/datasets/kabasshouse/epstein-data/tree/3ae22f4d6aa0993093e95d7e46b45ac2c780c7a0/data/documents) and 12 House volumes. Verify source hashes, preserve source redactions, apply the project's personal-information review before public export and credit the supplemental [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) material and transformations in About. Follow `CLAUDE.md:101–117`. Derive text and positions from the same publishable snapshot.
- Produce immutable version directories. A small manifest names the schema, release, source revisions, tokenizer, codecs, coverage counts, object sizes, checksums and block directories. Map each row to its canonical ID, collection and known page reference. Store ordered positions by field and extraction, plus offsets to independently decodable text blocks. Keep variants separate so phrases cannot cross boundaries. Exclude internal separators, paths and build metadata from searchable prose.
- Handle oversized records and frequent tokens in bounded blocks. Preserve offsets across block boundaries. Use a browser-supported decoder with a tested fallback or re-encode the prototype's Zstandard text blocks for both target engines. The gzip position decoder in `research/pilot.js` alone cannot read the text pack.

### Browser and reader

- Create `efta/record-search.js`, `efta/record-worker.js` and `efta/record-store.js`. Adapt the prototype to plain ES modules. Normalize raw queries against the reference FTS5 `unicode61 remove_diacritics 2` behavior, including case, punctuation, whitespace, diacritics and identifier separators. Keep common words and repeated terms. Intersect positions in the same record and field, deduplicate IDs and keep all matching offsets. Handle empty and very broad inputs without unbounded memory use or silently truncated counts.
- Register the route in `efta/archive.js:11–12,89–158`. Preserve query, mode, paging, scroll and focus through reload, Back and reader close. Isolate archive search from inherited source and sender filters (`archive.js:32–49`). Submit explicitly, cancel superseded work and ignore stale responses. Do not issue remote searches on every input event (`archive.js:235–238`).
- Extend `efta/reader.js:28–64` for remote-only records. Find the actual matching extraction and let readers move between occurrences. Escape untrusted text before marking the match, show collection and ID, distinguish ID-only records, and show a page number only when mapped. Keep the current local excerpt and scan path intact. Explain coverage, transcription errors and count units in `efta/research.js:121–129`.

### Delivery and operations

- Keep AWS configuration and publishing instructions under `tools/efta-search/aws/`. Use S3 Block Public Access and signed CloudFront Origin Access Control restricted to the distribution and published objects. Allow anonymous HTTPS reads through CloudFront. Limit methods and paths, configure AWS WAF IP rate limiting with room for parallel requests, and document thresholds, usage monitoring and incident response. Keep credentials out of client code and Git. Record the account, region, plan and estimated [S3 request costs](https://aws.amazon.com/s3/pricing/) in the operator's release record.
- Serve packs as untransformed binary objects. Support single-range GETs from `https://2pizzaclub.com` with browser-readable [CORS response headers](https://docs.aws.amazon.com/AmazonS3/latest/userguide/ManageCorsUsing.html), including `Content-Range`. Check actual plan capabilities, including origin-forwarded headers. Require matching 206 status, range, total size and body length for partial reads. Cancel unexpected 200 responses before buffering. Fail visibly on missing, corrupt or mismatched data.
- Cache by release, object and byte interval. Pin a consistent version for each search. Preserve the existing cross-origin and Range exclusions in `sw.js:57–66`. Revalidate the release pointer and never precache the corpus. Query text stays in the browser. Publish complete verified packs before switching the pointer. Retire old files only after the rollback window.

## Implementation Plan

### Phase 1 — Establish the reference corpus (3 points)

Add source inventory, rebuild notes, coverage checks and small deterministic fixtures under `tools/efta-search/`. Correct the corpus coverage guidance in `CLAUDE.md`. Prove the snapshot counts and reference queries independently of AWS.

Delegation: subagent — reconcile snapshot sources and return the coverage report and reference fixtures.

### Phase 2 — Export versioned search and text files (5 points)

Port the offline packers and round-trip checks to `tools/efta-search/`. Generate the manifest, position lists, ID map and excerpt blocks outside the repo. Demonstrate lossless export and bounded reads for large records.

Delegation: subagent — deliver the exporter and comparison against the pinned reference.

### Phase 3 — Search from a browser (5 points)

Implement the three new browser modules and local range fixtures. Compare raw queries, exact offsets, variant unions and paging with the reference. Exercise invalid ranges, cancellation, common terms and retry.

Delegation: subagent — implement the reader for packed data and search worker against the exported format.

### Phase 4 — Connect the archive UI (5 points)

Update `efta/{findings,conversations,archive,ui,reader,research}.js`, `efta/archive.css` and browser tests. Demonstrate the original Messages journey, an alternate-only hit and a remote excerpt with reliable Back navigation.

Delegation: subagent — integrate the new route and return mobile and desktop interaction evidence.

### Phase 5 — Establish AWS delivery (3 points)

Add reproducible configuration and operator guidance under `tools/efta-search/aws/`. Verify private origin access, anonymous CloudFront ranges, browser headers, caching and rate rules with a small test object before transferring the archive.

Delegation: inline (the operator must verify the intended AWS account, plan and live resource changes).

### Phase 6 — Publish and validate the snapshot (5 points)

Add the version publisher and hosted browser checks under `tools/efta-search/`. Upload the complete release, compare object integrity and run the real client against CloudFront before switching production. Exercise rollback, including an older cached client.

Delegation: inline (the publisher controls the release version and must verify actual origin and edge behavior).

### Phase 7 — Launch and verify live search (3 points)

Set the version pointer in `efta/search-manifest.json`, document rollback and record release evidence. Land through repository CI per `CLAUDE.md:79`. Confirm the public Pages route, CloudFront reads and existing archive flows after deployment.

Delegation: inline (the release owner coordinates Pages and CloudFront cutover).

## Testing Strategy

- Use snapshot `research/queries.json`, `benchmarks.csv`, `answers.json` and `forms.json` as reference evidence. Compare IDs, fields and token positions, including negative controls. Keep a small standalone fixture for CI and run full snapshot comparisons offline.
- Follow `.agents/gates.md` for syntax, real tool runs, editorial review, local rendering and deployment. Extend `tools/efta-smoke.mjs` without weakening its external-request isolation at lines 26–28. Use a separate hosted check for real CloudFront and Pages requests. Test Chromium and WebKit at 390×844, plus 320, 430 and 1280px widths.
- The timeline evidence schema and reel ingest are unchanged. If evidence or capture inputs change, the configured checks are `node tools/build-rag-index.mjs && node tools/rag-eval.mjs` (5/5) and `node tools/build-bundle.mjs` per `.agents/config.toml`, `sources/SCHEMA.md` and `tools/INGEST-SOP.md`.

## Acceptance Criteria / Definition of Done

- [ ] An anonymous visitor can search from Findings or either Messages tab. The iMessages zero result for `grape soda` offers a one-action path to all nine records, including `EFTA02647479`, without retyping or changing message counts.
- [ ] The pinned snapshot reconciles 1,437,923 IDs, including 210 without text. All 8,260 curated IDs and all 10,094 site excerpts are represented. Report any source or redaction deltas separately from compression errors.
- [ ] Reference round-trip covers 11,923,092 terms and 982,310,679 positions. The publishable export has zero unexplained ID, field or position differences. All 20 raw-query cases agree with their reference in both engines.
- [ ] Exact record counts on the reference are `grape soda` 9, `pizza` 986, `rothschild` 11,961, `jerky` 402, `soda grape` 0 and `pizza and grape soda` 8. The explicit variant unions yield 1,021 for pizza, 12,005 for Rothschild and 402 for jerky. Switching back restores exact results.
- [ ] An alternate-only match opens the right passage. Reader close restores result position and focus. A search with no text match, an unavailable excerpt, a throttled request and an offline search have distinct, recoverable states.
- [ ] No search pack loads on initial archive visit. After directory setup, each of the four primary exact searches transfers at most 150 KB of position and first-ten ID data before excerpts. The common-word phrase stays below 1 MB. Measure directory and excerpt bytes separately. No query downloads a whole multi-GB object.
- [ ] A browser network trace of live search shows no requests to Ice and no query text sent to a server. Anonymous direct S3 reads fail. Valid CloudFront partial responses work cold and warm. Malformed responses never produce false zero counts. Rate controls and rollback are demonstrated without disrupting visitors.
- [ ] All four tabs, sender and topic filters, existing reader links, `messages.html` and all 30 legacy page links still work. No horizontal overflow or unexpected console errors at the declared sizes. Record keyboard, reduced-motion, contrast and visual review findings before closing.

## Dependencies

The Ice snapshot and prototype files are external build inputs. AWS execution requires an identified account with deployment access and plan eligibility. The site remains plain HTML, CSS and JavaScript. No dependency on a running Ice service.

## Risks & Mitigations

- **Public reconstruction.** Treat downloadable positions and text as public. Apply redactions before packing both. Keep the raw database, local source paths and unpublished material off the distribution.
- **Traffic and cost.** At eight reads and 120 KB per search, 100,000 searches use 800,000 requests and 12 GB before directory reads, excerpts and retries. The [Free plan](https://aws.amazon.com/cloudfront/pricing/) lists 1 million requests, 100 GB transfer and 5 GB of S3 storage credit per month. Two 2.84 GB versions temporarily occupy 5.68 GB. Monitor origin reads and storage, document retention and recheck pricing before launch. The model is an estimate, with no guarantee of zero cost.
- **Mixed versions or stale caches.** Use immutable objects, an explicit compatibility version and a reversible pointer. Keep curated browsing available if the remote index fails.

## Out of Scope

PDF hosting or rendering, universal PDF page mapping, new OCR or media transcription, expanding the curated message parser, changing timeline search, moving the site or DNS, user accounts, and serving public queries from Ice.

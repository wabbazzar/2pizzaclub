# 004 — Search the Epstein archive in the browser with S3 and CloudFront

- **Status:** Complete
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

Delegation: subagent for the configuration. The operator verifies the intended account, plan and live resource changes.

### Phase 6 — Publish and validate the snapshot (5 points)

Add the version publisher and hosted browser checks under `tools/efta-search/`. Upload the complete release, compare object integrity and run the real client against CloudFront before switching production. Exercise rollback, including an older cached client.

Delegation: subagent for publication tools. The operator verifies actual origin and edge behavior.

### Phase 7 — Launch and verify live search (3 points)

Set the version pointer in `efta/search-manifest.json`, document rollback and record release evidence. Land through repository CI per `CLAUDE.md:79`. Confirm the public Pages route, CloudFront reads and existing archive flows after deployment.

Delegation: inline for the one-file pointer and live verification gates.

## Testing Strategy

- Use snapshot `research/queries.json`, `benchmarks.csv`, `answers.json` and `forms.json` as reference evidence. Compare IDs, fields and token positions, including negative controls. Keep a small standalone fixture for CI and run full snapshot comparisons offline.
- Follow `.agents/gates.md` for syntax, real tool runs, editorial review, local rendering and deployment. Extend `tools/efta-smoke.mjs` without weakening its external-request isolation at lines 26–28. Use a separate hosted check for real CloudFront and Pages requests. Test Chromium and WebKit at 390×844, plus 320, 430 and 1280px widths.
- The timeline evidence schema and reel ingest are unchanged. If evidence or capture inputs change, the configured checks are `node tools/build-rag-index.mjs && node tools/rag-eval.mjs` (5/5) and `node tools/build-bundle.mjs` per `.agents/config.toml`, `sources/SCHEMA.md` and `tools/INGEST-SOP.md`.

## Acceptance Criteria / Definition of Done

- [x] An anonymous visitor can search from Findings or either Messages tab. The iMessages zero result for `grape soda` offers a one-action path to all nine records, including `EFTA02647479`, without retyping or changing message counts.
- [x] The pinned snapshot reconciles 1,437,923 IDs, including 210 without text. All 8,260 curated IDs and all 10,094 site excerpts are represented. Report any source or redaction deltas separately from compression errors.
- [x] Reference round-trip covers 11,923,092 terms and 982,310,679 positions. The publishable export has zero unexplained ID, field or position differences. All 20 raw-query cases agree with their reference in both engines.
- [x] Exact record counts on the reference are `grape soda` 9, `pizza` 986, `rothschild` 11,961, `jerky` 402, `soda grape` 0 and `pizza and grape soda` 8. The explicit variant unions yield 1,021 for pizza, 12,005 for Rothschild and 402 for jerky. Switching back restores exact results.
- [x] An alternate-only match opens the right passage. Reader close restores result position and focus. A search with no text match, an unavailable excerpt, a throttled request and an offline search have distinct, recoverable states.
- [x] No search pack loads on initial archive visit. After directory setup, each of the four primary exact searches transfers at most 150 KB of position and first-ten ID data before excerpts. The common-word phrase stays below 1 MB. Measure directory and excerpt bytes separately. No query downloads a whole multi-GB object.
- [x] A browser network trace of live search shows no requests to Ice and no query text sent to a server. Anonymous direct S3 reads fail. Valid CloudFront partial responses work cold and warm. Malformed responses never produce false zero counts. Rate controls and rollback are demonstrated without disrupting visitors.
- [x] All four tabs, sender and topic filters, existing reader links, `messages.html` and all 30 legacy page links still work. No horizontal overflow or unexpected console errors at the declared sizes. Record keyboard, reduced-motion, contrast and visual review findings before closing.

## Dependencies

The Ice snapshot and prototype files are external build inputs. AWS execution requires an identified account with deployment access and plan eligibility. The site remains plain HTML, CSS and JavaScript. No dependency on a running Ice service.

## Risks & Mitigations

- **Public reconstruction.** Treat downloadable positions and text as public. Apply redactions before packing both. Keep the raw database, local source paths and unpublished material off the distribution.
- **Traffic and cost.** At eight reads and 120 KB per search, 100,000 searches use 800,000 requests and 12 GB before directory reads, excerpts and retries. The [Free plan](https://aws.amazon.com/cloudfront/pricing/) lists 1 million requests, 100 GB transfer and 5 GB of S3 storage credit per month. Two 2.84 GB versions temporarily occupy 5.68 GB. Monitor origin reads and storage, document retention and recheck pricing before launch. The model is an estimate, with no guarantee of zero cost.
- **Mixed versions or stale caches.** Use immutable objects, an explicit compatibility version and a reversible pointer. Keep curated browsing available if the remote index fails.

## Out of Scope

PDF hosting or rendering, universal PDF page mapping, new OCR or media transcription, expanding the curated message parser, changing timeline search, moving the site or DNS, user accounts, and serving public queries from Ice.

## Execution contract

Run with `execute-ticket` on Ice. The owner selected AWS and requested execution of the public launch. Use the personal profile in us-east-1, Free only, no paid upgrade. Keep the original raw benchmark as an audit reference. Report any redaction differences against it, including offsets. Recheck the same cases against the reviewed database with zero encoding loss. Never expose local reports or raw inputs.

**Baseline, 20 Dec 2026** at 827ba92. `node --check efta/archive.js`, `node tools/rag-eval.mjs` (5/5), both browser engines in the local gate below, live HTTPS 200 and lifecycle check passed. `python3 -B "$SNAP/search.py" "grape soda"` returned nine IDs. Installed SQLite FTS5 works. AWS STS verified the personal account ending 8157. CLI 2.32.33 lacks Pricing Plan Manager. boto3 1.45.5 listed zero subscriptions. No changes to existing distributions or buckets.

### Builder briefs and gates

Each phase above takes the indicated files, requirements and checks below as its brief. Use the repository root, `SNAP=$HOME/data/epstein-files/work/search-20261220`, `OUT=/tmp/efta-004` (private build directory) and `S=tools/efta-search`. Record any final command spelling in the ledger. Use `git diff --check` and `node --check` on every changed JS module. Keep build products out of Pages.

1. Inventory via `python3 -B "$S/reference.py" "$SNAP"`. Verify source hashes, ID sets and benchmark counts. Include rebuild instructions in the tool README and fix CLAUDE.md.
2. Export via `python3 -B "$S/export.py" "$SNAP" "$OUT"`. Independently decode against the reviewed FTS vocabulary, check text, record maxima and inspect redaction statistics before upload. Fail on a missing block or any unexplained delta.
3. Run `node "$S/check.mjs" "$OUT"` against a loopback byte server. Compare both engines to the oracle on IDs, positions, counts and bytes. Test malformed and ignored ranges and cancellation.
4. Run the local gate below and the record journey with local packs at each required width. Inspect actual screenshots, keyboard navigation, scroll restoration, failure recovery and query isolation. Do not require external access in CI.
5. Verify `aws sts get-caller-identity` privately, save configuration before changes, deploy only dedicated resources. Verify `aws cloudfront get-distribution --id "$DIST"`, Free subscription, WAF rule, S3 public access block and anonymous denial. Use `curl -sSi -H 'Origin: https://2pizzaclub.com' -r 2-5 "$CANARY"` twice and read four bytes in each browser. On failure keep the pointer absent and disable only the new distribution using its latest config and ETag.
6. Verify upload checksums and metadata for every named object, repeat the browser gate with the hosted base, interrupt a partial read, and test switching to curated-only and back locally. Keep all earlier versions addressable. Reject overwrites.
7. Run all gates, `~/code/shipyard/scripts/ticket-lifecycle.sh --project "$PWD" --check`, then `git pull --rebase` and `~/code/wabbazzar-ice/scripts/land.sh`. Watch Pages CI, curl the pointer and run the real nine-hit journey on https://2pizzaclub.com/efta/. Roll back the first pointer with `git rm efta/search-manifest.json` and a rollback commit through the same CI path. Keep the CDN available to clients pinned to an earlier release.

Local gate in a fresh shell

```bash
set -e
python3 -m http.server 8744 --bind 127.0.0.1 >/dev/null 2>&1 &
server=$!
trap 'kill "$server" || true' EXIT
sleep .5
kill -0 "$server"
curl -fsS -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8744/efta/
node tools/efta-smoke.mjs http://127.0.0.1:8744
node tools/rag-eval.mjs
```

Every delegated brief includes this return contract. Return at most 40 lines with changed files, commands and exit codes, measured evidence and precise blockers.

> Converge honestly or report the precise blocker with the actual evidence — NEVER fake green, weaken a check, or hand-wave "should work". Run the real command, read the real file, curl the real port, and report exact output (exit codes, JSONL lines, HTTP codes), not adjectives.

## Ledger

- Phase 1 plan · builder: subagent (1 agent). Pin and independently verify source inventory and reference results.
- Phase 2 plan · builder: subagent (1 agent). Build a reviewed derivative and verify binary posting and passage blocks outside the web root.
- Phase 3 plan · builder: subagent (1 agent). Implement the worker in parallel against the agreed block schema. Verify on the real release before integration.
- Phase 5 and 6 tooling plan · builder: subagent (1 agent per phase, same builder). Prepare dedicated AWS provisioning and immutable publication in isolation while local exports run. Operator owns every cloud mutation and the independent access, integrity and rollback gates. IAM simulation returned allowed for all nine requested CloudFront, WAF, S3 and subscription actions.
- Phase 4 plan · builder: subagent (1 agent). Build against deterministic local browser fixtures in isolation. Review scope copy and keyboard, Back, reader and mobile flows against real data before cutover.
- Phase 1 verified · `python3 -B tools/efta-search/reference.py` passed 8 synthetic cases. The same script with the staged snapshot and `--volumes` verified 33 local hashes and 18 upstream hashes, 23,124 House mappings, 1,437,923 IDs (210 empty, 1,008,181 alternates), all 8,261 references including EFTA02156437 without a curated excerpt and 10,094 excerpts. All 20 exact and 3 plural checks passed. Recompiled the private research roundtrip.cpp and compared all 11,923,092 terms and 982,310,679 positions, zero mismatches. Used an SSD copy after the HDD scan stalled.
- Phase 1 commit `1ce7179`. Phase 2 rejected the first export. A full-line mask and street-address mask removed 980 of 4,550 Zorro Ranch hits. A second scan also found 17 overlapping contact patterns. Nothing from that build was uploaded. Rebuilt as `20261220-v2` with repeated email masking, passage boundaries and removal of building and unit identifiers while retaining street names. Used `OUT=/tmp/efta-004/v2` and the SHA-verified inputs. The automated pass cannot guarantee removal of every identifier.
- Phase 2 follow-up · the v2 decoder passed, but `audit.py` exited 1 with 11 residual identity cues in six records. Held the upload. In v3 the complete masking pass repeats until stable. Recomputed the six affected rows from source, rebuilt their FTS postings and repacked every object. See [export measurements](../../../tools/efta-search/EXPORT.md) for per-query deltas. Public exact counts of 9, 985, 11,960 and 402 reflect one identity-related omission each for pizza and Rothschild. The three plural counts are 1,020, 12,004 and 402. All 19 grape soda starts survive, 11 at shifted offsets.
- Phase 2 verified · `test_export.py` 4/4, strict C++ syntax passed. `audit.py` scanned all 1,437,923 rows with no remaining detector hits. Independent `export.py "$STAGED" "$OUT" --verify` exit 0 for all 11,592,558 terms, 964,989,794 positions and 2,474,792 passage blocks. Excluded 2,947 synthetic boundaries. Largest decoded block 1,086,913 bytes. Eight gzip files total 3,881,582,941 bytes. No products in Git.
- Phase 2 commit `e745172`. Fresh source review matched every column of all 1,437,923 rows and the review aggregates. SQLite rank 1 integrity passed.
- Phase 3 verified · generated Unicode table reproduced byte for byte. Node syntax and service worker pointer, range and external bypass checks passed. `node tools/efta-search/check.mjs` rejected malformed responses, cancellation, bad hashes and missing pointers, preserving an already pinned client during rollback. With `$OUT=/tmp/efta-004/v3`, both browsers matched every offset on 20 cases and 3 unions, including 967,942 records for standalone “and”. Position and ID bytes 62,829 / 36,356 / 81,302 / 49,578 / 397,586. Setup 875,295 bytes, first excerpts 10,280–35,290. Local port 8760 HTTP 200, both smoke suites passed, RAG 5/5.
- Phase 3 commit `536c5b9`. Phase 4 verified · port 8761 HTTP 200. Both engines passed scope, filters, transfers, Back, reader, focus, reload, plural, retries, offline, isolation and 30 legacy paths. RAG 5/5. `check.mjs "$OUT" --journey` with real data passed twice, 21 reads including 18 partials, EFTA02647479 and alternate-only EFTA01304988. Reviewed reduced-motion screenshots at 320, 390, 430 and 1280 px. Stacked controls, clear keyboard outline, visible passage mark and no horizontal overflow. Ink, link, muted and highlighted contrast ratios 15.98, 8.63, 6.58 and 12.36 to one. No chapter or evidence inputs changed.
- Phase 4 commit `3b22f22`. Phase 5 verified · `provision.py provision` idempotent, `status` Free ACTIVE, Deployed. Fresh dedicated deployment only. OAC signed reads, four S3 public-access controls enabled. Direct S3, outside-prefix and POST requests received 403. Managed uncompressed caching and managed CORS-With-Preflight exposed bytes 2–5/16 as 2345 in both browsers, cold and warm 206. A temporary prelaunch threshold of 10 triggered a genuine 403 with CORS. Restored 2,000 per IP over 300 seconds using the saved ACL and lock token. Verified 206 again after propagation. State and backups live outside Git.
- Phase 5 commit `9819b3e`. Phase 6 verified · boto3 1.45.5 offline tests 3/3. Ran `publish.py "$STATE" "$OUT/release" --account "$ACCOUNT" --reviewed` twice, all eight objects and manifest SHA-256, size and untransformed immutable headers matched. S3 IsPublic false, anonymous text GET 403. Interrupted a 1 MiB CloudFront range after 15,752 bytes and retried successfully with 206. `node tools/efta-search/check.mjs "$OUT" https://d3scwkk45c57h3.cloudfront.net/releases/20261220-v3` passed all 23 cases in each engine against AWS from the simulated Pages origin, 400 requests per engine. Private operator record includes account, plan, projected S3 reads, limits and 14-day minimum rollback window. No earlier release to retire.
- Phase 6 commit `e10e54a`. Phase 7 plan · builder: inline (one small release pointer and operator verification gates). Test the exact Pages files with the live CDN, then land through CI and repeat against the public origin. Roll back by removing only the pointer through CI and leaving old packs available for pinned readers.
- Phase 7 release gate · candidate pointer pins `20261220-v3`, SHA-256 `c58427510b6274c966d6d3212f5632fd747d0499c7dc39b823d89172726697d0`. Served the candidate at 8762 against live CloudFront. Both mobile browsers confirmed 0 iMessages → 9 records → highlighted passage → focus restored, 12 CDN reads including 9 ranges. Network traces contained no Ice traffic or query strings. Repeated fixture, range, local full-snapshot and journey tests, HTTP 200 smoke at 8763, syntax and RAG 5/5. Owner notification deliberately stubbed per the project gate, with the result reported in the interactive session.
- The release commit includes this ticket and the pointer. After CI lands, verify the public deployment using `node tools/efta-search/check.mjs "$OUT" https://d3scwkk45c57h3.cloudfront.net/releases/20261220-v3 --journey`. Save the Pages commit and public results in the private operator record alongside the AWS verification. Keep the packs available for pinned readers after pointer rollback.

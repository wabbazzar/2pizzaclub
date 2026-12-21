# 005 — September 11 chronology and local research assistant

- **Status:** Complete
- **Priority:** High
- **Type:** feature
- **Created:** 2026-12-21
- **Owner:** wabbazzar
- **Estimated Points:** 16 (3 + 3 + 5 + 5)
- **Refs:** 004, sources/SCHEMA.md, tools/INGEST-SOP.md

## Summary

Open a linked chronology of September 11, distinguish events from later accounts and let an author question the same records offline.

## Problem and technical context

At 3eb8cbc the chapters in index.html:594–610 group material by subject. The
one-week assertion at sources/evidence/2001-zim-001.json:10 conflicts with its saved
Virginia quote at line 21. The capture transcript at lines 36–39 is a lead.
The browser search in rag.js:15–17 covers evidence only. Ticket 004 and
tools/efta-search/README.md describe a separate local SQLite snapshot.

## Decisions and boundaries

| Decision | Scope |
|---|---|
| Approved | Shared author guidance, 9/11 first, local retrieval and timeline integration. Reserve a full question battery and training for later. |
| Always | Preserve raw artifacts and existing record IDs. Attribute accounts. Show date precision and the selected source. |
| Ask first | Deployment, external research or a paid or hosted model. |
| Never | Add a web framework, expose local inference publicly, commit private indexes or treat a capture as corroboration. |
| Default | A curated first edition. Use dated sources available in the repository. Mark gaps for research. No open owner decisions. |

## Design intent

Readers tracing a claim should see the distance between the event and its documentation on one continuous, ruled chronology. Use a pair of date columns and an expandable citation, stack dates on phones. Cream #FFF8E7 paper, ink #1A1A2E body, blue #1B3FB5 headings and links, yellow #FFD93D current selection, oxblood #922637 for cautions. Bold serif display, sans body and monospaced dates. Favor source access over a decorative chart.

## Phases and acceptance

1. [x] Authoring and Zim (3). Load the same rule in AGENTS.md and CLAUDE.md. Correct the record from the saved clip, preserve provenance, refresh generated data. Test search and render. Delegation: inline (short copy and gate commands).
2. [x] Evidence (3). Add 911/events.json with selected, source-specific events and a prioritized backlog under tools/. Check references and date precision. Delegation: subagent for evidence and backlog.
3. [x] Reading (5). Link /911/ from the chapter. Browse by period, topic, text, source date and event date. Open citations and share filtered views at 390×844 and 1280×900. Delegation: subagent for rendered regression test, orchestrator integrates UI.
4. [x] Research (5). Add a local author tool under tools/ that retrieves beyond the timeline, answers with references and links back to matching events. Document local model feasibility and limitations. Test supported and missing evidence. Delegation: subagent for retrieval and tests.

## Testing strategy, dependencies and risks

Use the project data rebuilds and five fixtures, local browser checks and Python standard library tests. Existing dependencies are in tools/node_modules. Keep incomplete dates conservative, and separate unreviewed matches from reviewed answers. No live system changes or new media.

## Verification and delegation

The builder delegates by default, integrates staged work and repeats every gate before committing. All briefs below share this instruction and return at most 40 lines of files, commands, exit codes, evidence and blockers.

> Converge honestly or report the precise blocker with the actual evidence —
> NEVER fake green, weaken a check, or hand-wave "should work". Run the real
> command, read the real file, curl the real port, and report exact output
> (exit codes, JSONL lines, HTTP codes), not adjectives.

Preflight on 2026-12-21 used a scratch copy, cached transformer, remote fetch disabled and the commands below. The starting index had 3,827 sentences, 5/5 passes and bundle 474/474 records and 170/170 captures. Python SQLite FTS5 table creation succeeded. A headless launch from tools with Playwright reported Chromium 145.0.7632.6. The root returned 200. No specialist manifests or memory configuration.

1. Run `node tools/build-rag-index.mjs && node tools/rag-eval.mjs && node tools/build-bundle.mjs` offline. Require 5/5 and both manifest counts. Check root search for Zim, two weeks and April against the saved clip. Review new copy for source-led attribution, expanded acronyms, chapter fit and no capture references.
2. Build the data and backlog from the evidence manifest and saved excerpts. Add and run `node tools/check-911.mjs` to reject broken source links, invalid dates and duplicate keys. Inspect a sample against the saved text including Zim and the two separate morning accounts.
3. Build and prove the filtered timeline and source disclosures. Run `node --check` on each new or changed JS module. For all rendered checks serve `python3 -m http.server 8744 --bind 127.0.0.1` on a fresh port each pass. Require `curl -fsS -o /dev/null -w '%{http_code}' http://127.0.0.1:8744/911/` = 200. Run `node tools/911-smoke.mjs http://127.0.0.1:8744` at both viewports. Test keyboard and reduced motion, no overflow, filtering, empty state, source access, deep links and failure. Stop the server and check `ps -eo pid,cmd | grep '[c]hrome-headless'` for leftovers.
4. Implement local retrieval and a cited answer path, verify with `python3 -B tools/test_archive.py` and `python3 -B tools/ask.py 'When did Zim move?'`. Check a multi-source query, absent answer and timeline link. Repeat the earlier gates. Graduate with `~/code/shipyard/scripts/ticket-lifecycle.sh --project "$PWD" --graduate <ticket-path>` and check with `--check`. Stage explicit paths on main. Require clean status and no leftover worktrees. No remote publish or notifications during offline work.

## Ledger

Run with execute-ticket.

1. Plan — compare the full Virginia clipping, capture and card. Narrow the claim, add shared instructions and rebuild. Builder: inline (short edits + independent gates).
   Verified 3,829 indexed sentences, 5/5 fixtures, 474 records and 170 captures. At 390 and 1280 px the root returned 200, rendered April and two weeks, and lexical search found one matching card. External assets blocked.

2. Plan — a279bd1 passed. Join selected events to the exact evidence source, verify date precision, clips and coverage, log exclusions. Builder: subagent (1 agent), integration and gates inline.
   34 events, 15 on September 11. Thirteen cited sources have no publication date here. Verified the complete Zim passage and the school account against the images and the appointment against the interview quote. The Flight 11 clip distinguishes nine attendants from two pilots.

3. Plan — fb67314 passed. Integrate the single chronology with the main chapter and verify responsive controls and source access. Builder: subagent (1 agent) for the browser suite, orchestrator for the reading surface and verification.
   Chromium at 390×844 and 1280×900 returned 200, exercised filters, reset, keyboard focus, deep links, source image, reload and failed load. No viewport overflow, also checked at 320 px. Replaced a clipped phone placeholder, removed a duplicate footer link, kept two dates above each phone entry and a blue ruled column on desktop. “No events match these filters” and “Could not load the timeline” are distinct. Root search still found the corrected card. Each browser closed. Unrelated browser processes left alone.

4. Plan — 764d725 passed. Integrate retrieval, test local models with exact passage checks and document the training decision. Builder: subagent (1 agent) for CLI and retrieval tests, orchestrator for local inference and gates.
   Final verification on 2026-12-21 passed 11 archive tests and 5/5 search fixtures. The bundle contains 474 records and 170 captures. The read-only reference phrase returned nine snapshot matches. Gemma 3 12B and Qwen3 4B picked the move timing and both personal accounts. Free-form experiments overstated evidence, so the author tool renders original passages and checks the selected IDs. A missing NORAD reference triggered abstention. The review caught duplicate insurance coverage copy. Split out the binders, made its citation self-contained and added a duplicate date/source check.

   Retested 34 events and 15 entries on the day at both declared widths, including reload, keyboard, clip and failure. Local HTTP 200 on / and /911/. The CLI comparison link opened both matching events. Applying September 19, 2001 left only Lutnick’s cited account. All servers and browsers launched for this run closed. Owner notification stubbed locally for offline work. No deployment. Training and the full benchmark are reserved as planned in tools/ask.md. Final commit includes this ledger entry.

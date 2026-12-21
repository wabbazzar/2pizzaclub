# 005 — September 11 chronology and local research assistant

- **Status:** Draft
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

1. [ ] Authoring and Zim (3). Load the same rule in AGENTS.md and CLAUDE.md. Correct the record from the saved clip, preserve provenance, refresh generated data. Test search and render. Delegation: inline (short copy and gate commands).
2. [ ] Evidence (3). Add 911/events.json with selected, source-specific events and a prioritized backlog under tools/. Check references and date precision. Delegation: subagent for evidence and backlog.
3. [ ] Reading (5). Link /911/ from the chapter. Browse by period, topic, text, source date and event date. Open citations and share filtered views at 390×844 and 1280×900. Delegation: subagent for rendered regression test, orchestrator integrates UI.
4. [ ] Research (5). Add a local author tool under tools/ that retrieves beyond the timeline, answers with references and links back to matching events. Document local model feasibility and limitations. Test supported and missing evidence. Delegation: subagent for retrieval and tests.

## Testing strategy, dependencies and risks

Use the project data rebuilds and five fixtures, local browser checks and Python standard library tests. Existing dependencies are in tools/node_modules. Keep incomplete dates conservative, and separate unreviewed matches from reviewed answers. No live system changes or new media.

# 006 — Ask the archive in the private timeline preview

- **Status:** Ready
- **Priority:** High
- **Type:** feature
- **Created:** 2026-12-21
- **Owner:** wabbazzar
- **Estimated Points:** 8 (3 + 5)
- **Refs:** 005 and the request to use Tailscale and include the local agent in the demo

## Goal and reproduction

Ask a question in the timeline from another device, inspect citations and follow a result into the chronology. The previous preview was a stopped loopback server. On 2026-12-21 `curl -sS http://127.0.0.1:8744/911/` exited 7. No listener, intact assets. A private static snapshot over Tailscale corrected access. At 2be451b the live mobile preview showed 34 events and zero #assistant elements. GET /ask/ returned 404. The former tests covered a temporary local server and CLI links only. The new gate exercises the actual HTTPS origin and an answer after the client reconnects.

## Decisions

| Decision | Scope |
|---|---|
| Approved | Private preview only on the already allocated Tailscale Serve HTTPS port 11451. Keep the normal site static. |
| Always | Use the local selector in tools/answer.py:22–96, the published evidence corpus, explicit citations and optional event restriction from 911/chronology.mjs:22–32. |
| Ask first | Public deployment, external inference or expansion to raw leads. |
| Never | Expose Ollama or the repository root, accept arbitrary model names, log prompts, install a framework or pass unreviewed material to the model. |

## Design

A reader moves from a question to an exact passage and then to a dated event. Put one prominent question line above the date controls. Use blue #1B3FB5 for actions, cream #FFF8E7 paper, ink #1A1A2E text, yellow #FFD93D emphasis and #922637 errors. Serif heading, sans controls, stacked mobile results. Preserve the vertical date rail and clear keyboard focus.

## Phases and definition of done

The orchestrator integrates, personally repeats gates and owns commits. Both delegation briefs return files, commands, exit codes, evidence and blockers in at most 40 lines.
> Converge honestly or report the precise blocker with the actual evidence —
> NEVER fake green, weaken a check, or hand-wave "should work". Run the real
> command, read the real file, curl the real port, and report exact output
> (exit codes, JSONL lines, HTTP codes), not adjectives.

1. [ ] Serve only bounded same-origin questions on loopback 8744. Delegation: subagent for tools/agent_server.py and tools/test_agent_server.py. Use Python stdlib, selected passages and reviewed records. Test malformed input, origin, limits, missing evidence and source projection with `python3 -B tools/test_agent_server.py` and `python3 -B tools/test_archive.py` (11 tests at baseline).
2. [ ] Integrate the form and test both scopes, cited result, filter link, empty result and failure in 911/. Delegation: subagent for tools/agent-smoke.mjs. Verify every changed JS with `node --check`. Use `node tools/agent-smoke.mjs "$BASE"` on the private origin and inspect screenshots at 390×844 and 1280×900. Repeat phase 1. Run `node tools/check-911.mjs`, local `node tools/911-smoke.mjs http://127.0.0.1:8752` against a temporary static server and stop it. Confirm the launched browsers closed with ps.

## Service gates and rollback

Use the active systemd user manager. Install the new preview service only, run `systemctl --user daemon-reload`, `systemctl --user enable --now 2pizza-preview-agent.service`, then `systemctl --user is-active 2pizza-preview-agent.service`. Add only the /ask mount via `tailscale serve --bg --https=11451 --set-path=/ask http://127.0.0.1:8744`. Verify `tailscale serve status`, HTTPS GET and POST through the tailnet, HTTP 200 and refusal of unknown API paths. Undo via `tailscale serve --https=11451 --set-path=/ask off`, `systemctl --user disable --now 2pizza-preview-agent.service` and restoring the original static snapshot. No timer, public DNS, Funnel, external notifications or remote push. Keep the private demo running.

## Ledger

1. Plan — build and gate the fixed private API. Builder: subagent (1 agent).
   The loopback suite passed 7 tests with a stub selector, including unknown paths, origin, body and scope constraints, response projection, busy and upstream errors. All 11 archive tests passed.

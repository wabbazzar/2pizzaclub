# Searching the local archive

From the repository root, use Python 3.11+ with the standard library. The retrieval commands read local files only. They do not contact the linked sources or write an index.

```sh
python3 -B tools/ask.py 'When did Zim move?' --limit 1
python3 -B tools/ask.py 'Compare Lutnick and Silverstein' --limit 2
python3 -B tools/ask.py 'airline put options' --json
python3 -B tools/test_archive.py
```

The default scope searches the public event summaries, evidence claims, source labels and stored quotations in the regenerated bundle, plus enabled chapter narratives. It excludes draft records, internal notes, capture and reel citations. The result retains the editorial status. An event uses only its designated citation. A record lists all eligible citations, which may each support different parts of the claim. A chapter supplies context. Check the original passage before adopting any claim. An event and its parent record can repeat a source and count as a single line of evidence.

Use short clauses. Each needs all the significant words in the same entry, with light suffix matching and common variants such as “9/11” and “September 11.” Search treats “and” and “versus” as comparisons and interleaves the matching groups. If a group has no match, try each side separately. A missing match can reflect word choice or a gap in the collection. The tool does not infer that something never happened. Sort or filter dates in the timeline. A source date may be unknown or less precise than a day.

`--json` returns the question, scope, results and a relative timeline link when available. Each result includes text, kind, ID, path, status and sources. Events also carry title, date and published. A date can begin with “before” when that is all the source supports. A timeline link selects **all** events attached to the matching evidence IDs. For local browsing run `python3 -m http.server 8744 --bind 127.0.0.1` and append the link to `http://127.0.0.1:8744`.

## Separate lead searches

These scopes require an explicit choice. Results are unreviewed material, never automatic corroboration. Keep research queries and raw results outside Git and the web root.

| Scope | Search target |
| --- | --- |
| `captures` | Manifested transcripts, including headers |
| `messages` | Curated iMessages and email subject lines |
| `findings` | Individual text fields in finding rows and their sample passages |
| `docs` | Local document excerpts under `efta/docs` |
| `snapshot` | Full local SQLite snapshot, including alternate text extractions |

```sh
python3 -B tools/ask.py --scope captures 'couple of weeks'
python3 -B tools/ask.py --scope snapshot 'grape soda' --limit 3
```

Use a short phrase or document ID. The first four scopes scan in file order using case-insensitive substring matching with flexible whitespace. The snapshot uses a literal FTS5 phrase in row order. It requires the static database described in [the archive search reference](efta-search/README.md), opened read-only at `~/data/epstein-files/work/search-20261220/search.sqlite3` or an explicit `--snapshot PATH`. Supply only a finished, immutable snapshot. A missing database is an error. Each scope returns at most `--limit` matches (default 6, maximum 50).

## Local model selection

```sh
python3 -B tools/answer.py 'When did Zim move?'
python3 -B tools/answer.py --model qwen3:4b 'Compare Lutnick and Silverstein on the morning of September 11'
```

This optional command requires an installed model and Ollama running at 127.0.0.1 on port 11434. Gemma 3 12B is the default for this pilot. The command never downloads weights. If strict search has no eligible matches, it uses Node, the existing tools dependencies, the bundled MiniLM model and rag-index.json to find related records offline. It sends a bounded selection of editorial text and stored quotations to the local model. No raw research scope is available to the model.

The model picks up to three passage numbers. The tool verifies membership, collapses repeated quotations and returns the original words with provenance and a link to the relevant timeline selection. A match can be irrelevant or incomplete. A record status describes the editorial record. It does not confirm every statement a witness made. Source dates in the timeline apply only to the specific citation shown.

If no support is found, try individual names or phrases with ask.py. The system may miss aliases or omit a long record. A missing uppercase acronym can also trigger abstention. A selected excerpt alone cannot establish motive, causation or corroboration. Inspect the original before editing. See [the September research log](september-research.md) for prior decisions.

## Fine-tuning feasibility · 2026-12-21

**Defer training.** A source correction and careful passage selection addressed two distinct failures observed here. Free-form drafts sometimes misquoted records, cited irrelevant excerpts or described a personal account as corroboration. An earlier experiment also showed that omitting the paragraph around the Zim highlight lost the April announcement. Repairing missing context at retrieval time applies to every model and takes effect as soon as a record is updated.

The local Ollama installation ran Gemma 3 12B and Qwen3 4B with an 8,192-token context. In a small selection check, each surfaced the Virginia move timing and both morning accounts. The missing NORAD timing triggered the tool’s acronym check before inference. This is a software smoke test, insufficient to rank models. The default Python environment reported PyTorch 2.9.1+cu128, no available CUDA device and no PEFT or Transformers installation. The two graphics devices reported AMD vendor IDs and about 16 and 2 GiB of video memory. Inference worked. Training compatibility, peak memory and runtime remain unmeasured. No packages were installed and no weights changed.

After the evidence pass, freeze a revision of the archive and prepare a human-reviewed question set with acceptable passages, dates and reasons to abstain. Split by source family and event so a related card, quotation and transcript stay on the same side. Include conflicting reports, multi-person questions, wrong premises, date cutoffs, unrelated retrieval hits and missing evidence. Keep the final evaluation private and out of the retrieval corpus.

Measure retrieval of all required sources, correct attribution, unsupported assertions, correct abstention and latency separately. Compare the same questions using lexical retrieval, semantic fallback and candidate selection with each model. For failures, supply the correct evidence manually and retest. If the errors disappear, work on indexing and coverage. If repeated attribution or instruction errors persist with the right context, try a small low-rank adapter on reviewed examples in an isolated compatible environment. First verify local training support, rights to training examples, memory headroom and rollback. Keep the adapter only if it improves held-out answers without increasing unsupported claims or reducing abstention. Never train on unreviewed leads or the held-out battery.

## Private browser demo

Open `/911/` on the Tailscale HTTPS preview. **All records** uses the same reviewed evidence and semantic fallback as the local selector. **Visible events** restricts candidates to the event IDs on screen at submission, including any publication cutoff. **Show related events** selects records in the timeline. Choosing the visible scope retains the submitted filters. A record may cover more than one event.

The preview uses Tailscale Serve on port 11451. The root is an exported copy of the static site and the `/ask` mount proxies the loopback adapter on port 8744. The user service `2pizza-preview-agent.service` runs `/usr/bin/python3 -B tools/agent_server.py --origin "$BASE"` from this checkout, with the exact private HTTPS origin substituted for BASE. It starts on login through the user service manager. Only the private preview needs this service. No browser request goes directly to Ollama.

When refreshing the preview, keep the site export and the adapter’s evidence files at the same revision. Copy the published assets only. Keep tools, Git metadata and local databases outside the served directory. Restart the adapter after editing its Python code. With BASE set to the preview origin, run `node tools/agent-smoke.mjs "$BASE"` for real browser requests. To retire the assistant alone, remove the mount with `tailscale serve --https=11451 --set-path=/ask off` and run `systemctl --user disable --now 2pizza-preview-agent.service`. Port 11451 is dedicated to this demo.

## Comparing retrieval with Folio

Revisit Folio’s retrieval experiments at the next archive evaluation and when either project changes its model or passage selection. Both projects use MiniLM. Folio’s DeBERTa reranking experiment gives us a candidate to test once the September 11 question set is reviewed. Confirm the exact checkpoint, scoring objective, input length and license with Folio first.

Keep the eligible records, candidate pool, Gemma prompt and passage budget fixed. Compare current ordering with reranking the same question–passage pairs before the budget is applied. Score where the first supporting passage lands, coverage of both sides of a comparison, missed answers, false matches and added time on this machine. Include questions about access to the North Tower, deliberately similar names, date cutoffs, paraphrases and questions the archive leaves open. A missing candidate calls for a separate retrieval test. Preserve scope filters and verify every returned passage against its stored text and source.

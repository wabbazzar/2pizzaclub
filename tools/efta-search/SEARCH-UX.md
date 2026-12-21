# Reviewing archive search

Someone checking a claim needs to see why a record matched before deciding which source to read. The list should feel like an index of passages, with one continuous route from the search box to the highlighted words in the source.

## Reading order

Start in All records. Keep the input in place while typing, make Enter immediate and give Guide, iMessages and Email their own explicit scopes. People and Topics retain their directory filters. A sender selection also narrows the search. Older unscoped searches from Messages and the guide open in All records.

Each row links to a record and shows its ID, match count, highlighted passage and collection. The highlight connects list and reader. The reader identifies alternate transcriptions and keeps the document ID and match navigation visible. Counts include hits in different transcriptions of the same ID. They do not count independent events.

[Baymard’s snippet study](https://baymard.com/research-articles/search-snippets) found that showing why a result matched helped people make decisions from the list. We applied that idea to the paragraph or transaction containing the phrase. [Nielsen Norman Group’s results analysis](https://www.nngroup.com/articles/anatomy-search-results-page/) informed the grouping of a direct link, source and excerpt. The status text follows [W3C guidance on search feedback](https://www.w3.org/WAI/WCAG22/Understanding/status-messages.html). These sources informed the design. We did not conduct a user study.

## Visual choices

| Role | Color | Use |
| --- | --- | --- |
| Paper | #fffcf4 | Page, pinned input and reader |
| Ink | #171f34 | Headings and excerpts, 16.0 to 1 on paper |
| Blue | #193eb2 | Links, active scope and keyboard focus, 8.6 to 1 on paper |
| Muted | #505c72 | Sources and status, 6.6 to 1 on paper |
| Rule | #d3d6db | Row separators |
| Yellow | #ffde59 | Matched text, 12.4 to 1 with ink |

Noto Serif Display sets the title. Lato sets controls and 16–17 px excerpts. Monospaced IDs align repeated references. The reader uses 20 px serif type and retains source line breaks. The narrow layout stacks the source under the excerpt and keeps navigation at the bottom. At desktop widths the section list moves to the left and the reader opens beside the list.

## Critique and checks

- A list of IDs and repeated actions made each result a guess. Removed the repeated “Read passage” action and made the whole excerpt a link. The input stays accessible when scrolling.
- The first fixed-length previews joined unrelated transactions, timestamps and signature text. Prefer paragraph and amount-line boundaries and end before common signature or attachment delimiters. Use a bounded word window when those boundaries are unavailable. The excerpt is contiguous. The reader gives more context from the original extraction.
- Inspected real results at 320, 390, 430 and 1280 px. Three matching messages fit above the bottom navigation at 390 × 844. The first reader design scrolled its source details away. The revised header kept the ID, transcription and match position visible over the highlighted passage.
- “Searching all records…” leads to a count or “No records match this phrase” with spelling and word-order guidance. A failed excerpt leaves its record link available to retry. Search failure and offline states remain distinct from zero results.
- Verified keyboard entry, Escape, browser Back, reload, focused result restoration, plural toggling, source text escaping, direct links, failed requests, reduced motion and horizontal fit with Chromium and WebKit. A mobile Chromium pass also replaced a deliberately stale cached archive module while controlled by the updated service worker.
- The verified release matched SQLite for 20 exact queries and three plural unions. The live index format, source material and matching rules are unchanged. Previews fetch extra text ranges for at most ten records on the current page, three at a time. Search terms stay in the URL fragment. A shared link includes the query.

Run `node tools/efta-smoke.mjs http://127.0.0.1:8781` with the repo served locally on that port. Use `node tools/efta-search/check.mjs "$OUT" --journey` with a reviewed build for the two real search journeys. See [the reference checks](EXPORT.md) for the full verification commands.

// Run after curation or adding source files. Keep the 10 MB of excerpts out of
// the critical path. Read the published deck only, never the uncurated input.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const file = (name) => new URL(name, import.meta.url);
const { pages, generated_at } = JSON.parse(readFileSync(file('findings.json')));
const people = [];
const topics = [];
const research = [];
const details = { profiles: [], analysis: {} };
// Preserve the numbering in the original deck, including its injected pages.
const legacy = ['intro=1', 'intro=2', 'intro=3', 'intro=4'];
for (const page of pages) {
    if (page.kind === 'narrative_finding') {
        legacy.push('all', 'crossrefs');
    } else if (page.kind === 'person_dossier') {
        legacy.push('people&jump=' + encodeURIComponent(page.rows[0].name));
        details.profiles.push(...page.rows);
        for (const { name, by_dataset } of page.rows) people.push({ name, by_dataset });
    } else if (page.kind === 'topic_search') {
        legacy.push('topic=' + encodeURIComponent(page.topic));
        const by_dataset = {};
        for (const { dataset } of page.rows) by_dataset[dataset] = (by_dataset[dataset] || 0) + 1;
        topics.push({ name: page.topic, by_dataset });
    } else {
        const key = page.kind + (page.page > 1 ? '-' + page.page : '');
        if (research.some((item) => item.key === key)) throw Error('Duplicate research key ' + key);
        legacy.push('research=' + key);
        details.analysis[key] = page;
        research.push({ key, title: page.title, kind: page.kind });
    }
}
const docs = readdirSync(file('docs/')).sort();
const ids = (ext) => docs.filter((name) => name.endsWith(ext)).map((name) => name.slice(0, -ext.length));
// Search the IDs linked from public entries, excluding unrelated files that
// happen to be stored in docs/. Flag references without an excerpt up front.
const references = new Set();
for (const page of pages) {
    for (const row of page.rows) {
        if (row.doc_id) references.add(row.doc_id);
        for (const id of row.sample_doc_ids || []) references.add(id);
        for (const sample of row.samples || []) references.add(sample.doc_id);
    }
}
const { page: crossrefs } = JSON.parse(readFileSync(file('crossref.json')));
for (const group of crossrefs.groups) {
    for (const row of group.rows) {
        for (const source of row.sources) references.add(source.bates);
    }
}
const { imessages, threads } = JSON.parse(readFileSync(file('messages.json')));
for (const message of imessages) references.add(message.doc_id);
for (const thread of threads) {
    for (const message of thread.messages) references.add(message.id);
}
const available = new Set(ids('.json'));
const missing = [...references].filter((id) => !available.has(id));
writeFileSync(
    file('catalog.json'),
    JSON.stringify({
        generated_at,
        people,
        topics,
        research,
        legacy,
        scans: ids('.pdf'),
        missing,
    })
);
writeFileSync(
    file('document-ids.json'),
    JSON.stringify([...references].filter((id) => available.has(id)).sort())
);
// Profiles and reference tables are small enough to share a single fetch.
// Topic excerpts stay in the original deck to avoid copying its bulk.
writeFileSync(file('details.json'), JSON.stringify(details));

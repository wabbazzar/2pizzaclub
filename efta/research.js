import {
    back,
    button,
    esc,
    external,
    field,
    hint,
    icon,
    item,
    json,
    label,
    link,
    number,
    row,
    source,
} from './ui.js';

const sections = {
    dates: [
        'Dates and timelines',
        'Document dates and dates mentioned',
        ['doc_dates_year', 'mention_dates_year'],
    ],
    names: [
        'Names and connections',
        'Name counts and shared mentions',
        ['names_top20', 'names_grep', 'cooccur_pairs'],
    ],
    press: [
        'Press and language',
        'Quotes, search terms and word counts',
        ['verbatim_quote', 'press_recreate', 'codeword_top'],
    ],
};

export function menu() {
    return `<div class="sheet">${back('home', 'Close menu', 'Menu')}
        <h1>Archive guide</h1>${label('Background')}
        ${item('intro=1', 'Introduction', 'Four slides · Fullscreen available')}
        ${item('crossrefs', 'Cross-references', 'Related reporting and documents')}
        ${item('about', 'About the archive', 'Releases, methods and limitations')}
        ${label('Research tools')}
        ${Object.entries(sections)
            .map(([id, [name, sub]]) => item(field('group', id), name, sub))
            .join('')}
        <a class="link timeline" href="../">${icon('back')} Main site timeline</a></div>`;
}

function intro(detail) {
    const slides = document.querySelector('#slides').content.querySelectorAll('.slide');
    const i = Number(detail) - 1;
    if (!slides[i]) return menu();
    return `<div id="deck">
        ${row(link('menu', icon('back') + ' Guide'), button('fullscreen', 'Fullscreen'))}
        ${slides[i].outerHTML}
        ${row(
            i ? link('intro=' + i, icon('back') + ' Previous') : hint('1 of ' + slides.length),
            i + 1 < slides.length
                ? link('intro=' + (i + 2), 'Next ' + icon('arrow'))
                : link('home', 'Findings ' + icon('arrow'))
        )}
        </div>`;
}

function quote(text, attribution) {
    return `<div class="quote"><blockquote>“${esc(text)}”</blockquote><p class="minor">${esc(attribution)}</p></div>`;
}

async function references() {
    const { page } = await json('crossref.json');
    return (
        back('menu', 'Guide') +
        '<h1>Cross-references</h1><p class="tagline">' +
        esc(page.subtitle) +
        '</p>' +
        page.groups
            .map(
                (group) =>
                    label(group.surfaced_in) +
                    group.rows
                        .map(
                            (r) =>
                                `<article class="topic"><h2>${esc(r.headline)}</h2>${hint(r.label)}
            ${quote(r.quote, r.attribution)}${r.sources.map((s) => source(s.bates, r.quote)).join('')}</article>`
                        )
                        .join('')
            )
            .join('')
    );
}

function researchRows(page) {
    if (page.kind.endsWith('_year')) {
        const max = Math.max(...page.rows.map((r) => r.count));
        return page.rows
            .map(
                (r) => `<div class="histogram"><span>${esc(r.text)}</span>
            <span style="width:${(100 * r.count) / max}%"></span><b>${number(r.count)}</b></div>`
            )
            .join('');
    }
    return page.rows
        .map(
            (r) => `<details class="thread">
        <summary>${esc(r.rank)}. ${esc(r.text)}<small>${number(r.count)} hits · ${number(r.docs)} documents</small></summary>
        ${r.significance ? '<p>' + esc(r.significance) + '</p>' : ''}
        ${r.note ? '<p class="minor">' + external(r.url, r.note) + '</p>' : ''}
        ${Object.entries(r.datasets || {})
            .map(([ds, n]) => row('<span>' + esc(ds) + '</span>', hint(number(n))))
            .join('')}
        ${(r.sample_doc_ids || []).map((id) => source(id, r.text)).join('')}
        ${(r.samples || []).map((s) => `<p>…${esc(s.context)}…</p>${source(s.doc_id, r.text)}`).join('')}
    </details>`
        )
        .join('');
}

export async function research({ view, detail, catalog }) {
    if (view === 'intro') return intro(detail);
    if (view === 'crossrefs') return references();
    if (view === 'about')
        return (
            back('menu', 'Guide') +
            `<h1>About the archive</h1>
        <p class="tagline">Archive snapshot · ${esc(catalog.generated_at.slice(0, 10))}</p>
        <h2 class="section">What’s included</h2><p>Findings draw on estate documents released by House Oversight. People and Topics also cover court records and Justice Department releases under the Epstein Files Transparency Act. People and Topics exclude financial records by default. All records includes them.</p>
        <h2 class="section">Searching all records</h2>
        <p>The 20 December 2026 index covers 1,437,923 record IDs. A record can be a single House page, a document or a volume. The index includes 210 records with only an ID. Each ID counts once, even when a phrase appears in several transcriptions.</p>
        <p>Record search looks for whole words in order. Capitalization, accents and punctuation can vary. The plural option includes pizzas, Rothschilds, jerkys and jerkies for the corresponding single words. Choose Guide, iMessages or Email to narrow your search to the curated material. Counts in those views cover only that selection.</p>
        <p>Scans and transcriptions can be incomplete or incorrect. Search uses the available text and may miss words in images. A name appearing in a record does not establish wrongdoing.</p>
        <h2 class="section">Sources and changes</h2>
        <p>The index combines extracted text from the released records and House volumes with
        ${external('https://huggingface.co/datasets/kabasshouse/epstein-data/tree/3ae22f4d6aa0993093e95d7e46b45ac2c780c7a0/data/documents', 'Epstein Data by kabasshouse')}
        under ${external('https://creativecommons.org/licenses/by/4.0/', 'Creative Commons Attribution 4.0')}.
        The archive groups transcriptions by record ID. Search and passages use the extracted text as supplied, including existing redactions.</p>
        <h2 class="section">Reading the counts</h2><p>A document can contain many mentions. Dates may be incorrect. Research tables use all sources and may cover different subsets.</p>
        <h2 class="section">Checking a passage</h2><p>Document IDs identify released records. Some excerpts end before the full document does. Original scans are linked when available. A quotation in a forwarded report may describe an earlier source.</p>
        ${link('crossrefs', 'Browse cross-references ' + icon('arrow'))}`
        );
    if (view === 'group' && Object.hasOwn(sections, detail)) {
        const [name, , kinds] = sections[detail];
        return (
            back('menu', 'Guide') +
            '<div class="sheet"><h1>' +
            name +
            '</h1>' +
            catalog.research
                .filter((r) => kinds.includes(r.kind))
                .map((r) => item(field('research', r.key), r.title))
                .join('') +
            '</div>'
        );
    }
    if (view !== 'research') return menu();
    const entry = catalog.research.find((r) => r.key === detail);
    if (!entry) return menu();
    const group = Object.keys(sections).find((id) => sections[id][2].includes(entry.kind));
    const { analysis } = await json('details.json');
    const page = analysis[entry.key];
    return (
        back('group=' + group, sections[group][0]) +
        `<h1 class="lead">${esc(page.title)}</h1>
        <p class="tagline">All sources · Source filters do not apply.</p>
        <details><summary>About this analysis</summary><p>${esc(page.explainer)}</p>
        <p class="minor">${esc(page.subtitle)}</p></details>${researchRows(page)}`
    );
}

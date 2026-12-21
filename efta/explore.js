import {
    back,
    batch,
    button,
    contains,
    date,
    empty,
    esc,
    external,
    field,
    highlight,
    hint,
    icon,
    json,
    link,
    number,
    pad,
    row,
    search,
    select,
    source,
} from './ui.js';

const groups = [
    ['personal', 'Personal emails', ['dataset_11', 'dataset_12', 'emails', 'dems']],
    ['estate', 'Estate records', ['estate']],
    [
        'court',
        'Court proceedings',
        ['dataset_1', 'dataset_2', 'dataset_3', 'dataset_4', 'dataset_5', 'dataset_6', 'dataset_7'],
    ],
    ['doj', 'DOJ release · February 2026', ['dataset_8']],
    ['ds9', 'DOJ documents · Dataset 9', ['dataset_9']],
    ['financial', 'Financial records · Dataset 10', ['dataset_10']],
];
const bucket = new Map(groups.flatMap(([id, , sets]) => sets.map((ds) => [ds, id])));
export const defaults = groups.slice(0, 5).map(([id]) => id);
export const selected = (value) =>
    value == null ? defaults : groups.map(([id]) => id).filter((id) => value.split(',').includes(id));
const total = (counts, active) =>
    Object.entries(counts).reduce((n, [ds, value]) => n + (active.includes(bucket.get(ds)) ? value : 0), 0);
const matches = (rows, active) => rows.filter((r) => active.includes(bucket.get(r.dataset)));
const filters = (active) =>
    button('sources', icon('filter') + ' Sources <span class="count">' + active.length + '</span>');
const dataset = (ds) =>
    ds.startsWith('dataset_')
        ? 'DOJ · Dataset ' + ds.slice(8)
        : ds === 'estate'
          ? 'Estate records'
          : 'Personal emails';

export function filterSheet(active) {
    return `<form class="sheet">
        ${row(button('cancel', icon('back') + ' Cancel'), button('reset', 'Reset defaults'), 'back')}
        <h1 id="filter-title">Filter by source</h1>
        <p class="minor">These sources apply to People and Topics. Findings and Messages keep their own sources.</p>
        <div class="kicker" id="selection"></div>
        ${groups.map(([id, name]) => `<label><input type="checkbox" name="group" value="${id}" ${active.includes(id) ? 'checked' : ''}>${name}</label>`).join('')}
        <p class="minor note">Financial records are excluded by default. Including them changes the totals.</p>
        <button type="submit" class="primary wide" aria-live="polite"></button>
    </form>`;
}

function topicRows(page, active, year) {
    return matches(page.rows, active).filter((r) => !year || (r.date?.slice(0, 4) || 'undated') === year);
}

function amount(n, singular, plural = singular + 's') {
    return number(n) + ' ' + (n === 1 ? singular : plural);
}
function entries(n, view) {
    return view === 'people' ? amount(n, 'person', 'people') : amount(n, 'topic');
}
export function preview({ catalog, view, query, params, page }, active) {
    if (view === 'person') return amount(total(page.by_dataset, active), 'mention');
    if (view === 'topic')
        return amount(topicRows(page, active, params.get('year')).length, 'match', 'matches');
    const names = view === 'people' ? catalog.people : catalog.topics;
    return entries(
        names.filter((p) => contains(p.name, query) && total(p.by_dataset, active)).length,
        view
    );
}

function directory({ catalog, view, params, query, active }) {
    const people = view === 'people';
    const directoryEntries = people ? catalog.people : catalog.topics;
    const names = directoryEntries
        .map((p) => ({ name: p.name, n: total(p.by_dataset, active) }))
        .filter((p) => p.n && contains(p.name, query));
    const reverse = params.has('reverse');
    if (people) names.sort((a, b) => (reverse ? a.n - b.n : b.n - a.n));
    return (
        row('<h1>' + (people ? 'People' : 'Topics') + '</h1>', filters(active)) +
        `<p class="tagline">${people ? 'A mention in a document does not establish wrongdoing.' : 'Keyword matches include OCR errors and incidental references.'}</p>` +
        search('Filter ' + directoryEntries.length + (people ? ' names' : ' topics'), params.get('q')) +
        row(
            `<span role="status">${hint(entries(names.length, view))}</span>`,
            people
                ? button(
                      'sort',
                      'Mentions ' +
                          icon('sort') +
                          '<span class="sr-only">' +
                          (reverse ? 'Sorted ascending' : 'Sorted descending') +
                          '</span>',
                      'link ' + (reverse ? 'ascending' : '')
                  )
                : hint('Matches'),
            'tablehead'
        ) +
        (names
            .map((p) =>
                link(
                    field(people ? 'person' : 'topic', p.name),
                    `<span>${esc(p.name)}</span><span class="to"><b>${number(p.n)}</b>${icon('more')}</span>`,
                    'person'
                )
            )
            .join('') || empty())
    );
}

function chart(counts, title, note = '') {
    const years = Object.keys(counts).sort();
    if (!years.length) return '';
    const first = +years[0],
        last = +years.at(-1);
    // A malformed OCR date must not generate a huge range of empty bars.
    const slots = last - first < 50 ? Array.from({ length: last - first + 1 }, (_, i) => first + i) : years;
    const max = Math.max(...Object.values(counts));
    const peak = years.find((y) => counts[y] === max);
    return (
        row('<strong>' + title + '</strong>', hint(note), 'section') +
        `<div class="chart" aria-hidden="true" style="grid-template-columns:repeat(${slots.length},1fr)">` +
        slots
            .map(
                (y) =>
                    `<span style="height:${counts[y] ? Math.max(2, (counts[y] * 34) / max) : 0}px" title="${y} · ${counts[y] || 0}" class="${y == peak ? 'peak' : ''}">${y == peak ? '<b>' + number(max) + '</b>' : ''}</span>`
            )
            .join('') +
        '</div>' +
        row(hint(first), hint(first !== last ? last : '')) +
        '<details class="years"><summary>Yearly counts</summary>' +
        years.map((y) => row('<span>' + esc(y) + '</span>', hint(number(counts[y])))).join('') +
        '</details>'
    );
}

function profile({ page: p, active }) {
    const n = total(p.by_dataset, active);
    const years = {};
    for (const [year, counts] of Object.entries(p.by_year_dataset || {})) {
        if (+year >= 1990 && +year <= new Date().getFullYear() && total(counts, active))
            years[year] = total(counts, active);
    }
    const samples = matches(p.samples, active);
    return (
        back('people', 'People') +
        row('<h1>' + esc(p.name) + '</h1>', filters(active)) +
        `<p class="tagline">${esc(p.relation)}</p>
        <p class="section">${amount(n, 'mention')}</p><p class="minor">${number(p.mentions)} across all sources · ${number(p.docs)} documents across all sources</p>
        ${p.wiki ? external(p.wiki.url, 'Wikipedia') : ''}
        ${chart(years, 'Dated mentions', 'Since 1990')}
        <h2 class="section">Selected sources</h2>
        ${groups
            .filter(([id]) => active.includes(id))
            .map(([id, name]) => row('<span>' + name + '</span>', hint(number(total(p.by_dataset, [id])))))
            .join('')}
        <h2 class="section">Sample excerpts</h2>
        ${
            samples
                .map(
                    (s) => `<article class="topic">${row(hint(date(s.date)), hint(dataset(s.dataset)))}
            <p>…${highlight(s.context, p.name)}…</p>${source(s.doc_id, p.name)}</article>`
                )
                .join('') || '<p class="minor">No samples in the selected sources.</p>'
        }
        ${!samples.length && p.samples.length ? button('samples', 'Show samples from all sources') : ''}`
    );
}

function topic({ catalog, page, detail, active, params, count }) {
    const all = matches(page.rows, active);
    const year = params.get('year');
    const rows = topicRows(page, active, year);
    const reverse = params.has('reverse');
    rows.sort((a, b) =>
        !a.date || !b.date
            ? Number(!a.date) - Number(!b.date)
            : a.date.localeCompare(b.date) * (reverse ? -1 : 1)
    );
    const years = {};
    let undated = 0;
    for (const r of all) {
        if (!r.date) {
            undated++;
            continue;
        }
        const y = r.date.slice(0, 4);
        years[y] = (years[y] || 0) + 1;
    }
    const options = [['', 'All years'], ...Object.keys(years).map((y) => [y, y]), ['undated', 'Undated']];
    if (year && !options.some(([v]) => v === year)) options.push([year, year]);
    const pos = catalog.topics.findIndex((t) => t.name === detail) + 1;
    return (
        back('topics', 'All topics', pad(pos) + ' of ' + pad(catalog.topics.length)) +
        row('<h1>' + esc(detail) + '</h1>', filters(active)) +
        `<p class="tagline" role="status">${amount(rows.length, 'match', 'matches')} in ${amount(new Set(rows.map((r) => r.doc_id)).size, 'document')}</p>
        ${page.rows.length >= 5000 ? '<p class="minor">Counts cover the first 5,000 published matches.</p>' : ''}
        <details><summary>Context and search method</summary>
        <p>${esc(page.editorial)}</p><p class="minor">${esc(page.explainer)}</p>
        <p class="minor">All sources · ${esc(page.subtitle)}</p></details>
        ${chart(years, 'Matches by year', number(undated) + ' undated')}
        ${row(select('year', 'Filter by year', options, year), button('sort', (reverse ? 'Newest' : 'Oldest') + ' first ' + icon('down')))}
        ${batch(
            rows,
            count,
            (r) => `<article class="topic">
            ${row('<strong>' + date(r.date) + '</strong>', hint(dataset(r.dataset)))}
            <p>…${highlight(r.context, r.matched)}…</p>${
                catalog.missing.includes(r.doc_id)
                    ? row('<code>' + esc(r.doc_id) + '</code>', hint('Excerpt unavailable'))
                    : source(r.doc_id, r.matched)
            }</article>`
        )}`
    );
}

export async function explore(ctx) {
    if (ctx.view === 'people' || ctx.view === 'topics') return directory(ctx);
    if (ctx.view === 'topic') {
        const { pages } = await json('findings.json');
        ctx.page = pages.find((p) => p.kind === 'topic_search' && p.topic === ctx.detail);
        if (ctx.page) return topic(ctx);
    } else {
        const { profiles } = await json('details.json');
        ctx.page = profiles.find((p) => p.name === ctx.detail);
        if (ctx.page) return profile(ctx);
    }
    return '<h1>Entry unavailable</h1>' + link('home', 'Return to findings');
}

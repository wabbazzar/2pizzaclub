import {
    allRecords,
    back,
    batch,
    contains,
    esc,
    field,
    icon,
    item,
    json,
    label,
    link,
    pad,
    row,
    search,
} from './ui.js';

// Short reading labels from the mobile review. Preserve the published analysis
// and attribution alongside the excerpt and keep both searchable.
const lead = 'HOUSE_OVERSIGHT_028536';
const title = (r) => (r.doc_id === lead ? 'What an FBI memo says about Epstein' : r.headline);
const findingPath = (r) => field('finding', r.doc_id);
const entry = (r) =>
    link(
        findingPath(r),
        `<span class="num">${pad(r.rank)}</span><span>${esc(title(r))}</span>${icon('more')}`,
        'catalog'
    );

async function results({ query, catalog, count }, rows) {
    const people = catalog.people.filter((p) => contains(p.name, query));
    const topics = catalog.topics.filter((p) => contains(p.name, query));
    const findings = rows.filter((r) =>
        contains([title(r), r.headline, r.quote, r.attribution, r.significance, r.doc_id].join(' '), query)
    );
    const ids = (await json('document-ids.json')).filter((id) => contains(id, query));
    const section = (name, items, render) =>
        items.length
            ? '<h2 class="section">' + name + ' · ' + items.length + '</h2>' + batch(items, count, render)
            : '';
    const total = people.length + topics.length + findings.length + ids.length;
    const status = total + (total === 1 ? ' result' : ' results') + ' in this guide';
    return `${row('<span role="status" class="meta">' + status + '</span>', allRecords(query), 'scope')}
        <div class="sheet">${section('People', people, (p) => item(field('person', p.name), p.name))}
        ${section('Topics', topics, (p) => item(field('topic', p.name), p.name))}</div>
        ${section('Findings', findings, entry)}
        ${section('Documents', ids, (id) => `<button class="link wide person" data-doc="${esc(id)}"><code>${esc(id)}</code>${icon('more')}</button>`)}
        ${link('messages&' + field('q', query), 'Search in Messages ' + icon('arrow'))}`;
}

export async function findings(ctx) {
    const { view, detail, params, query } = ctx;
    const {
        page: { rows },
    } = await json('deepread.json');
    if (view === 'finding') {
        const i = rows.findIndex((r) => r.doc_id === detail);
        const r = rows[i];
        if (!r) return '<h1>Finding unavailable</h1>' + link('home', 'Return to findings');
        const next = rows[i + 1];
        return (
            back('home', 'Findings', pad(i + 1) + ' of ' + rows.length) +
            `${label('House Oversight · Estate files')}
            <h1 class="lead">${esc(title(r))}</h1>
            <div class="quote"><blockquote>“${esc(r.quote)}”</blockquote><p class="minor">${r.doc_id === lead ? 'September 2008 FBI memo, quoted in a news report forwarded to Epstein in May 2018' : esc(r.attribution)}</p></div>
            ${r.doc_id === lead ? '<h2 class="section">What the passage tells us</h2><p>The memo says Epstein gave information to the FBI. The quoted passage does not say what he shared or whether it affected his plea deal.</p>' : ''}
            ${r.doc_id === lead ? '<details><summary>Editorial context</summary><strong>' + esc(r.headline) + '</strong><p>' + esc(r.significance) + '</p></details>' : '<h2 class="section">Editorial context</h2><p>' + esc(r.significance) + '</p>'}
            <div class="source">${label('Source document')}<code>${esc(r.doc_id)}</code>
            <button data-doc="${esc(r.doc_id)}" data-quote="${esc(r.quote)}" class="primary wide">${r.doc_id === lead ? 'Read quote in context' : 'Read source excerpt'} ${icon('arrow')}</button></div>
            ${row(
                i
                    ? link(findingPath(rows[i - 1]), icon('back') + ' Previous')
                    : link('all', 'All findings'),
                next
                    ? link(findingPath(next), 'Next finding ' + icon('arrow'))
                    : link('all', 'All findings')
            )}`
        );
    }
    if (view === 'all')
        return back('home', 'Findings') + '<h1>All findings</h1>' + rows.map(entry).join('');
    const first = rows[0];
    const top = `<h1>The Epstein files</h1><p class="tagline">A guide to the released documents and messages.</p>
        ${search('Search names, topics or IDs', params.get('q'))}`;
    if (query) return top + (await results(ctx, rows));
    return (
        top +
        `<section class="hero"><span class="kicker shelf">From the estate files</span>
        <h2>${esc(title(first))}</h2><p class="minor">${first.doc_id === lead ? 'A 2018 email includes a news report quoting an FBI memo from September 2008.' : esc(first.attribution)}</p>
        ${link(findingPath(first), 'Read finding ' + icon('arrow'), 'primary')}</section>
        ${row('<strong>More findings</strong>', link('all', 'All ' + rows.length + ' ' + icon('more')), 'listhead')}
        ${rows.slice(1, 4).map(entry).join('')}`
    );
}

import { RecordSearch } from './record-search.js';
import { back, button, esc, field, hint, icon, link, number, row, search } from './ui.js';

export const client = new RecordSearch();
let pinned;

export function leaveRecords() {
    pinned = null;
    client.cancel();
}

export function records({ query }) {
    return back('home', 'Back') +
        `<h1>All records</h1>
        <p class="tagline">Search for a word, an exact phrase or a document ID.</p>
        <form id="record-query">
            ${search('Search all records', query)}
            <button class="primary" type="submit">Search</button>
        </form>
        <section id="record-results" aria-label="Record results">
            ${query ? '<p role="status" class="empty">Searching all records…</p>' : ''}
        </section>`;
}

export function collection({ dataset, page, volume }) {
    const name = ['estate', 'HouseOversightEstate'].includes(dataset)
        ? 'House Oversight · Estate files'
        : dataset.replace(/^dataset_/i, 'Justice Department · Data Set ').replace(/^IMAGES/, 'Images ');
    return name + (volume ? ' · Vol. ' + volume : '') + (page ? ' · Page ' + number(page) : '');
}

export function failure(error, passage = false) {
    const text = passage ? 'Passage unavailable' : 'Record search unavailable';
    const explanations = {
        empty: 'Enter a word, phrase or document ID.',
        tooLong: 'Use up to 32 words and 512 characters.',
        offline: 'You’re offline. Reconnect and try again.',
        throttled: 'Access is limited. Wait a few minutes and try again.',
    };
    const help = explanations[error.code] || 'Check your connection and try again.';
    if (['empty', 'tooLong'].includes(error.code)) return `<p class="empty" role="status">${help}</p>`;
    return `<div role="status"><h2 class="section">${text}</h2><p class="minor">${help}</p></div>` +
        button(passage ? 'retry-source' : 'retry', 'Retry');
}

function result(record) {
    const { id, occurrences } = record;
    return `<article class="record">
        <div>${hint(collection(record))}<code>${esc(id)}</code></div>
        <button class="link" data-doc="${esc(id)}">
            Read passage<span class="sr-only"> in ${esc(id)}, ${number(occurrences)} ${occurrences === 1 ? 'match' : 'matches'}</span>
            ${icon('more')}
        </button>
    </article>`;
}

function renderResults({ count, page, results, plurals }, query, forms) {
    const changePage = n => 'records&' + field('q', query) + (forms ? '&forms=1' : '') + '&page=' + n;
    const last = Math.ceil(count / 10);
    const toggle = plurals ? `<label class="plurals">
        <input type="checkbox" data-key="forms" ${forms ? 'checked' : ''}>
        <span>Include plural forms <small>(${esc(plurals.join(', '))})</small></span>
    </label>` : '';
    const status = count ? number(count) + (count === 1 ? ' record' : ' records') :
        'No records match this phrase';
    const interval = last > 1 ? number((page - 1) * 10 + 1) + '–' + number((page - 1) * 10 + results.length) : '';
    return toggle + row(`<h2 role="status">${status}</h2>`, hint(interval), 'record-count') +
        results.map(result).join('') +
        (last > 1 ? row(
            page > 1 ? link(changePage(page - 1), icon('back') + ' Previous') : '<span></span>',
            hint('Page ' + number(page) + ' of ' + number(last)) +
            (page < last ? link(changePage(page + 1), 'Next ' + icon('arrow')) : '<span></span>'),
            'record-pages'
        ) : '') + link('about', 'What’s included in record search?');
}

export async function loadRecords(context) {
    const { params, query } = context;
    const forms = params.get('forms') === '1';
    const page = Math.floor(Number(params.get('page'))) || 1;
    const prior = pinned;
    pinned = null;
    try {
        if (!navigator.onLine) throw Object.assign(new Error(), { code: 'offline' });
        const response = prior?.query === query && prior.forms === forms && prior.page !== page
            ? await client.page(page)
            : await client.search(query, { forms, page });
        pinned = { query, forms, page: response.page };
        context.results = response.results;
        return renderResults(response, query, forms);
    } catch (error) {
        if (error.name === 'AbortError') return '';
        return failure(error);
    }
}

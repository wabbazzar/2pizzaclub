import { RecordSearch } from './record-search.js';
import { archiveSearch, button, esc, field, hint, icon, link, number, row } from './ui.js';

export const client = new RecordSearch();
let pinned;

export function leaveRecords() {
    pinned = null;
    client.cancel();
}

export function records(ctx) {
    return archiveSearch(ctx) + `<section id="record-results" aria-label="Record results">
        ${ctx.query ? '<p role="status" class="empty">Searching all records…</p>' : ''}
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

function result(record, path) {
    const { id, occurrences } = record;
    const matches = number(occurrences) + (occurrences === 1 ? ' match' : ' matches');
    return `<article class="record">
        <a href="#${esc(path + '&' + field('doc', id))}" data-doc="${esc(id)}" aria-haspopup="dialog">
            <span class="row record-head"><code>${esc(id)}</code>
                <span>${matches} ${icon('more')}</span></span>
            <span class="preview" aria-busy="true">Loading passage…</span>
            <span class="meta">${esc(collection(record))}</span>
        </a>
    </article>`;
}

function fillPreview(anchor, hit) {
    const preview = anchor.querySelector('.preview');
    if (!hit) {
        preview.textContent = 'Preview unavailable. Open this record to retry.';
    } else if (hit.field === 'id') {
        anchor.querySelector('code').innerHTML = esc(hit.before) + '<mark>' + esc(hit.match) + '</mark>' + esc(hit.after);
        preview.textContent = hit.idOnly ? 'Only the document ID is available for this record.' : hit.opening;
    } else {
        preview.innerHTML = hit.parts.map((text, i) => i % 2 ? '<mark>' + esc(text) + '</mark>' : esc(text)).join('');
        if (hit.field === 'alternate') anchor.querySelector('.meta').append(' · Alternate transcription');
    }
    preview.removeAttribute('aria-busy');
}

// Limit work to the current page. Yield between batches so opening a record
// never waits behind the rest of the results. A failed preview keeps its link.
export async function showPreviews(context, container) {
    const anchors = container.querySelectorAll('.record a');
    for (let i = 0; i < anchors.length; i += 3) {
        if (!container.isConnected) return;
        const rows = context.results.slice(i, i + 3).map(record => record.row);
        let hits;
        try {
            hits = await client.previews(rows);
        } catch (error) {
            if (error.name === 'AbortError') return;
        }
        if (!container.isConnected) return;
        rows.forEach((_, index) => fillPreview(anchors[i + index], hits?.[index]));
    }
}

function renderResults({ count, page, results, plurals }, query, forms) {
    const changePage = n => 'records&' + field('q', query) + (forms ? '&forms=1' : '') + (n > 1 ? '&page=' + n : '');
    const last = Math.ceil(count / 10);
    const toggle = plurals ? `<label class="plurals">
        <input type="checkbox" data-key="forms" ${forms ? 'checked' : ''}>
        <span>Include plural forms <small>(${esc(plurals.join(', '))})</small></span>
    </label>` : '';
    const status = count ? number(count) + (count === 1 ? ' record' : ' records') :
        'No records match this phrase';
    const interval = last > 1 ? number((page - 1) * 10 + 1) + '–' + number((page - 1) * 10 + results.length) : '';
    return row(`<h2 role="status">${status}</h2>`, hint(interval), 'record-count') + toggle +
        (count ? '' : '<p class="minor">Try fewer words or a different spelling. Phrases match words in order.</p>') +
        results.map(record => result(record, changePage(page))).join('') +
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

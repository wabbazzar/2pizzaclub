import { button, esc, icon, json, label, row, number, hint } from './ui.js';
import { client, collection, failure } from './records.js';

export const reader = document.querySelector('#reader');
let request = 0;

// Match the source text itself, tolerating OCR line breaks and final
// punctuation. Never insert the search string in place of the original.
function passage(text, quote) {
    const words = quote
        .trim()
        .replace(/[.,…]+$/, '')
        .split(/\s+/)
        .filter(Boolean);
    if (!words.length) return '';
    const pattern = words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+');
    const match = new RegExp(pattern, 'i').exec(text);
    if (!match) return '';
    const start = match.index;
    const end = start + match[0].length;
    const before = text.slice(0, start);
    const after = text.slice(end);
    // Show a short, contiguous context, with an explicit way to read the raw OCR.
    const left = before.length > 180 ? '…' + before.slice(-180).replace(/^\S*\s/, '') : before;
    const right = after.length > 320 ? after.slice(0, 320).replace(/\s\S*$/, '') + '…' : after;
    return '<p>' + esc(left) + '<mark>' + esc(match[0]) + '</mark>' + esc(right) + '</p>';
}

export async function read(id, quote, scans, from) {
    const token = ++request;
    const file = 'docs/' + encodeURIComponent(id);
    const tools =
        row(
            button('close', icon('back') + ' Back to ' + esc(from)),
            '<span class="meta">Source excerpt</span>',
            'reader-head'
        ) +
        row('<code>' + esc(id) + '</code>', button('copy', icon('copy') + ' Copy ID'), 'tools') +
        (scans.includes(id)
            ? `<a class="link" href="${esc(file)}.pdf" target="_blank" rel="noopener">Open original scan ↗</a>`
            : '');
    reader.innerHTML = tools + '<div id="excerpt" role="status">Loading excerpt…</div>';
    if (!reader.open) reader.showModal();
    reader.scrollTop = 0;
    const excerpt = reader.querySelector('#excerpt');
    try {
        if (!/^[a-z0-9_.-]+$/i.test(id)) throw Error('Invalid ID');
        const doc = await json(file + '.json');
        if (request !== token || !reader.open) return;
        const html = passage(doc.text, quote);
        const matched = Boolean(html);
        const status = matched ? 'Cited passage' : quote ? 'No exact match in this excerpt' : 'Source text';
        const subject = doc.text.match(/^Subject:[ \t]*(.+)$/im)?.[1];
        const name =
            doc.dataset === 'estate'
                ? 'House Oversight · Estate records'
                : doc.dataset.replace('dataset_', 'DOJ · Dataset ');
        excerpt.innerHTML =
            label(name) +
            (subject ? '<h2>' + esc(subject) + '</h2>' : '') +
            `<p class="minor">${doc.n_words.toLocaleString()} words in source${doc.text.endsWith('…') ? ' · Partial text available' : ''}</p>
            ${matched ? '<div class="passage">' + row(label(status), button('top', 'From the top ↑')) + html + '</div>' : label(status)}
            <div class="transcript" ${matched ? 'hidden' : ''}>${esc(doc.text)}</div>`;
    } catch {
        excerpt.innerHTML = '<p>Excerpt unavailable.</p>' + button('retry-source', 'Retry');
    }
}

export async function readRecord(record, occurrence, scans, focusAction) {
    const token = ++request;
    const id = record?.id;
    const scan = scans.includes(id) ? `<a class="link" href="docs/${encodeURIComponent(id)}.pdf" target="_blank" rel="noopener">Open original scan ↗</a>` : '';
    const close = button('close', icon('back') + ' Back to results');
    const copy = record ? button('copy', icon('copy') + ' Copy ID') : '';
    reader.innerHTML = `<div class="reader-head">
        ${row(close, copy)}
        ${record ? row('<code>' + esc(id) + '</code>', '<span class="meta"></span>', 'record-source') : ''}
        <div class="match-nav" role="status"></div>
        </div>${record ? scan + label(collection(record)) : ''}
        <div id="excerpt" role="status">Loading passage…</div>`;
    if (!reader.open) reader.showModal();
    reader.scrollTop = 0;
    const excerpt = reader.querySelector('#excerpt');
    if (!record) {
        excerpt.textContent = 'This record is no longer on this page. Return to the results and search again.';
        return;
    }
    try {
        const hit = await client.passage(record.row, occurrence);
        if (request !== token || !reader.open) return;
        const { before, match, after, occurrences, field, variant } = hit;
        const source = field === 'id' ? 'Document ID match' : field === 'alternate'
            ? 'Alternate transcription' + (variant ? ' ' + (variant + 1) : '') : 'Source text';
        const count = 'Match ' + number(occurrence + 1) + ' of ' + number(occurrences);
        reader.querySelector('.record-source .meta').textContent = source;
        const nav = reader.querySelector('.match-nav');
        if (occurrences > 1) {
            const previous = occurrence > 0 ? button('prior-match', icon('back') + ' Previous') : '<span></span>';
            const next = occurrence + 1 < occurrences ? button('next-match', 'Next ' + icon('arrow')) : '<span></span>';
            nav.innerHTML = previous + hint(count) + next;
        }
        excerpt.innerHTML = `<div class="passage record-passage">
            <p>${esc(before)}<mark>${esc(match)}</mark>${esc(after)}</p>
            ${hit.idOnly ? '<p class="minor">Only the document ID is available for this record.</p>' : ''}
            ${hit.opening ? '<p>' + esc(hit.opening) + '</p>' : ''}
            </div>`;
        if (focusAction) {
            const focus = nav.querySelector('[data-action="' + focusAction + '"]') ||
                nav.querySelector('button') || reader.querySelector('[data-action=close]');
            focus.focus({ preventScroll: true });
        }
        const marked = excerpt.querySelector('mark');
        if (marked.getBoundingClientRect().bottom > reader.clientHeight - 60) marked.scrollIntoView({ block: 'center' });
    } catch (error) {
        if (request === token && reader.open) {
            excerpt.innerHTML = failure(error, true);
            if (focusAction) excerpt.querySelector('button')?.focus();
        }
    }
}

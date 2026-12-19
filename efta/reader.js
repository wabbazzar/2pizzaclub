import { button, esc, icon, json, label, row } from './ui.js';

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

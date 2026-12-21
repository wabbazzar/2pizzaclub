const paths = {
    logo: '<path d="M5 2h15v16M2 5h15v16H2z" fill="currentColor"/><path d="M5 9h9M5 12h6M5 16h9" stroke="#193EB2"/>',
    menu: '<path d="M2 6h20M2 12h20M2 18h20"/>',
    clear: '<path d="M6 6l12 12M6 18 18 6"/>',
    People: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-2q0-4 7-4t7 4v2M16 4a4 4 0 010 8m2 3q4 1 4 5"/>',
    Topics: '<path d="M2 7V5q0-2 2-2h5l3 3h8q2 0 2 2v10q0 2-2 2H4q-2 0-2-2ZM2 10h20"/>',
    Messages: '<path d="M3 6q0-3 3-3h12q3 0 3 3v9q0 3-3 3H9l-6 4zM7 9h10M7 13h6"/>',
    search: '<circle cx="10" cy="10" r="7.5"/><path d="m16 16 5 5"/>',
    arrow: '<path d="M3 12h18m-7-7 7 7-7 7"/>',
    back: '<path d="M21 12H3m7-7-7 7 7 7"/>',
    more: '<path d="m9 5 7 7-7 7"/>',
    sort: '<path d="M12 4v16m-6-6 6 6 6-6"/>',
    down: '<path d="m5 9 7 7 7-7"/>',
    filter: '<path d="M2 7h4m5 0h11M2 17h11m5 0h4"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>',
    copy: '<rect x="8" y="8" width="13" height="14" rx="2"/><path d="M15 5V2H3v14h2"/>',
};
export const icon = (n) => '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths[n] + '</svg>';

const requests = new Map();
export function json(path) {
    if (!requests.has(path)) {
        requests.set(
            path,
            fetch(path)
                .then((response) => {
                    if (!response.ok) throw Error('Unavailable ' + path);
                    return response.json();
                })
                .catch((error) => {
                    requests.delete(path);
                    throw error;
                })
        );
    }
    return requests.get(path);
}

export const esc = (value) =>
    String(value ?? '').replace(
        /[&<>"']/g,
        (c) =>
            ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;',
            })[c]
    );
export const number = (n) => n.toLocaleString('en-US');
export const pad = (n) => String(n).padStart(2, '0');
export const hint = (text) => '<span class="meta">' + esc(text) + '</span>';
export const row = (left, right, cls = '') => `<div class="row ${cls}">${left}${right}</div>`;
export const label = (text) => '<div class="kicker">' + esc(text) + '</div>';
export const field = (key, value) => key + '=' + encodeURIComponent(value);
export const link = (path, html, cls = 'link') => `<a href="#${esc(path)}" class="${cls}">${html}</a>`;
export const button = (action, html, cls = 'link') =>
    `<button type="button" class="${cls}" data-action="${action}">${html}</button>`;
export const back = (path, text, info = '') =>
    row(link(path, icon('back') + esc(text), 'link back-link'), hint(info), 'back');
export const item = (path, name, sub = '') =>
    link(
        path,
        `<span>${esc(name)}${sub ? '<small>' + esc(sub) + '</small>' : ''}</span>${icon('more')}`,
        'catalog'
    );
export const search = (text, query) =>
    `<div class="search">${icon('search')}<input type="search" aria-label="${esc(text)}" placeholder="${esc(text)}" autocomplete="off" value="${esc(query)}"></div>`;
// A query starts in the full index. Only an explicit scope selection narrows it.
export function archiveSearch({ view, detail, query }) {
    const scopes = [
        ['records', 'All records'],
        ['home', 'Guide'],
        ['messages', 'iMessages'],
        ['messages=email', 'Email'],
    ];
    const browse = !query && view === 'messages';
    const current = view === 'messages' && detail === 'email' ? 'messages=email' : view;
    const tabs = query ? scopes.map(([path, name]) =>
        link(path + '&' + field('q', query) + (path === 'records' ? '' : '&scope=local'), name,
            path === current ? 'on' : '')
    ).join('') : '';
    const label = !query || view === 'records' ? 'Search all records' :
        'Search ' + scopes.find(([path]) => path === current)[1];
    return `<h1>${browse ? 'Messages' : 'The Epstein files'}</h1>
        <form id="record-query" class="search" role="search">
            <input type="search" aria-label="${label}" placeholder="Search all records" value="${esc(query)}"
                enterkeyhint="search" autocomplete="off" autocapitalize="none" spellcheck="false" required>
            <button type="button" data-action="erase" aria-label="Clear search">${icon('clear')}</button>
            <button type="submit" aria-label="${label}">${icon('search')}</button>
        </form>
        ${tabs ? '<nav class="seg scopes" aria-label="Search in">' + tabs + '</nav>' :
            '<p class="tagline">1,437,923 records · Search by word, phrase or ID</p>'}`;
}
export const empty = (text = 'No matches') =>
    `<p class="empty" role="status">${esc(text)}</p>${button('clear', 'Clear filters')}`;
export const contains = (value, query) =>
    String(value ?? '')
        .toLowerCase()
        .includes(query.toLowerCase());
export const date = (value) =>
    value && /^\d{4}-\d\d-\d\d/.test(value)
        ? new Date(value.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-GB', {
              timeZone: 'UTC',
              day: 'numeric',
              month: 'short',
              year: 'numeric',
          })
        : 'Undated';
export const external = (url, text) =>
    /^https?:\/\//i.test(url)
        ? `<a class="link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)} ↗</a>`
        : esc(text);

export function highlight(value, query) {
    let text = String(value ?? '');
    if (!query) return esc(text);
    const needle = query.toLowerCase();
    let html = '',
        i;
    while ((i = text.toLowerCase().indexOf(needle)) !== -1) {
        html += esc(text.slice(0, i)) + '<mark>' + esc(text.slice(i, i + query.length)) + '</mark>';
        text = text.slice(i + query.length);
    }
    return html + esc(text);
}

export function select(key, title, options, selected) {
    return `<label class="select"><select aria-label="${esc(title)}" data-key="${key}">${options
        .map(
            ([value, name]) =>
                `<option value="${esc(value)}" ${String(value) === selected ? 'selected' : ''}>${esc(name)}</option>`
        )
        .join('')}</select>${icon('down')}</label>`;
}

export function batch(rows, count, render, noResults = empty()) {
    if (!rows.length) return noResults;
    return (
        rows.slice(0, count).map(render).join('') +
        (rows.length > count
            ? button('more', 'Show more · ' + number(rows.length - count) + ' remaining', 'link wide')
            : '')
    );
}

export function source(id, quote = '', text = 'Read source') {
    if (!id) return '';
    return `<button class="link wide" data-doc="${esc(id)}" data-quote="${esc(quote)}"><code>${esc(id)}</code><span class="row">${esc(text)} ${icon('more')}</span></button>`;
}

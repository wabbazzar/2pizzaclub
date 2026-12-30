import { selectEvents, periodOf } from './chronology.mjs?v=6';

import { questionsFor } from './questions.js?v=8';
import { sketchOf } from './studio/scenes.js?v=7';
import { browse, selectEvent } from './harbor.js?v=2';

const byId = id => document.getElementById(id);
const controls = ['query', 'track', 'order', 'until'].map(byId);
const periods = [...byId('period').querySelectorAll('button')];
const groups = {before:'Before September 11', day:'September 11, 2001', after:'After September 11'};
const rows = byId('events');
const status = byId('status');
let events, period, records;

function element(tag, text, style) {
    const node = document.createElement(tag);
    if (style) node.className = style;
    if (text) node.textContent = text;
    return node;
}

function displayDate(value, before) {
    if (!value) return 'Undated';
    const day = value.slice(0, 10);
    const date = new Date(day).toLocaleDateString('en-US', {
        timeZone: 'UTC', year:'numeric', month:day.length > 4 ? 'short' : undefined,
        day:day.length > 7 ? 'numeric' : undefined
    });
    return (before ? 'Before ' : '') + (value.includes('T') ? date + ' ' + value.slice(11) : date);
}

function stamp(label, ...date) {
    const node = element('span', '', 'stamp');
    node.append(element('small', label), displayDate(...date));
    return node;
}

function eventRow(e, until) {
    const item = element('details');
    item.dataset.record = e.record;
    item.id = e.id;
    const summary = element('summary');
    const event = element('span', '', 'event');
    event.append(element('span', e.track, 'topic'), element('span', e.title, 'title'), e.text);
    summary.append(stamp('Event', e.date, e.before), event, stamp('Source', e.published));

    const box = element('div', '', 'source');
    const sketch = sketchOf(e.id);
    if (sketch && !until) {
        const watch = document.querySelector('.heading .watch').cloneNode(true);
        watch.href = sketch.href;
        watch.querySelector('small').textContent = sketch.length;
        watch.firstChild.textContent = '▶ \u00a0 Watch the sketch ';
        box.append(watch);
    }
    // Supplementary context has no publication date.
    if (e.questions && !until) box.append(questionsFor(e, {includeLeads:true}));
    const link = element('a', e.citation.label + ' ↗');
    link.href = e.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    box.append(link);
    if (e.citation.quote) box.append(element('blockquote', e.citation.quote));
    if (e.citation.clip) {
        const clip = element('a');
        clip.href = '../sources/' + e.citation.clip;
        const img = element('img');
        img.src = clip.href;
        img.loading = 'lazy';
        img.alt = 'Open full-size excerpt for ' + e.title;
        clip.append(img);
        box.append(clip);
    }
    const permalink = element('a', 'Link to this event');
    permalink.href = '#' + e.id;
    box.append(permalink);
    item.append(summary, box);
    return item;
}

function openEvent() {
    const item = byId(location.hash.slice(1));
    if (item?.matches("details[data-record]") && rows.contains(item)) {
        selectEvent(item.id);
        item.open = true;
        item.querySelector('summary').focus({preventScroll:true});
        item.scrollIntoView();
    }
}

function render() {
    const state = Object.fromEntries(controls.map(c => [c.id, c.value]));
    const selected = selectEvents(events, { ...state, period, records });
    const params = new URLSearchParams();
    for (const [name, value] of Object.entries(state)) {
        if (value && !(name === 'order' && value === 'event')) params.set(name, value);
    }
    if (period) params.set('period', period);
    if (records.length) params.set('records', records.join(','));
    history.replaceState(null, '', location.pathname + (params.size ? '?' + params : ''));
    periods.forEach(b => b.setAttribute('aria-pressed', b.value === period));
    byId('cutoff').hidden = !state.until;
    byId('reset').hidden = !params.size;
    const count = selected.length;
    status.textContent = count
        ? count + (count === 1 ? ' event' : ' events') + (records.length ? ' from selected records' : '')
        : 'No events match these filters.';
    const fragment = document.createDocumentFragment();
    let lastGroup;
    for (const e of selected) {
        const group = state.order === 'source'
            ? (e.published?.slice(0, 4) || 'Undated sources')
            : e.date === '2001-09-11' ? 'September 11 · time unspecified' : groups[periodOf(e.date)];
        if (group !== lastGroup) fragment.append(element('h2', group));
        lastGroup = group;
        fragment.append(eventRow(e, state.until));
    }
    rows.replaceChildren(fragment);
    browse(selected, state.order, displayDate);
}

function setFilters(params) {
    period = periods.find(b => b.value === params.get('period'))?.value || '';
    records = (params.get('records') || '').split(',').filter(Boolean);
    for (const c of controls) {
        c.value = params.get(c.id) || '';
        if (c.selectedIndex === -1) c.selectedIndex = 0;
    }
    render();
}

async function read(url) {
    const response = await fetch(url);
    if (!response.ok) throw Error(url);
    return response.json();
}

async function start() {
    const [entries, bundle] = await Promise.all([read('events.json?v=12'), read('../bundle.json?v=12')]);
    events = entries.map(e => {
        const citation = bundle.records[e.record + '.json'].sources[e.source];
        if (!citation || citation.type === 'reel' || citation.url !== e.url) throw Error(e.id);
        return { ...e, citation };
    });
    for (const track of [...new Set(events.map(e => e.track))].sort()) {
        byId('track').add(new Option(track, track));
    }
    // Only a private Tailscale preview has an inference endpoint.
    if (location.hostname.endsWith('.ts.net') && location.protocol === 'https:') {
        import('./assistant.js?v=8').then(({setup}) => setup(events, (ids, filters) => {
            filters.set('records', ids.join(','));
            setFilters(filters);
            rows.querySelector('summary')?.focus();
        })).catch(() => {
            byId('reply-status').textContent = 'The assistant could not load. Reload to try again.';
            byId('assistant').hidden = false;
            byId('ask').disabled = true;
        });
    }
    const hash = location.hash;
    setFilters(new URLSearchParams(location.search));
    byId('filters').hidden = byId('guide').hidden = false;
    byId('filters').onsubmit = e => e.preventDefault();
    for (const b of periods) b.onclick = () => { period = b.value; render(); };
    for (const c of controls) c.oninput = render;
    byId('reset').onclick = () => {
        setFilters(new URLSearchParams());
        byId('query').focus();
    };
    window.addEventListener('hashchange', openEvent);
    byId('jump').onclick = () => {
        if (byId('jump').hash === location.hash) openEvent();
    };
    if (hash) {
        history.replaceState(null, '', location.pathname + location.search + hash);
        openEvent();
    }
}

start().catch(() => {
    status.classList.add('warning');
    status.textContent = 'Could not load the timeline. Reload to try again.';
});

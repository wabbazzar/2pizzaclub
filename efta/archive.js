import { button, icon, json, link } from './ui.js';
import { findings } from './findings.js';
import { defaults, explore, filterSheet, preview, selected } from './explore.js';
import { messages } from './conversations.js';
import { research } from './research.js';
import { leaveRecords, loadRecords, records } from './records.js';
import { read, reader, readRecord } from './reader.js';

const main = document.querySelector('main');
const nav = document.querySelector('#sections');
const sheet = document.querySelector('#sources');
const sections = { home: 'Findings', people: 'People', topics: 'Topics', messages: 'Messages' };
const parent = { records: 'home', all: 'home', finding: 'home', person: 'people', topic: 'topics', thread: 'messages' };
let ctx,
    generation = 0;

history.scrollRestoration = 'manual';
document.querySelector('header').innerHTML =
    link('home', icon('logo') + '2pizzaclub', 'brand') + link('menu', 'Menu ' + icon('menu'), 'menu');

function route(params) {
    // Keep short, readable routes (#people, #topic=Antarctica) with optional filters.
    return '#' + params.toString().replace(/^([^=&]+)=(?=&|$)/, '$1');
}
function save() {
    const controls = [...main.querySelectorAll('a,button,input,select,summary')];
    const opened = [...main.querySelectorAll('details')].flatMap((d, i) => (d.open ? [i] : []));
    history.replaceState(
        { ...history.state, scroll: scrollY, focus: controls.indexOf(document.activeElement), opened },
        ''
    );
}
function go(path, replace = false, keepInput = false) {
    const params = new URLSearchParams(path.replace(/^#/, ''));
    if (ctx && !params.has('records') && !params.has('sources') && ctx.params.has('sources'))
        params.set('sources', ctx.active.join(','));
    if (replace) history.replaceState({ previous: history.state?.previous }, '', route(params));
    else {
        save();
        history.pushState({ previous: ctx?.view }, '', route(params));
    }
    render(keepInput);
}
function change(key, value, keepInput = false) {
    const params = new URLSearchParams(ctx.params);
    params.delete('jump');
    params.delete('limit');
    if (value) params.set(key, value);
    else params.delete(key);
    go(route(params), true, keepInput);
}
function restore(state, context) {
    const details = main.querySelectorAll('details');
    state?.opened?.forEach((i) => {
        if (details[i]) details[i].open = true;
    });
    const focus = main.querySelectorAll('a,button,input,select,summary')[state?.focus];
    (focus || main).focus({ preventScroll: true });
    window.scrollTo(0, state?.scroll || 0);
    if (state?.scroll == null) {
        const jump = context.params.get('jump');
        const at = context.params.get('at');
        if (jump)
            [...main.querySelectorAll('.person')]
                .find((a) => a.firstChild.textContent === jump)
                ?.scrollIntoView({ block: 'center' });
        if (at)
            [...main.querySelectorAll('.msg')]
                .find((m) => m.dataset.rank === at)
                ?.scrollIntoView({ block: 'center' });
    }
}

function showSource(focusAction) {
    if (ctx.view === 'records') {
        const record = ctx.results?.find(r => r.id === ctx.params.get('doc'));
        return readRecord(record, Number(ctx.params.get('hit')) || 0, ctx.catalog.scans, focusAction);
    }
    const from =
        { finding: 'finding', topic: 'topic', person: 'profile', thread: 'thread', messages: 'messages' }[
            ctx.view
        ] || 'archive';
    const id = ctx.params.get('doc');
    const reference = [...main.querySelectorAll('[data-doc]')].find((el) => el.dataset.doc === id);
    read(id, history.state?.quote || reference?.dataset.quote || '', ctx.catalog.scans, from);
}
function closeSource() {
    if (history.state?.source) return history.back();
    ctx.params.delete('doc');
    ctx.params.delete('hit');
    history.replaceState(history.state, '', route(ctx.params));
    reader.close();
    if (ctx.view === 'records') restore(history.state, ctx);
}

async function render(keepInput = false) {
    const token = ++generation;
    const params = new URLSearchParams(
        location.hash === '#findings' ? 'all' : location.hash.slice(1) || 'home'
    );
    const state = history.state;
    if (!params.has('records') && ctx?.view === 'records') leaveRecords();
    sheet.close();
    if (!params.has('doc')) reader.close();
    // Keep the page and its focused source button intact when closing the reader.
    if (ctx?.params.has('doc') && !params.has('doc')) {
        const prior = new URLSearchParams(ctx.params);
        prior.delete('doc');
        prior.delete('hit');
        if (route(prior) === route(params)) {
            ctx.params = params;
            restore(state, ctx);
            return;
        }
    }
    const pending = setTimeout(() => {
        if (token === generation && !keepInput) main.innerHTML = '<p role="status">Loading archive…</p>';
    }, 180);
    try {
        const catalog = await json('catalog.json');
        if (token !== generation) return;
        if (params.has('p')) {
            const target = catalog.legacy[Number(params.get('p')) - 1] || 'home';
            history.replaceState(state, '', '#' + target);
            return render();
        }
        const [view, detail] = params.entries().next().value || ['home', ''];
        const section = Object.hasOwn(parent, view) ? parent[view] : view;
        const context = {
            params,
            view,
            detail,
            catalog,
            active: selected(params.get('sources')),
            query: (params.get('q') || '').trim(),
            count: Math.max(30, Number(params.get('limit')) || 30),
        };
        const views = { home: findings, people: explore, topics: explore, messages };
        const build = view === 'records' ? records : Object.hasOwn(views, section) ? views[section] : research;
        const html = await build(context);
        if (token !== generation) return;
        ctx = context;
        nav.innerHTML = Object.entries(sections)
            .map(([id, name]) => link(id, icon(name) + name, 'tab'))
            .join('');
        nav.querySelectorAll('a').forEach((a, i) => {
            if (Object.keys(sections)[i] === section) a.setAttribute('aria-current', 'page');
        });
        if (view !== 'intro') exitDeck();
        const input = keepInput && main.querySelector('input');
        const template = document.createElement('template');
        template.innerHTML = html;
        if (input && template.content.querySelector('input')) {
            // Do not detach the input while typing. This keeps the mobile keyboard open.
            const search = input.closest('.search');
            while (search.nextSibling) search.nextSibling.remove();
            const fresh = template.content.querySelector('.search');
            while (fresh.nextSibling) main.append(fresh.nextSibling);
        } else {
            main.replaceChildren(template.content);
            restore(state, context);
        }
        if (view === 'person') loadPortrait(detail);
        main.querySelector('.seg .on')?.setAttribute('aria-current', 'page');
        updateDeck();
        document.title =
            (main.querySelector('h1,.slide-tag')?.textContent || 'The Epstein files') + ' · 2pizzaclub';
        if (view === 'records' && context.query) {
            clearTimeout(pending);
            const results = await loadRecords(context);
            if (token !== generation) return;
            main.querySelector('#record-results').innerHTML = results;
            if (state?.scroll != null) restore(state, context);
            if (state?.toggle && state.scroll == null) main.querySelector('[data-key=forms]')?.focus();
            if (!context.results) return;
        }
        if (params.has('doc')) showSource();
    } catch (error) {
        if (token !== generation) return;
        console.error(error);
        main.innerHTML =
            '<h1>Archive unavailable</h1><p>Check the connection and try again.</p>' +
            button('retry', 'Retry');
    } finally {
        clearTimeout(pending);
    }
}

async function loadPortrait(name) {
    const summary = main.querySelector('.tagline');
    if (!summary) return;
    const portraits = await json('portraits.json').catch(() => ({}));
    const url = portraits[name];
    if (!/^https:\/\//.test(url)) return;
    const image = new Image(72, 72);
    image.referrerPolicy = 'no-referrer';
    image.alt = '';
    image.onload = () => summary.prepend(image);
    image.src = url;
}

function draft() {
    return new FormData(sheet.querySelector('form')).getAll('group');
}
function updateSheet() {
    const active = draft();
    sheet.querySelector('#selection').textContent = active.length + ' of 6 selected';
    const apply = sheet.querySelector('[type=submit]');
    apply.disabled = !active.length;
    apply.innerHTML = active.length
        ? 'Show ' + preview(ctx, active) + ' ' + icon('arrow')
        : 'Select at least one source';
}
function applySources(groups) {
    const params = new URLSearchParams(ctx.params);
    params.set('sources', groups.join(','));
    params.delete('limit');
    go(route(params), true);
}
sheet.addEventListener('change', updateSheet);
sheet.addEventListener('submit', (e) => {
    e.preventDefault();
    applySources(draft());
});

function exitDeck() {
    main.classList.remove('fullscreen');
    if (document.fullscreenElement === main) document.exitFullscreen().catch(() => {});
}
function updateDeck() {
    const toggle = main.querySelector('[data-action=fullscreen]');
    if (toggle)
        toggle.textContent =
            main.classList.contains('fullscreen') || document.fullscreenElement === main
                ? 'Exit fullscreen'
                : 'Fullscreen';
    main.scrollTop = 0;
}
document.addEventListener('fullscreenchange', updateDeck);
document.addEventListener('keydown', (event) => {
    if (ctx?.view !== 'intro' || reader.open || event.altKey || event.metaKey) return;
    if (event.key === 'Escape') {
        exitDeck();
        updateDeck();
    }
    const delta = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
    const next = Number(ctx.detail) + delta;
    if (delta && next >= 1 && next <= 4) go('intro=' + next, true);
});
reader.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeSource();
});
window.addEventListener('popstate', () => render());
window.addEventListener('pagehide', () => {
    if (ctx?.view === 'records' && !reader.open) save();
});
function submitRecords() {
    const query = main.querySelector('input[type=search]').value.trim();
    if (query) go('records&q=' + encodeURIComponent(query));
}
main.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.isComposing && event.target.type === 'search' &&
        ['home', 'messages'].includes(ctx.view)) {
        event.preventDefault();
        submitRecords();
    }
});
main.addEventListener('submit', (e) => {
    if (e.target.id === 'record-query') {
        e.preventDefault();
        submitRecords();
    }
});
main.addEventListener('input', (e) => {
    if (e.target.type !== 'search') return;
    if (ctx.view === 'records') {
        // Draft text must not label old results or trigger a search.
        main.querySelector('#record-results').hidden = e.target.value.trim() !== ctx.query;
    } else change('q', e.target.value, true);
});
main.addEventListener('change', (e) => {
    if (e.target.dataset.key === 'forms') {
        const params = new URLSearchParams(ctx.params);
        params.delete('page');
        if (e.target.checked) params.set('forms', '1');
        else params.delete('forms');
        history.replaceState({ previous: history.state?.previous, toggle: true }, '', route(params));
        return render();
    }
    if (e.target.dataset.key) change(e.target.dataset.key, e.target.value);
});

document.addEventListener('click', async (event) => {
    const el = event.target.closest('a,button');
    if (!el || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (el.classList.contains('skip')) {
        event.preventDefault();
        main.focus();
        return;
    }
    if (el.matches('a[href^="#"]')) {
        event.preventDefault();
        if (el.classList.contains('back-link') && history.state?.previous) return history.back();
        if (el.hash === '#menu' && ctx?.view === 'menu') {
            if (history.state?.previous) history.back();
            else go('home');
            return;
        }
        const next = el.hash.slice(1).split('=')[0];
        const paging = next === ctx?.view && (next === 'intro' || next === 'finding');
        go(el.hash, paging);
        return;
    }
    if (el.dataset.doc) {
        el.focus({ preventScroll: true });
        save();
        ctx.params.set('doc', el.dataset.doc);
        history.pushState({ ...history.state, source: true, quote: el.dataset.quote }, '', route(ctx.params));
        showSource();
        return;
    }
    switch (el.dataset.action) {
        case 'retry':
            return render();
        case 'sources':
            sheet.innerHTML = filterSheet(ctx.active);
            updateSheet();
            sheet.showModal();
            sheet.scrollTop = 0;
            break;
        case 'cancel':
            sheet.close();
            break;
        case 'reset':
            sheet
                .querySelectorAll('input')
                .forEach((input) => (input.checked = defaults.includes(input.value)));
            updateSheet();
            break;
        case 'samples':
            applySources([...defaults, 'financial']);
            break;
        case 'sort':
            change('reverse', ctx.params.has('reverse') ? '' : '1');
            break;
        case 'clear': {
            const params = new URLSearchParams(ctx.params);
            for (const key of ['year', 'sender', 'q', 'limit', 'jump']) params.delete(key);
            params.set('sources', defaults.join(','));
            go(route(params), true);
            break;
        }
        case 'more': {
            const params = new URLSearchParams(ctx.params);
            params.set('limit', ctx.count + 50);
            save();
            history.replaceState(history.state, '', route(params));
            await render();
            break;
        }
        case 'close':
            closeSource();
            break;
        case 'prior-match':
        case 'next-match': {
            const delta = el.dataset.action === 'next-match' ? 1 : -1;
            ctx.params.set('hit', Number(ctx.params.get('hit')) + delta);
            history.replaceState(history.state, '', route(ctx.params));
            return showSource(el.dataset.action);
        }
        case 'retry-source':
            showSource(el.dataset.action);
            break;
        case 'top':
            reader.querySelector('.passage')?.remove();
            reader.querySelector('.transcript').hidden = false;
            reader.scrollTop = 0;
            reader.querySelector('button').focus();
            break;
        case 'copy':
            try {
                await navigator.clipboard.writeText(ctx.params.get('doc'));
                el.textContent = 'ID copied';
            } catch {
                el.textContent = 'Select ID';
                const range = document.createRange();
                range.selectNodeContents(reader.querySelector('code'));
                getSelection().removeAllRanges();
                getSelection().addRange(range);
            }
            break;
        case 'fullscreen':
            if (document.fullscreenElement || main.classList.contains('fullscreen')) exitDeck();
            else {
                try {
                    await main.requestFullscreen();
                } catch {
                    main.classList.add('fullscreen');
                }
            }
            updateDeck();
    }
});
render();

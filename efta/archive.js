import { button, icon, json, link } from './ui.js';
import { findings } from './findings.js';
import { defaults, explore, filterSheet, preview, selected } from './explore.js';
import { messages } from './conversations.js';
import { research } from './research.js';
import { leaveRecords, loadRecords, records, showPreviews } from './records.js';
import { read, reader, readRecord } from './reader.js';

const main = document.querySelector('main');
const nav = document.querySelector('#sections');
const sheet = document.querySelector('#sources');
const sections = { home: 'Search', people: 'People', topics: 'Topics', messages: 'Messages' };
const parent = { records: 'home', all: 'home', finding: 'home', person: 'people', topic: 'topics', thread: 'messages' };
let ctx,
    runSearch,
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

function updateTitle() {
    const heading = main.querySelector('h1,.slide-tag')?.textContent || 'The Epstein files';
    const name = ctx.view === 'records' && (ctx.params.get('doc') || ctx.query);
    document.title = (name ? name + ' · ' : '') + heading + ' · 2pizzaclub';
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
    const doc = ctx.params.get('doc');
    ctx.params.delete('doc');
    ctx.params.delete('hit');
    history.replaceState(history.state, '', route(ctx.params));
    reader.close();
    if (ctx.view === 'records') {
        updateTitle();
        const link = [...main.querySelectorAll('.record a')].find(el => el.dataset.doc === doc);
        if (!link || history.state?.scroll != null) restore(history.state, ctx);
        else {
            link.focus({ preventScroll: true });
            link.scrollIntoView({ block: 'center' });
        }
    }
}

async function render(keepInput = false) {
    const token = ++generation;
    runSearch = null;
    const params = new URLSearchParams(
        location.hash === '#findings' ? 'all' : location.hash.slice(1) || 'home'
    );
    // Old bookmarks stored an implicit guide or message search. Keep explicit
    // scopes, filtered senders and direct citations, and upgrade unscoped queries.
    const first = params.keys().next().value;
    if (['home', 'messages'].includes(first) && params.get('q')?.trim() && !params.has('scope') &&
        !params.has('sender') && !params.has('doc')) {
        return go('records&q=' + encodeURIComponent(params.get('q')), true);
    }
    const state = history.state;
    if (ctx?.view === 'records' && (!params.has('records') || !params.has('q'))) leaveRecords();
    sheet.close();
    if (!params.has('doc')) reader.close();
    // Keep the page and its focused source button intact when closing the reader.
    if (ctx?.params.has('doc') && !params.has('doc')) {
        const prior = new URLSearchParams(ctx.params);
        prior.delete('doc');
        prior.delete('hit');
        if (route(prior) === route(params)) {
            ctx.params = params;
            updateTitle();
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
            .map(([id, name]) => link(id, icon(id === 'home' ? 'search' : name) + name, 'tab'))
            .join('');
        nav.querySelectorAll('a').forEach((a, i) => {
            if (Object.keys(sections)[i] === section) a.setAttribute('aria-current', 'page');
        });
        if (view !== 'intro') exitDeck();
        const search = keepInput && main.querySelector('.search');
        const template = document.createElement('template');
        template.innerHTML = html;
        const fresh = template.content.querySelector('.search');
        if (search && fresh) {
            // Keep the actual input mounted, including its caret and mobile keyboard.
            while (search.previousSibling) search.previousSibling.remove();
            while (search.nextSibling) search.nextSibling.remove();
            while (fresh.previousSibling) search.before(template.content.firstChild);
            while (fresh.nextSibling) search.after(template.content.lastChild);
            for (const selector of ['input', '[type=submit]']) {
                const label = fresh.querySelector(selector)?.getAttribute('aria-label');
                if (label) search.querySelector(selector).setAttribute('aria-label', label);
            }
        } else {
            main.replaceChildren(template.content);
            restore(state, context);
        }
        if (view === 'person') loadPortrait(detail);
        main.querySelector('.seg .on')?.setAttribute('aria-current', 'page');
        updateDeck();
        updateTitle();
        if (view === 'records' && context.query) {
            clearTimeout(pending);
            if (keepInput) {
                // Enter can flush this wait. Edits and navigation invalidate it.
                await new Promise(resolve => {
                    runSearch = resolve;
                    setTimeout(resolve, 450);
                });
                if (token !== generation) return;
                runSearch = null;
            }
            const results = await loadRecords(context);
            if (token !== generation) return;
            main.querySelector('#record-results').innerHTML = results;
            if (state?.toggle && state.scroll == null) main.querySelector('[data-key=forms]')?.focus();
            if (!context.results) return;
            showPreviews(context, main.querySelector('#record-results')).then(() => {
                context.ready = true;
                if (token === generation && !reader.open && state?.scroll != null) restore(state, context);
            });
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
// Some browsers snapshot the history entry before pagehide on reload.
function saveResults() {
    if (ctx?.ready && !reader.open && !ctx.params.has('doc')) save();
}
window.addEventListener('scrollend', saveResults);
window.addEventListener('pagehide', saveResults);
main.addEventListener('focusin', event => {
    if (event.target.closest('.record')) saveResults();
});
function updateQuery(input) {
    const query = input.value.trim();
    if (input.closest('#record-query') && scrollY > main.offsetTop) window.scrollTo(0, 0);
    if (input.closest('#record-query') && !ctx.query && query && !ctx.params.has('sender')) {
        go('records&q=' + encodeURIComponent(query), false, true);
    } else if (ctx.view === 'records') {
        if (query !== ctx.query) go(query ? 'records&q=' + encodeURIComponent(query) : 'home', true, true);
    } else change('q', input.value, true);
}
main.addEventListener('submit', (event) => {
    if (event.target.id !== 'record-query') return;
    event.preventDefault();
    if (runSearch) runSearch();
    else if (main.querySelector('#record-results [data-action=retry]')) render();
    window.scrollTo(0, 0);
    event.target.querySelector('input').blur();
});
main.addEventListener('input', (event) => {
    if (event.target.type === 'search' && !event.isComposing) updateQuery(event.target);
});
main.addEventListener('compositionend', (event) => {
    if (event.target.type === 'search') updateQuery(event.target);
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
    if (el.matches('a[href^="#"]') && !el.dataset.doc) {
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
        event.preventDefault();
        el.focus({ preventScroll: true });
        save();
        ctx.params.set('doc', el.dataset.doc);
        updateTitle();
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
        case 'erase': {
            const input = main.querySelector('input[type=search]');
            input.value = '';
            input.focus();
            updateQuery(input);
            break;
        }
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

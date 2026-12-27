import { questionsFor } from './questions.js?v=8';
// Static deployments never need to connect to a local model. The preview
// service returns cited archive text, never generated HTML or executable links.
const get = id => document.getElementById(id);

function showPassage(passage) {
    const article = document.createElement('article');
    const body = document.createElement(passage.quote ? 'blockquote' : 'p');
    body.textContent = passage.text;
    const kind = document.createElement('h3');
    kind.textContent = passage.quote ? 'Source quotation' : 'Editorial account';
    article.append(kind, body);
    const sources = document.createElement('details');
    const label = document.createElement('summary');
    label.textContent = passage.sources.length === 1 ? '1 source' : passage.sources.length + ' sources';
    sources.append(label);
    for (const source of passage.sources) {
        const link = document.createElement('a');
        if (/^https?:\/\//i.test(source.url)) {
            link.href = source.url;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
        }
        link.textContent = source.label;
        sources.append(link);
    }
    sources.open = passage.sources.length === 1;
    article.append(sources);
    return article;
}

export function setup(events, filter) {
    const form = get('assistant');
    const input = get('question');
    const scope = get('scope');
    const reply = get('reply-status');
    const passages = get('passages');
    const show = get('show-events');
    const clear = get('clear-answer');
    const submit = get('ask');

    function reset() {
        passages.replaceChildren();
        reply.textContent = '';
        reply.classList.remove('warning');
        show.hidden = clear.hidden = true;
    }
    function notice(message) {
        reply.textContent = message;
        reply.classList.add('warning');
    }
    scope.onchange = () => {
        reset();
        get('scope-note').textContent = scope.value === 'visible'
            ? 'The local model searches only events matching the filters below.'
            : 'Searches all editorial records across all dates.';
    };
    input.oninput = reset;
    clear.onclick = () => {
        reset();
        input.value = '';
        input.focus();
    };
    form.onsubmit = async e => {
        e.preventDefault();
        reset();
        const question = input.value.trim();
        if (!question) return notice('Enter a question first.');
        const request = {question};
        const filters = new URLSearchParams(scope.value === 'visible' ? location.search : '');
        if (scope.value === 'visible') {
            request.events = Array.from(document.querySelectorAll('#events details[data-record]'), d => d.id);
            if (!request.events.length) return notice('No events are visible. Reset the timeline filters first.');
        }
        submit.disabled = scope.disabled = input.readOnly = true;
        reply.textContent = 'Searching the local archive…';
        try {
            const res = await fetch('/ask/', {
                method:'POST', headers:{'Content-Type':'application/json'},
                body:JSON.stringify(request), cache:'no-store', signal:AbortSignal.timeout(150000)
            });
            if (res.status === 429) return notice('The local model is busy. Try again shortly.');
            if (!res.ok) throw Error('Query failed');
            const result = (await res.json()).passages;
            if (!result.length) return notice('No supporting passage found. Try a name or a shorter question.');
            const from = request.events ? request.events.length + ' filtered events' : 'all editorial records';
            reply.textContent = 'Selected from ' + from;
            passages.replaceChildren(...result.map(showPassage));
            const ids = [...new Set(result.map(p => p.record))].filter(id =>
                events.some(event => event.record === id));
            // The questions belong to a particular event, even when
            // several events share an evidence record.
            const notes = events.filter(event => event.questions && ids.includes(event.record)
                && (!request.events || (request.events.includes(event.id) && !filters.get('until'))));
            if (/\b(why|significan(?:ce|t)|relevan(?:ce|t)|matter|important)\b/i.test(question)) {
                passages.prepend(...notes.map(event => questionsFor(event)));
            } else {
                passages.append(...notes.map(event => questionsFor(event)));
            }
            show.hidden = !ids.length;
            show.onclick = () => filter(ids, filters);
            clear.hidden = false;
        } catch {
            notice('The local assistant could not answer. Try again or browse the timeline below.');
        } finally {
            submit.disabled = scope.disabled = input.readOnly = false;
        }
    };
    form.hidden = false;
}

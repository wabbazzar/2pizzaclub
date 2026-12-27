// Links are relative to this module so the sketch and timeline share sources.
function link(href, label) {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = label + ' ↗';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
}

// Keep an amount and its unit on one line.
const whole = value => value.replace(/(\d) (billion|million)\b/g, '$1\u00a0$2');

function text(tag, value, style) {
    const node = document.createElement(tag);
    node.textContent = whole(value);
    if (style) node.className = style;
    return node;
}

const local = path => new URL('../sources/' + path, import.meta.url);

// Put values side by side. The first row names the columns.
function table(rows) {
    const node = document.createElement('table');
    const [names, ...lines] = rows.map(row => row.split(' | '));
    const heading = (value, scope) => Object.assign(text('th', value), {scope});
    node.createTHead().insertRow().append(...names.map(name => heading(name, 'col')));
    const body = node.createTBody();
    for (const [name, ...values] of lines)
        body.insertRow().append(heading(name, 'row'), ...values.map(value => text('td', value)));
    return node;
}

// Underline each term where it first appears. Its meaning shows on hover and
// on keyboard focus. A click opens it as a note, with a way back to the word.
let notes = 0;
function explain(account, terms = {}) {
    const p = text('p', ''), opened = [];
    let rest = whole(account);
    for (const [term, meaning] of Object.entries(terms)) {
        const at = rest.indexOf(term);
        const word = text('button', term, 'term'), back = text('button', '↩ Back', 'back');
        const note = text('p', '', 'note'), said = text('span', meaning);
        word.type = back.type = 'button';
        word.dataset.meaning = meaning;
        said.id = 'note-' + ++notes;
        word.setAttribute('aria-describedby', said.id);
        back.setAttribute('aria-label', 'Back to “' + term + '”');
        note.tabIndex = -1;
        note.append(said, ' ', back);
        const show = open => {
            note.hidden = !open;
            word.setAttribute('aria-expanded', open);
            (open ? note : word).focus();
        };
        note.hidden = true;
        word.setAttribute('aria-expanded', false);
        // The meaning sits just above the word, inside the paragraph's width.
        word.onpointerenter = word.onfocus = () => {
            const at = word.getBoundingClientRect(), box = p.getBoundingClientRect();
            word.style.setProperty('--x', Math.max(0, Math.min(at.left - box.left, box.width - 352)) + 'px');
            word.style.setProperty('--y', box.bottom - at.top + 6 + 'px');
        };
        word.onclick = () => show(true);
        back.onclick = () => show(false);
        // Keep the word on one line with the punctuation that touches it.
        const together = text('span', '', 'together');
        const [before] = rest.slice(0, at).match(/\S*$/), [after] = rest.slice(at + term.length).match(/^\S*/);
        together.append(before, word, after);
        p.append(rest.slice(0, at - before.length), together);
        rest = rest.slice(at + term.length + after.length);
        opened.push(note);
    }
    p.append(rest);
    return [p, ...opened];
}

export function questionsFor(event, {includeLeads = false, heading} = {}) {
    const panel = document.createElement('div');
    // Items that carry their answers read as a fact sheet. It names what the
    // archive lacks once, at the end.
    const facts = event.questions.every(q => q.answer);
    panel.className = facts ? 'questions facts' : 'questions';
    panel.append(text('h3', heading || (facts ? 'What the records show'
        : includeLeads ? 'Claims & Questions' : 'Questions about this event')));
    for (const q of event.questions) {
        const item = document.createElement('details');
        const summary = text('summary', facts ? '' : q.prompt);
        if (facts) {
            const row = document.createElement('span');
            row.append(text('small', q.prompt), ' ', q.answer);
            summary.append(row);
        }
        item.append(summary, ...explain(q.account, q.terms));
        if (q.table) item.append(table(q.table));
        // An account can draw on more than one source. Open the cited page
        // itself when no excerpt is saved.
        const cited = [q, ...(q.also || [])].map(source =>
            link(source.clip ? local(source.clip) : source.url, source.credit));
        if (facts) {
            const sources = text('div', '', 'cited');
            sources.append(...cited);
            item.append(sources);
        } else item.append(...cited);
        if (q.lead && includeLeads) {
            const lead = text('div', '', 'lead');
            lead.append(text('strong', 'Unverified claim'), text('p', q.lead.text),
                link(local('captures/' + q.lead.capture + '/transcript.txt'), q.lead.credit));
            item.append(lead);
        }
        if (!facts) item.append(text('p', q.gap));
        panel.append(item);
    }
    const gaps = facts ? event.questions.flatMap(q => q.gap || []) : [];
    if (gaps.length) panel.append(text('p',
        'Not in this archive: ' + new Intl.ListFormat('en-US').format(gaps) + '.', 'gap'));
    return panel;
}

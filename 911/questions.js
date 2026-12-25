// Links are relative to this module so the sketch and timeline share sources.
function link(href, label) {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = label + ' ↗';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
}

function text(tag, value) {
    const node = document.createElement(tag);
    node.textContent = value;
    return node;
}

const local = path => new URL('../sources/' + path, import.meta.url);

export function questionsFor(event, {includeLeads = false} = {}) {
    const panel = document.createElement('div');
    panel.className = 'questions';
    panel.append(text('h3', includeLeads ? 'Claims & Questions' : 'Questions about this event'));
    for (const q of event.questions) {
        const item = document.createElement('details');
        item.append(text('summary', q.prompt), text('p', q.account));
        // An account can draw on more than one source. Open the cited page
        // itself when no excerpt is saved.
        for (const source of [q, ...(q.also || [])])
            item.append(link(source.clip ? local(source.clip) : source.url, source.credit));
        if (q.lead && includeLeads) {
            const lead = document.createElement('div');
            lead.className = 'lead';
            lead.append(text('strong', 'Unverified claim'), text('p', q.lead.text),
                link(local('captures/' + q.lead.capture + '/transcript.txt'), q.lead.credit));
            item.append(lead);
        }
        item.append(text('p', q.gap));
        panel.append(item);
    }
    return panel;
}

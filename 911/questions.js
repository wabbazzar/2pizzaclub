// Links are relative to this module so the sketch and timeline share sources.
function link(path, label) {
    const a = document.createElement('a');
    a.href = new URL('../sources/' + path, import.meta.url);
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

export function questionsFor(event, {includeLeads = false} = {}) {
    const panel = document.createElement('div');
    panel.className = 'questions';
    panel.append(text('h3', includeLeads ? 'Claims & Questions' : 'Questions about this event'));
    for (const q of event.questions) {
        const item = document.createElement('details');
        item.append(text('summary', q.prompt), text('p', q.account), link(q.clip, q.credit));
        if (q.lead && includeLeads) {
            const lead = document.createElement('div');
            lead.className = 'lead';
            lead.append(text('strong', 'Unverified claim'), text('p', q.lead.text),
                link('captures/' + q.lead.capture + '/transcript.txt', q.lead.credit));
            item.append(lead);
        }
        item.append(text('p', q.gap));
        panel.append(item);
    }
    return panel;
}

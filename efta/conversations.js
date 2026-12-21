import {
    archiveSearch,
    back,
    batch,
    button,
    contains,
    date,
    esc,
    field,
    highlight,
    hint,
    icon,
    json,
    link,
    number,
    row,
    select,
    source,
} from './ui.js';

function message(m, query) {
    const sender = m.sender === 'epstein' ? 'Jeffrey Epstein' : 'Redacted sender';
    return `<article class="msg" data-rank="${m.rank}">${row('<strong>' + sender + '</strong>', hint(m.note?.slice(11, 16)))}
        <p>${highlight(m.text, query)}</p></article>`;
}

function emailThreads(threads, query, count) {
    const matches = threads.filter((t) =>
        contains(
            [
                t.subject,
                ...t.participants_from,
                ...t.messages.flatMap((m) => [m.id, m.subject, m.from, m.to]),
            ].join(' '),
            query
        )
    );
    return (
        `<p class="meta scope" role="status">${matches.length} email ${matches.length === 1 ? 'thread' : 'threads'}</p>` +
        (query ? '<p class="minor">This view searches selected email headers. All records also searches the message text.</p>' : '') +
        batch(
            matches,
            count,
            (t) => `<details class="thread" ${query ? 'open' : ''}>
            <summary>${highlight(t.subject, query)}<small>${date(t.first_sent)} – ${date(t.last_sent)} · ${t.n_messages} messages</small></summary>
            <p class="minor">${highlight(t.participants_from.join(', '), query)}</p>
            ${t.messages
                .map(
                    (m) => `<article class="msg">${hint(date(m.sent_iso))}
                <p>${highlight(m.from, query)} → ${highlight(m.to, query)}</p>
                <strong>${highlight(m.subject, query)}</strong>${source(m.id, query)}</article>`
                )
                .join('')}
        </details>`,
            button('clear', 'Clear filters')
        )
    );
}

export async function messages(ctx) {
    const { params, query, count } = ctx;
    const { imessages, threads } = await json('messages.json');
    const thread = params.get('thread');
    if (thread) {
        const rows = imessages.filter((m) => m.doc_id === thread);
        return (
            back('messages', 'Messages') +
            '<h1>Conversation</h1>' +
            source(thread, query) +
            '<p class="minor">The other sender’s address is redacted.</p>' +
            (rows.length
                ? rows
                      .map(
                          (m, i) =>
                              (m.note.slice(0, 10) !== rows[i - 1]?.note.slice(0, 10)
                                  ? '<h2 class="section">' + date(m.note) + '</h2>'
                                  : '') + message(m, query)
                      )
                      .join('')
                : link('messages', 'Return to messages'))
        );
    }
    const email = params.get('messages') === 'email';
    let html = archiveSearch(ctx);
    if (!query) html += `<div class="seg">${link('messages', 'iMessages', email ? '' : 'on')}
        ${link('messages=email', 'Email threads', email ? 'on' : '')}</div>`;
    if (email) return html + emailThreads(threads, query, count);

    const sender = params.get('sender');
    const rows = imessages.filter(
        (m) => (!sender || sender === m.sender) && contains([m.text, m.note, m.doc_id].join(' '), query)
    );
    html += row(
        `<span class="meta" role="status">${hint(number(rows.length) + (rows.length === 1 ? ' match' : ' matches'))} in iMessages</span>`,
        select(
            'sender',
            'Filter by sender',
            [
                ['', 'All senders'],
                ['epstein', 'Epstein'],
                ['counterpart', 'Redacted sender'],
            ],
            sender
        )
    );
    html += query ? '<p class="minor">This view includes only the iMessages in the guide.</p>' :
        '<p class="minor">The other sender’s address is redacted.</p>';
    return (
        html +
        batch(rows, count, (m, i) => {
            const prev = rows[i - 1];
            const group = prev?.doc_id !== m.doc_id || prev.note.slice(0, 10) !== m.note.slice(0, 10);
            const path =
                field('thread', m.doc_id) + '&at=' + m.rank + (query ? '&' + field('q', query) : '');
            return (
                (group
                    ? link(
                          path,
                          `<span>${date(m.note)}</span><span class="row">Read thread ${icon('more')}</span>`,
                          'group'
                      )
                    : '') + message(m, query)
            );
        }, button('clear', 'Clear filters'))
    );
}

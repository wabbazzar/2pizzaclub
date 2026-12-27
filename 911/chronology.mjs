// Partial dates are intervals. Only include a source once its whole interval
// has elapsed. Keep untimed accounts separate from the clock sequence.
export function through(date) {
    if (date.length === 4) return date + '-12-31';
    if (date.length === 7) {
        const [year, month] = date.split('-').map(Number);
        return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
    }
    return date.slice(0, 10);
}

export function periodOf(date) {
    const day = date.slice(0, 10);
    return day === '2001-09-11' ? 'day' : day < '2001-09-11' ? 'before' : 'after';
}

function key(date) {
    if (!date) return '9999';
    return date.includes('T') ? date : through(date) + 'T24';
}

export function selectEvents(events, { period, track, query, order, until, records }) {
    const words = (query || '').toLowerCase().trim().split(/\s+/);
    const by = order === 'source' ? 'published' : 'date';
    // An event known only to come before a day sorts ahead of that day.
    const when = e => by === 'date' && e.before ? e.date : key(e[by]);
    return events.filter(e => {
        if (records?.length && !records.includes(e.record)) return false;
        if (period && periodOf(e.date) !== period) return false;
        if (track && track !== e.track) return false;
        if (until && (!e.published || through(e.published) > until)) return false;
        const text = [e.title, e.text, e.track, e.date, e.published, e.citation?.label,
            e.citation?.quote, ...(!until && e.questions ? e.questions.flatMap(q =>
                [q.prompt, q.answer, q.account, q.table, q.gap].flat()) : [])].join(' ').toLowerCase();
        return words.every(word => text.includes(word));
    }).sort((a, b) => when(a).localeCompare(when(b)));
}

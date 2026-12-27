import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { selectEvents, through } from '../911/chronology.mjs';
import { sketches, covered } from '../911/studio/scenes.js';

const path = name => new URL('../' + name, import.meta.url);
const read = name => JSON.parse(readFileSync(path(name)));
const events = read('911/events.json');
const { records } = read('bundle.json');
const ids = new Set();
const citations = new Set();
function checkDate(date, time = false) {
    assert.match(date, /^\d{4}(-\d\d(-\d\d(T\d\d:\d\d(:\d\d)?)?)?)?$/);
    assert(time || !date.includes('T'));
    const utc = new Date(date.includes('T') ? date + 'Z' : date);
    assert(utc.toISOString().startsWith(date), date);
}
for (const e of events) {
    assert.match(e.id, /^[a-z0-9-]+$/);
    assert(!ids.has(e.id), e.id);
    ids.add(e.id);
    const citation = JSON.stringify([e.record, e.source, e.date]);
    assert(!citations.has(citation), 'Check for duplicate event at ' + e.id);
    citations.add(citation);
    for (const field of ['track', 'title', 'text']) {
        assert(e[field]?.trim(), e.id);
        assert.doesNotMatch(e[field], /\breel\b|the (post|video)\b|@\w|\[\[/i);
    }
    checkDate(e.date, true);
    // “Before” needs a full day to come before.
    if (e.before) assert.equal(e.date.length, 10, e.id);
    if (e.published !== null) checkDate(e.published);
    const file = e.record + '.json';
    const r = records[file];
    assert.equal(r?.id, e.record);
    assert(Number.isInteger(e.source));
    const s = r.sources[e.source];
    assert(s?.label && s.type !== 'reel', e.id);
    assert.deepEqual(s, read('sources/evidence/' + file).sources[e.source], e.id);
    assert.match(s.url, /^https?:\/\//);
    assert.equal(s.url, e.url, 'Check source order or URL for ' + e.id);
    // Items with answers are statements. An event uses them for all or none.
    const facts = e.questions?.some(q => q.answer);
    for (const q of e.questions || []) {
        for (const field of ['prompt','account','credit', facts ? 'answer' : 'gap'])
            assert(q[field]?.trim(), e.id);
        if (facts) {
            const said = [q.prompt, q.answer, q.account, q.gap || [], q.table || [], Object.values(q.terms || {})];
            assert.doesNotMatch(said.flat().join(' '), /\?/, 'State what the records show: ' + e.id);
        }
        let from = 0;
        for (const [term, meaning] of Object.entries(q.terms || {})) {
            from = q.account.indexOf(term, from);
            assert(from >= 0 && meaning.trim(), 'Explain a term from the account, in order: ' + term);
            from += term.length;
        }
        if (q.table) assert.equal(new Set(q.table.map(row => row.split(' | ').length)).size, 1, e.id);
        for (const cited of [q, ...(q.also || [])]) {
            const extra = r.sources[cited.source];
            assert(cited.credit.trim(), e.id);
            assert(extra.label && extra.type !== 'reel' && extra.type !== 'capture');
            assert.equal(extra.url, cited.url);
            assert.equal(extra.clip, cited.clip);
            if (cited.clip) assert(existsSync(path('sources/' + cited.clip)));
            else assert.match(cited.url, /^https:\/\//, 'Link the cited page when no excerpt is saved');
            assert.deepEqual(extra, read('sources/evidence/' + file).sources[cited.source]);
        }
        if (q.lead) {
            assert(q.lead.text.trim() && q.lead.credit.trim());
            assert.match(q.lead.capture, /^[A-Za-z0-9_-]+$/);
            const dir = 'sources/captures/' + q.lead.capture;
            assert(read(dir + '/meta.json').evidence_records.includes(e.record));
            assert(existsSync(path(dir + '/transcript.txt')));
        }
    }
    if (s.clip) assert(existsSync(path('sources/' + s.clip)), e.id);
}
assert.equal(through('2004-02'), '2004-02-29');
assert.equal(through('2001'), '2001-12-31');
const zim = events.filter(e => e.record === '2001-zim-001');
assert.equal(zim.length, 2);
assert.equal(selectEvents(zim, {until:'2001-10-30'}).length, 0);
assert.equal(selectEvents(zim, {until:'2001-10-31'}).length, 2);
assert(!selectEvents(events, {until:'2026-01-01'}).some(e => !e.published));
assert.equal(selectEvents(events, {order:'source'}).at(-1).published, null);
assert.deepEqual(selectEvents([{id:'on', date:'2001-07-24'}, {id:'before', date:'2001-07-24', before:true}, {id:'in', date:'2001-07'}], {}).map(e => e.id), ['before','on','in']);
const day = selectEvents(events, {period:'day'});
assert.equal(day[0].id, 'flight-11-departure');
assert(day.findIndex(e => e.id === 'building-7-collapse') > 0);
const drawn = new Set();
for (const [id, {href, length}] of Object.entries(sketches)) {
    const scene = (await import('../911/studio/scenes/' + id + '.js')).default;
    for (const event of covered(id)) {
        assert(ids.has(event), 'Key each scene by its event: ' + event);
        assert(events.find(e => e.id === event).questions.length, event);
        // Each event opens one sketch, so its link always leads to the same place.
        assert(!drawn.has(event), 'Already drawn: ' + event);
        drawn.add(event);
    }
    if (scene.records) {
        assert.equal(scene.records.length, scene.beats.length, 'Name a record for each beat: ' + id);
        assert(scene.records.every(name => covered(id).includes(name)), id);
    }
    if (scene.groups) {
        const listed = scene.groups.flatMap(([, names]) => names);
        assert.deepEqual([...listed].sort(), [...covered(id)].sort(), 'List each covered event once: ' + id);
        assert(listed.every(name => events.find(e => e.id === name).questions[0].answer), id);
        assert.doesNotMatch(scene.summary, /\?|\breel\b|the (post|video)\b|@\w/i);
    }
    assert(href.startsWith('studio/'));
    assert.equal(length, '0:' + scene.end/1000);
    assert.equal(scene.beats[0][0], 0);
    scene.beats.forEach(([start,,text,rest], i) => {
        assert(text.trim() && start <= rest && rest <= (scene.beats[i+1]?.[0] ?? scene.end), id);
        assert.doesNotMatch(text, /\breel\b|the (post|video)\b|@\w/i);
    });
}
console.log(events.length, 'events,', day.length, 'on September 11,', events.filter(e => !e.published).length, 'undated sources,', Object.keys(sketches).length, 'sketches');

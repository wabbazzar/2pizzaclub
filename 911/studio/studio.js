import { questionsFor } from '../questions.js?v=8';
import { ease } from './pen.js?v=4';
import { sketches, covered } from './scenes.js?v=7';

// Scenes are keyed by event ID. The balcony stays at the plain address.
const asked = new URLSearchParams(location.search).get('scene');
const id = Object.hasOwn(sketches, asked) ? asked : 'north-tower-studio';
const {default:scene} = await import('./scenes/' + id + '.js?v=8');
const {beats, end} = scene;
const record = '../#' + id;

const canvas = document.querySelector('canvas');
const ctx = canvas.getContext('2d');
const seek = document.querySelector('#time');
const play = document.querySelector('#play');
const story = document.querySelector('#story');
const photo = document.querySelector('figure');
const questions = document.querySelector('#questions');
const mark = document.querySelector('.mark path');
const clock = document.querySelector('output');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const privatePreview = location.hostname.endsWith('.ts.net') || ['localhost','127.0.0.1'].includes(location.hostname);
// A picture that is free to reuse ships with the site. The rest stay in the
// private preview, and a drawing traced from one carries its credit in words.
const pictures = scene.photo && (scene.photo.open ? 'pictures/' : privatePreview && '../../storyboard/');
document.title = document.title.replace(/^/, scene.title.replace(/<[^>]*>/g,'') + ' · ');
document.querySelector('h1').innerHTML = scene.title;
document.querySelector('.date').textContent = scene.date;
document.querySelector('.place').innerHTML = scene.place;
canvas.setAttribute('aria-label', scene.alt);
story.classList.toggle('long', !!scene.summary);
seek.max = end;
for (const a of document.querySelectorAll('.record')) a.href = record;

let active = -1, elapsed = 0, last = 0, frame, photoReady = false;
// Keep playback usable while loading the shared event record.
fetch('../events.json?v=11').then(response => response.json()).then(events => {
    const panel = (names, heading) => questionsFor(
        {questions:names.flatMap(name => events.find(e => e.id === name).questions)}, {includeLeads:true, heading});
    if (scene.groups) {
        // Facts go below the controls, so the drawing and its caption stay put.
        const title = document.createElement('h2');
        title.textContent = 'What the records show';
        questions.append(title, ...scene.groups.map(([heading, names]) => panel(names, heading)));
        document.querySelector('main').append(questions);
    } else questions.append(panel(covered(id)));
    render(elapsed);
}).catch(() => {
    // The permanent record link remains available if the data request fails.
    console.warn('The questions could not load.');
});
const controls = beats.map(([,name], i) => {
    const b = document.createElement('button');
    const number = document.createElement('small');
    number.textContent = '0' + (i+1);
    b.append(number, name);
    b.onclick = () => {
        // A paused chapter selection shows its completed drawing.
        if (frame && i<beats.length-1) render(beats[i][0]);
        else {
            stop();
            render(beats[i][3]);
        }
    };
    document.querySelector('#chapters').append(b);
    return b;
});
if (pictures) {
    const img = photo.querySelector('img');
    img.alt = scene.photo.alt;
    photo.querySelector('figcaption').innerHTML = scene.photo.caption;
    img.onload = () => {
        photoReady = true;
        beats.at(-1)[1] = controls.at(-1).lastChild.textContent = scene.photo.label || 'Photograph';
        render(elapsed);
    };
    // A picture can set its own size and shape, so nothing is cropped.
    if (scene.photo.frame) {
        const {ratio, ...size} = scene.photo.frame;
        Object.assign(photo.style, size);
        photo.querySelector('a').style.aspectRatio = ratio;
    }
    if (scene.photo.ring) {
        const {path, view, weight, ...position} = scene.photo.ring;
        mark.setAttribute('d', path);
        if (weight) mark.style.strokeWidth = weight;
        mark.ownerSVGElement.setAttribute('viewBox', view);
        Object.assign(mark.ownerSVGElement.style, position);
    }
    img.src = document.querySelector('#frame').href = pictures + scene.photo.src;
} else if (scene.photo?.credit) {
    const credit = document.querySelector('.credit');
    credit.textContent = scene.photo.credit;
    credit.hidden = false;
}
function render(t) {
    elapsed = Math.min(end,Math.max(0,t));
    const i = beats.findLastIndex(([start]) => elapsed >= start);
    if (i !== active) {
        active = i;
        controls.forEach((b,n) => b.setAttribute('aria-current', n===active));
        // A scene with several events links to the one being drawn.
        document.querySelector('.citation').href = '../#' + (scene.records?.[i] || id);
    }
    const finished = elapsed === end && questions.childElementCount > 0;
    const caption = finished && scene.summary || beats[i][2];
    if (story.textContent !== caption) story.textContent = caption;
    if (questions.hidden === finished) {
        story.hidden = finished && !scene.summary;
        questions.hidden = !finished;
        if (!finished) questions.querySelectorAll('details').forEach(item => item.open = false);
    }
    const reveal = photoReady ? ease(elapsed, ...scene.photo.at) : 0;
    mark.style.strokeDashoffset = scene.photo?.mark ? 1 - ease(elapsed, ...scene.photo.mark) : 1;
    photo.hidden = reveal===0;
    if (reveal) {
        photo.style.opacity = reveal;
        // A traced picture fades in already lined up with the drawing.
        const u = scene.photo.traced ? 1 : reveal;
        photo.style.transform = 'rotate('+(8-10*u)+'deg) translateY('+(16*(1-u))+'%)';
    }
    seek.value = elapsed;
    seek.style.setProperty('--fill', (elapsed/end*100)+'%');
    const text = '0:'+String(Math.floor(elapsed/1000)).padStart(2,'0');
    if (clock.textContent !== text) clock.textContent = text;
    seek.setAttribute('aria-valuetext', beats[i][1]+' at '+text);
    // Scale inside a saved state. WebKit drew the first playback at the wrong
    // size when the scale was set outright.
    const scale = canvas.width/740;
    ctx.save();
    ctx.scale(scale,scale);
    ctx.clearRect(0,0,740,560);
    scene.paint(ctx, elapsed, reveal);
    ctx.restore();
    play.setAttribute('aria-label', elapsed===end ? 'Replay' : frame ? 'Pause' : 'Play');
}

function tick(now) {
    render(elapsed+Math.min(100,now-last));
    last = now;
    if (elapsed < end) frame = requestAnimationFrame(tick);
    else stop();
}
function stop() {
    cancelAnimationFrame(frame);
    frame = null;
    play.setAttribute('aria-label', elapsed===end ? 'Replay' : 'Play');
}
function toggle() {
    if (frame) return stop();
    if (elapsed===end) render(0);
    last=performance.now();
    frame=requestAnimationFrame(tick);
    play.setAttribute('aria-label','Pause');
}
play.onclick = toggle;
// Drag the paper to rewind or advance. A tap toggles playback.
let drag;
canvas.onpointerdown = event => {
    if (!event.isPrimary || event.button!==0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = {x:event.clientX, time:elapsed, moved:false};
};
canvas.onpointermove = event => {
    if (!drag || !event.isPrimary) return;
    const delta = event.clientX-drag.x;
    if (!drag.moved && Math.abs(delta)<4) return;
    drag.moved = true;
    stop();
    render(drag.time+end*delta/canvas.clientWidth);
};
canvas.onpointerup = event => {
    if (!event.isPrimary || !drag) return;
    if (!drag.moved) toggle();
    drag = null;
};
canvas.onpointercancel = () => { drag = null; };
seek.oninput = () => { stop(); render(seek.valueAsNumber); };
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
reduced.onchange = () => { stop(); if (reduced.matches) render(end); };
new ResizeObserver(() => {
    canvas.width = Math.round(canvas.clientWidth*Math.min(devicePixelRatio,3));
    canvas.height = Math.round(canvas.width*560/740);
    render(elapsed);
}).observe(canvas);
function showQuestions() {
    stop();
    render(end);
}
window.addEventListener('hashchange', () => {
    if (location.hash === '#questions') showQuestions();
});
if (reduced.matches || location.hash === '#questions') showQuestions();
else toggle();

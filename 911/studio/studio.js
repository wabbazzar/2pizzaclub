import { questionsFor } from '../questions.js';
import { drawLine } from './line.js';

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
const points = drawLine();
const end = points.at(-1).time;
const privatePreview = location.hostname.endsWith('.ts.net') || ['localhost','127.0.0.1'].includes(location.hostname);
const beats = [
    [0, 'Skyline', story.textContent],
    [4000, 'Balcony', 'In March 2000, the artists removed a window pane and put a small wooden balcony outside the North Tower.'],
    [8000, 'Studio', 'Gelitin hid the work behind stacks of cardboard boxes. Visitors could easily take the boxes themselves for the artwork.'],
    [13000, 'The book', 'The group published photographs of the project in 2001 in a book called The B-Thing.']
];
let active = -1, elapsed = 0, last = 0, frame, photoReady = false;
// Keep playback usable while loading the shared event record.
fetch('../events.json?v=5').then(response => response.json()).then(events => {
    const studio = events.find(e => e.id === 'north-tower-studio');
    questions.append(questionsFor(studio, {includeLeads:true}));
    render(elapsed);
}).catch(() => {
    // The permanent record link remains available if the data request fails.
    console.warn('The studio questions could not load.');
});
const controls = beats.map(([,name], i) => {
    const b = document.createElement('button');
    const number = document.createElement('small');
    number.textContent = '0' + (i+1);
    b.append(number, name);
    b.onclick = () => {
        // A paused chapter selection shows its completed drawing.
        if (frame && i<3) render(beats[i][0]);
        else {
            stop();
            render([3700,7650,12700,end][i]);
        }
    };
    document.querySelector('#chapters').append(b);
    return b;
});
if (privatePreview) {
    const img = photo.querySelector('img');
    img.onload = () => {
        photoReady = true;
        beats[3][1] = 'Photograph';
        controls[3].lastChild.textContent = beats[3][1];
        render(elapsed);
    };
    img.src = document.querySelector('#frame').href = '../../storyboard/scene-02.png';
}
function ease(t, from, to) {
    const u = Math.max(0, Math.min(1, (t-from)/(to-from)));
    return u*u*(3-2*u);
}

function render(t) {
    elapsed = Math.min(end,Math.max(0,t));
    const i = beats.findLastIndex(([start]) => elapsed >= start);
    if (i !== active) {
        active = i;
        controls.forEach((b,n) => b.setAttribute('aria-current', n===active));
        story.textContent = beats[i][2];
    }
    const finished = elapsed === end && questions.childElementCount > 0;
    if (story.hidden !== finished) {
        story.hidden = finished;
        questions.hidden = !finished;
        if (!finished) questions.querySelectorAll('details').forEach(item => item.open = false);
    }
    mark.style.strokeDashoffset = 1 - ease(elapsed, 14500, 15750);
    const reveal = photoReady ? ease(elapsed,13000,14400) : 0;
    photo.hidden = reveal===0;
    if (reveal) {
        photo.style.opacity = reveal;
        photo.style.transform = 'rotate('+(8-10*reveal)+'deg) translateY('+(16*(1-reveal))+'%)';
    }
    seek.value = elapsed;
    seek.style.setProperty('--fill', (elapsed/end*100)+'%');
    const text = '0:'+String(Math.floor(elapsed/1000)).padStart(2,'0');
    if (clock.textContent !== text) clock.textContent = text;
    seek.setAttribute('aria-valuetext', beats[i][1]+' at '+text);
    const offset = 840 * (ease(elapsed,3980,4820)+ease(elapsed,7980,8820));
    const scale = canvas.width/740;
    ctx.setTransform(scale,0,0,scale,0,0);
    ctx.clearRect(0,0,740,560);
    ctx.save();
    ctx.translate(-offset,0);
    ctx.strokeStyle = '#101e40';
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.lineWidth = 1.75;
    ctx.globalAlpha = 1-.84*reveal;
    ctx.beginPath();
    let x = points[0].x, y = points[0].y;
    ctx.moveTo(x,y);
    for (let j=1; j<points.length; j++) {
        const p = points[j], prev = points[j-1];
        const u = elapsed >= p.time ? 1 : (elapsed-prev.time)/(p.time-prev.time);
        x = prev.x+u*(p.x-prev.x);
        y = prev.y+u*(p.y-prev.y);
        ctx.lineTo(x,y);
        if (u<1) break;
    }
    ctx.stroke();
    if (elapsed<13000) {
        ctx.beginPath();
        ctx.arc(x,y,6,0,Math.PI*2);
        ctx.fillStyle = '#bb381c';
        ctx.fill();
    }
    ctx.restore();
    // Red pencil circle picks out the high window before we move inside.
    const ring = ease(elapsed,2720,3460);
    if (ring>0 && offset<400) {
        ctx.beginPath();
        ctx.ellipse(334-offset,153,27,23,-.18,-.5,ring*6.7-.5);
        ctx.lineWidth=3;
        ctx.strokeStyle='#b44123';
        ctx.stroke();
        ctx.globalAlpha=ring;
        ctx.font='italic 24px Georgia,serif';
        ctx.fillStyle='#b44123';
        ctx.fillText('91st floor',151-offset,142);
        ctx.beginPath();
        ctx.moveTo(249-offset,139);
        ctx.lineTo(302-offset,150);
        ctx.stroke();
        ctx.globalAlpha=1;
    }
    if (elapsed>5700 && elapsed<8800) {
        const t=ease(elapsed,5700,6500);
        ctx.save();
        ctx.translate(840-offset,0);
        ctx.fillStyle='#b44123';
        ctx.strokeStyle='#b44123';
        ctx.lineWidth=2.2;
        ctx.globalAlpha=t;
        ctx.font='italic 26px Georgia,serif';
        ctx.fillText('The B-Thing',89,203);
        ctx.beginPath();
        ctx.moveTo(231,200);
        ctx.quadraticCurveTo(260,202,270,211+t*88);
        ctx.lineTo(263,211+t*81);
        ctx.moveTo(270,211+t*88);
        ctx.lineTo(274,211+t*78);
        ctx.stroke();
        ctx.restore();
    }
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

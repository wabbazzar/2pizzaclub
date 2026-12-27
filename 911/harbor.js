// The artwork is optional. The date controls work even if it fails to load.
const get = id => document.getElementById(id);
const position = get('position');
const scene = get('scene');
const motion = get('motion');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
let events = [], sourceOrder, displayDate;

function pan(progress) {
    if (!scene.classList.contains('moving')) return;
    scene.style.setProperty('--travel', progress);
    scene.style.setProperty('--lift', Math.sin(progress * Math.PI));
}

function show(index) {
    const event = events[index];
    if (!event) return;
    get('prev').disabled = index === 0;
    get('next').disabled = index === events.length - 1;
    position.value = index + 1;
    const progress = index / Math.max(1, events.length - 1);
    position.style.setProperty('--progress', progress * 100 + '%');
    pan(progress);
    const date = sourceOrder ? 'Source · ' + displayDate(event.published) : displayDate(event.date, event.before);
    const label = (index + 1) + ' / ' + events.length + ' · ' + date;
    position.setAttribute('aria-valuetext', label + ' · ' + event.title);
    get('when').textContent = label;
    get('current').textContent = event.title;
    get('jump').href = '#' + event.id;
}

export function selectEvent(id) {
    show(events.findIndex(event => event.id === id));
}

export function browse(items, order, format) {
    events = items;
    sourceOrder = order === 'source';
    displayDate = format;
    get('explore').hidden = !events.length;
    position.max = Math.max(1, events.length);
    position.disabled = events.length <= 1;
    show(0);
}

position.oninput = () => show(position.valueAsNumber - 1);
position.onkeydown = event => {
    if (event.key === 'Enter') get('jump').click();
};
get('prev').onclick = () => show(position.valueAsNumber - 2);
get('next').onclick = () => show(position.valueAsNumber);

async function animate() {
    const response = await fetch('harbor.svg');
    if (!response.ok) return;
    const doc = new DOMParser().parseFromString(await response.text(), 'image/svg+xml');
    const svg = document.importNode(doc.documentElement, true);
    if (svg.localName !== 'svg') return;
    // Pan the sun independently of its keyed Rive movement.
    const sun = svg.querySelector('#Dawn');
    const orbit = document.createElementNS(svg.namespaceURI, 'g');
    orbit.id = 'orbit';
    sun.replaceWith(orbit);
    orbit.append(sun);
    get('harbor').append(svg);
    svg.setCurrentTime(19);
    let paused = reduced.matches, visible = true;
    function update() {
        scene.classList.toggle('moving', !paused);
        pan((position.valueAsNumber - 1) / Math.max(1, events.length - 1));
        motion.textContent = paused ? 'Play' : 'Pause';
        motion.setAttribute('aria-label', motion.textContent + ' harbor animation');
        if (paused || !visible || document.hidden) svg.pauseAnimations();
        else svg.unpauseAnimations();
    }
    motion.hidden = false;
    motion.onclick = () => { paused = !paused; update(); };
    reduced.onchange = () => { paused = reduced.matches; update(); };
    document.addEventListener('visibilitychange', update);
    new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        update();
    }).observe(scene);
    scene.onpointermove = event => {
        if (paused || event.pointerType !== 'mouse') return;
        scene.style.setProperty('--look', event.clientX / innerWidth - .5);
    };
    scene.onpointerleave = () => {
        if (!paused) scene.style.removeProperty('--look');
    };
    update();
}
animate().catch(() => { motion.hidden = true; });

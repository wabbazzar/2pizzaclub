// Marks shared by the scene drawings. A scene is one path. Each point carries
// the time the pen reaches it, so scrubbing either way revisits the same ink.
export function pen() {
    const points = [];
    let offset = 0, start = 0, time = 0, length = 0, part, size = 1;
    return {
        line(...xy) {
            for (let i = 0; i < xy.length; i += 2) {
                const x = xy[i] + offset, y = xy[i+1];
                const last = points.at(-1);
                if (last) length += Math.hypot(x-last.x, y-last.y);
                points.push({x, y, length, part, size});
            }
        },
        // Spread everything drawn since the last beat evenly up to this time.
        beat(end) {
            const base = points[start].length;
            for (let i = start; i < points.length; i++)
                points[i].time = time + (end-time) * (points[i].length-base) / (length-base);
            start = points.length-1;
            time = end;
        },
        hold(end) {
            points.push({...points.at(-1), time:end});
            start++;
            time = end;
        },
        shift(x) { offset = x; },
        part(name) { part = name; },
        // Details meant for a close view get a proportionally finer hand.
        size(n) { size = n; },
        ink: () => roughen(points)
    };
}

// Subdivide long runs and add stable pencil drift. Scrubbing in either
// direction visits the same marks, down to the small irregularities.
function roughen(points) {
    const ink = [points[0]];
    for (let i=1; i<points.length; i++) {
        const a=points[i-1], b=points[i];
        const n=Math.ceil((b.length-a.length)/(9*b.size)), drift=.48*b.size;
        for (let j=1; j<n; j++) {
            const u=j/n;
            ink.push({
                time:a.time+(b.time-a.time)*u,
                x:a.x+(b.x-a.x)*u+drift*Math.sin(i*32+j*1.4),
                y:a.y+(b.y-a.y)*u+drift*Math.cos(i*11+j*1.2),
                part:b.part
            });
        }
        ink.push(b);
    }
    return ink;
}

export function ease(t, from, to) {
    const u = Math.max(0, Math.min(1, (t-from)/(to-from)));
    return u*u*(3-2*u);
}

// Stroke the path up to a moment and return the position of the tip.
export function trace(ctx, ink, t, place = p => p) {
    let last = place(ink[0]), tip = last;
    ctx.strokeStyle = '#101e40';
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    for (let j=1; j<ink.length; j++) {
        const p = ink[j], prev = ink[j-1];
        const u = t >= p.time ? 1 : (t-prev.time)/(p.time-prev.time);
        if (u<0) break;
        const next = place(p);
        tip = {x:last.x+u*(next.x-last.x), y:last.y+u*(next.y-last.y)};
        ctx.lineTo(tip.x, tip.y);
        if (u<1) break;
        last = next;
    }
    ctx.stroke();
    return tip;
}

export function dot(ctx, tip, r = 6) {
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, r, 0, Math.PI*2);
    ctx.fillStyle = '#bb381c';
    ctx.fill();
}

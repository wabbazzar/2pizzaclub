import { pen, trace, dot, ease } from '../pen.js?v=3';

// The spread is three letter-shaped leaves, 230 by 297. The first crease is
// at x=0 and the second at x=230. The map covers the two leaves on the right.
// Its borders are plotted by hand from approximate coordinates.
const W = 230, H = 297;
const geo = (lon, lat) => [(lon-26.9)*20.18, (39.3-lat)*24];

function drawNib() {
    const {line, beat, hold, ink} = pen();
    // Drawn at rest, u along the pen from its tip and v across it.
    const c = Math.cos(.905), s = Math.sin(.905);
    const at = (...uv) => {
        for (let i=0; i<uv.length; i+=2) {
            const u=uv[i], v=uv[i+1];
            line(u*c+v*s, v*c-u*s);
        }
    };
    const curve = (x0,y0, x1,y1, x2,y2, x3,y3, n=14) => {
        for (let i=1; i<=n; i++) {
            const t=i/n, r=1-t;
            at(r*r*r*x0+3*r*r*t*x1+3*r*t*t*x2+t*t*t*x3, r*r*r*y0+3*r*r*t*y1+3*r*t*t*y2+t*t*t*y3);
        }
    };
    // Barrel, with a highlight along one side, then the cap end and back.
    at(652,-20, 640,-52, 402,-58, 402,58, 640,52, 652,20, 652,-20, 640,-52, 640,52);
    at(640,36, 402,41, 402,29, 634,25, 634,15, 402,18);
    // Rings where the barrel meets the grip.
    at(402,-58, 392,-58, 392,58, 384,53, 384,-53, 392,-58);
    beat(950);
    at(384,-53);
    curve(384,-53, 340,-42, 290,-40, 246,-43);
    at(246,43);
    curve(246,43, 290,40, 340,42, 384,53);
    at(384,34);
    curve(384,34, 340,27, 290,25, 246,27);
    at(246,16);
    curve(246,16, 290,15, 340,16, 384,20);
    at(384,-53);
    curve(384,-53, 340,-42, 290,-40, 246,-43);
    at(236,-40, 236,40, 246,43, 246,-43, 236,-40);
    beat(1700);
    // Shoulders and tines.
    at(214,-37);
    curve(214,-37, 190,-40, 172,-52, 146,-49);
    curve(146,-49, 104,-43, 58,-15, 0,0, 20);
    curve(0,0, 58,15, 104,43, 146,49, 20);
    curve(146,49, 172,52, 190,40, 214,37);
    at(236,40);
    beat(2400);
    // Engraved lines meet on the slit. Circle the breather hole on the way.
    at(212,25);
    curve(212,25, 186,29, 170,38, 146,35);
    curve(146,35, 116,29, 84,12, 58,0);
    at(99,0);
    for (let i=1; i<=16; i++) at(110-11*Math.cos(i*Math.PI/8), 11*Math.sin(i*Math.PI/8));
    at(58,0);
    curve(58,0, 84,-12, 116,-29, 146,-35);
    curve(146,-35, 170,-38, 186,-29, 212,-25);
    at(212,-13);
    curve(212,-13, 180,-19, 152,-16, 136,0);
    curve(136,0, 152,16, 180,19, 212,13);
    at(212,0, 121,0);
    for (let i=1; i<=8; i++) at(110+11*Math.cos(i*Math.PI/8), 11*Math.sin(i*Math.PI/8));
    at(99,0, 0,0);
    beat(3100);
    hold(18000);
    return ink();
}

// Round off the corners between plotted points, keeping the two ends.
function soften(points) {
    for (let pass=0; pass<2; pass++) {
        const out = [points[0]];
        for (let i=1; i<points.length; i++) {
            const [a,b]=points[i-1], [c,d]=points[i];
            out.push([a*.75+c*.25, b*.75+d*.25], [a*.25+c*.75, b*.25+d*.75]);
        }
        out.push(points.at(-1));
        points = out;
    }
    return points;
}

const margin = {top:46, step:33, rows:7};

function drawSpread() {
    const {line, beat, hold, part, ink} = pen();
    line(0,0, 0,.1);
    beat(1);
    hold(3500);
    line(0,H);
    beat(4100);
    line(-W,H, -W,0, 0,0);
    beat(4800);
    // Illegible longhand. Loops make words, and the line turns at each margin.
    part('writing');
    line(-34,0, -34,margin.top);
    for (let row=0; row<margin.rows; row++) {
        const y=margin.top+row*margin.step, left=row%2===0;
        const near=-34, far=row===margin.rows-1 ? -120 : -196;
        const from=left ? near : far, way=left ? -1 : 1, length=near-far;
        const r=row ? 3.3 : 5;
        line(from,y);
        let x=0;
        for (let word=0; x<length-22; word++) {
            const loops=2+(word*5+row*3)%4;
            for (let k=0; k<loops && x<length-9; k++) {
                const tall=(word+k*3+row)%5===0 ? 1.9 : 1;
                for (let i=1; i<=8; i++) {
                    const q=i*Math.PI/4;
                    line(from+way*(x+r*2.1*i/8+r*.75*Math.sin(q)), y-r*tall*(1-Math.cos(q)));
                }
                x+=r*2.1;
            }
            x+=5+(word*3+row)%4;
            line(from+way*Math.min(x,length),y);
        }
        line(from+way*length,y);
    }
    line(-120,H-26, 0,H-26);
    beat(6750);
    // Draw the next leaf almost edge on. Then the pen takes its corner and
    // swings it open. The second leaf follows from the new edge.
    part();
    line(0,H, W,H, W,0, 0,0, W,0);
    beat(7400);
    hold(8250);
    line(2*W,0, 2*W,H, W,H, 2*W,H);
    beat(8800);
    hold(9450);

    // A neat line with ticks around the map.
    const [l,r,t,b] = [8, 2*W-8, 8, H-8];
    line(r,b);
    for (let y=b-47; y>t; y-=47) line(r,y, r-4,y, r,y);
    line(r,t);
    for (let x=r-37; x>l; x-=37) line(x,t, x,t+4, x,t);
    line(l,t);
    for (let y=t+47; y<b; y+=47) line(l,y, l+4,y, l,y);
    line(l,b);
    const foot = lon => geo(lon,0)[0];
    const trail = (...at) => {
        const points=[];
        for (let i=0; i<at.length; i+=2) points.push(geo(at[i],at[i+1]));
        line(...soften(points).flat());
    };
    for (let x=l+37; x<foot(33.5); x+=37) line(x,b, x,b-4, x,b);
    line(foot(33.5),b);
    beat(10150);
    // The Red Sea around Sinai, then the coast from the Nile to Turkey.
    trail(33.4,27.6, 32.9,28.6, 32.6,29.2, 32.35,29.65, 32.55,29.97, 32.72,29.5, 33.15,28.95, 33.6,28.35, 34.2,27.78, 34.42,28.3, 34.62,29.0, 34.92,29.5);
    trail(34.92,29.5, 34.22,31.32);
    trail(34.22,31.32, 33.77,31.1, 33.1,31.1, 32.55,31.08, 32.2,31.28, 31.9,31.52, 31.2,31.58, 30.9,31.44, 30.35,31.48, 30.05,31.3, 29.6,31.0,
        28.9,30.85, 28.2,31.06, 27.3,31.2);
    line(l, geo(0,31.2)[1], l, geo(0,36.75)[1]);
    trail(27.4,36.75, 28.2,36.7, 28.73,36.68, 29.2,36.3, 29.7,36.14, 30.39,36.26, 30.62,36.85, 31.1,36.82, 31.7,36.64, 32.1,36.15, 32.51,36.08,
        33.1,36.1, 33.7,36.18, 34.03,36.3, 34.6,36.78, 35.3,36.6, 35.65,36.6, 36.0,36.9, 36.18,36.62, 35.82,36.28, 35.95,35.95);
    trail(35.95,35.95, 35.75,35.6, 35.93,35.2, 35.88,34.9, 35.98,34.63);
    trail(35.98,34.63, 35.7,34.3, 35.48,33.9, 35.25,33.45, 35.1,33.09);
    trail(35.1,33.09, 35.05,32.83, 34.93,32.8, 34.75,32.05, 34.5,31.62, 34.22,31.32);
    trail(34.22,31.32, 34.92,29.5);
    trail(34.92,29.5, 34.75,28.8, 34.6,28.06, 35.1,28.05, 35.5,27.4);
    line(foot(35.62),b, foot(49),b);
    // Up the Gulf coast, around Kuwait and west along the desert.
    trail(48.85,27.65, 48.6,28.1, 48.4,28.55);
    trail(48.4,28.55, 47.7,28.53, 47.46,29.0, 46.57,29.1);
    trail(46.57,29.1, 47.1,29.95, 47.7,30.1, 47.97,29.98);
    trail(47.97,29.98, 48.15,29.6, 47.75,29.38, 48.08,29.3, 48.4,28.55);
    trail(48.4,28.55, 47.7,28.53, 47.46,29.0, 46.57,29.1);
    trail(46.57,29.1, 44.72,29.2, 42.08,31.11, 40.42,31.95, 39.2,32.16);
    trail(39.2,32.16, 38.98,32.0, 37.0,31.5, 38.0,30.5, 37.67,30.33, 37.5,30.0, 36.75,29.86, 36.5,29.5, 36.07,29.18, 34.95,29.36, 34.92,29.5);
    trail(34.92,29.5, 35.15,30.1, 35.15,30.5, 35.42,31.1, 35.5,31.5, 35.56,31.8, 35.55,32.4, 35.75,32.74);
    trail(35.75,32.74, 36.82,32.31, 38.79,33.37);
    trail(38.79,33.37, 36.82,32.31, 35.75,32.74);
    trail(35.75,32.74, 35.65,33.25, 35.45,33.09, 35.1,33.09);
    trail(35.1,33.09, 35.45,33.09, 35.65,33.25, 36.05,33.6, 36.35,33.85, 36.6,34.2, 36.42,34.5, 35.98,34.63);
    trail(35.98,34.63, 35.88,34.9, 35.93,35.2, 35.75,35.6, 35.95,35.95);
    trail(35.95,35.95, 36.2,35.95, 36.4,36.2, 36.68,36.24, 36.6,36.8, 37.07,36.65, 38.0,36.83, 38.7,36.7, 39.5,36.7, 40.67,37.1, 41.2,37.07, 42.36,37.11);
    beat(11700);
    part('iraq');
    trail(42.36,37.11, 42.64,37.25, 42.78,37.38, 43.26,37.3, 43.52,37.23, 43.92,37.23, 44.12,37.32, 44.28,37.24, 44.2,37.08, 44.35,37.03, 44.6,37.17, 44.77,37.15,
        44.9,36.98, 45.05,36.74, 45.05,36.5, 45.28,36.4, 45.4,36.0, 45.75,35.8, 46.15,35.8, 46.34,35.82, 46.0,35.6, 45.95,35.3, 46.17,35.1, 45.75,34.95, 45.65,34.6,
        45.42,34.45, 45.55,34.15, 45.4,33.97, 45.87,33.62, 45.95,33.45, 46.15,33.1, 46.1,32.96, 46.4,32.95, 47.15,32.45, 47.4,32.45, 47.52,32.12,
        47.86,31.78, 47.68,31.4, 47.68,31.0, 48.02,31.0, 48.03,30.47, 48.25,30.32, 48.56,29.95);
    trail(48.56,29.95, 47.97,29.98, 47.7,30.1, 47.1,29.95, 46.57,29.1);
    trail(46.57,29.1, 44.72,29.2, 42.08,31.11, 40.42,31.95, 39.2,32.16);
    trail(39.2,32.16, 38.98,32.5, 38.79,33.37);
    trail(38.79,33.37, 41.0,34.42);
    trail(41.0,34.42, 41.2,34.78, 41.38,35.63, 41.27,36.05, 41.3,36.35, 41.8,36.6, 42.36,37.11);
    beat(12600);
    // Down the Tigris, up the Euphrates and back, and out through the Gulf.
    part();
    const euphrates = soften([[47.43,31.0],[46.9,30.95],[46.25,31.04],[45.7,31.2],[45.28,31.32],[44.9,31.7],[44.5,32.1],[44.27,32.7],[44.15,33.05],
        [43.78,33.32],[43.3,33.43],[42.82,33.64],[42.6,33.95],[42.35,34.13],[41.95,34.35],[41.5,34.45],[41.1,34.42]].map(p => geo(...p)));
    trail(42.36,37.11, 42.75,36.75, 43.13,36.34, 43.3,35.9, 43.25,35.45, 43.5,35.0, 43.68,34.61, 43.87,34.2, 44.3,33.85, 44.36,33.45, 44.48,33.2, 44.75,33.0,
        45.0,32.75, 45.82,32.5, 46.3,32.55, 46.75,32.2, 47.15,31.84, 47.25,31.4, 47.43,31.0);
    line(...euphrates.flat(), ...euphrates.toReversed().flatMap(([x,y]) => [x+1.4,y+1.6]));
    trail(47.5,30.92, 47.8,30.55, 48.1,30.3, 48.56,29.95, 48.7,29.3, 48.95,28.6, 48.9,27.6);
    beat(13250);
    // The water runs off the sheet and out of frame, towards New York harbor.
    line(442,305, 120,308, 268,313, -150,317, 40,322, -60,326, 330,329, 214,334, 452,331, 400,324, 640,310);
    beat(14600);
    hold(18000);
    return ink();
}

const nib = drawNib();
const spread = drawSpread();
const country = spread.filter(p => p.part==='iraq');
const camera = [
    // Time to leave and arrive, zoom and the point to center.
    [0, 0, 3.2, 56, -55],
    [3150, 4100, 1.42, -8, 146],
    [8250, 9450, 1.45, 232, 146],
    [13350, 14700, 1.05, 89, 160]
];

export default {
    title:'A <em>Clean</em> Break',
    date:'July 1996',
    place:'A policy paper &nbsp; / &nbsp; Jerusalem',
    alt:'A single line draws a pen nib. The nib traces a page, opens its fold into a map of the Middle East and finishes on the outline of Iraq.',
    end:18000,
    beats:[
        [0, 'The pen', 'Richard Perle led a study group at the Institute for Advanced Strategic and Political Studies, a think tank in Jerusalem.', 3100],
        [3500, 'The paper', 'The group wrote A Clean Break: A New Strategy for Securing the Realm for Israel’s incoming prime minister, Benjamin Netanyahu.', 8200],
        [8250, 'The map', 'The authors described removing Saddam Hussein from power in Iraq as “an important Israeli strategic objective in its own right.”', 13250],
        [13350, 'Afterward', 'Perle later chaired the Defense Policy Board under George W. Bush. Co-author Douglas Feith became Under Secretary of Defense for Policy.', 18000]
    ],
    paint(ctx, t, reveal) {
        let [,, z, cx, cy] = camera[0];
        for (const [from, to, zoom, x, y] of camera.slice(1)) {
            const u = ease(t, from, to);
            z += (zoom-z)*u;
            cx += (x-cx)*u;
            cy += (y-cy)*u;
        }
        const screen = (x,y) => ({x:370+(x-cx)*z, y:280+(y-cy)*z});
        // Fold the sheet at both creases. Each angle lifts a leaf towards us,
        // and the finished map settles into a loose accordion.
        const rest = .36*ease(t,13350,14700);
        const first = 1.36*(1-ease(t,7450,8250))+rest;
        const second = 1.36*(1-ease(t,8700,9450))-rest;
        const place = ({x,y}) => {
            const a = Math.max(0,Math.min(W,x)), b = Math.max(0,Math.min(W,x-W)), c = Math.min(0,x);
            const lift = a*Math.sin(first)+b*Math.sin(second)-c*Math.sin(rest);
            const flat = c*Math.cos(rest)+a*Math.cos(first)+b*Math.cos(second)+Math.max(0,x-2*W);
            // Water under the sheet lies on the table.
            if (y>H+1) return screen(x,y+14*ease(t,13350,14700));
            const near = 760/(760-lift);
            return screen(108+(flat-108)*near, 148+(y-148)*near);
        };
        ctx.save();
        ctx.lineWidth = 1.75;
        ctx.globalAlpha = 1-.84*reveal;
        // Until the pen is drawn, the sheet only marks where its tip will rest.
        if (t<3150) ctx.globalAlpha = 0;
        const tip = trace(ctx, spread, t, place);
        ctx.globalAlpha = 1-.84*reveal;
        if (t>11700) {
            // Go over the country's outline once more as it is drawn.
            ctx.lineWidth = 3;
            trace(ctx, country, t, place);
        }

        // Once drawn, the pen lifts off and becomes the thing doing the drawing.
        const size = (z/3.2)*(1-.28*ease(t,3150,4100));
        const lean = .1*Math.sin((tip.x-190)/150)*ease(t,3200,4100);
        const c = Math.cos(lean)*size, s = Math.sin(lean)*size;
        // The hand rides the baseline while the ink loops around it.
        const rows = Math.round(((tip.y-280)/z+cy-margin.top)/margin.step);
        const lift = t>5000 && t<6600 ? screen(0, margin.top+rows*margin.step).y : tip.y;
        const hand = p => ({x:tip.x+p.x*c-p.y*s, y:lift+p.x*s+p.y*c});
        if (t>3150 && tip.x<760) {
            const a = Math.cos(.905), b = Math.sin(.905);
            ctx.save();
            ctx.globalCompositeOperation = 'destination-out';
            ctx.globalAlpha = 1;
            ctx.beginPath();
            for (const [u,v] of [[0,0],[60,15],[104,38],[146,49],[214,37],[246,43],[384,53],[402,58],[640,52],[652,20],
                [652,-20],[640,-52],[402,-58],[384,-53],[246,-43],[214,-37],[146,-49],[104,-38],[60,-15]]) {
                const p = hand({x:u*a+v*b, y:v*a-u*b});
                ctx.lineTo(p.x, p.y);
            }
            ctx.fill();
            ctx.restore();
        }
        ctx.lineWidth = 1.75-.5*ease(t,3150,4100);
        const drawing = trace(ctx, nib, t, hand);
        if (t<14600) dot(ctx, t<3150 ? drawing : {x:tip.x, y:lift}, t<3150 ? 6 : 4);

        ctx.fillStyle = ctx.strokeStyle = '#b44123';
        const arrow = (from, bend, to, u) => {
            ctx.globalAlpha = u*(1-.84*reveal);
            ctx.lineWidth = 2.2;
            ctx.beginPath();
            ctx.moveTo(from.x, from.y);
            ctx.quadraticCurveTo(bend.x, bend.y, to.x, to.y);
            const angle = Math.atan2(to.y-bend.y, to.x-bend.x);
            for (const side of [-.5,.5]) {
                ctx.moveTo(to.x, to.y);
                ctx.lineTo(to.x-9*Math.cos(angle+side), to.y-9*Math.sin(angle+side));
            }
            ctx.stroke();
        };
        const title = ease(t,5300,5900)*(1-ease(t,8250,8700));
        if (title) {
            ctx.font = 'italic 27px Georgia,serif';
            const p = screen(-223,-13);
            const x = p.x+ctx.measureText('A Clean Break').width+9;
            arrow({x, y:p.y-9}, {x:x+34, y:p.y-4}, {x:x+31, y:p.y+54}, title);
            ctx.fillText('A Clean Break', p.x, p.y);
        }
        const label = ease(t,12500,13150);
        if (label) {
            const p = place({x:262,y:271});
            ctx.font = 'italic '+(23*z)+'px Georgia,serif';
            const x = p.x+ctx.measureText('Iraq').width+7;
            arrow({x, y:p.y-6*z}, {x:x+22*z, y:p.y-9*z}, {x:x+23*z, y:p.y-39*z}, label);
            ctx.fillText('Iraq', p.x, p.y);
        }
        ctx.restore();
    }
};

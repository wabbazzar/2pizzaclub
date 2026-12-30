import { pen, trace, dot, ease } from '../pen.js?v=4';

// The skyline uses the positions in a slide taken that day, on a frame 740
// wide, so the finished drawing lies exactly under the photograph.
const roof = {x:335.5, y:173.5};
const story = 17, feet = story/12.75;
const corner = h => [roof.x+.066*story*h, roof.y+story*h];
const ledge = x => 206+1.075*(x-143);

// NIST fitted this curve to the roofline in a video of the collapse (NCSTAR
// 1A, figure 3-15). It gives the drop in feet, so the building falls here at
// the speed the agency measured.
const start = 4300, seconds = t => Math.max(0, (t-start)/1000);
const drop = s => 379.62*(1-Math.exp(-((.18562*s)**3.5126)))*feet;
const freefall = [1.75, 4];
const gone = 4870;

// Column positions from the framing plan in NCSTAR 1-9, figure 2-3. North is
// up. Outer columns run counterclockwise from the northeast corner.
const between = (a, b, n) => Array.from({length:n}, (_,i) =>
    [a[0]+(b[0]-a[0])*(i+1)/(n+1), a[1]+(b[1]-a[1])*(i+1)/(n+1)]);
const [ne, nw, sw, se] = [[1221,1101], [205,1101], [360,1542], [1131,1541]];
const outer = [
    ne, ...[1138,1063,990,919,860,802,746,687,631,574,518,461,402,329,269].map(x => [x,1099]),
    nw, ...between(nw, sw, 14),
    sw, ...[415,459,518,574,631,687,746,803,860,936,997,1057].map(x => [x,1545]),
    se, ...between(se, ne, 13)
];
// Core columns 58 to 81, west to east, each group running north to south.
const core = [
    [388,1267],[388,1348],[388,1415], [461,1267],[461,1361],[461,1428],
    [524,1267],[524,1364],[524,1428], [615,1267],[615,1364],[615,1428],
    [705,1267],[705,1364],[705,1428], [796,1267],[796,1364],[796,1428],
    [884,1267],[884,1355],[884,1428], [1022,1238],[999,1343],[981,1428]
];
const plans = [{x:112, y:762}, {x:112, y:1028}];
const onPlan = ({x,y}, [a,b]) => [x+(a-193)*.46, y+(b-1090)*.46];

function drawLine() {
    const {line, beat, hold, part, size, ink} = pen();
    const box = (l,t,r,b) => line(l,t, r,t, r,b, l,b, l,t);
    const arc = (x,y, rx,ry, from,to, n=16) => {
        for (let i=0; i<=n; i++) {
            const a=(from+(to-from)*i/n)*Math.PI/180;
            line(x+rx*Math.cos(a), y+ry*Math.sin(a));
        }
    };

    // Both visible walls of the building. North runs left from the corner.
    const north = (u,h) => { const [x,y]=corner(h); line(x-u, y+.197*u); };
    const west = (w,h) => { const [x,y]=corner(h); line(x+w, y+1.31*w); };
    const reach = h => { const [x,y]=corner(h); return (ledge(x)-y)/1.272; };
    const parapet = out => out ? line(147,210.4, 300,180.5) : line(300,180.5, 147,210.4);
    const penthouse = () => line(143,205.5, 288,176, 300,180.5);
    const floors = () => {
        west(0,.9);
        for (let k=1; k<15; k++) {
            const t=k-.094, b=t+.47, far=Math.min(35-.3*k, (437-corner(t)[1])/1.31);
            // Narrow windows on the west wall, then wide ones on the north.
            west(2.5,t);
            for (let w=2.5; w<far-2; w+=5) { west(w,b); west(w+2.4,b); west(w+2.4,t); west(w+5,t); }
            west(2.5,t);
            if (k<14) {
                const u=Math.min(16, reach(b));
                if (u>8) { north(5.5,t); north(u,t); north(u,b); north(5.5,b); north(5.5,t); }
                const wide = k===1 ? 112.5 : reach(t);
                const low = k===1 ? b+1 : b;
                if (k!==2 && wide>26) {
                    north(22.5,t); north(wide,t); north(k===1 ? wide : reach(b),low);
                    for (let w=wide-(k===1 ? 9 : 14); w>26; w-=10.4) { north(w,low); north(w,t); north(w,low); }
                    north(22.5,low); north(22.5,t);
                }
                if (k===1) {
                    // Louvers on the mechanical floors run off behind the roof.
                    north(112.5,t);
                    for (let w=112.5; w<160; w+=4.6) {
                        const foot=Math.min(low, t+Math.max(0,(reach(t)-w)*.075));
                        north(w,t); north(w,foot); north(w+2.3,foot); north(w+2.3,t);
                    }
                    north(22.5,t);
                }
            }
            west(0,t); west(0,Math.min(k+.9,14.6));
        }
        line(...corner(0));
    };
    const dish = () => {
        line(300,180.5, 288,176, 265,180.8, 265,176, 258,170, 258,182, 251,183.6, 251,168, 258,170, 251,176, 258,182, 251,183.6, 247,184.4, 247,171, 251,168, 247,171, 244.5,172, 244.5,185, 247,171, 251,183.6, 258,175, 265,176, 262,172.5);
        arc(266.5,172, 4.4,4.4, 180,560, 16);
    };

    // A classroom building in the foreground, with two rows of windows.
    const pane = (l,r,y,slope,tall) => {
        const at=(x,d) => line(x, y+slope*(x-33)+d*tall);
        at(l,1); at(l,0);
        for (let i=1; i<=4; i++) { const x=l+(r-l)*i/4; at(x,0); at(x,1); if (i<4) at(x,0); }
        at(l,1); at(r,1);
    };
    line(-14,281.5, -14,296);
    for (const [l,r] of [[-14,16],[33,83],[93,137],[145,181],[190,222],[228,254]]) pane(l,r,318,.78,15);
    line(263,512, 366,520, 366,512, 352,497);
    for (const [r,l] of [[353,345],[342,320],[313,291],[286,259],[254,224],[217,186],[178,140],[133,88],[80,33],[16,-14]])
        pane(r,l,204,.913,14.5);
    line(-14,ledge(-14));
    beat(720);
    line(364,440.8, 383,439);
    part('tower');
    line(383,438.5, 379,350, 374,262, 371,220.5, ...corner(0));
    parapet(false);
    part('house');
    penthouse();
    part('tower');
    line(300,180.5, ...corner(0), 352.4,431);
    part();
    beat(1350);

    // The building beside it, then the top of the Verizon Building.
    line(352.4,ledge(352.4), 364,440.8, 403,437.2, 401.5,416.5, 458,411.5);
    for (let i=1; i<8; i++) {
        const y=411.5+i*10.7, left=i<3 ? 402+i*.6 : Math.min(396, 143+(y+7-206)/1.075), r=[458+i*.4,y], l=[left, y+(458-left)*.088];
        line(...(i%2 ? [...r,...l] : [...l,...r]));
    }
    line(461,497);
    for (const x of [449,437,425.5,414]) line(x+2.5,497, x,411.5+(458-x)*.088, x+2.5,497);
    line(461,497, 458,411.5, 480,433, 518,474, 536,497, 518,474, 501,455, 501,441, 503,412);
    line(503,395, 506,362, 507,357, 513,356, 515,350, 512,327, 517,324, 529,322.5, 529,318.5, 539,318, 539.5,323, 552,318.5, 551.5,299, 585,293.5, 587,311, 553,316.5, 587,311, 596,309, 608,311, 610,306, 625,307, 643,303.5, 646,310, 660,313, 661,321, 670,326, 671,346, 673,351, 680,355, 685,380, 689,383, 690,408, 701,409, 705,425, 706,497, 705,425, 690,408);
    for (const [x,y] of [[672,398],[650,392],[627,386],[590,361],[563,365],[535,370]]) {
        line(x+13,410, x+6,409, x+6,y+7);
        arc(x,y+7, 6,7, 0,-180, 8);
        line(x-6,409);
    }
    line(515,411, 503,412, 506,362, 515,350, 512,327, 529,322.5, 552,318.5, 551.5,299);
    beat(2050);

    // Smoke, drawn as a run of puffs from right to left.
    const edge = [545,285, 547,262, 540,243, 522,233, 515,219, 500,214, 488,203, 491,190, 478,178, 471,164, 455,153, 446,142, 428,137, 412,133, 392,134, 374,139, 360,146, 347,136, 327,141, 313,138, 310,125, 302,112, 298,99, 284,93, 270,92, 258,100, 240,98, 222,99, 209,91, 195,97, 183,92, 170,98, 157,90, 143,97, 133,107, 124,119, 112,130, 97,130, 83,139];
    line(edge[0], edge[1]);
    for (let i=2; i<edge.length; i+=2) {
        const [a,b,c,d]=edge.slice(i-2,i+2), bow=.24+.1*Math.sin(i*2.3);
        for (let j=1; j<=6; j++) {
            const u=j/6, swell=4*u*(1-u)*bow;
            line(a+(c-a)*u-(b-d)*-swell, b+(d-b)*u+(c-a)*swell);
        }
    }
    line(83,ledge(83), 143,ledge(143));
    beat(2650);
    part('tower');
    parapet(true);
    line(...corner(0));
    floors();
    line(300,180.5);
    part('house');
    dish();
    line(288,176, 300,180.5);
    part('tower');
    line(300,180.5, ...corner(0));
    beat(3900);
    hold(start);

    // The pen stays on the corner of the roof and rides it down.
    part();
    line(...corner(0));
    beat(start+1);
    for (let t=100; t<=gone; t+=100) {
        const d=drop(t/1000);
        line(roof.x+.066*d, roof.y+d);
        beat(start+t);
    }
    line(352.4,ledge(352.4), 364,440.8);
    beat(start+gone);
    hold(9850);

    // Down past the street to the same floor plan, drawn once for each study.
    line(415,ledge(415), 470,556, 545,628, 612,690, 640,745, 640,767);
    beat(10350);
    for (const [i,plan] of plans.entries()) {
        const at = p => onPlan(plan,p);
        const column = (p,r) => {
            const [x,y]=at(p);
            line(x+r,y);
            box(x-r,y-r,x+r,y+r);
            line(x-r,y);
        };
        const along = (list,r) => list.forEach(p => column(p,r));
        const row = n => core.filter((_,j) => j%3===n);
        size(.5);
        line(640,plan.y+5);
        along(outer,2.4);
        // Back along the wall to column 44, then in along the girder to 79.
        line(...at(ne), ...at(outer[1]), ...at(outer[2]));
        along(row(0).toReversed(),3.1);
        line(...at(core[1]));
        along(row(1),3.1);
        along(row(2).toReversed(),3.1);
        // Out to the south wall and around to the corner.
        line(...at([415,1545]), ...at(se), ...at(ne), 640,plan.y+5);
        beat(i ? 11850 : 11150);
    }
    size(1);
    hold(14700);
    line(640,745, 612,690, 545,628, 470,556, 415,ledge(415), 364,440.8);
    beat(15050);

    // The building again, floor by floor, as it stood when the slide was taken.
    line(383,439, 379,350, 374,262, 371,220.5, ...corner(0));
    parapet(false);
    penthouse();
    line(...corner(0));
    beat(15450);
    floors();
    beat(16500);
    dish();
    beat(16800);
    hold(19000);
    return ink();
}

// Split the path wherever the pen moves on or off the falling building.
const runs = [];
for (const p of drawLine()) {
    if (!runs.length || runs.at(-1)[0].part !== p.part) runs.push([]);
    runs.at(-1).push(p);
}
const camera = [
    // Time to leave and arrive, zoom and the point to center. The last view
    // matches the size and place of the photograph.
    [0, 0, 1, 370, 262],
    [3300, 4300, 1.34, 330, 298],
    [9750, 10550, 1, 370, 992],
    [14700, 15400, 1.2, 338, 300],
    [16300, 17000, .804, 370, 310.8]
];
// The two models of the collapse, both drawn at .3 seconds to the second.
// Federal: column 79 fails, then 80 and 81, then the core from east to west
// between 4.8 and 7.4 seconds later (NCSTAR 1A, table 3-1). Alaska: every core
// column at once. Both end with the outer walls, 1.3 seconds after the core in
// the Alaska model.
const studies = 11900, walls = 7.6;
const modeled = s => studies+300*s;
const federal = i => i===21 ? 0 : i>21 ? .5 : 7.4-2.6*Math.floor(i/3)/6;

export default {
    title:'Building <em>7</em>',
    date:'September 11, 2001 · 5:20 p.m.',
    place:'7 World Trade Center &nbsp; / &nbsp; New York',
    alt:'A single line draws a 47-story building against smoke. The building drops out of the drawing at the speed measured from video, leaving a line that marks its fall. Two floor plans follow. On one, the columns fail one after another. On the other, they fail together. The building is then drawn again as it stands in a photograph from that day.',
    end:19000,
    beats:[
        [0, 'The building', 'Building 7 had 47 stories and stood a block north of the towers. No plane hit it. It burned for almost seven hours.', 3900],
        [4000, 'The fall', 'Federal investigators measured 2.25 seconds of free fall, a drop of about eight stories. This plays at that speed.', 9700],
        [9850, 'Two studies', 'Their 2008 report says fire buckled one column first. A 2020 University of Alaska study concluded fire wasn’t the cause.', 14650],
        [14700, 'That day', 'Its remains were disposed of before the federal investigation was funded. This slide was taken on the day it fell.', 19000]
    ],
    photo:{
        src:'building-7-loc-61.jpg',
        // Public domain, so it ships with the site.
        open:true,
        alt:'A dark office tower with a satellite dish on its roof, seen from the north on September 11, 2001. White smoke rises behind it. A brick building crosses the foreground and the top of the Verizon Building stands to the right.',
        caption:'September 11, 2001 · Library of Congress<br>The bracket marks the drop at free fall',
        // The drawing was traced from this picture and lies under it.
        traced:true,
        frame:{width:'84%', left:'8%', ratio:'4054/2777'},
        at:[17000,17800],
        mark:[17900,18700],
        // Drawn in the slide's own coordinates.
        ring:{left:'2.14%', top:0, marginTop:'2.14%', width:'95.72%', view:'0 0 740 507', weight:4.5, path:'M341 183L349 183.4L358 323.5L350 323'}
    },
    paint(ctx, t, reveal) {
        let [,, z, cx, cy] = camera[0];
        for (const [from, to, zoom, x, y] of camera.slice(1)) {
            const u = ease(t, from, to);
            z += (zoom-z)*u;
            cx += (x-cx)*u;
            cy += (y-cy)*u;
        }
        const place = ({x,y}) => ({x:370+(x-cx)*z, y:280+(y-cy)*z});
        const s = seconds(t), d = drop(s);
        // From this side the rooftop structures sank behind the parapet about
        // two seconds after the roofline first moved.
        const sink = 34*ease(s, .5, 2.4);
        const shape = points => {
            ctx.beginPath();
            for (const [x,y] of points) { const p=place({x,y}); ctx.lineTo(p.x, p.y); }
            ctx.clip();
        };
        ctx.save();
        // The photograph sits at a slight angle, so the drawing turns to match.
        const turn = ease(t, 16300, 17000)*-2*Math.PI/180;
        ctx.translate(432, 365);
        ctx.rotate(turn);
        ctx.translate(-432, -365);
        ctx.lineWidth = 1.75;
        ctx.globalAlpha = 1-reveal;
        let tip;
        for (const run of runs) {
            if (run[0].time > t) break;
            const falls = run[0].part;
            if (falls && s*1000>gone) continue;
            ctx.save();
            if (falls) {
                // Hidden below the rooflines in front of it.
                shape([[-300,ledge(-300)], [364,ledge(364)], [364,440.8], [403,437.2], [430,437], [430,-400], [-300,-400]]);
                if (falls==='house') shape([[-300,298+d], [300+.066*d,180.5+d], [420,160+d], [420,-400], [-300,-400]]);
            }
            const lower = falls==='house' ? d+sink : falls ? d : 0;
            tip = trace(ctx, run, t, ({x,y}) => place({x:x+.066*(falls ? d : 0), y:y+lower}));
            ctx.restore();
        }
        if (!reveal) dot(ctx, tip);

        ctx.fillStyle = ctx.strokeStyle = '#b44123';
        ctx.lineWidth = 2.6;
        const label = (text, x, y, u, size=26) => {
            const p = place({x,y});
            ctx.globalAlpha = u;
            ctx.font = 'italic '+size+'px Georgia,serif';
            ctx.fillText(text, p.x, p.y);
        };
        const line = (...xy) => {
            ctx.beginPath();
            for (let i=0; i<xy.length; i+=2) { const p=place({x:xy[i],y:xy[i+1]}); ctx.lineTo(p.x, p.y); }
            ctx.stroke();
        };
        // A mark every quarter second. The gaps widen as the roof speeds up.
        const fall = 1-ease(t,9750,10250);
        if (s && fall) {
            ctx.globalAlpha = fall;
            for (let q=0; q<=Math.min(s,gone/1000); q+=.25) {
                const y=drop(q), x=roof.x+.066*y;
                line(x-9,roof.y+y+1.8, x,roof.y+y);
            }
            const [from,to] = freefall, now = Math.min(s,to);
            if (now>from) {
                const a=drop(from), b=drop(now), x=roof.x+10;
                line(x-4+.066*a,roof.y+a, x+3+.066*a,roof.y+a, x+3+.066*b,roof.y+b, x-4+.066*b,roof.y+b);
                label((now-from).toFixed(2), 388, 252, fall, 58);
                label('seconds of free fall', 389, 274, fall, 25);
            }
        }
        const compare = ease(t,10850,11250)*(1-ease(t,14700,15100));
        if (compare) {
            label('Federal report: one column, then the rest', 112, 745, compare);
            label('Alaska study: all core columns, then the walls', 112, 1011, ease(t,11450,11850)*compare);
            const mark = (plan, p, r, from, solid) => {
                const u = ease(t, from, from+110);
                if (!u) return;
                const [x,y] = onPlan(plans[plan], p), c = place({x,y});
                ctx.globalAlpha = u*compare;
                ctx.beginPath();
                ctx.arc(c.x, c.y, r*z, 0, 7);
                if (solid) ctx.fill(); else { ctx.lineWidth=1.9; ctx.stroke(); }
            };
            core.forEach((p,i) => {
                const first = i===21;
                mark(0, p, first ? 5.5 : 4.4, modeled(federal(i)), first);
                mark(1, p, 4.4, modeled(walls-1.3), true);
            });
            for (const p of outer) {
                mark(0, p, 3.2, modeled(walls), false);
                mark(1, p, 3.2, modeled(walls), true);
            }
            // Column 79, where the federal report starts the sequence.
            const ring = ease(t,studies,studies+500);
            const [x,y] = onPlan(plans[0], core[21]), c = place({x,y});
            ctx.globalAlpha = compare;
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            if (ring) ctx.ellipse(c.x, c.y, 14*z, 13*z, 0, -1, ring*6.7-1);
            ctx.stroke();
        }
        ctx.restore();
    }
};

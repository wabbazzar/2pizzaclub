import { pen, trace, dot, ease } from '../pen.js?v=4';

// One sheet holds two pages of paper, two towers and the plaza between them.
// The plaza uses the positions in a photograph on a page 740 wide, so the
// finished drawing lies exactly under the picture. The towers stand on it at
// the same scale. The orders are measured in points, as they were printed.
const order = {x:-2950, y:-1755};
// The 1997 version lies under it, moved so the shared words line up.
const earlier = {x:order.x+55.1, y:order.y+160};

const ground = 225, roof = -2093;
const south = {l:-509, r:-155}, north = {l:66, r:420};
// The lenders' three figures. The full height of the tower is the last one.
const amounts = [
    {billion:2.3, from:9500, to:10350, text:'$2.3 billion'},
    {billion:3.2, from:10500, to:11050, text:'$3.2 billion'},
    {billion:3.55, from:11200, to:11600, text:'$3.55 billion'}
];
const height = n => ground+(roof-ground)*n/amounts.at(-1).billion;

// Lines of the page: baseline, left edge, right edge and words.
const header = [
    [66.9, 229.5, 578, 'CHAIRMAN OF THE JOINT', 24],
    [95.7, 283.8, 523.5, 'CHIEFS OF STAFF', 24],
    [124.2, 308.2, 498.7, 'INSTRUCTION', 24],
    [207, 91.1, 111, 'J-3'],
    [207, 437.4, 534.6, 'CJCSI 3610.01A'],
    [221, 91.1, 264.5, 'DISTRIBUTION:  A, B, C, J, S'],
    [221, 460.2, 534.6, '1 June 2001'],
    [246.6, 104.5, 508, 'AIRCRAFT PIRACY (HIJACKING) AND DESTRUCTION OF DERELICT'],
    [260.5, 242.2, 370.5, 'AIRBORNE OBJECTS']
];
const print = [[288.9,90,265],[288.9,90,265],[316.9,90,508],[331.1,90,507],[345,90,509],[359.2,90,388],[387.3,90,373],[415.6,90,495],[429.5,90,489],[443.7,90,313],[472,90,147],[500.1,108,510],[514.2,90,520],[528.1,90,489],[542.3,90,503],[556.5,90,476],[570.4,90,500],[584.5,90,511],[598.7,90,489]];
const rule = [
    [612.6, 90.1, 505.5, 'event of a hijacking, the NMCC will be notified by the most expeditious'],
    [626.8, 90.1, 490.2, 'means by the FAA.  The NMCC will, with the exception of immediate'],
    [640.9, 90.1, 477.2, 'responses as authorized by reference d, forward requests for DOD'],
    [655.1, 90.1, 507.5, 'assistance to the Secretary of Defense for approval.  DOD assistance to'],
    [669, 90.1, 487.5, 'the FAA will be provided in accordance with reference d.  Additional'],
    [683.2, 90.1, 305.5, 'guidance is provided in Enclosure A.']
];
const before = [
    [652.4, 100, 468.6, 'will be notified by the most expeditious means by the FAA. The'],
    [666.6, 100, 452.8, 'NMCC will monitor the situation and forward all requests or'],
    [680.7, 100, 494, 'proposals for DOD military assistance for aircraft piracy (hijacking)'],
    [694.9, 100, 470.8, 'to the Secretary of Defense for approval. DOD assistance to the']
];
// The words both versions share, by page, baseline and edges.
const shared = [
    {page:order, y:655.1, l:155.1, r:390.6, from:3950, date:'June 2001', note:['NMCC: Pentagon','command center']},
    {page:earlier, y:694.9, l:100, r:335.4, from:5000, date:'July 1997', note:['exception on page 3']}
];
// The exception, which page 1 states only in 2001.
const exception = [{page:order, y:626.8, l:303, r:490.2}, {page:order, y:640.9, l:90.1, r:319.5}];
const typed = [];
for (const [page, lines, start, time] of [[order,header,1050,95],[order,rule,2850,170],[earlier,before,4450,130]]) {
    lines.forEach(([y,l,r,text,size=12], i) =>
        typed.push({page, y, l, r, text, size, from:start+i*time+time*.12, to:start+(i+1)*time}));
}

function drawLine() {
    const {line, beat, hold, part, size, ink} = pen();
    // Drawing tools for one picture, measured from its own corner.
    const at = ({x:ox, y:oy}) => {
        const to = (...xy) => line(...xy.map((v,i) => v+(i%2 ? oy : ox)));
        const arc = (x,y, rx,ry, from,end, n=16) => {
            for (let i=0; i<=n; i++) {
                const a=(from+(end-from)*i/n)*Math.PI/180;
                to(x+rx*Math.cos(a), y+ry*Math.sin(a));
            }
        };
        return {to, arc};
    };
    const type = page => {
        const {to} = at(page);
        part('type');
        for (const t of typed) if (t.page===page && !t.drawn) {
            to(t.l,t.y);
            beat(t.from);
            to(t.r,t.y);
            beat(t.to);
            t.drawn = true;
            if (t.text==='AIRBORNE OBJECTS') break;
        }
    };

    // The seal at the top of the order: wreath, swords, ribbons and shield.
    {
        const {to, arc} = at(order);
        size(.5);
        for (let i=0; i<=120; i++) {
            const a=(i*3+90)*Math.PI/180, bump=Math.abs(Math.sin(i*Math.PI/6))*3.4;
            to(151.5+(53.5+bump)*Math.cos(a), 102.8+(60+bump)*Math.sin(a));
        }
        // Laurel leaves point up the right side, then the pen comes down the left.
        for (const side of [1,-1]) for (let i=0; i<11; i++) {
            const a=((side>0 ? i : 10-i)*16-86)*Math.PI/180;
            const leaf=[[0,a+.16],[9,a],[4,a+.05],[9,a],[-1,a-.2]].map(([r,q]) => [151.5+side*(43+r)*Math.cos(q), 102.8-(49+r)*Math.sin(q)]);
            to(...(side>0 ? leaf.reverse() : leaf).flat());
        }
        // Pommels, the lower ribbon and the hilts.
        for (const [x,y] of [[141,155],[160,155],[192.8,136]]) arc(x,y, 4,4, 90,450, 10);
        to(188,123, 180,125.5, 171,133, 163,136, 151,133, 139,135.5, 131,130, 124,125, 115,123, 114,132, 122,135, 131,142, 139,146.5, 151,144.5, 164,147, 172,144, 181,138, 189,134, 188,123, 189,134, 181,138, 172,144, 164,147, 151,144.5, 139,146.5, 131,142, 122,135, 114,132);
        arc(108.4,134.6, 4,4, -40,320, 10);
        to(114,132, 115,123, 124,125, 131,130, 137,125, 127.5,111, 137,125, 133,127, 133,129.5, 150,129.5, 150,127, 140,127, 140,118, 151,125, 163,118, 163,127, 152.5,127, 152.5,129.5, 170,129.5, 170,127, 167,126, 177,112, 167,126, 163,127, 163,116);
        // The shield and its stripes, then two crossed blades.
        to(170,106, 172,93, 170.5,79.5, 134,78.5, 131,93, 133.5,106, 139.5,116, 151,125, 163,116, 170,106, 172,93, 131,93);
        for (const [x,y] of [[135.4,108],[139.8,116],[144.2,120],[148.6,123.4],[153,123.4],[157.4,120.5],[161.8,117],[166.2,111]]) to(x,93, x,y, x,93);
        to(172,93, 170.5,79.5, 174,87, 188,75.5, 192,68, 184,70, 171,80, 134,78.5, 131,86.5, 116,74, 112,66, 120,68, 134,78.5);
        // The upper ribbon over two upright blades.
        to(131,77, 140,71.5, 151,69, 163,72.5, 173,78, 181,71, 171,66, 162,61.5, 151,59.5, 140,61.5, 131,66, 123,70, 131,77, 123,70, 131,66, 139,61.7, 139,52, 142.5,46, 146.5,53, 146.5,60, 158,60, 158,52, 162,45.5, 165.8,52, 165.8,62.5, 171,66);
        size(1);
        to(212,72);
        beat(950);
    }
    type(order);
    hold(1960);
    {
        const {to} = at(order);
        part();
        to(392,268, 540,264, 580,246, 585.9,220, 585.9,186.2, 74.7,186.2, 74.7,192.2, 585.9,192.2, 585.9,194.6, 74.7,194.6, 74.7,250);
        part('print');
        // Print too small to read.
        let x=0;
        print.forEach(([y,l,r]) => {
            // Each line starts at the end nearer the pen.
            const n=Math.round((r-l)/3.6), way=Math.abs(x-l)>Math.abs(x-r);
            x = way ? l : r;
            for (let k=0; k<=n; k++) {
                const u=way ? 1-k/n : k/n, tall=Math.sin(k*.71+y)>.75, gap=Math.sin(k*.37+y*3)>.93;
                to(l+(r-l)*u, y-2.6+(gap ? 0 : (k%2 ? 2 : tall ? -4.4 : -2)));
            }
        });
        beat(2850);
    }
    type(order);
    {
        // Around the edge of this page, then the one under it.
        const {to} = at(order);
        part();
        to(306,684, 330,792, 612,792, 612,0, 0,0, 0,792, 330,792);
        beat(4200);
        to(612,792, 612,160, 667.1,160, 667.1,952, 55.1,952, 55.1,792);
        beat(4440);
    }
    type(earlier);
    hold(6150);

    // Out of the page and down to the street.
    part('far');
    size(4);
    const {to, arc} = at({x:0, y:0});
    to(-2380,-900, -2300,-860, -2200,-700);
    beat(6350);
    to(-2130,-450, -2095,-320);
    beat(6450);
    to(-2060,-200, -1980,0);
    beat(6540);
    to(-1880,130, -1760,200, -1640,ground);
    beat(6640);
    to(south.l,ground);
    beat(6780);
    // The south tower with a few of its columns, then an empty north tower.
    const step=59;
    for (let i=0; i<=6; i++) to(south.l+i*step, i%2 ? roof : ground, south.l+i*step, i%2 ? ground : roof);
    to(south.l,roof, south.r,roof, south.r,ground);
    beat(7300);
    to(north.l,ground, north.l,roof, 232,roof, 236,roof-190, 241,roof-190, 243,roof-612, 245,roof-190, 250,roof-190, 254,roof, north.r,roof, north.r,ground, 760,ground);
    beat(7600);
    // Out of the picture and in again with an airliner.
    to(-1640,ground, -1980,0, -2160,-900, -2080,-1600, -1950,-1664);
    beat(7900);
    {
        const {to} = at({x:-1500, y:-1660});
        size(1.6);
        to(-170,-5, -158,-14, -176,-72, -150,-72, -110,-22, -60,-22, 8,-22, -26,-50, -42,-50, -24,-22, 60,-22, 118,-20, 142,-15, 158,-6, 167,3, 168,8, 158,13, 128,18, 62,20, 34,14, -44,58, -68,58, -24,16, 34,14);
        to(20,24, 34,22, 36,35, 18,37, 0,35, -2,26, 20,24, -24,20, -90,15, -170,-5, -136,-4, -182,-20, -160,2, -136,-4, 142,-4, 158,-6, 168,8);
        size(4);
    }
    beat(8250);
    to(-1120,-1645, -900,-1628, -700,-1606, -531,-1580);
    beat(8480);
    // The study expected fuel to run down the outside of the tower.
    for (let i=0; i<=40; i++) to(-536+7*Math.sin(i*1.9), -1572+(ground-6+1572)*i/40);
    arc(-590,ground, 62,16, 0,-180, 8);
    arc(-694,ground, 42,11, 0,-180, 8);
    beat(9150);
    hold(9420);

    // The insurance climbs the north tower in columns.
    to(-694,ground, north.l,ground);
    beat(amounts[0].from);
    amounts.forEach(({billion, from, to:end}, n) => {
        const low = n ? height(amounts[n-1].billion) : ground, high = height(billion);
        if (n) beat(from);
        for (let i=0; i<=6; i++) to(north.l+i*step, i%2 ? high : low, north.l+i*step, i%2 ? low : high);
        to(north.r+125,high);
        beat(end);
        to(north.r,high, north.l,high);
    });
    to(north.r,roof);
    beat(11750);
    hold(12350);
    to(419,-60);
    beat(12750);

    // The foot of the tower. A lamp stands in front of its corner.
    part();
    size(1);
    to(420,-9, 420.5,37, 405,37, 405,-9, 405,15, 420.8,15, 420.8,37, 413,38, 412.4,106, 415,106, 415.2,39);
    to(420.4,37, 420.4,107);
    // Where a head hides the columns behind it.
    const skyline = [60,186, 88,186, 89.4,125, 91.3,118, 98,110, 107,106.6, 117,106, 127,108, 136.5,114.5, 141.5,122, 143,176, 157,173.5, 245,187, 246,185, 248,173, 253,162, 259,158.5, 268,155.5, 281,159, 291,167, 293,173, 299,161, 303,151, 317.6,144.5, 331,146, 344,151, 351,160, 358,172, 359.5,214, 381,216, 392,208, 404,199, 407.5,196, 408.5,132, 410.4,122, 416,114, 425,108];
    const stop = x => {
        let i=2;
        while (skyline[i]<x && i<skyline.length-2) i+=2;
        const [a,b,c,d]=skyline.slice(i-2,i+2);
        return b+(d-b)*Math.max(0,Math.min(1,(x-a)/(c-a)));
    };
    // Two columns come down to each pier and lean together above the doors.
    const piers = [409,394.6,380,366,350.2,334.1,317.7,301.1,284.3,267.3,250,232.5,215.5,197.8,178.7,159.5,141,122.5,104,86.5];
    piers.forEach((x,i) => {
        const wide=(x-(piers[i+1] ?? 69))/4;
        const side = way => {
            const xs = y => x+way*(wide-(wide-2.2)*ease(y,150,178));
            const foot=stop(x+way*wide), points=[[xs(0),-9]];
            if (foot<150) points.push([xs(0),foot]);
            else {
                points.push([xs(0),150]);
                for (const y of [156,162,168,174,180]) if (y<stop(xs(y))) points.push([xs(y),y]);
                points.push([xs(180),Math.max(points.at(-1)[1],stop(xs(180)))]);
            }
            return points;
        };
        to(...side(1).flat(), ...side(-1).reverse().flat());
    });
    beat(13550);
    to(79.5,-9, 85,184, 71,186, 64,-9, 79.5,-9, 82,101, 200,103.4, 404,107, 200,103.4, 82,101, 79.5,-9, 64,-9, 66,70);
    // The buildings to the west, and a banner on the next lamp.
    to(53,62, 53,104, 39,104, 39,61, 53,61, 53,75, 39,75, 39,90, 53,90, 53,104, 47,105, 49.6,197, 51.6,197, 49,137, 33,136, 35,198, 66,195, 63.5,138, 49,137, 48,105, 39,104, 32.5,60, 32.5,-9);
    for (let i=0; i<7; i++) to(28,6+i*35, -4,6+i*35, -4,23.5+i*35, 28,23.5+i*35);
    to(33,216);
    beat(13850);

    // The man at the left, from his free hand around to the one on the ring.
    size(.6);
    to(36,203.5, 33,216, 29,237, 24.5,274, 22.2,300, 17.6,340.6, 12.3,391, 20.7,393, 46,390, 49,396, 53,411, 51,416, 46,411, 42,397, 39,404, 37,413, 46,427, 45,430, 37,429, 26,422, 22,411, 22,395, 46,390, 46.8,376, 48.8,348, 53,317.6, 51,280, 53,317.6, 48.8,348, 46.8,376, 50,420, 54,430, 70,433, 84,430, 92,415, 98,385, 103,362);
    arc(100.5,356.5, 2.8,2.8, 40,400, 10);
    to(103,340, 104,313, 98,300, 76.7,248, 66.7,223.4, 76.7,212.7, 69.8,207.3, 92,186, 66,193.5, 44.5,199, 36,203.5, 44.5,199, 66,193.5, 92,186, 94.3,185);
    size(.4);
    to(95.5,172, 93.6,157.5, 92,160.6, 89.7,151.3, 89.3,143, 91,140.5, 89.4,125.3, 91.3,118.4, 98.2,110, 107.4,106.6, 116.6,106, 127.3,108.4, 136.5,114.5, 141.4,122.2, 142.6,133, 141.9,145, 143,147, 142.5,156, 140,162, 139,163, 135,172.8, 131,176, 122.7,179.5, 112,179, 102.8,176, 95.9,169.8, 93.6,157.5);
    to(92,143.7, 98.2,131.4, 99.7,122.2, 107.4,121.4, 113.5,123.7, 119.6,130.2, 127.3,128.3, 135,130.6, 138,137.5, 139.5,146, 135,141.4, 128,139.3, 122.7,139.8, 124,144, 128.8,142.4, 133.5,144.4, 128.8,145.8, 124,144);
    to(119.5,146, 118,152, 113,156, 118,159.8, 124.5,157, 118,159.8, 113,156, 114.5,147, 112,144, 107.4,142.2, 102.6,144, 107.4,145.6, 112,144, 115,139.8, 108,139, 100.5,140.6);
    to(103,151, 106.6,160.5, 113.5,163.6, 121,164, 128.8,161.3, 124,167.5, 118,169.5, 111.5,167, 106.6,160.5, 102.8,176, 100,182, 94.3,185);
    size(.6);
    to(107.4,196, 100.5,211, 94.6,204, 94.3,185, 107.4,196, 115.8,196, 114.5,205, 109.7,205, 107.4,196, 109.7,205, 98.2,240, 105.8,300, 111.2,288, 118.9,237, 118,220, 114.5,205);
    for (const [y,l,r] of [[216,106,117.3],[228,102,118.6],[240,98.2,118.7],[252,99.9,117],[264,101.3,115.2],[276,102.8,113.3]]) to(r,y, l,y, l+.8,y+6, r-.4,y+6);
    to(111.2,288, 118.9,237, 118,220, 115.8,196, 122.7,212.7, 135,197.4, 135.7,185, 115.8,196, 135.7,185, 144,196, 155.7,212, 149.5,217, 157.2,225.7, 147.2,251, 156,249, 146.4,252, 127.3,288, 104,318, 103,340, 108,380, 113,420, 117,436, 109,449, 110,480, 111,504, 55,504, 50,480, 46,455, 40,440, 38,430);
    to(40,440, 46,455, 50,480, 55,504, 117,504, 115,475, 109,449, 115,475, 117,504, 163,504, 164.5,425, 170,410, 170,390, 168,360, 166,345, 165,304, 167,278.7, 168.7,243, 167,278.7, 165,304, 171.8,318.4, 180.2,327.6, 190,327, 183,318, 187,305);
    size(.45);
    to(193,299, 199,297.5, 204.7,300.7, 216.4,302, 217,307, 214,310.3, 200.3,311, 214,310.3, 218,313.5, 216,318, 198.8,318.3, 213.5,319, 213,324.5, 209,326, 197.3,324.2, 207,326.5, 210.5,329.3, 205,329.5, 196,326, 190,327, 183,318, 187,305, 199,297.5);
    size(.6);
    to(207,295.5, 201,284.8, 197.8,263.3, 194.8,235.7, 190,214, 184,208, 165.6,201.2, 144,192, 136.5,186, 143,191);
    beat(14600);

    // A tent on the plaza, then the two women.
    to(143,177, 157,173.5, 245,188, 243,191, 143,191, 243,191, 245,190.7);
    size(.4);
    to(247.9,173, 253,162, 258.9,158.5, 267.7,155.5, 281,159, 291,167, 293.4,179, 294.4,193.7, 291,212, 285.3,229, 275,223, 278,205.4, 280.2,183.4, 272,165.8, 258.9,158.5, 268,161, 279,172, 286,190, 284,212, 286,190, 279,172, 268,161, 258.9,158.5, 252,170, 249.5,183);
    to(246,184, 258,184, 259.5,189, 257,194, 248,194, 246,184, 258,184, 264,186, 279.5,186, 278,195, 267,195.5, 263.5,191, 264,186, 262,190.7, 259,197.3, 262,199.8, 266.3,199.5, 270.7,206, 263.5,207.5, 256.7,203.2, 259.5,209.5, 264.5,211, 270.7,206);
    to(276,204, 273.6,214.2, 264.8,220, 257.5,217, 253,206.9, 250.9,198, 248,194, 244.3,205.4, 240.6,217, 240.6,224.5, 245.7,228.9, 251.6,230.3, 253,217, 253,240.6, 238.4,229);
    size(.6);
    to(234,226.7, 229.6,252, 234,226.7, 226.7,226.7, 227.4,237.7, 223.7,259.7, 221.5,274.3, 218,290, 221.5,274.3, 223.7,259.7, 227.4,237.7, 226.7,226.7, 213.5,230.3, 207.6,239, 204,256.7, 201,281.7, 204,293, 201,281.7, 204,256.7, 207.6,239, 213.5,230.3, 226.7,226.7, 234,226.7, 238.4,229, 253,240.6, 272,241, 290,234, 294.4,193.7);
    size(.4);
    to(292.7,183.4, 292,173, 299.3,161.4, 303,151, 317.6,144.5, 330.8,146, 344,151, 351.3,160, 358,171.7, 358.7,186.3, 353.5,199.5, 350.6,204, 354,190, 352,176, 343,163, 326,154, 310,157, 326,154, 343,163, 352,176, 354,190, 350.6,204, 347.7,193.7, 342.5,179, 335.2,171, 319,170.2, 307.3,173, 304.4,180.5, 298,184, 304.4,180.5, 302.2,193.7);
    to(304.4,208.3, 310.3,220, 320.5,226, 330.8,224.5, 339.6,220, 347,206.9, 347.7,193.7, 339.6,183.4, 332,182, 326.4,184.9, 330,188.5, 334.5,187, 338.8,188.5, 334.5,190, 330,188.5, 325.5,188, 328,195, 329.3,198, 324.2,201, 317.6,198, 320,189, 316.8,190.5, 312.5,188.8, 308,190.5, 312.5,191.8, 316.8,190.5, 317.6,185.6, 311,183.8, 305.9,185.6);
    to(306,196, 314,206.9, 325,207.5, 336,205.8, 331,211.5, 325,213, 319,211.5, 314,206.9, 310.3,220, 311,227.4);
    // Her pearls, bead by bead.
    const strand = [311,227.4, 309.5,236, 312.5,242.8, 319,245, 327.9,241.3, 336.7,233.3, 344,223, 348.4,217];
    for (let i=2; i<strand.length; i+=2) {
        const [a,b,c,d]=strand.slice(i-2,i+2), n=Math.round(Math.hypot(c-a,d-b)/4.2);
        for (let k=0; k<n; k++) arc(a+(c-a)*k/n, b+(d-b)*k/n, 1.9,1.9, -120,240, 7);
    }
    size(.6);
    to(348.4,217, 354.3,218.6, 330.8,249.4, 308.8,276.5, 330.8,249.4, 354.3,218.6, 366,223, 377.7,229, 366,223, 354.3,218.6, 308.8,276.5, 302.2,274.3, 300,256.7, 301.5,230.3, 293,235, 290,250, 291,271, 290,307, 290,345, 291,402, 299,403, 307,403.3, 305,310, 307,403.3, 327,407, 350,409, 371.7,407.3, 392.4,403.5, 393,397.4, 392.4,379, 388.6,357.5, 381,339);
    to(384.3,334.5, 385,314, 372,313, 358,305, 356,318, 349,329.3, 384.3,334.5, 349,329.3, 345.5,325.7, 336.7,311, 328.6,299.3, 328.6,287.5, 334.5,280.2, 338,279, 336.5,291, 338,279, 345.5,276.5, 343,286, 346.5,295, 343,286, 345.5,276.5, 348,277, 352,288, 355.7,299.3, 358,305);
    to(372,313, 385,314, 384.3,334.5, 381,339, 388.6,357.5, 370,359, 332,355, 351,357);
    arc(353,363.5, 2.2,2.2, -90,270, 8);
    to(370,359, 388.6,357.5, 392.4,379, 393,397.4, 392.4,403.5, 350,409, 291,402, 292.7,489, 294.3,504, 387,504, 388.6,458.7, 390.9,406.6, 388.6,458.7, 387,504);
    beat(15300);

    // Along the bottom to the man at the right, with a hand on his shoulder.
    to(697.5,504, 691.4,485.8, 689.7,492, 697.5,503, 722.6,498, 721.8,477, 720.9,472, 691.4,485.8, 732.2,466, 729.6,454.6, 724.4,428.7, 720.9,382, 717.5,345, 714,331, 706.2,317.2, 703.6,289.5, 702.7,268.7, 697.5,265.2, 689.7,251.4, 688,232.3, 683.6,218.4, 674,209, 660.3,203, 655,203);
    size(.45);
    to(658,196, 651.6,187.3, 643,179.5, 629,177.7, 610,182, 605.7,192.5, 604.5,201, 611.7,201, 601.8,211.5, 604,214.5, 618.7,204.6, 606.5,217.6, 609,221, 630.8,204.6, 620.4,214.1, 623.8,216, 644.6,208, 655,203, 658,196, 651.6,187.3, 643,179.5, 629,177.7, 610,182, 605.7,192.5);
    size(.6);
    to(606.5,187.3, 595.3,179.5, 584,168.2, 577,182, 566.7,196, 551,212.4, 566.7,235, 584,209.8, 595.3,179.5, 584,168.2);
    size(.4);
    to(584.9,154.3, 584,140.5, 580.5,130, 575.3,121.4, 566.7,111.9, 552.8,105, 537.2,101.5, 521.6,104, 510.3,111.9, 505,124.9, 501.7,138.7, 501.7,145.7, 506,157.8, 512,170, 517.3,180.3, 526.8,192.5, 539,200.3, 551,206.3, 566.7,196, 577,182, 583,168, 578.8,161.3, 582.3,154.3, 583,143, 578.8,137, 577,147, 576,133, 570,121, 558,112, 570,121, 576,133, 577,147);
    to(556.3,142.2, 547.6,138.7, 537.2,142.2, 541,146.5, 546.7,144.8, 552,146.8, 546.7,148.6, 541,146.5, 533,150, 529.4,163, 535.5,170.8, 545.9,166.5, 543,159, 545.9,166.5, 535.5,170.8, 529.4,163, 533,150, 526.8,150, 513,154.3, 517,158.7, 521.6,156.8, 526.5,158.2, 521.6,160.4, 517,158.7);
    to(524,172, 533.7,183.8, 545.9,180.3, 558,171.7, 552.8,185.5, 541,188.5, 533.7,183.8, 539,200.3);
    size(.6);
    to(540.7,213.2, 542.4,232.3, 550.2,212.4, 539.8,200.3, 550.2,212.4, 544,223.7, 554.5,230.6, 551,212.4, 554.5,230.6, 551,241, 545.9,254.8, 535.5,273, 540.7,293, 545,308.6, 544,331, 539.8,331, 532,293, 527.7,273.9, 533.7,254.8, 544,234, 544,223.7, 544,234, 533.7,254.8, 527.7,273.9, 532,293, 539.8,331, 545,341.5);
    to(549.3,319, 558,284.3, 571.9,244.4, 584,209.8, 581.4,213.2, 600.5,239.2, 610.9,232.3, 608.3,218.4, 610.9,232.3, 600.5,239.2, 607.4,250.5, 592.7,280.8, 577,312, 554.5,345, 551,377, 563,383, 577,395, 592,420, 603,437, 606.5,429.5, 599.6,408, 663.7,399.5, 670.6,421, 606.5,429.5, 670.6,421, 663.7,401, 653.3,380, 640,340, 635,327.3, 640,340, 653.3,380, 672.4,425, 675.8,454.6, 680,478, 691.4,485.8, 722.6,498);
    beat(15900);
    // Flowers, the state flag and the roofs to the north.
    to(733,455, 730,366, 717,345);
    for (const [x,y,r] of [[720,340,5],[733,334,6],[720,325,6],[735,318,6],[714,311,5],[727,308,6],[712,299,4.5],[737,300,5]]) {
        for (let i=0; i<=20; i++) { const a=i*Math.PI/10, q=r*(.74+.26*Math.cos(5*a)); to(x+q*Math.cos(a), y+q*Math.sin(a)); }
    }
    to(740,288, 716,262, 689,240, 700,232, 740,268, 700,232, 705,187, 727,195, 730,178, 709,172, 705,187, 709,172, 712,155, 722,130, 728,105, 733,90, 741,60, 741,-9, 585,-9, 585,68, 541,84.4, 515,94, 515,73, 535,58, 535,41, 541,35, 541,-9, 541,35, 535,41, 535,58, 515,73, 515,94, 470,110);
    beat(16050);

    // Larry Silverstein, with the arm that leads to the keys last.
    size(.4);
    to(463.2,109, 451.5,106.9, 436.8,106.4, 425,108.3, 416.3,114.2, 410.4,122.3, 408.2,132.5, 410.4,144.3, 413.3,156, 417.7,169.2, 422,181, 431,191.2, 441.2,196.3, 451.5,192.7, 461.7,185.3, 469,173.6, 471.3,164.8, 475.7,163.3, 478.6,151.6, 477.9,142.8, 479.3,137, 477.9,126.7, 472,116.4, 463.2,109, 472,116.4, 477.9,126.7, 479.3,137, 477.9,142.8, 472,146, 469.8,154.5, 471.3,164.8, 470.5,147.2);
    to(469.8,138.4, 467.6,126.7, 461.7,116.4, 455,109, 461.7,116.4, 448.5,115, 444,108, 448.5,115, 431,115.7, 428,109, 431,115.7, 420,121.5, 414,117, 420,121.5, 414.8,132.5, 414.8,145.7, 419.2,147.2);
    to(428,146.6, 436.8,148.7, 436,154.5, 431,159.7, 422,159.7, 417.7,154.5, 419.2,147.2, 423,152, 427.3,150.3, 431.5,152, 427.3,153.6, 423,152, 427.3,150.3, 436.8,148.7, 443.4,148.7, 451.5,146.5, 461.7,147.2, 469.8,146.5, 461.7,147.2, 461,151.6, 455.9,155.3, 447,155.3, 443.4,148.7, 448,151, 452.2,149, 456.5,150.6, 452.2,152.3, 448,151, 443.4,148.7);
    to(445.6,157.5, 448.5,163.3, 439.7,167.7, 433,162.6, 436.8,157.5, 433,162.6, 428.7,172, 442.7,173.6, 455,170, 449,176, 441.2,178.7, 434,177, 428.7,172, 434,177, 441.2,178.7, 455,170, 459.5,171, 458,163, 459.5,171, 455,181, 451.5,192.7);
    size(.6);
    to(441.2,196.3, 438.3,200, 433,216, 430.2,203, 431,192.7, 438.3,200, 441.2,196.3, 450,195.6, 454.4,205.9, 461.7,210.3, 450,195.6, 451.5,203, 447.5,208.8, 442.7,208.8, 439.7,205.9, 442.7,208.8, 433.9,217.6, 426.5,238, 422,266, 418.5,299.7, 414.8,338, 429.5,354.2, 443.6,342.8, 446,300, 447,236.7, 450,214.7, 447.5,208.8);
    // A print of small leaves on his tie.
    size(.4);
    for (const [x,y] of [[443,217],[437,224],[446,231],[432,235],[441,243],[429,251],[443,258],[427,267],[439,272],[424,283],[441,288],[423,299],[437,304],[420,315],[439,321],[424,331],[434,340]]) to(x,y, x+2,y-3, x+3.4,y-1.4, x,y);
    size(.6);
    to(443.6,342.8, 464,340.4, 488,333.2, 516.8,319, 519.2,350, 529.4,400.4, 531.2,419.6, 536,466.4, 542,504, 409.4,504, 399.8,440, 397.4,398, 399.8,362, 404,339.2, 408.8,332, 414.8,338, 429.5,354.2, 443.6,342.8, 488,333.2, 516.8,319, 503.5,299.7, 502.8,273, 498,258, 504.3,238, 508.7,222, 520.4,213.2, 539.5,206.6, 526.8,192.5, 516,181, 501.3,176.5, 486.7,178, 470.5,174.3, 461.7,185.3, 461.7,210.3, 450,195.6, 431,192.7);
    to(422,189.7, 404.5,198.5, 389.9,210.3, 381.8,222, 378.4,235.2, 380.3,245.5, 391,249, 398,251.3, 400,273.3, 399.8,299.6, 403.4,312.8, 402.8,323.6, 408.8,332, 402.8,323.6, 403.4,312.8, 399.8,299.6, 400,273.3, 398.3,286, 385,300.7, 366,309.5, 358,305, 336.7,314.7, 316,315.4, 301.5,310.3, 288.3,305.9, 274.3,304.4, 283,270, 291.2,271.4, 307.3,276.5, 329.3,279.5, 348.4,275.8, 350.6,267, 360,262.6, 370.4,256.7, 380.3,245.5, 370.4,256.7, 360,262.6, 350.6,267, 348.4,275.8, 329.3,279.5, 307.3,276.5, 291.2,271.4, 283,270);
    size(.45);
    to(267.7,266.3, 258.9,262.6, 245.7,262.6, 234,268.5, 240,271.4, 248,269.5, 255,275, 264,281, 255,275, 246,275, 238.4,279.5, 234,275.8, 238.4,279.5, 246,276, 253,278, 243.5,283, 238.4,279.5, 243.5,283, 253,278, 257,283, 248.7,286, 243.5,283, 248.7,286, 257,283, 262,288, 253,291.2, 248.7,286, 253,291.2, 258.9,296.3, 264.8,293.4, 275,290.5, 278.5,289, 264.8,293.4);
    beat(16650);
    // The ring, down one side and back, and the oversized keys.
    to(265,308, 264.8,321.3, 261.9,340.3, 256,361, 252,357, 257.5,340, 260.5,321, 260.8,308, 258,296, 253,291, 235.5,273.6, 223.7,279.5, 215,289, 208.3,299.3, 205.4,297.8, 210.5,287.5, 217.9,279.5, 226.7,272.9, 235.5,270.7, 226.7,272.9, 217.9,279.5, 210.5,287.5, 205.4,297.8, 217,307);
    to(212,331, 208,333, 200,338, 198,349, 205,352, 213,353, 221,341, 213,346, 212,337, 208,333, 213,353);
    to(212,355, 204,366, 201.5,378, 205,398, 209,410, 207,440, 210,452, 206,463, 209,472, 205.5,482, 209,488, 211,503, 217,503, 219,470, 218,430, 216,405, 216,375, 219,362, 226,353, 236,350, 243,355, 231,368, 228,385, 229,400, 231,436, 236,444, 231.5,452, 237,458, 233,468, 239,474, 236,481, 241,488, 247,489, 245,460, 243,430, 247,392, 243.5,370, 243,352);
    to(246,344, 252,341, 260,343, 266.5,347, 270.5,354.5, 273.5,365, 275,378, 276,388, 270.5,393, 273.5,407, 279,436, 284.3,464.8, 282.7,470, 285.8,485, 285,502, 279.5,497, 272.5,487.5, 277.5,480, 270,470, 274,460, 266.5,452, 270.5,446.5, 263,438, 268,433.5, 261,425, 260,418, 252.5,423.5, 250,408, 259,404, 260,418, 259,404, 253.6,407, 247,392, 243.5,370, 243,352, 252,357);
    beat(17050);
    hold(19000);
    return ink();
}

// The type isn't stroked, so split the path wherever it starts and stops.
const runs = [];
for (const p of drawLine()) {
    if (!runs.length || runs.at(-1)[0].part !== p.part) runs.push([]);
    runs.at(-1).push(p);
}
const camera = [
    // Time to leave and arrive, zoom and the point to center. The last view
    // matches the size and place of the photograph.
    [0, 0, 1.35, order.x+337, order.y+195],
    [1950, 2750, 1.7, order.x+300, order.y+540],
    [3500, 4300, 1.53, order.x+319.5, order.y+764],
    [6150, 6700, .4, -1380, -350],
    [6700, 7350, .176, 50, -1170],
    [12500, 13350, .804, 370, 310.8]
];

export default {
    title:'Preparing for <em>the event</em>',
    date:'June 1 – July 24, 2001',
    place:'The Pentagon &nbsp; / &nbsp; World Trade Center',
    alt:'A single line draws the first page of a Pentagon order on hijackings, with the 1997 version under it and the same words underlined on both. The line becomes the path of an airliner toward the World Trade Center, runs down one tower to the plaza and climbs the other as the insurance grows. At the foot of the tower it draws Larry Silverstein and four others with a ring of oversized keys.',
    end:19000,
    beats:[
        [0, 'The order', 'June 1, 2001. The Pentagon reissues its hijacking order. Requests for help go to the defense secretary, as in 1997.', 6100],
        [6300, 'The study', 'An undated risk study for Silverstein Properties, the future leaseholder, describes an aircraft striking a tower.', 9400],
        [9450, 'Insurance', 'The lease requires insurance. The American Lawyer reported that the lenders raised the amount twice before the closing.', 12300],
        [12500, 'The keys', 'July 24, 2001. The 99-year lease closes. Larry Silverstein holds the ceremonial keys to the World Trade Center.', 19000]
    ],
    // Shown at the end, above the records behind the drawing.
    summary:'In June 2001 the Pentagon kept its 1997 rule: requests for help in a hijacking go to the defense secretary, except for immediate responses. The World Trade Center was leased in July, insured for about $3.5\u00a0billion per occurrence.',
    // The event behind each beat.
    records:['hijacking-order','risk-assessment','insurance-requirement','tower-leases'],
    groups:[
        ['The hijacking order', ['hijacking-order']],
        ['The World Trade Center lease', ['risk-assessment','insurance-requirement','insurance-coverage','tower-leases']]
    ],
    photo:{
        src:'silverstein-keys-2001.jpg',
        credit:'The last drawing is traced from a photo courtesy of Silverstein Properties.',
        label:'The keys',
        alt:'Five people stand on the World Trade Center plaza in the sun. Larry Silverstein, in a yellow shirt and tie, and a man in a dark suit hold a large ring of oversized gold keys. The columns of a tower rise behind them.',
        caption:'Photo: Silverstein Properties · Research copy<br>Larry Silverstein, second from right',
        // The drawing was traced from this picture and lies under it.
        traced:true,
        frame:{width:'84%', left:'8%', ratio:'5981/4072'},
        at:[17150,17900],
        mark:[18000,18700],
        // Drawn in the picture's own coordinates.
        ring:{left:'2.14%', top:0, marginTop:'2.14%', width:'95.72%', view:'0 0 740 503.8', weight:4.5, path:'M284 268C262 246 214 250 198 300S184 446 206 474S274 504 293 456S304 306 272 256'}
    },
    paint(ctx, t, reveal) {
        // Zoom about a fixed point, so a long move keeps the page in sight.
        let [,, z, cx, cy] = camera[0];
        for (const [from, to, zoom, x, y] of camera.slice(1)) {
            const u = ease(t, from, to), next = z*(zoom/z)**u;
            const along = Math.abs(zoom-z)<.01 ? u : (1/next-1/z)/(1/zoom-1/z);
            cx += (x-cx)*along;
            cy += (y-cy)*along;
            z = next;
        }
        const place = ({x,y}) => ({x:370+(x-cx)*z, y:280+(y-cy)*z});
        ctx.save();
        // The photograph sits at a slight angle, so the drawing turns to match.
        ctx.translate(432, 360);
        ctx.rotate(ease(t, 16500, 17100)*-2*Math.PI/180);
        ctx.translate(-432, -360);
        let tip;
        // The distant view gives way to the plaza.
        const far = 1-ease(t, 12850, 13400);
        for (const [i,run] of runs.entries()) {
            const [{time, part}] = run;
            if (time > t) break;
            ctx.lineWidth = part==='print' ? 1.1 : 1.75;
            ctx.globalAlpha = part==='type' ? 0 : part==='print' ? .55 : part==='far' ? far : 1-reveal;
            // Unseen ink matters only while the pen is on it.
            if (!ctx.globalAlpha && runs[i+1]?.[0].time <= t) continue;
            tip = trace(ctx, run, t, place);
        }

        // Type appears under the pen, fitted to its printed width.
        if (z>.35 && t<6750) {
            ctx.fillStyle = '#101e40';
            for (const {page, y, l, r, text, size, from, to} of typed) {
                const u = Math.min(1, (t-from)/(to-from));
                if (u<=0) break;
                const p = place({x:page.x+l, y:page.y+y}), wide = (r-l)*z;
                ctx.font = (size>12 ? 'bold '+size*z+'px "Century Schoolbook"' : size*z+'px "Bookman Old Style",Bookman')+',Georgia,serif';
                const fit = wide/ctx.measureText(text).width;
                const write = (left, right, alpha) => {
                    ctx.save();
                    ctx.globalAlpha = alpha;
                    ctx.beginPath();
                    ctx.rect(p.x+left*z-2, p.y-size*z, (right-left)*z+4, size*1.4*z);
                    ctx.clip();
                    ctx.translate(p.x, p.y);
                    ctx.scale(fit, 1);
                    ctx.fillText(text, 0, 0);
                    ctx.restore();
                };
                const reached = (r-l)*u, same = [...shared,...exception].find(s => s.page===page && s.y===y);
                write(0, reached, y>600 ? .55 : 1);
                // The shared words and the exception are darker than the rest.
                if (same && reached > same.l-l) write(same.l-l, Math.min(reached, same.r-l), 1);
            }
        }
        if (!reveal) { ctx.globalAlpha = 1; dot(ctx, tip); }

        ctx.fillStyle = ctx.strokeStyle = '#b44123';
        ctx.lineWidth = 2.6;
        const label = (text, x, y, u, size=28) => {
            const p = place({x,y});
            ctx.globalAlpha = u;
            ctx.font = 'italic '+size+'px Georgia,serif';
            ctx.fillText(text, p.x, p.y);
        };
        // A pencil line under the words, drawn from left to right.
        const underline = (page, l, r, y, u) => {
            const a = place({x:page.x+l, y:page.y+y+3.6}), wide = (r-l)*z*u;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.quadraticCurveTo(a.x+wide*.5, a.y+2.4, a.x+wide, a.y-.6);
            ctx.stroke();
        };
        const near = 1-ease(t, 6150, 6450);
        if (near) {
            const dated = ease(t, 1750, 1980);
            ctx.globalAlpha = 1;
            if (dated) underline(order, 460, 536, 221, dated);
            for (const {page, y, l, r, from, date, note} of shared) {
                const u = ease(t, from, from+420);
                if (!u) continue;
                ctx.globalAlpha = near;
                underline(page, l, r, y, u);
                const below = y+(page===order ? 53 : 24);
                label(date, page.x+l+16, page.y+below, u*near, 32);
                note.forEach((s,i) => label(s, page.x+l+16, page.y+below+19+i*18, ease(t, from+150, from+450)*near, 26));
            }
        }
        // The study's own words.
        const said = 1-ease(t, 12500, 12750);
        if (said) {
            const strike = ease(t,8100,8450)*said, fall = ease(t,8750,9100)*said;
            if (strike) ['“possible, but', 'highly unlikely”'].forEach((s,i) => label(s, -1760, -1330+i*170, strike));
            if (fall) ['“the spilled fuel', 'would fall to the', 'Plaza level”'].forEach((s,i) => label(s, -1760, -360+i*160, fall, 26));
            // A heading for the three figures, which climb up to it.
            const asked = ease(t,9550,9950)*said;
            if (asked) ['for the whole complex,', 'the lenders ask for'].forEach((s,i) => label(s, north.r+165, roof-365+i*160, asked, 26));
            for (const {billion, to, text} of amounts) {
                const u = ease(t,to-120,to+160)*said;
                if (u) label(text, north.r+165, height(billion)+50, u, 32);
            }
        }
        // Name him in the drawing. The name clears before the picture's caption shows.
        const named = ease(t,16500,16900)*(1-reveal*8);
        if (named>0) {
            const a = place({x:452, y:524}), b = place({x:461, y:458});
            label('Larry Silverstein', 352, 552, named, 28);
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.quadraticCurveTo(a.x-3, b.y+14, b.x, b.y);
            ctx.stroke();
        }
        // Without the picture, circle the keys in the drawing itself.
        const ring = reveal ? 0 : ease(t,17200,18200);
        if (ring) {
            const p = place({x:243, y:382});
            ctx.globalAlpha = 1;
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, 56*z, 122*z, .03, -.9, ring*6.7-.9);
            ctx.stroke();
        }
        ctx.restore();
    }
};

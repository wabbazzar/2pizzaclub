import { pen, trace, dot, ease } from '../pen.js?v=4';

// Four pictures on one sheet, joined by the line. The stage uses the positions
// in a frame of film from that day, on a page 740 wide, so the finished drawing
// lies exactly under the picture.
const harbor = {x:810, y:430};
const page = {x:700, y:1080};
const poll = {x:-180, y:960};

// Page 51 of the report in points: line number, left edge and right edge.
const leading = 12.645, top = 81;
const left = [[12,90,281],[13,90,280],[14,90,263],[15,90,258],[16,90,263],[17,90,281],[18,90,279],[19,90,264],[20,90,256],[21,90,270],[22,90,263],[23,90,281],[24,90,284],[25,90,280],[26,90,274],[27,90,284],[28,90,280],[29,90,268],[30,90,202],[32,108,254],[33,90,283],[34,90,281],[35,90,275],[36,90,255],[38,90,274],[39,108,265],[40,108,282],[41,108,286],[42,108,278],[43,108,267],[44,108,197],[46,90,263],[47,108,288],[48,108,250],[49,108,282],[50,108,268]];
const right = [[0,342,515],[1,342,485],[2,342,507],[3,342,509],[4,342,484],[5,342,490],[6,342,394],[8,324,510],[9,342,517],[10,342,515],[11,342,518],[12,342,498],[13,342,501],[14,342,512],[15,342,505],[16,342,484],[17,342,468],[18,342,506],[19,342,504],[20,342,484],[21,342,507],[22,342,517],[23,342,509],[24,342,520],[25,342,512],[26,342,510],[27,342,494],[28,342,422],[30,324,421],[31,324,515],[32,324,496],[33,324,518],[34,324,516],[35,324,514],[36,324,504],[37,324,517],[38,324,508],[39,324,514],[40,324,498],[41,324,515],[42,324,512],[43,324,495],[44,324,502],[45,324,516],[46,324,513],[47,324,485],[48,324,515],[49,324,507]];
const row = n => top+n*leading;

// The sentence at its own line breaks, after the print around it.
const around = [
    [11, 90, 267, 'decision to suspend or terminate aircraft'],
    [10, 90, 251, 'requirements of current missions.  A'],
    [9, 90, 269, 'content of transformation as much as the'],
    [8, 90, 267, 'industrial policy will shape the pace and'],
    [7, 176.7, 272, 'Domestic politics and'],
    [0, 90, 272, 'policy goals and would trouble American'],
    [1, 90, 116, 'allies.']
];
const sentence = [
    [3, 108, 277, 'Further, the process of transformation,'],
    [4, 90, 268, 'even if it brings revolutionary change, is'],
    [5, 90, 248, 'likely to be a long one, absent some'],
    [6, 90, 272, 'catastrophic and catalyzing event – like a'],
    [7, 90, 170.5, 'new Pearl Harbor.']
];
// The pen reaches the lines in turn and is slower over the sentence.
const typed = [], typing = 6250;
let next = typing;
for (const [lines, time] of [[around,50],[sentence,260]])
    for (const [n,l,r,text] of lines)
        typed.push({n, l, r, text, ink:lines===sentence ? 1 : .45, from:next+time*.2, to:next+=time});

// The survey as a telephone cord. Every coil is one percent of the answers.
const coil = 12.9, rise = 10.4;
const answers = [
    {n:48, x:680, y:250, way:-1, from:10250, to:11050, text:'% no cover-up', label:[61,215]},
    {n:42, x:680-48*coil, y:355, way:1, from:11110, to:11810, text:'% cover-up', label:[61,320]},
    {n:10, x:578, y:460, way:-1, from:11870, to:12050, text:'% not sure', label:[452,426]}
];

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
        return {to, arc, box:(l,t,r,b) => to(l,t, r,t, r,b, l,b, l,t)};
    };
    const stage = at({x:0, y:0});

    // The lectern, from the foot of its left column up to the top.
    {
        const {to} = stage;
        to(474,370, 474,308, 470,306, 469,301, 491,301, 490,306, 470,306, 474,308, 487,308, 487,370, 487,308, 490,306, 491,301, 488,299);
        to(489,288, 488,270, 486,258, 483,252, 474,252, 469,262, 467,276, 468,290, 470,299, 488,299, 485,290, 485,268, 483,255, 481,268, 481,298, 477,290, 478,268, 476,256, 473,270, 473,298, 470,290, 470,270, 474,252);
        to(489,249, 493,238, 495,231, 461,231, 463,238, 493,238, 489,249, 465,249, 463,238, 461,231, 453,226);
        to(451,220, 449,214.5, 447,209, 581,209, 583,214.5, 449,214.5, 451,220, 584,220, 586,226, 453,226, 502,226, 502,234);
        to(549,234, 549,240, 501,240, 499,249, 551,249, 553,257, 499,257, 499,264, 553,264, 552,270, 503,270, 509,275, 551,275);
        // A carved shield on the front panel, then three studs below it.
        to(551,286, 513,286, 513,308, 521,308, 521,297, 526,295.5, 530,292, 535,295.5, 540,297, 540,309, 536,318, 530.5,323, 525,318, 521,308, 530.5,308, 530.5,296, 530.5,318, 530.5,308, 536,308, 521,308, 513,308, 513,329, 548,329, 548,286, 551,286, 551,340);
        for (const x of [542,527,512]) to(x+7,340, x,340, x,347, x+7,347, x+7,340, x,340);
        to(507,340, 507,370, 507,276, 503,270, 497,280, 497,370, 497,280, 503,270, 552,270, 551,275, 551,370, 551,300, 558,303, 558,370, 558,303, 551,300, 552,250, 575,250, 581,245, 552,245, 551,231, 583,231, 581,245);
        // The side of the top runs back into the stage.
        to(606,288, 609,285, 583,231, 586,226, 618,271, 629,267, 631,263, 581,209, 631,263, 629,267, 618,271, 586,226, 583,231, 575,250);
        to(582,257, 590,273, 597,288, 598,301, 561,301, 558,285, 556,269, 560,255, 566,252, 575,252, 571,268, 569,298, 566,284, 563,262, 566,252, 575,252, 577,270, 582,298, 584,280, 582,262, 590,280, 593,300);
        to(599,302, 598,306, 594,312, 566,310, 561,306, 559,302, 599,302, 598,306, 561,306, 566,310, 565,370, 565,310, 577,311, 577,370, 577,311, 594,312, 593.5,370, 594,312, 599,302);
        beat(1250);
    }

    // Robert Bowman behind it, starting with the hand on the corner.
    {
        const {to, arc} = stage;
        size(.45);
        to(606,288, 609,285, 618,271, 629,267, 631,263, 613,242, 608,238, 604,229.5, 609,224.5, 604,229.5, 599,221.5, 604.5,216.5, 599,221.5, 593.5,216, 598.5,211, 593.5,216, 588,212, 589,209, 595,208.5, 602,212, 609,220, 612,229, 613,237, 610,239, 613,242);
        size(1);
        to(630,246, 645,240, 651,226, 654,208, 651,190, 646,170, 640,152, 632,138, 620,129, 606,124, 592,121, 579,117);
        // Lapel, tie and shirt front.
        size(.6);
        to(584,133, 592,147, 585,150.5, 591,157, 580,180, 567,208, 580,180, 575,165, 571,150, 575,135, 575,125, 571,137, 565,151, 558.5,143.5, 561,152, 563,172, 562.5,193, 547,194, 547,172, 551,152, 553,143.5, 558.5,143.5, 561,152, 551,152, 553,143.5, 546,152, 540,139, 539,127);
        to(541,152, 542.5,194, 541,207, 530,182, 525,162, 530,156, 523,151, 530,139, 537,124);
        size(1);
        to(524,127, 510,131, 499,139, 491,155, 486,175, 482,195, 481,209, 486,175, 491,155, 499,139, 510,131, 524,127, 537,124);
        // Jaw, ear and hair.
        size(.4);
        to(542,130, 549,134, 556,136, 563,134.5, 570,130, 575.5,123.5, 578.5,116, 579.5,108, 582,105.5, 584,99, 583.5,92.5, 580,93.5, 579.5,108, 580,93.5, 577,95, 574,90, 575.5,82, 574,73, 570.5,68, 567,74, 560,78, 551,75.5, 544,70.5, 537,69.5, 533,75, 531.5,85, 530,100, 531.5,109, 533.5,117, 537,124, 533.5,117, 530,100, 526.5,97, 524.5,90, 525.5,81, 528,73, 529,66, 533,59, 540,54, 549,51.3, 558,51, 567,53.5, 575,57.5, 580.5,63, 583.5,71, 585,79, 584.5,88, 583.5,92.5);
        // Combed across from a side parting.
        to(582,80, 578,68, 570,60.5, 558,56.5, 546,57, 538,60.5, 550,60, 561,61.5, 570,66.5, 576,75, 579,88);
        // Glasses, with an eye behind each lens.
        const lens = x => to(x+8,88.3, x+7.8,94.5, x+5,100.4, x-4.4,100.6, x-7.6,95.5, x-8,88.6, x+8,88.3);
        const eye = x => { to(x+4.5,93.4); arc(x,94.2, 4.2,2, 0,-180, 7); arc(x,94.2, 4.2,1.7, 180,0, 7); };
        to(577,89, 569.5,88.3);
        lens(561.5); eye(561.5);
        to(557,94, 553.6,91.5, 549.4,91.5);
        lens(541.4); eye(541.4);
        // Nose, mouth and chin.
        to(549,91.5, 550.6,97, 548,103.5, 546,107.6, 548,109.8, 552,110.2, 555.2,108.6, 556,105.8, 555.2,108.6, 552,110.2, 548,109.8, 547,113.5, 543,117.6, 548.5,116.2, 551.5,116.8, 554.5,116.2, 560,118, 551.5,119.4, 543,117.6, 547,121.8, 552,122.8, 557,121.6, 560,118, 557,121.6, 552,122.8, 552,127, 547,128.5, 556,136);
        beat(2550);
        to(563,134.5, 570,130, 575.5,123.5, 579,117, 584,133, 588,153);
        arc(583,157, 4.6,2.7, -30,330, 12);
        to(591,157, 580,180, 567,208, 566,194);
        // His notes on the lectern.
        to(535,196, 535,200.5, 562,199.5, 535,200.5, 535,204.5, 562,204, 535,204.5, 535,209, 566,209, 566,194, 566,209, 535,209);
        size(1);
        to(447,209, 437,209);
        // The microphone on its stand.
        to(436.5,150, 412,155.5, 408,153, 409,148.5, 413,147, 436,138, 452,131.5, 461,128);
        arc(469,131, 8.6,8.6, 200,515, 20);
        size(.4);
        to(461,134, 473,124, 464,138, 477,129, 470,139, 461,134, 454,138, 452,131.5, 455,138);
        size(1);
        to(437,146, 436.5,150);
        beat(3000);
    }
    hold(3400);
    stage.to(436,240, 433,340, 431,440, 431,560, 432,690, 446,748, 492,790, 570,812, 690,822, 800,829);
    beat(3850);

    // Pearl Harbor in 1941. The cable runs into the water.
    {
        const {to, arc, box} = at(harbor);
        const swell = (l,r,y,deep=4,long=23) => {
            const n = Math.max(1, Math.round(Math.abs(r-l)/long));
            for (let i=0; i<n; i++) for (let j=0; j<=5; j++) to(l+(r-l)*(i+j/5)/n, y-deep*Math.sin(j*Math.PI/5));
        };
        swell(-10,118,400);
        to(118,400, 112,352, 184,358, 186,350, 147,346, 147,342.6, 187,346, 196,339.5, 224,340.5, 230,358);
        to(239,359, 239,344, 236,335, 198,330, 198,326.8, 237,331, 246,324.5, 272,325.5, 278,343, 236,344, 276,344, 276,360);
        to(284,360, 284,338, 292,330, 304,330, 304,320, 296,320, 296,311, 317,311, 317,320, 304,320, 304,330, 316,330);
        // A cage mast, up one side of the lattice and down the other.
        const cage = (l,r,foot,tl,tr,head) => {
            const n=8, wall=(i,far) => { const u=i/n, bow=u*(2-u); return far ? r+(tr-r)*bow : l+(tl-l)*bow; };
            const y=i => foot+(head-foot)*i/n;
            for (let i=0; i<=n; i++) to(wall(i,i%2), y(i));
            const x=(tl+tr)/2;
            box(x-13,head-10,x+13,head);
            to(x-9,head-10, x-9,head-18, x+9,head-18, x+9,head-10, x,head-10, x,head-38, x,head, tr,head);
            for (let i=n; i>=0; i--) to(wall(i,1-i%2), y(i));
            to(l,foot);
            for (let i=0; i<=n; i++) to(wall(i,0), y(i));
            for (let i=n; i>=0; i--) to(wall(i,1), y(i));
        };
        cage(316,352,330,329,339,216);
        to(352,345, 373,345, 374,294, 371,294, 371,287, 405,287, 405,294, 374,294, 402,294, 404,345, 420,345);
        cage(420,456,345,433,443,238);
        to(463,345, 463,360, 470,360, 470,344, 468,343, 474,325.5, 500,324.5, 509,331, 548,326.8, 548,330, 510,335, 507,344, 470,344, 507,344, 507,360);
        to(516,358, 522,340.5, 550,339.5, 559,346, 599,342.6, 599,346, 560,350, 562,358);
        to(612,360, 612,328, 641,306, 641,316, 641,306, 612,336, 612,360, 640,362, 653,375, 647,392, 639,400);
        to(641,380, 117,375, 118,400, 639,400, 668,411);
        swell(668,104,411,3,30);
        to(120,424);
        swell(120,704,424,3,34);
        beat(4450);
        // Smoke behind the ship, one run of puffs over to the funnel.
        const cloud = [712,404, 722,362, 706,330, 726,296, 716,256, 728,222, 706,190, 712,152, 680,130, 668,96, 630,92, 606,64, 566,72, 536,46, 500,64, 462,52, 444,84, 412,96, 416,130, 392,154, 404,186, 386,214, 398,244, 386,270, 388,286];
        for (let i=2; i<cloud.length; i+=2) {
            const [a,b,c,d]=cloud.slice(i-2,i+2), bow=.27+.1*Math.sin(i*2.3);
            for (let j=1; j<=6; j++) {
                const u=j/6, puff=4*u*(1-u)*bow;
                to(a+(c-a)*u-(d-b)*puff, b+(d-b)*u+(c-a)*puff);
            }
        }
        // A thread of smoke wanders up through the middle.
        const curl = [388,286, 420,268, 470,290, 500,262, 548,284, 590,258, 636,280, 668,240, 640,206, 600,222, 566,192, 524,214, 490,186, 474,150, 512,128, 556,144, 596,118, 640,146];
        for (let i=2; i<curl.length; i+=2) {
            const [a,b,c,d]=curl.slice(i-2,i+2);
            for (let j=1; j<=6; j++) {
                const u=j/6, puff=4*u*(1-u)*(i%4 ? .42 : .3);
                to(a+(c-a)*u+(d-b)*puff, b+(d-b)*u-(c-a)*puff);
            }
        }
        to(600,100, 536,96, 470,84);
        beat(4900);
        // Three aircraft. The last one drops a torpedo.
        to(412,94);
        for (const [x,y,s] of [[318,104,1.15],[214,150,1.25],[116,92,1.3]]) {
            const p = (...xy) => to(...xy.map((v,i) => v*s+(i%2 ? y : x)));
            p(31,0, 32,-10, 32,10, 31,0, 26,4, 11,5, -5,24, -15,24, -5,6, -24,2.5, -29,2, -38,8, -31,8, -23,2.5, -34,-1, -40,-14, -31,-14, -24,-4.5, -9,-6, -5,-11, 8,-11, 13,-6, 26,-4, 31,0);
            p(12,-6, 20,-16, 13,-16, 0,-7, -34,-1);
        }
        to(72,190, 74,330, 78,400);
        for (const [x,y] of [[60,372],[70,392],[80,360],[84,392],[98,374],[90,400]]) to(x,y);
        to(84,470, 86,560, 60,606, -20,632);
    }
    beat(5450);

    // Page 51. The right column comes first and the sentence comes last.
    {
        const {to} = at(page);
        // Print too small to read.
        const text = (l,r,y) => {
            const n=Math.round(Math.abs(r-l)/2.6);
            for (let i=0; i<=n; i++) {
                const tall=Math.sin(i*.71+y)>.75, gap=Math.sin(i*.37+y*3)>.93;
                to(l+(r-l)*i/n, y-2.4+(gap ? 0 : (i%2 ? 1.8 : tall ? -4 : -1.8)));
            }
        };
        const column = lines => lines.forEach(([n,l,r],i) => text(i%2 ? l : r, i%2 ? r : l, row(n)));
        to(0,0, 612,0, 612,792, 0,792, 0,42, 138,42);
        part('print');
        text(138,474,44);
        to(515,42, 515,76);
        beat(5650);
        column(right);
        text(312,300,751);
        beat(5950);
        to(280,722);
        column(left.toReversed());
        beat(typing);
        part('type');
        for (const {n, l, r, from, to:end} of typed) {
            to(l,row(n));
            beat(from);
            to(r,row(n));
            beat(end);
        }
        // Back under the last three words and out through the margin.
        hold(9300);
        part();
        to(171,row(7)+2.8, 84,row(7)+2.8, 40,row(7)+4, 0,row(7)+5, -40,row(7)-4, -74,row(7)-34, -98,row(7)-72, -130,row(7)-97, -170,row(7)-105);
        beat(9650);
    }

    // A desk telephone with its receiver off the hook.
    {
        const {to, arc, box} = at(poll);
                to(690,184, 430,184, 430,176, 690,176, 430,176, 431,160, 446,104, 462,70, 474,58);
        const prongs = x => to(x,58, x-4,38, x+8,38, x+13,50, x+31,50, x+36,38, x+48,38, x+44,58);
        prongs(488);
        prongs(588);
        to(646,58, 658,70, 674,104, 625,104, 618,74, 502,74, 488,164, 632,164, 620,81);
        for (let i=0; i<4; i++) {
            // Along the row and back, a key at a time.
            const y=88+i*21, spread=33+i*3.4, w=12+i*.9, way=i%2 ? 1 : -1;
            for (const j of [-1,0,1]) {
                const x=560+way*j*spread, near=x-way*w, far=x+way*w;
                to(near,y-7, near,y+7, far,y+7, far,y-7, near,y-7, far,y-7);
            }
        }
        to(618,158, 631,158, 632,164, 625,104, 674,104, 686,150, 702,152, 716,168, 721,198, 717,224, 706,236, answers[0].x+10,answers[0].y-rise);
        beat(answers[0].from);
        for (const [i,{n,x,y,way,from,to:end}] of answers.entries()) {
            if (i) {
                // Around the bend to the next row.
                const last=answers[i-1], edge=last.x+last.way*last.n*coil, side=last.way;
                for (const [dx,u] of [[8,0],[20,.03],[31,.14],[37,.32],[38,.5],[37,.68],[31,.86],[20,.97],[8,1]]) to(edge+side*dx, last.y+(y-last.y)*u-rise);
                beat(from);
            }
            for (let j=0; j<=n*12; j++) {
                const a=(j+5)*Math.PI/6;
                to(x+way*(coil*j/12-6.4*Math.sin(a)+3.2), y+12*Math.cos(a));
            }
            beat(end);
        }
        // The receiver lies at the end of the cord.
        const receiver = (...xy) => to(...xy.map((v,i) => i%2 ? v : v-20));
        receiver(461,451, 454,456, 452,462, 449,482, 400,482, 394,467, 372,454, 334,448, 296,454, 274,467, 268,482, 219,482, 216,466, 218,450, 230,435, 262,423, 334,417, 406,423, 438,435, 450,450, 452,462, 447,469, 401,469, 394,467, 401,469, 447,469, 452,462, 450,450, 438,435, 406,423, 334,417, 262,423, 230,435, 218,450, 216,466, 221,469, 267,469, 274,467, 267,469, 221,469, 216,466);
        beat(12350);
        hold(13250);
        to(120,466, 20,458, -22,420, -26,330, -20,140, 0,-60, 60,-250);
    }
    beat(13600);

    // The rest of the hall. Chairs, flowers, the edge of the stage, then the
    // banner with the inquiry's address.
    {
        const {to, arc, box} = stage;
        to(-60,420, -30,166, 88,167, 91,178, 89,233, 113,234, 117,200, 118,181, 125,176, 150,176, 186,181, 216,177, 230,177, 235,186, 232,235, 249,236, 251,200, 252,185, 262,180, 300,185, 340,183, 361,180, 368,189, 363,239, 379,241, 381,191, 388,182, 420,184, 434,190, 436,247);
        const back = (l,r,t,b) => {
            // The wooden frame shows as a second line down each side.
            to(r,t, r-9,t+27, r-13,t+57, r-15,b, l-2,b, l+5,b-43, l+5,t+25, l,t, r,t, r-6,t+4, r-14,t+28, r-18,t+58, r-20,b, r-15,b);
        };
        back(341,458,245,341);
        to(438,346, 447,346, 447,356, 438,356, 438,346, 447,356, 420,365, 440,369, 474,374, 474,392, 427,389, 427,481, 416,481, 416,388, 413,387, 413,481, 403,481, 403,430, 343,430, 403,430, 403,387, 295,386, 286,374, 284,360, 330,366, 404,364, 403,387, 294,384, 294,475, 283,475, 283,383);
        to(284,360, 302,353, 302,344, 311,344, 311,353, 302,353, 309,344, 309,338);
        back(203,324,239,338);
        to(309,344, 284,360, 283,383, 280,381, 280,473, 270,473, 270,427, 210,425, 270,427, 270,384, 163,383, 153,370, 152,355, 200,361, 276,361, 270,384, 160,383, 160,468, 149,468, 149,381);
        to(152,355, 166,348, 166,338, 176,338, 176,348, 166,348, 172,338, 171,333);
        back(78,190,239,333);
        to(172,338, 152,355, 149,381, 146,376, 146,467, 137,467, 137,420, 92,418, 137,420, 137,378, 25,374, 17,362, 17,350, 60,357, 120,356, 147,354, 137,378, 60,377);
        beat(14700);
        // Geraniums, with five petals to a flower and scalloped leaves.
        const bloom = (x,y,r) => {
            for (let i=0; i<=30; i++) { const a=i*Math.PI/15, q=r*(.72+.28*Math.cos(5*a)); to(x+q*Math.cos(a), y+q*Math.sin(a)); }
            to(x+r*.3,y);
            arc(x,y, r*.3,r*.3, 0,360, 8);
        };
        const leaves = (list,r) => list.forEach(([x,y],k) => {
            const turn=x*1.7+y*.9;
            for (let i=0; i<=16; i++) {
                const a=turn+(i-8)*.33, q=r*(.9+.13*Math.cos(i*1.6))*(1+.12*Math.sin(k*2.4));
                to(x+q*Math.cos(a), y+q*.82*Math.sin(a));
            }
            to(x-r*.25*Math.cos(turn), y-r*.2*Math.sin(turn), x+r*.55*Math.cos(turn), y+r*.45*Math.sin(turn));
        });
        for (const b of [[60,377,7],[66,389,10],[50,394,10],[80,402,8],[64,406,9],[44,412,8],[24,407,10],[10,414,7]]) bloom(...b);
        leaves([[8,431],[30,428],[52,429],[74,424],[92,429],[88,449],[66,447],[44,449],[21,450],[1,451],[11,471],[35,470],[57,469],[79,469],[95,470],[86,491],[63,490],[41,491],[20,489]], 13);
        to(4,506, 30,504, 31,529, 2,531, 4,506, 30,504);
        leaves([[44,512],[66,511],[85,508]], 12);
        to(100,468, 474,486, 474,493, 106,475, 114,482, 474,501, 474,370);
        beat(15150);
        // Down to the floor with each edge of the lectern.
        for (const x of [474,487,497,507,551,558,565,577,593.5]) to(x,556, x,370, x,556);
        to(606,556, 604,470, 604,412, 610,398, 618,386, 618,369, 600,375, 618,369, 643,357, 643,344, 640,320, 634,290, 630,268, 630,246);
        beat(15450);
        to(630,268, 634,290, 640,320, 643,344, 643,357, 618,369, 618,386, 610,398, 604,412, 604,470, 606,480, 740,482, 740,505, 607,500, 609,511, 740,520);
        leaves([[709,544],[690,537],[671,533],[656,545],[683,551]], 12);
        bloom(640,540,9); bloom(626,546,7); bloom(590,544,8);
        leaves([[609,549]], 10);
        to(626,556, 650,556, 725,556, 725,519, 740,520, 740,497, 731,497, 731,438, 677,438, 677,428, 703,428, 703,343, 711,343, 711,428, 717,428, 717,340, 727,340, 727,428, 731,428, 731,438, 731,376, 740,376, 737,282, 648,282, 654,246, 657,216, 655,196, 657,216, 654,246, 653,282, 737,282, 735,208, 738,194, 655,188, 738,194, 737,-9);
        beat(15850);
        // Along the rail to the other banner, and around its edge.
        to(403,-9, 402,138, -100,131.5, -31,132, -31,114);
        // The frame cuts through the y of 911inquiry.org. The drawing completes it.
        arc(-31,107.5, 6.5,6.5, 90,450, 12);
        to(-23,113, -15,106, -8,93, -2,78, 11,37, 14,32, 17,30, 17,27, -10,27, -10,30, -1,32, 2,36, -7,65, -21,36, -20,32, -13,30, -13,27, -47,27, -47,30, -39,33, -12,84, -16,95, -22,102, -25,104, -22,102, -12,84, 20,81);
        beat(16200);
        arc(20,71, 10,10, 90,450, 16);
        to(66,82.5);
        arc(67,54, 27.5,28.5, 90,450, 28);
        to(68,79);
        arc(68,54, 12.5,25, 90,450, 22);
        to(66,82.5, 102,82.5, 135,82.5, 135,80, 125,78, 124,52, 126,43, 132,38);
        arc(139,36, 7.6,7.6, 165,-90, 14);
        to(131,29.5, 124,38, 124,26, 101,29, 101,32, 110,35, 110,78, 102,80, 102,82.5, 148,82.5);
        // The lower bowl of the g, then the upper one and its ear.
        to(151,88, 158,92, 149,97, 147,104, 155,112, 171,116.5, 188,113.5, 198,105, 200.5,93, 195,83, 179,77.5, 163,76, 160,72, 164,66, 158,62.5, 151,70, 151,78, 158,85, 180,90, 189,97, 187,106, 175,111.5, 163,109.5, 157,102, 160,94, 158,92, 160,94, 157,102, 163,109.5, 151,78, 158,62.5);
        arc(172,46, 23.5,19.5, 125,485, 26);
        to(172,62.5);
        arc(172,46, 10,16.5, 90,450, 20);
        to(164,66, 186,61, 195,49, 193,39, 202,39, 206,34, 204,28.5, 196,28, 188,32.5);
        beat(16900);
    }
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
    [0, 0, 1.75, 520, 190],
    [3400, 3700, 1.1, 600, 700],
    [3650, 4150, 1, harbor.x+370, harbor.y+262],
    [5150, 5850, 1.13, page.x+306, page.y+246],
    [6250, 6950, 3.3, page.x+187, page.y+122],
    [9300, 10050, 1, poll.x+370, poll.y+262],
    [13250, 14050, .804, 370, 310.8]
];

export default {
    title:'“A new <em>Pearl Harbor</em>”',
    date:'May 30, 2004',
    place:'Convocation Hall &nbsp; / &nbsp; Toronto',
    alt:'A single line draws Robert Bowman at a carved lectern. The microphone cable runs into the water at Pearl Harbor in 1941, then to page 51 of a report from 2000, where one sentence can be read. It becomes a telephone cord with one coil for each percent of a survey, and returns to finish the stage behind him.',
    end:19000,
    beats:[
        [0, 'The speech', 'Retired Air Force officer Robert Bowman said the Iraq war’s planners knew they would need “a new Pearl Harbor.”', 3400],
        [5300, 'The sentence', 'The phrase is from a 2000 report by the Project for the New American Century, in a passage on transforming the military.', 9250],
        [9500, 'The survey', 'In May 2006 a Zogby poll sponsored by 911truth.org asked Americans about a cover-up. Each coil in the cord is one percent.', 13200],
        [13400, 'The hall', 'Bowman was speaking to a citizens’ inquiry at the University of Toronto. He read the passage from his own article.', 19000]
    ],
    photo:{
        src:'bowman-toronto-2004.jpg',
        credit:'The last drawing is traced from a frame of The New American Century, a documentary by Massimo Mazzucco.',
        label:'Film frame',
        alt:'A gray-haired man in glasses, a dark suit and a red tie speaks at a carved wooden lectern. Red leather chairs stand to his left under a blue banner that ends in “.org”.',
        caption:'From The New American Century · Research copy<br>Circled: the end of the inquiry’s web address',
        // The drawing was traced from this frame and lies under it.
        traced:true,
        frame:{width:'84%', left:'8%', ratio:'1334/998'},
        at:[17000,17800],
        mark:[17900,18700],
        // Drawn in the frame's own coordinates.
        ring:{left:'2.14%', top:0, marginTop:'2.14%', width:'95.72%', view:'0 0 740 553.6', weight:4.5, path:'M206 22C160 6 44 8 14 38S16 118 104 125S226 104 224 58S182 12 128 11'}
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
        ctx.save();
        // The photograph sits at a slight angle, so the drawing turns to match.
        ctx.translate(432, 381);
        ctx.rotate(ease(t, 16300, 17000)*-2*Math.PI/180);
        ctx.translate(-432, -381);
        ctx.lineWidth = 1.75;
        let tip;
        for (const run of runs) {
            const [{time, part}] = run;
            if (time > t) break;
            ctx.lineWidth = part==='print' ? 1.1 : 1.75;
            ctx.globalAlpha = part==='type' ? 0 : part==='print' ? .55 : 1-reveal;
            tip = trace(ctx, run, t, place);
        }

        // Type appears under the pen, fitted to its printed width.
        if (t>typing && t<camera[5][1]) {
            ctx.fillStyle = '#101e40';
            ctx.font = 11*z+'px "Times New Roman",Times,serif';
            for (const {n, l, r, text, ink, from, to} of typed) {
                const u = Math.min(1, (t-from)/(to-from));
                if (u<=0) break;
                const p = place({x:page.x+l, y:page.y+row(n)}), wide = (r-l)*z;
                ctx.save();
                ctx.globalAlpha = ink;
                ctx.beginPath();
                ctx.rect(p.x-2, p.y-10*z, wide*u+4, 14*z);
                ctx.clip();
                ctx.translate(p.x, p.y);
                ctx.scale(wide/ctx.measureText(text).width, 1);
                ctx.fillText(text, 0, 0);
                ctx.restore();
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
        const said = ease(t,2500,2850)*(1-ease(t,3500,3850));
        if (said) label('“9-11 supplied that.”', 326, 86, said, 32);
        const attack = ease(t,4300,4700)*(1-ease(t,5100,5450));
        if (attack) label('Pearl Harbor, 1941', harbor.x+250, harbor.y+474, attack, 34);

        // Where the sentence comes from, then the words Bowman repeated.
        const read = ease(t,6800,7200)*(1-ease(t,9300,9700));
        if (read) {
            label('September 2000, page 51', page.x+90, page.y+61, read, 30);
            const loop = ease(t,8050,8700);
            if (loop) {
                const p = place({x:page.x+130, y:page.y+row(7)-3});
                ctx.beginPath();
                ctx.ellipse(p.x, p.y, 47*z, 9.5*z, -.015, -.6, loop*6.75-.6);
                ctx.stroke();
            }
        }
        const counted = 1-ease(t,13250,13700);
        if (counted) for (const {n, from, to, text, label:[x,y]} of answers) {
            const u = Math.max(0, Math.min(1, (t-from)/(to-from)));
            if (u) label(Math.round(n*u)+text, poll.x+x, poll.y+y, counted*Math.min(1,u*4), 32);
        }
        // Without the picture, circle the address in the drawing itself.
        const ring = reveal ? 0 : ease(t,17200,18200);
        if (ring) {
            const p = place({x:78, y:71});
            ctx.globalAlpha = 1;
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, 148*z, 58*z, -.02, -.7, ring*6.7-.7);
            ctx.stroke();
        }
        ctx.restore();
    }
};

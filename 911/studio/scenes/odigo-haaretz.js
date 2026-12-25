import { pen, trace, dot, ease } from '../pen.js?v=4';

// One long strip: the office, the servers, the FBI and Odigo's own windows.
// The windows use the pixel positions of the archived frame, so the finished
// drawing lies exactly under the picture when it arrives.
const screenshot = {x:2380, y:-20};
const clock = {x:370, y:106, r:50};

function drawLine() {
    const {line, beat, hold, shift, size, ink} = pen();
    const box = (l,t,r,b) => line(l,t, r,t, r,b, l,b, l,t);
    const arc = (x,y, rx,ry, from,to, n=24) => {
        for (let i=0; i<=n; i++) {
            const a=(from+(to-from)*i/n)*Math.PI/180;
            line(x+rx*Math.cos(a), y+ry*Math.sin(a));
        }
    };
    const ring = (x,y,r,from=-90,n=24) => arc(x,y,r,r,from,from+360,n);
    const round = (l,t,r,b,c) => {
        line(l,t+c);
        arc(l+c,t+c,c,c,180,270,4);
        arc(r-c,t+c,c,c,270,360,4);
        arc(r-c,b-c,c,c,0,90,4);
        arc(l+c,b-c,c,c,90,180,4);
        line(l,t+c);
    };
    // Lettering too small to read. The pen returns to where the word began.
    const scribble = (l,r,y,h=2) => {
        const word=[];
        for (let i=0; l+i*h*.5<=r; i++) {
            const tall=Math.sin(i*.55+l*1.7);
            word.push([l+i*h*.5, y+h*Math.sin(i*Math.PI/3)*(tall<-.8 ? .1 : .75+.45*tall)]);
        }
        line(...word.flat(), ...word.toReversed().flat());
    };
    const button = (l,t,r,b,h=2) => {
        const y=(t+b)/2, pad=(b-t)*.55;
        box(l,t,r,b);
        line(l,y);
        scribble(l+pad,r-pad,y,h);
        line(l,y, l,t);
    };
    // A heavy glass monitor. The left one is the mirror image of the right.
    const monitor = flip => {
        const at = (...xy) => {
            for (let i=0; i<xy.length; i+=2) line(flip ? 740-xy[i] : xy[i], xy[i+1]);
        };
        at(468,414, 474,402, 502,399, 505,378, 555,378, 558,399, 586,402, 592,414, 468,414, 505,410, 505,378);
        at(428,378, 420,370, 420,204, 428,196, 632,196, 640,204, 640,370, 632,378, 428,378);
        at(420,370, 420,204, 428,196, 460,175, 664,175, 632,196, 640,204, 668,182, 664,175, 668,182, 702,212, 702,330, 640,370);
        for (let i=0; i<5; i++) at(652+i*9,361-i*6, 652+i*9,216, 656+i*9,216, 656+i*9,359-i*6);
        at(702,330, 640,370, 612,370, 612,364, 600,364, 600,370, 590,370, 590,364, 578,364, 578,370, 440,370, 432,356);
        at(432,208, 628,208, 628,357, 432,357, 432,208);
        at(438,216);
        for (const [x,y] of [[440,213],[530,211],[620,213],[623,283],[620,350],[530,353],[440,350],[437,283],[440,213]]) at(x,y);
    };
    const keyboard = flip => {
        const at = (...xy) => {
            for (let i=0; i<xy.length; i+=2) line(flip ? 740-xy[i] : xy[i], xy[i+1]);
        };
        at(438,426, 604,426, 618,452, 424,452, 438,426);
        for (let row=0; row<3; row++) {
            const y=431+row*6.5, wide=3*row;
            for (let i=0; i<16; i++) {
                const x=440-wide+i*(163+2*wide)/16;
                at(x,y, x+7,y, x+7,y+4, x,y+4, x,y);
            }
            at(602+wide,y);
        }
        at(618,452, 424,452, 424,456, 618,456, 618,452);
    };

    // The desk, then each place in turn with the clock between them.
    line(-60,474, 790,474, 790,486, 784,486, 784,531, 772,531, 772,486, 82,486, 82,590, 70,590, 70,486, -60,486, -60,474, 116,474, 122,452);
    beat(480);
    keyboard(true);
    line(122,452, 136,426, 210,426, 210,414);
    monitor(true);
    line(300,213, 308,208, 308,356, 300,370, 235,378, 235,410, 272,414, -60,414, 272,414, 352,414);
    // A mug sits in front of the clock's cord.
    line(352,428);
    arc(370,428,18,5,180,540,16);
    line(352,462);
    arc(370,462,18,5,180,0,8);
    line(388,434);
    arc(390,445,11,10,-90,90,8);
    line(388,455, 388,428);
    arc(370,428,18,5,0,-90,4);
    line(369,340, 371,240, 370,clock.y+clock.r);
    beat(2050);
    const {x:cx, y:cy, r:cr} = clock;
    const spoke = (d,a) => line(cx+d*Math.cos(a*Math.PI/180), cy+d*Math.sin(a*Math.PI/180));
    ring(cx,cy,cr,90,36);
    line(cx,cy+cr-5);
    for (let i=0; i<=12; i++) {
        const a=90+i*30;
        spoke(cr-5,a); spoke(cr-(i%3 ? 9 : 14),a); spoke(cr-5,a);
        // The hands sit near a quarter to two, the time in Israel two hours
        // before the first impact.
        if (i===3) { spoke(3,a); line(cx,cy); spoke(27,-37.5); line(cx,cy); spoke(cr-14,a); spoke(cr-5,a); }
        if (i<12) { spoke(cr-5,a+10); spoke(cr-5,a+20); }
    }
    line(cx,cy+cr, 373,240, 371,340, 372,414, 468,414);
    beat(2800);
    line(530,414, 530,426, 438,426);
    keyboard(false);
    line(618,452, 640,455, 650,448);
    arc(664,446,14,8,180,540,16);
    line(664,438, 668,426, 690,420, 696,414, 790,414, 790,474, 790,414, 592,414);
    monitor(false);
    beat(3950);
    hold(4150);

    // Inside the glass. A list of contacts, then one message with no text.
    size(.36);
    line(438,344, 622,344, 622,350, 438,350, 438,344, 442,344);
    button(442,345.3,456,348.7,.6);
    line(446,344, 446,328);
    round(444,219,476,328,3);
    line(444,223);
    scribble(448,466,223,1);
    line(444,223, 444,227, 476,227, 451,227);
    for (let i=0; i<7; i++) {
        const y=235+i*13;
        ring(451,y,2,-90,8);
        line(451,y+2, 448.6,y+7.5, 453.4,y+7.5, 451,y+2, 451,y+4.5, 456,y+4.5);
        scribble(457,464+(i*5)%9,y+4.5,1.1);
        line(451,y+4.5, 451,y+11);
    }
    line(451,328, 476,328, 476,334, 486,334);
    beat(5050);
    round(486,245,614,337,2.5);
    line(486,254, 614,254, 611,254, 611,247.5, 604.5,247.5, 604.5,254, 604.5,247.5, 611,254, 604.5,254, 611,247.5, 611,254, 601,254, 601,251, 595,251, 601,251, 601,254, 486,254);
    line(486,267, 491,267, 491,258, 504,258, 497.5,263, 491,258, 491,267, 504,267, 504,258, 504,267, 608,267, 486,267, 486,325, 491,325);
    for (const l of [491,522,582]) button(l,325,l+26,333,1.1);
    line(608,325, 608,320);
    beat(6300);
    line(608,272, 492,272, 492,320, 608,320, 608,272, 608,320);
    beat(6800);
    hold(8150);
    size(1);

    // The cable leaves the desk and runs along the floor to the servers.
    line(608,320, 614,337, 622,350, 640,370, 702,330, 712,360, 716,414, 722,474, 722,486, 728,510, 752,528, 800,533, 1010,529, 1055,531);
    beat(8950);
    shift(150);
    const rack = {l:905, r:1064, t:66, b:520};
    line(905,520);
    box(rack.l,rack.t,rack.r,rack.b);
    line(rack.l,rack.t, rack.l+32,rack.t-16, rack.r+34,rack.t-16, rack.r,rack.t, rack.r,rack.b, rack.r+34,rack.b-26, rack.r+34,rack.t-16, rack.r,rack.t, rack.r-8,rack.t+10);
    line(rack.r-8,rack.b-10, rack.l+8,rack.b-10, rack.l+8,rack.t+10, rack.r-8,rack.t+10);
    for (let i=0; i<11; i++) {
        const y=rack.t+10+i*39.4, l=rack.l+8, r=rack.r-8;
        line(r,y, l,y, l,y+4);
        line(l+4,y+5, r-4,y+5, r-4,y+34, l+4,y+34, l+4,y+5);
        if (i%4===1) {
            // Patch leads droop across a row of sockets.
            line(l+11,y+11);
            for (let j=0; j<9; j++) {
                const x=l+11+j*14;
                box(x,y+11,x+8,y+18);
                if (j%2===0 && j<8) {
                    arc(x+18,y+18,14,9+(i*3+j)%7,180,0,8);
                    line(x+32,y+11);
                    line(x+14,y+11);
                } else if (j<8) line(x+14,y+11);
            }
        } else {
            line(l+4,y+19, l+14,y+19);
            ring(l+17,y+19,3,180,8);
            line(l+23,y+19);
            ring(l+26,y+19,3,180,8);
            line(l+36,y+27);
            for (let j=0; j<16; j++) {
                const x=l+36+j*6;
                line(x,y+27, x,y+12, x+2.5,y+12, x+2.5,y+27);
            }
        }
        line(r-4,y+34, r,y+34, r,y+39.4);
    }
    beat(10150);

    // Overhead lines carry it out of the building.
    const poles=[1262,1432], cross=182;
    const sag = (x0,y0,x1,y1,drop) => {
        for (let i=1; i<=14; i++) {
            const u=i/14;
            line(x0+(x1-x0)*u, y0+(y1-y0)*u+drop*4*u*(1-u));
        }
    };
    line(rack.r+34,494, rack.r+34,120);
    sag(rack.r+34,120, poles[0]-38,cross-8, 58);
    for (const [i,x] of poles.entries()) {
        line(x-38,cross-8, x-38,cross, x-20,cross, x-20,cross-8, x-20,cross, x-4,cross, x-4,cross-22, x+4,cross-22, x+4,cross, x+20,cross, x+20,cross-8, x+20,cross, x+38,cross,
            x+38,cross+6, x+4,cross+6, x+28,cross+6, x+4,cross+34, x+4,470, x-4,470, x-4,cross+34, x-28,cross+6, x-38,cross+6, x-38,cross, x+38,cross, x+38,cross-8);
        if (!i) {
            sag(x+38,cross-8, poles[1]-38,cross-8, 26);
            sag(poles[1]-38,cross-8, x+20,cross-8, 30);
            sag(x+20,cross-8, poles[1]-20,cross-8, 27);
            line(poles[1]-20,cross, poles[1]-38,cross);
        }
    }
    sag(poles[1]+38,cross-8, 1536,224, 22);
    beat(11150);

    // The FBI's headquarters in Washington. Each wall maps a flat grid onto
    // a plane that recedes from the near corner. The top floors overhang.
    const wall = (xn,tn,bn, xf,tf,bf, far) => (...uv) => {
        for (let i=0; i<uv.length; i+=2) {
            const a=1-uv[i], b=uv[i]/far, w=a+b;
            const top=(tn*a+tf*b)/w, bottom=(bn*a+bf*b)/w;
            line((xn*a+xf*b)/w, top+(bottom-top)*uv[i+1]);
        }
    };
    const windows = (on, across, top, bottom, rows) => {
        const h=(bottom-top)/rows;
        for (let row=0; row<rows; row++) {
            const t=top+(row+.2)*h, b=top+(row+.8)*h;
            for (let i=0; i<across; i++) {
                const c=row%2 ? across-1-i : i;
                const [p,q]=row%2 ? [c+.82,c+.18] : [c+.18,c+.82];
                on(p/across,t, q/across,t, q/across,b, p/across,b, p/across,t, q/across,t);
            }
        }
    };
    const columns = (on, count, back) => {
        for (let i=0; i<=count; i++) {
            const u=(back ? count-i : i)/count*.955, [p,q]=back ? [u+.045,u] : [u,u+.045];
            on(p,1, p,.76, q,.76, q,1);
        }
    };
    const high = [wall(1650,156,254, 1536,200,274, 1.35), wall(1650,156,254, 1986,224,294, 1.5)];
    const low = [wall(1650,268,474, 1558,284,458, 1.35), wall(1650,268,474, 1958,304,448, 1.5)];
    for (const [i,on] of high.entries()) {
        if (!i) on(1,0);
        on(0,0, 1,0, 1,1, 0,1, 0,.05);
        windows(on, i ? 13 : 4, .05,.95, 2);
        on(0,.95, 0,i);
    }
    low[1](0,0); low[1](1,0); high[1](1,1); low[1](1,0, 0,0);
    low[0](0,0, 1,0); high[0](1,1); low[0](1,0, 1,.74, 0,.74, 0,.02);
    windows(low[0], 4, .02,.73, 5);
    low[0](1,.74, 1,1);
    columns(low[0], 4, true);
    columns(low[1], 9);
    low[1](1,1, 1,0, 1,.74, 0,.74, 0,.02);
    windows(low[1], 12, .02,.73, 5);
    low[1](1,.74, 1,1);
    // The pavement runs back past the poles.
    line(2010,452, 1650,490, 1550,472, 1250,478, 1150,474, 1250,482, 1550,477, 1650,497, 2010,458);
    beat(12650);
    hold(13050);

    // Odigo's program. The dial shows other people who are online.
    const {x:X, y:Y} = screenshot;
    shift(0);
    line(2240,470, 2330,455, X+30,Y+452, X+72,Y+452);
    beat(13350);
    round(X+58,Y+38,X+262,Y+452,14);
    line(X+58,Y+64, X+262,Y+64, X+246,Y+64);
    line(X+246,Y+54, X+234,Y+42, X+240,Y+48, X+246,Y+42, X+234,Y+54, X+226,Y+54, X+214,Y+54, X+214,Y+64, X+70,Y+64, X+70,Y+82);
    for (let i=0; i<5; i++) {
        const x=X+78+i*33;
        line(x,Y+82, x,Y+101, x+30,Y+101, x+30,Y+82, x+15,Y+82);
        ring(x+15,Y+88,4,-90,8);
        line(x+15,Y+82, x+33,Y+82);
    }
    line(X+252,Y+82, X+252,Y+306, X+70,Y+306, X+70,Y+82, X+70,Y+118, X+112,Y+118);
    scribble(X+112,X+208,Y+118,4);
    line(X+70,Y+118, X+70,Y+220, X+74,Y+220);
    ring(X+160,Y+220,86,180,48);
    line(X+80,Y+220);
    ring(X+160,Y+220,80,180,48);
    const person = (x,y,braids) => {
        line(X+x,Y+y+6);
        ring(X+x,Y+y,5.5,90,10);
        if (braids) line(X+x-5,Y+y, X+x-10,Y+y+5, X+x-5,Y+y+1, X+x,Y+y+5, X+x+5,Y+y+1, X+x+10,Y+y+5, X+x+5,Y+y+1, X+x,Y+y+6);
        line(X+x-6,Y+y+8, X+x-6,Y+y+15, X+x-3,Y+y+15, X+x-3,Y+y+22, X+x,Y+y+22, X+x,Y+y+16, X+x,Y+y+22, X+x+3,Y+y+22, X+x+3,Y+y+15, X+x+6,Y+y+15, X+x+6,Y+y+8, X+x,Y+y+6);
    };
    for (const p of [[105,184,0],[140,157,1],[176,157,0],[211,184,0],[176,201,0],[140,201,0],[105,226,1],[140,248,0],[176,248,1],[211,226,1]]) person(...p);
    line(X+240,Y+220, X+246,Y+220, X+252,Y+306, X+252,Y+330, X+230,Y+317);
    arc(X+216,Y+317,15,9,0,360,14);
    line(X+187,Y+317);
    box(X+132,Y+309,X+187,Y+326);
    line(X+132,Y+317, X+119,Y+317);
    arc(X+104,Y+317,15,9,0,360,14);
    line(X+84,Y+318);
    ring(X+70,Y+318,15,0,16);
    line(X+94,Y+336);
    box(X+94,Y+336,X+226,Y+434);
    // The name in longhand, as it appears on the panel.
    const bowl = (x,y,r) => {
        line(X+x-r,Y+y);
        ring(X+x,Y+y,r,180,16);
        arc(X+x,Y+y,r,r,180,0,8);
    };
    line(X+94,Y+392, X+104,Y+392);
    bowl(118,388,12);
    line(X+134,Y+392);
    bowl(146,388,11);
    line(X+157,Y+352, X+157,Y+399, X+166,Y+396, X+167,Y+377, X+167,Y+399, X+173,Y+394);
    bowl(183,388,10);
    line(X+193,Y+377, X+193,Y+410);
    arc(X+183,Y+410,10,9,0,180,8);
    line(X+196,Y+398);
    bowl(208,388,10);
    line(X+226,Y+388);
    for (let i=0; i<4; i++) {
        line(X+232,Y+349+i*27);
        ring(X+242,Y+349+i*27,10,180,14);
    }
    line(X+262,Y+430, X+306,Y+430);
    beat(14450);
    box(X+306,Y+404,X+706,Y+650);
    line(X+306,Y+417);
    scribble(X+322,X+486,Y+417,4);
    line(X+306,Y+417, X+306,Y+430, X+682,Y+430, X+682,Y+423, X+694,Y+411, X+688,Y+417, X+682,Y+411, X+694,Y+423, X+694,Y+430, X+706,Y+430, X+632,Y+430, X+632,Y+434);
    button(X+632,Y+434,X+696,Y+454,3);
    line(X+626,Y+434);
    button(X+562,Y+434,X+626,Y+454,3);
    line(X+562,Y+430, X+338,Y+430, X+338,Y+434, X+327,Y+443, X+316,Y+434, X+338,Y+434, X+338,Y+451, X+316,Y+451, X+316,Y+434, X+316,Y+494, X+322,Y+494);
    for (const [l,r] of [[322,396],[398,469],[471,543],[545,617]]) {
        line(X+l,Y+494, X+l+5,Y+477, X+r-5,Y+477, X+r,Y+494, X+l+14,Y+494, X+l+14,Y+486);
        scribble(X+l+14,X+r-14,Y+486,3);
        line(X+l+14,Y+494, X+r,Y+494);
    }
    line(X+696,Y+494, X+318,Y+494, X+318,Y+506);
    button(X+318,Y+506,X+420,Y+523,3);
    line(X+434,Y+506, X+434,Y+523, X+420,Y+523, X+420,Y+506, X+446,Y+506);
    button(X+446,Y+506,X+470,Y+523,2);
    line(X+483,Y+506, X+483,Y+523, X+470,Y+523, X+470,Y+509, X+496,Y+509);
    for (const l of [496,531]) {
        box(X+l,Y+509,X+l+12,Y+521);
        line(X+l,Y+514, X+l+4,Y+519, X+l+12,Y+509, X+l+25,Y+509);
    }
    line(X+566,Y+506);
    box(X+566,Y+506,X+588,Y+526);
    line(X+577,Y+506, X+577,Y+526, X+577,Y+516, X+566,Y+516, X+588,Y+516, X+596,Y+516);
    box(X+596,Y+506,X+618,Y+526);
    line(X+600,Y+522, X+614,Y+509, X+618,Y+506, X+618,Y+530, X+702,Y+530, X+702,Y+598, X+693,Y+598);
    // The running figure beside the Send button, then the buttons.
    line(X+655,Y+598, X+655,Y+630, X+693,Y+630, X+693,Y+598, X+676,Y+598, X+676,Y+602);
    ring(X+676,Y+606,4,-90,10);
    line(X+675,Y+610, X+664,Y+612, X+661,Y+617, X+664,Y+612, X+675,Y+610, X+685,Y+616, X+688,Y+611, X+685,Y+616, X+675,Y+610, X+672,Y+618, X+680,Y+622, X+677,Y+628, X+680,Y+622, X+672,Y+618, X+664,Y+624, X+658,Y+621, X+655,Y+618);
    for (const [l,r] of [[587,644],[519,577],[387,467],[316,380]]) {
        line(X+r,Y+618, X+l,Y+618, X+l,Y+600);
        button(X+l,Y+600,X+r,Y+618,3);
        line(X+l,Y+618);
    }
    line(X+316,Y+586);
    beat(15150);
    // The text field comes last. The pen stops where the first word would go.
    line(X+694,Y+586, X+694,Y+534, X+316,Y+534, X+316,Y+586, X+316,Y+548, X+329,Y+548);
    beat(15600);
    hold(18000);
    return ink();
}

const ink = drawLine();
const camera = [
    // Time to leave and arrive, zoom and the point to center. The last view
    // lines the drawn windows up with the ones in the picture.
    [0, 0, 1, 370, 280],
    [3900, 4900, 3.05, 530, 281],
    [8100, 8750, 1.15, 800, 386],
    [8700, 9450, 1, 1136, 290],
    [10350, 11450, .9, 1756, 304],
    [12950, 13800, 1.22, screenshot.x+212, screenshot.y+248],
    [14350, 15100, 1.55, screenshot.x+506, screenshot.y+514],
    [15600, 16400, .6825, screenshot.x+360, screenshot.y+398]
];

export default {
    title:'The <em>Odigo</em> warning',
    date:'Reported September 26, 2001',
    place:'Instant messages &nbsp; / &nbsp; Herzliya, Israel',
    alt:'A single line draws two office computers and an empty message window. It follows a cable past a rack of servers to the FBI building and finishes on Odigo’s People Finder and a message box with nothing in it.',
    end:18000,
    beats:[
        [0, 'The office', 'Odigo, an Israeli messaging company, said two employees received messages about two hours before the attacks.', 3950],
        [4150, 'The message', 'Haaretz reported that the messages predicted the attack. An Odigo vice president described a nonspecific threat.', 8100],
        [8300, 'The trace', 'After the attacks, Odigo gave the sender’s internet address to Israeli security services, which passed it to the FBI.', 12950],
        [13100, 'The sender', 'Odigo’s People Finder let users search by interest. The company said neither employee knew the sender.', 18000]
    ],
    photo:{
        src:'scene-25.png',
        label:'The program',
        alt:'Windows from the Odigo program. Ten small yellow figures stand inside a blue dial. Below them, a window called Communication Center has an empty message box.',
        caption:'Odigo’s program · Research copy<br>Original source and date unconfirmed',
        at:[16300,17150],
        mark:[17150,17950],
        // The empty message box, as a share of the picture's width.
        ring:{left:'42%', top:0, marginTop:'66.5%', width:'54%', view:'0 0 300 62', path:'M262 11C186-3 34 1 9 24S60 59 158 58S303 45 291 25S196 4 118 8'}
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
        ctx.lineWidth = 1.75;
        ctx.globalAlpha = 1-.84*reveal;
        const tip = trace(ctx, ink, t, place);
        if (!reveal) dot(ctx, tip);

        ctx.fillStyle = ctx.strokeStyle = '#b44123';
        ctx.lineWidth = 2.6;
        const label = (text, x, y, u, size=26) => {
            const p = place({x,y});
            ctx.globalAlpha = u;
            ctx.font = 'italic '+size+'px Georgia,serif';
            ctx.fillText(text, p.x, p.y);
            return {x:p.x, y:p.y, end:p.x+ctx.measureText(text).width};
        };
        const arrow = (a, bend, b, u) => {
            ctx.globalAlpha = u;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.quadraticCurveTo(bend.x, bend.y, b.x, b.y);
            const angle = Math.atan2(b.y-bend.y, b.x-bend.x);
            for (const side of [-.5,.5]) {
                ctx.moveTo(b.x, b.y);
                ctx.lineTo(b.x-10*Math.cos(angle+side), b.y-10*Math.sin(angle+side));
            }
            ctx.stroke();
        };
        // Two hours is a sixth of the way around the dial.
        const hours = ease(t,2650,3000)*(1-ease(t,4000,4400));
        if (hours) {
            const p = place(clock), from = -37.5, to = from+60*ease(t,2700,3600);
            const rim = (r,a) => [p.x+r*z*Math.cos(a*Math.PI/180), p.y+r*z*Math.sin(a*Math.PI/180)];
            ctx.globalAlpha = hours*.55;
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            for (let a=from, i=0; a<=to; a+=2.2, i++) ctx.lineTo(...rim(i%2 ? clock.r-10 : 9, a));
            ctx.stroke();
            ctx.globalAlpha = hours;
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.arc(p.x, p.y, (clock.r+9)*z, from*Math.PI/180, to*Math.PI/180);
            const end = rim(clock.r+9,to);
            for (const side of [-.45,.6]) {
                const a = to*Math.PI/180+Math.PI/2+side;
                ctx.moveTo(...end);
                ctx.lineTo(end[0]-10*Math.cos(a), end[1]-10*Math.sin(a));
            }
            ctx.stroke();
            label('about two hours', 446, 104, hours*ease(t,3000,3500));
        }
        const blank = ease(t,6750,7300)*(1-ease(t,8150,8500));
        if (blank) {
            const text = label('text withheld', 492, 235, blank);
            const to = place({x:574,y:290});
            arrow({x:text.end+9, y:text.y-8}, {x:to.x+16, y:text.y-6}, to, blank);
        }
        const address = ease(t,9600,10150)*(1-ease(t,10700,11200));
        if (address) {
            const p = place({x:1134,y:291});
            ctx.globalAlpha = address;
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, 92*z, 27*z, -.03, -.4, address*6.6-.4);
            ctx.stroke();
            const text = label('sender’s address', 792, 236, address);
            arrow({x:text.x+90, y:text.y+12}, {x:text.x+104, y:p.y+4}, {x:p.x-101*z, y:p.y+2}, address);
        }
        const passed = ease(t,11150,11800)*(1-ease(t,12950,13400));
        if (passed) {
            const text = label('Israeli security services', 1372, 108, passed, 24);
            const to = place({x:1782,y:134});
            arrow({x:text.end+10, y:text.y-6}, {x:to.x-20, y:text.y-12}, to, ease(t,11700,12300)*passed);
        }
        const fbi = ease(t,12100,12600)*(1-ease(t,12950,13400));
        if (fbi) label('FBI', 1878, 146, fbi, 36);
        // Without the picture, circle the empty box in the drawing itself.
        const empty = reveal ? 0 : ease(t,16500,17500);
        if (empty) {
            const p = place({x:screenshot.x+505,y:screenshot.y+560});
            ctx.globalAlpha = 1;
            ctx.beginPath();
            ctx.ellipse(p.x, p.y, 210*z, 40*z, -.02, -.5, empty*6.7-.5);
            ctx.stroke();
        }
        ctx.restore();
    }
};

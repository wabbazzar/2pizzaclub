import { pen, trace, dot, ease } from '../pen.js?v=4';

// The sheet is 3 panels wide. Each point continues from the previous tip,
// including the transitions across the gutters. Times mark drawing beats.
function drawLine() {
    const {line, beat, hold, shift, ink} = pen();
    function tower(x, y, base, antenna) {
        line(x,base, x,y+9, x+24,y, x+109,y, x+109,base, x+24,base, x+24,y);
        if (antenna) {
            line(x+60,y, x+60,y-6, x+65,y-6, x+67,y-56, x+70,y-6, x+75,y-6, x+75,y, x+24,y);
        }
        // A continuous folded line follows the vertical ribs.
        for (let i = 0; i < 9; i++) {
            const a = x+29+i*9;
            line(a,y+1, a,base-2, a+4,base-2, a+4,y+1);
        }
        line(x+108,y,x+24,y);
        for (let i=0; i<5; i++) {
            const a=x+22-i*4.6, b=y+1+i;
            line(a,b, a,base, a-1.8,base, a-1.8,b);
        }
        line(x,y+9);
        for (const dy of [10, 86, 176]) {
            const h=y+dy;
            line(x,h+9, x+24,h, x+109,h, x+109,h+4, x+24,h+4, x,h+13);
        }
        line(x,base, x+109,base);
    }
    function blocks(x, y, heights, w) {
        for (const [i,h] of heights.entries()) {
            const top=y-h;
            line(x,y, x,top+5, x+w*.32,top+5, x+w*.32,top, x+w*.81,top, x+w*.81,top+5, x+w,top+5, x+w,y);
            if (i%2===0 && h>24) {
                for (let j=0; j<4; j++) {
                    const a=x+w-j*w/5;
                    line(a,y, a,top+10, a-2,top+10, a-2,y);
                }
            }
            x+=w;
            line(x,y);
        }
    }
    // Lower Manhattan from the water.
    line(-5,450, 78,451, 52,456, 137,455, 116,460, 188,462, 65,467, 92,469, 34,472, 155,474,
        173,470, 238,467, 199,464, 320,458, 290,453, 368,450, 60,449, 69,443, 85,443);
    blocks(85,443,[36,57,48,78,101,84,62],23);
    line(246,443, 246,368, 257,368, 257,350, 264,350);
    beat(490);
    tower(264,95,350,true);
    beat(1450);
    line(382,350);
    tower(382,133,350,false);
    beat(2210);
    line(491,364, 500,364, 500,443, 491,443, 491,377, 474,377, 474,360, 456,360, 456,443);
    blocks(236,443,[32,65,53,73,41,68,87,65,55,76],22);
    line(500,443,500,354,514,340,514,323,528,307,542,323,542,341,557,355,557,443);
    for(let i=0;i<6;i++) line(550-i*8,443,550-i*8,362,546-i*8,362,546-i*8,443);
    line(557,443);
    blocks(557,443,[67,44,55,31,39],20);
    line(665,443,676,449,488,450,520,455,427,459,476,463,383,469,439,471,
        321,476,212,481,267,485,183,491,347,489,314,496,494,490,459,484,589,481,
        508,477,620,474,558,469,679,467,630,460,705,457);
    beat(3420);
    hold(3980);

    shift(840);
    line(-86,457, -43,462, 24,462, 37,467, 73,467);
    beat(4600);
    // The street far below, then the projecting wooden platform.
    blocks(73,467,[18,36,28,45,22,14,36,32,54,33,42,28],17);
    line(277,467, 303,467, 303,405, 329,405, 329,467, 368,467, 368,346, 397,337, 397,465, 412,465, 412,335, 368,346,271,376,181,336,181,321,368,282, 368,60, 397,54, 397,277, 412,274, 412,50);
    beat(5300);
    line(415,50, 415,134, 528,111, 528,284, 521,282,521,120,424,141,424,272,415,274,415,134,
        424,134,424,272,181,321,181,336,
        271,376, 524,305, 524,286, 271,356, 181,321, 425,272,
        524,286, 423,271, 181,321,181,336,271,376,271,356);
    for(let i=1;i<=6;i++){
        const l=i/7;
        line(271-90*l,356-35*l, 524-99*l,286-14*l, 271-90*l,356-35*l);
    }
    line(181,321,181,336);
    for(let i=0;i<30;i++){
        const x=181+3*i, y=336+4*i/3;
        line(x,y,x+3,y-12,x+3,y+1);
    }
    line(271,356,524,286,524,305,415,336,415,462);
    beat(6440);
    line(532,440,532,42, 550,39,550,438, 569,433,569,36, 588,33,588,428);
    for(let i=0;i<7;i++){
        const x=589+i*10;
        line(x,428-i*2, x,33-i, x+3,33-i, x+3,428-i*2);
    }
    line(655,415,655,465,665,461,665,410,676,408,676,477,703,477);
    beat(7240);
    hold(7980);

    shift(1680);
    line(-72,477, 0,478,65,485);
    beat(8600);
    // Two walls of cartons converge on the bright window. Each row follows
    // a common vanishing point, with seams, tape and creased flaps.
    function boxes(right) {
        const point=(u,v)=>line(right ? 740-u : u,v);
        const edge=(u,j)=>263+(j-4)*(54-(u-65)*.105);
        for(let row=8;row>0;row--){
            point(65,edge(65,row));
            const edges = row%2===0 ? [65,144,213,266] : [65,119,193,266];
            for (let i=1; i<edges.length; i++) {
                const a=edges[i-1], b=edges[i];
                const m=(a+b)/2;
                if ((row+i)%3===0) {
                    const y=edge(a+9,row)-9;
                    point(a+9,edge(a+9,row));
                    point(a+9,y);
                    for(let j=0;j<7;j++){
                        const x=a+9+j*1.6;
                        point(x,y-6);
                        point(x+.6,y);
                    }
                    point(a+20,edge(a+20,row));
                }
                point(b,edge(b,row));
                point(b,edge(b,row-1));
                point(m+5,edge(m+5,row-1));
                point(m+5,edge(m+5,row-1)+12);
                point(m,edge(m,row-1)+9);
                point(m-5,edge(m-5,row-1)+13);
                point(m-5,edge(m-5,row-1));
                point(a,edge(a,row-1));
                point(a,edge(a,row));
                point(b,edge(b,row));
            }
            point(266,edge(266,row-1));
            point(65,edge(65,row-1));
        }
        point(266,edge(266,0));
    }
    boxes(false);
    beat(9820);
    line(266,131,266,396, 275,403, 283,403, 210,162, 219,160,
        293,401,312,399, 239,155,249,154,322,395,312,399,
        239,155,210,162,275,403,266,396,266,109,309,109, 309,377, 323,377,323,109,
        412,109,412,377,426,377,426,109,474,109,474,377,266,377,
        266,361,309,361,309,353,323,353,323,331);
    blocks(323,331,[32,58,13,44,30,24,36,19],11);
    line(411,331,323,331,323,376,411,376,411,379, 311,379,311,389,440,389,475,403,512,425,645,475,675,479);
    beat(10700);
    boxes(true);
    beat(11980);
    line(474,109,474,377,448,377,448,110,292,110,292,377,324,377,
        349,380,349,393,394,393,394,383,324,383,316,395,
        238,500, 507,500,440,394,320,394, 250,491,490,491,
        434,402,454,402,573,507,633,508);
    beat(12550);
    hold(16000);
    return ink();
}

const ink = drawLine();

export default {
    title:'A balcony on <br>the <em>91st</em> floor',
    date:'March 2000',
    place:'North Tower &nbsp; / &nbsp; Manhattan',
    alt:'A single line traces the Manhattan skyline, a small platform projecting from a tower window and a studio with cartons stacked on both sides.',
    end:16000,
    // Start, label, text and the completed frame for a paused selection.
    beats:[
        [0, 'Skyline', 'The Austrian art collective Gelitin leased a studio on the 91st floor through the Lower Manhattan Cultural Council.', 3700],
        [4000, 'Balcony', 'In March 2000, the artists removed a window pane and put a small wooden balcony outside the North Tower.', 7650],
        [8000, 'Studio', 'Gelitin hid the work behind stacks of cardboard boxes. Visitors could easily take the boxes themselves for the artwork.', 12700],
        [13000, 'The book', 'The group published photographs of the project in 2001 in a book called The B-Thing.', 16000]
    ],
    photo:{
        src:'scene-02.png',
        alt:'Three people between walls of boxes, facing a window.',
        caption:'Studio photograph · Research copy<br>Original date and credit unconfirmed',
        at:[13000,14400],
        mark:[14500,15750]
    },
    paint(ctx, t, reveal) {
        const offset = 840 * (ease(t,3980,4820)+ease(t,7980,8820));
        ctx.save();
        ctx.translate(-offset,0);
        ctx.lineWidth = 1.75;
        ctx.globalAlpha = 1-.84*reveal;
        const tip = trace(ctx, ink, t);
        if (t<13000) dot(ctx, tip);
        ctx.restore();
        // Red pencil circle picks out the high window before we move inside.
        const ring = ease(t,2720,3460);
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
        if (t>5700 && t<8800) {
            const u=ease(t,5700,6500);
            ctx.save();
            ctx.translate(840-offset,0);
            ctx.fillStyle='#b44123';
            ctx.strokeStyle='#b44123';
            ctx.lineWidth=2.2;
            ctx.globalAlpha=u;
            ctx.font='italic 26px Georgia,serif';
            ctx.fillText('The B-Thing',89,203);
            ctx.beginPath();
            ctx.moveTo(231,200);
            ctx.quadraticCurveTo(260,202,270,211+u*88);
            ctx.lineTo(263,211+u*81);
            ctx.moveTo(270,211+u*88);
            ctx.lineTo(274,211+u*78);
            ctx.stroke();
            ctx.restore();
        }
    }
};

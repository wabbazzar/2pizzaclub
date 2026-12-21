"""Draw the source art for the harbor with deterministic lights and reflections."""
from pathlib import Path
from random import Random
r = Random(11)
a=['''<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="460" viewBox="0 0 1100 460">
<defs>
<linearGradient id="sky" x1="0" x2="0" y1="0" y2="1">
<stop stop-color="#0b1953"/><stop offset=".38" stop-color="#4258a7"/><stop offset=".68" stop-color="#e88892"/><stop offset=".84" stop-color="#ffca84"/><stop offset="1" stop-color="#ffe4a1"/>
</linearGradient>
<linearGradient id="sea" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#3a5bb3"/><stop offset=".6" stop-color="#173576"/><stop offset="1" stop-color="#0b1953"/></linearGradient>
<linearGradient id="silver" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#a6c9f5"/><stop offset=".48" stop-color="#54649a"/><stop offset="1" stop-color="#253575"/></linearGradient>
<radialGradient id="halo"><stop stop-color="#ffd473" stop-opacity=".98"/><stop offset="1" stop-color="#ffac68" stop-opacity="0"/></radialGradient>
</defs>''']

def group(name):
    a.append(f'<g id="{name}">')

def end():
    a.append('</g>')

def path(d, c):
    a.append(f'<path d="{d}" fill="{c}"/>')

def line(d, c, w):
    a.append(f'<path d="{d}" stroke="{c}" stroke-width="{w}" fill="none"/>')

def box(x, y, w, h, c):
    path(f'M{x} {y}h{w}v{h}h-{w}Z', c)

def circ(x, y, rad, c):
    a.append(f'<circle cx="{x}" cy="{y}" r="{rad}" fill="{c}"/>')

def star(x, y, w, c):
    path(f'M{x} {y - w}q0 {w} {w} {w}q-{w} 0 -{w} {w}q0 -{w} -{w} -{w}q{w} 0 {w} -{w}', c)
ink = '#091841'
gold = '#ffda80'
snow = '#fff6cd'
box(-80, -10, 1260, 389, 'url(#sky)')
group('Dawn')
circ(708, 212, 226, 'url(#halo)')
circ(708, 212, 103, '#ffe199')
circ(708, 212, 95, '#fff4c0')
end()
for i in range(2):
    group('Stars' + str(i))
    for j in range(23):
        x = r.randrange(55, 1100)
        y = r.randrange(12, 144)
        if j % 6 == 0:
            star(x, y, r.randint(4, 8), snow)
        else:
            circ(x, y, r.choice([1, 1, 1.6]), '#fff8ce')
    end()
for i, (x, y, k, c) in enumerate([(620, 154, 1.14, '#ffccac'), (820, 99, 0.68, '#9083bc'), (257, 173, 1.3, '#db8fa7'), (862, 203, 1.6, '#fbb09e'), (380, 99, 0.6, '#8684c4'), (510, 222, 1.06, '#ffcb95')]):
    group('Cloud' + str(i))
    a.append(f'<g transform="translate({x} {y}) scale({k})">')
    path('M-68 0l46-3q6-8 25-8q22-22 47-7q21-2 28 10q22-2 29 5l47 3Z', c)
    box(-26, 4, 98, 2, c)
    box(82, 4, 13, 2, c)
    end()
    end()
group('Birds')
for x, y, k in [(420, 138, 1), (386, 127, 0.6), (377, 150, 0.78), (453, 115, 0.55), (397, 157, 0.44)]:
    a.append(f'<g transform="translate({x} {y}) scale({k})">')
    path('M-16-5Q-4-5 0 1Q6-5 16-4Q6-3 0 5Q-6-3-16-5', '#202963')
    end()
end()
group('FarCity')
for layer, (lo, hi, c) in enumerate([(42, 111, '#a47298'), (37, 91, '#665992')]):
    x = -30
    while x < 1140:
        w = r.randint(14, 39)
        h = r.randint(lo, hi)
        if r.random() > 0.72:
            h += r.randint(10, 54)
        box(x, 369 - h, w, h, c)
        box(x + 6, 359 - h, w - 9, 10, c)
        if r.random() > 0.4:
            box(x + 10, 342 - h, 2, 20, c)
        x += w - 1
end()
group('Skyline')
for i, (x, y) in enumerate([(525, 52), (607, 65)]):
    box(x, y, 48, 370 - y, 'url(#silver)')
    path(f'M{x + 48} {y}l19 7V365h-19Z', '#fcb487')
    for j in range(1, 16):
        box(x + j * 3, y + 1, 1, 339 - y, '#3b4880')
    for j in range(1, 7):
        path(f'M{x + 48 + j * 3} {y + j}v253h-1v-253Z', '#b27380')
    for top in [y + 12, y + 84, y + 159]:
        box(x, top, 48, 6, '#24366c')
        box(x, top + 4, 48, 1, '#9ea6cf')
        path(f'M{x + 48} {top}l19 7v6l-19-7Z', '#a96576')
    for j in range(42):
        xx = x + r.randrange(0, 15) * 3
        yy = y + 21 + r.randrange(0, 49) * 4
        box(xx, yy, r.choice([2, 2, 5]), 1.8, r.choice([gold, snow, '#c3e9ff']))
    box(x, y, 48, 1.6, snow)
box(547, 23, 3, 30, '#556398')
box(548, 8, 1, 45, '#bed7ea')
group('Beacon')
circ(548, 9, 7, 'url(#halo)')
circ(548, 9, 1.6, '#ffefc5')
end()
for i, (x, w, h) in enumerate([(277, 41, 88), (334, 39, 119), (368, 41, 89), (418, 39, 141), (469, 54, 107), (519, 40, 67), (562, 56, 111), (617, 57, 89), (679, 35, 135), (712, 44, 98), (759, 38, 153), (799, 54, 131), (851, 32, 93), (899, 43, 126), (952, 51, 95), (1031, 50, 87)]):
    y = 363 - h
    shade = ['#28396e', '#192b63', '#293e85', '#2c3d77'][i % 4]
    front = w * 3 // 4
    box(x, y, w, h, shade)
    box(x + front, y, w - front, h, '#8d6685')
    if i in (1, 4, 6, 10, 11):
        box(x + 3, y - 10, w - 6, 10, shade)
        path(f'M{x + 3} {y - 10}l{w // 2 - 3}-21L{x + w - 3} {y - 10}Z', '#457397')
        path(f'M{x + w // 2} {y - 31}L{x + w - 3} {y - 10}h-8Z', '#efa87c')
        box(x + w // 2, y - 41, 1.4, 11, ink)
    elif i in (3, 8, 13):
        for j in range(3):
            box(x + 3 + j * 4, y - 9 * (j + 1), w - 7 - j * 8, 9, shade)
        box(x + w // 2, y - 49, 2, 28, shade)
    else:
        box(x + 4, y - 6, 16, 6, shade)
    for j in range(1, w // 6):
        box(x + j * 6, y + 2, 1, h - 5, '#445288')
    for color in ['#9ac2dd', gold]:
        d = ''
        for l in range(y + 6, 349, 7):
            for j in range(w // 6):
                if r.random() < 0.21:
                    d += f'M{x + 2 + j * 6} {l}h3v2h-3Z'
        if d:
            path(d, color)
end()
group('Pier')
x = -60
while x < 1160:
    w = r.randint(25, 60)
    h = r.randint(16, 51)
    box(x, 369 - h, w, h, ink)
    box(x + 5, 362 - h, 13, 8, ink)
    if r.random() > 0.56:
        box(x + 18, 344 - h, 2, 26, ink)
    x += w
group('Pierlights')
for x in range(0, 1110, 28):
    circ(x, 360, 10, 'url(#halo)')
    circ(x, 360, 1.8, snow)
end()
end()
box(-50, 369, 1200, 100, 'url(#sea)')
for i in range(3):
    group('Waves' + str(i))
    for col in ['#668ac2', '#0e245e', '#32589b']:
        d = ''
        for j in range(27):
            x = r.randint(-30, 1100)
            y = r.randint(371, 456)
            d += f'M{x} {y}h{r.randint(5, 57)}l4 1.4h-18Z'
        path(d, col)
    for x0, c in [(710, gold), (613, '#ac91bd'), (422, '#8881b9'), (832, '#c39dbc')]:
        d = ''
        for j in range(18):
            y = r.randint(370, 449)
            x = x0 + r.randint(-31, 22)
            d += f'M{x} {y}h{r.randint(2, 34)}v1.5h-16Z'
        path(d, c)
    end()
group('Ferry')
group('Wake')
path('M191 424l133-7 17-8 97 5 19 5-90 9-107 2 46-4Z', '#689bce')
path('M218 422l96-4 35-5 97 3 17 3-27 2-74-3-50 6 4-3Z', '#ffd7a6')
end()
group('Hull')
path('M306 400h148l-17 18H322Z', ink)
path('M313 399h133v8H313Z', '#ec6344')
box(323, 385, 112, 14, '#ffa446')
box(337, 374, 79, 10, '#ffcb77')
box(331, 383, 95, 3, ink)
box(355, 362, 11, 12, ink)
box(355, 364, 11, 4, '#ee6546')
box(396, 366, 19, 9, snow)
box(394, 363, 24, 3, ink)
box(406, 350, 2, 13, ink)
for y, n, x in [(389, 14, 325), (377, 10, 338), (368, 2, 398)]:
    for j in range(n):
        box(x + j * 8, y, 5, 4, ink)
line('M318 397h122M315 401h132', snow, 2)
group('Decklight')
circ(407, 350, 11, 'url(#halo)')
circ(407, 350, 2, snow)
end()
end()
end()
group('Bridge')
for dy in [0, 12]:
    line(f'M703 {321 + dy} Q854 {314 + dy} 966 {153 + dy} Q1052 {252 + dy} 1160 {258 + dy}', ink, 3)
for x in range(757, 960, 11):
    t = (x - 703) / 263
    y = int(321 - 14 * t - 154 * t * t)
    line(f'M{x} {y}V{int(317 - (x - 757) * 0.128)}', ink, 1.5)
for x in range(1023, 1151, 12):
    y = int(162 + (x - 1016) * 0.92 - (x - 1016) ** 2 * 0.002)
    line(f'M{x} {y}V276', ink, 2)
path('M702 323L1150 257v16l-448 57Z', ink)
line('M706 323L1150 257', '#feb777', 2)
for x in range(760, 1140, 22):
    circ(x, 315 - (x - 760) * 0.147, 2.2, snow)
path('M950 378V159h6v-12h8v-7h49v6h8v12h6v220h-18V201q-1-14-10-21q-10 8-10 21v177h-9V201q-2-14-10-21q-10 8-10 21v177Z', ink)
line('M950 296V158h6v-12h8v-6h49M980 287v-86q-2-14-10-21M1009 282v-81q-1-14-10-21', '#ed9179', 2)
box(945, 373, 90, 10, ink)
line('M953 162h70M953 169h70', '#334680', 2)
end()
a.append('</svg>')
Path(__file__).with_name('harbor.svg').write_text('\n'.join(a) + '\n')

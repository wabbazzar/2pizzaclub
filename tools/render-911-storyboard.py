"""Render the private storyboard with local photo references.

Run python3 -B tools/render-911-storyboard.py /tmp/storyboard with Pandoc
installed. Place the result next to 911/ and sources/ on the private preview.
The unverified research frames stay outside the public site.
"""
import argparse
import json
from pathlib import Path
import re
import shutil
import subprocess

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('directory', type=Path)
out = parser.parse_args().directory.resolve()
if out == root or root in out.parents:
    parser.error('Choose a private output directory outside the public site.')
out.mkdir(parents=True, exist_ok=True)
md = root / 'tools/911-storyboard.md'
html = subprocess.check_output(
    ['pandoc', '--from', 'gfm', '--to', 'html5', '--wrap=none', md], text=True)
events = json.loads((root / '911/events.json').read_text())
rows = re.findall(r'<td>\d\d · .*?href="../911/#([^"]+)"', html)
if rows != [e['id'] for e in events]:
    raise ValueError('Check storyboard order against the timeline before rendering.')

# Capture, frame, viewport in original pixels, label and description.
frames = {
    2: ('DdKnybcP6FS', 67, 0, 672, 720, 608, 'Studio window and stacked boxes', 'Three figures in an aisle of cartons, facing a bright window.'),
    9: ('DYHf6vexwiv', 62, 20, 366, 548, 303, 'Group portrait', 'Ten people posed in two rows.'),
    12: ('DdKfYLMBEBB', 30, 0, 0, 1332, 592, 'Alternate street view', 'Looking up from a street at the two towers.'),
    15: ('DTQpJYljOjf', 2, 20, 218, 144, 158, 'Uniform portrait', 'Portrait labelled CeeCee Lyles in a saved video.'),
    16: ('DdJv0GDONgc', 4, 40, 531, 640, 441, 'Rooftop view', 'A rooftop and dark smoke seen from below.'),
    18: ('DdIJpxUynS1', 4, 0, 169, 720, 504, 'High view', 'Both towers seen from above.'),
    20: ('DWj5sjVjpK9', 56, 0, 313, 640, 486, 'Office interview', 'Seated interviewee with a lower third identifying Larry Silverstein.'),
    24: ('DdJv0GDONgc', 27, 34, 496, 648, 444, 'Broadcast excerpt', 'A BBC World correspondent with a skyline behind her.'),
    27: ('DWEtPGrkRCF', 3, 0, 102, 884, 657, 'Hearing excerpt', 'C-SPAN broadcast with a witness at the microphone.'),
}

def photo(n):
    code, num, x, y, width, height, title, desc = frames[n]
    dest = f'scene-{n:02d}.png'
    src = root / f'sources/captures/{code}/frames/f{num:03}.png'
    shutil.copyfile(src, out / dest)
    natural = int.from_bytes(src.read_bytes()[16:20], 'big')
    style = f'width:{natural/width:.6%};left:{-x/width:.6%};top:{-y/height:.6%}'
    return f"""<figure><a href="{dest}" aria-label="Open full reference frame for scene {n}">
        <span style="aspect-ratio:{width}/{height}"><img alt="{desc}" style="{style}" src="{dest}"></span></a>
        <figcaption>{title} · <a href="{dest}">Full repost frame ↗</a></figcaption></figure>"""


def row(match):
    num = int(match[1])
    content = match[0].replace('<tr', f'<tr id="scene-{num:02d}"')
    cells = content.split('</td>')
    if len(cells) != 5:
        raise ValueError(f'Check the four columns in scene {num}.')
    if num in frames and num != 2:
        cells[2] += photo(num)
    label = re.search(r'<strong>(.*?)</strong>', cells[3])[1]
    cells[3] = cells[3].replace('<td>', f'<td class="comparison {label.split()[0].lower()}">')
    return '</td>'.join(cells)


nav = """<nav>
<a href="#02--inside-the-studio">The artists</a>
<a href="#how-surprising-is-it">Pseudo-p</a>
<a href="#before-september-11">Before</a>
<a href="#september-11--on-the-clock">Sept 11</a>
<a href="#after-september-11">After</a>
<a href="#local-image-references">Photo notes</a>
</nav>"""
aside = '<aside>' + photo(2) + """<small>Research copy · Source, date and names pending.
The frame includes commentary from a later repost.</small></aside>"""
controls = """<div class="controls"><label><input id="notes" type="checkbox" checked> Show pseudo-p column</label>
<a href="#scene-23">Passport</a><a href="#scene-18">Insurance</a>
<a href="#scene-16">Building 7</a><a href="#scene-08">Options</a></div>"""
html = re.sub(r'<tr[^>]*>\s*<td>(\d\d) · .*?</tr>', row, html, flags=re.S)
html = html.replace('<h2 ', nav + '<section><h2 ', 1).replace('<p><strong>Gelitin,', aside + '<p><strong>Gelitin,')
html = html.replace('<h2 id="how-surprising-is-it">', '</section><h2 id="how-surprising-is-it">')
html = html.replace('<h2 id="before-september-11">', controls + '<h2 id="before-september-11">')
html = html.replace('</strong> — ', '</strong> ', 3)
html = html.replace('<strong>Lead</strong>', '<strong class="lead">Lead</strong>')
html = html.replace('Every selection is open for review.', 'Every selection is open for review. The previews show details from reposts. Open a full frame to see the surrounding material.')

head="""<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>2pizzaclub · September 11 storyboard</title>
<style>
*{box-sizing:border-box}
body{background:#fffbf0;color:#142044;font:1.045rem/1.52 system-ui,sans-serif;margin:0 auto;padding:2.3rem 0 6rem;width:min(93%,1280px)}
header{font:bold 1rem monospace;text-transform:uppercase;letter-spacing:.09em;border-bottom:3px solid;padding:0 0 .7rem;display:flex;justify-content:space-between}
header span{font-size:.83rem;letter-spacing:0}
h1,h2,h3{font-family:Georgia,serif;letter-spacing:-.035em;line-height:1.05;text-wrap:balance}
h1{font-size:clamp(2.4rem,5.6vw,4.7rem);margin:1.5rem 0 .7rem}
h2{font-size:clamp(1.85rem,4vw,2.6rem);margin:2.8rem 0 1rem}
h3{font-size:1.5rem}
p,li{max-width:79ch}
a{color:#163fad;text-underline-offset:.18em}a:hover{background:#ffe37d}
nav{display:flex;flex-wrap:wrap;gap:.65rem 1.5rem;font-weight:650;font-size:.95rem;padding-bottom:1rem;border-bottom:1px solid #c4c2b6}
section{display:flow-root}
section h2{margin-top:1.6rem}
aside{float:right;margin:0 0 2rem 4%;width:43%}
aside small{display:block;font-size:.83rem;color:#43495e;margin-top:.8rem}
figure{margin:1em 0 0;max-width:18rem}
aside figure{margin:0;max-width:none}
figure span{display:block;overflow:hidden;position:relative;background:#f0e9d9}
figure img{display:block;position:absolute}
figcaption{font-size:.79rem;padding:.45rem 0;border-bottom:1px solid #cbc8bb}
table{width:100%;border-collapse:collapse;table-layout:fixed}
th:first-child{width:20%}
th{background:#13234d;color:white;text-align:left;font-size:.9rem;padding:.65rem .8rem}
td{border-bottom:1px solid #c4c2b6;vertical-align:top;padding:1.2rem .85rem;font-size:1rem}
td:first-child{font-size:.87rem;font-variant-numeric:tabular-nums}
td:first-child a{display:block;font:700 1.4rem/1.15 Georgia,serif;margin-top:.45rem}
td strong{font:700 .76rem monospace;display:inline-block;padding:.22rem .35rem;letter-spacing:.04em;text-transform:uppercase;border:1px solid #98978e}
td strong.lead{background:#ffde55;border-color:#ffde55}
#scene-15 figure{width:9rem}
:target{background:#fff0b9;scroll-margin-top:1rem}
code{overflow-wrap:anywhere;font-size:.9rem}
li{margin:.8rem 0}
#three-questions-to-follow + ul{display:grid;grid-template-columns:repeat(3,1fr);gap:1rem;list-style:none;padding:0}
#three-questions-to-follow + ul li{padding:1rem;background:#fff;border-top:4px solid #173e82;margin:0}
#three-questions-to-follow + ul strong{display:block;font:700 1.28rem Georgia,serif;margin-bottom:.6rem}
.controls{display:flex;align-items:center;gap:.8rem 1.4rem;flex-wrap:wrap;padding:.8rem 0;border-block:1px solid #c4c2b6;font-size:.95rem}
.controls label{display:flex;align-items:center;gap:.5rem;cursor:pointer;font-weight:700}
#notes{width:1.25rem;height:1.25rem;accent-color:#173e82}
main:has(#notes:not(:checked)) :is(th:last-child,.comparison){display:none}
.comparison{background:#0e286106}
.comparison strong{display:table;margin-bottom:.4rem;border:0;background:#e6e6e1}
.expected strong{background:#cfecdf}
.unusual strong{background:#ffd4ac}
.model strong{background:#e6dcfc}
.open strong{background:#d6e6ff}
@media(max-width:920px){
#three-questions-to-follow + ul{grid-template-columns:1fr}
.comparison{padding:.75rem;margin-top:.7rem}
.comparison strong::before{content:"Pseudo-p · "}

body{width:90%;font-size:1rem;padding-top:1rem}
header{font-size:.79rem}header span{font-size:.72rem}
aside{float:none;width:auto;margin:1rem 0}
table,tbody,tr,td{display:block;width:100%}
thead{position:absolute;height:1px;width:1px;overflow:hidden;clip-path:inset(50%)}
tr{border-top:2px solid #142044;padding:.7rem 0 1.5rem}
td{border:0;padding:.3rem 0}
td:nth-child(2)::before{content:"THE LINE";font:bold .78rem monospace;display:block;letter-spacing:.08em;margin:.45rem 0;color:#535965}
td:first-child a{font-size:1.55rem}
}
</style><body><header>2pizzaclub <span>PRIVATE REVIEW · 02</span></header><main>"""
(out / 'index.html').write_text(head + html + '</main></body></html>')
print(f'Wrote {len(rows)} scenes and {len(frames)} previews to {out}')

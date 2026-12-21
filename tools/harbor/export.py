"""Transfer the harbor's independent Rive loops to a self-contained SVG."""
from pathlib import Path
from xml.etree import ElementTree as ET

HERE = Path(__file__).resolve().parent
SVG = 'http://www.w3.org/2000/svg'
ET.register_namespace('', SVG)
art = ET.parse(HERE / 'harbor.svg')
board = ET.parse(HERE / 'scene.rml').find('Artboard')
nodes = {n.get('id'): n.get('name') for n in board.iter('Node') if n.get('id')}
active = {n.get('animationId') for n in board.iter('AnimationState')}
for timeline in board.findall('LinearAnimation'):
    assert timeline.get('id') in active
    assert timeline.get('loopValue') in ('pingPong', 'loop')
    reverse = timeline.get('loopValue') == 'pingPong'
    duration = int(timeline.get('duration')) * (2 if reverse else 1)
    for obj in timeline.findall('KeyedObject'):
        group = art.find(f".//*[@id='{nodes[obj.get('objectId')]}']")
        assert group is not None and not group.get('transform')
        for prop in obj.findall('KeyedProperty'):
            attr = prop.get('property')
            keys = list(prop)
            assert attr in ('opacity', 'x', 'y')
            assert all(k.tag == 'KeyFrameDouble' for k in keys)
            times = [int(k.get('frame')) for k in keys]
            values = [k.get('value') for k in keys]
            if reverse:
                times += [duration - t for t in times[-2::-1]]
                values += values[-2::-1]
            assert times[0] == 0 and times[-1] == duration
            if attr == 'opacity':
                animation = ET.SubElement(group, 'animate', attributeName='opacity')
            else:
                animation = ET.SubElement(group, 'animateTransform',
                                          attributeName='transform', type='translate')
                values = [f'{v} 0' if attr == 'x' else f'0 {v}' for v in values]
            if reverse:
                # Each ping-pong track uses one symmetric cubic ease.
                assert len(keys) == 2
                ease = keys[0].find('CubicEaseInterpolator')
                control = ' '.join(ease.get(k) for k in ('x1', 'y1', 'x2', 'y2'))
                assert control == '0.42 0 0.58 1'
                animation.set('calcMode', 'spline')
                animation.set('keySplines', control + ';' + control)
            else:
                assert all(k.get('interpolationType') == 'linear' for k in keys)
            animation.set('keyTimes', ';'.join(f'{t/duration:.7g}' for t in times))
            animation.set('values', ';'.join(values))
            animation.set('dur', f'{duration/60:.7g}s')
            animation.set('repeatCount', 'indefinite')
art.write(HERE.parents[1] / '911/harbor.svg', encoding='unicode')
print(f'Exported {len(active)} state machine layers')

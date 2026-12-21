# New York Harbor

The September 11 timeline opens on an illustrated harbor. The ferry crosses on a 47-second loop. The sun and sky respond to the reader’s position in the filtered list. This is a navigation cue. The dates and times come from the event list. The reader can pause the scene, and reduced motion starts it paused. The SVG clock stops when the header leaves the viewport.

The navy sky (#0b1953) gives the cream title (#fff8e7) a quiet field. The sun, the year and the timeline thumb share a yellow accent (#ffd93d). Georgia carries the title and event names. The interface uses Trebuchet MS with Arial as a fallback, and dates use a monospace face. At desktop width the skyline fades behind the left text. The first pass left the year over a bright cloud and the navigation link over the moving sun. The longer fade and the solid backing behind the link keep both legible. On phones the title and scene stack, with the full width available for touch scrubbing and the selected title on its own line.

## Editing the animation

Run these from this directory with the Rive CLI and Python 3.

```sh
rive . --verify
rive inspect . --summary
rive . --advance=960 --screenshot=build/f960.png
rive . --advance=1140 --screenshot=build/f1140.png
python3 -B export.py
```

Keep the inspection problems list empty. Compare both frames, particularly the boat, wake, water and beacon. Render frames in separate processes because this CLI can return a blank second screenshot in a command session.

The source artwork is `harbor.svg`, drawn by `paint.py` with a fixed seed. The initial SVG import supplied the shapes in `scene.rml`. Edit motion in that Rive file, preserving IDs. If the artwork changes, update the corresponding Rive shapes as well. Reimporting over the board would discard the keyed layers. Verify alignment against the SVG after changes.

The local web export reads the 19 independent looping layers from the Rive state machine. It applies their translations, opacity, timing and easing to the named SVG groups in `../../911/harbor.svg`. It supports this board’s 60 fps linear loops and symmetric cubic ping-pong loops. Additional transitions or new property types would require extending the exporter. The browser plays SVG animations directly. No account or remote player is needed. The initial frame at 19 seconds corresponds to Rive frame 1140.

Serve the repository root on loopback and run `node tools/911-smoke.mjs http://127.0.0.1:PORT` from the root using that port. Check both screen sizes, the first and last event, and a paused frame. The private demo also has `tools/agent-smoke.mjs` for the local model.

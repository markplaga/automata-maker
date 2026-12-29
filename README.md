# Automata Maker

Pick a motion (flap, nod or waddle) and get a hand-cranked wooden figure: the
cams, gears, box and laser-cut parts are worked out for you, shown turning in
3D, and exported as cut files.

![Automata Maker](docs/screenshot.png)

## Running it

No build step. Serve the folder and open it:

```bash
npm start        # python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` directly from disk won't work, because browsers block ES
modules there. Three.js is vendored; only the two web fonts load from outside.

## Ready-made examples

Each folder in `examples/` has SVG and DXF cut sheets, a parts list with build
steps, and a design file you can open in the app.

| Example | Motion |
| --- | --- |
| Night owl | flap |
| Butterfly | flap |
| Pecking hen | nod |
| Longneck | nod |
| Waddling penguin | waddle |
| Stomping robot | waddle |

`npm run examples` regenerates them.

## How a design is worked out

1. **Motion to lift.** The swing and timing you choose become a 3-4-5 polynomial
   motion. A pin in a slot swings the figure, so lift = lever × tan(angle).
2. **Lift to cam.** The rod has a flat foot, so the cam is the curve whose
   support function is base radius + lift. The base circle grows until the
   whole profile is convex.
3. **Waddle uses two cams.** Their lifts always add up to the same number, so
   the body is held in both directions and doesn't rely on gravity.
4. **Gears.** 25° involute teeth, module 2. Teeth are added until the crankshaft
   clears the cams.
5. **Box.** Height, depth and slots follow from the cams, gears and figure.
6. **Cut files.** Lines are offset by half the kerf. In the SVG, red is cut, blue
   is engrave and black is fill; the DXF uses layers CUT, ENGRAVE and FILL. Millimetres.

## Before cutting a full sheet

The geometry is checked in software; none of the designs has been cut and
built yet. Cut one collar and one washer first and adjust the kerf until the
collar pushes onto the dowel by hand and the washer spins.

## Tests

`npm test` checks the six examples plus 144 combinations of figure, size, gearing,
wood and dowel: cams lift by the designed amount, gears mesh without
overlap, pins stay in their slots, parts in the same layer never touch,
and every part fits on its sheet.

## Layout

| File | Purpose |
| --- | --- |
| `js/figures.js` | Figure artwork and example settings |
| `js/mechanism.js` | Cams, gears, box, rods, and the pose at any crank angle |
| `js/geom.js` | 2D geometry |
| `js/nest.js` | Packs parts onto sheets |
| `js/export.js` | SVG and DXF |
| `js/guide.js` | Shopping list and build steps |
| `js/view3d.js`, `js/draw2d.js` | 3D view and flat thumbnails |
| `js/main.js` | Interface |

To add a figure, add an entry to `FIGURES` (and one to `EXAMPLES`) in
`js/figures.js`; the machine is sized around it.

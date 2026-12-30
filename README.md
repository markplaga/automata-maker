# Automata Maker

Line up characters that flap, nod, waddle or bob, give each its own timing, and
get a hand-cranked wooden machine: the cams, gears, box and laser-cut parts are
worked out for you, shown turning in 3D, and exported as cut files.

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

| Scene | Cams | What moves |
| --- | --- | --- |
| Dragon and knight | 4 | wing, tail and head; the knight's sword arm |
| Sea serpent | 7 | a wave along five serpent pieces; a rocking boat |
| Robot band | 7 | a drummer's two arms and head; two dancing robots |
| Farmyard alarm | 5 | two pecking hens, two chicks, a fox behind the fence |
| Penguin parade | 7 | three waddling penguins and a chick |

Single figures: Night owl, Butterfly, Pecking hen, Longneck, Waddling penguin
and Stomping robot.

`npm run examples` regenerates them.

## How a design is worked out

1. **Motion to lift.** The swing and timing you choose become a 3-4-5 polynomial
   motion. A pin in a slot swings the figure, so lift = lever × tan(angle).
2. **Lift to cam.** The rod has a flat foot, so the cam is the curve whose
   support function is base radius + lift. The base circle grows until the
   whole profile is convex.
3. **Waddle uses two cams.** Their lifts always add up to the same number, so
   the body is held in both directions and doesn't rely on gravity. Limbs that
   do rely on it are checked: their weight must stay on the push rod side.
4. **Spacing.** Characters stand as close as their widest swings allow. Shafts
   over about 170 mm get a middle bearing in the gap nearest the centre.
5. **Gears.** 25° involute teeth, module 2. Teeth are added until the crankshaft
   clears the cams.
6. **Box and scenery.** Height, depth, slots and scenery follow from the rest.
7. **Cut files.** Lines are offset by half the kerf. In the SVG, red is cut, blue
   is engrave and black is fill; the DXF uses layers CUT, ENGRAVE and FILL. Millimetres.

## Before cutting a full sheet

The geometry is checked in software; none of the designs has been cut and
built yet. Cut one collar and one washer first and adjust the kerf until the
collar pushes onto the dowel by hand and the washer spins.

## Tests

`npm test` checks every example plus 1,215 other combinations of figure, scene,
scenery, size, gearing, wood and dowel: cams lift by the designed amount,
gears mesh without overlap, pins stay in their slots, parts in the same layer
never touch, and every part fits on its sheet.

## Layout

| File | Purpose |
| --- | --- |
| `js/figures.js` | Figure artwork, scenery and example settings |
| `js/mechanism.js` | Cams, gears, box, rods, and the pose at any crank angle |
| `js/geom.js` | 2D geometry |
| `js/nest.js` | Packs parts onto sheets |
| `js/export.js` | SVG and DXF |
| `js/guide.js` | Shopping list and build steps |
| `js/view3d.js`, `js/draw2d.js` | 3D view and flat thumbnails |
| `js/main.js` | Interface |

To add a figure, add an entry to `FIGURES` and its default timing
to `HABITS` in `js/figures.js`; the machine is sized around it.

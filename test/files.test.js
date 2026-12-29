import test from 'node:test';
import assert from 'node:assert/strict';
import { all, sweep } from './cases.js';
import { nest, onSheet } from '../js/nest.js';
import { sheetSVG, sheetDXF } from '../js/export.js';
import { steps, shopping } from '../js/guide.js';
import { area, offset, circle, rect, selfCrosses, bounds } from '../js/geom.js';

test('every part lands on a sheet, inside it, with no overlap', () => {
  for (const [n, M] of [...all, ...sweep.filter((_, i) => i % 7 === 0)]) for (const [W, H] of [[300, 200], [400, 300], [600, 400]]) {
    const r = nest(M.parts, W, H);
    assert.deepEqual(r.tooBig, [], n);
    assert.equal(r.sheets.flat().length, M.parts.reduce((a, p) => a + p.qty, 0), n);
    for (const s of r.sheets) s.forEach((q, i) => {
      const b = bounds(q.part.outline.map(onSheet(q)));
      assert.ok(b.x0 >= 0 && b.y0 >= 0 && b.x1 <= W && b.y1 <= H, n);
      assert.ok(Math.abs(b.x0 - q.x) < 1e-6 && Math.abs(b.y0 - q.y) < 1e-6, n);
      for (const o of s.slice(i + 1)) assert.ok(q.x + q.w <= o.x || o.x + o.w <= q.x || q.y + q.h <= o.y || o.y + o.h <= q.y, n);
    });
  }
});
test('places match quantities', () => { for (const [n, M] of [...all, ...sweep]) for (const p of M.parts) assert.equal(p.places.length, p.qty, `${n} ${p.name}`); });
test('kerf offset grows by the right amount and stays clean', () => {
  assert.ok(Math.abs(area(offset(rect(0, 0, 10, 10), 0.1)) - 10.2 ** 2) < 1e-6);
  assert.ok(Math.abs(Math.hypot(...offset(circle(5), -0.1)[0]) - 4.9) < 0.002);
  for (const [n, M] of all) for (const p of M.parts) for (const d of [0.075, 0.15]) assert.ok(!selfCrosses(offset(p.outline, d)), `${n} ${p.name} ${d}`);
});
test('exports are finite and complete', () => {
  for (const [n, M] of all) {
    const r = nest(M.parts, 400, 300), svg = sheetSVG(r, 0, 0.15), dxf = sheetDXF(r, 0, 0.15);
    assert.ok(!/NaN|undefined|Infinity/.test(svg + dxf), n);
    assert.ok(svg.includes('width="400mm"') && dxf.endsWith('EOF\n'));
    const cuts = r.sheets[0].reduce((a, q) => a + 1 + q.part.holes.length, 0);
    assert.equal(svg.split('<g id="cut"')[1].match(/<path/g).length, cuts, n);
    assert.ok(!/undefined|NaN/.test(JSON.stringify([steps(M), shopping(M, r)])), n);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { stateAt, poseOf } from '../js/mechanism.js';
import { all, sweep } from './cases.js';
import { TAU, rotate, inside, bounds } from '../js/geom.js';

test('parts that share a layer never run into each other', () => {
  for (const [n, M] of [...all, ...sweep]) {
    const flat = M.parts.filter(p => p.plane === 'XZ').flatMap(p => p.places.map(place => ({ p, place })));
    for (let i = 0; i < 16; i++) {
      const st = stateAt(M, i / 16 * TAU * (M.s.ratio || 1));
      const now = flat.map(({ p, place }) => {
        const { o, a } = poseOf(place, st), pts = rotate(p.outline, a).map(([x, y]) => [x + o[0], y + o[2]]);
        return { p, y: o[1], pts, b: bounds(pts) };
      });
      for (const A of now) for (const B of now) {
        if (A === B || Math.abs(A.y - B.y) >= M.t - 0.01) continue;
        if (A.b.x1 < B.b.x0 || B.b.x1 < A.b.x0 || A.b.y1 < B.b.y0 || B.b.y1 < A.b.y0) continue;
        for (const [x, y] of A.pts) assert.ok(!inside(B.pts, x, y), `${n} step ${i}: ${A.p.name} hits ${B.p.name}`);
      }
    }
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { stateAt, poseOf } from '../js/mechanism.js';
import { all, sweep } from './cases.js';
import { TAU, rotate, inside, selfCrosses, minWall, bounds } from '../js/geom.js';

test('push pins stay inside their slots through a full cycle', () => {
  for (const [n, M] of [...all, ...sweep]) for (let i = 0; i < 48; i++) {
    const st = stateAt(M, i / 48 * TAU * (M.s.ratio || 1));
    for (const d of M.dowels.filter(d => d.turn === 'rod')) {
      const z = d.up + st.lifts[d.rod];
      const mv = M.parts.filter(p => p.place?.turn === 'mover' && p.place.ch === d.ch && p.holes.length);
      const ok = mv.some(p => {
        const { o, a } = poseOf(p.place, st), [u, v] = rotate([[d.x - o[0], z - o[2]]], -a)[0];
        const pinInSlot = h => Array.from({ length: 12 }, (_, q) => [u + 1.5 * Math.cos(q / 12 * TAU), v + 1.5 * Math.sin(q / 12 * TAU)]).every(([x, y]) => inside(h, x, y));
        return p.holes.slice(1).some(pinInSlot);
      });
      assert.ok(ok, `${n} step ${i}: ${d.name}`);
    }
  }
});

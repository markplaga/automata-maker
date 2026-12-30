import test from 'node:test';
import assert from 'node:assert/strict';
import { stateAt, poseOf } from '../js/mechanism.js';
import { all, sweep } from './cases.js';
import { TAU, rotate, inside, selfCrosses, minWall, bounds } from '../js/geom.js';

test('the cut cam lifts its rod by exactly the designed amount', () => {
  for (const [n, M] of [...all, ...sweep]) for (let i = 0; i < 48; i++) {
    const st = stateAt(M, i / 48 * TAU * (M.s.ratio || 1));
    M.rods.forEach((r, j) => {
      const top = bounds(rotate(r.profile, st.th)).y1;
      assert.ok(Math.abs(top - r.base - st.lifts[j]) < 0.03, `${n} step ${i}: ${top - r.base} vs ${st.lifts[j]}`);
    });
  }
});

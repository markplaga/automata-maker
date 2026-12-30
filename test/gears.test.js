import test from 'node:test';
import assert from 'node:assert/strict';
import { stateAt, poseOf } from '../js/mechanism.js';
import { all, sweep } from './cases.js';
import { TAU, rotate, inside, selfCrosses, minWall, bounds } from '../js/geom.js';

test('gears mesh without overlapping', () => {
  const seen = new Set(); // identical gear pairs need testing only once
  for (const [n, M] of [...all, ...sweep]) {
    const key = M.gears && [M.gears.z1, M.gears.z2, M.gears.delta.toFixed(3)].join();
    if (!M.gears || seen.has(key)) continue;
    seen.add(key);
    const [big, small] = ['Cam gear', 'Crank gear'].map(q => M.parts.find(p => p.name.startsWith(q)));
    for (let i = 0; i < 24; i++) {
      const st = stateAt(M, i / 24 * TAU), A = rotate(big.outline, st.th);
      const B = rotate(small.outline, st.crank).map(([x, y]) => [x + M.yCrank, y + M.zCrank - M.zCam]);
      for (const [x, y] of B) assert.ok(!inside(A, x, y), `${n} step ${i}`);
      for (const [x, y] of A) if (Math.hypot(x - M.yCrank, y - M.zCrank + M.zCam) < M.gears.z2 + 3) assert.ok(!inside(B, x, y), `${n} step ${i}`);
    }
  }
});
test('the machine repeats after one cycle and the crank turns clockwise', () => {
  for (const [n, M] of all) {
    const N = M.s.ratio || 1, a = stateAt(M, 0.3), b = stateAt(M, 0.3 + TAU * N);
    assert.ok(Math.abs(a.lifts[0] - b.lifts[0]) < 1e-9 && a.angles.every((v, i) => Math.abs(v - b.angles[i]) < 1e-9), n);
    assert.ok(stateAt(M, 0.4).crank < a.crank, n);
  }
});

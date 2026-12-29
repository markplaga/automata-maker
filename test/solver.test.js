import test from 'node:test';
import assert from 'node:assert/strict';
import { stateAt, poseOf } from '../js/mechanism.js';
import { all, sweep } from './cases.js';
import { TAU, rotate, inside, selfCrosses, minWall, bounds } from '../js/geom.js';

test('examples have no problems and every check passes', () => {
  for (const [n, M] of all) { assert.deepEqual(M.problems, [], n); for (const c of M.checks) assert.ok(c[2], n + ': ' + c[0]); }
});
test('sizes, thicknesses, dowels and ratios all solve cleanly', () => {
  const bad = sweep.filter(([, M]) => M.problems.length).map(([n, M]) => n + ': ' + M.problems[0]);
  assert.deepEqual(bad, []);
});

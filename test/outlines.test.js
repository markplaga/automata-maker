import test from 'node:test';
import assert from 'node:assert/strict';
import { stateAt, poseOf } from '../js/mechanism.js';
import { all, sweep } from './cases.js';
import { TAU, rotate, inside, selfCrosses, minWall, bounds } from '../js/geom.js';

test('no outline crosses itself and all holes are inside', () => {
  for (const [n, M] of [...all, ...sweep]) for (const p of M.parts) {
    assert.ok(!selfCrosses(p.outline), `${n}: ${p.name}`);
    if (p.holes.length) assert.ok(minWall(p) > 1, `${n}: ${p.name}`);
  }
});

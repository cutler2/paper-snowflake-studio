// The checker has to be trusted before anything it checks, so it is proved on hand-made bends.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bendAt, bendFaults, curveFaults, drawCut, followFaults, measure } from './bend-checker.mjs';

// A parabola y = h - x^2 / 2r is tightest at its top, where its radius is r.
const arch = (r, half) => ({ points: [[-half, 0], [half, 0]], via: [[0, half ** 2 / (2 * r)]] });

test('the radius, turn and direction of known curves are measured right', () => {
  for (const [r, half] of [[3, 4], [5, 9], [12, 6]]) {
    const { points: [a, b], via: [m] } = arch(r, half);
    const found = measure(bendAt(a, m, b));
    assert.ok(Math.abs(found.radius - r) < 0.001, `${found.radius} against ${r}`);
    assert.ok(Math.abs(found.turn - (2 * Math.atan(half / r) * 180) / Math.PI) < 0.2);
    assert.ok(found.oneWay);
  }
  const circle = (degrees) => (t) => [7 * Math.cos((t * degrees * Math.PI) / 180), 7 * Math.sin((t * degrees * Math.PI) / 180)];
  assert.ok(Math.abs(measure(circle(170)).radius - 7) < 0.001);
  assert.deepEqual(curveFaults(circle(170), 5), []);
  assert.match(curveFaults(circle(200), 5)[0], /turns/);
});

test('a good bend passes, and one 5% too tight fails', () => {
  for (const r of [3, 4, 5]) {
    assert.deepEqual(bendFaults(arch(r, 8), r), []);
    assert.match(bendFaults(arch(r * 0.95, 8), r)[0], /tighter/);
  }
  const mixed = { points: [[0, 0], [0, 9], [16, 9]], via: [null, [8, 9 + 64 / (2 * 4.75)]] };
  assert.equal(bendFaults(mixed, 5).length, 1, 'in any piece of a cut');
});

test('an S fails', () => {
  const s = (t) => [40 * t, 6 * Math.sin(2 * Math.PI * t)];
  assert.deepEqual(curveFaults(s, 3).filter((f) => /both ways/.test(f)).length, 1);
});

test('paper that follows the bend passes, and paper cut along its chord, or beside it, fails', () => {
  const cut = arch(5, 8);
  assert.deepEqual(followFaults(cut, drawCut(cut)), []);
  assert.match(followFaults(cut, [cut.points])[0], /off the cut/);
  assert.equal(followFaults(cut, drawCut(arch(5.2, 8))).length, 2);
  const [old, stray] = [[[20, 0], [30, 0]], [[20, 5], [30, 5]]];
  assert.deepEqual(followFaults(cut, [...drawCut(cut), old], [old]), []);
  assert.match(followFaults(cut, [...drawCut(cut), stray], [old])[0], /from any cut/);
});

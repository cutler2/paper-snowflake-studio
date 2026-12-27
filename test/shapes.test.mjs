// Criterion 2: every shape, at every height and on both folds, unfolds into six whole shapes. What
// each should look like is written out here, not taken from src/, as [across, up] for a height of 1.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unfold } from '../src/geometry.js';
import { newDesign, tryCut } from '../src/rules.js';

const RIGHT_HALF = {
  house: [[0, 0], [0.4, 0], [0.4, 0.55], [0, 1]],
  tree: [[0, 0], [0.1, 0], [0.1, 0.15], [0.4, 0.15], [0.18, 0.55], [0.3, 0.55], [0, 1]],
  heart: [
    [0, 0], [0.113, 0.125], [0.227, 0.25], [0.333, 0.374], [0.419, 0.497], [0.478, 0.619], [0.5, 0.74],
    [0.491, 0.822], [0.464, 0.887], [0.424, 0.938], [0.373, 0.973], [0.314, 0.993], [0.25, 1], [0.181, 0.991],
    [0.123, 0.965], [0.076, 0.928], [0.04, 0.881], [0.015, 0.831], [0, 0.78],
  ],
};
const HEIGHTS = { easy: [24, 30], medium: [18, 24, 30], hard: [18, 24, 30] };
const TOLERANCE = 0.05; // the heart above is rounded to a thousandth of its height

const sides = (loop) => loop.map((p, i) => [p, loop[(i + 1) % loop.length]]);
const gap = (p, [a, b]) => {
  const d = [b[0] - a[0], b[1] - a[1]];
  const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2)));
  return Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1]);
};
/** Farthest that the corners of either outline are from the other. */
const apart = (a, b) => Math.max(...[[a, b], [b, a]].flatMap(([from, to]) => from.map((p) => Math.min(...sides(to).map((s) => gap(p, s))))));

let combinations = 0;
for (const [level, heights] of Object.entries(HEIGHTS)) {
  for (const shape of Object.keys(RIGHT_HALF)) {
    for (const height of heights) {
      for (const edge of ['point', 'valley']) {
        combinations++;
        test(`${level}: a ${shape} ${height} high on the ${edge} edge unfolds into six whole ones`, () => {
          const at = 38;
          const made = tryCut(newDesign(level), { type: 'shape', shape, edge, at, height });
          assert.ok(made.ok, made.message);
          const holes = unfold(made.design.outline).slice(1);
          assert.equal(holes.length, 6);
          const half = RIGHT_HALF[shape].map(([x, y]) => [x * height, at + y * height]);
          const whole = [...half, ...half.map(([x, y]) => [-x, y]).reverse()].filter((p, i, all) => Math.hypot(p[0] - all.at(i - 1)[0], p[1] - all.at(i - 1)[1]) > 1e-9);
          const left = new Set(holes);
          for (let k = 0; k < 6; k++) {
            // Look along the k-th of these folds, with the outside of the flake up.
            const a = ((60 * k + (edge === 'point' ? 0 : 30)) * Math.PI) / 180;
            const upright = (loop) => loop.map(([x, y]) => [x * Math.sin(a) - y * Math.cos(a), x * Math.cos(a) + y * Math.sin(a)]);
            const hole = [...left].find((l) => apart(upright(l), whole) < TOLERANCE);
            assert.ok(hole, `no ${shape} on fold ${k + 1}`);
            left.delete(hole);
            const seen = upright(hole);
            assert.ok(apart(seen, seen.map(([x, y]) => [-x, y])) < 1e-6, 'its two halves differ');
          }
        });
      }
    }
  }
}
test('that was all 48 combinations', () => assert.equal(combinations, 48));

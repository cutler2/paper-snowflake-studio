// Criterion 12: the outlines of all the shapes, measured from their plain points by a checker of its own.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHAPES } from '../src/config.js';
import { newDesign, tryCut } from '../src/rules.js';
import { followed, narrowPlaces } from './outline-checker.mjs';

// As it was drawn before there were more shapes, to a ten-thousandth of its height.
const HEART_POINTS = [
  [0, 0], [0.125, 0.1134], [0.2496, 0.2274], [0.3738, 0.3325], [0.497, 0.4193], [0.6192, 0.4782], [0.74, 0.5], [0.8218, 0.4905],
  [0.8874, 0.4641], [0.9375, 0.4238], [0.9726, 0.3726], [0.9932, 0.3137], [1, 0.25], [0.9906, 0.1808], [0.9652, 0.123],
  [0.9275, 0.0763], [0.8815, 0.0404], [0.831, 0.015], [0.78, 0],
];
const high = (half, mm) => half.map((p) => p.map((v) => v * mm));

test('the checker itself counts lines and bends, and tells a strip from a tip', () => {
  const round = (r, from, to) => Array.from({ length: 13 }, (_, i) => { const a = from + ((to - from) * i) / 12; return [r - r * Math.cos(a), r * Math.sin(a)]; });
  assert.deepEqual(followed([[0, 0], [0, 5], [5, 5], [5, 0]]), { parts: 3, radius: Infinity });
  const half = followed(round(4, 0, Math.PI));
  assert.ok(half.parts === 1 && Math.abs(half.radius - 4) < 0.05, JSON.stringify(half));
  assert.equal(followed([...round(4, 0, Math.PI / 2), [12, 4], [12, 0]]).parts, 3, 'a line that goes on from a bend');
  assert.equal(followed([...round(4, 0, Math.PI / 2), ...round(4, Math.PI / 2, 0).slice(1).map(([up, out]) => [8 - up, 8 - out])]).parts, 2, 'a bend and a bend back');
  const arrow = (stem) => [[0, 0], [0, stem / 2], [8, stem / 2], [8, 6], [16, 0]];
  assert.deepEqual([narrowPlaces(arrow(2.1), 2), narrowPlaces([[0, 0], [8, 6], [16, 0]], 2)], [[], []]);
  assert.equal(narrowPlaces(arrow(1.8), 2).length, 1);
  assert.equal(narrowPlaces([[0, 0], [0, 6], [7, 0.8], [14, 6], [14, 0]], 2).length, 1, 'a narrow waist');
});

test('12: there are 24, House, Tree and Heart as they always were', () => {
  assert.equal(Object.keys(SHAPES).length, 24);
  assert.deepEqual(SHAPES.house.half, [[0, 0], [0, 0.4], [0.55, 0.4], [1, 0]]);
  assert.deepEqual(SHAPES.tree.half, [[0, 0], [0, 0.1], [0.15, 0.1], [0.15, 0.4], [0.55, 0.18], [0.55, 0.3], [1, 0]]);
  assert.deepEqual(SHAPES.heart.half.map((p) => p.map((v) => Number(v.toFixed(4)))), HEART_POINTS);
  for (const name of ['house', 'tree', 'heart']) assert.ok(SHAPES[name].sizes[0] <= 18, name);
});

test('12: Deer and Cat start where scissors can follow the neck and the whiskers', () => {
  assert.deepEqual([SHAPES.deer.sizes[0], SHAPES.cat.sizes[0]], [20, 16]);
  const [ear, antler] = [SHAPES.deer.half[5], SHAPES.deer.half[12]]; // the two corners its neck lies between
  const neck = Math.hypot(ear[0] - antler[0], ear[1] - antler[1]);
  assert.ok(neck * 20 >= 2 && neck * 19 < 2, `the neck is ${neck * 20} mm`);
});

for (const [shape, { name, half, sizes: [smallest, largest] }] of Object.entries(SHAPES)) {
  test(`12: ${name}: few enough lines and bends, nowhere too narrow, and a place on both creases at every half mm of its sizes`, (t) => {
    const ups = half.map(([up]) => up);
    for (const [from, to] of [[Math.min(...ups), 0], [Math.max(...ups), 1]]) assert.ok(Math.abs(from - to) < 1e-9, `it reaches ${from}`);
    assert.ok([half[0], half.at(-1)].every(([, out]) => Math.abs(out) < 1e-9), 'it starts and ends on the fold');
    assert.ok(half.slice(1, -1).every(([, out]) => out > 0), 'and is off it in between');
    assert.ok(Number.isInteger(smallest) && Number.isInteger(largest) && smallest <= 24 && largest >= 30 && largest <= 40);
    const { parts, radius } = followed(high(half, smallest));
    t.diagnostic(`${name}: ${smallest} to ${largest} mm, ${parts} lines and bends, tightest radius ${radius.toFixed(1)}`);
    assert.ok(parts <= 16, `${parts} lines and bends`);
    assert.ok(radius >= 3, `a bend of ${radius}`);
    assert.deepEqual(narrowPlaces(high(half, smallest), 2), []);
    for (const edge of ['point', 'valley']) {
      let middle = 0; // where the last size had a place, the next one most likely has one too
      for (let height = smallest; height <= largest; height += 0.5) {
        const fits = (one) => tryCut(newDesign(), { type: 'shape', shape, edge, at: one - height / 2, height }, { quick: true }).ok;
        if (!fits(middle)) middle = Array.from({ length: 180 }, (_, i) => i / 2).find(fits);
        assert.ok(middle, `no place at ${height} on ${edge}`);
      }
    }
  });
}

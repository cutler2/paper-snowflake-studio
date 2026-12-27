// Bends in a cut: the limits, the format, and how a drawn line becomes lines and bends.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { along, fit, flatten, loosen, moveEnds, tightest, toCut, toPieces } from '../src/bends.js';
import { DIFFICULTIES } from '../src/config.js';
import { fromData, toData } from '../src/design.js';
import { message, newDesign, tryCut } from '../src/rules.js';
import { bendAt, bendFaults, curveFaults, drawCut, followFaults, measure } from './bend-checker.mjs';
import { gap } from './fold-checker.mjs';
import { seeded, wedgeCuts } from './support.mjs';

const free = (points, via) => ({ type: 'free', points, via });
const load = (difficulty, ...cuts) => fromData({ version: 2, difficulty, cuts });
const apart = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);

test('the tightest radius and the short lines agree with walking the curve', () => {
  const random = seeded(3);
  for (let i = 0; i < 300; i++) {
    const place = () => [random() * 30, random() * 30];
    const piece = { a: place(), b: place(), via: place() };
    const curve = bendAt(piece.a, piece.via, piece.b);
    const { radius } = measure(curve);
    // Three points cannot measure a hairpin smaller than the steps between them.
    if (radius > 1) assert.ok(Math.abs(tightest(piece) - radius) < 0.01 * radius, `${tightest(piece)} against ${radius}`);
    const sides = flatten([piece]).map((p, k, all) => [p, all[k + 1]]).slice(0, -1);
    for (let t = 0; t <= 1; t += 0.01) assert.ok(gap(curve(t), sides) <= 0.0201);
    assert.ok(apart(along(piece, 0.5), piece.via) < 1e-9);
  }
});

for (const [level, { minRadius, maxLines }] of Object.entries(DIFFICULTIES)) {
  // A parabola on the fold, tightest at its top.
  const arch = (radius) => free([[48, 0], [64, 0]], [[56, 64 / (2 * radius)]]);

  test(`${level}: a bend just over the tightest radius is cut, and just under is refused`, () => {
    for (const options of [{ exact: true }, { strict: true }]) {
      const cut = arch(minRadius + 0.02);
      const good = tryCut(newDesign(level), cut, options);
      assert.ok(good.ok, good.code);
      assert.deepEqual(good.design.cuts, [cut], 'it is kept exactly as given');
      assert.deepEqual(followFaults(cut, wedgeCuts(good.design), [[[100, 0], [75, 75 / Math.sqrt(3)]]]), []);
      const bad = tryCut(newDesign(level), arch(minRadius - 0.02), options);
      assert.deepEqual([bad.ok, bad.code], [false, 'too-tight']);
      assert.match(bad.message, new RegExp(`${minRadius} mm`));
    }
    assert.equal(load(level, arch(minRadius - 0.02)).code, 'too-tight');
    assert.ok(load(level, arch(minRadius + 0.02)).ok);
  });

  test(`${level}: pulling a middle point too far stops it at the tightest bend allowed`, () => {
    for (const [a, b] of [[[45, 0], [63, 0]], [[40, 0], [52, 6]], [[50, 0], [61, 15]]]) {
      for (let turn = 0; turn < 360; turn += 15) {
        for (const far of [5, 12, 40]) {
          const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
          const wish = [middle[0] + far * Math.cos((turn * Math.PI) / 180), middle[1] + far * Math.sin((turn * Math.PI) / 180)];
          const { via } = loosen({ a, b, via: wish }, minRadius);
          const beside = Math.abs((b[0] - a[0]) * (wish[1] - a[1]) - (b[1] - a[1]) * (wish[0] - a[0])) > 1e-6;
          assert.deepEqual(curveFaults(bendAt(a, via, b), minRadius), []);
          if (apart(via, wish) < 1e-9 || !beside) continue;
          const { radius } = measure(bendAt(a, via, b));
          assert.ok(radius < minRadius + 0.02, `stopped early, at ${radius}`);
        }
      }
    }
  });

  test(`${level}: a bend counts as one line`, () => {
    const points = Array.from({ length: maxLines + 2 }, (_, i) => [30 + (i * 60) / (maxLines + 1), 5]);
    assert.equal(load(level, free(points, points.slice(1).map((p) => [p[0] - 1, 5.1]))).code, 'too-many-lines');
  });
}

test('moving an end carries the middle point along, and a turned bend is the same bend', () => {
  const piece = { a: [40, 0], b: [60, 0], via: [50, 8] };
  assert.deepEqual(moveEnds(piece, [40, 0], [80, 0]).via, [60, 16]);
  const turned = moveEnds(piece, [0, 40], [0, 60]);
  assert.ok(apart(turned.via, [-8, 50]) < 1e-9);
  assert.ok(Math.abs(tightest(turned) - tightest(piece)) < 1e-9);
});

test('the format holds bends, and still reads version 1', () => {
  const cut = free([[45, 0], [47, 12], [62, 0]], [null, [56, 9]]);
  const { ok, design, message: why } = load('easy', cut);
  assert.ok(ok, why);
  assert.deepEqual(toData(design), { version: 2, difficulty: 'easy', cuts: [cut] });
  const old = [[45, 0], [45, 12], [60, 12], [60, 0]];
  const first = fromData({ version: 1, difficulty: 'easy', cuts: [{ type: 'free', points: old }] });
  assert.deepEqual(first.design, load('easy', free(old)).design);
  assert.deepEqual(first.design, load('easy', free(old, [null, null, null])).design, 'all straight is the same as no bends');
  assert.deepEqual(first.design.cuts, [{ type: 'free', points: old }]);
  const holed = [null, null];
  delete holed[0];
  for (const via of [[], [null], [null, null, null], null, 'ab', [null, 7], [null, [1]], [null, [1, NaN]], [undefined, null], holed, [[1e9, 0], null]]) {
    assert.equal(load('easy', { ...cut, via }).code, 'unreadable', JSON.stringify(via));
  }
});

test('a loaded bend that leaves the paper or runs beside an edge is refused, never changed', () => {
  assert.equal(load('easy', free([[45, 0], [60, 0]], [[52, -6]])).ok, false);
  // Bulges out over the fold part way along.
  assert.equal(load('medium', free([[40, 0], [42, 9], [70, 9], [72, 0]], [null, [56, -4], null])).code, 'leaves');
  assert.equal(load('easy', free([[28, 0], [48, 0.6], [55, 14], [66, 0]], [[38, 0.9], null, null])).code, 'slit');
});

test('a bend that starts gently from an edge is not a slit', () => {
  const cut = free([[40, 0], [58, 12], [66, 0]], [[51, 3.2], null]);
  assert.ok(load('easy', cut).ok, load('easy', cut).message);
});

test('a waiting line is cut exactly or refused with a reason it can act on', () => {
  const box = [[45, 0], [45, 12], [60, 12], [60, 0]];
  const exact = (points, via, level = 'easy') => tryCut(newDesign(level), { type: 'free', points, ...(via && { via }) }, { exact: true });
  assert.deepEqual(exact(box).design.cuts[0].points, box);
  assert.equal(exact(box).adjusted, false);
  const refused = {
    'no-edge': [[[45, 0], [45, 12]], [[45, 0], [45, 12], [60, 12], [60, 0.4]]],
    meets: [[[40, 0], [48, 0], [55, 14], [62, 0]], [[40, 0], [47, 12], [54, 0], [60, 12], [66, 0]], [[28, 0], [48, 0.6], [55, 14], [66, 0]]],
    small: [[[45, 0], [60, 0]], [[50, 0], [52, 4], [54, 0]]],
    centre: [[[9, 0], [16, 5], [24, 0]]],
    crosses: [[[40, 0], [60, 20], [60, 5], [40, 15], [30, 0]]],
  };
  for (const [code, lines] of Object.entries(refused)) {
    for (const points of lines) {
      const result = exact(points, null, 'hard');
      assert.deepEqual([result.ok, result.code], [false, code], JSON.stringify(points));
      assert.ok(result.spot.length > 1);
    }
  }
  assert.equal(message('meets', 'easy'), 'The line meets an edge part way. Move a dot.');
  assert.equal(exact([[45, 0], [60, 0]], [[52, 0]]).code, 'small', 'a Curve not bent yet');
});

test('a drawn line uses the fewest lines and bends, and straight ones where they will do', () => {
  const draw = (f, n = 60) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const shapes = {
    'a straight line': [draw((t) => [40 + 20 * t, 0.4 * Math.sin(10 * Math.PI * t)]), 1, 0],
    'two straight lines': [[...draw((t) => [40 + 10 * t, 14 * t]), ...draw((t) => [50 + 10 * t, 14 - 14 * t]).slice(1)], 2, 0],
    'an arch': [draw((t) => [40 + 20 * t, 40 * t * (1 - t)]), 1, 1],
    'an S': [draw((t) => [40 + 40 * t, 7 * Math.sin(2 * Math.PI * t)]), 2, 2],
  };
  for (const [name, [line, count, bends]] of Object.entries(shapes)) {
    const pieces = fit(line, 8, 0.7, 3);
    assert.deepEqual([pieces.length, pieces.filter((p) => p.via).length], [count, bends], name);
    assert.deepEqual(bendFaults(toCut(pieces), 3), [], name);
    const sides = drawCut(toCut(pieces));
    for (const p of line) assert.ok(gap(p, sides) <= 0.72, name);
  }
  const wild = fit(draw((t) => [40 + 40 * t, 7 * Math.sin(8 * Math.PI * t)]), 3, 0.7, 5);
  assert.ok(wild.length <= 3);
  assert.deepEqual(bendFaults(toCut(wild), 5), []);
  assert.deepEqual(fit([[0, 0], [5, 5], [9, 0]], 3, 0, 5), toPieces([[0, 0], [5, 5], [9, 0]]));
});

// S1 to S7: how hard a flake is to cut, read from its outline. Sizes are mm on the wedge.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { between, flatten, tightest } from '../src/bends.js';
import { SCORE, SHAPES } from '../src/config.js';
import { fromMiddle } from '../src/geometry.js';
import { holds, newDesign, tryCut } from '../src/rules.js';
import { placeOf, score } from '../src/score.js';
import { cutStroke } from '../src/strokes.js';
import { mirror, polar, through, trace, turn } from './drawing.mjs';
import { randomDesign, randomDrawing, randomHole, seeded } from './support.mjs';

const free = (points, via, falls) => ({ type: 'free', points, ...(via && { via }), ...(falls && { falls }) });
const add = (design, cut) => {
  const result = tryCut(design, cut, { strict: true });
  assert.ok(result.ok, `${JSON.stringify(cut)}: ${result.message}`);
  return result.design;
};
const design = (...cuts) => cuts.reduce(add, newDesign());
const judge = (...cuts) => score(design(...cuts).outline);
const shape = (name, height) => ({ type: 'shape', shape: name, edge: 'point', at: 40, height });
/** The points before tightness of one line, whatever paper is round it. */
const plain = (line) => {
  const { before } = score([{ p: [0, -500], edge: 'point' }, ...line.slice(0, -1).map((p) => ({ p, edge: 'cut' })), { p: line.at(-1), edge: 'point' }]);
  return before;
};
const arc = (degrees, r = 8) => trace((t) => { const a = (t * degrees * Math.PI) / 180; return [r * Math.sin(a), r - r * Math.cos(a)]; }, 21);

const TRIM = free([[84, 0], [91, 15.5885]]);
const PETAL = free([[46, 0], [80, 0]], [[63, 13]]);
const DIAMOND = free([[46, 0], [62, 13], [80, 0]]);

test('S1: points before tightness for a straight cut, a petal, a diamond and the shapes', (t) => {
  const cases = { 'straight cut': [TRIM, 3], petal: [PETAL, 4], diamond: [DIAMOND, 5], House: [shape('house', 24), 7], Tree: [shape('tree', 24), 13] };
  for (const [name, [cut, points]] of Object.entries(cases)) {
    const made = judge(cut);
    t.diagnostic(`${name}: ${made.before} points before tightness, ${made.points} in all, ${made.label}`);
    assert.deepEqual([made.before, made.cuts], [points, 1], name);
  }
  const [smallest, largest] = SHAPES.heart.sizes;
  const sizes = Array.from({ length: largest - smallest + 1 }, (_, i) => smallest + i);
  const hearts = sizes.map((height) => judge(shape('heart', height)));
  t.diagnostic(`Heart at ${sizes}: ${hearts.map(({ before, points, label }) => `${before}, ${points}, ${label}`).join('; ')}`);
  for (const { before, lines } of hearts) assert.deepEqual([before, lines], [hearts[0].before, 0]);
  assert.deepEqual(score(newDesign().outline), { points: 0, label: null, fill: 0, cuts: 0, before: 0, lines: 0, corners: 0 });
});

test('S2: a corner trimmed twice is one cut, and cuts joined by a third count once', () => {
  const once = judge(TRIM);
  const twice = judge(TRIM, free([[80, 0], [87, 22.5167]]));
  assert.deepEqual([twice.cuts, twice.before], [1, once.before]);
  const [a, b] = [free([[46, 0], [50, 9], [54, 0]]), free([[62, 0], [66, 9], [70, 0]])];
  const two = judge(a, b);
  const joined = judge(a, b, free([[50, 9], [58, 15], [66, 9]]));
  assert.deepEqual([two.cuts, joined.cuts, joined.before], [2, 1, 9]);
});

const sameOutline = (a, b) => a.outline.length === b.outline.length
  && a.outline.every(({ p, edge }) => b.outline.some((v) => v.edge === edge && Math.hypot(v.p[0] - p[0], v.p[1] - p[1]) < 1e-6));
const told = ({ outline }) => { const { points, label, fill, cuts, before } = score(outline); return [points, label, fill.toFixed(9), cuts, before].join(); };

test('S3: the same outline made in another order, or in more cuts, gives the same points, label and count', (t) => {
  const random = seeded(33);
  /** A notch or an arch on either crease. */
  const small = () => {
    const [at, wide, deep] = [12 + random() * 75, 5.5 + random() * 8, 4 + random() * 7];
    const [points, via] = random() < 0.4 ? [[[at, 0], [at + wide, 0]], [[at + wide / 2, deep]]]
      : [[[at, 0], [at + wide * 0.2, deep], ...(random() < 0.5 ? [[at + wide * 0.8, deep]] : []), [at + wide, 0]], undefined];
    const lay = random() < 0.5 ? (p) => p : ([x, y]) => turn([[x, -y]], 30)[0];
    return free(points.map(lay), via?.map(lay));
  };
  const made = (cuts) => cuts.reduce((one, cut) => one && tryCut(one, cut, { strict: true }).design, newDesign());
  let [reordered, split] = [0, 0];
  for (let tries = 0; (reordered < 40 || split < 40) && tries < 1000; tries++) {
    let one = newDesign();
    for (let i = 0; i < 20 && one.cuts.length < 5; i++) one = tryCut(one, small(), { strict: true }).design ?? one;
    const other = made([...one.cuts].reverse());
    if (one.cuts.length > 1 && other && sameOutline(one, other)) {
      reordered++;
      assert.equal(told(other), told(one));
    }
    // A box beside those cuts, all at once, or half of it and then the rest.
    const [at, wide, deep] = [20 + random() * 50, 14 + random() * 6, 5 + random() * 5];
    const box = (from, to) => free([[from, 0], [from, deep], [to, deep], [to, 0]]);
    const whole = made([...one.cuts, box(at, at + wide)]);
    const parts = made([...one.cuts, box(at, at + wide / 2), free([[at + wide / 2, deep], [at + wide, deep], [at + wide, 0]])]);
    if (whole && parts) {
      split++;
      assert.equal(parts.cuts.length, whole.cuts.length + 1);
      assert.equal(told(parts), told(whole));
    }
  }
  t.diagnostic(`${reordered} made in another order, ${split} in one more cut`);
  assert.ok(reordered >= 40 && split >= 40, `${reordered} reordered, ${split} split`);
});

test('S4: the same cut in any panel, in either Rotate position or the whole view, gives the same points, label and count', () => {
  const strokes = [through(...DIAMOND.points), trace((t) => [45 + 25 * t, 12 * Math.sin(Math.PI * t)]), turn(through([40, 0], [44, 12], [52, 5], [60, 0]), 30)];
  for (const stroke of strokes) {
    const all = [];
    for (let k = 0; k < 6; k++) for (const copy of [turn(stroke, 60 * k), turn(mirror(stroke), 60 * k)]) {
      const { points, label, cuts } = score(cutStroke(newDesign(), copy, 3.4).design.outline);
      all.push([points, label, cuts].join());
    }
    // The whole view follows a hand more loosely, so there the shape is the same but for a small tolerance.
    const { points, label, cuts } = score(cutStroke(newDesign(), stroke, 1.79).design.outline);
    assert.deepEqual([...new Set([...all, [points, label, cuts].join()])], [all[0]]);
  }
});

test('S5: each label has its points, and an equal part of the scale', () => {
  const at = (...points) => points.map((n) => placeOf(n));
  assert.deepEqual(at(3, 15, 16, 25, 26, 40, 41, 100).map(({ label }) => label), ['Easy', 'Easy', 'Medium', 'Medium', 'Hard', 'Hard', 'Expert', 'Expert']);
  assert.deepEqual(at(0, 15, 20, 25, 40, 60, 100).map(({ fill }) => fill), [0, 1 / 4, 3 / 8, 1 / 2, 3 / 4, 1, 1]);
});

test('S6: tightness counts once, for the worst of the thinnest strip, the smallest opening and the tightest bend', () => {
  const box = (from, to, deep) => free([[from, 0], [from, deep], [to, deep], [to, 0]]);
  // The box's first corner is half the strip from the crease across from it. A bend is tightest at its top.
  const strip = (mm) => box(40, 55, (20 - mm / 2) / Math.cos(Math.PI / 6));
  const opening = (mm) => box(50, 50 + mm, 8);
  const bend = (mm) => free([[66, 0], [82, 0]], [[74, 64 / (2 * mm)]]);
  // A bend this tight adds its 6, but only a strip or an opening rules out Easy.
  const cases = [[strip, 9, 7, 5], [opening, 11, 8, 6], [bend, 6, 4.5, 3.5]];
  for (const [make, ...sizes] of cases) {
    // With another cut or two the total can be past 16, which is the least for the tightest.
    const rest = make === strip ? [free([[72, 0], [77, 6], [84, 0]])] : [{ ...shape('tree', 24), edge: 'valley' }];
    sizes.forEach((mm, i) => {
      const { points, before, label } = judge(make(mm));
      assert.equal(points, [before, before + 3, make === bend ? 10 : 16][i], `${make.name} ${mm}`);
      assert.equal(label, i < 2 || make === bend ? 'Easy' : 'Medium');
      const more = judge(...rest, make(mm));
      if (more.before >= 10) assert.equal(more.points - more.before, [0, 3, 6][i], `${make.name} ${mm}, with more cuts`);
    });
  }
  const all = judge(strip(5), bend(3.5), free([[20, 0], [21, 5], [25, 5], [26, 0]]));
  assert.deepEqual([all.cuts, all.points - all.before], [3, 6]);
  // One straight cut parallel to the outside, that leaves a ring 5 wide.
  const ring = judge(free([[100 - 5 / Math.cos(Math.PI / 6), 0], polar(100 * Math.cos(Math.PI / 6) - 5, 30)], undefined, 'center'));
  assert.deepEqual([ring.before, ring.points, ring.label], [3, 16, 'Medium']);
});

test('S6: a line right across the panels has no opening to get into, and one to the outside does', () => {
  const across = (r) => free([[r, 0], polar(r, 30)], undefined, 'center');
  assert.equal(judge(across(12)).points, 3); // its ends are 6 apart
  const corner = judge(free([[95, 0], [97, 5.19615]]));
  assert.deepEqual([corner.before, corner.points], [3, 16]);
});

test('S6: the tightest radius is that of the bend itself, also where a later cut has shortened it', () => {
  const random = seeded(5);
  let [whole, cut] = [0, 0];
  while (whole < 200 || cut < 200) {
    const wide = 10.5 + random() * 15;
    const bend = { a: [48, 0], b: [48 + wide, 0], via: [48 + random() * wide, 2 + random() * 8] };
    if (tightest(bend) < 3) continue;
    const line = flatten([bend]);
    const from = random() < 0.5 ? 0 : random() * 0.3 * (line.length - 1);
    const first = Math.floor(from);
    const start = [0, 1].map((k) => line[first][k] + (from - first) * (line[first + 1][k] - line[first][k]));
    const radius = tightest(between([bend], from, line.length - 1)[0]);
    const ends = Math.hypot(start[0] - bend.b[0], start[1]);
    // Close to a step, a hundredth either way decides. Elsewhere there is only one right answer.
    if ([4, 5].some((step) => Math.abs(radius - step) < 0.05) || ends < 10.1) continue;
    if (from) cut++;
    else whole++;
    // Laid with both ends on the crease.
    const [u, v] = [(bend.b[0] - start[0]) / ends, -start[1] / ends];
    const kept = [start, ...line.slice(first + 1)].map((p) => [p[0] - start[0], p[1] - start[1]]).map(([x, y]) => [48 + x * u + y * v, y * u - x * v]);
    const { points, before } = score([{ p: [0, 0], edge: 'point' }, ...kept.slice(0, -1).map((p) => ({ p, edge: 'cut' })),
      { p: kept.at(-1), edge: 'point' }, { p: [100, 0], edge: 'trim' }, { p: polar(100 * Math.cos(Math.PI / 6), 30), edge: 'valley' }]);
    assert.equal(before, 4);
    assert.equal(points, radius >= 5 ? 4 : radius >= 4 ? 7 : 10, `radius ${radius}`);
  }
});

test('S7: steps and nicks too small to see do not count, corners do from 25 degrees, and curves by the half turn', () => {
  assert.equal(plain([[0, 0], [20, 0]]), 3);
  assert.equal(plain([[0, 0], [10, 0], [10, 0.5], [20, 0.5]]), 3, 'a step');
  assert.equal(plain([[0, 0], [10, 0], [10.2, 0.5], [10.4, 0], [20, 0]]), 3, 'a nick');
  const corner = (degrees) => plain([[0, 0], [10, 0], [10 + polar(10, degrees)[0], polar(10, degrees)[1]]]);
  assert.deepEqual([corner(20), corner(30)], [4, 5], 'two lines, and a corner only from 25');
  assert.deepEqual([170, 200].map((degrees) => plain(arc(degrees))), [4, 6]);
  // A corner is still there if its very tip was cut off.
  assert.equal(plain([[0, 0], [9.7, 0], [10, 0.3], [10, 10]]), 5);
  // Straight into a curve and out again, and an S.
  assert.equal(plain([[-20, 0], ...arc(170)]), 5);
  const [x, y] = arc(120).at(-1);
  assert.equal(plain([...arc(120), ...arc(120).slice(1).map((p) => { const [u, v] = polar(1, 120); return [x + p[0] * u + p[1] * v, y + p[0] * v - p[1] * u]; })]), 6);
});

test('S7: two straight lines within 5 degrees of each other are one, and a few short ones are not a curve', () => {
  assert.equal(judge(free([[84, 0], [87.77, 7.67], [91, 15.59]])).before, 3);
  assert.equal(plain([[0, 0], [4, 0], [4 + polar(4, 20)[0], polar(4, 20)[1]]]), 4, 'two, 20 degrees apart');
  assert.equal(plain([[0, 0], [4, 0], [4 + polar(4, 20)[0], polar(4, 20)[1]], [4 + polar(4, 20)[0] + polar(4, 40)[0], polar(4, 20)[1] + polar(4, 40)[1]]]), 5, 'three');
});

/** The folded triangle turned over: the same flake, with its outline walked the other way. */
function turnedOver(outline) {
  const other = { point: 'valley', valley: 'point' };
  return fromMiddle(outline.map(({ p }, i) => {
    const { edge } = outline.at(i - 1);
    return { p: turn([[p[0], -p[1]]], 30)[0], edge: other[edge] ?? edge };
  }).reverse());
}

/** Whether the thinnest strip is right at a step of the scale, where rounding in the hundredths of a mm decides. */
const isAtStep = ({ outline }) => SCORE.tightness.some(({ strip }) => strip && holds(outline, strip - 0.02) !== holds(outline, strip + 0.02));

test('S3: which way round the outline is walked makes no difference', (t) => {
  const all = [randomDrawing(41), randomDesign(38), randomDesign(147), randomDesign(180), randomHole(24), randomHole(45), randomHole(51)];
  for (let seed = 1; seed <= 60; seed++) all.push(randomDrawing(1000 + seed), randomDesign(1000 + seed), randomHole(1000 + seed));
  const atStep = all.filter((flake, i) => {
    const [one, other] = [flake, { outline: turnedOver(flake.outline) }].map(told);
    if (one === other) return false;
    assert.ok(isAtStep(flake), `flake ${i}: ${one} and ${other}`);
    return true;
  });
  t.diagnostic(`${atStep.length} of ${all.length} differ, with a strip right at a step`);
  assert.ok(atStep.length <= 1, `${atStep.length} differ`);
});

// Cuts that split the flake in two: which piece stays, what may go, and how it is kept. Sizes are mm on the wedge.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIFFICULTIES } from '../src/config.js';
import { atDifficulty, fromData, toData } from '../src/design.js';
import { area, unfold } from '../src/geometry.js';
import { message, newDesign, tryCut } from '../src/rules.js';
import { cutStroke } from '../src/strokes.js';
import { hole } from './designs.mjs';
import { circle, polar, through, trace, turn } from './drawing.mjs';
import { inside } from './fold-checker.mjs';
import { LEVELS } from './support.mjs';

const free = (points, falls) => ({ type: 'free', points, ...(falls && { falls }) });
/** A line from fold to fold, square to the line between them, `r` out along both. */
const across = (r) => [[r, 0], polar(r, 30)];
const exact = (design, points, options) => tryCut(design, free(points), { exact: true, ...options });
const cut = (design, points, options) => {
  const result = exact(design, points, options);
  assert.ok(result.ok, `expected a cut, got ${result.code}`);
  return result.design;
};
const reloads = (design) => assert.deepEqual(fromData(JSON.parse(JSON.stringify(toData(design)))).design, design);
const paper = (design) => area(design.outline.map((v) => v.p));
const easy = newDesign('easy');

test('a line from fold to fold splits the flake, and takes the nearer piece unless told otherwise', () => {
  const near = exact(easy, across(24));
  assert.deepEqual([near.ok, near.splits, near.falls], [true, true, 'center']);
  assert.ok(hole(near.design));
  const far = exact(easy, across(75));
  assert.deepEqual([far.ok, far.splits, far.falls], [true, true, 'outside']);
  assert.ok(!hole(far.design));
  for (const r of [24, 60]) {
    const [middle, outside] = ['center', 'outside'].map((falls) => exact(easy, across(r), { falls }));
    assert.deepEqual([middle.falls, outside.falls, hole(middle.design), hole(outside.design)], ['center', 'outside', true, false]);
    // The two pieces are all the paper there was, and each cut keeps what the other takes.
    assert.ok(Math.abs(paper(middle.design) + paper(outside.design) - paper(easy)) < 1e-6);
    assert.ok(Math.abs(Math.abs(area(middle.removed)) - paper(outside.design)) < 1e-6);
    assert.deepEqual(middle.design.cuts, [free(across(r), 'center')]);
    assert.deepEqual(outside.design.cuts, [free(across(r))], 'the design says nothing if the center stays');
    [middle, outside].forEach(({ design }) => reloads(design));
  }
});

test('the first choice goes by the whole line, and by the edge of the hole once there is one', () => {
  // One end is near the center, but most of the line is not.
  assert.equal(exact(easy, [[22, 0], [70, 14], polar(70, 30)]).falls, 'outside');
  assert.equal(exact(easy, [[60, 0], [24, 5], polar(20, 30)]).falls, 'center');
  const holed = cut(easy, across(30), { falls: 'center' });
  assert.equal(exact(easy, across(50)).falls, 'outside');
  assert.equal(exact(holed, across(50)).falls, 'center');
});

test('C3: bites, notches and trimmed corners have only one piece that can go', () => {
  const lines = { notch: [[46, 0], [60, 13], [78, 0]], corner: [[70, 0], polar(88, 20)], 'the other corner': [polar(60, 30), polar(88, 12)] };
  for (const [name, points] of Object.entries(lines)) {
    const [as, asked] = [undefined, 'center'].map((falls) => tryCut(easy, free(points), { falls, reach: 5 }));
    assert.deepEqual([as.ok, as.splits, as.falls], [true, false, null], name);
    assert.deepEqual(asked.design, as.design, `${name}: asking changes nothing`);
  }
});

for (const level of LEVELS) {
  const { tip, centre } = DIFFICULTIES[level];
  test(`${level}: the middle can go from ${tip} mm out, and stay from ${centre}`, () => {
    // A line at 15 degrees either way is nearest the center in its middle.
    const at = (r) => across(r / Math.cos(Math.PI / 12));
    const try1 = (r, falls) => exact(newDesign(level), at(r), { falls });
    assert.ok(try1(tip + 0.05, 'center').ok);
    assert.deepEqual([try1(tip - 0.05, 'center').code, try1(tip - 0.05, 'center').splits], ['small', true]);
    assert.ok(try1(centre + 0.05, 'outside').ok, try1(centre + 0.05, 'outside').code);
    assert.equal(try1(centre - 0.05, 'outside').code, 'tiny-middle');
    // A loaded design has no Flip cut to be told about.
    assert.equal(tryCut(newDesign(level), free(at(centre - 0.05)), { strict: true }).code, 'centre');
    // With a hole, what is left between it and the line still has to be a flake worth keeping.
    const holed = cut(newDesign(level), at(tip + 0.05));
    assert.equal(exact(holed, at(centre - 0.05), { falls: 'outside' }).code, 'tiny-middle');
  });
}

test('C4: a second line makes the one hole larger, or trims the outside, and never brings paper back', () => {
  const first = cut(easy, across(24));
  const second = exact(first, across(34));
  assert.equal(second.falls, 'center');
  assert.ok(hole(second.design) && paper(second.design) < paper(first));
  const trimmed = exact(first, across(70));
  assert.equal(trimmed.falls, 'outside');
  assert.ok(hole(trimmed.design));
  // Inside the hole there is nothing to cut.
  assert.equal(exact(first, across(15)).ok, false);
  assert.equal(cutStroke(first, circle([0, 0], 14), 1.79).ok, false);
  [second.design, trimmed.design].forEach(reloads);
});

test("C4: a bite on the hole's edge, or from it to a crease, changes the hole's shape", () => {
  const holed = cut(newDesign('medium'), across(26));
  const edge = (t) => [0, 1].map((k) => 26 * (1 - t) * [1, 0][k] + t * polar(26, 30)[k]);
  const lines = { bite: [edge(0.1), [40, 4], [40, 14], edge(0.9)], 'to the point crease': [edge(0.5), [44, 6], [44, 0]] };
  for (const [name, points] of Object.entries(lines)) {
    const result = exact(holed, points);
    assert.ok(result.ok, `${name}: ${result.code}`);
    assert.deepEqual([result.splits, hole(result.design), unfold(result.design.outline).length], [false, true, 2], name);
    assert.ok(paper(result.design) < paper(holed));
    reloads(result.design);
    // The shaped hole can be cut again.
    const again = exact(result.design, across(60), { falls: 'center' });
    assert.ok(again.ok && hole(again.design), `${name}: ${again.code}`);
  }
});

test('C5: a line from the hole to the outside is refused, whatever was asked for', () => {
  const holed = cut(easy, across(24));
  const before = JSON.stringify(holed);
  for (const falls of [undefined, 'center', 'outside']) {
    const result = exact(holed, [[22.3923, 6], [88, 20.7846]], { falls });
    assert.equal(result.ok, false);
    assert.deepEqual([result.code, result.splits, result.removed], ['joins', false, null]);
  }
  const drawn = cutStroke(holed, through([15, 4], [100, 25]), 3.4);
  assert.deepEqual([drawn.ok, drawn.code], [false, 'joins']);
  assert.equal(drawn.message, 'That would cut the flake into pieces. Stop before the center hole.');
  assert.equal(JSON.stringify(holed), before);
});

test('the narrowest bridge holds for the ring that is left, on both sides of it', () => {
  for (const level of LEVELS) {
    const { bridge } = DIFFICULTIES[level];
    const holed = cut(newDesign(level), across(40), { falls: 'center' });
    // Parallel lines, so the ring is as wide between them all the way round.
    const wider = (by) => across(40 + by / Math.cos(Math.PI / 12));
    assert.ok(exact(holed, wider(bridge + 0.05), { falls: 'outside' }).ok, level);
    assert.equal(exact(holed, wider(bridge - 0.05), { falls: 'outside' }).code, 'bridge', level);
  }
});

test('the center zone stops mattering once there is a hole', () => {
  const nibble = [[13, 0], [19, 5.5], [25, 0]];
  assert.equal(exact(newDesign('medium'), nibble).code, 'centre');
  const holed = cut(newDesign('medium'), across(7));
  assert.notEqual(exact(holed, nibble).code, 'centre');
});

test('C9: a circle round the center is one centered hole, wherever it was begun, and is never moved to a crease', () => {
  for (const level of LEVELS) {
    for (const start of [0, 0.13, 0.4, 0.77]) {
      const { ok, code, design, falls, notice } = cutStroke(newDesign(level), circle([0, 0], 22, start), 1.79);
      assert.ok(ok, code);
      assert.deepEqual([falls, notice, design.cuts.length], ['center', null, 1]);
      const [, ring] = unfold(design.outline);
      for (const p of ring) assert.ok(Math.abs(Math.hypot(...p) - 22) < 1.5);
    }
    const off = cutStroke(newDesign(level), circle([4, 3], 22), 1.79);
    assert.ok(off.ok && hole(off.design) && off.notice !== 'moved');
  }
});

test('C9: a loop round the center starts with the middle falling away, whatever its size, and a line does not', () => {
  for (const level of LEVELS) {
    for (const r of [22, 45, 60, 72]) {
      for (const start of [0, 0.13, 0.4]) {
        const drawn = cutStroke(newDesign(level), circle([0, 0], r, start), 1.79);
        assert.ok(drawn.ok, `${level}, ${r}: ${drawn.code}`);
        assert.deepEqual([drawn.falls, drawn.asked, hole(drawn.design)], ['center', 'center', true], `${level}, ${r}`);
      }
      // Its ends may be some way apart.
      const open = cutStroke(newDesign(level), trace((t) => polar(r, 3 + 320 * t)), 1.79);
      assert.deepEqual([open.falls, open.asked], ['center', 'center'], `${level}, ${r}, open`);
    }
    // Also when that is refused, so that it waits with the middle tinted.
    const thin = cutStroke(newDesign(level), circle([0, 0], 84), 1.79);
    assert.deepEqual([thin.code, thin.falls, thin.asked], ['bridge', 'center', 'center']);
  }
  const line = cutStroke(easy, trace((t) => polar(60, 200 * t)), 1.79);
  assert.deepEqual([line.falls, line.asked], ['outside', null]);
  assert.equal(cutStroke(easy, circle([62, 0], 12), 1.79).asked ?? null, null);
});

test('C4: the ring that a larger hole takes has to be wide enough to cut off, and the first tip does not', () => {
  for (const level of LEVELS) {
    const { minCircle, tip } = DIFFICULTIES[level];
    const holed = cut(newDesign(level), across(30), { falls: 'center' });
    const wider = (by) => exact(holed, across(30 + by / Math.cos(Math.PI / 12)), { falls: 'center' });
    for (const by of [0.06, minCircle - 0.05]) assert.deepEqual([wider(by).code, wider(by).splits], ['small', true], `${level}, ${by}`);
    assert.ok(wider(minCircle + 0.05).ok, level);
    // No circle of this size fits in the tip itself.
    assert.ok(exact(newDesign(level), across((tip + 0.05) / Math.cos(Math.PI / 12))).ok, level);
  }
});

test('C1, C2: strokes across the panels from any side, at any crease', () => {
  for (const degrees of [0, 30, 180, 270]) {
    const line = (r) => turn(trace((t) => polar(r, 36 * (t - 0.5) * 2)), degrees);
    assert.equal(cutStroke(easy, line(24), 3.4).falls, 'center');
    assert.equal(cutStroke(easy, line(80), 3.4).falls, 'outside');
  }
});

test('the format keeps which piece fell away, and refuses it where it cannot be', () => {
  const load = (...cuts) => fromData({ version: 2, difficulty: 'easy', cuts });
  assert.ok(hole(load(free(across(24), 'center')).design));
  assert.ok(!hole(load(free(across(24))).design), 'without it the center stays');
  assert.ok(!hole(fromData({ version: 1, difficulty: 'easy', cuts: [free(across(24), 'center')] }).design), 'version 1 has no such field');
  const wrong = load(free([[46, 0], [60, 13], [78, 0]], 'center'));
  assert.deepEqual([wrong.ok, wrong.code, wrong.message], [false, 'not-across', message('not-across', 'easy')]);
  for (const falls of ['outside', 'middle', null, 1, ['center']]) assert.equal(load({ ...free(across(24)), falls }).code, 'unreadable', JSON.stringify(falls));
  const bent = { type: 'free', points: across(24), via: [polar(26, 15)], falls: 'center' };
  assert.deepEqual(load(bent).design.cuts, [bent]);
  assert.equal(load(free(across(7), 'center')).code, 'small');
});

test('a hole too near the center for a lower difficulty has to stay at its own', () => {
  const hard = cut(newDesign('hard'), across(6));
  assert.deepEqual(atDifficulty(hard, 'medium'), null);
  assert.ok(hole(atDifficulty(cut(easy, across(24)), 'hard')));
});

test('paper and gap are the right way round with a hole', () => {
  const loops = unfold(cut(cut(easy, across(24)), [[46, 0], [60, 13], [78, 0]]).outline);
  assert.equal(loops.length, 8);
  assert.deepEqual([[0, 0], [15, 5], [35, 0], [60, 2], [90, 0]].map((p) => inside(p, loops)), [false, false, true, false, true]);
  assert.ok(area(loops[0]) > 0 && loops.slice(1).every((loop) => area(loop) < 0));
});

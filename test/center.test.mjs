// Cuts that split the flake in two: which piece stays, what may go, and how it is kept. Sizes are mm on the wedge.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITS } from '../src/config.js';
import { fromData, toData } from '../src/design.js';
import { area, unfold } from '../src/geometry.js';
import { message, newDesign, tryCut } from '../src/rules.js';
import { cutStroke } from '../src/strokes.js';
import { hole } from './designs.mjs';
import { circle, polar, through, trace, turn } from './drawing.mjs';
import { inside } from './fold-checker.mjs';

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
const fresh = newDesign();

test('a line from fold to fold splits the flake, and takes the nearer piece unless told otherwise', () => {
  const near = exact(fresh, across(24));
  assert.deepEqual([near.ok, near.splits, near.falls], [true, true, 'center']);
  assert.ok(hole(near.design));
  const far = exact(fresh, across(75));
  assert.deepEqual([far.ok, far.splits, far.falls], [true, true, 'outside']);
  assert.ok(!hole(far.design));
  for (const r of [24, 60]) {
    const [middle, outside] = ['center', 'outside'].map((falls) => exact(fresh, across(r), { falls }));
    assert.deepEqual([middle.falls, outside.falls, hole(middle.design), hole(outside.design)], ['center', 'outside', true, false]);
    // The two pieces are all the paper there was, and each cut keeps what the other takes.
    assert.ok(Math.abs(paper(middle.design) + paper(outside.design) - paper(fresh)) < 1e-6);
    assert.ok(Math.abs(Math.abs(area(middle.removed)) - paper(outside.design)) < 1e-6);
    assert.deepEqual(middle.design.cuts, [free(across(r), 'center')]);
    assert.deepEqual(outside.design.cuts, [free(across(r))], 'the design says nothing if the center stays');
    [middle, outside].forEach(({ design }) => reloads(design));
  }
});

test('C3: the first choice is the smaller part of the paper there is, wherever the ends of the line are, also once there is a hole', () => {
  // One end is near the center, but most of the line is not.
  assert.equal(exact(fresh, [[22, 0], [80, 14], polar(80, 30)]).falls, 'outside');
  assert.equal(exact(fresh, [[22, 0], [70, 14], polar(70, 30)]).falls, 'center');
  assert.equal(exact(fresh, [[60, 0], [24, 5], polar(20, 30)]).falls, 'center');
  const holed = cut(fresh, across(30), { falls: 'center' });
  // Of the whole paper, the middle is less than half as far as 65.8 mm out, where the two are the same, and with a hole a little further.
  for (const [design, r, falls] of [[fresh, 50, 'center'], [fresh, 65, 'center'], [fresh, 67, 'outside'], [holed, 50, 'center'], [holed, 67, 'center'], [holed, 75, 'outside']]) {
    const result = exact(design, across(r));
    assert.equal(result.falls, falls, `${r}`);
    assert.ok(Math.abs(area(result.removed)) <= paper(design) / 2, `${r}`);
  }
});

test('C3: bites, notches and trimmed corners have only one piece that can go', () => {
  const lines = { notch: [[46, 0], [60, 13], [78, 0]], corner: [[70, 0], polar(88, 20)], 'the other corner': [polar(60, 30), polar(88, 12)] };
  for (const [name, points] of Object.entries(lines)) {
    const [as, asked] = [undefined, 'center'].map((falls) => tryCut(fresh, free(points), { falls, reach: 5 }));
    assert.deepEqual([as.ok, as.splits, as.falls], [true, false, null], name);
    assert.deepEqual(asked.design, as.design, `${name}: asking changes nothing`);
  }
});

const { tip, centre } = LIMITS;
test(`the middle can go from ${tip} mm out, and stay from ${centre}`, () => {
  // A line at 15 degrees either way is nearest the center in its middle.
  const at = (r) => across(r / Math.cos(Math.PI / 12));
  const try1 = (r, falls) => exact(newDesign(), at(r), { falls });
  assert.ok(try1(tip + 0.05, 'center').ok);
  assert.deepEqual([try1(tip - 0.05, 'center').code, try1(tip - 0.05, 'center').splits], ['near-tip', true]);
  assert.equal(try1(tip - 0.05, 'center').message, 'That is too close to the center. Move the line further out.');
  assert.ok(try1(centre + 0.05, 'outside').ok, try1(centre + 0.05, 'outside').code);
  assert.equal(try1(centre - 0.05, 'outside').code, 'tiny-middle');
  // A loaded design has no Swap sides to be told about.
  assert.equal(tryCut(newDesign(), free(at(centre - 0.05)), { strict: true }).code, 'centre');
  // With a hole, what is left between it and the line still has to be a flake worth keeping.
  const holed = cut(newDesign(), at(tip + 0.05));
  assert.equal(exact(holed, at(centre - 0.05), { falls: 'outside' }).code, 'tiny-middle');
});

test('C4: a second line makes the one hole larger, or trims the outside, and never brings paper back', () => {
  const first = cut(fresh, across(24));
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
  const holed = cut(newDesign(), across(26));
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
  const holed = cut(fresh, across(24));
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
  const { bridge } = LIMITS;
  const holed = cut(newDesign(), across(40), { falls: 'center' });
  // Parallel lines, so the ring is as wide between them all the way round.
  const wider = (by) => across(40 + by / Math.cos(Math.PI / 12));
  assert.ok(exact(holed, wider(bridge + 0.05), { falls: 'outside' }).ok);
  assert.equal(exact(holed, wider(bridge - 0.05), { falls: 'outside' }).code, 'bridge');
});

test('the center zone stops mattering once there is a hole', () => {
  const nibble = [[8.5, 0], [13, 4], [19, 0]];
  assert.equal(exact(newDesign(), nibble).code, 'centre');
  const holed = cut(newDesign(), across(6));
  assert.notEqual(exact(holed, nibble).code, 'centre');
});

test('C9: a circle round the center is one centered hole, wherever it was begun, and is never moved to a crease', () => {
  for (const start of [0, 0.13, 0.4, 0.77]) {
    const { ok, code, design, falls, notice } = cutStroke(newDesign(), circle([0, 0], 22, start), 1.79);
    assert.ok(ok, code);
    assert.deepEqual([falls, notice, design.cuts.length], ['center', null, 1]);
    const [, ring] = unfold(design.outline);
    for (const p of ring) assert.ok(Math.abs(Math.hypot(...p) - 22) < 1.5);
  }
  const off = cutStroke(newDesign(), circle([4, 3], 22), 1.79);
  assert.ok(off.ok && hole(off.design) && off.notice !== 'moved');
});

test('C9: a loop round the center starts with the middle falling away, whatever its size, and a line does not', () => {
  for (const r of [22, 45, 60, 72]) {
    for (const start of [0, 0.13, 0.4]) {
      const drawn = cutStroke(newDesign(), circle([0, 0], r, start), 1.79);
      assert.ok(drawn.ok, `${r}: ${drawn.code}`);
      assert.deepEqual([drawn.falls, drawn.asked, hole(drawn.design)], ['center', 'center', true], `${r}`);
    }
    // Its ends may be some way apart.
    const open = cutStroke(newDesign(), trace((t) => polar(r, 3 + 320 * t)), 1.79);
    assert.deepEqual([open.falls, open.asked], ['center', 'center'], `${r}, open`);
  }
  // Also when that is refused, so that it waits with the middle tinted.
  const thin = cutStroke(newDesign(), circle([0, 0], 84), 1.79);
  assert.deepEqual([thin.code, thin.falls, thin.asked], ['bridge', 'center', 'center']);
  // A line only half of the way round starts with whichever part is smaller.
  for (const [r, falls] of [[60, 'center'], [75, 'outside']]) {
    const line = cutStroke(fresh, trace((t) => polar(r, 200 * t)), 1.79);
    assert.deepEqual([line.falls, line.asked], [falls, null], `${r}`);
  }
  assert.equal(cutStroke(fresh, circle([62, 0], 12), 1.79).asked ?? null, null);
});

test('C4: the ring that a larger hole takes has to be wide enough to cut off, and the first tip does not', () => {
  const { minCircle, tip } = LIMITS;
  const holed = cut(newDesign(), across(30), { falls: 'center' });
  const wider = (by) => exact(holed, across(30 + by / Math.cos(Math.PI / 12)), { falls: 'center' });
  for (const by of [0.06, minCircle - 0.05]) assert.deepEqual([wider(by).code, wider(by).splits], ['small', true], `${by}`);
  assert.ok(wider(minCircle + 0.05).ok);
  // No circle of this size fits in the tip itself.
  assert.ok(exact(newDesign(), across((tip + 0.05) / Math.cos(Math.PI / 12))).ok);
});

test('C1, C2: strokes across the panels from any side, at any crease', () => {
  for (const degrees of [0, 30, 180, 270]) {
    const line = (r) => turn(trace((t) => polar(r, 36 * (t - 0.5) * 2)), degrees);
    assert.equal(cutStroke(fresh, line(24), 3.4).falls, 'center');
    assert.equal(cutStroke(fresh, line(80), 3.4).falls, 'outside');
  }
});

test('the format keeps which piece fell away, and refuses it where it cannot be', () => {
  const load = (...cuts) => fromData({ version: 3, cuts });
  assert.ok(hole(load(free(across(24), 'center')).design));
  assert.ok(!hole(load(free(across(24))).design), 'without it the center stays');
  assert.ok(!hole(fromData({ version: 1, cuts: [free(across(24), 'center')] }).design), 'version 1 has no such field');
  const wrong = load(free([[46, 0], [60, 13], [78, 0]], 'center'));
  assert.deepEqual([wrong.ok, wrong.code, wrong.message], [false, 'not-across', message('not-across')]);
  for (const falls of ['outside', 'middle', null, 1, ['center']]) assert.equal(load({ ...free(across(24)), falls }).code, 'unreadable', JSON.stringify(falls));
  const bent = { type: 'free', points: across(24), via: [polar(26, 15)], falls: 'center' };
  assert.deepEqual(load(bent).design.cuts, [bent]);
  assert.equal(load(free(across(5), 'center')).code, 'near-tip');
});

test('paper and gap are the right way round with a hole', () => {
  const loops = unfold(cut(cut(fresh, across(24)), [[46, 0], [60, 13], [78, 0]]).outline);
  assert.equal(loops.length, 8);
  assert.deepEqual([[0, 0], [15, 5], [35, 0], [60, 2], [90, 0]].map((p) => inside(p, loops)), [false, false, true, false, true]);
  assert.ok(area(loops[0]) > 0 && loops.slice(1).every((loop) => area(loop) < 0));
});

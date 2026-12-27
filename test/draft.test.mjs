// The waiting Line and Curve as data: dots, joins, limits and steps. Sizes are mm on the folded wedge.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIFFICULTIES } from '../src/config.js';
import * as draft from '../src/draft.js';
import { VALLEY, area, dist, fromPanel, toPanel } from '../src/geometry.js';
import { newDesign, tryCut } from '../src/rules.js';
import { foldPoint, panelOf } from '../src/strokes.js';
import { bendAt, bendFaults, measure } from './bend-checker.mjs';
import { polar } from './drawing.mjs';
import { LEVELS, seeded } from './support.mjs';

const on = (design, reach = 4.5) => ({ outline: design.outline, reach, limits: DIFFICULTIES[design.difficulty] });
const easy = newDesign('easy');
const make = (tool, points, where = on(easy)) =>
  points.slice(1).reduce((line, p) => draft.extend(line, p, where), draft.begin(tool, points[0], where));
const dot = (line, kind) => draft.dotsOf(line).find((d) => d.kind === kind);

test('every panel maps to the wedge and back, and agrees with folding', () => {
  for (let panel = 0; panel < 12; panel++) {
    for (const p of [[50, 9], [70, 30], [20, 1]]) {
      const open = toPanel(p, panel);
      assert.equal(panelOf(open), panel);
      assert.ok(dist(fromPanel(open, panel), p) < 1e-9 && dist(foldPoint(open), p) < 1e-9);
    }
  }
});

test('10: a line takes corners until it meets an edge, and joins one within reach', () => {
  let line = make('line', [[46, 2]]);
  assert.deepEqual(line.points, [[46, 0]]);
  line = draft.extend(line, [60, 14], on(easy));
  assert.deepEqual([line.finished, draft.judge(easy, line).waiting], [false, true]);
  line = draft.extend(line, [78, 3], on(easy));
  assert.deepEqual([line.finished, line.points.at(-1)], [true, [78, 0]]);
  assert.ok(!draft.isOpen(line, on(easy)));
  assert.ok(draft.judge(easy, line).ok);
  // Leaving a crease at a slant does not stick to it.
  assert.deepEqual(make('line', [[46, 0], [54, 3]]).points.at(-1), [54, 3]);
  assert.equal(draft.extend(line, line.points.at(-1), on(easy)), null, 'a dot on top of the last one');
});

test('11: every dot moves, held to its panel, and an end stays joined to an edge', () => {
  const line = make('line', [[46, 0], [60, 14], [78, 0]]);
  const moved = (kind, p) => draft.move(line, dot(line, kind), p, on(easy)).line;
  assert.deepEqual(moved('corner', [62, 12]).points[1], [62, 12]);
  assert.ok(Math.abs(moved('corner', [62, -9]).points[1][1]) < 1e-9, 'stopped at the crease');
  const [x, y] = moved('corner', [50, 60]).points[1];
  assert.ok(Math.abs(y * VALLEY[0] - x * VALLEY[1]) < 1e-9, 'stopped at the other crease');
  assert.deepEqual(moved('start', [40, 3]).points[0], [40, 0]);
  assert.deepEqual(moved('end', [70, 9]).points[2], [70, 9]);
  assert.equal(draft.judge(easy, moved('end', [70, 9])).code, 'no-edge');
  assert.equal(draft.judge(easy, moved('corner', [62, 0])).code, 'meets');
  assert.equal(draft.judge(easy, moved('start', [12, 0])).code, 'centre');
});

test('11: the paper that falls away is what the cut removes', () => {
  for (const line of [make('line', [[46, 0], [60, 14], [78, 0]]), make('line', [[66, 0], [58, 33]]),
    draft.move(make('curve', [[46, 0], [78, 0]]), { kind: 'middle' }, [62, 12], on(easy)).line]) {
    const { ok, removed, design } = draft.judge(easy, line);
    assert.ok(ok);
    const gone = area(easy.outline.map((v) => v.p)) - area(design.outline.map((v) => v.p));
    assert.ok(Math.abs(Math.abs(area(removed)) - gone) < 1e-6);
  }
});

test('13: a line stops at the most lines allowed, and its last dot can still reach an edge', () => {
  for (const level of LEVELS) {
    const design = newDesign(level);
    const { maxLines } = DIFFICULTIES[level];
    const zigzag = Array.from({ length: maxLines + 1 }, (_, i) => (i ? [40 + i * 5, i % 2 ? 14 : 9] : [40, 0]));
    const line = make('line', zigzag, on(design));
    assert.deepEqual([draft.isOpen(line, on(design)), line.finished], [false, false]);
    const { code, message } = draft.judge(design, line);
    assert.equal(code, 'most-lines');
    assert.equal(message, `${DIFFICULTIES[level].name} allows ${maxLines} lines in one cut. Drag the last dot to an edge.`);
    const { line: done } = draft.move(line, dot(line, 'end'), [84, 1], on(design));
    assert.ok(done.finished && draft.judge(design, done).ok, level);
  }
});

test('14: a curve passes through its middle dot and stops at the tightest bend, wherever it is pulled', () => {
  const random = seeded(14);
  for (const level of LEVELS) {
    const design = newDesign(level);
    const { minRadius } = DIFFICULTIES[level];
    let stopped = 0;
    for (let i = 0; i < 60; i++) {
      const from = 30 + random() * 30;
      let line = make('curve', [[from, 0], [from + 12 + random() * 20, 0]], on(design));
      const target = polar(35 + random() * 55, 3 + random() * 27); // off the crease, where a line stays straight
      const result = draft.move(line, dot(line, 'middle'), target, on(design));
      line = result.line;
      const [cut, middle] = [draft.cutOf(line), dot(line, 'middle').p];
      assert.ok(dist(bendAt(cut.points[0], cut.via[0], cut.points[1])(0.5), middle) < 1e-9);
      assert.deepEqual(bendFaults(cut, minRadius), []);
      const { radius } = measure(bendAt(cut.points[0], cut.via[0], cut.points[1]));
      if (result.atLimit) {
        stopped++;
        // The tightest place can be the very end of the bend, which three points never quite reach.
        assert.ok(radius < minRadius + 0.05, `${level}: stopped at ${radius}`);
      } else assert.ok(dist(middle, target) < 1e-6);
      // Moving an end carries the middle along, and never makes the bend too tight.
      line = draft.move(line, dot(line, 'end'), [from + 10, 0], on(design)).line;
      assert.deepEqual(bendFaults(draft.cutOf(line), minRadius), []);
    }
    assert.ok(stopped > 5, `${level}: only ${stopped} reached the limit`);
  }
});

test('a new curve along a crease asks to be bent, and says why it cannot be cut only once it has been', () => {
  const line = make('curve', [[46, 0], [78, 0]]);
  assert.deepEqual([draft.judge(easy, line).waiting, draft.judge(easy, line).code], [true, 'small']);
  const flat = draft.move(line, dot(line, 'middle'), [62, 0.1], on(easy)).line;
  assert.equal(draft.judge(easy, flat).waiting, undefined);
  assert.equal(draft.judge(easy, flat).code, 'small');
});

test('a curve that stands on a crease bends to whichever side it is pulled', () => {
  for (const [ends, crease] of [[[[46, 0], [78, 0]], 0], [[polar(40, 30), polar(70, 30)], 30]]) {
    const line = make('curve', ends);
    for (let panel = 0; panel < 12; panel++) {
      for (const degrees of [crease - 8, crease + 8]) {
        const pulled = toPanel(polar(60, degrees), panel); // on one side of the crease or the other
        assert.equal(draft.bendSide(line, panel, fromPanel(pulled, panel)), panelOf(pulled));
      }
    }
  }
  assert.equal(draft.bendSide(make('curve', [[46, 0], polar(60, 30)]), 0, [50, -5]), 0, 'from crease to crease it has one side');
});

test('a line started at a crease belongs to the side it is drawn into', () => {
  assert.equal(draft.panelFor([50, -1], [60, 9], 4.5), 0);
  assert.equal(draft.panelFor([50, 1], [60, -9], 4.5), 11);
  assert.equal(draft.panelFor([50, 9], [60, -9], 4.5), 0, 'begun well inside a panel');
  assert.equal(draft.panelFor(polar(60, 29), polar(60, 40), 4.5), 1);
});

test('17: a draft steps back and forward through its dots, and a new change clears the way forward', () => {
  const line = make('line', [[46, 0], [60, 14]]);
  const longer = draft.extend(line, [78, 0], on(easy));
  let d = draft.step(draft.step(draft.NONE, line), longer);
  d = draft.back(d);
  assert.deepEqual([d.line, d.future.length], [line, 1]);
  assert.deepEqual(draft.forward(d).line, longer);
  assert.equal(draft.step(d, longer).future.length, 0);
  assert.equal(draft.back(d).line, null);
  assert.deepEqual(draft.back(draft.back(d)), draft.back(d), 'nothing before the first dot');
});

test('dots are named by where they are', () => {
  const names = (line) => draft.dotsOf(line).map((d) => draft.nameOf(d, easy.outline));
  assert.deepEqual(names(make('line', [[46, 0], [60, 14], [70, 9]])), ['Start dot, on a fold line', 'Corner dot 1', 'End dot, not on an edge']);
  assert.deepEqual(names(make('curve', [[70, 40.4], [90, 17.3]])), ['Start dot, on a fold line', 'Middle dot', 'End dot, on the edge of the paper']);
  const cut = tryCut(easy, { type: 'free', points: [[66, 0], [58, 33.49]] }).design;
  assert.equal(draft.nameOf({ p: cut.outline[1].p, kind: 'corner', index: 2 }, cut.outline), 'Corner dot 2, on the edge of a cut');
});

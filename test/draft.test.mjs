// The waiting line as data: dots, joins, limits and steps. Sizes are mm on the folded wedge.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITS } from '../src/config.js';
import * as draft from '../src/draft.js';
import { VALLEY, area, dist, fromPanel, toPanel } from '../src/geometry.js';
import { newDesign, tryCut } from '../src/rules.js';
import { foldPoint, panelOf } from '../src/strokes.js';
import { bendAt, bendFaults, measure } from './bend-checker.mjs';
import { polar } from './drawing.mjs';
import { seeded } from './support.mjs';

const on = (design, reach = 4.5) => ({ outline: design.outline, reach });
const fresh = newDesign();
const make = (tool, points, where = on(fresh)) =>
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
  line = draft.extend(line, [60, 14], on(fresh));
  assert.deepEqual([line.finished, draft.isOpen(line), draft.judge(fresh, line).ok], [false, true, true], 'it can be cut, and still go on');
  line = draft.extend(line, [78, 3], on(fresh));
  assert.deepEqual([line.finished, line.points.at(-1)], [true, [78, 0]]);
  assert.ok(!draft.isOpen(line));
  assert.ok(draft.judge(fresh, line).ok);
  // Leaving a crease at a slant does not stick to it.
  assert.deepEqual(make('line', [[46, 0], [54, 3]]).points.at(-1), [54, 3]);
  assert.equal(draft.extend(line, line.points.at(-1), on(fresh)), null, 'a dot on top of the last one');
});

test('11: every dot moves, held to its panel, and an end stays joined to an edge', () => {
  const line = make('line', [[46, 0], [60, 14], [78, 0]]);
  const moved = (kind, p) => draft.move(line, dot(line, kind), p, on(fresh)).line;
  assert.deepEqual(moved('corner', [62, 12]).points[1], [62, 12]);
  assert.ok(Math.abs(moved('corner', [62, -9]).points[1][1]) < 1e-9, 'stopped at the crease');
  const [x, y] = moved('corner', [50, 60]).points[1];
  assert.ok(Math.abs(y * VALLEY[0] - x * VALLEY[1]) < 1e-9, 'stopped at the other crease');
  assert.deepEqual(moved('start', [40, 3]).points[0], [40, 0]);
  assert.deepEqual(moved('end', [70, 9]).points[2], [70, 9]);
  assert.deepEqual(draft.judge(fresh, moved('end', [70, 9])).joined.points.at(-1), [70, 0], 'left inland, it is taken on to an edge');
  assert.equal(draft.judge(fresh, moved('corner', [62, 0])).code, 'meets');
  assert.equal(draft.judge(fresh, moved('start', [8, 0])).code, 'centre');
});

test('11: the paper that falls away is what the cut removes', () => {
  for (const line of [make('line', [[46, 0], [60, 14], [78, 0]]), make('line', [[66, 0], [58, 33]]),
    draft.move(make('curve', [[46, 0], [78, 0]]), { kind: 'middle' }, [62, 12], on(fresh)).line]) {
    const { ok, removed, design } = draft.judge(fresh, line);
    assert.ok(ok);
    const gone = area(fresh.outline.map((v) => v.p)) - area(design.outline.map((v) => v.p));
    assert.ok(Math.abs(Math.abs(area(removed)) - gone) < 1e-6);
  }
});

test('13: a line stops at the most lines allowed, and its last dot can still reach an edge', () => {
  const design = newDesign();
  const { maxLines } = LIMITS;
  const zigzag = Array.from({ length: maxLines + 1 }, (_, i) => (i ? [40 + i * 5, i % 2 ? 14 : 9] : [40, 0]));
  const line = make('line', zigzag, on(design));
  assert.deepEqual([draft.isOpen(line), line.finished], [false, false]);
  const { code, message } = draft.judge(design, line);
  assert.equal(code, 'most-lines');
  assert.equal(message, 'One line can have up to 8 parts. Drag the last dot to an edge.');
  const { line: done } = draft.move(line, dot(line, 'end'), [84, 1], on(design));
  assert.ok(done.finished && draft.judge(design, done).ok);
});

test('14: a curve passes through its middle dot and stops at the tightest bend, wherever it is pulled', () => {
  const random = seeded(14);
  const design = newDesign();
  const { minRadius } = LIMITS;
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
      assert.ok(radius < minRadius + 0.05, `stopped at ${radius}`);
    } else assert.ok(dist(middle, target) < 1e-6);
    // Moving an end carries the middle along, and never makes the bend too tight.
    line = draft.move(line, dot(line, 'end'), [from + 10, 0], on(design)).line;
    assert.deepEqual(bendFaults(draft.cutOf(line), minRadius), []);
  }
  assert.ok(stopped > 5, `only ${stopped} reached the limit`);
});

test('a new curve along a crease asks to be bent, and says why it cannot be cut only once it has been', () => {
  const line = make('curve', [[46, 0], [78, 0]]);
  assert.deepEqual([draft.judge(fresh, line).waiting, draft.judge(fresh, line).code], [true, 'small']);
  const flat = draft.move(line, dot(line, 'middle'), [62, 0.1], on(fresh)).line;
  assert.equal(draft.judge(fresh, flat).waiting, undefined);
  assert.equal(draft.judge(fresh, flat).code, 'small');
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

test('a straight drag across any number of panels, begun beside a fold, is the line that was drawn from that fold to the next', () => {
  const reach = 4;
  for (const way of [1, -1]) {
    for (let first = 0; first < 12; first++) {
      for (const slip of [-3.8, -1, 0, 1, 3.8]) {
        for (const [r, slant] of [[18, 0], [18, 8], [22, -5], [40, 10]]) {
          // It begins `slip` mm past the fold, on the far side of it or in the panel it is drawn into.
          const fold = 30 * first;
          const start = polar(r, fold - way * (Math.asin(slip / r) * 180) / Math.PI);
          const far = polar(r + slant, fold + way * 100);
          const at = (t) => [0, 1].map((k) => start[k] + (far[k] - start[k]) * t);
          let panel;
          let line;
          for (let t = 0.02; t <= 1; t += 0.02) {
            panel = draft.panelFor(start, at(t), reach);
            const begun = draft.begin('line', fromPanel(start, panel), on(fresh, reach));
            line = draft.extend(begun, fromPanel(at(t), panel), on(fresh, reach)) ?? begun;
          }
          const what = `fold ${fold}, ${way}, ${slip} mm past, ${r} mm out, slant ${slant}`;
          assert.equal(panel, (first + (way > 0 ? 0 : 11)) % 12, what);
          assert.ok(draft.judge(fresh, line).splits, `${what}: ${draft.judge(fresh, line).code}`);
          const [a, b] = line.points.map((p) => toPanel(p, panel));
          assert.ok(dist(a, start) <= Math.abs(slip) + 0.01, what);
          // Where the finger crossed the next fold, but for the little that its beginning moved.
          const cross = ([x, y], degrees) => y * Math.cos((degrees * Math.PI) / 180) - x * Math.sin((degrees * Math.PI) / 180);
          const [from, to] = [start, far].map((p) => cross(p, fold + way * 30));
          assert.ok(dist(b, at(from / (from - to))) <= 3, `${what}: ends ${b}, crossed at ${at(from / (from - to))}`);
        }
      }
    }
  }
});

test('an end just past a fold stays beside the finger, and does not jump as the finger goes on', () => {
  const line = draft.begin('line', polar(40, 30), on(fresh));
  assert.ok(dist(draft.extend(line, [80, -2], on(fresh)).points[1], [80, 0]) < 3);
  let last = null;
  for (let degrees = 5; degrees > -150; degrees -= 0.5) {
    const [, end] = draft.extend(line, polar(50, degrees), on(fresh)).points;
    if (last && degrees < -1) assert.ok(dist(end, last) < 1, `it jumps at ${degrees}`);
    last = end;
  }
});

test('17: a draft steps back and forward through its dots, and a new change clears the way forward', () => {
  const line = make('line', [[46, 0], [60, 14]]);
  const longer = draft.extend(line, [78, 0], on(fresh));
  let d = draft.step(draft.step(draft.NONE, line), longer);
  d = draft.back(d);
  assert.deepEqual([d.line, d.future.length], [line, 1]);
  assert.deepEqual(draft.forward(d).line, longer);
  assert.equal(draft.step(d, longer).future.length, 0);
  assert.equal(draft.back(d).line, null);
  assert.deepEqual(draft.back(draft.back(d)), draft.back(d), 'nothing before the first dot');
});

test('moving a dot nowhere is no change, but for rounding', () => {
  const line = { ...make('line', [[46, 0], [60, 14], [78, 0]]), panel: 1 };
  assert.ok(draft.same(line, { ...line, points: line.points.map((p) => p.map((v) => v + 1e-12)) }));
  for (const other of [{ ...line, panel: 0 }, { ...line, falls: 'center' }, { ...line, points: line.points.slice(1) }, { ...line, points: [[46.01, 0], ...line.points.slice(1)] }, null]) {
    assert.ok(!draft.same(line, other) && !draft.same(other, line));
  }
});

test('C12: how far inland an end dot has been taken counts from its own edge and the others it can slide to', () => {
  const inland = (p, panel, place) => draft.inland(p, panel, place, fresh.outline);
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a}, not ${b}`);
  for (const panel of [0, 1, 4, 11]) {
    const at = (p) => toPanel(p, panel);
    near(inland([50, 0], panel, at([70, 0])), 0);
    near(inland([50, 0], panel, at([60, 9])), 9);
    near(inland([50, 0], panel, at([60, -9])), 9); // past its crease, into the next panel
    near(inland(polar(50, 30), panel, at(polar(40, 0))), 20);
    // The crease across counts for nothing, so a line across the narrow middle is soon far enough.
    near(inland([24, 0], panel, at(polar(24, 30))), 12);
    // Round the corner and along the outside, or off the paper, is not inland.
    const trim = fresh.outline.slice(1).map(({ p }) => p);
    near(inland([90, 0], panel, at([0, 1].map((k) => (trim[0][k] + trim[1][k]) / 2))), 0);
    near(inland([90, 0], panel, at([99, 20])), 0);
    near(inland(trim[0], panel, at([80, 0])), 0);
  }
});

test('C11: a Freehand line has a dot at each end, corner and bend, and those too close together are left out in order', () => {
  const line = draft.propose({ points: [[40, 0], [50, 12], [60, 10], [70, 0]], via: [[44, 7], null, [67, 6]] });
  const dots = draft.dotsOf(line);
  assert.deepEqual(dots.map(({ id, kind }) => [id, kind]), [
    ['start', 'start'], ['middle0', 'middle'], ['corner1', 'corner'], ['corner2', 'corner'], ['middle2', 'middle'], ['end', 'end'],
  ]);
  assert.deepEqual(dots.map((d) => draft.nameOf(d, fresh.outline)), ['Start dot, on a fold line', 'Middle dot of bend 1', 'Corner dot 1', 'Corner dot 2', 'Middle dot of bend 2', 'End dot, on a fold line']);
  const ids = (least, held) => draft.thin(dots, least, held).map(({ id }) => id);
  assert.deepEqual(ids(1), dots.map(({ id }) => id));
  assert.deepEqual(ids(7.5), ['start', 'middle0', 'corner1', 'corner2', 'end']);
  assert.deepEqual(ids(11), ['start', 'corner1', 'end']);
  assert.deepEqual(ids(11, 'corner2'), ['start', 'corner2', 'end'], 'the dot being moved stays');
  assert.deepEqual(ids(40), ['start']);
});

test('C11: moving a dot of a Freehand line takes the bends beside it along, no tighter than allowed, and leaves the rest', () => {
  const line = draft.propose({ points: [[40, 0], [50, 14], [66, 14], [74, 0]], via: [[43, 8.5], [58, 17], null] });
  const { minRadius } = LIMITS;
  const moved = (kind, index, p) => draft.move(line, { kind, index }, p, on(fresh));
  const corner = moved('corner', 1, [52, 16]).line;
  assert.deepEqual([corner.points[0], corner.points[1], corner.points[2], corner.via[2]], [[40, 0], [52, 16], [66, 14], null]);
  assert.notDeepEqual(corner.via.slice(0, 2), line.via.slice(0, 2));
  const end = moved('end', 3, [80, 2]).line;
  assert.deepEqual([end.points[3], end.via], [[80, 0], line.via]);
  const middle = moved('middle', 1, [58, 15]).line;
  assert.deepEqual([middle.points, middle.via], [line.points, [line.via[0], [58, 15], null]]);
  const random = seeded(12);
  let stopped = 0;
  for (let i = 0; i < 300; i++) {
    const dots = draft.dotsOf(line);
    const result = draft.move(line, dots[Math.floor(random() * dots.length)], [30 + random() * 60, random() * 30], on(fresh));
    assert.deepEqual(bendFaults(draft.cutOf(result.line), minRadius), []);
    assert.ok(draft.cutOf(result.line).points.flat().every(Number.isFinite));
    stopped += result.atLimit;
  }
  assert.ok(stopped > 20);
});

test('C6: the piece chosen by Swap sides stays with the line, and only counts while it splits the flake', () => {
  const line = { ...make('line', [[30, 0], polar(30, 30)]), falls: 'outside' };
  assert.deepEqual([draft.judge(fresh, line).falls, draft.judge(fresh, { ...line, falls: null }).falls], ['outside', 'center']);
  const { line: moved } = draft.move(line, dot(line, 'end'), polar(34, 30), on(fresh));
  assert.equal(draft.judge(fresh, moved).falls, 'outside');
  const notch = { ...make('line', [[46, 0], [60, 14], [78, 0]]), falls: 'center' };
  assert.deepEqual([draft.judge(fresh, notch).ok, draft.judge(fresh, notch).falls], [true, null]);
});

test('dots are named by where they are', () => {
  const names = (line) => draft.dotsOf(line).map((d) => draft.nameOf(d, fresh.outline));
  assert.deepEqual(names(make('line', [[46, 0], [60, 14], [70, 9]])), ['Start dot, on a fold line', 'Corner dot 1', 'End dot, not on an edge']);
  assert.deepEqual(names(make('curve', [[70, 40.4], [90, 17.3]])), ['Start dot, on a fold line', 'Middle dot', 'End dot, on the edge of the paper']);
  const cut = tryCut(fresh, { type: 'free', points: [[66, 0], [58, 33.49]] }).design;
  assert.equal(draft.nameOf({ p: cut.outline[1].p, kind: 'corner', index: 2 }, cut.outline), 'Corner dot 2, on the edge of a cut');
});

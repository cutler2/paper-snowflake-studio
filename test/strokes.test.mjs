// A stroke on the open flake becomes one cut. Sizes are mm, angles degrees, and the point crease lies along x.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIFFICULTIES } from '../src/config.js';
import { judge, propose } from '../src/draft.js';
import { fromData, toData } from '../src/design.js';
import { unfold } from '../src/geometry.js';
import { newDesign, tryCut } from '../src/rules.js';
import { canWait, cutStroke, onPaper, panelOf } from '../src/strokes.js';
import { bendFaults, drawCut } from './bend-checker.mjs';
import { gap, nearest, sidesOf, worstGap } from './fold-checker.mjs';
import { circle, heart, mirror, polar, randomStroke, through, trace, turn, wobbly } from './drawing.mjs';
import { LEVELS, seeded } from './support.mjs';

const CLOSE = 3.4; // screen points for each mm in the close-up of a 390 by 664 screen
const WHOLE = 1.79; // and with the whole flake in view

const cuts = (level, stroke, scale = CLOSE) => {
  const result = cutStroke(newDesign(level), stroke, scale);
  assert.ok(result.ok, `expected a cut, got ${result.code}`);
  assert.equal(result.design.cuts.length, 1, 'one stroke is one cut');
  assert.ok(fromData(JSON.parse(JSON.stringify(toData(result.design)))).ok, 'it reloads');
  return result;
};
const flake = (design) => unfold(design.outline).flatMap((loop) => sidesOf(loop));
const holes = (design) => unfold(design.outline).slice(1);
const sameFlake = (a, b) => Math.max(worstGap(flake(a), flake(b)), worstGap(flake(b), flake(a)));
const DIAMOND = through([46, 0], [62, 13], [80, 0]);

test('sizes on paper follow the scale of the screen, within their limits', () => {
  assert.deepEqual(onPaper(16 / 5), { reach: 5, leave: 6.25, wobble: 0.9375, tidied: 1.5625, other: 3 });
  assert.deepEqual([onPaper(1).reach, onPaper(9).reach, onPaper(1).wobble, onPaper(9).wobble], [6, 4, 1.5, 0.7]);
  assert.deepEqual([onPaper(1).leave, onPaper(9).leave], [8, 5]);
});

test('3: a peak on the centered crease gives six whole diamonds', () => {
  const { design, notice } = cuts('easy', DIAMOND);
  assert.equal(notice, null);
  assert.equal(holes(design).length, 6);
  const meant = Array.from({ length: 6 }, (_, k) => [DIAMOND, mirror(DIAMOND)].map((l) => turn(l, 60 * k))).flat();
  const made = holes(design).flatMap((loop) => sidesOf(loop));
  const drawn = meant.flatMap((line) => sidesOf(line, false));
  assert.ok(Math.max(worstGap(made, drawn), worstGap(drawn, made)) <= 1.5);
});

test('4: the same stroke in any panel, in either view, gives the same flake', () => {
  for (const line of [DIAMOND, trace((t) => [45 + 25 * t, 12 * Math.sin(Math.PI * t)])]) {
    const { design } = cuts('easy', line);
    for (let k = 0; k < 6; k++) {
      for (const copy of [turn(line, 60 * k), turn(mirror(line), 60 * k)]) {
        for (const scale of [CLOSE, WHOLE]) assert.ok(sameFlake(design, cuts('easy', copy, scale).design) <= 0.5);
      }
    }
  }
});

test('5: a closed heart across a crease is one cut and six matching shapes, wherever it was begun', () => {
  for (const level of LEVELS) {
    for (const degrees of [0, 30, 210]) {
      for (let start = 0; start < 1; start += 0.07) {
        const { design, notice } = cuts(level, turn(heart(62, 30, start), degrees));
        const name = `${level} at ${degrees} from ${start}`;
        assert.equal(holes(design).length, 6, name);
        assert.equal(notice, null, name);
        const drawn = sidesOf(turn(heart(62, 30), degrees));
        const [k] = holes(design).map((loop) => worstGap(sidesOf(loop), drawn)).sort((a, b) => a - b);
        assert.ok(k <= 2.5, `${name}: ${k} mm from the heart`);
      }
    }
  }
});

test('5: a small overlap or gap where a loop closes makes no difference', () => {
  const loop = (turns) => trace((t) => [62 + 11 * Math.cos(t * turns * 6.283 + 1), 11 * Math.sin(t * turns * 6.283 + 1)]);
  const { design } = cuts('easy', loop(1));
  for (const turns of [0.9, 0.95, 1.05, 1.1]) assert.ok(sameFlake(design, cuts('easy', loop(turns)).design) < 2, String(turns));
});

test('5: a long stroke with a short tail across a crease cuts the long part, or nothing', () => {
  const tail = [[84, -2], [88, -5]];
  const good = cuts('easy', [...DIAMOND, ...tail]);
  assert.ok(sameFlake(good.design, cuts('easy', DIAMOND).design) < 0.5);
  assert.equal(good.notice, 'folded');
  // The long part goes through the center. The tail, on its own, is a cut that fits.
  const own = through([50, 0], [57, -11], [64, 0]);
  assert.ok(cutStroke(newDesign('hard'), own, CLOSE).ok);
  const long = through([4, 0], [6, 3], [30, 14], [50, 24], [66, 14], [50, 0]);
  const refused = cutStroke(newDesign('hard'), [...long, ...own], CLOSE);
  assert.deepEqual([refused.ok, refused.code], [false, 'centre']);
});

test('6: a circle in the middle of a panel moves to the fold, centered on it', () => {
  const at = polar(60, 13);
  for (const level of LEVELS) {
    for (let start = 0; start < 1; start += 0.1) {
      const { design, notice } = cuts(level, circle(at, 7, start));
      assert.equal(notice, 'moved');
      assert.equal(holes(design).length, 6);
      const xs = holes(design).map((loop) => loop.reduce((sum, p) => [sum[0] + p[0] / loop.length, sum[1] + p[1] / loop.length], [0, 0]));
      const middle = xs.find((p) => Math.abs(p[1]) < 0.01 && p[0] > 0);
      assert.ok(middle && Math.abs(middle[0] - at[0]) < 1, `${level}: ${middle}`);
      const hole = holes(design).find((loop) => gap(middle, sidesOf(loop)) < 9 && loop.every((p) => p[0] > 40 && Math.abs(p[1]) < 9));
      assert.ok(hole.every((p) => Math.abs(Math.hypot(p[0] - at[0], p[1]) - 7) < 1.5));
    }
  }
  // The other crease, when it is nearer, and a tie goes to the point crease.
  const onto = (degrees) => holes(cuts('easy', circle(polar(62, degrees), 7)).design)
    .some((loop) => loop.every((p) => p[0] > 40 && Math.abs(p[1]) < 10));
  assert.deepEqual([onto(13), onto(15), onto(17)], [true, true, false]);
});

/** A stroke moved straight across the crease at `degrees`, after being drawn on the point crease. */
const beside = (line, off, degrees) => turn(line.map(([x, y]) => [x, y + off]), degrees);

test('6: a whole shape across a crease but off its middle is centered there, and says so if it moved far', () => {
  const shapes = { heart: heart(62, 29, 0.1), 'shaky heart': wobbly(heart(62, 29, 0.1), seeded(5), 0.35), circle: circle([60, 0], 14) };
  for (const [name, line] of Object.entries(shapes)) {
    for (const degrees of [0, 30, 210, 240]) {
      for (const level of LEVELS) {
        const { design } = cuts(level, beside(line, 0, degrees));
        for (const off of [1, 2, 4, 6, -2, -6]) {
          const moved = cuts(level, beside(line, off, degrees));
          const what = `${name}, ${level}, ${off} mm off the crease at ${degrees}`;
          assert.ok(sameFlake(design, moved.design) <= 0.5, what);
          assert.equal(moved.notice, Math.abs(off) > 3 ? 'moved' : cuts(level, beside(line, 0, degrees)).notice, what);
        }
      }
    }
  }
  // The message needs 8 points as well as 3 mm.
  assert.notEqual(cuts('easy', beside(shapes.circle, 4, 0), WHOLE).notice, 'moved');
  assert.equal(cuts('easy', beside(shapes.circle, 5, 0), WHOLE).notice, 'moved');
});

test('6: a loop with its middle further off is cut where it was drawn, or centered if that is refused', () => {
  const line = heart(62, 25.4, 0.1); // 28 mm wide
  for (const degrees of [0, 30]) {
    assert.equal(cuts('easy', beside(line, 9, degrees)).notice, 'folded');
    const far = cuts('easy', beside(line, 12, degrees));
    assert.equal(far.notice, 'moved');
    assert.ok(sameFlake(far.design, cuts('easy', beside(line, 0, degrees)).design) <= 0.5);
  }
});

test('6: a loop that cannot be cut at the middle of its crease is cut where it was drawn, or refused there', () => {
  // Too small either way: the reason is for where it was drawn.
  const small = cutStroke(newDesign('easy'), circle([60, 1], 3), CLOSE);
  assert.deepEqual([small.ok, small.code, small.panel], [false, 'small', 0]);
  // Beside earlier cuts, there can be room where it was drawn and not at the middle.
  const random = seeded(61);
  let [fell, tried] = [0, 0];
  while (fell < 5 && tried++ < 3000) {
    let design = newDesign('hard');
    for (let i = 0; i < 4; i++) design = cutStroke(design, randomStroke(random), CLOSE).design ?? design;
    const [at, size] = [35 + random() * 50, 5 + random() * 5];
    const off = size * 0.45;
    if (cutStroke(design, circle([at, 0], size), CLOSE).ok) continue;
    const result = cutStroke(design, circle([at, off], size), CLOSE);
    if (!result.ok) continue;
    fell++;
    assert.notEqual(result.notice, 'moved');
  }
  assert.equal(fell, 5, `only ${fell} in ${tried}`);
});

test('6: a loop that does not fit on one fold tries the other, and one that fits nowhere is refused', () => {
  const taken = tryCut(newDesign('hard'), { type: 'shape', shape: 'house', edge: 'point', at: 52, height: 18 }).design;
  const moved = cutStroke(taken, circle(polar(62, 14.9), 4), CLOSE);
  assert.deepEqual([moved.ok, moved.notice], [true, 'moved']);
  const onSideCrease = holes(moved.design).filter((loop) => loop.every((p) => gap(p, [[[0, 0], polar(100, 30)]]) < 6));
  assert.equal(onSideCrease.length, 1);
  const none = cutStroke(newDesign('easy'), circle(polar(60, 14), 3), CLOSE);
  assert.deepEqual([none.ok, none.code], [false, 'no-edge']);
});

test('7: an end within reach of an edge joins it, and one further off is refused', () => {
  for (const scale of [2.5, 3.4, 3.8]) {
    const short = (by) => through([46, by], [62, 16], [80, 0]);
    const { design } = cuts('easy', short(14 / scale), scale);
    assert.equal(design.cuts[0].points.filter((p) => Math.abs(p[1]) < 1e-9).length, 2);
    const refused = cutStroke(newDesign('easy'), short(7), scale);
    assert.deepEqual([refused.ok, refused.code], [false, 'no-edge']);
  }
});

const ARCHES = {
  sine: (t) => Math.sin(Math.PI * t),
  'half ellipse': (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)),
  parabola: (t) => 4 * t * (1 - t),
};
test('8: an even arch on Easy stays a curve, close to the stroke all along', (t) => {
  const random = seeded(8);
  let [made, worst, most, tried] = [0, 0, 0, 0];
  const others = {};
  for (const [kind, height] of Object.entries(ARCHES)) {
    for (const shake of [0, 0.3]) {
      for (let i = 0; i < 60; i++) {
        const [wide, deep] = [20 + random() * 25, 8 + random() * 8];
        // Side creases end sooner than point creases, at 86.6.
        const crease = Math.floor(random() * 12);
        const from = 30 + random() * ((crease % 2 ? 47 : 60) - wide);
        const arch = wobbly(trace((s) => [from + wide * s, deep * height(s)]), random, shake);
        const stroke = turn(arch, 30 * crease);
        tried++;
        const result = cutStroke(newDesign('easy'), stroke, CLOSE);
        if (!result.ok) {
          others[result.code] = (others[result.code] ?? 0) + 1;
          continue;
        }
        made++;
        const [cut] = result.design.cuts;
        const name = `${kind} ${i} shaken ${shake}`;
        assert.equal(result.notice, null, name);
        assert.ok(cut.via?.some(Boolean), `${name}: flattened`);
        assert.deepEqual(bendFaults(cut, DIFFICULTIES.easy.minRadius), [], name);
        most = Math.max(most, cut.points.length - 1);
        const near = nearest(flake(result.design));
        const sides = drawCut(cut).flat().map((p) => [p, p]);
        // Every place drawn is near the cut, and every place cut is near the drawing on its panel.
        worst = Math.max(worst, ...stroke.map(near));
        const drawn = sidesOf(arch, false);
        const beside = [drawn, sidesOf(mirror(arch), false), ...[30, -30].flatMap((d) => [arch, mirror(arch)].map((l) => sidesOf(turn(l, d), false)))];
        worst = Math.max(worst, Math.min(...beside.map((line) => Math.max(...sides.map(([p]) => gap(p, line))))));
      }
    }
  }
  t.diagnostic(`${made} of ${tried} arches cut, at most ${most} pieces, worst ${worst.toFixed(2)} mm, others ${JSON.stringify(others)}`);
  assert.ok(made >= 0.98 * tried);
  assert.deepEqual(Object.keys(others).filter((code) => code !== 'bridge'), [], 'only refused where paper would be too thin');
  assert.ok(worst <= 1.5, `${worst} mm off`);
});

test('9, 19: strokes that are refused say why, name their panel, and change nothing', () => {
  const design = newDesign('easy');
  const before = JSON.stringify(design);
  const cases = {
    'no-edge': through([50, 9], [70, 12]),
    centre: through([14, -1], [20, 7], [27, -1]),
    bridge: through([35, 0], [35, 17], [60, 17], [60, 0]),
    small: through([50, 0], [53, 9], [56, 0]),
    crosses: through([40, 0], [60, 20], [60, 5], [40, 15], [34, 0]),
  };
  for (const [code, line] of Object.entries(cases)) {
    for (const panel of [0, 7]) {
      const stroke = panel ? turn(mirror(line), 240) : line;
      const result = cutStroke(design, stroke, CLOSE);
      assert.deepEqual([result.ok, result.code, result.panel], [false, code, panel], code);
      assert.ok(result.spot.length > 2);
      assert.ok(result.message.length > 20);
    }
  }
  assert.equal(JSON.stringify(design), before);
  assert.equal(cutStroke(design, through([120, 0], [120, 30]), CLOSE).code, 'no-edge', 'off the paper');
  assert.equal(cutStroke(design, [[50, 5]], CLOSE).ok, false, 'a single place');
  assert.equal(cutStroke(design, [[50, 5], [50, 5]], CLOSE).ok, false);
});

test('a stroke with all cuts used is refused before anything else', () => {
  let design = newDesign('easy');
  for (const edge of ['point', 'valley']) design = tryCut(design, { type: 'shape', shape: 'house', edge, at: 50, height: 24 }).design ?? design;
  while (design.cuts.length < 3) design = { ...design, cuts: [...design.cuts, design.cuts[0]] };
  assert.equal(cutStroke(design, DIAMOND, CLOSE).code, 'no-cuts-left');
});

test('a wide U whose ends reach the fold is an ordinary cut, not a loop', () => {
  const { design, notice } = cuts('easy', trace((t) => [55 + 7 * Math.cos(Math.PI * t), 2 + 14 * Math.sin(Math.PI * t)]));
  assert.equal(notice, null);
  assert.equal(holes(design).length, 6);
  assert.ok(Math.max(...design.cuts[0].points.map((p) => p[1]), ...design.cuts[0].via.filter(Boolean).map((p) => p[1])) > 14);
});

test('a stroke across several panels becomes one cut and says that the folds repeat it', () => {
  const { notice } = cuts('hard', through([60, -30], [48, 4], [74, 34]));
  assert.equal(notice, 'folded');
});

test('a sketch with too much in it for Easy is cut, and says it was tidied', () => {
  const stroke = through([40, 0], [42, 10], [49, 5], [54, 15], [60, 5], [66, 10], [68, 0]);
  assert.equal(cuts('easy', stroke).notice, 'tidied');
  assert.equal(cuts('hard', stroke).notice, null);
});

test('C11: the line a stroke proposes is judged just as the stroke was, and cuts to the same design', () => {
  const random = seeded(110);
  let [made, refused] = [0, 0];
  for (const level of LEVELS) {
    let design = newDesign(level);
    for (let i = 0; i < 500; i++) {
      const result = cutStroke(design, randomStroke(random), CLOSE);
      if (!canWait(result)) {
        assert.ok(!result.ok);
        continue;
      }
      const shown = judge(design, propose(result.cut, result.asked), {});
      assert.deepEqual([shown.ok, shown.code, shown.falls, shown.removed], [result.ok, result.code, result.falls, result.removed]);
      if (!result.ok) refused++;
      else {
        made++;
        assert.deepEqual(shown.design, result.design);
        design = random() < 0.2 ? newDesign(level) : result.design;
      }
      if (design.cuts.length === DIFFICULTIES[level].maxCuts) design = newDesign(level);
    }
  }
  assert.ok(made > 100 && refused > 100, `${made} cut, ${refused} refused`);
});

test('panels are counted anticlockwise from the point crease', () => {
  assert.deepEqual([1, 31, 181, 359, -1].map((d) => panelOf(polar(50, d))), [0, 1, 6, 11, 11]);
});

test('a stroke on a Hard flake with seven cuts is quick, whether it is cut, moved or refused', (t) => {
  const random = seeded(7);
  const flakes = [];
  while (flakes.length < 15) {
    let design = newDesign('hard');
    for (let i = 0; i < 150 && design.cuts.length < 7; i++) design = cutStroke(design, randomStroke(random), CLOSE).design ?? design;
    if (design.cuts.length === 7) flakes.push(design);
  }
  const times = [];
  for (const design of flakes) {
    for (let i = 0; i < 80; i++) {
      // Circles inside a panel are the slow case: each may be tried in 18 places.
      const stroke = i % 4 ? randomStroke(random)
        : circle(polar(35 + random() * 55, 30 * Math.floor(random() * 12) + 11 + random() * 8), 3.5 + random() * 3, random());
      const began = performance.now();
      const { code } = cutStroke(design, stroke, CLOSE);
      const took = performance.now() - began;
      if (code !== 'no-edge' || i % 4 === 0) times.push(took); // most others never reach the slow part
    }
  }
  times.sort((a, b) => a - b);
  const [usual, worst] = [times[Math.floor(times.length * 0.95)], times.at(-1)];
  t.diagnostic(`${times.length} strokes: 95% within ${usual.toFixed(0)} ms, worst ${worst.toFixed(0)} ms`);
  assert.ok(usual <= 75 && worst <= 200, `${usual} ms, worst ${worst} ms`);
});

// A stroke on the open flake becomes one cut. Sizes are mm, angles degrees, and the point crease lies along x.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITS } from '../src/config.js';
import { judge, propose, same } from '../src/draft.js';
import { fromData, toData } from '../src/design.js';
import { betweenFolds, unfold } from '../src/geometry.js';
import { newDesign, tryCut } from '../src/rules.js';
import { canWait, cutStroke, onPaper, panelOf } from '../src/strokes.js';
import { bendFaults, drawCut } from './bend-checker.mjs';
import { gap, nearest, sidesOf, worstGap } from './fold-checker.mjs';
import { circle, heart, mirror, polar, randomStroke, through, trace, turn, wobbly } from './drawing.mjs';
import { seeded } from './support.mjs';

const CLOSE = 3.4; // screen points for each mm in the close-up of a 390 by 664 screen
const WHOLE = 1.79; // and with the whole flake in view

const cuts = (stroke, scale = CLOSE) => {
  const result = cutStroke(newDesign(), stroke, scale);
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
  assert.deepEqual(onPaper(16 / 5), { reach: 5, short: 1.5625, leave: 6.25, wobble: 0.9375, tidied: 1.5625, other: 3 });
  assert.deepEqual([onPaper(1).reach, onPaper(9).reach, onPaper(1).wobble, onPaper(9).wobble], [6, 4, 1.5, 0.7]);
  assert.deepEqual([onPaper(1).leave, onPaper(9).leave], [8, 5]);
});

test('3: a peak on the centered crease gives six whole diamonds', () => {
  const { design, notice } = cuts(DIAMOND);
  assert.equal(notice, null);
  assert.equal(holes(design).length, 6);
  const meant = Array.from({ length: 6 }, (_, k) => [DIAMOND, mirror(DIAMOND)].map((l) => turn(l, 60 * k))).flat();
  const made = holes(design).flatMap((loop) => sidesOf(loop));
  const drawn = meant.flatMap((line) => sidesOf(line, false));
  assert.ok(Math.max(worstGap(made, drawn), worstGap(drawn, made)) <= 1.5);
});

test('4: the same stroke in any panel, in either view, gives the same flake', () => {
  for (const line of [DIAMOND, trace((t) => [45 + 25 * t, 12 * Math.sin(Math.PI * t)])]) {
    const { design } = cuts(line);
    for (let k = 0; k < 6; k++) {
      for (const copy of [turn(line, 60 * k), turn(mirror(line), 60 * k)]) {
        for (const scale of [CLOSE, WHOLE]) assert.ok(sameFlake(design, cuts(copy, scale).design) <= 0.5);
      }
    }
  }
});

test('5: a closed heart across a crease is one cut and six matching shapes, wherever it was begun', () => {
  for (const degrees of [0, 30, 210]) {
    for (let start = 0; start < 1; start += 0.07) {
      const { design, notice } = cuts(turn(heart(62, 30, start), degrees));
      const name = `at ${degrees} from ${start}`;
      assert.equal(holes(design).length, 6, name);
      assert.equal(notice, null, name);
      const drawn = sidesOf(turn(heart(62, 30), degrees));
      const [k] = holes(design).map((loop) => worstGap(sidesOf(loop), drawn)).sort((a, b) => a - b);
      assert.ok(k <= 2.5, `${name}: ${k} mm from the heart`);
    }
  }
});

test('5: a small overlap or gap where a loop closes makes no difference', () => {
  const loop = (turns) => trace((t) => [62 + 11 * Math.cos(t * turns * 6.283 + 1), 11 * Math.sin(t * turns * 6.283 + 1)]);
  const { design } = cuts(loop(1));
  for (const turns of [0.9, 0.95, 1.05, 1.1]) assert.ok(sameFlake(design, cuts(loop(turns)).design) < 2, String(turns));
});

test('5: a long stroke with a short tail across a crease cuts the long part, or nothing', () => {
  const tail = [[84, -2], [88, -5]];
  const good = cuts([...DIAMOND, ...tail]);
  assert.ok(sameFlake(good.design, cuts(DIAMOND).design) < 0.5);
  assert.equal(good.notice, 'folded');
  // The long part goes through the center. The tail, on its own, is a cut that fits.
  const own = through([50, 0], [57, -11], [64, 0]);
  assert.ok(cutStroke(newDesign(), own, CLOSE).ok);
  const long = through([4, 0], [6, 3], [30, 14], [50, 24], [66, 14], [50, 0]);
  const refused = cutStroke(newDesign(), [...long, ...own], CLOSE);
  assert.deepEqual([refused.ok, refused.code], [false, 'centre']);
});

/** A straight line `out` mm from the center across the two panels beside the crease at 0, going on past each side by so many mm. */
function pastFolds(out, slant, before, after) {
  const [along, up] = [-Math.sin(slant * (Math.PI / 180)), Math.cos(slant * (Math.PI / 180))];
  const [from, to] = [-1, 1].map((side) => (side * out) / (up * Math.sqrt(3) - side * along));
  const at = (t) => [out + along * t, up * t];
  return { line: through(at(from - before), at(to + after)), length: to - from, reach: Math.max(...[from, to].map((t) => Math.hypot(...at(t)))) };
}

test('a straight line across the middle makes the hole that was drawn, however far it runs on past the far fold', () => {
  const random = seeded(12);
  let tried = 0;
  for (const slant of [0, 10, -10]) {
    for (let out = 12; out <= 24; out += 1) {
      for (let past = 0; past <= 15; past += 1.5) {
        for (const other of [0, 3]) {
          for (const ends of [[past, other], [other, past]]) {
            const { line, length, reach } = pastFolds(out, slant, ...ends);
            if (past > length - 1) continue; // about as much was drawn past the line as of it, so either can be meant
            for (const middle of [0, 30]) { // both Rotate positions
              for (const scale of [CLOSE, 2 * CLOSE]) {
                for (const shake of [0, 0.2]) {
                  const { design, falls } = cuts(wobbly(turn(line, middle), random, shake), scale);
                  const far = Math.max(...design.cuts[0].points.map((p) => Math.hypot(...p)));
                  const what = `${out} mm out, slanted ${slant}, ${ends} mm past the folds, on ${middle}, shaken ${shake}`;
                  assert.equal(falls, 'center', what);
                  assert.ok(far <= reach + 1, `${what}: ${far} mm, not ${reach}`);
                  tried++;
                }
              }
            }
          }
        }
      }
    }
  }
  assert.ok(tried > 10000, String(tried));
  // Across one panel only, begun a little short of the fold.
  for (let past = 0; past <= 6; past++) {
    const { design } = cuts(through([12.1, 1.5], [12.1, 7 + past]));
    assert.ok(Math.max(...design.cuts[0].points.map((p) => Math.hypot(...p))) < 15, `${past} mm past`);
  }
});

test('6: a circle in the middle of a panel moves to the fold, centered on it', () => {
  const at = polar(60, 13);
  for (let start = 0; start < 1; start += 0.1) {
    const { design, notice } = cuts(circle(at, 7, start));
    assert.equal(notice, 'moved');
    assert.equal(holes(design).length, 6);
    const xs = holes(design).map((loop) => loop.reduce((sum, p) => [sum[0] + p[0] / loop.length, sum[1] + p[1] / loop.length], [0, 0]));
    const middle = xs.find((p) => Math.abs(p[1]) < 0.01 && p[0] > 0);
    assert.ok(middle && Math.abs(middle[0] - at[0]) < 1, `${middle}`);
    const hole = holes(design).find((loop) => gap(middle, sidesOf(loop)) < 9 && loop.every((p) => p[0] > 40 && Math.abs(p[1]) < 9));
    assert.ok(hole.every((p) => Math.abs(Math.hypot(p[0] - at[0], p[1]) - 7) < 1.5));
  }
  // The other crease, when it is nearer, and a tie goes to the point crease.
  const onto = (degrees) => holes(cuts(circle(polar(62, degrees), 7)).design)
    .some((loop) => loop.every((p) => p[0] > 40 && Math.abs(p[1]) < 10));
  assert.deepEqual([onto(13), onto(15), onto(17)], [true, true, false]);
});

/** A stroke moved straight across the crease at `degrees`, after being drawn on the point crease. */
const beside = (line, off, degrees) => turn(line.map(([x, y]) => [x, y + off]), degrees);

test('6: a whole shape across a crease but off its middle is centered there, and says so if it moved far', () => {
  const shapes = { heart: heart(62, 29, 0.1), 'shaky heart': wobbly(heart(62, 29, 0.1), seeded(5), 0.35), circle: circle([60, 0], 14) };
  for (const [name, line] of Object.entries(shapes)) {
    for (const degrees of [0, 30, 210, 240]) {
      const { design } = cuts(beside(line, 0, degrees));
      for (const off of [1, 2, 4, 6, -2, -6]) {
        const moved = cuts(beside(line, off, degrees));
        const what = `${name}, ${off} mm off the crease at ${degrees}`;
        assert.ok(sameFlake(design, moved.design) <= 0.5, what);
        assert.equal(moved.notice, Math.abs(off) > 3 ? 'moved' : cuts(beside(line, 0, degrees)).notice, what);
      }
    }
  }
  // The message needs 8 points as well as 3 mm.
  assert.notEqual(cuts(beside(shapes.circle, 4, 0), WHOLE).notice, 'moved');
  assert.equal(cuts(beside(shapes.circle, 5, 0), WHOLE).notice, 'moved');
});

test('6: a loop with its middle further off is cut where it was drawn, or centered if that is refused', () => {
  const line = heart(62, 20, 0.1); // 22 mm wide
  for (const degrees of [0, 30]) {
    assert.equal(cuts(beside(line, 9, degrees)).notice, 'folded');
    const far = cuts(beside(line, 10.8, degrees));
    assert.equal(far.notice, 'moved');
    assert.ok(sameFlake(far.design, cuts(beside(line, 0, degrees)).design) <= 0.5);
  }
});

test('6: a loop that cannot be cut at the middle of its crease is cut where it was drawn, or refused there', () => {
  // Too small either way: the reason is for where it was drawn.
  const small = cutStroke(newDesign(), circle([60, 1], 2), CLOSE);
  assert.deepEqual([small.ok, small.code, small.panel], [false, 'small', 0]);
  // Beside earlier cuts, there can be room where it was drawn and not at the middle.
  const random = seeded(61);
  let [fell, tried] = [0, 0];
  while (fell < 5 && tried++ < 3000) {
    let design = newDesign();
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

test('6: a loop that does not fit on one fold tries the other, and one that fits nowhere is refused with the reason there', () => {
  const taken = tryCut(newDesign(), { type: 'shape', shape: 'house', edge: 'point', at: 52, height: 18 }).design;
  const moved = cutStroke(taken, circle(polar(62, 14.9), 4), CLOSE);
  assert.deepEqual([moved.ok, moved.notice], [true, 'moved']);
  const onSideCrease = holes(moved.design).filter((loop) => loop.every((p) => gap(p, [[[0, 0], polar(100, 30)]]) < 6));
  assert.equal(onSideCrease.length, 1);
  const none = cutStroke(newDesign(), circle(polar(60, 14), 2), CLOSE);
  assert.deepEqual([none.ok, none.code], [false, 'small']);
});

test('7: an end within reach of an edge joins it, and so does one further off', () => {
  for (const scale of [2.5, 3.4, 3.8]) {
    const short = (by) => through([46, by], [62, 16], [80, 0]);
    const { design } = cuts(short(14 / scale), scale);
    assert.equal(design.cuts[0].points.filter((p) => Math.abs(p[1]) < 1e-9).length, 2);
    assert.ok(Math.abs(cuts(short(7), scale).design.cuts[0].points[0][1]) < 1e-9);
  }
});

const ARCHES = {
  sine: (t) => Math.sin(Math.PI * t),
  'half ellipse': (t) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)),
  parabola: (t) => 4 * t * (1 - t),
};
test('8: an even arch stays a curve, close to the stroke all along', (t) => {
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
        const result = cutStroke(newDesign(), stroke, CLOSE);
        if (!result.ok) {
          others[result.code] = (others[result.code] ?? 0) + 1;
          continue;
        }
        made++;
        const [cut] = result.design.cuts;
        const name = `${kind} ${i} shaken ${shake}`;
        assert.equal(result.notice, null, name);
        assert.ok(cut.via?.some(Boolean), `${name}: flattened`);
        assert.deepEqual(bendFaults(cut, LIMITS.minRadius), [], name);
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
  const design = newDesign();
  const before = JSON.stringify(design);
  const cases = {
    centre: through([8, -1], [14, 5], [23, -1]),
    bridge: through([35, 0], [35, 19], [60, 19], [60, 0]),
    small: through([50, 0], [52, 5], [54, 0]),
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
  assert.equal(cutStroke(design, through([120, 0], [120, 30]), CLOSE).code, 'off-paper');
  assert.equal(cutStroke(design, [[50, 5]], CLOSE).ok, false, 'a single place');
  assert.equal(cutStroke(design, [[50, 5], [50, 5]], CLOSE).ok, false);
});

test('a wide U whose ends reach the fold is an ordinary cut, not a loop', () => {
  const { design, notice } = cuts(trace((t) => [55 + 7 * Math.cos(Math.PI * t), 2 + 14 * Math.sin(Math.PI * t)]));
  assert.equal(notice, null);
  assert.equal(holes(design).length, 6);
  assert.ok(Math.max(...design.cuts[0].points.map((p) => p[1]), ...design.cuts[0].via.filter(Boolean).map((p) => p[1])) > 14);
});

test('a stroke across several panels becomes one cut and says that the folds repeat it', () => {
  const { notice } = cuts(through([60, -30], [48, 4], [74, 34]));
  assert.equal(notice, 'folded');
});

test('a sketch with too much in it is cut, and says it was tidied', () => {
  const zigzag = (...tips) => through([40, 0], ...tips, [76, 0]);
  const few = [[42, 10], [49, 5], [54, 15], [60, 5], [66, 10]];
  assert.equal(cuts(zigzag(...few)).notice, null);
  assert.equal(cuts(zigzag(...Array.from({ length: 11 }, (_, i) => [42 + 3 * i, i % 2 ? 6 : 10]))).notice, 'tidied');
});

test('C11: the line a stroke proposes is judged just as the stroke was, and cuts to the same design', () => {
  const random = seeded(110);
  let [made, refused] = [0, 0];
  let design = newDesign();
  for (let i = 0; i < 1500; i++) {
    if (i % 40 === 0) design = newDesign(); // before too little paper is left to cut
    const result = cutStroke(design, randomStroke(random), CLOSE);
    if (!canWait(result)) {
      assert.ok(!result.ok);
      continue;
    }
    const shown = judge(design, propose(result.cut, result.asked), {});
    // With a corner on an edge, the reason for a line that is too small is the corner, because that is what to move.
    if (shown.code === 'meets' && result.code === 'small') continue;
    assert.deepEqual([shown.ok, shown.code, shown.falls, shown.removed], [result.ok, result.code, result.falls, result.removed]);
    if (!result.ok) refused++;
    else {
      made++;
      assert.deepEqual(shown.design, result.design);
      design = random() < 0.2 ? newDesign() : result.design;
    }
  }
  assert.ok(made > 100 && refused > 100, `${made} cut, ${refused} refused`);
});

const flat = (stroke, design = newDesign()) => cutStroke(design, stroke, CLOSE, { flat: true });

test('29: a stroke that stays on the folded paper gives the same cut whether it is folded or flat', () => {
  const random = seeded(29);
  let [made, refused] = [0, 0];
  let design = newDesign();
  for (let i = 0; made < 200 || refused < 100; i++) {
    if (i % 30 === 0) design = newDesign();
    const stroke = randomStroke(random);
    if (stroke.some((p) => panelOf(p) !== 0 || Math.hypot(...p) > 100)) continue;
    const [folded, own] = [cutStroke(design, stroke, CLOSE), flat(stroke, design)];
    assert.deepEqual([own.ok, own.code, own.panel], [folded.ok, folded.code, folded.panel]);
    assert.ok(same(own.cut, folded.cut), JSON.stringify([own.cut, folded.cut]));
    if (own.ok) made++;
    else refused++;
    design = own.design ?? design;
  }
});

test('29: beside the folded paper there is nothing to cut, so a flat stroke cuts only what it crosses', () => {
  // Drawn in from well outside the fold, where the open flake has a panel to fold back.
  const bite = [[44, -20], [56, 12], [68, -20]];
  const { design, notice, panel } = flat(through(...bite));
  assert.deepEqual([notice, panel], [null, 0]);
  const near = nearest(sidesOf(bite, false));
  const { points } = design.cuts[0];
  assert.ok(points.every((p) => near(p) < 1.5), JSON.stringify(points));
  const on = [51.5, 60.5]; // where the lines above cross the fold
  assert.ok(points.filter((p) => p[1] < 1e-6).every((p, i) => Math.abs(p[0] - on[i]) < 1.5));
  // Out over the fold and in again, one part is cut and the other is owned up to.
  assert.equal(flat(through([40, -4], [50, 13], [62, -5], [72, 9], [80, -4])).notice, 'left-paper');
  assert.equal(flat(through([130, 10], [140, 40])).code, 'off-paper');
});

test('29: flat, a loop inside the paper moves to a fold, one across a fold is cut where it is, and one round the tip makes a hole', () => {
  assert.equal(flat(circle(polar(60, 13), 7)).notice, 'moved');
  const across = flat(circle([60, 3], 8));
  assert.deepEqual([across.ok, across.notice], [true, null]);
  assert.ok(Math.abs(Math.max(...unfold(across.design.outline).slice(1).flat().filter((p) => Math.abs(p[1]) < 15 && p[0] > 0).map((p) => p[1])) - 11) < 1, 'its middle stays off the fold');
  const tip = flat(circle([0, 0], 24));
  assert.deepEqual([tip.ok, tip.falls, tip.asked], [true, 'center', 'center']);
  assert.equal(flat(through(polar(24, -10), polar(24, 40))).falls, 'center');
});

test('panels are counted anticlockwise from the point crease', () => {
  assert.deepEqual([1, 31, 181, 359, -1].map((d) => panelOf(polar(50, d))), [0, 1, 6, 11, 11]);
});

test('29: a place beside the folded paper is held at the nearest fold, in panel 0, where a line still meets the fold', () => {
  for (let i = 0; i < 3600; i++) {
    const [r, a] = [0.01 + (i % 130), i / 10];
    const p = polar(r, a);
    const held = betweenFolds(p);
    assert.equal(panelOf(held), 0, `${r} at ${a}`);
    if (a > 0 && a < 30) {
      assert.deepEqual(held, p);
      continue;
    }
    const away = Math.min(...[0, 30].map((fold) => (Math.cos(((a - fold) * Math.PI) / 180) > 0 ? r * Math.abs(Math.sin(((a - fold) * Math.PI) / 180)) : r)));
    assert.ok(Math.abs(Math.hypot(held[0] - p[0], held[1] - p[1]) - away) < 1e-6, `${r} at ${a}`);
  }
  for (const fold of [0, 30]) {
    const corner = betweenFolds(polar(60, fold ? 50 : -20));
    const points = [48, 0, 72].map((at, i) => (i === 1 ? corner : polar(at, fold)));
    points.splice(1, 0, polar(50, 15));
    points.splice(3, 0, polar(66, 15));
    assert.equal(tryCut(newDesign(), { type: 'free', points }, { exact: true }).code, 'meets', `fold at ${fold}`);
  }
});

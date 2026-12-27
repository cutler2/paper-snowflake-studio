// The checker has to be trusted before anything it checks, so it is proved on hand-made sheets.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { A4, LETTER, compare, compareWedge, flatStage, fold, foldAndCut, gap, matchDrawing, nearest, sidesOf, walk } from './fold-checker.mjs';

const RAD = Math.PI / 180;
const polar = (r, deg) => [r * Math.cos(deg * RAD), r * Math.sin(deg * RAD)];

// One cut line across a section: a zigzag from the point edge (angle 0) to the valley edge (30).
const ZIGZAG = [[88, 0], [66, 8], [78, 17], [55, 30]];

/** A sheet with two flake points on the long centre line. `change(section, line)` can spoil it. */
function handMade({ change = (_, line) => line, letters = (n) => n, bend = 0, paper = LETTER, turn = 90, line: zigzag = ZIGZAG } = {}) {
  const loop = [];
  const cuts = [];
  for (let k = 0; k < 6; k++) {
    for (const [i, sign] of [1, -1].entries()) {
      const base = turn + 60 * k + (sign < 0 ? 60 : 0);
      const line = change(2 * k + i, zigzag).map(([r, a]) => polar(r, base + sign * a));
      if (sign < 0) line.reverse();
      loop.push(...line.slice(0, -1));
      cuts.push(line);
    }
  }
  const hexagon = Array.from({ length: 6 }, (_, k) => polar(100, turn + 60 * k));
  const order = ['A', 'C', 'C', 'B', 'C', 'C'];
  const at = (i) => 30 * i + turn - 90 + (i === 2 ? bend : 0);
  return {
    sheet: {
      paper, cuts, outer: loop, waste: [hexagon, loop],
      folds: order.map((_, i) => [polar(95, at(i)), polar(95, at(i) + 180)]),
      letters: [...order, ...order].map((n, i) => ({ n: letters(n, i), p: polar(103, 30 * i + turn - 90 + 3) })),
    },
    loop,
  };
}

for (const [name, paper] of Object.entries({ Letter: LETTER, A4 })) {
  test(`a correct ${name} sheet folds into 12 layers and unfolds into the flake`, () => {
    const { sheet, loop } = handMade({ paper });
    const made = foldAndCut(sheet);
    assert.ok(compare(made, [loop]) < 0.001);
    assert.ok(compareWedge(made, [ZIGZAG.map(([r, a]) => polar(r, a))]) < 0.001);
  });
}

// A line across every section near the middle, which leaves a hole.
const ACROSS = [[20, 0], [26, 13], [22, 30]];
/** A sheet with a hole, spoiled by changing the hole's `cuts` or its `waste`, or both. */
function withHole({ change, cuts = (list) => list, waste = (loop) => [loop] } = {}) {
  const { sheet, loop } = handMade();
  const hole = handMade({ line: ACROSS, change });
  const right = handMade({ line: ACROSS });
  return { sheet: { ...sheet, cuts: [...sheet.cuts, ...cuts(hole.sheet.cuts)], waste: [...sheet.waste, ...waste(hole.loop)] }, loops: [loop, right.loop] };
}
const HOLED_WEDGE = [ZIGZAG, ACROSS].map((line) => line.map(([r, a]) => polar(r, a)));

test('C10: a sheet with a hole in the middle folds and cuts into a flake with that hole', () => {
  const { sheet, loops } = withHole();
  const made = foldAndCut(sheet);
  assert.ok(compare(made, loops) < 0.001);
  assert.ok(compareWedge(made, HOLED_WEDGE) < 0.001);
  assert.deepEqual([[0, 0], [15, 5], [40, 5]].map(made.keeps), [false, false, true]);
});

test('C10: a hole of the wrong size, a missing one and one left as paper are caught', () => {
  const larger = foldAndCut(withHole({ change: (_, line) => line.map(([r, a]) => [r + 1, a]) }).sheet);
  assert.ok(compare(larger, withHole().loops) > 0.5 && compareWedge(larger, HOLED_WEDGE) > 0.5);
  const missing = foldAndCut(handMade().sheet);
  assert.ok(compare(missing, withHole().loops) > 0.5 && compareWedge(missing, HOLED_WEDGE) > 0.5);
  const made = foldAndCut(withHole().sheet);
  assert.equal(compare({ ...made, keeps: (p) => Math.hypot(...p) < 15 || made.keeps(p) }, withHole().loops), Infinity);
});

for (const [name, [spoil, why]] of Object.entries({
  'a hole that is moved in one section': [{ change: (s, line) => (s === 4 ? line.map(([r, a]) => [r + 1, a]) : line) }, /cut lines on layer/],
  'a hole with a line and no hatching': [{ waste: () => [] }, /hatching/],
  'a hatched middle with no line to cut': [{ cuts: () => [] }, /hatching/],
})) test(`C10: fails: ${name}`, () => assert.throws(() => foldAndCut(withHole(spoil).sheet), why));

test('C10: fails: a sheet where nothing is left along one side of the cone', () => {
  // Everything beside line B is hatched, so the pieces fall apart when it is unfolded.
  const { sheet } = handMade({ line: [[0.2, 0], [60, 14], [88, 20], [55, 30]] });
  assert.throws(() => foldAndCut(sheet), /nothing is left/);
});

test('the quarter and the cone show the parts of the page the steps rely on', () => {
  const stages = {};
  fold(handMade().sheet, stages);
  const middle = ({ part }) => part.reduce((sum, p) => [sum[0] + p[0] / part.length, sum[1] + p[1] / part.length], [0, 0]);
  const where = Object.fromEntries(['half', 'quarter', 'cone'].map((n) => [n, ['front', 'back'].map((s) => middle(stages[n][s]).map(Math.sign).join())]));
  // The first number is left or right of line B, the second above or below line A.
  assert.deepEqual(where, { half: ['0,-1', '0,1'], quarter: ['-1,-1', '1,-1'], cone: ['1,-1', '1,-1'] });
});

test('a wedge that differs from the sheet is caught, even if the flake makes the same mistake', () => {
  const made = foldAndCut(handMade({ change: (_, line) => line.map(([r, a]) => [r * 0.95, a]) }).sheet);
  assert.ok(compareWedge(made, [ZIGZAG.map(([r, a]) => polar(r, a))]) > 0.5);
});

test('a flake that differs by 1 mm from the sheet is caught', () => {
  const { sheet } = handMade();
  const { loop } = handMade({ change: (_, line) => line.map(([r, a]) => [r + 1, a]) });
  assert.ok(compare(foldAndCut(sheet), [loop]) > 0.5);
});

test('a flake with paper and gaps the wrong way round is caught', () => {
  const { sheet, loop } = handMade();
  const paper = foldAndCut(sheet);
  assert.equal(compare({ ...paper, keeps: (p) => !paper.keeps(p) }, [loop]), Infinity);
});

const broken = {
  'a section that is not mirrored': [
    { change: (s, line) => (s === 3 ? line.map(([, a], i) => [line[3 - i][0], a]) : line) },
    /cut lines on layer/,
  ],
  'a cut line moved by 1 mm in one section': [
    { change: (s, line) => (s === 5 ? line.map(([r, a]) => [r + 1, a]) : line) }, /cut lines on layer/,
  ],
  'the first two folds in the wrong order': [{ letters: (n) => ({ A: 'B', B: 'A', C: 'C' })[n] }, /line A does not run/],
  'the thirds folded before the quarters': [{ letters: (n) => ({ A: 'A', B: 'C', C: 'B' })[n] }, /lettered B/],
  'the thirds folded first': [{ letters: (n) => ({ A: 'C', B: 'B', C: 'A' })[n] }, /line A/],
  'two single fold letters swapped': [{ letters: (n, i) => (i === 2 ? 'B' : i === 3 ? 'C' : n) }, /Sheet cannot be folded/],
  'a fold line 2 degrees off': [{ bend: 2 }, /Sheet cannot be folded/],
  'the pattern and folds turned by 30 degrees': [{ turn: 60 }, /Sheet cannot be folded/],
};
for (const [name, [options, why]] of Object.entries(broken)) {
  test(`fails: ${name}`, () => {
    assert.throws(() => foldAndCut(handMade(options).sheet), why);
  });
}

test('fails: one face unprinted', () => {
  const { sheet } = handMade();
  // Remove the cut lines from below line A, which is the front once the sheet is in half.
  const cuts = sheet.cuts.filter((line) => line.every(([, y]) => y > -1e-6));
  assert.equal(cuts.length, 6);
  assert.throws(() => foldAndCut({ ...sheet, cuts }), /an outer face shows no cut lines|cut lines on layer/);
});

test('fails: hatching that does not follow the cut lines', () => {
  const { sheet } = handMade();
  const waste = [sheet.waste[0], sheet.waste[1].map(([x, y]) => [x * 0.97, y * 0.97])];
  assert.throws(() => foldAndCut({ ...sheet, waste }), /hatching/);
});

test('fails: a chop line that leaves paper beyond the cut lines', () => {
  const { sheet } = handMade();
  assert.throws(() => foldAndCut({ ...sheet, outer: sheet.waste[0], waste: [] }), /hatching/);
});

test('a drawing whose pattern is turned on its paper, or of another shape of paper, is caught', () => {
  const { sheet, loop } = handMade();
  const turnBy = (deg) => ([x, y]) => [x * Math.cos(deg * RAD) - y * Math.sin(deg * RAD), x * Math.sin(deg * RAD) + y * Math.cos(deg * RAD)];
  const drawn = (pattern, paper = sheet.paper) => ({
    paper: [paper.map(turnBy(90))], creases: [{ n: 'A', line: [[0, -105], [0, 105]] }], printed: [[...loop, loop[0]].map(turnBy(pattern))],
  });
  assert.notEqual(matchDrawing(drawn(90), flatStage(sheet)), null);
  assert.equal(matchDrawing(drawn(120), flatStage(sheet)), null);
  assert.equal(matchDrawing(drawn(90, A4), flatStage(sheet)), null);
  const square = [[-108, -108], [108, -108], [108, 108], [-108, 108]];
  assert.equal(matchDrawing(drawn(90, square), flatStage(sheet), 10), null);
});

test('the quick lookup of the nearest line gives the same answer as trying every line', () => {
  const sheets = [{}, { paper: A4 }, ...Object.values(broken).map(([options]) => options)];
  for (const options of sheets) {
    const { sheet, loop } = handMade(options);
    const lines = sheet.cuts.flatMap((line) => sidesOf(line, false));
    const sets = [lines, sidesOf(loop), sidesOf(sheet.paper), sheet.folds, lines.slice(0, 1)];
    for (const segments of sets) {
      const near = nearest(segments);
      const tried = [...walk(lines), ...walk(sheet.folds)].filter((_, i) => i % 7 === 0);
      for (const p of [...tried, ...sheet.paper, [0, 0], [500, -300]]) assert.equal(near(p), gap(p, segments));
    }
  }
  assert.equal(nearest([])([1, 2]), Infinity);
});

// The checker has to be trusted before anything it checks, so it is proved on hand-made sheets.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compare, flatStage, foldAndCut, matchDrawing } from './fold-checker.mjs';

const RAD = Math.PI / 180;
const polar = (r, deg) => [r * Math.cos(deg * RAD), r * Math.sin(deg * RAD)];

// One cut line across a section: a zigzag from the point edge (angle 0) to the valley edge (30).
const ZIGZAG = [[80, 0], [60, 8], [70, 17], [50, 30]];

/** A sheet with a flake point towards each end of the diagonal. `change(section, line)` can spoil it. */
function handMade({ change = (_, line) => line, letters = (n) => n, bend = 0 } = {}) {
  const loop = [];
  const cuts = [];
  for (let k = 0; k < 6; k++) {
    for (const [i, sign] of [1, -1].entries()) {
      const base = 45 + 60 * k + (sign < 0 ? 60 : 0);
      const line = change(2 * k + i, ZIGZAG).map(([r, a]) => polar(r, base + sign * a));
      if (sign < 0) line.reverse();
      loop.push(...line.slice(0, -1));
      if (line.length > 1) cuts.push(line);
    }
  }
  const square = [[-90, -90], [90, -90], [90, 90], [-90, 90]];
  const order = ['A', 'C', 'B', 'C', 'B', 'C'];
  const folds = order.map((_, i) => [polar(80, 45 + 30 * i + (i === 2 ? bend : 0)), polar(80, 225 + 30 * i + (i === 2 ? bend : 0))]);
  return {
    sheet: {
      square, folds, cuts, waste: [square, loop],
      letters: [...order, ...order].map((n, i) => ({ n: letters(n, i), p: polar(86, 45 + 30 * i + 3) })),
    },
    loop,
  };
}

test('a correct sheet folds into 12 layers and unfolds into the flake', () => {
  const { sheet, loop } = handMade();
  assert.ok(compare(foldAndCut(sheet), [loop]) < 0.001);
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
  'fold letters B and C swapped': [{ letters: (n) => ({ A: 'A', B: 'C', C: 'B' })[n] }, /lettered B/],
  'two single fold letters swapped': [{ letters: (n, i) => (i === 1 ? 'B' : i === 2 ? 'C' : n) }, /Sheet cannot be folded/],
  'fold letters A and B swapped': [{ letters: (n) => ({ A: 'B', B: 'A', C: 'C' })[n] }, /line A/],
  'a fold line 2 degrees off': [{ bend: 2 }, /Sheet cannot be folded/],
};
for (const [name, [options, why]] of Object.entries(broken)) {
  test(`fails: ${name}`, () => {
    assert.throws(() => foldAndCut(handMade(options).sheet), why);
  });
}

test('fails: one face unprinted', () => {
  const { sheet } = handMade();
  // Remove the cut lines from one side of the diagonal, which is one face of the first triangle.
  const cuts = sheet.cuts.filter((line) => line.every(([x, y]) => y - x < 1e-6));
  assert.equal(cuts.length, 6);
  assert.throws(() => foldAndCut({ ...sheet, cuts }), /an outer face shows no cut lines|cut lines on layer/);
});

test('fails: hatching that does not follow the cut lines', () => {
  const { sheet } = handMade();
  const waste = [sheet.square, sheet.waste[1].map(([x, y]) => [x * 0.97, y * 0.97])];
  assert.throws(() => foldAndCut({ ...sheet, waste }), /hatching/);
});

test('a drawing whose pattern is turned on its paper is caught', () => {
  const { sheet, loop } = handMade();
  const turnBy = (deg) => ([x, y]) => [x * Math.cos(deg * RAD) - y * Math.sin(deg * RAD), x * Math.sin(deg * RAD) + y * Math.cos(deg * RAD)];
  const drawn = (pattern) => ({
    paper: [sheet.square.map(turnBy(-45))], creases: [{ n: 'A', line: [[-120, 0], [120, 0]] }], printed: [[...loop, loop[0]].map(turnBy(pattern))],
  });
  assert.notEqual(matchDrawing(drawn(-45), flatStage(sheet)), null);
  assert.equal(matchDrawing(drawn(0), flatStage(sheet)), null);
});

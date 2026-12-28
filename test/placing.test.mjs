// The waiting shape as data: where it first goes, and how it is dragged, slid and resized. Sizes are mm.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITS, RADIUS, SHAPES } from '../src/config.js';
import { VALLEY, dist } from '../src/geometry.js';
import { dragTo, grip, otherCrease, resize, slide } from '../src/placing.js';
import { firstFit, isRoomy, newDesign, tryCut } from '../src/rules.js';
import { score } from '../src/score.js';
import { polar } from './drawing.mjs';
import { randomFrill, randomMix, sizesOf } from './support.mjs';

const EDGES = ['point', 'valley'];
const house = (edge, at, height = 24) => ({ type: 'shape', shape: 'house', edge, at, height });
const close = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what ?? ''} ${a} and ${b}`);
/** Fill the flake, so that no house of this height fits on it. */
function fill(height, design = newDesign()) {
  for (let cut = firstFit(design, 'house', height); cut?.height === height; cut = firstFit(design, 'house', height)) ({ design } = tryCut(design, cut));
  return design;
}
/** The same place found by trying every one, at every size, and asking only whether it can be cut and whether it is roomy. */
function plainSearch(design, shape, wanted, edge) {
  const [smallest, largest] = SHAPES[shape].sizes;
  const from = Math.max(smallest, Math.min(largest, wanted));
  const sizes = Array.from({ length: Math.ceil((from - smallest) / 2) }, (_, i) => from - 2 * i);
  for (const height of [...sizes, smallest]) {
    const fits = [];
    for (const on of [edge, EDGES.find((one) => one !== edge)]) {
      for (let at = RADIUS - Math.ceil(height * 0.7); at >= LIMITS.centre; at -= 0.5) {
        const cut = { type: 'shape', shape, edge: on, at, height };
        if (tryCut(design, cut, { quick: true }).ok) fits.push(cut);
      }
    }
    if (fits.length) return fits.find((cut) => isRoomy(design.outline, cut)) ?? fits[0];
  }
  return null;
}

test('28: a shape first goes to the crease asked for, and to the other only when that is full', () => {
  for (const edge of EDGES) {
    for (const shape of Object.keys(SHAPES)) {
      for (const height of sizesOf(shape)) {
        const cut = firstFit(newDesign(), shape, height, edge);
        assert.deepEqual([cut.height, tryCut(newDesign(), cut).ok], [height, true]);
        // The largest can have a roomy place on the other crease only.
        if (height <= 24) assert.equal(cut.edge, edge, `${shape} ${height}`);
      }
    }
    // One long bite takes the paper beside this crease and leaves room on the other.
    const along = (r, off) => polar(r, edge === 'point' ? off : 30 - off);
    const { ok, design, message } = tryCut(newDesign(), { type: 'free', points: [along(14, 0), along(20, 9), along(78, 3), along(82, 0)] });
    assert.ok(ok, message);
    const cut = firstFit(design, 'house', 18, edge);
    assert.equal(cut.edge, EDGES.find((one) => one !== edge));
    assert.ok(tryCut(design, cut).ok);
  }
});

test('19: with little room, a shape gets the largest size that fits, in steps of 2 mm, or no place at all', (t) => {
  const seen = { asked: 0, smaller: 0, smallest: 0, none: 0 };
  const names = Object.keys(SHAPES);
  const crowded = [fill(24), fill(10), ...[1, 2, 3].map(randomMix), ...[1, 2, 3].map(randomFrill)];
  for (const [i, design] of crowded.entries()) {
    for (let k = 0; k < 3; k++) {
      const [shape, wanted, edge] = [names[(3 * i + k) % names.length], [24, 40, 19.3][k], EDGES[(i + k) % 2]];
      const cut = firstFit(design, shape, wanted, edge);
      assert.deepEqual(cut, plainSearch(design, shape, wanted, edge), `${shape} ${wanted} on design ${i}`);
      const [smallest, largest] = SHAPES[shape].sizes;
      seen[!cut ? 'none' : cut.height === Math.min(largest, wanted) ? 'asked' : cut.height === smallest ? 'smallest' : 'smaller']++;
    }
  }
  t.diagnostic(JSON.stringify(seen));
  assert.ok(Object.values(seen).every(Boolean), JSON.stringify(seen));
});

test('a finger on a shape keeps its place on it, in every panel, and one elsewhere brings it over', () => {
  for (const edge of EDGES) {
    const cut = house(edge, 40);
    for (let k = 0; k < 6; k++) {
      const crease = 60 * k + (edge === 'point' ? 0 : 30);
      for (const [r, off] of [[45, 6], [45, -6], [52, 0], [60, 3]]) {
        const from = polar(r, crease + off);
        const by = grip(cut, from, 4);
        const middle = [from[0] + by[0], from[1] + by[1]];
        assert.ok(dist(middle, polar(52, crease)) < 1e-9);
        close(dragTo(cut, middle).at, 40, 'touching it moves nothing:');
        const out = polar(7, crease);
        close(dragTo(cut, [middle[0] + out[0], middle[1] + out[1]]).at, 47);
      }
      assert.deepEqual(grip(cut, polar(70, crease), 4), [0, 0]);
      const moved = dragTo(cut, polar(70, crease));
      assert.equal(moved.edge, edge);
      close(moved.at, 58);
    }
  }
});

test('it changes crease only where the other is nearer by 2 mm, so it does not flicker', () => {
  for (const [edge, next] of [EDGES, [...EDGES].reverse()]) {
    const at = (off) => polar(60, edge === 'point' ? off : 30 - off);
    assert.equal(dragTo(house(edge, 40), at(15.8)).edge, edge);
    const over = dragTo(house(edge, 40), at(16.2));
    assert.equal(over.edge, next);
    assert.equal(dragTo(over, at(14.2)).edge, next, 'nor straight back');
    assert.equal(dragTo(over, at(13.8)).edge, edge);
  }
});

test('it stops at the center and at the outside of the paper, however it is moved', () => {
  for (const edge of EDGES) {
    const length = edge === 'point' ? 100 : 100 * VALLEY[0];
    const crease = edge === 'point' ? 0 : 30;
    assert.equal(dragTo(house(edge, 40), polar(2, crease)).at, 0);
    close(dragTo(house(edge, 40), polar(150, crease)).at, length - 24);
    assert.equal(slide(house(edge, 3), -5).at, 0);
    close(slide(house(edge, length - 25), 5).at, length - 24);
    assert.equal(slide(house(edge, 40), 5).at, 45);
    // Growing can take it past either end. It then goes no further that way, and comes back without a jump.
    const [out, inner] = [resize(house(edge, length - 24), 30), resize(house(edge, 0), 30)];
    close(out.at, length - 27);
    assert.equal(inner.at, -3);
    for (const [cut, by] of [[out, 1], [inner, -1]]) {
      assert.equal(slide(cut, 2 * by).at, cut.at);
      assert.equal(slide(cut, -by).at, cut.at - by);
      const middle = cut.at + 15;
      close(dragTo(cut, polar(middle + 9 * by, crease)).at, cut.at);
      close(dragTo(cut, polar(middle - 0.5 * by, crease)).at, cut.at - 0.5 * by);
    }
  }
  const there = otherCrease(house('point', 76));
  assert.equal(there.edge, 'valley');
  close(there.at, 100 * VALLEY[0] - 24);
  assert.deepEqual(otherCrease(house('valley', 40)), house('point', 40));
});

test('16: resizing keeps the middle in place, at any size', () => {
  for (const edge of EDGES) {
    for (const at of [0, 40, 60.3]) {
      let cut = house(edge, at);
      for (let height = 10; height <= 40; height += 0.3) {
        cut = resize(cut, height);
        assert.equal(cut.height, height);
        close(cut.at + height / 2, at + 12);
      }
    }
  }
});

const scoreOf = (cut, design = newDesign()) => score(tryCut(design, cut).design.outline);

test('12: a first House, Tree or Heart is Easy at 18, 24 and 30, and as far out as that allows', () => {
  for (const edge of EDGES) {
    for (const shape of ['house', 'tree', 'heart']) {
      for (const height of [18, 24, 30]) {
        const cut = firstFit(newDesign(), shape, height, edge);
        const { label, points } = scoreOf(cut);
        // Half way out there is paper to spare. A small heart has points for its own tight bends, wherever it is.
        const least = scoreOf({ ...cut, at: 52 - height / 2 }).points;
        assert.deepEqual([cut.edge, cut.height, label, points], [edge, height, 'Easy', least], `${shape} ${height} ${edge}`);
        if (height === 24) assert.ok(scoreOf(slide(cut, 0.5)).points > points, `${shape} ${height} ${edge} could go further out`);
      }
    }
  }
});

test('a shape takes a roomy place on the other crease before a tight one on this, and a tight one if there is no other', () => {
  const seen = new Set();
  for (const edge of EDGES) {
    const folds = [edge, EDGES.find((one) => one !== edge)];
    for (const height of [18, 24, 30]) {
      let design = newDesign();
      for (let cut = firstFit(design, 'house', height, edge); cut?.height === height; cut = firstFit(design, 'house', height, edge)) {
        const [all, roomy] = [() => true, (one) => isRoomy(design.outline, one)].map((want) => folds.filter((on) =>
          Array.from({ length: 160 }, (_, i) => house(on, 10 + i / 2, height)).some((one) => want(one) && tryCut(design, one, { quick: true }).ok)));
        assert.equal(cut.edge, roomy[0] ?? all[0]);
        assert.equal(isRoomy(design.outline, cut), roomy.length > 0);
        seen.add(roomy.length ? roomy[0] === all[0] ? 'roomy' : 'roomy on the other' : 'tight');
        ({ design } = tryCut(design, cut));
      }
    }
  }
  assert.deepEqual([...seen].sort(), ['roomy', 'roomy on the other', 'tight']);
});

// The waiting shape as data: where it first goes, and how it is dragged, slid and resized. Sizes are mm.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITS, SHAPES } from '../src/config.js';
import { VALLEY, dist } from '../src/geometry.js';
import { dragTo, grip, heightFrom, otherCrease, resize, resizeToFit, slide } from '../src/placing.js';
import { firstFit, isRoomy, newDesign, tryCut } from '../src/rules.js';
import { score } from '../src/score.js';
import { polar } from './drawing.mjs';

const EDGES = ['point', 'valley'];
const house = (edge, at, height = 24) => ({ type: 'shape', shape: 'house', edge, at, height });
const close = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what ?? ''} ${a} and ${b}`);
/** Fill the flake, so that no house of this height fits on it. */
function fill(height, design = newDesign()) {
  for (let cut = firstFit(design, 'house', height); cut; cut = firstFit(design, 'house', height)) ({ design } = tryCut(design, cut));
  return design;
}

test('28: a shape first goes to the crease asked for, and to the other only when that is full', () => {
  for (const edge of EDGES) {
    for (const shape of Object.keys(SHAPES)) {
      for (const height of LIMITS.heights) {
        const cut = firstFit(newDesign(), shape, height, edge);
        assert.deepEqual([cut.edge, cut.height, tryCut(newDesign(), cut).ok], [edge, height, true]);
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

test('28: when nothing fits there is no place, and a smaller one may still fit', () => {
  const design = fill(24);
  assert.equal(firstFit(design, 'house', 24), null);
  assert.equal(firstFit(design, 'house', 24, 'valley'), null);
  assert.ok(design.cuts.length > 2);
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
    close(resize(house(edge, length - 24), 30).at, length - 30);
  }
  const there = otherCrease(house('point', 76));
  assert.equal(there.edge, 'valley');
  close(there.at, 100 * VALLEY[0] - 24);
  assert.deepEqual(otherCrease(house('valley', 40)), house('point', 40));
});

test('heights go one step at a time and stop at both ends, and resizing keeps the middle in place', () => {
  assert.deepEqual([18, 24, 30].map((h) => [heightFrom(h, -1), heightFrom(h, 1)]), [[undefined, 24], [18, 30], [24, undefined]]);
  assert.deepEqual(resize(house('point', 40), 30), house('point', 37, 30));
  assert.deepEqual(resize(house('valley', 40), 18), house('valley', 43, 18));
});

const scoreOf = (cut, design = newDesign()) => score(tryCut(design, cut).design.outline);

test('a first shape goes where it is sturdy, as far out as that allows, and stays so at every height', () => {
  for (const edge of EDGES) {
    for (const shape of Object.keys(SHAPES)) {
      const cut = firstFit(newDesign(), shape, 24, edge);
      for (const height of LIMITS.heights) {
        const next = resizeToFit(newDesign(), cut, height);
        const { label, points } = scoreOf(next);
        // Half way out there is paper to spare. A small heart has points for its own tight bends, wherever it is.
        const least = scoreOf({ ...next, at: 52 - height / 2 }).points;
        assert.deepEqual([next.edge, label, points], [edge, 'Easy', least], `${shape} ${height} ${edge}`);
      }
      assert.ok(scoreOf(slide(cut, 0.5)).points > scoreOf(cut).points, `${shape} ${edge} could go further out`);
    }
  }
});

test('a shape takes a roomy place on the other crease before a tight one on this, and a tight one if there is no other', () => {
  const seen = new Set();
  for (const edge of EDGES) {
    const folds = [edge, EDGES.find((one) => one !== edge)];
    for (const height of LIMITS.heights) {
      let design = newDesign();
      for (let cut = firstFit(design, 'house', height, edge); cut; cut = firstFit(design, 'house', height, edge)) {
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

test('28: a new height slides a shape only if it has to, to the nearest roomy place, or else the nearest where it fits', () => {
  const open = newDesign();
  const fits = (cut) => tryCut(open, cut).ok;
  const roomy = (cut) => fits(cut) && isRoomy(open.outline, cut);
  for (const edge of EDGES) {
    for (const shape of Object.keys(SHAPES)) {
      for (const [from, to] of [[18, 24], [24, 30], [30, 24], [24, 18]]) {
        for (let at = 10; at < 85; at += 1) {
          const cut = { ...house(edge, at, from), shape };
          if (!fits(cut)) continue;
          const [plain, next] = [resize(cut, to), resizeToFit(open, cut, to)];
          const what = `${shape} ${edge} ${at} ${from} to ${to}`;
          if (fits(plain) && (roomy(plain) || !roomy(cut))) {
            assert.deepEqual(next, plain, `${what} moved`);
            continue;
          }
          assert.ok(roomy(next), what);
          assert.deepEqual([next.edge, next.height], [edge, to]);
          for (let d = 0; d < Math.abs(next.at - plain.at) - 1e-9; d += 0.5) assert.ok(!roomy(slide(plain, d)) && !roomy(slide(plain, -d)), `${what}: nearer`);
        }
      }
    }
  }
  // One that could not be cut stays where it was put, and so does one with nowhere to go.
  assert.deepEqual(resizeToFit(newDesign(), house('point', 5), 30), house('point', 2, 30));
  // This cut leaves room on its crease for a small house only, once the large ones are in.
  const { design } = tryCut(newDesign(), { type: 'free', points: [[60, 0], [66, 8], [72, 0]] });
  const full = fill(30, design);
  const last = firstFit(full, 'house', 18);
  assert.ok(last);
  assert.deepEqual(resizeToFit(full, last, 30), resize(last, 30));
});

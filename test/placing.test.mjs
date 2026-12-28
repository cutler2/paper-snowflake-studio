// The waiting shape as data: where it first goes, and how it is dragged, slid and resized. Sizes are mm.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITS, SHAPES } from '../src/config.js';
import { VALLEY, dist } from '../src/geometry.js';
import { dragTo, grip, heightFrom, otherCrease, resize, slide } from '../src/placing.js';
import { firstFit, newDesign, tryCut } from '../src/rules.js';
import { polar } from './drawing.mjs';

const EDGES = ['point', 'valley'];
const house = (edge, at, height = 24) => ({ type: 'shape', shape: 'house', edge, at, height });
const close = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-9, `${what ?? ''} ${a} and ${b}`);
/** Fill a crease, so that no house fits on it. */
function fill(edge, height, design = newDesign()) {
  for (let cut = firstFit(design, 'house', height, edge); cut?.edge === edge; cut = firstFit(design, 'house', height, edge)) ({ design } = tryCut(design, cut));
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
  let design = fill('point', 24);
  design = fill('valley', 24, design);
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

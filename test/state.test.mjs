// Undo, Redo and difficulty, without a page.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atDifficulty, fromData, toData } from '../src/design.js';
import { newDesign, tryCut } from '../src/rules.js';
import * as history from '../src/state.js';
import { LEVELS, randomDrawing } from './support.mjs';

const notch = (at) => ({ type: 'free', points: [[at, 0], [at + 2, 11], [at + 10, 11], [at + 12, 0]] });
const cut = (state, at) => {
  const result = tryCut(state.design, notch(at), { exact: true });
  assert.ok(result.ok, result.code);
  return history.go(state, result.design);
};

test('17: undo and redo step through cuts, and a new cut clears redo', () => {
  const one = cut(history.start('easy'), 30);
  const two = cut(one, 55);
  const back = history.undo(history.undo(two));
  assert.equal(back.design.cuts.length, 0);
  assert.deepEqual(history.undo(back), back, 'nothing before the start');
  assert.deepEqual(history.redo(history.redo(back)).design, two.design);
  assert.deepEqual(history.redo(two), two);
  assert.equal(cut(history.undo(two), 60).future.length, 0);
});

test('18: a change of difficulty is one step if there are cuts, and none if there are not', () => {
  const start = history.relevel(history.start('easy'), newDesign('hard'));
  assert.deepEqual([start.design.difficulty, start.past.length], ['hard', 0]);
  const one = cut(history.start('easy'), 30);
  const up = history.relevel(one, atDifficulty(one.design, 'medium'));
  assert.deepEqual([up.design.difficulty, up.design.cuts.length], ['medium', 1]);
  assert.deepEqual(history.undo(up).design, one.design);
  const fresh = history.relevel(up, newDesign('easy'));
  assert.deepEqual(history.undo(fresh).design, up.design);
});

test('18: going up keeps every cut and still loads, and going down is only allowed if it loads there', () => {
  let [kept, lost] = [0, 0];
  for (const level of LEVELS) {
    for (let seed = 1; seed <= 12; seed++) {
      const design = randomDrawing(level, seed);
      for (const other of LEVELS) {
        const moved = atDifficulty(design, other);
        if (LEVELS.indexOf(other) >= LEVELS.indexOf(level)) {
          assert.deepEqual(moved, { ...design, difficulty: other });
          assert.ok(fromData(toData(moved)).ok, `${level} ${seed} at ${other}`);
        } else if (moved) {
          kept++;
          assert.deepEqual(moved.cuts, design.cuts);
        } else lost++;
      }
    }
  }
  assert.ok(kept && lost, `${kept} kept, ${lost} did not fit`);
});

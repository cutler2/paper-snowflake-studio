// Undo and Redo, without a page.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tryCut } from '../src/rules.js';
import * as history from '../src/state.js';

const notch = (at) => ({ type: 'free', points: [[at, 0], [at + 2, 11], [at + 10, 11], [at + 12, 0]] });
const cut = (state, at) => {
  const result = tryCut(state.design, notch(at), { exact: true });
  assert.ok(result.ok, result.code);
  return history.go(state, result.design);
};

test('17: undo and redo step through cuts, and a new cut clears redo', () => {
  const one = cut(history.start(), 30);
  const two = cut(one, 55);
  const back = history.undo(history.undo(two));
  assert.equal(back.design.cuts.length, 0);
  assert.deepEqual(history.undo(back), back, 'nothing before the start');
  assert.deepEqual(history.redo(history.redo(back)).design, two.design);
  assert.deepEqual(history.redo(two), two);
  assert.equal(cut(history.undo(two), 60).future.length, 0);
});

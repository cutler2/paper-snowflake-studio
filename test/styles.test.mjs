// The three styles of one selection: whose turn it is, by a clock and a maker made up here. The numbers are the criteria of
// `changes/011-distinct-styles/spec.md`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createStyles, STYLE_NAMES } from '../src/styles.js';

const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });
async function until(isTrue) {
  for (let i = 0; !isTrue(); i++) {
    assert.ok(i < 20_000, 'it never came');
    await new Promise((done) => { setImmediate(done); });
  }
}

/**
 * Styles that are made on a clock that goes on by 100 ms at each rest. `wanted` is how many flakes each has, `rests` how many rests
 * each flake takes, and `most` how many rests a style takes before it has tried everything.
 */
function madeUp({ wanted = {}, rests = 5, most = 30 } = {}) {
  let clock = 0;
  const [made, ended, begun] = [[], [], []];
  const make = async ({ style, rest, isOver, add }) => {
    begun.push(style);
    let count = 0;
    for (let i = 1; i <= most; i++) {
      await rest();
      if (isOver()) return { missing: ['late'], isLate: true };
      if (i % rests || count >= (wanted[style] ?? 6)) continue;
      made.push(style);
      add({ style, count }, count++);
    }
    return { missing: [], isLate: false };
  };
  const styles = createStyles({
    pictures: [], now: () => clock, make,
    breathe: async () => { clock += 100; await new Promise((done) => { setImmediate(done); }); },
    changed: (style, added) => { if (!added) ended.push([style, clock]); },
  });
  const allDone = () => until(() => STYLE_NAMES.every((name) => styles.of(name).isDone));
  return { styles, made, ended, begun, allDone, clock: () => clock };
}
const counts = (styles) => STYLE_NAMES.map((name) => styles.of(name).flakes.length);

test('7: the style in view is made first, and then the others, one at a time', async () => {
  const { styles, made, ended, begun, allDone } = madeUp();
  assert.equal(begun.length, 0);
  styles.view('natural');
  await allDone();
  assert.deepEqual(begun, ['natural', 'geometric', 'crystal']);
  assert.deepEqual(ended.map(([name]) => name), begun);
  assert.deepEqual(made, begun.flatMap((name) => Array(6).fill(name)));
});

test('11: a style that is chosen is made next, and the interrupted one goes on later with its flakes', async () => {
  const { styles, made, begun, allDone } = madeUp();
  styles.view('natural');
  await until(() => styles.of('natural').flakes.length === 2);
  const kept = [...styles.of('natural').flakes];
  styles.view('crystal');
  await allDone();
  assert.deepEqual(styles.of('natural').flakes.slice(0, 2), kept);
  assert.deepEqual(begun, ['natural', 'crystal', 'geometric']);
  assert.deepEqual(made.slice(0, 8), ['natural', 'natural', ...Array(6).fill('crystal')]);
  assert.deepEqual(counts(styles), [6, 6, 6]);
});

test('10: going through styles that are done makes nothing again', async () => {
  const { styles, made, begun, allDone, clock } = madeUp();
  styles.view('natural');
  await allDone();
  const before = [clock(), made.length, STYLE_NAMES.map((name) => [...styles.of(name).flakes])];
  for (const name of [...STYLE_NAMES, 'natural']) styles.view(name);
  await pause(20);
  assert.deepEqual([clock(), made.length, STYLE_NAMES.map((name) => styles.of(name).flakes)], before);
  assert.equal(begun.length, 3);
});

test('13: when stopped no work goes on and no time passes, and later all go on from there', async () => {
  const { styles, begun, allDone, clock } = madeUp();
  styles.view('natural');
  await until(() => styles.of('natural').flakes.length === 1);
  styles.stop();
  await pause(20);
  const [stopped, kept] = [clock(), [...styles.of('natural').flakes]];
  await pause(20);
  assert.equal(clock(), stopped);
  styles.view('natural');
  await allDone();
  assert.deepEqual([styles.of('natural').flakes[0], begun.length, counts(styles)], [kept[0], 3, [6, 6, 6]]);
});

test('12: after the end nothing more is made or told, whether a style was working or waiting', async () => {
  const { styles, made, ended, clock } = madeUp();
  styles.view('natural');
  await until(() => made.length === 1);
  styles.view('crystal');
  await until(() => made.length === 2);
  styles.end();
  await pause(20);
  const before = [made.length, clock()];
  await pause(20);
  assert.deepEqual([made.length, clock(), ended], [...before, []]);
});

test('7: each style has its own 5 s, and what is left of 19 s goes to those with fewer than three flakes', async () => {
  const slow = madeUp({ wanted: { geometric: 4, natural: 1, crystal: 0 }, most: 1000 });
  slow.styles.view('natural');
  await slow.allDone();
  assert.ok(slow.clock() >= 18_900 && slow.clock() <= 19_300, `${slow.clock()} ms`);
  assert.deepEqual(counts(slow.styles), [4, 1, 0]);
  const at = Object.fromEntries(slow.ended);
  assert.ok(at.geometric >= 9_900 && at.geometric <= 10_200, `Geometric ended after ${at.geometric} ms`); // after Natural's turn and its own
  // The third flake of a style that had too few ends it, if its turn is over.
  const late = madeUp({ wanted: { geometric: 6, natural: 6, crystal: 3 }, rests: 18, most: 1000 });
  late.styles.view('crystal');
  await late.allDone();
  assert.deepEqual(counts(late.styles), [3, 3, 3]);
  assert.ok(late.clock() < 17_000, `${late.clock()} ms`);
});

test('a style that ran out of time with no flakes is made again when it is chosen, and one that tried everything is not', async () => {
  const wanted = { crystal: 0 };
  const late = madeUp({ wanted, most: 1000 });
  late.styles.view('natural');
  await late.allDone();
  wanted.crystal = 6;
  late.styles.view('crystal');
  assert.equal(late.styles.of('crystal').isDone, false);
  await late.allDone();
  assert.deepEqual([late.begun.length, late.styles.of('crystal').flakes.length], [4, 6]);
  const done = madeUp({ wanted: { crystal: 0 } });
  done.styles.view('natural');
  await done.allDone();
  done.styles.view('crystal');
  assert.deepEqual([done.styles.of('crystal').isDone, done.begun.length], [true, 3]);
});

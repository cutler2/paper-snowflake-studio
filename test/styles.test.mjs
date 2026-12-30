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
 * each flake takes, and `most` how many rests a style takes before it has tried everything. `told` is called with each new flake.
 */
function madeUp({ wanted = {}, rests = 5, most = 30, told = () => {} } = {}) {
  let clock = 0;
  const [made, ended, begun, turns] = [[], [], [], []]; // `turns` has a style once for each time that it goes on
  const make = async ({ style, rest, isOver, add }) => {
    begun.push(style);
    let count = 0;
    for (let i = 1; i <= most; i++) {
      await rest();
      if (turns.at(-1) !== style) turns.push(style);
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
    changed: (style, added) => {
      if (added) told(style, added);
      else ended.push([style, clock]);
    },
  });
  const allDone = () => until(() => STYLE_NAMES.every((name) => styles.of(name).isDone));
  return { styles, made, ended, begun, turns, allDone, clock: () => clock };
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
  // After its own turn, and Natural's with the 4 s that the turns leave, as Natural is in view and has too few.
  assert.ok(at.geometric >= 13_900 && at.geometric <= 14_300, `Geometric ended after ${at.geometric} ms`);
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

test('11: a chosen style that used up its turn goes next while there is spare time, and then the others have their whole turns', async () => {
  const { styles, turns, allDone, clock } = madeUp({ wanted: { geometric: 0, natural: 1, crystal: 0 }, most: 1000 });
  const spent = (name) => styles.of(name).spent;
  styles.view('natural');
  await until(() => clock() >= 6000);
  assert.ok(spent('natural') >= 5800, `Natural had ${spent('natural')} ms`);
  styles.view('crystal');
  await until(() => spent('crystal') >= 1000);
  const before = [spent('geometric'), spent('crystal')];
  styles.view('natural');
  await until(() => spent('natural') >= 8000);
  assert.ok(spent('geometric') === before[0] && spent('crystal') <= before[1] + 100, 'the others wait');
  await allDone();
  for (const name of STYLE_NAMES) assert.ok(spent(name) >= 5000, `${name} had ${spent(name)} ms`);
  assert.ok(clock() >= 18_900 && clock() <= 19_500, `${clock()} ms`);
  assert.ok(turns.length <= 7, `it went ${turns.join(', ')}`); // not to and fro at every rest. The last two only end
});

test('11: once the turns are over, the spare time goes to the chosen style first', async () => {
  const { styles, allDone, clock } = madeUp({ wanted: { geometric: 1, natural: 6, crystal: 1 }, most: 1000 });
  styles.view('natural');
  await until(() => clock() >= 15_500);
  const before = styles.of('geometric').spent;
  styles.view('crystal');
  await allDone();
  assert.ok(styles.of('geometric').spent <= before + 200, `Geometric had ${before} ms, and then ${styles.of('geometric').spent}`);
  assert.ok(styles.of('crystal').spent >= 8000 && clock() <= 19_300, `Crystal had ${styles.of('crystal').spent} ms of ${clock()}`);
});

test('a style whose making or showing fails ends with what it has, and the others go on', async () => {
  const { styles, ended, allDone } = madeUp({ told: (style, { index }) => { if (style === 'natural' && index === 1) throw new Error('no'); } });
  styles.view('natural');
  await allDone();
  assert.deepEqual([counts(styles), styles.of('natural').missing], [[6, 2, 6], []]);
  assert.deepEqual(ended.map(([name]) => name), ['natural', 'geometric', 'crystal']);
});

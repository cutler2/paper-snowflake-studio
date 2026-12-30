// The mix of flakes: when it ends, by a clock made up here, and what stops it. `composed-1` to `-3` look at the flakes themselves.
// The numbers are the criteria of `changes/010-bring-your-ai/spec.md`.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { readPasted } from '../src/answer.js';
import { makeMix } from '../src/mix.js';
import { seeded } from './support.mjs';

const saved = JSON.parse(await readFile(new URL('answers.json', import.meta.url), 'utf8'));
const { pictures } = readPasted(JSON.stringify(saved[0].answer));
const PLANK = { name: 'planks', idea: 'planks', half: [[0, 0], [0, 3], [1, 3], [1, 0]] }; // far too wide for the paper

/** Make a mix on a clock that goes on by `step` ms at each rest: the flakes, when each came, and when it ended. */
async function timed(step, options) {
  let clock = 5_000_000;
  const [began, flakes, came] = [clock, [], []];
  const { missing } = await makeMix({
    pictures, style: 'natural', random: seeded(1), now: () => clock, rest: () => { clock += step; },
    add: (flake, index) => { flakes.splice(index, 0, flake); came.push(clock - began); }, ...options,
  });
  return { flakes, came, missing, ended: clock - began };
}

test('14: making ends 10 s after it began with three flakes, and otherwise with the third or after 20 s', async () => {
  const seen = new Set();
  for (const step of [5, 100, 200, 400, 800, 1600, 3200, 30_000]) {
    const { flakes, came, ended } = await timed(step);
    const what = `${step} ms a rest: ${flakes.length} flakes at ${came}, ended at ${ended}`;
    assert.ok(ended < 20_000 + step, what);
    if (flakes.length >= 3) assert.ok(ended < 10_000 + step || (flakes.length === 3 && ended === came[2]), what);
    if (flakes.length < 3) assert.ok(ended >= 20_000, what);
    seen.add(flakes.length < 3 ? 'too few' : ended >= 10_000 ? 'cut off' : 'whole');
  }
  assert.ok(seen.size >= 2 && seen.has('too few'), `${[...seen]}`);
});

test('16: it stops as soon as resting throws, and passes that on', async () => {
  const flakes = [];
  let rests = 0;
  const stop = new Error('stopped');
  await assert.rejects(makeMix({
    pictures, style: 'natural', random: seeded(1), add: (flake) => flakes.push(flake), rest: () => { rests++; if (flakes.length) throw stop; },
  }), stop);
  const after = rests;
  await new Promise((done) => { setTimeout(done, 50); });
  assert.deepEqual([flakes.length, rests], [1, after]);
});

test('15: what is in no flake is named once, and pictures that fit nowhere give no flake', async () => {
  const some = await timed(0, { pictures: [...pictures, PLANK, PLANK] });
  assert.ok(some.flakes.length >= 3 && some.missing.includes('planks'));
  assert.equal(new Set(some.missing).size, some.missing.length);
  assert.ok(some.flakes.every(({ names }) => !names.some((name) => some.missing.includes(name))));
  const none = await timed(0, { pictures: [PLANK] });
  assert.deepEqual([none.flakes, none.missing], [[], ['planks']]);
});

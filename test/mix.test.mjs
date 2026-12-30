// The mix of flakes: what ends it. `composed-1` to `-3` look at the flakes themselves, and `styles` at the time they take.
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

/** Make a mix. */
async function mixOf(options) {
  const flakes = [];
  const ended = await makeMix({ pictures, style: 'natural', random: seeded(1), add: (flake, index) => flakes.splice(index, 0, flake), ...options });
  return { flakes, ...ended };
}

test('14: it stops at its next rest once time is up, and keeps the flakes it has', async () => {
  let [rests, after] = [0, 0];
  const flakes = [];
  const { isLate, missing } = await mixOf({
    add: (flake) => flakes.push(flake), rest: () => { rests++; if (flakes.length) after++; }, isOver: () => flakes.length > 0,
  });
  assert.deepEqual([flakes.length, isLate, missing.length < pictures.length], [1, true, true]);
  assert.ok(after <= 1 && rests > 0, `${after} rests after the first flake`);
  assert.equal((await mixOf({ pictures: [PLANK] })).isLate, false);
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
  const some = await mixOf({ pictures: [...pictures, PLANK, PLANK] });
  assert.ok(some.flakes.length >= 3 && some.missing.includes('planks'));
  assert.equal(new Set(some.missing).size, some.missing.length);
  assert.ok(some.flakes.every(({ names }) => !names.some((name) => some.missing.includes(name))));
  const none = await mixOf({ pictures: [PLANK] });
  assert.deepEqual([none.flakes, none.missing], [[], ['planks']]);
});

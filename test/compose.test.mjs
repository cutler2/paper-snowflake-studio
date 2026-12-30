// The composer itself: what stands, and how it is started, paused and stopped.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { readAnswer } from '../src/answer.js';
import { compose, onStem, standing } from '../src/compose.js';
import { toData } from '../src/design.js';
import { seeded } from './support.mjs';

const saved = JSON.parse(await readFile(new URL('answers.json', import.meta.url), 'utf8'));
const { pictures } = readAnswer(saved[0].answer);
const at24 = (half) => half.map((p) => p.map((v) => v / 24));

test('a picture stands on one foot or on two that close above the gap, and on nothing else', () => {
  const [trunk, door] = [[[0, 0], [0, 2], [10, 2], [12, 9], [24, 0]], [[9, 0], [9, 3.5], [0, 3.5], [0, 9.5], [12, 9.5], [24, 0]]].map((half) => standing(at24(half)));
  assert.equal(trunk.door, null);
  assert.deepEqual(trunk.outer[0], [0, 2 / 24]);
  assert.deepEqual(door.outer[0], [0, 9.5 / 24]);
  assert.deepEqual(door.door, at24([[9, 0], [9, 3.5], [0, 3.5]]));
  // Four legs, feet that are points, and nothing that reaches down beside the gap.
  assert.equal(standing(at24([[12, 0], [12, 3], [0, 5], [0, 8], [6, 9], [6, 14], [0, 14], [0, 18], [24, 0]])), null);
  assert.equal(standing(at24([[5, 0], [0, 7.5], [9.3, 5.3], [15.5, 12.5], [16, 3.5], [24, 0]])), null);
});

test('a picture wide at its top stands as paper inside the sheet, and one that can\'t stand gets a stem', async () => {
  const all = saved.flatMap(({ answer }) => readAnswer(answer).pictures);
  const named = (...names) => names.map((name) => all.find((picture) => picture.name === name));
  const wide = named('pianos', 'soccer jerseys', 'medals', 'ballet dresses');
  const falling = named('stars', 'dog bones');
  assert.ok(falling.every(({ half }) => !standing(half) && standing(onStem(half))));
  for (const [set, style] of [[wide, 'geometric'], [wide, 'natural'], [falling, 'natural']]) {
    for (const level of ['Hard', 'Expert']) {
      const flake = await compose({ pictures: set, style, level, random: seeded(1) });
      const name = `${set[0].name}, ${style}, ${level}`;
      assert.ok(flake, name);
      assert.ok(flake.parts.some(({ picture, paper }) => picture && paper) && flake.parts.some(({ paper }) => !paper), name);
    }
  }
});

test('a picture with nowhere to put a stem does not empty the levels, and the others still give flakes', async () => {
  const [thin] = readAnswer({ declined: false, left_out: [], pictures: [{ name: 'needle', idea: 'needle', detail: 'simple', half: [[3, 0], [3, 0.5], [0, 0.5], [0, 1.5], [24, 1.5], [24, 0]] }] }).pictures;
  assert.equal(onStem([[0, 0], [0.5, 0.05], [1, 0]]), null);
  const falling = saved.flatMap(({ answer }) => readAnswer(answer).pictures).filter(({ name }) => ['stars', 'dog bones'].includes(name));
  for (const style of ['geometric', 'natural', 'crystal']) {
    // Stars and bones have too many lines for an Easy Crystal.
    for (const level of ['Easy', 'Medium', 'Hard', 'Expert'].slice(style === 'crystal' ? 1 : 0)) {
      const flake = await compose({ pictures: [thin, ...falling], style, level, random: seeded(1) });
      assert.ok(flake, `${style}, ${level}`);
    }
  }
});

test('the same chances give the same flake, and no pictures give none', async () => {
  const make = (seed) => compose({ pictures, style: 'geometric', level: 'Easy', random: seeded(seed) });
  assert.deepEqual(toData((await make(3)).design), toData((await make(3)).design));
  assert.equal(await compose({ pictures: [], style: 'natural', level: 'Easy' }), null);
});

test('it rests often, and stops at once if resting throws', async () => {
  let [last, longest, rests] = [performance.now(), 0, 0];
  const rest = () => {
    longest = Math.max(longest, performance.now() - last);
    rests++;
    last = performance.now();
  };
  await compose({ pictures, style: 'natural', level: 'Hard', random: seeded(1), rest });
  assert.ok(rests > 5, `${rests} rests`);
  assert.ok(longest < 200, `${Math.round(longest)} ms without a rest`); // about 30 on a quiet machine. `speed` has the real limit
  await assert.rejects(compose({ pictures, style: 'natural', level: 'Hard', random: seeded(1), rest: () => { throw new Error('stopped'); } }), /stopped/);
});

test('a flake near its limit of points soon stops looking for ornaments', async () => {
  // It counts the numbers drawn, which are the same on any machine. Without a limit, this takes 1762.
  const jerseys = readAnswer(saved[3].answer).pictures.filter(({ name }) => name === 'hockey jerseys');
  const random = seeded(3);
  let drawn = 0;
  assert.ok(await compose({ pictures: jerseys, style: 'geometric', level: 'Medium', random: () => { drawn++; return random(); } }));
  assert.ok(drawn < 900, `${drawn}`);
});

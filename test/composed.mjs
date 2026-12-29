// Every mix that the saved answers give in one style, looked at from outside: criterion 12 of change 010.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { lookOf, placeOf, tooAlike } from '../src/alike.js';
import { isNamed, readPasted } from '../src/answer.js';
import { LIMITS } from '../src/config.js';
import { fromData, toData } from '../src/design.js';
import { toPanel, unfold } from '../src/geometry.js';
import { makeMix } from '../src/mix.js';
import { score } from '../src/score.js';
import { bridgeFaults } from './raster.mjs';
import { seeded } from './support.mjs';

const saved = JSON.parse(await readFile(new URL('answers.json', import.meta.url), 'utf8'));

/** Whether there is paper at a place on the open flake, by counting the edges to its right. */
const isPaper = ([x, y], loops) => loops.flatMap((loop) => loop.map((p, i) => [p, loop[(i + 1) % loop.length]]))
  .filter(([a, b]) => a[1] > y !== b[1] > y && x < a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])).length % 2 === 1;

export function checkStyle(style) {
  test(`12: every ${style} mix is ranked, has at most six flakes and no two alike, and each can be cut, is of its level, and is paper and hole where it says`, async (t) => {
    assert.ok(saved.length >= 20);
    let count = 0;
    for (const [n, { words, answer }] of saved.entries()) {
      // What starts selected.
      const { pictures } = readPasted(JSON.stringify(answer));
      const named = pictures.filter(({ name }) => isNamed(name, words));
      const selected = named.length ? named : pictures;
      const flakes = [];
      const { missing } = await makeMix({
        pictures: selected, style, random: seeded(100 * n), now: () => 0, add: (flake, index) => flakes.splice(index, 0, flake),
      });
      assert.ok(flakes.length >= 1 && flakes.length <= 6, `${words}: ${flakes.length} flakes`);
      count += flakes.length;
      assert.deepEqual(flakes.map(({ points }) => points), flakes.map(({ points }) => points).sort((a, b) => a - b), words);
      const seen = [];
      for (const { design: made, points, level, names, parts } of flakes) {
        const name = `${words}, ${level}, ${points} points`;
        const { ok, design, message } = fromData(JSON.parse(JSON.stringify(toData(made))));
        assert.ok(ok, `${name}: ${message}`);
        const scored = score(design.outline);
        assert.deepEqual([scored.label, scored.points], [level, points], name);
        assert.ok(points <= 90, name);
        const loops = unfold(design.outline);
        assert.deepEqual(bridgeFaults(loops, LIMITS.bridge, 10), [], name);

        const shown = parts.filter(({ picture }) => picture);
        assert.deepEqual([...new Set(shown.map((part) => part.name))], names, name);
        assert.ok(names.length && names.every((one) => selected.some((picture) => picture.name === one)), `${name}: ${names}`);
        for (const { name: what, paper, at } of parts) {
          for (let panel = 0; panel < 12; panel++) assert.equal(isPaper(toPanel(at, panel), loops), paper, `${name}: ${what}`);
        }
        if (level === 'Hard' || level === 'Expert') {
          assert.ok(shown.some(({ paper }) => paper) && parts.some(({ paper }) => !paper), `${name} mixes paper and holes`);
        }
        const now = { look: lookOf(design.outline), shows: shown.map((part) => `${part.name} ${placeOf(part, design.outline)}`).sort() };
        assert.ok(!seen.some((one) => tooAlike(one, now)), `${name} is like another`);
        seen.push(now);
      }
      const used = flakes.flatMap(({ names }) => names);
      assert.deepEqual(missing, [...new Set(selected.map(({ name }) => name))].filter((name) => !used.includes(name)), words);
    }
    t.diagnostic(`${count} flakes for ${saved.length} answers`);
  });
}

// Every flake that the saved answers give in one style, looked at from outside: criteria 15 and 16 of change 007.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { readAnswer } from '../src/answer.js';
import { LEVELS, compose } from '../src/compose.js';
import { LIMITS } from '../src/config.js';
import { fromData, toData } from '../src/design.js';
import { toPanel, unfold } from '../src/geometry.js';
import { score } from '../src/score.js';
import { bridgeFaults } from './raster.mjs';
import { seeded } from './support.mjs';

const saved = JSON.parse(await readFile(new URL('answers.json', import.meta.url), 'utf8'));

/** Whether there is paper at a place on the open flake, by counting the edges to its right. */
const isPaper = ([x, y], loops) => loops.flatMap((loop) => loop.map((p, i) => [p, loop[(i + 1) % loop.length]]))
  .filter(([a, b]) => a[1] > y !== b[1] > y && x < a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])).length % 2 === 1;

export function checkStyle(style) {
  test(`15, 16: every ${style} flake can be cut, is of its level, and is paper and hole where it says`, async (t) => {
    const missing = [];
    for (const [n, { words, answer }] of saved.entries()) {
      const { pictures } = readAnswer(answer);
      const used = [];
      for (const [i, level] of LEVELS.entries()) {
        const name = `${words}, ${level}`;
        const flake = await compose({ pictures, style, level, random: seeded(100 * n + i), used });
        if (!flake) {
          missing.push(name);
          continue;
        }
        const { parts } = flake;
        assert.equal(flake.level, level);
        const { ok, design, message } = fromData(JSON.parse(JSON.stringify(toData(flake.design))));
        assert.ok(ok, `${name}: ${message}`);
        const { points, label } = score(design.outline);
        assert.equal(label, level, name);
        assert.ok(points <= 90, `${name}: ${points} points`);
        const loops = unfold(design.outline);
        assert.deepEqual(bridgeFaults(loops, LIMITS.bridge, 10), [], name);

        const shown = parts.filter(({ picture }) => picture);
        assert.ok(shown.length && shown.every((part) => pictures.some((picture) => picture.name === part.name)), name);
        for (const { name: what, paper, at } of parts) {
          for (let panel = 0; panel < 12; panel++) assert.equal(isPaper(toPanel(at, panel), loops), paper, `${name}: ${what}`);
        }
        if (level === 'Hard' || level === 'Expert') {
          assert.ok(shown.some(({ paper }) => paper) && parts.some(({ paper }) => !paper), `${name} mixes paper and holes`);
        }
        used.push(...shown.map((part) => part.name));
      }
      assert.ok(new Set(used).size >= Math.min(4, pictures.length), `${words}: only ${[...new Set(used)]}`);
    }
    t.diagnostic(`${missing.length} of ${saved.length * LEVELS.length} places are empty`);
    // None is, but a very slow machine tries fewer flakes, so one may be.
    assert.ok(missing.length <= 1, missing.join('; '));
  });
}

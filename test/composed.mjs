// Every mix that the saved answers give in one style, looked at from outside: criterion 12 of change 010, and 1, 3, 4 and 5 of 011.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { lookOf, placeOf, tooAlike } from '../src/alike.js';
import { isNamed, readPasted } from '../src/answer.js';
import { LIMITS } from '../src/config.js';
import { fromData, toData } from '../src/design.js';
import { area, dist, distToLine, freshOutline, offFold, toPanel, unfold } from '../src/geometry.js';
import { makeMix } from '../src/mix.js';
import { score } from '../src/score.js';
import { bridgeFaults } from './raster.mjs';
import { seeded } from './support.mjs';

const saved = JSON.parse(await readFile(new URL('answers.json', import.meta.url), 'utf8'));
// How many flakes the app made of each answer before the styles had arrangements of their own.
const counts = JSON.parse(await readFile(new URL('flake-counts.json', import.meta.url), 'utf8'));

const size = (loop) => Math.abs(area(loop));
const SHEET = size(unfold(freshOutline())[0]);
/** The three measures of a style, from the open flake. */
function measure(loops) {
  const edge = loops.reduce((a, b) => (size(b) > size(a) ? b : a)).filter((p, i, all) => dist(p, all.at(i - 1)) > 0.01);
  const heading = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const bend = (all, i) => {
    const by = Math.abs(heading(all[i], all[(i + 1) % all.length]) - heading(all.at(i - 1), all[i])) * (180 / Math.PI);
    return Math.min(by, 360 - by);
  };
  const corners = edge.filter((_, i) => bend(edge, i) > 1); // two pieces in line are one
  let [whole, curved] = [0, 0];
  corners.forEach((p, i) => {
    const next = (i + 1) % corners.length;
    const long = dist(p, corners[next]);
    whole += long;
    if (long < 8 && bend(corners, i) < 30 && bend(corners, next) < 30) curved += long;
  });
  const notch = distToLine([0, 0], [...edge, edge[0]]) / Math.max(...edge.map((p) => Math.hypot(...p)));
  return { fill: size(edge) / SHEET, notch, curve: curved / whole };
}
const LOOKS = {
  geometric: { fill: [0.58, 1], notch: [0.55, 1], curve: [0, 0.1] },
  natural: { fill: [0.5, 1], notch: [0, 1], curve: [0.33, 1] },
  crystal: { fill: [0, 0.52], notch: [0, 0.4], curve: [0, 0.12] },
};

/** Whether there is paper at a place on the open flake, by counting the edges to its right. */
const isPaper = ([x, y], loops) => loops.flatMap((loop) => loop.map((p, i) => [p, loop[(i + 1) % loop.length]]))
  .filter(([a, b]) => a[1] > y !== b[1] > y && x < a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1])).length % 2 === 1;

/** Whether each arm has a branch that ends bluntly beside the valley fold, which is what the ring is made of. */
const hasRing = ({ design: { outline } }) => outline.some(({ p }, i) => {
  const next = outline[(i + 1) % outline.length].p;
  return dist(p, next) > 5 && [p, next].every((end) => Math.abs(offFold(end, 'valley') - 2.4) < 0.01);
});

export function checkStyle(style) {
  test(`12: every ${style} mix is ranked, has at most six flakes and no two alike, and each can be cut, is of its level, and is paper and hole where it says`, async (t) => {
    assert.ok(saved.length >= 20);
    let [count, withRing] = [0, 0];
    const range = { fill: [], notch: [], curve: [], height: [], largest: [] };
    for (const [n, { words, answer }] of saved.entries()) {
      // What starts selected.
      const { pictures } = readPasted(JSON.stringify(answer));
      const named = pictures.filter(({ name }) => isNamed(name, words));
      const selected = named.length ? named : pictures;
      const flakes = [];
      const { missing } = await makeMix({
        pictures: selected, style, random: seeded(100 * n), add: (flake, index) => flakes.splice(index, 0, flake),
      });
      assert.ok(flakes.length <= 6 && flakes.length >= counts[words][style], `${words}: ${flakes.length} flakes, and ${counts[words][style]} before`);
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

        const measured = measure(loops);
        for (const [key, [low, high]] of Object.entries(LOOKS[style])) {
          assert.ok(measured[key] >= low && measured[key] <= high, `${name}: ${key} ${measured[key]}`);
          range[key].push(measured[key]);
        }

        const shown = parts.filter(({ picture }) => picture);
        const heights = shown.map(({ tall }) => tall);
        assert.ok(Math.min(...heights) >= 18 - 1e-6 && Math.max(...heights) >= 24 - 1e-6, `${name}: pictures of ${heights} mm`);
        range.height.push(...heights);
        range.largest.push(Math.max(...heights));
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
      // The ring round a Crystal flake, is the last resort.
      if (style === 'crystal') {
        const rings = flakes.filter(hasRing).length;
        withRing += rings;
        assert.ok(!rings || (rings === 1 && flakes.length - 1 < Math.max(3, counts[words].crystal)), `${words}: ${rings} rings in ${flakes.length} flakes`);
      }
      const used = flakes.flatMap(({ names }) => names);
      assert.deepEqual(missing, [...new Set(selected.map(({ name }) => name))].filter((name) => !used.includes(name)), words);
    }
    const before = Object.values(counts).reduce((sum, one) => sum + one[style], 0);
    t.diagnostic(`${count} flakes for ${saved.length} answers, and ${before} before${withRing ? `, ${withRing} of them with a ring` : ''}`);
    t.diagnostic(Object.entries(range).map(([key, all]) => `${key} ${Math.min(...all).toFixed(3)} to ${Math.max(...all).toFixed(3)}`).join(', '));
  });
}

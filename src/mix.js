// A mix of flakes out of the pictures that were selected, ranked from the easiest to the hardest, no two alike. It knows
// nothing of the page.
import { lookOf, placeOf, tooAlike } from './alike.js';
import { LEVELS, compose } from './compose.js';
import { score } from './score.js';

const AIMS = [...LEVELS, ...LEVELS, 'Medium', 'Hard', 'Easy', 'Expert']; // the level of each try
const MOST = 6; // flakes
export const ENOUGH = 3; // flakes, after which those pictures go first that are in none yet, and there is less time for more
const STALE = 6; // tries in a row that give nothing new, after which there is no more to find
const LONG = 10_000; // ms with enough flakes. Without, it goes on for twice as long, or until there are enough

/**
 * Make the mix. `pictures` are as `readPasted` gives them. `add` gets each flake as it is made, { design, points, level, names, parts },
 * and its place among those made so far. `parts` is as in `compose`. `random` gives numbers from 0 to 1, `now` is a clock in ms, and `rest` is waited for now
 * and then, so that a page stays quick. If `rest` throws, so does this. Returns { missing, isLate }: the names that are
 * in no flake, and whether time was up before it had tried everything.
 */
export async function makeMix({ pictures, style, random = Math.random, now = () => performance.now(), rest = () => {}, add }) {
  const began = now();
  const flakes = []; // the easiest first
  const used = [];
  const barren = new Set(); // the tries that gave nothing, by their level and pictures
  let stale = 0;
  let ended = null; // why the try under way was given up: { error } if `rest` threw, or {} if time was up
  const isShown = ({ name }) => flakes.some(({ names }) => names.includes(name));
  const isLate = () => now() - began >= (flakes.length < ENOUGH ? 2 : 1) * LONG;
  const pause = async () => {
    try {
      await rest();
    } catch (error) {
      ended = { error };
      throw error;
    }
    if (!isLate()) return;
    ended = {};
    throw new Error('late');
  };

  for (const aim of AIMS) {
    if (flakes.length >= MOST || (flakes.length && stale >= STALE)) break;
    if (isLate()) {
      ended = {};
      break;
    }
    const unseen = pictures.filter((one) => !isShown(one));
    const from = flakes.length >= ENOUGH && unseen.length ? unseen : pictures;
    const key = [aim, ...from.map((one) => pictures.indexOf(one))].join();
    if (barren.has(key)) continue;
    const made = await compose({ pictures: from, style, level: aim, random, used, rest: pause }).catch(() => null);
    if (ended?.error) throw ended.error;
    if (ended) break;
    stale++;
    if (!made) {
      barren.add(key);
      continue;
    }
    const { design, parts } = made;
    const { points, label } = score(design.outline);
    const shown = parts.filter(({ picture }) => picture);
    const names = [...new Set(shown.map(({ name }) => name))];
    used.push(...names);
    const flake = {
      design, points, level: label, names,
      look: lookOf(design.outline), shows: shown.map((part) => `${part.name} ${placeOf(part, design.outline)}`).sort(),
    };
    if (flakes.some((one) => tooAlike(one, flake))) continue;
    stale = 0;
    const after = flakes.findIndex((one) => one.points > points);
    const index = after < 0 ? flakes.length : after;
    flakes.splice(index, 0, flake);
    add({ design, points, level: label, names, parts }, index);
  }
  return { missing: [...new Set(pictures.filter((one) => !isShown(one)).map(({ name }) => name))], isLate: Boolean(ended) };
}

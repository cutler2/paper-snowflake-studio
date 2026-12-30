// A mix of flakes out of the pictures that were selected, ranked from the easiest to the hardest, no two alike. It knows
// nothing of the page.
import { lookOf, placeOf, tooAlike } from './alike.js';
import { LAST } from './arrange.js';
import { LEVELS, compose } from './compose.js';
import { score } from './score.js';

// The level of each try, and how much work it may be, as in `compose`. The first are quick, so that a level that these pictures
// can't have holds up no others. The last resort comes when each level was tried three times, while there is time for it.
const triesAt = (effort, levels = LEVELS) => levels.map((level) => ({ level, effort }));
const AIMS = [
  ...triesAt(0), ...triesAt(1), ...triesAt(2, ['Medium', 'Hard', 'Easy', 'Expert']),
  ...['Expert', 'Hard', 'Medium'].map((level) => ({ level, isLast: true })),
  ...triesAt(2), ...triesAt(2),
];
const MOST = 6; // flakes
export const ENOUGH = 3; // flakes, after which those pictures go first that are in none yet, and no last resort is needed
const AGAIN = 2; // how often a level is tried with the same pictures if it gives nothing
const STALE = 12; // tries in a row that give nothing new, after which there is no more to find

/**
 * Make the mix. `pictures` are as `readPasted` gives them. `add` gets each flake as it is made, { design, points, level, names, parts },
 * and its place among those made so far. `parts` is as in `compose`. `random` gives numbers from 0 to 1, `isOver` tells whether
 * time is up, and `rest` is waited for now and then, so that a page stays quick. If `rest` throws, so does this. `make` is
 * `compose`, but for tests. Returns { missing, isLate }: the names that are in no flake, and whether time was up before it had
 * tried everything.
 */
export async function makeMix({ pictures, style, random = Math.random, isOver = () => false, rest = () => {}, add, make = compose }) {
  const flakes = []; // the easiest first
  const used = [];
  const barren = new Map(); // how often a try gave nothing, by its level and pictures
  let stale = 0;
  let ended = null; // why the try under way was given up: { error } if `rest` threw, or {} if time was up
  const isShown = ({ name }) => flakes.some(({ names }) => names.includes(name));
  const pause = async () => {
    try {
      await rest();
    } catch (error) {
      ended = { error };
      throw error;
    }
    if (!isOver()) return;
    ended = {};
    throw new Error('late');
  };

  /** The best flake of these pictures, or null if there is none or it gave none too often before. */
  async function tryOne(from, aim) {
    const key = JSON.stringify([aim, from.map((one) => pictures.indexOf(one))]);
    if (ended || barren.get(key) >= AGAIN) return null;
    const made = await make({ pictures: from, style, ...aim, random, used, shown: flakes, rest: pause }).catch(() => null);
    if (!made) barren.set(key, (barren.get(key) ?? 0) + 1);
    return made;
  }
  /** Add a flake to the mix, unless it is like another. Returns whether it did. */
  function take({ design, parts }) {
    const { points, label: level } = score(design.outline);
    const shown = parts.filter(({ picture }) => picture);
    const names = [...new Set(shown.map(({ name }) => name))];
    used.push(...names);
    const flake = {
      design, points, level, names,
      look: lookOf(design.outline), shows: shown.map((part) => `${part.name} ${placeOf(part, design.outline)}`).sort(),
    };
    if (flakes.some((one) => tooAlike(one, flake))) return false;
    const after = flakes.findIndex((one) => one.points > points);
    const index = after < 0 ? flakes.length : after;
    flakes.splice(index, 0, flake);
    add({ design, points, level, names, parts }, index);
    return true;
  }

  /** Whether it needs the last resort: it has too few flakes, or none that is Easy or Expert though every picture is used both ways. */
  const isPoor = () => flakes.length < ENOUGH || (flakes.every(({ level }) => level === 'Medium' || level === 'Hard')
    && pictures.every(({ name }) => ['hole', 'edge'].every((place) => flakes.some(({ shows }) => shows.includes(`${name} ${place}`)))));

  let hasLast = false; // whether the last resort gave a flake. One is enough
  for (const aim of AIMS) {
    if (aim.isLast && !LAST[style].length) continue; // this style has none, which is not a try that gave nothing
    if (flakes.length >= MOST || (aim.isLast ? hasLast || !isPoor() : stale >= STALE && flakes.length)) continue;
    if (isOver()) ended = {};
    if (ended) break;
    // Those that are in none yet go first, and if they fit nowhere, all.
    const unseen = pictures.filter((one) => !isShown(one));
    let made = flakes.length >= ENOUGH && unseen.length ? await tryOne(unseen, aim) : null;
    made ??= await tryOne(pictures, aim);
    if (ended?.error) throw ended.error;
    if (ended) break;
    if (made && take(made)) {
      stale = 0;
      hasLast ||= Boolean(aim.isLast);
    } else stale++;
  }
  return { missing: [...new Set(pictures.filter((one) => !isShown(one)).map(({ name }) => name))], isLate: Boolean(ended) };
}

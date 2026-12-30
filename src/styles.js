// The flakes of all three styles for one selection, made one style at a time: the one in view first. It knows nothing of the page.
import { ENOUGH, makeMix } from './mix.js';

export const STYLE_NAMES = ['geometric', 'natural', 'crystal']; // in the order of the buttons
const TURN = 5000; // ms of work that each style may have
const ALL = 19_000; // ms for all. What the turns leave is spare, for the styles with too few flakes

/**
 * `pictures` are as for `makeMix`. `now` is a clock in ms that stands still while the page is hidden, and `breathe` lets the page do
 * other work. `changed` gets the name of a style when it has a new flake, with { flake, index }, and with nothing when it is done.
 * Nothing is made until `view`. The functions it returns are described where they are.
 */
export function createStyles({ pictures, now, breathe, changed, make = makeMix }) {
  // Each is { flakes, missing, isDone, isLate, spent, isBegun, wake }: `spent` is the ms of work it had, and `wake` lets it go on while
  // it waits for its turn.
  const fresh = () => ({ flakes: [], missing: [], isDone: false, isLate: false, spent: 0, isBegun: false, wake: null });
  const all = Object.fromEntries(STYLE_NAMES.map((name) => [name, fresh()]));
  let viewed = null;
  let active = null; // the style whose turn it is, or null while nothing is made
  let since = 0; // when its work was last counted
  let isEnded = false;

  const spentByAll = () => STYLE_NAMES.reduce((sum, name) => sum + all[name].spent, 0);
  const isShort = (name) => all[name].flakes.length < ENOUGH;
  /** Whether a style that is being made has to end: it had its turn, and there is nothing more for it. */
  const isOver = (name) => all[name].spent >= TURN && (!isShort(name) || spentByAll() >= ALL);

  /** Whether there is time that no style needs for its own turn. Work within a turn leaves this as it is, so it can't go to and fro. */
  const isSpare = () => spentByAll() + STYLE_NAMES.reduce((sum, name) => sum + (all[name].isDone ? 0 : Math.max(0, TURN - all[name].spent)), 0) < ALL;

  /**
   * Whose turn it is: the style in view, also past its turn if it has too few flakes and there is spare time. Then the others in
   * order, and after their turns those with too few flakes, the least worked on first.
   */
  function next() {
    const left = [viewed, ...STYLE_NAMES.filter((name) => name !== viewed)].filter((name) => !all[name].isDone);
    if (left[0] === viewed && isShort(viewed) && isSpare()) return viewed;
    const waiting = left.find((name) => all[name].spent < TURN) ?? left.find(isOver); // which only has to end
    return waiting ?? left.sort((a, b) => all[a].spent - all[b].spent)[0] ?? null;
  }

  /** Let the style go on whose turn it is, or begin. */
  function go() {
    active = next();
    if (!active) return;
    since = now();
    const one = all[active];
    if (!one.isBegun) run(active, one);
    else {
      one.wake?.();
      one.wake = null;
    }
  }

  async function run(name, one) {
    one.isBegun = true;
    const isDropped = () => isEnded || all[name] !== one;
    const rest = async () => {
      if (active === name) {
        await breathe();
        if (active === name) {
          one.spent += now() - since;
          since = now();
          if (!isOver(name) && next() !== name) go(); // another's turn
        }
      }
      while (active !== name && !isDropped()) await new Promise((wake) => { one.wake = wake; });
      if (isDropped()) throw new Error('stopped');
    };
    const add = (flake, index) => {
      if (isDropped()) return;
      one.flakes.splice(index, 0, flake);
      changed(name, { flake, index });
    };
    try {
      const { missing, isLate } = await make({ pictures, style: name, rest, isOver: () => isOver(name), add });
      if (isDropped()) return;
      Object.assign(one, { missing, isLate, isDone: true });
    } catch {
      if (isDropped()) return;
      one.isDone = true; // it failed, and must not hold up the others
    }
    try {
      changed(name);
    } finally {
      if (active === name) go();
    }
  }

  return {
    /** What there is of a style: { flakes, missing, isDone }. */
    of: (name) => all[name],
    /** Make this style first, and go on if work was stopped. One that ran out of time with no flakes is made again. */
    view(name) {
      viewed = name;
      const { isDone, isLate, flakes } = all[name];
      if (isDone && isLate && !flakes.length) all[name] = fresh();
      if (active !== name) go();
    },
    /** Make nothing more until `view`. */
    stop() { active = null; },
    /** Drop everything. */
    end() {
      isEnded = true;
      active = null;
      for (const name of STYLE_NAMES) all[name].wake?.();
    },
  };
}

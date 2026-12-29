// Pick your pictures and Pick one: what an answer holds, which of it is selected, and the mix of flakes made from that. What
// the AI wrote is only ever put on the page as plain text.
import { isNamed } from './answer.js';
import { drawChoice, onChoice } from './choice.js';
import { unfold } from './geometry.js';
import { ENOUGH, makeMix } from './mix.js';
import { drawOpen } from './pictures.js';
import { onPress } from './screens.js';

const $ = (id) => document.getElementById(id);
const AIR = 4; // mm round a flake to pick, so that a smaller flake is shown as large as any other
const EDGE = 0.04; // the same round a picture, for a height of 1
const MAKING = 'Making flakes.';
const NOTHING = 'Nothing fits this style. Try another, or select more pictures.';

const listed = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);
const element = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
const hiddenSvg = (viewBox) => {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', viewBox.join(' '));
  svg.setAttribute('aria-hidden', 'true');
  return svg;
};

// A clock in ms that stands still while the page is hidden.
let hiddenAt = document.hidden ? performance.now() : null;
let away = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt ??= performance.now();
  else if (hiddenAt !== null) {
    away += performance.now() - hiddenAt;
    hiddenAt = null;
  }
});
const seenTime = () => (hiddenAt ?? performance.now()) - away;

/** A picture as a silhouette, from the right half of its outline. */
function silhouette(half) {
  const far = Math.max(0.5, ...half.map(([, out]) => out)) + EDGE;
  const svg = hiddenSvg([-far, -0.5 - far, 2 * far, 2 * far]);
  const line = [...half.map(([up, out]) => [out, -up]), ...half.map(([up, out]) => [-out, -up]).reverse()];
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', `M${line.map((p) => p.map((v) => v.toFixed(3)).join(' ')).join('L')}Z`);
  svg.append(path);
  return svg;
}

/**
 * `state` is what `describe.js` keeps, of which this changes `chosen` and `style`, and calls `save` then. `toFlakes` shows Pick
 * one, and `pick` takes a design. The functions it returns are described where they are.
 */
export function createPicking({ state, save, tell, announce, toFlakes, pick }) {
  let answer = null; // as `readPasted` gives it, with the pictures of things that the person named first
  let mix = null; // the last one: { key, flakes, missing, isDone, isLate }
  let making = null; // stands for the work on it that is going on
  let pressed = null; // the flake that the pointer went down on
  const designs = new WeakMap(); // the design that each button stands for
  let drawn = 0; // how many flakes were ever drawn, for the ids of their clips

  // ---- Pick your pictures ----

  /** Take a new answer. What starts selected is what the person named, or everything if there is none of that. */
  function accept(read, words) {
    restore(read, words);
    const named = answer.pictures.flatMap(({ name }, i) => (isNamed(name, words) ? [i] : []));
    state.chosen = named.length ? named : [...answer.pictures.keys()];
    drawPictures();
  }
  /** Take an answer whose selection is in `state` already. */
  function restore(read, words) {
    forget();
    const [named, others] = [true, false].map((yes) => read.pictures.filter(({ name }) => isNamed(name, words) === yes));
    answer = { ...read, pictures: [...named, ...others] };
    state.chosen = state.chosen.filter((i) => i < answer.pictures.length);
    drawPictures();
  }
  /** Forget the answer and its flakes. */
  function forget() {
    stop();
    answer = null;
    mix = null;
    for (const id of ['tiles', 'flakes']) $(id).replaceChildren();
    $('pictures-message').textContent = '';
  }

  function drawPictures() {
    const { pictures, partly, leftOut } = answer;
    $('tiles').replaceChildren(...pictures.map(({ name, half }, i) => {
      const button = Object.assign(document.createElement('button'), { type: 'button' });
      const same = pictures.flatMap((one, k) => (one.name === name ? [k] : []));
      button.setAttribute('aria-label', same.length > 1 ? `${name}, ${same.indexOf(i) + 1} of ${same.length}` : name);
      button.append(silhouette(half), element('span', name));
      return button;
    }));
    $('partly').hidden = !partly;
    $('left-out').textContent = leftOut;
    drawChosen();
  }
  function drawChosen() {
    [...$('tiles').children].forEach((button, i) => button.setAttribute('aria-pressed', String(state.chosen.includes(i))));
    $('make').setAttribute('aria-disabled', String(!state.chosen.length));
  }

  onPress('tiles', ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    const i = [...$('tiles').children].indexOf(button);
    state.chosen = state.chosen.includes(i) ? state.chosen.filter((k) => k !== i) : [...state.chosen, i].sort((a, b) => a - b);
    $('pictures-message').textContent = '';
    drawChosen();
    save();
  });
  onPress('make', () => {
    if (state.chosen.length) toFlakes();
    else tell('pictures-message', 'Select a picture first.');
  });

  // ---- Pick one ----

  function flakeButton({ design, level, names }) {
    const button = Object.assign(document.createElement('button'), { type: 'button' });
    const far = Math.max(...unfold(design.outline).flat(2).map(Math.abs)) + AIR;
    const picture = hiddenSvg([-far, -far, 2 * far, 2 * far]);
    picture.setAttribute('class', 'white');
    drawOpen(picture, design.outline, `flake-${drawn++}`);
    designs.set(button, design);
    button.setAttribute('aria-label', `${level}: ${listed(names)}`);
    button.append(picture, element('b', level), element('span', listed(names)));
    return button;
  }
  /** What stands under the flakes. */
  function drawWords() {
    const { flakes, missing, isDone } = mix;
    $('making').textContent = making ? MAKING : !isDone ? '' : !flakes.length ? NOTHING : missing.length ? `Didn't fit: ${listed(missing)}.` : '';
  }

  /** Whether the mix has to be made again: it was stopped with too few flakes to pick from, or ran out of time with none. */
  const isWanting = () => !making && (mix.isDone ? mix.isLate && !mix.flakes.length : mix.flakes.length < ENOUGH);

  /** Show the flakes for the selection and the style as they are, and make them unless they are made. */
  async function show() {
    const key = `${state.style} ${state.chosen}`;
    if (mix?.key !== key || isWanting()) {
      stop();
      mix = { key, flakes: [], missing: [], isDone: false, isLate: false };
      $('flakes').replaceChildren();
    }
    drawWords();
    if (making || mix.isDone || mix.flakes.length) return;
    const mine = {};
    const now = mix;
    making = mine;
    drawWords();
    announce(MAKING);
    const rest = async () => {
      await new Promise((done) => { setTimeout(done); });
      if (making !== mine) throw new Error('stopped');
    };
    const add = (flake, index) => {
      if (making !== mine) return; // it was stopped just now
      now.flakes.splice(index, 0, flake);
      // The others are not put in again, so that the focus stays where it is.
      $('flakes').insertBefore(flakeButton(flake), $('flakes').children[index] ?? null);
    };
    try {
      const { missing, isLate } = await makeMix({
        pictures: state.chosen.map((i) => answer.pictures[i]), style: state.style, now: seenTime, rest, add,
      });
      if (making !== mine) return;
      Object.assign(now, { missing, isLate, isDone: true });
    } catch {
      return; // it was stopped
    }
    making = null;
    drawWords();
    const count = now.flakes.length;
    announce(count ? `${count} flake${count === 1 ? '' : 's'}. Pick one. ${$('making').textContent}`.trim() : NOTHING);
  }
  /** Make no more flakes. Those that are there stay. */
  function stop() {
    making = null;
    if (mix) drawWords();
  }

  drawChoice('styles', state.style, state.style);
  onChoice('styles', (name) => {
    if (name === state.style) return;
    state.style = name;
    drawChoice('styles', name, name);
    save();
    show();
  }, onPress);

  // A flake that comes moves the others, so a press only counts on the one that it began on.
  document.addEventListener('pointerdown', ({ target }) => { pressed = target.closest?.('#flakes button') ?? null; }, true);
  onPress('flakes', ({ target, detail }) => {
    const button = target.closest('button');
    if (button && (!detail || button === pressed)) pick(designs.get(button));
  });

  return { accept, restore, forget, show, stop, hasAnswer: () => Boolean(answer) };
}

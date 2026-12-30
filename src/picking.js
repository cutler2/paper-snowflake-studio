// Pick your pictures and Pick one: what an answer holds, which of it is selected, and the mix of flakes made from that. What
// the AI wrote is only ever put on the page as plain text.
import { isNamed } from './answer.js';
import { drawChoice, onChoice } from './choice.js';
import { unfold } from './geometry.js';
import { drawOpen } from './pictures.js';
import { onPress } from './screens.js';
import { STYLE_NAMES, createStyles } from './styles.js';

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
  let session = null; // the flakes for one selection: { key, styles, buttons }, as `createStyles` gives them, and the buttons of each style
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
    session?.styles.end();
    answer = null;
    session = null;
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
  /** What is said of the style in view once it is done, beside the number of its flakes. */
  function outcome() {
    const { flakes, missing } = session.styles.of(state.style);
    return !flakes.length ? NOTHING : missing.length ? `Didn't fit: ${listed(missing)}.` : '';
  }
  /** What stands under the flakes. */
  function drawWords() {
    $('making').textContent = session.styles.of(state.style).isDone ? outcome() : MAKING;
  }
  function announceEnd() {
    const count = session.styles.of(state.style).flakes.length;
    announce(count ? `${count} flake${count === 1 ? '' : 's'}. Pick one. ${outcome()}`.trim() : NOTHING);
  }

  function begin(key) {
    const buttons = Object.fromEntries(STYLE_NAMES.map((name) => [name, []]));
    const styles = createStyles({
      pictures: state.chosen.map((i) => answer.pictures[i]),
      now: seenTime,
      breathe: () => new Promise((done) => { setTimeout(done); }),
      changed(style, added) {
        const isInView = style === state.style;
        if (added) {
          const button = flakeButton(added.flake);
          buttons[style].splice(added.index, 0, button);
          // The others are not put in again, so that the focus stays where it is.
          if (isInView) $('flakes').insertBefore(button, $('flakes').children[added.index] ?? null);
        } else if (isInView) {
          drawWords();
          announceEnd();
        }
      },
    });
    return { key, styles, buttons };
  }

  /** Show the flakes of the style in view as they are, and make what is not made yet, of this style first. */
  function show() {
    const key = state.chosen.join();
    if (session?.key !== key) {
      session?.styles.end();
      session = begin(key);
    }
    session.styles.view(state.style);
    const buttons = session.buttons[state.style];
    for (const button of buttons) button.firstChild.style.animation = 'none'; // only one that has just been made comes in
    $('flakes').replaceChildren(...buttons);
    drawWords();
    if (!session.styles.of(state.style).isDone) announce(MAKING);
  }
  /** Make no more flakes until they are shown again. Those that are there stay. */
  const stop = () => session?.styles.stop();

  drawChoice('styles', state.style, state.style);
  onChoice('styles', (name) => {
    if (name === state.style) return;
    state.style = name;
    drawChoice('styles', name, name);
    save();
    show();
    if (session.styles.of(name).isDone) announceEnd();
  }, onPress);

  // A flake that comes moves the others, so a press only counts on the one that it began on.
  document.addEventListener('pointerdown', ({ target }) => { pressed = target.closest?.('#flakes button') ?? null; }, true);
  onPress('flakes', ({ target, detail }) => {
    const button = target.closest('button');
    if (button && (!detail || button === pressed)) pick(designs.get(button));
  });

  return { accept, restore, forget, show, stop, hasAnswer: () => Boolean(answer) };
}

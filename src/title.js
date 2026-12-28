// The title: a flake of ours, folded, that is cut and opens, and then sways while others fall behind it.
import { fromData } from './design.js';
import { FLAKES } from './flakes.js';
import { pathData, unfold } from './geometry.js';
import { appeared, onPress } from './screens.js';
import { CONE_TURN, openPaper } from './unfold.js';
import { drawTriangle, flakeLayers } from './view.js';

const $ = (id) => document.getElementById(id);
const FROM = [43.3, -37.5]; // mm from where the unfolding has the cone to the middle of the picture
const SNIPS = [860, 1260]; // ms after the start. The scissors in `style.css` close then
const UNFOLD = 1500;

/** One blade with its handle, pointing left from the pivot. The other is its mirror image. */
const BLADE = `<path class="steel" d="M-47 .4C-33 -4.6 -14 -6.4 3 -4.2L6 1.5C-12 1.5 -30 1.2 -47 .4Z"/>
  <path class="grip" d="M-3 -3.6C6 -4 13 1.5 20 5.5"/><ellipse class="grip" cx="31" cy="10.5" rx="12.5" ry="7.5" transform="rotate(14 31 10.5)"/>`;
/** Half of the scissors. One half lies behind the paper and the other in front. */
const half = (name) => `<g class="scissors"><g class="${name}">${BLADE}</g></g>`;
const FOLDED = `<g id="unfolding"></g>${half('under')}<path id="cone" transform="translate(${FROM.join(' ')})"/><g id="falling" transform="translate(${FROM.join(' ')})"></g>
  ${half('over')}<circle class="scissors pivot" r="1.6"/>`;

const outlines = new Map(); // each worked out when it is first wanted
/** Our flake `n` with its first `count` cuts, or all of them. */
function outlineOf(n, count = FLAKES[n].length) {
  const key = `${n} ${count}`;
  if (!outlines.has(key)) outlines.set(key, fromData({ version: 4, cuts: FLAKES[n].slice(0, count) }).design.outline);
  return outlines.get(key);
}

/** Draw an open flake in an SVG. `id` is for its clip. */
function drawOpen(svg, outline, id) {
  svg.innerHTML = `<g transform="rotate(-90)">${flakeLayers(id)}</g>`;
  const d = pathData(unfold(outline));
  for (const name of ['paper', 'clip', 'outline']) svg.querySelector(`.${name}`).setAttribute('d', d);
}

/**
 * `announce` says something to a screen reader. Returns `play`, `next`, which plays another flake, `show`, for coming back,
 * and `leave`. `show` is given the person's own flake, if there is one: its `outline`, and whether it is `folded`.
 */
export function createTitle(announce) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const picture = $('picture');
  let now = 0; // which flake it is
  let stop = () => {};

  /** The flake lies open. */
  function settle() {
    stop();
    drawOpen(picture, outlineOf(now), 'title-clip');
    picture.classList.add('sways');
  }

  /** Cut the cone and let it open. It starts with the first frame that is shown. */
  function play() {
    if (calm.matches) {
      settle();
      return;
    }
    stop();
    const stages = [0, FLAKES[now].length / 2, FLAKES[now].length].map((count) => outlineOf(now, count));
    const cone = (stage) => pathData([stages[stage].map(({ p }) => p)], CONE_TURN);
    picture.classList.remove('sways');
    picture.innerHTML = FOLDED;
    $('cone').setAttribute('d', cone(0));
    const snip = (stage) => {
      $('cone').setAttribute('d', cone(stage));
      // Between the two outlines is what was cut away.
      $('falling').innerHTML = `<path fill-rule="evenodd" d="${cone(stage - 1)}${cone(stage)}"/>`;
    };
    const open = () => {
      $('cone').remove();
      stop = openPaper(stages[2], $('unfolding'), () => {
        settle();
        snow();
      }, FROM);
    };
    const timers = [];
    const frame = requestAnimationFrame(() => {
      [() => snip(1), () => snip(2), open].forEach((act, i) => timers.push(setTimeout(act, [...SNIPS, UNFOLD][i])));
    });
    stop = () => {
      cancelAnimationFrame(frame);
      timers.forEach(clearTimeout);
    };
  }

  /** Four small flakes fall behind everything, one after another. */
  function snow() {
    if (calm.matches || $('snow').firstChild) return;
    $('snow').innerHTML = [1, 2, 3, 4].map((n) => `<svg viewBox="-104 -104 208 208"><path fill-rule="evenodd" d="${pathData(unfold(outlineOf(n)))}"/></svg>`).join('');
  }

  /** Put the ordinary title there, or the one with the person's own flake. */
  function arrange(mine) {
    for (const id of ['hero', 'what', 'play-design', 'play-surprise']) $(id).toggleAttribute('hidden', Boolean(mine));
    for (const id of ['yours', 'keep-going', 'start-over']) $(id).toggleAttribute('hidden', !mine);
  }

  /** Come back, with no opening. */
  function show(mine) {
    arrange(mine);
    if (mine) {
      const yours = $('yours');
      yours.setAttribute('aria-label', mine.folded ? 'Your snowflake, still folded' : 'Your snowflake');
      yours.setAttribute('viewBox', mine.folded ? '-52 -101 104 104' : '-104 -104 208 208');
      yours.classList.toggle('sways', !mine.folded);
      if (mine.folded) drawTriangle(yours, mine.outline);
      else drawOpen(yours, mine.outline, 'yours-clip');
    } else settle();
    snow();
  }

  /** The designer opens. Nothing is left here, least of all a flake that may become a secret. */
  function leave() {
    stop();
    picture.innerHTML = '';
    $('yours').innerHTML = '';
  }

  function next() {
    arrange(null);
    $('yours').innerHTML = '';
    now = (now + 1) % FLAKES.length;
    play();
    appeared({ byPress: true });
  }

  onPress('hero', () => {
    next();
    announce('Another flake.');
  });
  return { play, next, show, leave };
}

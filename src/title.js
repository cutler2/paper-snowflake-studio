// The title: a flake of ours, folded, that is cut and opens, and then sways while others fall behind it.
import { fromData } from './design.js';
import { FLAKES } from './flakes.js';
import { pathData, unfold } from './geometry.js';
import { BLADE, drawOpen, drawSteps } from './pictures.js';
import { appeared, closeScreen, onPress, openScreen } from './screens.js';
import { CONE_TURN, RESTS, openPaper } from './unfold.js';
import { drawTriangle } from './view.js';

const $ = (id) => document.getElementById(id);
const SNIPS = [860, 1260]; // ms after the start. The scissors in `style.css` close then
const UNFOLD = 1500;

/** Half of the scissors. One half lies behind the paper and the other in front. */
const half = (name) => `<g class="scissors"><g class="${name}">${BLADE}</g></g>`;
const THERE = `transform="translate(${RESTS.from.join(' ')})"`;
const FOLDED = `<g id="unfolding"></g>${half('under')}<path id="cone" ${THERE}/><g id="falling" ${THERE}></g>
  ${half('over')}<circle class="scissors pivot" r="1.6"/>`;

const outlines = new Map(); // each worked out when it is first wanted
/** Our flake `n` with its first `count` cuts, or all of them. */
export function outlineOf(n, count = FLAKES[n].length) {
  const key = `${n} ${count}`;
  if (!outlines.has(key)) outlines.set(key, fromData({ version: 4, cuts: FLAKES[n].slice(0, count) }).design.outline);
  return outlines.get(key);
}

/**
 * `announce` says something to a screen reader. Returns `play`, `next`, which plays another flake, `show`, for coming back,
 * and `leave`. `show` is given the person's own flake, if there is one: its `outline`, and whether it is `folded`.
 * `design` opens the designer and `demo` plays the demo, for the buttons on How it works. `describe` opens Describe, if that
 * is offered, and `openPrivacy` opens Privacy over other screens, at what it says about Describe.
 */
export function createTitle(announce, design, demo, describe) {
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
      }, { from: RESTS.from });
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
    for (const id of ['hero', 'what', 'play-design', ...(describe ? ['describe-title'] : [])]) $(id).toggleAttribute('hidden', Boolean(mine));
    for (const id of ['yours', 'keep-going', 'start-over']) $(id).toggleAttribute('hidden', !mine);
    $('start').textContent = mine ? 'Keep going' : 'Start designing';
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

  /** The designer opens. No picture is left here. */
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

  // ---- How it works, About, Privacy and Describe ----

  const endOpening = () => { if (!$('hero').hidden) settle(); };

  for (const [id, link, close, draw] of [
    ['how', 'to-how', 'close-how', () => drawSteps($('how').querySelectorAll('li > svg'), outlineOf(2))],
    ['about', 'to-about', 'close-about', () => drawOpen($('hearts'), outlineOf(3), 'about-clip')],
    ['privacy', 'to-privacy', 'close-privacy', () => {}],
  ]) {
    onPress(link, () => {
      draw();
      endOpening();
      openScreen(id, $(link), snow);
    });
    onPress(close, closeScreen);
  }
  if (describe) {
    $('describe-title').hidden = false;
    onPress('describe-title', () => {
      endOpening();
      describe($('describe-title'), snow);
    });
  }
  const openPrivacy = (back, closed) => openScreen('privacy', back, closed, { at: $('about-describe') });
  for (const [id, act] of [['start', design], ['play-demo', demo]]) {
    onPress(id, () => {
      closeScreen();
      act();
    });
  }

  calm.addEventListener('change', () => {
    if ($('unfolding')) settle(); // in mid-opening
    snow();
  });

  // Text that is set larger may leave no room for the longest word of the name, which then gets smaller instead of breaking.
  const name = $('name');
  new ResizeObserver(() => requestAnimationFrame(() => {
    const room = name.clientWidth / name.scrollWidth;
    if (room < 1) name.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(name).fontSize) * room)}px`;
  })).observe(name);
  addEventListener('resize', () => { name.style.fontSize = ''; });

  onPress('hero', () => {
    next();
    announce('Another flake.');
  });
  return { play, next, show, leave, openPrivacy };
}

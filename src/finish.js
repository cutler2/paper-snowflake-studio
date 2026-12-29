// The two screens after the drawing: the flake as it opens, and can fall and melt, and the page to print.
import { RADIUS } from './config.js';
import { PUNS, TIMES, punsFrom } from './fall.js';
import { pathData, unfold } from './geometry.js';
import { savePicture } from './picture.js';
import { openPrint } from './print.js';
import { message } from './rules.js';
import { createScene } from './scene.js';
import { score } from './score.js';
import { SECOND_TAP, appeared, closeScreen, isArrow, onPress, openScreen } from './screens.js';
import { sheetSvg } from './sheet.js';
import { RESTS, folded, openPaper } from './unfold.js';
import { flakeLayers } from './view.js';

const $ = (id) => document.getElementById(id);
const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const AGAIN = 600; // ms after a print or a save is done in which another press is the same one, as in a double tap

/**
 * An action that does one thing at a time. It is given `current`, which says whether its screen is still the one it was
 * pressed on. `renew`, for when the screen opens again, lets go of an action that is still under way.
 */
function single(action) {
  let now = null;
  return {
    async press() {
      if (now) return;
      const mine = {};
      now = mine;
      const current = () => now === mine;
      await action(current);
      setTimeout(() => { if (current()) now = null; }, AGAIN);
    },
    renew() { now = null; },
  };
}

/**
 * `design` gives the design as it is now, `restart` puts an uncut one in place, and `forHand` turns words for a finger into
 * words for what is used. Returns what Unfold does, `outdated`, to call when the design changes, and `drawHint`, for when a mouse
 * is used after a finger, or the other way round.
 */
export function createFinish({ design, restart, forHand }) {
  const say = (id, code) => { $(id).textContent = code ? message(code) : ''; };

  // ---- Your snowflake ----

  let stop = () => {};
  let isFolded = false; // which way it lies, or is on its way to
  let moving = false;
  $('flake').innerHTML = `<circle class="ring" r="106"/><g id="opening"></g><g id="closed" class="folded"></g>
    <g id="opened"><path class="shade" transform="translate(0 1) rotate(-90)" fill-rule="evenodd"/><g transform="rotate(-90)">${flakeLayers('finish-clip')}</g></g>`;

  /** Show the paper lying still, open or folded. */
  function rest() {
    stop();
    stop = () => {};
    moving = false;
    $('opening').innerHTML = '';
    $('opened').style.display = isFolded ? 'none' : '';
    $('closed').innerHTML = isFolded ? folded(design().outline) : '';
    drawFlake();
  }

  /** Fold the paper up, or open it again. Pressed on the way, it turns back from there. */
  function fold() {
    const at = moving ? stop() : isFolded ? 0 : 3;
    isFolded = !isFolded;
    $('show-folded').setAttribute('aria-pressed', String(isFolded));
    if (isCalm()) {
      rest();
      return;
    }
    $('opened').style.display = 'none';
    $('closed').innerHTML = '';
    moving = true;
    drawFlake();
    stop = openPaper(design().outline, $('opening'), rest, { ...RESTS, back: isFolded, at });
  }

  /** The buttons come when the paper lies flat. */
  function lieFlat() {
    $('finish').classList.remove('opening');
    rest();
    appeared();
    prepare();
  }

  /** Open the folded paper. With reduced motion it is simply open. */
  function openUp() {
    if (isCalm()) {
      lieFlat();
      return;
    }
    $('finish').classList.add('opening');
    drawFlake();
    // Making the page to print takes a moment, which would hold up the opening. So that comes after it.
    stop = openPaper(design().outline, $('opening'), lieFlat);
  }

  function unfoldIt() {
    const { outline } = design();
    path = pathData(unfold(outline));
    for (const name of ['shade', 'paper', 'clip', 'outline']) $('opened').querySelector(`.${name}`).setAttribute('d', path);
    $('achieved').textContent = score(outline).label;
    isFolded = false;
    $('show-folded').setAttribute('aria-pressed', 'false');
    rest();
    say('saved');
    showSaving(false);
    save.renew();
    returning = false;
    getReady();
    openUp();
    openScreen('finish', $('unfold'), () => {
      cancelAnimationFrame(readying);
      lieFlat();
    });
  }

  // ---- It falls ----

  let path = ''; // the open flake
  let readying = 0; // the frame that takes the next step to get the scene ready
  let returning = false; // whether the scene has just ended, so that the focus is to go back to the flake
  let width = 0; // of the window, when the flake began to fall
  let spaced = false; // whether Space went down since
  const grain = new Image();
  const nextPun = punsFrom(Math.floor(Math.random() * PUNS.length));
  const isOpening = () => $('finish').classList.contains('opening');
  const isFalling = () => !$('fall').hidden;
  const canFall = () => !isFolded && !moving && !isOpening() && !isFalling() && scene.isReady(path);
  const scene = createScene($('scene'), {
    lost() {
      cancelAnimationFrame(readying);
      if (isFalling()) closeScreen();
      drawFlake();
    },
    restored() { if (!$('finish').hidden) getReady(); },
  });

  /** Where the flake is on the page: its middle, and its radius. */
  function place() {
    const box = $('flake').getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2, radius: (Math.min(box.width, box.height) * RADIUS) / 216 };
  }

  /**
   * Get the scene ready for this flake, a step in each frame, so that the paper opens smoothly. Where it cannot be drawn, the
   * page stays as it is, without the hint.
   */
  function getReady() {
    cancelAnimationFrame(readying);
    if (scene.isReady(path)) return;
    let steps = null;
    const step = () => {
      try {
        steps ??= scene.prepare(path, { scale: place().radius / RADIUS, grain });
        for (let n = isOpening() || moving ? 1 : 2; n; n--) {
          if (!steps.next().done) continue;
          drawFlake();
          return;
        }
        readying = requestAnimationFrame(step);
      } catch { /* this device cannot draw it */ }
    };
    try {
      if (!scene.wake()) return; // before the first frame, because it can take long
      if (!grain.src) grain.src = $('grain').getAttribute('href');
      readying = requestAnimationFrame(step);
    } catch { /* the same */ }
  }

  function drawHint() {
    const words = canFall() ? forHand('Tap the flake') : '';
    if ($('tap-hint').textContent !== words) $('tap-hint').textContent = words;
  }

  /** The flake is a button while it can fall, and a picture at all other times. */
  function drawFlake() {
    const can = canFall();
    if (!can && document.activeElement === $('flake')) { // or the focus would go with the button
      $('finish-title').focus({ preventScroll: true });
      returning = true;
    }
    $('flake').setAttribute('role', can ? 'button' : 'img');
    $('flake').setAttribute('aria-label', `The finished flake, ${isFolded ? 'folded' : 'unfolded'}${can ? '. Let it fall' : ''}`);
    if (can) $('flake').setAttribute('tabindex', '0');
    else $('flake').removeAttribute('tabindex');
    drawHint();
    if (!can || !returning) return;
    if (document.activeElement === $('finish-title')) $('flake').focus({ preventScroll: true });
    returning = false;
  }

  function fall() {
    if (!canFall()) return;
    const calm = isCalm();
    say('saved');
    $('said').textContent = ''; // the designer's last words, which a screen reader could still find
    spaced = false;
    openScreen('fall', $('finish-title'), landed);
    $('finish').classList.add('falling');
    $('stop-fall').setAttribute('aria-label', `The flake is ${calm ? 'melting' : 'falling'}. Back to your snowflake`);
    width = document.documentElement.clientWidth;
    const room = scene.start({ ...place(), calm, during: speak, done: closeScreen });
    $('pun').style.setProperty('--room', `${room}px`);
    $('pun').style.setProperty('--middle', `${Math.min(0.27 * $('fall').clientHeight, room / 2)}px`);
    drawFlake();
  }

  /** The pun comes as the flake turns to water, and goes before the paper opens again. */
  function speak(time) {
    const on = time > TIMES.pun[0] && time < TIMES.pun[1];
    if (on === $('pun').classList.contains('on')) return;
    if (on) $('pun').textContent = nextPun();
    $('pun').classList.toggle('on', on);
  }

  /** However the scene ended, the paper opens again, and the page is as it was. */
  function landed() {
    scene.end();
    $('pun').textContent = '';
    $('pun').classList.remove('on');
    $('finish').classList.remove('falling');
    openUp();
    // The title gets the focus once this is done.
    setTimeout(() => {
      returning = true;
      drawFlake();
    });
  }

  $('flake').addEventListener('click', fall);
  $('flake').addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    if (!event.repeat) fall();
  });
  // A key held down since the flake was pressed is no press here.
  $('fall').addEventListener('keydown', (event) => {
    if (event.repeat && event.key === 'Enter') event.preventDefault();
    if (event.key === ' ' && !event.repeat) spaced = true;
  });
  $('fall').addEventListener('keyup', (event) => {
    if (event.key !== ' ') return;
    if (!spaced) event.preventDefault();
    spaced = false;
  });
  onPress('stop-fall', closeScreen);
  addEventListener('resize', () => {
    if (!isFalling() || matchMedia('print').matches) return; // a page being printed has the size of the paper
    if (document.documentElement.clientWidth === width) scene.fit();
    else closeScreen();
  });

  function showSaving(on) {
    $('save').textContent = on ? 'Saving…' : 'Save picture';
    $('save').setAttribute('aria-disabled', String(on));
  }

  const save = single(async (current) => {
    const { outline } = design(); // as it is now, whatever is pressed during the wait
    say('saved');
    showSaving(true);
    // Drawing the picture holds up the page, so first let it show that it is working.
    await new Promise((done) => { setTimeout(done, 50); });
    const saved = await savePicture(outline).catch(() => false);
    if (!current()) return;
    showSaving(false);
    if (!saved) say('saved', 'not-saved');
  });

  onPress('keep-designing', closeScreen);
  onPress('new-flake', () => {
    closeScreen();
    restart();
  });
  onPress('save', save.press);
  onPress('to-print', showPrint);
  let foldedAt = -Infinity;
  onPress('show-folded', (event) => {
    // A double tap, or a key held down, is one press.
    if (event.timeStamp - foldedAt < SECOND_TAP) return;
    foldedAt = event.timeStamp;
    fold();
  });
  $('show-folded').addEventListener('keydown', (event) => { if (event.repeat && event.key === 'Enter') event.preventDefault(); });

  // ---- Print ----

  function showPrint() {
    for (const steps of [true, false]) {
      $(steps ? 'with-steps' : 'pattern-only').querySelector('image')
        .setAttribute('href', `data:image/svg+xml,${encodeURIComponent(sheetSvg(design().outline, { steps }))}`);
    }
    say('printed');
    printIt.renew();
    openScreen('printing', $('to-print'));
  }

  let steps = true;
  let ready = {}; // what #paper holds
  /** Any way of printing prints #paper. Not every browser says when it is about to, so Unfold makes it too. */
  function prepare() {
    const { outline } = design();
    if (ready.outline === outline && ready.steps === steps) return;
    $('paper').innerHTML = sheetSvg(outline, { steps });
    ready = { outline, steps };
  }
  /**
   * The design has changed, so its old page goes. The new one is not made yet, because that would hold up whoever draws
   * the next line. `beforeprint` makes it, and so does Unfold.
   */
  function outdated() {
    if (!ready.outline) return;
    $('paper').replaceChildren();
    ready = {};
  }

  function choose(on) {
    say('printed');
    steps = on;
    for (const [id, chosen] of [['with-steps', steps], ['pattern-only', !steps]]) {
      $(id).setAttribute('aria-checked', String(chosen));
      $(id).tabIndex = chosen ? 0 : -1;
    }
    prepare();
  }

  onPress('with-steps', () => choose(true));
  onPress('pattern-only', () => choose(false));
  $('pages').addEventListener('keydown', (event) => {
    if (!isArrow(event)) return;
    event.preventDefault();
    choose(!steps);
    $(steps ? 'with-steps' : 'pattern-only').focus();
  });
  const printIt = single(async (current) => {
    say('printed');
    const opened = await openPrint().catch(() => false);
    if (!opened && current()) say('printed', 'not-printed');
  });
  onPress('print', printIt.press);
  onPress('close', closeScreen);
  addEventListener('beforeprint', () => {
    prepare(); // for the browser's own Print, from any screen
    say('printed'); // it did open, only late
  });

  return { unfold: unfoldIt, outdated, drawHint };
}

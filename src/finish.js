// The two screens after the drawing: the flake as it opens, and the page to print.
import { pathData, unfold } from './geometry.js';
import { savePicture } from './picture.js';
import { openPrint } from './print.js';
import { message } from './rules.js';
import { countOf, createScale } from './scale.js';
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
 * `design` gives the design as it is now, and `restart` puts an uncut one in place. Returns what Unfold does,
 * and `outdated`, to call when the design changes.
 */
export function createFinish({ design, restart }) {
  const say = (id, code) => { $(id).textContent = code ? message(code) : ''; };

  // ---- Your snowflake ----

  let stop = () => {};
  let isFolded = false; // which way it lies, or is on its way to
  let moving = false;
  const drawScale = createScale($('full-scale'));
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
  }

  /** Fold the paper up, or open it again. Pressed on the way, it turns back from there. */
  function fold() {
    const at = moving ? stop() : isFolded ? 0 : 3;
    isFolded = !isFolded;
    drawFolded();
    if (isCalm()) {
      rest();
      return;
    }
    $('opened').style.display = 'none';
    $('closed').innerHTML = '';
    moving = true;
    stop = openPaper(design().outline, $('opening'), rest, { ...RESTS, back: isFolded, at });
  }
  function drawFolded() {
    $('show-folded').setAttribute('aria-pressed', String(isFolded));
    $('flake').setAttribute('aria-label', `The finished flake, ${isFolded ? 'folded' : 'unfolded'}`);
  }

  /** Whether the paper is still opening. The buttons come when it lies flat. */
  function opening(on) {
    $('finish').classList.toggle('opening', on);
    if (on) return;
    rest();
    appeared();
  }

  function unfoldIt() {
    const { outline } = design();
    const d = pathData(unfold(outline));
    for (const name of ['shade', 'paper', 'clip', 'outline']) $('opened').querySelector(`.${name}`).setAttribute('d', d);
    const scored = score(outline);
    drawScale(scored);
    $('count').textContent = countOf(scored.cuts);
    isFolded = false;
    drawFolded();
    rest();
    say('saved');
    showSaving(false);
    save.renew();
    const still = isCalm();
    opening(!still);
    // Making the page to print takes a moment, which would hold up the opening.
    if (!still) {
      stop = openPaper(outline, $('opening'), () => {
        opening(false);
        prepare();
      });
    }
    openScreen('finish', $('unfold'), () => {
      opening(false);
      prepare();
    });
    if (still) prepare();
  }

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

  return { unfold: unfoldIt, outdated };
}

// The two screens after the drawing: the flake as it opens, and the page to print.
import { pathData, unfold } from './geometry.js';
import { savePicture } from './picture.js';
import { openPrint } from './print.js';
import { message } from './rules.js';
import { inWords } from './scale.js';
import { score } from './score.js';
import { appeared, closeScreen, onPress, openScreen } from './screens.js';
import { sheetSvg } from './sheet.js';
import { openPaper } from './unfold.js';
import { FLAKE } from './view.js';

const $ = (id) => document.getElementById(id);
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

/** `design` gives the design as it is now, and `restart` puts an uncut one in its place. Returns what Unfold does. */
export function createFinish({ design, restart }) {
  const say = (id, code) => { $(id).textContent = code ? message(code) : ''; };

  // ---- Your snowflake ----

  let stop = () => {};
  $('flake').innerHTML = `<circle class="ring" r="106"/><g id="opening"></g>
    <g id="opened"><path class="shade" transform="translate(0 1) rotate(-90)" fill-rule="evenodd"/><g transform="rotate(-90)">${FLAKE}</g></g>`;

  /** Whether the paper is still opening. The buttons come when it lies flat. */
  function opening(on) {
    $('finish').classList.toggle('opening', on);
    if (on) return;
    stop();
    $('opening').innerHTML = '';
    appeared();
  }

  function unfoldIt() {
    const { outline } = design();
    const d = pathData(unfold(outline));
    for (const name of ['shade', 'paper', 'outline']) $('opened').querySelector(`.${name}`).setAttribute('d', d);
    $('judged').textContent = inWords(score(outline));
    say('saved');
    showSaving(false);
    save.renew();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    opening(!still);
    if (!still) stop = openPaper(outline, $('opening'), () => opening(false));
    openScreen('finish', $('unfold'), () => opening(false));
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
  onPress('to-print', () => {
    prepare();
    for (const steps of [true, false]) {
      $(steps ? 'with-steps' : 'pattern-only').querySelector('image')
        .setAttribute('href', `data:image/svg+xml,${encodeURIComponent(sheetSvg(design().outline, { steps }))}`);
    }
    say('printed');
    printIt.renew();
    openScreen('printing', $('to-print'));
  });

  // ---- Print ----

  let steps = true;
  let ready = {}; // what #paper holds
  function prepare() {
    const { outline } = design();
    if (ready.outline === outline && ready.steps === steps) return;
    $('paper').innerHTML = sheetSvg(outline, { steps });
    ready = { outline, steps };
  }

  function choose(on) {
    say('printed');
    steps = on;
    $('steps').setAttribute('aria-checked', String(steps));
    for (const [id, chosen] of [['with-steps', steps], ['pattern-only', !steps]]) {
      $(id).setAttribute('aria-checked', String(chosen));
      $(id).tabIndex = chosen ? 0 : -1;
    }
    prepare();
  }

  onPress('steps', () => choose(!steps));
  onPress('with-steps', () => choose(true));
  onPress('pattern-only', () => choose(false));
  $('pages').addEventListener('keydown', (event) => {
    if (!event.key.startsWith('Arrow')) return;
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

  return unfoldIt;
}

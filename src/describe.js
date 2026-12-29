// Describe: what the flake is about, the request to carry to an AI app, and its answer, which is pasted back. This runs the
// three steps and goes between them and the two screens of `picking.js`. Nothing here reaches the network.
import { endOf, readPasted } from './answer.js';
import { AI_APPS } from './config.js';
import * as kept from './kept.js';
import { createPicking } from './picking.js';
import { drawOpen } from './pictures.js';
import { requestFor } from './request.js';
import { COMPUTER, closeScreen, onPress, openScreen } from './screens.js';
import { createSpeak } from './speak.js';
import { outlineOf } from './title.js';

const $ = (id) => document.getElementById(id);
const PRINTING = matchMedia('print');
const MOST = 200; // characters
const SAID = [40, 20, 10, -1]; // how many are left when that is spoken, the last being the first one too many
const KEYBOARD = 100; // points. A window lower by more than this has the keyboard in it
const TYPED = 20; // characters. Fewer than this in the box for pasting were typed
const COPIED = 2000; // ms that Copy again says so

const NO_COPY = "Your browser didn't allow copying. Try another browser.";
const PROBLEM = {
  empty: "There's nothing to paste. Copy the answer in your AI app first.",
  request: "That's the request. Send it in your AI app, then copy the answer.",
  none: "There's no drawing in that. Copy the whole answer and paste it again.",
  declined: 'The AI app turned this down. Change your description and copy the request again.',
  uncut: 'None of its pictures can be cut. Copy the request again and use it in a new chat.',
};

// An iPad may call itself a Mac, but a Mac has no touch screen.
const IPHONE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

const letters = Intl.Segmenter && new Intl.Segmenter();
/** How many characters a person would count. An emoji is one, whatever it is made of. */
const lengthOf = (text) => (letters ? [...letters.segment(text)] : [...text]).length;
const characters = (count) => `${count} character${count === 1 ? '' : 's'}`;
const joined = (text) => text.replace(/\s+/g, ' ').trim();

const websiteLink = ({ name, website }) => {
  const link = Object.assign(document.createElement('a'), { href: website, target: '_blank', rel: 'noopener noreferrer', textContent: name });
  link.setAttribute('aria-label', `${name} (opens in a new tab)`);
  return link;
};
const appLink = ({ name, app }) => Object.assign(document.createElement('a'), { href: app, textContent: name });

/** Put a text on the clipboard. Returns whether that worked. */
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch { /* the older way */ }
  const focused = document.activeElement;
  const box = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
  box.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px'; // smaller letters make an iPhone zoom in
  document.body.append(box);
  box.focus({ preventScroll: true });
  box.setSelectionRange(0, text.length);
  const isDone = document.execCommand('copy');
  box.remove();
  focused?.focus({ preventScroll: true });
  return isDone;
}

/**
 * `announce` says something to a screen reader, `forHand` turns words for a finger into words for what is used, `pick` opens
 * a design in the designer, `openPrivacy` opens Privacy over these screens, and `designMyself` opens the designer. The functions
 * it returns are described where they are.
 */
export function createDescribe({ announce, forHand, pick, openPrivacy, designMyself }) {
  // What is kept for a reload. `place` is 'steps', 'pictures' or 'flakes', `step` 2 stands for steps 2 and 3, and `open` is also
  // true while a picked flake is in the designer.
  const state = kept.load() ?? { open: false, place: 'steps', step: 1, copied: '', pasted: '', chosen: [], style: 'natural' };
  let isHeld = false; // whether a picked flake is in the designer
  let isEmptied = false; // whether New description was pressed and nothing copied or pasted since. Nothing is stored then
  let isQuiet = false; // while screens close without the person going back
  let reading = null; // stands for the clipboard that is being read
  let band = 0; // how many of `SAID` are passed
  let closed = () => {};

  const words = $('words');
  const about = () => words.value.trim();
  const isOpen = (id) => !$(id).hidden;
  /** Whether the steps themselves can be used, with nothing over them. */
  const inSteps = () => isOpen('describe') && !$('describe').inert;
  /** Whether steps 2 and 3 can be opened. */
  const isReached = () => Boolean(state.copied || state.pasted);

  /** Show a message, and say it, also if it is the same again. */
  function tell(id, text) {
    $(id).textContent = text;
    announce(text);
  }
  function quiet() {
    for (const id of ['words-message', 'apps-message', 'paste-message']) $(id).textContent = '';
  }
  function save() {
    state.open = isOpen('describe') || isHeld;
    if (isReached()) isEmptied = false;
    if (!isEmptied && (state.open || isReached())) kept.save(state);
    else kept.forget();
  }

  const picking = createPicking({
    state, save, tell, announce,
    toFlakes: () => go('flakes'),
    pick(design) {
      leave();
      pick(design);
    },
  });
  const speak = createSpeak({
    button: $('speak'), note: $('listening'),
    begun: () => { $('words-message').textContent = ''; },
    add(heard) {
      words.value = [words.value.trimEnd(), heard].filter(Boolean).join(' ');
      return changed(false) >= 0;
    },
    ended(heard) {
      announce(heard);
      if (countLeft() < 0) announce($('words-left').textContent);
    },
    fail: (why) => tell('words-message', why),
  });

  // ---- Going between the screens ----

  const quietly = (act) => {
    isQuiet = true;
    act();
    isQuiet = false;
  };
  /** When one of the two screens over the steps closes on a phone, the person is at the one under it. */
  const CLOSED = {
    pictures() {
      if (isQuiet) return;
      Object.assign(state, { place: 'steps', step: 2 });
      save();
      draw();
      $('step-3').scrollIntoView({ block: 'nearest' });
    },
    pick() {
      if (isQuiet) return;
      picking.stop();
      state.place = 'pictures';
      save();
    },
  };
  const UNDER = { pictures: 'title-3', pick: 'pictures-title' }; // what gets the focus then
  const HEADING = { pictures: 'pictures-title', flakes: 'pick-title' };
  const above = () => ({ steps: [], pictures: ['pictures'], flakes: ['pictures', 'pick'] })[state.place];

  /** On a phone, open the screens over the steps that belong to where the person is, and close the others. */
  function stack() {
    const wanted = COMPUTER.matches ? [] : above();
    quietly(() => { for (const id of ['pick', 'pictures']) if (isOpen(id) && !wanted.includes(id)) closeScreen(); });
    for (const id of wanted) if (!isOpen(id)) openScreen(id, $(UNDER[id]), CLOSED[id]);
  }

  /**
   * On a computer the pictures or the flakes stand beside the steps, one at a time, and on a phone each on a screen of its own.
   * They take their headings with them.
   */
  function arrange() {
    const wide = COMPUTER.matches;
    for (const [id, part, title, close] of [['pictures', 'picturing', 'pictures-title', 'close-pictures'], ['pick', 'choices', 'pick-title', 'close-pick']]) {
      const [home, row] = [$(wide ? 'describe' : id), wide ? $(part) : $(close).parentNode];
      if ($(part).parentNode !== home) home.append($(part));
      if ($(title).parentNode !== row) row.prepend($(title));
    }
    const beside = !picking.hasAnswer() ? 'describe-picture' : state.place === 'flakes' ? 'choices' : 'picturing';
    for (const id of ['describe-picture', 'picturing', 'choices']) $(id).toggleAttribute('hidden', wide && id !== beside);
  }

  /** Go to the steps, the pictures or the flakes, with the focus on the heading. */
  function go(place) {
    state.place = place;
    if (place !== 'flakes') picking.stop();
    save();
    arrange();
    draw();
    stack();
    const heading = HEADING[place] ?? `title-${state.step}`;
    $(heading).focus({ preventScroll: true });
    if (COMPUTER.matches || place === 'steps') $(heading).scrollIntoView({ block: 'nearest' });
    if (place === 'flakes') picking.show();
  }

  /** Open Describe where the person was. `back` has the focus again when it closes. */
  function open(back, whenClosed = () => {}) {
    closed = whenClosed;
    arrange();
    draw();
    openScreen('describe', back, () => {
      speak.end();
      picking.stop();
      reading = null;
      quiet();
      save();
      closed();
    });
    stack();
    if (picking.hasAnswer() && state.place !== 'steps') $(HEADING[state.place]).focus({ preventScroll: true });
    save();
    if (state.place === 'flakes') picking.show();
  }
  /** Open it at the flakes, if there are any to go back to. */
  function again(back) {
    if (picking.hasAnswer() && state.chosen.length) state.place = 'flakes';
    open(back);
  }
  /** After a reload, open it if it was open. Returns whether it was. */
  function resume() {
    if (!state.open) return false;
    open($('describe-title'));
    if (state.place === 'steps' && state.step === 2 && !COMPUTER.matches) $('step-3').scrollIntoView();
    return true;
  }
  /** Leave Describe, and stay where the person was for the next time. Returns whether one of its screens was on top. */
  function leave() {
    const top = ['pick', 'pictures', 'describe'].find(isOpen);
    if (!top || $(top).inert) return false;
    quietly(() => { for (const id of ['pick', 'pictures', 'describe']) if (isOpen(id)) closeScreen(); });
    return true;
  }
  /** Tell whether a picked flake is in the designer. */
  function holds(isPicked) {
    isHeld = isPicked;
    save();
  }

  /** The window has changed between a phone's and a computer's. Nothing is lost, and no work stops. */
  function refit() {
    if (PRINTING.matches || !isOpen('describe') || isOpen('privacy')) return;
    const focused = document.activeElement;
    // Someone who is at the steps stays there, though more stands beside them on a computer.
    if (!COMPUTER.matches && state.place !== 'steps' && $('describe-form').contains(focused)) {
      picking.stop();
      Object.assign(state, { place: 'steps', step: isReached() && !$('title-1').parentNode.contains(focused) ? 2 : 1 });
      save();
    }
    arrange();
    draw();
    stack();
    if (document.activeElement === focused) return;
    const heading = HEADING[state.place] ?? 'describe-heading';
    (focused.isConnected && focused.getClientRects().length && !focused.closest('[inert]') ? focused : $(heading)).focus({ preventScroll: true });
  }
  for (const query of [COMPUTER, PRINTING]) query.addEventListener('change', refit);

  // ---- The three steps ----

  const countLeft = () => MOST - lengthOf(about());
  function drawCount() {
    const left = countLeft();
    $('words-left').textContent = left < 0 ? `${characters(-left)} too long. Pick the one or two things that matter most.`
      : left <= SAID[0] ? `${characters(left)} left` : '';
    $('words-left').classList.toggle('too-long', left < 0);
    $('copy').setAttribute('aria-disabled', String(left < 0));
    return left;
  }
  function draw() {
    const wide = COMPUTER.matches;
    for (const [i, step] of [...document.querySelectorAll('#describe .step')].entries()) {
      const isShown = wide || (i === 0) === (state.step === 1);
      const [name, row] = step.querySelector('h3').children;
      step.classList.toggle('closed', !isShown);
      step.querySelector('.body').hidden = !isShown;
      // A step that was reached is opened by its row. One that was not is only named.
      row.hidden = isShown || !isReached();
      name.hidden = !row.hidden;
    }
    if (state.copied) {
      $('row-1').textContent = `1 ${state.copied}`;
      $('row-1').setAttribute('aria-label', `Step 1, change: ${state.copied}`);
    } else {
      $('row-1').textContent = $('about-words').textContent;
      $('row-1').removeAttribute('aria-label');
    }
    $('describe-intro').hidden = !wide && state.step === 2;
    $('copy-again').hidden = !state.copied;
    $('new-description').hidden = !isReached();
    $('see-pictures').hidden = wide || !picking.hasAnswer();
    drawCount();
  }
  /** The words for a finger or for a mouse. */
  function drawHint() {
    $('code-hint').textContent = forHand('The answer is a block of code. Tap its Copy button.');
  }

  /** The description has changed. Returns how many characters are left. */
  function changed(isTold = true) {
    $('words-message').textContent = '';
    const left = drawCount();
    const before = band;
    band = SAID.filter((most) => left <= most).length;
    if (band > before && isTold) announce($('words-left').textContent);
    return left;
  }
  words.addEventListener('input', () => changed());

  function openStep(step) {
    if (step === 2) speak.end();
    state.step = step;
    go('steps');
  }
  for (const [row, step, title] of [['row-1', 1, 'title-1'], ['row-2', 2, 'title-2'], ['row-3', 2, 'title-3']]) {
    onPress(row, () => {
      openStep(step);
      $(title).focus({ preventScroll: true });
    });
  }

  onPress('copy', async () => {
    speak.end();
    if (countLeft() < 0) {
      announce($('words-left').textContent);
      return;
    }
    if (!about()) {
      tell('words-message', 'Write something first.');
      return;
    }
    const described = joined(words.value);
    if (!await copy(requestFor(described))) {
      tell('words-message', NO_COPY);
      return;
    }
    if (described !== state.copied) {
      picking.forget();
      Object.assign(state, { copied: described, pasted: '', chosen: [], place: 'steps' });
    }
    announce('Copied.');
    quiet();
    state.step = 2;
    if (inSteps()) toStep2();
    else save(); // it was left meanwhile
  });
  /** Show steps 2 and 3. On a computer, what stands beside them stays. */
  function toStep2() {
    save();
    arrange();
    draw();
    $('title-2').focus({ preventScroll: true });
    $('title-2').scrollIntoView({ block: 'nearest' });
  }

  let copiedFor = 0; // a timer, while Copy again says "Copied"
  onPress('copy-again', async () => {
    $('apps-message').textContent = '';
    if (!await copy(requestFor(state.copied))) {
      tell('apps-message', NO_COPY);
      return;
    }
    announce('Copied.');
    $('copy-again').textContent = 'Copied';
    clearTimeout(copiedFor);
    copiedFor = setTimeout(() => { $('copy-again').textContent = 'Copy again'; }, COPIED);
  });

  $('apps').append(...AI_APPS.map((one) => (IPHONE && one.app ? appLink(one) : websiteLink(one))));
  if (IPHONE) {
    const [first, second] = AI_APPS.filter(({ app }) => app).map(websiteLink);
    $('websites').append('No app? Use the website: ', first, ' or ', second, '.');
    $('websites').hidden = false;
  }
  // Back from the AI app, what comes next is step 3.
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && inSteps() && !COMPUTER.matches && state.step === 2) $('step-3').scrollIntoView();
  });

  /** Take what was pasted. It is never shown. */
  function take(pasted) {
    reading = null;
    const read = readPasted(pasted);
    if (read.problem) {
      tell('paste-message', PROBLEM[read.problem]);
      return;
    }
    speak.end();
    quiet();
    $('by-hand').hidden = true;
    // On a computer an answer can come before anything was copied.
    Object.assign(state, { copied: state.copied || joined(words.value), step: 2, pasted: endOf(pasted) });
    picking.accept(read, state.copied);
    go('pictures');
    if (read.partly) announce($('partly').textContent);
  }
  function pasteByHand() {
    reading = null;
    $('by-hand').hidden = false;
    $('paste-box').focus();
  }
  onPress('paste', () => {
    $('paste-message').textContent = '';
    if (!navigator.clipboard?.readText) {
      pasteByHand();
      return;
    }
    const mine = {};
    reading = mine;
    navigator.clipboard.readText().then(
      (pasted) => { if (reading === mine) take(pasted); },
      () => { if (reading === mine) pasteByHand(); },
    );
  });
  // The keyboard's own way of pasting works anywhere but in the description, which keeps what is pasted there.
  document.addEventListener('paste', (event) => {
    if (!inSteps() || $('step-3').matches('.closed') || event.target === words) return;
    const pasted = event.clipboardData?.getData('text/plain') ?? '';
    if (!pasted && event.target === $('paste-box')) return; // `input` sees to it
    event.preventDefault();
    take(pasted);
  });
  $('paste-box').addEventListener('input', () => {
    const { value } = $('paste-box');
    $('paste-box').value = '';
    if (value.trim().length >= TYPED) take(value); // some keyboards paste without saying so
  });
  onPress('no-code', () => {
    $('help').hidden = !$('help').hidden;
    $('no-code').setAttribute('aria-expanded', String(!$('help').hidden));
    if (!$('help').hidden) $('help').scrollIntoView({ block: 'nearest' });
  });

  // ---- The other controls ----

  function startAgain() {
    speak.end();
    reading = null;
    picking.forget();
    Object.assign(state, { step: 1, copied: '', pasted: '', chosen: [] });
    words.value = '';
    band = 0;
    quiet();
    for (const id of ['by-hand', 'help']) $(id).hidden = true;
    $('no-code').setAttribute('aria-expanded', 'false');
    isEmptied = true;
    go('steps');
    $('describe').scrollTop = 0;
  }
  for (const id of ['new-description', 'start-again']) onPress(id, startAgain);
  for (const id of ['close-describe', 'close-pick']) onPress(id, leave);
  onPress('close-pictures', closeScreen);
  onPress('see-pictures', () => go('pictures'));
  onPress('change-pictures', () => (COMPUTER.matches ? go('pictures') : closeScreen()));
  onPress('describe-privacy', () => {
    speak.end();
    reading = null; // an answer must not open the pictures over Privacy
    // The window may have turned meanwhile. This waits until the closing is done, as Back may close the steps too.
    openPrivacy($('describe-privacy'), () => queueMicrotask(refit));
  });
  onPress('design-myself', () => {
    leave();
    designMyself();
  });
  drawOpen($('describe-picture'), outlineOf(0), 'describe-clip');

  // A key held down on one button must not press the one that comes in its place.
  for (const id of ['describe', 'pictures', 'pick']) {
    $(id).addEventListener('keydown', (event) => { if (event.repeat && event.key === 'Enter' && event.target !== words) event.preventDefault(); });
  }

  // A phone's keyboard covers the lower part of the page. The screen with the fields ends above it, so that all of it can be reached.
  const seen = window.visualViewport;
  const aboveKeyboard = () => {
    const covered = innerHeight - seen.height * seen.scale > KEYBOARD;
    $('describe').style.height = covered ? `${seen.height}px` : '';
    $('describe').style.top = covered ? `${seen.offsetTop}px` : '';
  };
  for (const type of ['resize', 'scroll']) seen?.addEventListener(type, aboveKeyboard);

  // ---- What was kept ----

  words.value = state.copied;
  band = SAID.filter((most) => countLeft() <= most).length;
  const read = state.pasted ? readPasted(state.pasted) : { problem: 'empty' };
  if (read.problem) Object.assign(state, { pasted: '', chosen: [], place: 'steps' });
  else picking.restore(read, state.copied);
  if (!state.chosen.length && state.place === 'flakes') state.place = 'pictures';
  if (!isReached()) state.step = 1;
  drawHint();

  return { open, again, resume, leave, holds, drawHint };
}

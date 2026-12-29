// Describe: the person's own key, what the flake is about, the wait for Claude, and the flakes to pick from. All of it is
// kept in memory only, until the page closes. What Claude writes is only ever put on the page as plain text.
import { readAnswer } from './answer.js';
import { ask, needsKey } from './ask.js';
import { drawChoice, onChoice } from './choice.js';
import { LEVELS, compose } from './compose.js';
import { freshOutline, unfold } from './geometry.js';
import { drawOpen } from './pictures.js';
import { COMPUTER, appeared, closeScreen, onPress, openScreen, swapScreen } from './screens.js';
import { outlineOf } from './title.js';

const $ = (id) => document.getElementById(id);
const PRINTING = matchMedia('print');
const MOST = 200; // characters
const SAID = [40, 20, 10, -1]; // how many are left when that is spoken, the last being the first one too many
const PATIENCE = 3 * 60 * 1000; // ms to wait for an answer
const AIR = 4; // mm round a flake to pick, so that a smaller flake is shown as large as any other
const KEYBOARD = 100; // points. A window lower by more than this has the keyboard in it

const FITTING = 'Fitting them into flakes.';
const NOTHING = 'Nothing fits this style. Try another.';
const REFUSED = 'Claude did not accept this key. Check it, or make a new one.';
/** What is shown for each reason that `ask` can give, and those that only show here. Any other reason counts as `other`. */
const WHY = new Map(Object.entries({
  declined: "We can't make a snowflake from that. Try a person, a pet, a place or a favorite memory.",
  offline: "Can't reach Claude. Check your connection and try again.",
  busy: 'Claude is busy. Try again in a minute.',
  limit: 'Your Claude account is out of credit or has reached its limit. Check it in the Claude Console.',
  'turned-down': "Claude didn't take this. Check your credit and limit in the Claude Console.",
  'not-allowed': "Your key isn't allowed to do this. Check it in the Claude Console.",
  unusable: "Claude's answer can't be made into a flake. Try again, or change your words.",
  late: 'Claude took too long. Try again.',
  other: 'Something went wrong. Try again later.',
  key: REFUSED,
}));

const letters = Intl.Segmenter && new Intl.Segmenter();
/** How many characters a person would count. An emoji is one, whatever it is made of. */
const lengthOf = (text) => (letters ? [...letters.segment(text)] : [...text]).length;
const characters = (count) => `${count} character${count === 1 ? '' : 's'}`;
/** The names of the pictures in a flake, each once. */
const picturesIn = (flake) => [...new Set((flake?.parts ?? []).filter(({ picture }) => picture).map(({ name }) => name))];
const listed = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);

/**
 * `announce` says something to a screen reader, `forHand` turns words for a finger into words for what is used, `pick` opens
 * a design in the designer, `openPrivacy` opens Privacy over these screens, and `designMyself` opens the designer. Returns `open`,
 * for a button that starts to describe, `again`, for one that brings the flakes back, and `drawHint`, for when a mouse is used
 * after a finger or the other way round. Each gets the button, which has the focus again at the end.
 */
export function createDescribe({ announce, forHand, pick, openPrivacy, designMyself }) {
  let key = ''; // nowhere else, but in its field until Continue
  let style = 'natural';
  let request = null; // the one that is waited for: { control, timer }
  let answer = null; // the last good one: { words, pictures, leftOut, told, made }, where `made` has the flakes of each style so far, null for none
  let fitting = null; // the making of flakes that is going on
  let later = null; // what waits until Privacy no longer lies over the description. Leaving the description forgets it
  let band = 0; // how many of `SAID` are passed
  let closed = () => {};

  if (!needsKey) for (const e of document.querySelectorAll('[data-key]')) e.remove();
  const [words, field] = [$('words'), $('key-field')];
  const about = () => words.value.trim();
  const isOpen = (id) => !$(id).hidden;

  /** Show a message, and say it, also if it is the same again. */
  function tell(id, text) {
    $(id).textContent = text;
    announce(text);
  }

  // ---- Going between the screens ----

  const leaveKey = () => {
    field.value = '';
    $('key-message').textContent = '';
    closed();
  };
  const leaveDescription = () => {
    stop();
    fitting = null;
    $('describe-message').textContent = '';
    closed();
  };
  const askForKey = (message) => {
    swapScreen('key', leaveKey);
    if (message) tell('key-message', message);
  };

  function openDescription(back) {
    arrange(false);
    draw();
    openScreen('describe', back, leaveDescription);
  }
  function open(back, whenClosed = () => {}) {
    closed = whenClosed;
    if (needsKey && !key) {
      openScreen('key', back, leaveKey);
      return;
    }
    openDescription(back);
    if (answer && COMPUTER.matches) fit(false);
  }
  /** Bring the flakes back, as they were. */
  function again(back) {
    closed = () => {};
    openDescription(back);
    showFlakes(false);
  }

  /** Do this now, or when Privacy closes if that lies over the description. */
  function whenClear(act) {
    if ($('describe').inert) later = act;
    else act();
  }
  // Once the closing is done, as Back may close the description too.
  const showPrivacy = (id) => openPrivacy($(id), () => queueMicrotask(() => {
    const act = later;
    later = null;
    act?.();
  }));

  /**
   * On a computer the flakes stand beside the description, and on a phone on a screen of their own, `picking`. The style choices
   * are where the flakes are, or else with the description.
   */
  function arrange(picking) {
    const wide = COMPUTER.matches;
    const put = (id, home) => { if ($(id).parentNode !== home) home.prepend($(id)); };
    put('styles', $(picking ? 'pick-styles' : 'describe-styles'));
    put('pick-title', wide ? $('choices') : $('close-pick').parentNode);
    if (wide !== $('describe').contains($('choices'))) $(wide ? 'describe' : 'pick').append($('choices'));
    $('choices').hidden = !answer;
    $('describe-picture').toggleAttribute('hidden', Boolean(answer));
  }

  function openFlakes() {
    arrange(true);
    drawFlakes();
    // See your flakes is not there if the words have changed since.
    openScreen('pick', $($('see-flakes').hidden ? 'describe-heading' : 'see-flakes'), () => {
      arrange(false);
      draw();
    });
  }
  /** Show the flakes, and make those that are missing. `aloud`: they are news. */
  function showFlakes(aloud) {
    if (!COMPUTER.matches) openFlakes();
    else {
      arrange(false);
      drawFlakes();
      if (!$('describe').inert) $('pick-title').focus({ preventScroll: true });
    }
    fit(aloud);
  }

  /** The window has changed between a phone's and a computer's. */
  function refit() {
    if (PRINTING.matches || !isOpen('describe')) return;
    const focused = document.activeElement;
    const inFlakes = $('choices').contains(focused);
    if (COMPUTER.matches && isOpen('pick')) closeScreen();
    arrange(false);
    draw();
    if (answer) drawFlakes();
    if (COMPUTER.matches && answer) fit(false);
    else if (inFlakes && !request) openFlakes(); // the wait is with the description, and only Privacy may lie over that
    if (document.activeElement === focused || $('describe').inert) return;
    (focused.isConnected && focused.getClientRects().length ? focused : $(answer && COMPUTER.matches ? 'pick-title' : 'describe-heading')).focus({ preventScroll: true });
  }
  for (const query of [COMPUTER, PRINTING]) query.addEventListener('change', refit);

  // ---- The description ----

  function draw() {
    const left = MOST - lengthOf(about());
    $('words-left').textContent = left < 0 ? `${characters(-left)} too long. Pick the one or two things that matter most.`
      : left <= SAID[0] ? `${characters(left)} left` : '';
    $('words-left').classList.toggle('too-long', left < 0);
    $('design-it').setAttribute('aria-disabled', String(left < 0));
    words.readOnly = Boolean(request);
    $('design-it').hidden = Boolean(request);
    for (const id of ['wait', 'stop-asking']) $(id).hidden = !request;
    $('see-flakes').hidden = COMPUTER.matches || Boolean(request) || about() !== answer?.words;
    if (needsKey) $('remove-key').hidden = !key;
    return left;
  }

  words.addEventListener('input', () => {
    $('describe-message').textContent = '';
    const left = draw();
    const before = band;
    band = SAID.filter((most) => left <= most).length;
    if (band > before) announce($('words-left').textContent);
  });

  /** End the request, if there is one, and take no answer to it any more. */
  function stop() {
    later = null;
    if (!request) return;
    clearTimeout(request.timer);
    request.control.abort();
    request = null;
    draw();
  }

  function fail(why) {
    stop();
    appeared(); // Design it is where Stop was
    if (why === 'key') {
      key = '';
      draw();
      whenClear(() => askForKey(REFUSED));
      return;
    }
    tell('describe-message', WHY.get(why) ?? WHY.get('other'));
    if (!$('describe').inert) $('design-it').focus({ preventScroll: true });
  }

  async function design() {
    const left = draw();
    if (left < 0) {
      announce($('words-left').textContent);
      return;
    }
    if (!about()) {
      tell('describe-message', 'Write something first.');
      return;
    }
    if (needsKey && !key) {
      askForKey();
      return;
    }
    const mine = { control: new AbortController(), timer: setTimeout(() => fail('late'), PATIENCE) };
    const described = about();
    request = mine;
    $('describe-message').textContent = '';
    draw();
    $('stop-asking').focus({ preventScroll: true });
    $('stop-asking').scrollIntoView({ block: 'nearest' });
    appeared({ byPress: true });
    announce($('wait').textContent.trim());
    let why = null;
    let found = null;
    try {
      found = readAnswer(await ask(described, key, mine.control.signal));
      why = found.declined ? 'declined' : found.pictures.length ? null : 'unusable';
    } catch (error) {
      why = error?.message; // which is only looked up, and never shown
    }
    if (request !== mine) return;
    if (!found || why) {
      fail(why);
      return;
    }
    stop();
    answer = { words: described, pictures: found.pictures, leftOut: found.leftOut, told: false, made: {} };
    draw();
    if (COMPUTER.matches) showFlakes(true);
    else fit(true);
    whenClear(() => { if (!COMPUTER.matches) openFlakes(); }); // the window may have turned by then
    appeared(); // and nobody pressed for them just now
  }

  // ---- The flakes ----

  function chooseStyle(name) {
    if (name === style) return;
    style = name;
    drawChoice('styles', style, style);
    fitting = null;
    if (!answer || !(COMPUTER.matches || isOpen('pick'))) return;
    drawFlakes();
    fit(true);
  }

  const flakesNow = () => answer.made[style] ??= [];

  function drawFlake(i) {
    const place = $('flakes').children[i];
    const flake = flakesNow()[i];
    const text = (tag, words) => Object.assign(document.createElement(tag), { textContent: words });
    if (flake === null) {
      place.replaceChildren(text('p', `Nothing fits ${LEVELS[i]} in this style.`));
      return;
    }
    const names = picturesIn(flake);
    const frame = document.createElement(flake ? 'button' : 'div');
    const picture = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const outline = flake ? flake.design.outline : freshOutline();
    const far = Math.max(...unfold(outline).flat(2).map(Math.abs)) + AIR;
    for (const [name, value] of [['class', 'white'], ['viewBox', `${-far} ${-far} ${2 * far} ${2 * far}`], ['aria-hidden', 'true']]) picture.setAttribute(name, value);
    drawOpen(picture, outline, `choice-${i}`);
    frame.append(picture, text('b', LEVELS[i]));
    if (flake) {
      frame.type = 'button';
      frame.setAttribute('aria-label', `${LEVELS[i]}: ${listed(names)}`);
      frame.append(text('span', listed(names)));
    } else frame.className = 'uncut-yet';
    place.replaceChildren(frame);
  }

  /** The words round the flakes. */
  function drawHint() {
    if (!answer) return;
    const made = flakesNow();
    const isDone = made.length === LEVELS.length;
    const none = isDone && !made.some(Boolean);
    $('flakes').hidden = none;
    $('nothing').hidden = !none;
    $('pick-hint').textContent = isDone ? forHand('Tap the one you like') : FITTING;
    $('pick-hint').hidden = none;
    $('left-out').textContent = answer.leftOut;
  }
  function drawFlakes() {
    LEVELS.forEach((_, i) => drawFlake(i));
    drawHint();
  }

  /** Make the flakes of this style that are not made yet, one after another. The page can be used meanwhile. */
  async function fit(aloud) {
    const mine = {};
    fitting = mine;
    const { pictures } = answer;
    const made = flakesNow();
    const isNew = made.length < LEVELS.length;
    if (isNew) announce(FITTING);
    const rest = async () => {
      await new Promise((done) => { setTimeout(done); });
      if (fitting !== mine) throw new Error('stopped');
    };
    while (made.length < LEVELS.length) {
      const flake = await compose({ pictures, style, level: LEVELS[made.length], used: made.flatMap(picturesIn), rest }).catch(() => null);
      if (fitting !== mine) return;
      made.push(flake);
      drawFlake(made.length - 1);
      drawHint();
    }
    fitting = null;
    if (!aloud && !isNew) return;
    const count = made.filter(Boolean).length;
    announce([count ? `${count} flake${count === 1 ? '' : 's'}. Pick one.` : NOTHING, answer.told ? '' : answer.leftOut].join(' ').trim());
    answer.told = true;
  }

  onPress('flakes', ({ target }) => {
    const button = target.closest('button');
    if (!button) return;
    const { design: chosen } = flakesNow()[[...$('flakes').children].indexOf(button.parentNode)];
    if (isOpen('pick')) closeScreen();
    closeScreen();
    pick(chosen);
  });

  // ---- The controls ----

  drawChoice('styles', style, style);
  onChoice('styles', chooseStyle, onPress);
  onPress('design-it', design);
  onPress('stop-asking', () => {
    stop();
    $('design-it').focus({ preventScroll: true });
    appeared({ byPress: true });
  });
  onPress('see-flakes', () => showFlakes(false));
  onPress('describe-privacy', () => showPrivacy('describe-privacy'));
  for (const id of ['close-describe', 'close-pick']) onPress(id, closeScreen);
  drawOpen($('wait').querySelector('svg'), outlineOf(1), 'wait-clip');
  drawOpen($('describe-picture'), outlineOf(0), 'describe-clip');

  if (needsKey) {
    onPress('continue', () => {
      if (!field.value.trim()) {
        tell('key-message', 'Paste your key first.');
        return;
      }
      key = field.value.trim();
      arrange(false);
      draw();
      swapScreen('describe', leaveDescription);
      if (answer && COMPUTER.matches) {
        drawFlakes();
        fit(false);
      }
    });
    field.addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.isComposing) $('continue').click(); });
    field.addEventListener('input', () => { $('key-message').textContent = ''; });
    onPress('remove-key', () => {
      key = '';
      askForKey('Your key is removed.');
    });
    onPress('to-get-key', () => openScreen('get-key', $('to-get-key')));
    onPress('key-privacy', () => showPrivacy('key-privacy'));
    onPress('design-myself', () => {
      closeScreen();
      designMyself();
    });
    for (const id of ['close-key', 'close-get-key']) onPress(id, closeScreen);
  }

  // A key held down on one button must not press the one that comes in its place.
  for (const id of ['key', 'describe', 'pick']) {
    $(id)?.addEventListener('keydown', (event) => { if (event.repeat && event.key === 'Enter' && event.target !== words) event.preventDefault(); });
  }

  // Leaving the page forgets the key, also if the browser keeps the page to come back to.
  addEventListener('pagehide', () => {
    key = '';
    if (field) field.value = '';
    stop();
    draw();
  });

  // A phone's keyboard covers the lower part of the page. The screens with a field end above it, so that all of them can be reached.
  const seen = window.visualViewport;
  const aboveKeyboard = () => {
    const covered = innerHeight - seen.height * seen.scale > KEYBOARD;
    for (const id of ['key', 'describe']) {
      if (!$(id)) continue;
      $(id).style.height = covered ? `${seen.height}px` : '';
      $(id).style.top = covered ? `${seen.offsetTop}px` : '';
    }
  };
  for (const type of ['resize', 'scroll']) seen?.addEventListener(type, aboveKeyboard);

  return { open, again, drawHint };
}

// What is open: the title at the bottom, the designer over it, and over or beside the drawing a screen, a menu or a
// sheet. It decides what is out of reach meanwhile, where focus goes, and what the Back button does.
const $ = (id) => document.getElementById(id);
export const SECOND_TAP = 300; // ms
/** Room for the whole flake with the tools beside it, and for the flakes to pick beside the description. */
export const COMPUTER = matchMedia('(min-width: 1000px) and (min-height: 600px)');
const LOST = 1000; // ms to wait for the browser to go back, before taking it that it will not

const open = []; // the lowest first: { id, back, closed, beside }
const under = () => $(open.at(-1)?.id ?? 'title');

/** Whether anything is open on top of the title or the designer. */
export const isOpen = () => open.some(({ id }) => id !== 'app');
/** Whether the designer is open. */
export const inDesigner = () => open[0]?.id === 'app';
/** Whether the drawing is out of reach. */
export const isCovered = () => !inDesigner() || open.slice(1).some(({ beside }) => !beside);

/**
 * Show a layer, or hide it. The designer is never hidden, only covered by the title, so that its drawing area keeps its size.
 * The title is hidden under anything else, which also stops what moves on it.
 */
function show(id, on) {
  if (id === 'app') $('app').inert = !on;
  else $(id).hidden = !on;
  $('title').hidden = open.length > 0;
}

/**
 * Show a screen, or the designer. When it closes, `closed` is called and then `back` gets the focus, or the flake if `back` is gone. With
 * `beside`, what was there can still be used. The focus goes to the heading or first button, or to the place `at`, which comes into view.
 */
export function openScreen(id, back, closed = () => {}, { beside = false, at } = {}) {
  under().inert = !beside;
  open.push({ id, back, closed, beside });
  enter(id, at);
  settle();
}

function enter(id, at) {
  show(id, true);
  $(id).scrollTop = 0;
  at?.scrollIntoView();
  (at ?? $(id).querySelector('#home, #demo-next, #toy, #stop-fall, #keep-flake, h2[tabindex], [aria-checked="true"]')).focus({ preventScroll: true });
  appeared({ byPress: true });
}

/** Put a screen in the place of the one on top, with no step of its own for Back. `back` gets the focus when it closes, or else what would have. */
export function swapScreen(id, closed, back) {
  const top = open.at(-1);
  show(top.id, false);
  top.closed();
  Object.assign(top, { id, closed, back: back ?? top.back });
  enter(id);
}

function hide() {
  const { id, back, closed } = open.pop();
  show(id, false);
  under().inert = false;
  closed();
  // The window may have changed size since, and the button gone with it.
  (back.getClientRects().length ? back : $('stage')).focus({ preventScroll: true });
  appeared({ byPress: true });
}

/** Close the screen on top. */
export function closeScreen() {
  hide();
  settle();
}

// ---- Back ----
// Each open screen has a step of its own in the browser's history, which Back takes away. In a frame,
// history may throw or do nothing, and then only the buttons close a screen.

let going = null; // a timer, while on the way back past the steps of screens that a button closed

/** Give each open screen its step, and take away those left over, unless the browser has just failed to do that. */
function settle(goBack = true) {
  if (going) return;
  try {
    const steps = history.state?.screens ?? 0;
    if (steps > open.length && goBack) {
      history.go(open.length - steps);
      going = setTimeout(() => {
        going = null;
        settle(false);
      }, LOST);
    }
    for (let i = steps; i < open.length; i++) history.pushState({ screens: i + 1 }, '');
  } catch { /* no history here */ }
}

addEventListener('popstate', ({ state }) => {
  if (going) {
    clearTimeout(going);
    going = null;
  } else {
    pressed = null;
    while (open.length > (state?.screens ?? 0)) hide();
  }
  settle();
});

// After a reload only the title is open, but the browser remembers the step.
try {
  if (history.state) history.replaceState(null, '');
} catch { /* no history here */ }

// ---- Keys ----

/** Whether an arrow key is meant for the page. With one of these held, it is a shortcut of the browser, such as Back. */
export const isArrow = (event) => event.key.startsWith('Arrow') && !(event.altKey || event.ctrlKey || event.metaKey);

// ---- Double taps ----

const NEAR = 30; // points. Both halves of a double tap are within this of each other
let since = -Infinity;
let pressed = null; // where the page was last pressed, unless a key or Back came after
let from = null; // the press that brought the new buttons, where only the very next one, near it, is its second half
let dropped = false; // whether the press that is down is a second half. Then so is all that follows from it, however long it is held
for (const type of ['pointerdown', 'mousedown', 'click']) {
  document.addEventListener(type, (event) => {
    const { clientX, clientY, detail, isPrimary, timeStamp } = event;
    const byHand = detail || type !== 'click'; // and not by a key or a screen reader
    const near = from && Math.hypot(clientX - from[0], clientY - from[1]) <= NEAR;
    const second = near && timeStamp - since <= SECOND_TAP;
    if (type === 'pointerdown' && isPrimary) dropped = second;
    if (from && !near && !dropped && (type === 'click' || isPrimary)) since = -Infinity; // a press elsewhere, or a stroke, comes between
    if (byHand && (second || (dropped && type !== 'pointerdown'))) {
      // It must not reach what has no guard of its own, such as the drawing.
      event.stopImmediatePropagation();
      event.preventDefault();
      if (type === 'click') dropped = false;
      return;
    }
    if (type === 'click') pressed = byHand ? [clientX, clientY] : null;
  }, true);
}
addEventListener('keydown', () => { pressed = null; }, true);

/**
 * Call this when buttons appear where others were. `byPress`: at once, on a press, so that a press elsewhere is
 * meant. If a key or Back did it instead, there is no second half to wait for.
 */
export const appeared = ({ byPress = false } = {}) => {
  from = byPress ? pressed : null;
  since = byPress && !from ? -Infinity : performance.now();
};

/** Press a button that may just have appeared. The second half of a double tap on the one before it does not count. */
export const onPress = (id, action) => $(id).addEventListener('click', (event) => {
  // Keys and screen readers press without a pointer, which `detail` tells.
  if (!event.detail || event.timeStamp - since > SECOND_TAP) action(event);
});

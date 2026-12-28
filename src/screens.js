// What opens over the drawing or beside it, such as a screen, a menu or a sheet: what is out of reach meanwhile, where
// focus goes, and the Back button.
const $ = (id) => document.getElementById(id);
export const SECOND_TAP = 300; // ms
const LOST = 1000; // ms to wait for the browser to go back, before taking it that it will not

const open = []; // the lowest first: { id, back, closed, beside }
const under = () => $(open.at(-1)?.id ?? 'app');

export const isOpen = () => open.length > 0;
/** Whether the drawing is out of reach. */
export const isCovered = () => open.some(({ beside }) => !beside);

/**
 * Show a screen. When it closes, `closed` is called and then `back` gets the focus, or the flake if `back` is gone. With `beside`, what was there
 * can still be used.
 */
export function openScreen(id, back, closed = () => {}, { beside = false } = {}) {
  under().inert = !beside;
  open.push({ id, back, closed, beside });
  $(id).hidden = false;
  $(id).querySelector('h2[tabindex], [aria-checked="true"]').focus({ preventScroll: true });
  appeared({ byPress: beside });
  settle();
}

function hide() {
  const { id, back, closed } = open.pop();
  $(id).hidden = true;
  under().inert = false;
  closed();
  // The window may have changed size since, and the button gone with it.
  (back.getClientRects().length ? back : $('stage')).focus({ preventScroll: true });
  appeared();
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
  } else while (open.length > (state?.screens ?? 0)) hide();
  settle();
});

// After a reload every screen is closed, but the browser remembers the step.
try {
  if (history.state) history.replaceState(null, '');
} catch { /* no history here */ }

// ---- Keys ----

/** Whether an arrow key is meant for the page. With one of these held, it is a shortcut of the browser, such as Back. */
export const isArrow = (event) => event.key.startsWith('Arrow') && !(event.altKey || event.ctrlKey || event.metaKey);

// ---- Double taps ----

const NEAR = 30; // points. Both halves of a double tap are within this of each other
let since = -Infinity;
let pressed = null; // where the page was last pressed
let from = null; // the press that brought the new buttons, where only the very next one, near it, is its second half
document.addEventListener('click', ({ clientX, clientY }) => {
  pressed = [clientX, clientY];
  if (from && Math.hypot(clientX - from[0], clientY - from[1]) > NEAR) since = -Infinity;
}, true);

/** Call this when buttons appear where others were. `byPress`: at once, on a press, so that a press elsewhere is meant. */
export const appeared = ({ byPress = false } = {}) => {
  since = performance.now();
  from = byPress ? pressed : null;
};

/** Press a button that may just have appeared. The second half of a double tap on the one before it does not count. */
export const onPress = (id, action) => $(id).addEventListener('click', (event) => {
  // Keys and screen readers press without a pointer, which `detail` tells.
  if (!event.detail || event.timeStamp - since > SECOND_TAP) action(event);
});

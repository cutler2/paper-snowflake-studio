// The screens that open over the drawing: what is out of reach meanwhile, where focus goes, and the Back button.
const $ = (id) => document.getElementById(id);
const SECOND_TAP = 300; // ms
const LOST = 1000; // ms to wait for the browser to go back, before taking it that it will not

const open = []; // the lowest first: { id, back, closed }
const under = () => $(open.at(-1)?.id ?? 'app');

export const isOpen = () => open.length > 0;

/** Show a screen. `back` gets the focus when it closes, and then `closed` is called. */
export function openScreen(id, back, closed = () => {}) {
  under().inert = true;
  open.push({ id, back, closed });
  $(id).hidden = false;
  $(id).querySelector('h2').focus();
  appeared();
  settle();
}

function hide() {
  const { id, back, closed } = open.pop();
  $(id).hidden = true;
  under().inert = false;
  back.focus({ preventScroll: true });
  appeared();
  closed();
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

// ---- Double taps ----

let since = -Infinity;
/** Call this when buttons appear where others were. */
export const appeared = () => { since = performance.now(); };

/** Press a button that may just have appeared. The second half of a double tap on the one before it does not count. */
export const onPress = (id, action) => $(id).addEventListener('click', (event) => {
  // Keys and screen readers press without a pointer, which `detail` tells.
  if (!event.detail || event.timeStamp - since > SECOND_TAP) action(event);
});

// One choice of several buttons, by a press or with the arrow keys.
import { isArrow } from './screens.js';

const $ = (id) => document.getElementById(id);

/** `press` says how a press is heard, as `onPress` in `screens.js` does. */
export function onChoice(id, choose, press) {
  press(id, (event) => {
    const button = event.target.closest('button');
    if (button) choose(button.value);
  });
  $(id).addEventListener('keydown', (event) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!by || !isArrow(event)) return;
    event.preventDefault();
    const all = [...$(id).children];
    const next = all.at((all.indexOf(event.target) + by) % all.length);
    choose(next.value);
    next.focus({ preventScroll: true });
  });
}

/** Show which is chosen, and which Tab goes to. */
export function drawChoice(id, chosen, stop) {
  for (const button of $(id).children) {
    button.setAttribute('aria-checked', String(button.value === chosen));
    button.tabIndex = button.value === stop ? 0 : -1;
  }
}

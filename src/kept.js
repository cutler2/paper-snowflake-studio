// What Describe keeps for a reload, in this tab only: the copied words, where the person was, the pasted answer, the selection
// and the style. Where there is no storage, it does without.
const KEPT = 'paper-snowflake-studio describe';

const isText = (value) => typeof value === 'string';
const SOUND = {
  open: (value) => typeof value === 'boolean',
  place: (value) => ['steps', 'pictures', 'flakes'].includes(value),
  step: (value) => value === 1 || value === 2,
  copied: isText,
  pasted: isText,
  chosen: (value) => Array.isArray(value) && value.every((i) => Number.isInteger(i) && i >= 0),
  style: (value) => ['geometric', 'natural', 'crystal'].includes(value),
};

/** What was saved, or null if there is nothing, or anything odd. */
export function load() {
  try {
    const state = JSON.parse(sessionStorage.getItem(KEPT));
    return state && Object.entries(SOUND).every(([name, isSound]) => isSound(state[name])) ? state : null;
  } catch {
    return null;
  }
}

export function save(state) {
  try {
    sessionStorage.setItem(KEPT, JSON.stringify(state));
  } catch { /* no storage here, or no room */ }
}

export function forget() {
  try {
    sessionStorage.removeItem(KEPT);
  } catch { /* nothing was kept */ }
}

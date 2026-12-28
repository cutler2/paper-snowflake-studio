// The demo: one easy cut that waits on the first flake of each device, ready to be made.

/** From the crease that is in the middle and back to it, in mm on the wedge. */
export const DEMO_CUT = [[44, 0], [58, 13], [74, 0]];

export const SEEN = 'paper-snowflake-studio demo seen'; // the one thing the page stores
let asked = false;

/** Whether the designer has never been opened on this device. Asking counts as opening it, so only the first answer is yes. */
export function isFirstTime() {
  if (asked) return false;
  asked = true;
  try {
    if (localStorage.getItem(SEEN)) return false;
    localStorage.setItem(SEEN, 'yes');
  } catch { /* no storage here, or it is full. Then the demo plays once for each time the page loads. */ }
  return true;
}

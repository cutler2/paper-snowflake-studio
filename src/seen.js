// Whether the demo has been played on this device, which is the one thing the page stores beyond its tab.
export const SEEN = 'paper-snowflake-studio demo seen';

let asked = false;
/** Whether the demo has never been played on this device. */
export function isNew() {
  try {
    return !asked && !localStorage.getItem(SEEN);
  } catch {
    return !asked; // no storage here. Then it plays once for each time the page loads
  }
}
export function markSeen() {
  asked = true;
  try {
    localStorage.setItem(SEEN, 'yes');
  } catch { /* the same */ }
}

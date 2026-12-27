// What the browser tests share about flakes on the screen.
import { sidesOf, worstGap } from './fold-checker.mjs';

export const PHONES = [[390, 664], [375, 548], [360, 560], [360, 640], [412, 750]];
export const phone = ([width, height], more) => ({ viewport: { width, height }, ...more });

/** The furthest two flakes are apart, in mm. */
export function apart(a, b) {
  const [p, q] = [a, b].map((loops) => loops.flatMap((loop) => sidesOf(loop)));
  return Math.max(worstGap(p, q), worstGap(q, p));
}

/** Points on the page for each mm. */
export async function scaleOf(app) {
  const [a, b] = await Promise.all([[0, 0], [100, 0]].map(app.place));
  return Math.hypot(a[0] - b[0], a[1] - b[1]) / 100;
}

/** Do something that must be refused with these words, and leave everything as it was. */
export async function refused(assert, app, text, act) {
  const before = await app.design();
  await act();
  assert.equal(await app.message(), text);
  assert.equal(await app.design(), before, text);
}

// What the browser tests share about flakes on the screen.
import assert from 'node:assert/strict';
import { newDesign } from '../src/rules.js';
import { score } from '../src/score.js';
import { cutStroke } from '../src/strokes.js';
import { open } from './browser.mjs';
import { mirror, smallStroke, turn } from './drawing.mjs';
import { sidesOf, worstGap } from './fold-checker.mjs';
import { seeded } from './support.mjs';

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
export async function refused(app, text, act) {
  const before = await app.design();
  await act();
  assert.equal(await app.message(), text);
  assert.equal(await app.design(), before, text);
}

/** A tooth with two points, 6.5 mm wide, on the first crease or, turned over, on the next. Twelve fit without touching. */
const tooth = (from, i) => {
  const line = [[from, 0], [from + 1.5, 5], [from + 3.2, 3.6], [from + 5, 5.5], [from + 6.5, 0]];
  return i % 2 ? turn(mirror(line), 30) : line;
};

/** An Expert flake, drawn by touch: `teeth` separate cuts, then `more` strokes anywhere that leave at least `cuts`, so that edges turn frilly. */
export async function expert({ teeth = 12, more = 0, cuts = 10, ...options } = {}) {
  const app = await open(options);
  const scale = await scaleOf(app);
  const drawn = Array.from({ length: teeth }, (_, i) => tooth(24 + 5.3 * i, i));
  let design = drawn.reduce((d, stroke) => cutStroke(d, stroke, scale).design, newDesign());
  const random = seeded(4);
  while (drawn.length < teeth + more) {
    const stroke = smallStroke(random);
    // Only the two panels of the close-up can be drawn on.
    if (stroke.some(([x, y]) => Math.abs(Math.atan2(y, x)) > 0.6)) continue;
    const result = cutStroke(design, stroke, scale);
    if (!result.ok || score(result.design.outline).cuts < cuts) continue;
    design = result.design;
    drawn.push(stroke);
  }
  for (const stroke of drawn) {
    await app.cut(stroke, { steps: 2 });
    assert.deepEqual([await app.message(), await app.page.isVisible('#over')], ['', false]);
  }
  const { cuts: count, label } = score(design.outline);
  assert.deepEqual([await app.count(), (await app.scale()).label], [count, label]);
  assert.equal(label, 'Expert');
  return app;
}

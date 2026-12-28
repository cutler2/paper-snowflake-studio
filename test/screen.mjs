// What the browser tests share about flakes on the screen.
import assert from 'node:assert/strict';
import { newDesign } from '../src/rules.js';
import { score } from '../src/score.js';
import { cutStroke } from '../src/strokes.js';
import { open } from './browser.mjs';
import { mirror, smallStroke, turn } from './drawing.mjs';
import { inside, nearest, sidesOf, worstGap } from './fold-checker.mjs';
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

/** The tinted paper in every panel, as loops on the flake. */
export async function tinted(app) {
  const falls = await app.copies('main', 'fall');
  const m = await app.page.evaluate(() => { const { a, b, c, d, e, f } = document.querySelector('#main .paper').getScreenCTM().inverse(); return [a, b, c, d, e, f]; });
  return falls.map((loop) => loop.map(([x, y]) => [m[0] * x + m[2] * y + m[4], -(m[1] * x + m[3] * y + m[5])]));
}
export const covers = (loops, p) => loops.some((loop) => inside(p, [loop]));

/** Tap Cut, or another button that cuts, and hold the paper that goes to the tint, place by place. Returns how many places went. */
export async function cutTinted(app, button = 'cut') {
  const [old, tint, count] = [await app.flake(), await tinted(app), await app.count()];
  const near = nearest(tint.flatMap((loop) => sidesOf(loop)));
  await app.page.tap(`#${button}`);
  assert.equal(await app.count(), count + 1, await app.message());
  const flake = await app.flake();
  let gone = 0;
  for (let x = -98; x < 98; x += 1.7) {
    for (let y = -98; y < 98; y += 1.7) {
      if (near([x, y]) < 0.1 || !inside([x, y], old)) continue;
      const cut = !inside([x, y], flake);
      gone += cut;
      assert.equal(cut, covers(tint, [x, y]), `at ${x}, ${y}`);
    }
  }
  return gone;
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

/** An Expert flake, drawn by touch: `teeth` separate cuts, then `more` strokes anywhere that leave at least `cuts`, so that edges turn frilly. None goes to a place that is `spared`. */
export async function expert({ teeth = 12, more = 0, cuts = 10, spared = () => false, ...options } = {}) {
  const app = await open(options);
  const scale = await scaleOf(app);
  const drawn = Array.from({ length: teeth }, (_, i) => tooth(24 + 5.3 * i, i)).filter((stroke) => !stroke.some(spared));
  let design = drawn.reduce((d, stroke) => cutStroke(d, stroke, scale).design, newDesign());
  const random = seeded(4);
  const strokes = drawn.length + more;
  while (drawn.length < strokes) {
    const stroke = smallStroke(random);
    // Only the two panels of the close-up can be drawn on.
    if (stroke.some(([x, y]) => Math.abs(Math.atan2(y, x)) > 0.6 || spared([x, y]))) continue;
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

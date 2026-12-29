// What the browser tests share about flakes on the screen.
import assert from 'node:assert/strict';
import { newDesign } from '../src/rules.js';
import { score } from '../src/score.js';
import { cutStroke } from '../src/strokes.js';
import { openClose } from './browser.mjs';
import { mirror, smallStroke, turn } from './drawing.mjs';
import { inside, nearest, sidesOf, worstGap } from './fold-checker.mjs';
import { seeded } from './support.mjs';

export const PHONES = [[390, 664], [375, 548], [360, 560], [360, 640], [412, 750]];
export const phone = ([width, height], more) => ({ viewport: { width, height }, ...more });
export const COMPUTERS = [[1280, 720], [1024, 768], [1000, 600]];
export const computer = ([width, height] = COMPUTERS[0], more) => ({ viewport: { width, height }, mouse: true, hasTouch: false, isMobile: false, ...more });

/** Every message the line under the flake can hold. */
export const CODES = ['off-paper', 'centre', 'tiny-middle', 'near-tip', 'joins', 'bridge', 'small', 'crosses', 'meets', 'most-lines', 'shape-off', 'shape-centre', 'shape-none', 'smallest', 'largest', 'as-tight', 'no-line', 'tidied', 'folded', 'left-paper', 'moved', 'too-many-lines', 'too-tight'];

/** A stroke beside the paper and beside the button in the corner, in the close-up on any phone. */
export const OFF_PAPER = [[100, -25], [92, -34]];

/** Problems with the page as it stands. */
export const faults = (page) => page.evaluate(() => {
  const found = [];
  const root = document.documentElement;
  if (root.scrollWidth > innerWidth || root.scrollHeight > innerHeight) found.push('the page scrolls');
  if (document.getElementById('app').getBoundingClientRect().height !== innerHeight) found.push('the page is not as tall as the screen');
  const shown = (e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible';
  const covered = !document.getElementById('over').hidden;
  const screen = [...document.querySelectorAll('.screen:not([hidden])')].at(-1);
  const all = [...document.querySelectorAll(!document.getElementById('ask').hidden ? '#ask :is(h2, button)' : screen ? `#${screen.id} :is(h2, h3, p, button, a, #flake, li > svg, #hearts, #award)` : covered ? '#over button, #over h2, #over p' : '#app h2, #level, #app button, #area, #message, #hint, #keys, #folded > *')].filter((e) => shown(e) && !e.matches('.unseen'));
  const boxes = all.map((e) => {
    // Words are as large as their letters, not the box they are in.
    const range = document.createRange();
    range.selectNodeContents(e);
    return { e, name: e.id || e.textContent.trim() || e.value || e.tagName, b: (e.matches('p, h2') ? range : e).getBoundingClientRect() };
  }).filter(({ b }) => b.width);
  // The tabs slide in a strip that cuts them off.
  const strip = document.getElementById('sets').getBoundingClientRect();
  for (const box of boxes) {
    if (!box.e.closest('#sets')) continue;
    if (box.b.width < 44 || box.b.height < 44) found.push(`${box.name} is ${box.b.width} by ${box.b.height}`);
    const [left, right] = [Math.max(box.b.left, strip.left), Math.min(box.b.right, strip.right)];
    box.cut = right - left < box.b.width - 0.5;
    box.b = { left, right, top: box.b.top, bottom: box.b.bottom, width: Math.max(0, right - left), height: box.b.height };
  }
  boxes.forEach(({ e, name, b, cut }, i) => {
    if (cut && !b.width) return;
    if (b.left < 0 || b.top < 0 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5) found.push(`${name} is off the screen`);
    if (e.matches('button, #feedback a') && !cut && (b.width < 44 || b.height < 44)) found.push(`${name} is ${b.width} by ${b.height}`);
    if (e.matches('button, #feedback a') && e.scrollWidth > e.clientWidth + 1) found.push(`${name} is clipped`);
    for (const other of boxes.slice(i + 1)) {
      if (e.id === 'area' && document.getElementById('area').contains(other.e)) continue;
      const o = other.b;
      if (e.id === 'flake' && other.e.id === 'show-folded') { // both are round, and it stands in the corner of the other's box
        const ring = e.querySelector('.ring').getBoundingClientRect();
        const far = Math.hypot(...[ring, o].map((r) => [r.left + r.width / 2, r.top + r.height / 2]).reduce((p, q) => [p[0] - q[0], p[1] - q[1]]));
        if (far < (ring.width + o.width) / 2) found.push(`${other.name} overlaps the pale circle`);
        continue;
      }
      if (Math.min(b.right, o.right) - Math.max(b.left, o.left) > 0.5 && Math.min(b.bottom, o.bottom) - Math.max(b.top, o.top) > 0.5) found.push(`${name} overlaps ${other.name}`);
    }
  });
  return found;
});
/** The buttons in reach that have the dark fill. */
export const filled = (page) => page.evaluate(() => {
  const top = document.getElementById('over').hidden ? document : document.getElementById('over');
  return [...top.querySelectorAll('button')].filter((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible' && !e.closest('[inert]') && getComputedStyle(e).backgroundColor === 'rgb(27, 90, 135)').map((e) => e.id);
});
/** Whether the key guide fits its place. */
export const hasRoom = (page) => page.evaluate(() => { const [k, n] = ['keys', 'notes'].map((id) => document.getElementById(id)); return k.scrollHeight <= n.clientHeight && k.scrollWidth <= k.clientWidth; });

/** What can be used, 'title' or 'designer', and whether the title is hidden. */
export const where = (page) => page.evaluate(() => [document.getElementById('app').inert ? 'title' : 'designer', document.getElementById('title').hidden]);
export const DESIGN = ['designer', true];
export const isTitle = async (page) => (await where(page)).join() === 'title,false';
export const back = async (page) => {
  await page.evaluate(() => history.back());
  await page.waitForTimeout(350);
};

/**
 * Just after New flake, in the designer: nothing brings back a cut, a line or a shape, by button or by key. The first cut then has its own Undo
 * and Redo, which stop at the uncut paper.
 */
export async function startsAfresh(app) {
  const { page } = app;
  const uncut = async (what) => assert.deepEqual([await app.count(), (await app.flake()).length, await app.level(), await app.ink(), await app.dots(), await page.isVisible('#shape-sheet [aria-checked=true][value=heart]')], [0, 1, null, '', [], false], what);
  const keys = async (...all) => { for (const key of all) await page.keyboard.press(key); await app.settle(); };
  assert.deepEqual([await where(page), await app.can('undo'), await app.can('redo'), await page.isVisible('#steps')], [DESIGN, false, false, false]);
  await uncut('at first');
  for (const key of ['Control+z', 'Meta+z', 'Control+y', 'Control+Shift+z', 'Meta+Shift+z']) {
    await keys(key);
    await uncut(key);
  }
  await app.cut([[46, 0], [62, 13], [80, 0]]);
  const drawn = await app.drawn();
  assert.equal(await app.count(), 1);
  await app.press('#undo');
  await uncut('Undo');
  await app.press('#undo', { force: true });
  await keys('Control+z', 'Control+z');
  await uncut('and no further');
  assert.deepEqual([await app.can('undo'), await app.can('redo')], [false, true]);
  await app.press('#redo');
  assert.deepEqual([await app.drawn(), await app.can('undo'), await app.can('redo')], [drawn, true, false]);
  await keys('Control+z');
  await uncut('Undo by key');
}

/** What has the focus. */
export const active = (page) => page.evaluate(() => document.activeElement.id || document.activeElement.getAttribute('aria-label') || document.activeElement.textContent);
/** Focus must always be visible, wherever it is. */
async function seen(page) {
  const ok = await page.evaluate(() => {
    const e = document.activeElement;
    if (e === document.body) return true;
    if (e.id === 'flake') { // on the finish page. Its ring is a line round the pale circle
      const { stroke, strokeWidth } = getComputedStyle(e.querySelector('.ring'));
      return stroke !== 'none' && parseFloat(strokeWidth) >= 2 && e.getBoundingClientRect().width > 0;
    }
    const { outlineStyle, outlineWidth } = getComputedStyle(e, e.matches('.dot') ? '::before' : null);
    return outlineStyle !== 'none' && parseFloat(outlineWidth) >= 2 && e.getBoundingClientRect().width > 0;
  });
  assert.ok(ok, `no focus ring on ${await active(page)}`);
}
export async function press(page, ...keys) {
  for (const key of keys) {
    await page.keyboard.press(key);
    await seen(page);
  }
}
export async function tabTo(page, name, key = 'Tab') {
  for (let i = 0; i < 20; i++) {
    if ((await active(page)).startsWith(name)) return;
    await press(page, key);
  }
  assert.fail(`${key} never reached ${name}`);
}

const light = (rgb) => {
  const [R, G, B] = rgb.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
};
/** The contrast of two colors, each as red, green and blue. */
export const contrast = (a, b) => {
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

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
  const falls = await app.copies('fall');
  const m = await app.page.evaluate(() => { const { a, b, c, d, e, f } = document.querySelector('#main .paper').getScreenCTM().inverse(); return [a, b, c, d, e, f]; });
  return falls.map((loop) => loop.map(([x, y]) => [m[0] * x + m[2] * y + m[4], -(m[1] * x + m[3] * y + m[5])]));
}
export const covers = (loops, p) => loops.some((loop) => inside(p, [loop]));

/** Tap Cut, or another button that cuts, and hold the paper that goes to the tint, place by place. Returns how many places went. */
export async function cutTinted(app, button = 'cut') {
  const [old, tint, count] = [await app.flake(), await tinted(app), await app.count()];
  const near = nearest(tint.flatMap((loop) => sidesOf(loop)));
  await app.press(`#${button}`);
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
  const app = await openClose(options);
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
  assert.deepEqual([await app.count(), await app.level()], [count, label]);
  assert.equal(label, 'Expert');
  return app;
}

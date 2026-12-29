// The finished flake as it falls, for the tests of change 006. They hold the page's own clock, so that any moment of the scene
// can be had at once, and a slow machine changes nothing.
import assert from 'node:assert/strict';
import { DIAMOND, openClose } from './browser.mjs';
import { COMPUTERS, PHONES, active, computer, phone } from './screen.mjs';

export const calm = { reducedMotion: 'reduce' };
/** Every size of the spec, as [name, options]. */
export const EVERY = [
  ...[...PHONES, [844, 340], [667, 331]].map((size) => [size.join(' by '), phone(size)]),
  ...COMPUTERS.map((size) => [size.join(' by '), computer(size)]),
];

/**
 * Runs in the page. From now on its time stands still, and only `hold.run` moves it. Frames that nobody will look at are worked
 * out, but not drawn, because drawing them without a graphics card takes longer than the scene.
 */
function takeTime() {
  let now = performance.now();
  let frames = new Map();
  let due = new Map(); // of the frame that is under way
  let next = 1;
  performance.now = () => now;
  Object.defineProperty(Event.prototype, 'timeStamp', { get: () => now });
  window.requestAnimationFrame = (act) => { frames.set(next, act); return next++; };
  window.cancelAnimationFrame = (id) => { frames.delete(id); due.delete(id); };
  const hold = { quiet: false, points: 0, bare: false };
  const { drawElements, drawArrays } = WebGL2RenderingContext.prototype;
  WebGL2RenderingContext.prototype.drawElements = function draw(...all) { if (!hold.quiet) drawElements.apply(this, all); };
  WebGL2RenderingContext.prototype.drawArrays = function draw(...all) { // snow and mist
    hold.points += all[2];
    if (!hold.quiet && !hold.bare) drawArrays.apply(this, all);
  };
  /** One frame, `ms` after the last. */
  const frame = (ms) => {
    now += ms;
    due = frames;
    frames = new Map();
    for (const act of due.values()) act(now);
  };
  /** Let `ms` go by, in frames of `step`. Only the last is drawn. `look` is told the time after each, and stops it by returning true. */
  hold.run = (ms, step, look) => {
    let passed = 0;
    while (passed < ms - 0.001) {
      const by = Math.min(step, ms - passed);
      passed += by;
      hold.quiet = passed < ms - 0.001;
      frame(by);
      if (look?.(passed)) break;
    }
    hold.quiet = false;
    return passed;
  };
  /** What the canvas holds right after a frame: the box round what is not see-through, in points, and how much that is. */
  hold.picture = () => {
    const canvas = document.getElementById('scene');
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    const ctx = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    const box = { left: w, right: 0, top: h, bottom: 0, area: 0 };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (data[(y * w + x) * 4 + 3] < 70) continue; // more than a shadow
        box.area++;
        box.left = Math.min(box.left, x);
        box.right = Math.max(box.right, x + 1);
        box.top = Math.min(box.top, y);
        box.bottom = Math.max(box.bottom, y + 1);
      }
    }
    return box;
  };
  window.hold = hold;
}

/** The page with these cuts made, and its time held. `make` makes another page. */
export async function held(options = {}, { cuts = [DIAMOND], make = openClose } = {}) {
  const app = await make(options);
  for (const cut of cuts) await app.cut(cut);
  await app.page.evaluate(takeTime);
  await app.page.evaluate(() => hold.run(400, 50)); // what is pressed next is no double tap
  return app;
}

/** Let `ms` go by. A scene moves on by at most 50 ms in each frame. */
export const run = ({ page }, ms, step = 50) => page.evaluate(([all, each]) => hold.run(all, each), [ms, step]);
/** Bring every fade to its end. */
export const faded = ({ page }) => page.evaluate(() => { for (const a of document.getAnimations()) if (a.effect.getComputedTiming().endTime < Infinity) a.finish(); });
/** Let `ms` go by, and give what the last frame drew. `bare` leaves out snow and mist. */
export const pictureAfter = ({ page }, ms, { bare = true } = {}) => page.evaluate(([all, only]) => {
  hold.bare = only;
  hold.run(all, 50);
  const box = hold.picture();
  hold.bare = false;
  return box;
}, [ms, bare]);

/** Let the scene run its course. Returns how long that took. */
export const runOut = ({ page }) => page.evaluate(() => hold.run(12000, 50, () => document.getElementById('fall').hidden));

const layers = () => ['finish', 'fall', 'printing'].filter((id) => !document.getElementById(id).hidden).join();
export const shown = ({ page }) => page.evaluate(layers);
export const hint = ({ page }) => page.textContent('#tap-hint');

/** Press Done. */
export async function done(app) {
  await app.press('#unfold');
  assert.equal(await shown(app), 'finish');
}
/** Wait until the flake can fall. */
export async function ready(app) {
  for (let i = 0; i < 300; i++) {
    await run(app, 200);
    if (await app.page.getAttribute('#flake', 'role') === 'button') {
      await run(app, 400); // what is pressed next is no double tap
      return;
    }
    await app.page.waitForTimeout(40); // for the grain of the paper, which the browser reads in its own time, and slowly beside other tests
  }
  assert.fail('the flake never became a button');
}
/** From the designer to the flake that can fall. */
export async function finished(options, how) {
  const app = await held(options, how);
  await done(app);
  await ready(app);
  return app;
}

/** The middle of the flake, on the page. */
export const middle = ({ page }) => page.evaluate(() => { const { x, y, width, height } = document.getElementById('flake').getBoundingClientRect(); return [x + width / 2, y + height / 2]; });
/** Press a place on the page with the finger, or the mouse if there is no finger. */
export async function pressAt({ page }, [x, y]) {
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}
/** Tap the flake. */
export async function fall(app) {
  await pressAt(app, await middle(app));
  assert.equal(await shown(app), 'finish,fall');
}

/** However a scene ended: the paper opens again, then the buttons and the hint return, and the flake has the focus. */
export async function cameBack(app, what = '', { calm: still = false } = {}) {
  const { page } = app;
  await page.waitForFunction(() => document.getElementById('fall').hidden, null, { polling: 20, timeout: 5000 });
  assert.equal(await shown(app), 'finish', what);
  const now = () => page.evaluate(() => [document.getElementById('finish').className, document.querySelectorAll('#opening path').length, getComputedStyle(document.querySelector('.choices')).visibility, document.getElementById('tap-hint').textContent !== '']);
  if (!still) {
    assert.deepEqual([await now(), await active(page)], [['screen opening', 12, 'hidden', false], 'finish-title'], `${what}: it opens again`);
    await run(app, 1400);
    assert.deepEqual([await now(), await active(page)], [['screen opening', 12, 'hidden', false], 'finish-title'], `${what}: at the usual pace`);
  }
  await ready(app);
  await faded(app);
  assert.deepEqual([await now(), await active(page), await page.getAttribute('#flake', 'role')], [['screen', 0, 'visible', true], 'flake', 'button'], `${what}: the page is as it was`);
  assert.ok(await page.isVisible('#opened'), what);
}

/** The darkest and the lightest color in a PNG. `last` cuts off that part of the dots at each end, which may be a speck. */
export const ends = (page, png, last = 0) => page.evaluate(async ([data, part]) => {
  const image = new Image();
  image.src = `data:image/png;base64,${data}`;
  await image.decode();
  const ctx = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
  ctx.drawImage(image, 0, 0);
  const { data: px } = ctx.getImageData(0, 0, image.width, image.height);
  const colors = [];
  for (let i = 0; i < px.length; i += 4) colors.push([px[i], px[i + 1], px[i + 2]]);
  const weight = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  colors.sort((a, b) => weight(a) - weight(b));
  const from = Math.floor(colors.length * part);
  return { darkest: colors[from], lightest: colors.at(-1 - from) };
}, [png.toString('base64'), last]);

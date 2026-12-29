// Small places in the designer: the view row with Undo and Redo, D-a of the spec, and X beside Cut.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAMOND, open } from './browser.mjs';
import { COMPUTERS, PHONES, computer, faults, phone } from './screen.mjs';

const SIZES = [...[...PHONES, [844, 340], [667, 331]].map((size) => [size, phone(size)]), ...COMPUTERS.map((size) => [size, computer(size)])];
const calm = { reducedMotion: 'reduce' };
const pause = (page) => page.waitForTimeout(350); // a press this soon after another counts as a double tap
async function go(app, id) {
  await app.press(`#${id}`);
  await pause(app.page);
}

test('D-a: Undo and Redo come with the first cut, at the right end of the view row, and never go or move again, and all of the row fits in every state', () => Promise.all(SIZES.map(async ([size, options]) => {
  const app = await open({ ...options, ...calm });
  const { page } = app;
  const box = (id) => page.locator(`#${id}`).boundingBox();
  const wide = size[0] >= 1000;
  let pair = null;
  /** The view buttons that are there from left to right, and which of Undo and Redo can be pressed, or null while there are none. */
  const row = async (name, wanted, steps) => {
    const what = `${name} at ${size}`;
    assert.deepEqual(await faults(page), [], what);
    const seen = await page.evaluate(() => [...document.querySelectorAll('#views button')].filter((e) => e.getClientRects().length).map((e) => {
      const [b, words] = [e.getBoundingClientRect(), document.createRange()];
      words.selectNodeContents(e);
      const w = words.getBoundingClientRect();
      return { id: e.id, left: b.left, right: b.right, top: b.top, height: b.height, room: Math.min(w.left - b.left, b.right - w.right), lines: words.getClientRects().length };
    }));
    assert.deepEqual(seen.map(({ id }) => id), wanted, what);
    for (const one of seen) assert.ok(one.room >= 6 && one.lines === 1 && one.height >= 44, `${what}: ${JSON.stringify(one)}`);
    const [views, home] = [await box('views'), await box('home')];
    if (wide && await page.isVisible('#flip')) { const [b, a] = [await box('flip'), await box('area')]; assert.ok(Math.abs(b.x + b.width / 2 - a.x - a.width / 2) < 6 && b.y >= a.y + a.height, `${what}: Swap sides is in the middle, under the paper`); }
    if (!wide && await page.isVisible('#flip')) { const b = await box('flip'); assert.ok(b.y >= views.y + views.height && b.y - views.y - views.height <= 6 && b.height >= 44, `${what}: Swap sides is just under the view row`); }
    if (!wide && !seen.length) assert.fail(`${what}: no view buttons`);
    if (!wide && seen.length) assert.equal(seen[0].left, home.x, `${what}: the view buttons are at the left end`);
    if (!steps) {
      assert.deepEqual([await page.isVisible('#undo'), await page.isVisible('#redo')], [false, false], what);
      return;
    }
    const now = [await box('undo'), await box('redo')];
    pair ??= now;
    assert.deepEqual(now, pair, `${what}: Undo or Redo has moved`);
    assert.deepEqual([await app.can('undo'), await app.can('redo')], steps, what);
    for (const one of seen) assert.ok(one.right + 6 <= now[0].x && Math.abs(one.top + one.height / 2 - now[0].y - now[0].height / 2) < 0.6, `${what}: ${one.id} is beside Undo, and level with it`);
  };
  await pause(page);
  await row('blank', wide ? [] : ['zoom', 'fold'], null);
  await app.drag(DIAMOND);
  await row('a first line', wide ? [] : ['zoom', 'fold'], null);
  // By key, Undo is there from the start.
  await page.keyboard.press('Control+z');
  assert.equal(await app.ink(), '');
  await page.keyboard.press('Control+y');
  assert.equal(await app.ink(), 'live');
  const [x, cut] = [await box('cancel'), await box('cut')];
  assert.deepEqual([x.y, x.height], [cut.y, cut.height], String(size));
  await go(app, 'cut');
  await row('a cut', wide ? [] : ['zoom', 'fold'], [true, false]);
  const [undo, redo] = pair;
  assert.deepEqual([undo.y, undo.width, undo.height, redo.width, undo.x + undo.width], [redo.y, 44, 44, 44, redo.x], String(size));
  const [area, actions] = [await box('area'), await box('unfold')];
  if (wide) assert.ok(redo.x + redo.width < area.x + area.width && undo.y >= area.y + area.height, String(size));
  else assert.equal(redo.x + redo.width, actions.x + actions.width, String(size));
  await app.drag([[26, 0], [32, 9], [38, 0]]);
  await go(app, 'cut');
  // As fast as a finger can: every press on Undo is an Undo, and one too many does nothing.
  const at = [undo.x + 22, undo.y + 22];
  const tap = () => (options.mouse ? page.mouse.click(...at) : page.touchscreen.tap(...at));
  await tap();
  assert.equal(await app.count(), 1, String(size));
  await tap();
  await tap();
  assert.equal(await app.count(), 0, String(size));
  await row('undone', wide ? [] : ['zoom', 'fold'], [false, true]);
  await go(app, 'redo');
  await row('one brought back', wide ? [] : ['zoom', 'fold'], [true, true]);
  if (!wide) {
    await go(app, 'fold');
    await row('folded', ['zoom', 'fold'], [true, true]);
    await go(app, 'fold');
  }
  await app.drag([[35, -4], [33, 9], [28, 22]]); // from fold to fold
  await row('it splits', wide ? [] : ['zoom', 'fold'], [true, true]);
  if (!wide) {
    await go(app, 'zoom');
    await row('it splits, zoomed', ['zoom', 'top', 'center'], [true, true]);
    await go(app, 'cancel');
    await row('zoomed', ['zoom', 'top', 'center'], [true, true]);
    await go(app, 'center');
    await row('Center', ['zoom', 'top', 'center'], [true, true]);
  } else await go(app, 'cancel');
  await app.unfold();
  await app.newFlake();
  await pause(app.page);
  await row('a new flake', wide ? [] : ['zoom', 'fold'], [true, false]);
  assert.deepEqual(app.errors, []);
})));

test('A6: a double tap on Zoom, Whole or Folded counts once, and a quick press elsewhere still counts', async () => {
  const app = await open({ ...phone(PHONES[0]), ...calm });
  const { page } = app;
  const view = () => page.getAttribute('#app', 'data-view');
  /** Two real taps on one place on the page, wherever in the button it is, with whatever is there by then. */
  const twice = async (id, part) => {
    const { x, y, width, height } = await page.locator(`#${id}`).boundingBox();
    const at = [x + part * width, y + height / 2];
    const gap = await page.evaluate(() => { window.taps = []; addEventListener('pointerdown', (e) => window.taps.push(e.timeStamp), true); })
      .then(() => page.touchscreen.tap(...at)).then(() => page.touchscreen.tap(...at)).then(() => page.evaluate(() => window.taps.at(-1) - window.taps[0]));
    assert.ok(gap > 0 && gap < 300, `${gap} ms apart`);
    await pause(page);
  };
  for (const part of [0.15, 0.5, 0.85]) {
    for (const [from, id, to] of [['whole', 'zoom', 'close'], ['close', 'zoom', 'whole'], ['whole', 'fold', 'triangle'], ['triangle', 'fold', 'whole']]) {
      await app.view(from);
      await pause(page);
      await twice(id, part);
      assert.equal(await view(), to, `${id} from ${from}, ${part} of the way along`);
    }
  }
  // Zoom, and at once Rotate, or a line on the paper.
  await app.view('whole');
  await pause(page);
  const turned = await page.getAttribute('#rotate', 'aria-label');
  await page.tap('#zoom');
  const { x, y, width, height } = await page.locator('#rotate').boundingBox();
  await page.touchscreen.tap(x + width - 6, y + height / 2);
  assert.deepEqual([await view(), await page.getAttribute('#rotate', 'aria-label') === turned], ['close', false], 'Rotate, just after Zoom');
  await pause(page);
  await page.tap('#zoom');
  await app.drag(DIAMOND);
  assert.deepEqual([await view(), await app.ready()], ['whole', true], 'a line, just after Whole');
  // By key there is no second half to wait for.
  await page.focus('#zoom');
  for (const to of ['close', 'whole']) {
    await page.keyboard.press('Enter');
    assert.equal(await view(), to, 'by key');
  }
  assert.deepEqual(app.errors, []);
});

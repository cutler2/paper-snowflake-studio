// Small places in the designer: the view row, X beside Cut, and Undo beside Redo. The exceptions under A3 of the spec.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAMOND, open } from './browser.mjs';
import { COMPUTERS, PHONES, computer, phone } from './screen.mjs';

const SIZES = [...[...PHONES, [844, 340], [667, 331]].map((size) => [size, phone(size)]), ...COMPUTERS.map((size) => [size, computer(size)])];
const calm = { reducedMotion: 'reduce' };
const pause = (page) => page.waitForTimeout(350); // a press this soon after another counts as a double tap
async function go(app, id) {
  await app.press(`#${id}`);
  await pause(app.page);
}

test('the view row is centered, X is level with Cut, and Undo is at the edge until Redo comes, which a double tap does not press', () => Promise.all(SIZES.map(async ([size, options]) => {
  const app = await open({ ...options, ...calm });
  const { page } = app;
  const box = (id) => page.locator(`#${id}`).boundingBox();
  const centered = async (name, wanted) => {
    const seen = await page.evaluate(() => [...document.querySelectorAll('#views button:not([hidden])')].map((e) => { const b = e.getBoundingClientRect(); return [e.id, b.left, b.right]; }));
    const row = await box('views');
    assert.deepEqual(seen.map(([id]) => id), wanted, `${name} at ${size}`);
    if (seen.length) assert.ok(Math.abs((seen[0][1] + seen.at(-1)[2]) / 2 - (row.x + row.width / 2)) < 0.6, `${name} at ${size}`);
  };
  const wide = size[0] >= 1000;
  await pause(page);
  await app.drag(DIAMOND);
  await centered('a line', wide ? [] : ['zoom']);
  const [x, cut] = [await box('cancel'), await box('cut')];
  assert.deepEqual([x.y, x.height], [cut.y, cut.height], String(size));
  const edge = await page.evaluate(() => { const row = document.querySelector('header'); return row.getBoundingClientRect().right - parseFloat(getComputedStyle(row).paddingRight); });
  const undo = await box('undo');
  assert.ok(Math.abs(undo.x + undo.width - edge) < 0.6, String(size));
  await go(app, 'cut');
  const at = [undo.x + 22, undo.y + 22];
  for (let i = 0; i < 2; i++) await (options.mouse ? page.mouse.click(...at) : page.touchscreen.tap(...at));
  await pause(page);
  assert.ok(await page.isVisible('#redo'), 'the second tap did not press Redo');
  assert.deepEqual([(await box('redo')).x, (await box('undo').catch(() => null))?.x ?? undo.x - 50], [undo.x, undo.x - 50], String(size));
  await go(app, 'redo');
  if (!wide) {
    await centered('folded and blank', ['zoom', 'fold']);
    await go(app, 'fold');
    await centered('folded', ['fold']);
    await go(app, 'fold');
  }
  await app.drag([[35, -4], [33, 9], [28, 22]]); // from fold to fold
  await centered('it splits', wide ? ['flip'] : ['zoom', 'flip']);
  if (!wide) {
    await go(app, 'zoom');
    await centered('it splits, zoomed', ['zoom', 'flip']);
    await go(app, 'cancel');
    await centered('zoomed', ['zoom', 'center', 'turn']);
  }
  assert.deepEqual(app.errors, []);
})));

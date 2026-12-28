// The title screen: what it says and where, the designer behind it, and the way in and back.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAMOND, open } from './browser.mjs';
import { COMPUTERS, PHONES, active, computer, phone } from './screen.mjs';

const SIZES = [...[...PHONES, [844, 340]].map((size) => [size, phone(size)]), ...COMPUTERS.map((size) => [size, computer(size)])];
const at = (options) => open({ title: true, ...options });

/** What is in view: 'title' or 'designer', and the mode chosen in the designer. */
const where = (page) => page.evaluate(() => [
  document.getElementById('app').inert ? 'title' : 'designer', document.querySelector('#mode [aria-checked=true]').id, document.getElementById('title').hidden,
]);
const DESIGN = ['designer', 'design', true];
const SURPRISE = ['designer', 'surprise', true];
const isTitle = async (page) => (await where(page)).join().startsWith('title') && !(await where(page))[2];
const back = async (page) => {
  await page.evaluate(() => history.back());
  await page.waitForTimeout(350);
};

test('1: the page opens on the title with these words and no others, and at every size nothing scrolls, clips or overlaps', () => Promise.all(SIZES.map(async ([size, options]) => {
  const { page, errors } = await at(options);
  assert.ok(await isTitle(page));
  const { words, found } = await page.evaluate(() => {
    const title = document.getElementById('title');
    const boxes = [...title.querySelectorAll('h1, p, button')].map((e) => {
      const range = document.createRange();
      range.selectNodeContents(e);
      return { name: e.id || 'the sentence', b: (e.matches('button') ? e : range).getBoundingClientRect(), clipped: e.scrollWidth > e.clientWidth + 1 };
    });
    const found = [];
    if (title.scrollHeight > title.clientHeight || title.scrollWidth > title.clientWidth) found.push('the title scrolls');
    if (document.documentElement.scrollHeight > innerHeight || title.clientHeight !== innerHeight) found.push('the page is not as tall as the screen');
    boxes.forEach(({ name, b, clipped }, i) => {
      if (clipped || b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight) found.push(`${name} is cut off`);
      if (name !== 'name' && name !== 'the sentence' && Math.min(b.width, b.height) < 44) found.push(`${name} is ${b.width} by ${b.height}`);
      for (const { name: other, b: o } of boxes.slice(i + 1)) {
        if (Math.min(b.right, o.right) > Math.max(b.left, o.left) && Math.min(b.bottom, o.bottom) > Math.max(b.top, o.top)) found.push(`${name} overlaps ${other}`);
      }
    });
    return { words: title.innerText.split(/\n+/).filter(Boolean), found };
  });
  assert.deepEqual(words, ['Paper Snowflake Studio', 'Design a snowflake, then print it and cut it out.', 'Design', 'Surprise'], String(size));
  assert.deepEqual([found, errors], [[], []], String(size));
})));

test('4: Design and Surprise each open the designer in that mode, with one step for Back, which returns to the title and keeps the flake', async () => {
  for (const options of [{}, computer()]) {
    const app = await at(options);
    const { page } = app;
    const steps = () => page.evaluate(() => history.state?.screens ?? 0);
    await app.press('#play-surprise');
    assert.deepEqual([await where(page), await active(page), await steps()], [SURPRISE, 'surprise', 1]);
    await back(page);
    assert.deepEqual([await isTitle(page), await active(page), await steps()], [true, 'name', 0]);
    // Forward opens nothing.
    await page.evaluate(() => history.forward());
    await page.waitForTimeout(350);
    assert.deepEqual([await isTitle(page), await steps()], [true, 0]);
    await app.press('#play-design');
    assert.deepEqual([await where(page), await active(page)], [DESIGN, 'design']);
    await page.waitForTimeout(350);
    await app.cut(DIAMOND);
    // A waiting line is still there after coming back.
    await app.drag([[26, 0], [32, 9], [38, 0]]);
    const before = [await app.design(), await app.dots()];
    await back(page);
    assert.ok(await isTitle(page));
    // Undo and Escape belong to the designer.
    for (const key of ['Control+z', 'Escape']) await page.keyboard.press(key);
    await app.press('#play-design');
    await app.settle();
    assert.deepEqual([await app.design(), await app.dots()], before);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    assert.deepEqual([await where(page), app.errors], [DESIGN, []], 'Escape never leaves the designer');
  }
});

test('4: with a sheet, a menu or the finish screen open, Back closes that first, and where history fails the buttons still open the designer', async () => {
  const app = await at({ reducedMotion: 'reduce' });
  const { page } = app;
  await page.tap('#play-design');
  await page.waitForTimeout(350);
  await app.cut(DIAMOND);
  await page.waitForTimeout(350);
  for (const [button, layer] of [['shapes', 'shape-sheet'], ['tool', 'over'], ['unfold', 'finish']]) {
    await page.tap(`#${button}`);
    assert.ok(await page.isVisible(`#${layer}`));
    await back(page);
    assert.deepEqual([await page.isVisible(`#${layer}`), await where(page)], [false, DESIGN], layer);
  }
  await back(page);
  assert.ok(await isTitle(page));
  for (const broken of ['() => { throw new Error("not here"); }', '() => {}']) {
    const other = await at();
    await other.page.evaluate(`for (const name of ['pushState', 'replaceState', 'go', 'back']) history[name] = ${broken}`);
    await other.page.tap('#play-surprise');
    assert.deepEqual([await where(other.page), other.errors], [SURPRISE, []]);
  }
});

test('4: a window that changes between phone and computer size on the title is fitted when the designer opens, with its waiting shape', async () => {
  const app = await at(computer());
  const { page } = app;
  await app.press('#play-design');
  await app.shapes('house');
  await back(page);
  await page.setViewportSize({ width: 390, height: 664 });
  await app.settle();
  assert.deepEqual([await isTitle(page), await page.evaluate(() => document.getElementById('shape-sheet').inert)], [true, false]);
  await app.press('#play-design');
  await app.settle();
  assert.deepEqual([await where(page), await page.isVisible('#close-shapes'), (await app.copies('main')).length, app.errors], [DESIGN, true, 12, []]);
});

test('6: a double tap on Design or Surprise does the same as one tap, whatever has appeared under the finger', async () => {
  for (const [size, options] of [...SIZES.slice(0, 3), SIZES[5]]) {
    for (const name of ['design', 'surprise']) {
      const app = await at(options);
      const { page } = app;
      const spot = await page.evaluate((id) => { const b = document.getElementById(id).getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, `play-${name}`);
      for (let i = 0; i < 2; i++) await page.touchscreen.tap(...spot);
      await page.waitForTimeout(100);
      const state = () => page.evaluate(() => [document.getElementById('over').hidden, document.getElementById('shape-sheet').hidden, document.getElementById('message').textContent, document.getElementById('area').dataset.ink]);
      assert.deepEqual([await where(page), await active(page), await state()], [name === 'design' ? DESIGN : SURPRISE, name, [true, true, '', 'start']], `${size} ${name}`);
      // After that the same place is the designer's own.
      await page.waitForTimeout(350);
      const under = await page.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('#stage, button')?.id, spot);
      if (under === 'tool') {
        await page.touchscreen.tap(...spot);
        assert.ok(await page.isVisible('#over'), `${size} ${name}`);
      }
      assert.deepEqual(app.errors, []);
    }
  }
});

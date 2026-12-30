// What Describe keeps for a reload: criterion 18 of `changes/010-bring-your-ai/spec.md`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BEACH, PAGE, beta } from './describing.mjs';
import { DESIGN, active, computer, isTitle, where } from './screen.mjs';

const KEY = 'paper-snowflake-studio describe';
const reload = async (app) => {
  await app.page.reload();
  await app.page.waitForTimeout(200);
};

test('18: after a reload at any place, Describe opens there with the same words, pictures, selection and style, and a new tab has none of it', async () => {
  for (const options of [{}, computer()]) {
    const app = await beta(options);
    const { page } = app;
    const wide = Boolean(options.mouse);
    page.on('dialog', (dialog) => dialog.accept()); // a picked flake asks before it is left
    await app.go('#describe-title');
    await reload(app);
    assert.deepEqual([await app.shows('describe'), await app.shows('copy')], [true, true]);
    await app.request();
    await reload(app);
    // Leaving the page, as the reload does here, is on the way to step 3.
    assert.deepEqual([await app.shows('paste'), await app.shows('copy'), await page.inputValue('#words')], [true, false, BEACH.words]);
    const { top, bottom } = await page.evaluate(() => document.getElementById('paste').getBoundingClientRect().toJSON());
    assert.ok(top >= 0 && bottom <= (wide ? 720 : 664), 'step 3 is in view');
    await app.paste();
    await app.go('#tiles button >> nth=1');
    const tiles = await app.tiles();
    assert.equal(tiles.filter(([, on]) => on).length, 2);
    await reload(app);
    assert.deepEqual([await app.tiles(), await app.shows('picturing'), await active(page)], [tiles, true, 'pictures-title']);
    await app.go('#make');
    await app.go('#styles [value=geometric]');
    await app.ready();
    await reload(app);
    await app.ready();
    assert.deepEqual([await app.tiles().then((all) => all.length), await page.getAttribute('#styles [value=geometric]', 'aria-checked'), await page.locator('#styles [aria-checked=true]').count()], [tiles.length, 'true', 1]);
    assert.ok((await app.names()).length >= 1);
    // With a picked flake in the designer it opens at the flakes. The design is gone, as ever.
    await app.go('#flakes button');
    assert.deepEqual(await where(page), DESIGN);
    await reload(app);
    assert.ok(await app.shows('choices'));
    if (!wide) await app.go('#change-pictures');
    // Closed, it stays closed, and opens where it was.
    await page.keyboard.press('Escape');
    await reload(app);
    assert.deepEqual([await isTitle(page), await app.shows('picture')], [true, true]);
    await app.go('#describe-title');
    assert.deepEqual(await app.tiles(), tiles);
    const tab = await app.context.newPage();
    await tab.goto(`${PAGE}?beta`);
    assert.deepEqual([await tab.isVisible('#title'), await tab.evaluate(() => [sessionStorage.length, document.getElementById('words').value])], [true, [0, '']]);
    assert.deepEqual(app.errors, []);
  }
});

test('18: the whole journey works where storage is blocked', async () => {
  const app = await beta({ before: (page) => page.addInitScript(() => Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('no'); } })) });
  await app.describe({ flakes: 'first' });
  await app.go('#flakes button');
  assert.deepEqual([await where(app.page), app.errors], [DESIGN, []]);
  await app.go('#pick-another');
  await app.go('#start-again');
  assert.deepEqual([await app.page.inputValue('#words'), app.errors], ['', []]);
});

test('anything odd in the storage counts as nothing', async () => {
  const good = { open: true, place: 'flakes', step: 2, copied: 'Our dog', pasted: JSON.stringify(BEACH.answer), chosen: [0], style: 'crystal' };
  const app = await beta();
  const { page } = app;
  for (const odd of ['', 'null', '7', '[]', '{', '{}', ...Object.entries({ open: 'yes', place: 'title', step: 4, copied: null, pasted: 7, chosen: [-1], style: 'red' }).map(([name, value]) => JSON.stringify({ ...good, [name]: value }))]) {
    await page.evaluate(([key, text]) => sessionStorage.setItem(key, text), [KEY, odd]);
    await reload(app);
    assert.deepEqual([await isTitle(page), await page.inputValue('#words'), app.errors], [true, '', []], odd.slice(0, 60));
  }
  // An answer that can't be read, or a selection past its end, is left out alone.
  await page.evaluate(([key, text]) => sessionStorage.setItem(key, text), [KEY, JSON.stringify({ ...good, pasted: 'words' })]);
  await reload(app);
  assert.deepEqual([await app.shows('apps'), await app.shows('see-pictures')], [true, false]);
  await app.go('#row-3');
  assert.deepEqual([await app.shows('paste'), await app.shows('see-pictures')], [true, false]);
  await page.evaluate(([key, text]) => sessionStorage.setItem(key, text), [KEY, JSON.stringify({ ...good, chosen: [50] })]);
  await reload(app);
  assert.deepEqual([await app.shows('pictures'), await app.shows('pick'), (await app.tiles()).some(([, on]) => on), app.errors], [true, false, false, []]);
});

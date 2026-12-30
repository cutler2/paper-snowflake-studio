// Criterion 38, and 18, 19 and 25 of spec 001: the whole way from the first cut to the saved picture, with one kind of
// hand alone, on a phone and on a computer.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { open } from './browser.mjs';
import { polar } from './drawing.mjs';
import { active, computer, press, tabTo } from './screen.mjs';

const still = { reducedMotion: 'reduce' };
const PLACES = {
  'a computer': computer(),
  'a phone': { viewport: { width: 390, height: 664 }, hasTouch: false, isMobile: false },
};
const times = (n, key) => Array(n).fill(key);
const wait = (page) => page.waitForTimeout(350); // a press this soon after another counts as a double tap
const said = async (page) => { await page.waitForTimeout(80); return page.textContent('#said'); };
const shown = (page) => page.evaluate(() => [...document.querySelectorAll('.screen:not([hidden])')].at(-1)?.id);

/** Note when the print window opens, and press the button that opens it. */
async function prints(page, act) {
  await page.evaluate(() => { addEventListener('beforeprint', () => { document.body.dataset.printed = document.querySelectorAll('#paper [data-role=step]').length; }); });
  await act();
  await page.waitForFunction(() => document.body.dataset.printed);
  return page.evaluate(() => document.body.dataset.printed);
}
/** Save, and check that a picture is offered. */
async function saves(page, act) {
  const [download] = await Promise.all([page.waitForEvent('download'), act()]);
  assert.equal(download.suggestedFilename(), 'snowflake.png');
  await page.waitForFunction(() => document.getElementById('share').textContent === 'Download');
}
/** Nothing went wrong, and nothing was asked of a network or kept. */
async function clean({ page, context, errors, requests }) {
  assert.deepEqual([errors, requests.filter((url) => !/^(data|blob):/.test(url)), await context.cookies()], [[], [page.url()], []]);
  assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [1, 0], 'only that the demo was seen');
}

for (const [where, options] of Object.entries(PLACES)) {
  for (const hand of ['mouse', 'touch']) test(`38: the whole journey by ${hand} alone, on ${where}`, async () => {
    const byTouch = hand === 'touch';
    const app = await open({ ...options, ...still, mouse: !byTouch, hasTouch: byTouch, isMobile: byTouch });
    const { page } = app;
    const cutOut = where === 'a phone' ? '#cut-out' : '#cut';
    // A line with a corner, dropped and drawn again.
    await app.tool('line');
    for (const end of ['#cancel', '#cut']) {
      await app.drag([[62, 0], [72, 9]]);
      await app.drag([[72, 9], [84, 0]]);
      await app.press(end);
    }
    assert.equal(await app.count(), 1, await app.message());
    await app.step('undo');
    await app.step('redo');
    assert.equal(await app.count(), 1);
    // A shape: chosen, slid along, taken to the next fold line, resized and cut.
    await app.shapes('house');
    await app.drag([polar(40, 0), polar(52, 30)]);
    await app.pull(-12);
    assert.match(await said(page), /^House, 1\d mm, on a fold line between two points$/);
    await app.pull(12);
    assert.match(await said(page), /^House, 24 mm, on a fold line between two points$/);
    assert.ok(await app.ready(cutOut.slice(1)), await app.message());
    await app.press(cutOut);
    assert.equal(await app.count(), 2);
    // Another cut, on a phone in Folded, and one look.
    const folds = where === 'a phone';
    if (folds) await app.press('#fold');
    await app.tool('free');
    await app.cut([polar(30, -5), polar(36, 13), polar(42, -5)]);
    assert.equal(await app.count(), 3, await app.message());
    const { label, words } = await app.meter();
    assert.match(words, /^(Easy|Medium|Hard), 3 cuts$/);
    await app.unfold();
    assert.equal(await app.award(), label);
    await app.press('#edit');
    if (folds) await app.press('#fold');
    const drawn = await app.drawn();
    await app.unfold();
    assert.equal(await page.getAttribute('#flake .paper', 'd'), drawn);
    // Print without the steps, and save.
    await app.printScreen();
    await app.press('#pattern-only');
    assert.equal(await prints(page, () => app.press('#print')), '0');
    await app.press('#close');
    await wait(page);
    await saves(page, () => app.press('#share'));
    await app.newFlake();
    assert.equal(await app.count(), 0);
    assert.deepEqual([await app.can('undo'), await app.can('redo'), await page.isVisible('#steps')], [false, false, false]);
    await clean(app);
  });

  test(`38: the whole journey by keyboard alone, on ${where}`, async () => {
    const app = await open({ ...options, ...still });
    const { page } = app;
    const wide = where === 'a computer';
    // A line with a corner, from the fold line 60 from the center. Dropped, and drawn again.
    await tabTo(page, 'stage');
    for (const end of ['Escape', 'Enter']) {
      await press(page, 'Enter', ...times(2, 'Shift+ArrowRight'), 'Shift+ArrowUp', 'Enter', ...times(2, 'Shift+ArrowLeft'), 'Shift+ArrowUp', 'Enter');
      assert.equal((await app.dots()).length, 3, await app.message());
      await press(page, end);
      if (end === 'Escape') await press(page, ...times(2, 'Shift+ArrowDown'));
    }
    assert.equal(await app.count(), 1, await app.message());
    await press(page, 'Control+z', 'Control+y');
    assert.equal(await app.count(), 1);
    // A shape: chosen, slid along, taken to the next fold line, resized and cut.
    await wait(page);
    if (!wide) {
      await tabTo(page, 'shapes');
      await press(page, 'Enter');
      await wait(page);
    }
    await tabTo(page, 'Basics');
    await press(page, ...times(4, 'ArrowRight'));
    await tabTo(page, 'House');
    await press(page, 'Space');
    assert.match(await said(page), /^House, 24 mm/);
    await tabTo(page, 'stage', 'Shift+Tab');
    await press(page, 'ArrowRight', 'ArrowDown', '-', '+');
    assert.match(await said(page), /House, 24 mm, on a fold line (to a point|between two points)$/);
    await tabTo(page, wide ? 'cut' : 'cut-out');
    assert.ok(await app.ready(wide ? 'cut' : 'cut-out'), await app.message());
    await press(page, 'Enter');
    assert.deepEqual([await app.count(), await active(page)], [2, 'stage']);
    // Another cut, on a phone in Folded, and one look. The scissors point is 70 from the center.
    if (!wide) {
      await tabTo(page, 'fold');
      await press(page, 'Enter');
      await tabTo(page, 'stage', 'Shift+Tab');
    }
    await press(page, ...times(7, 'Shift+ArrowDown'));
    // A tooth on the point crease, with its corner 5 mm beside it.
    if (wide) await press(page, 'Enter', 'Shift+ArrowRight', 'Shift+ArrowUp', 'Enter', 'Shift+ArrowLeft', 'Shift+ArrowUp', 'Enter');
    else await press(page, ...times(3, 'Shift+ArrowRight'), 'Enter', 'Shift+ArrowLeft', 'Shift+ArrowUp', 'Enter', ...times(3, 'Shift+ArrowRight'), 'Shift+ArrowUp', 'Enter');
    assert.ok(await app.ready(), `${(await app.dots()).map((d) => d.name)} ${await app.message()}`);
    await press(page, 'Enter');
    assert.equal(await app.count(), 3, await app.message());
    await wait(page);
    await tabTo(page, 'unfold');
    await press(page, 'Enter');
    assert.equal(await shown(page), 'finish');
    await wait(page);
    await tabTo(page, 'edit');
    await press(page, 'Enter');
    assert.equal(await active(page), 'unfold');
    if (!wide) {
      await tabTo(page, 'fold', 'Shift+Tab');
      await press(page, 'Enter');
    }
    // Print without the steps.
    await wait(page);
    await tabTo(page, 'unfold');
    await press(page, 'Enter');
    await wait(page);
    await tabTo(page, 'to-print');
    await press(page, 'Enter');
    assert.equal(await shown(page), 'printing');
    await wait(page);
    await tabTo(page, 'with-steps');
    await press(page, 'ArrowRight');
    assert.equal(await active(page), 'pattern-only');
    await tabTo(page, 'print');
    await page.keyboard.press('Tab');
    await tabTo(page, 'print');
    assert.equal(await prints(page, () => page.keyboard.press('Enter')), '0');
    await press(page, 'Escape');
    assert.equal(await active(page), 'to-print');
    await wait(page);
    await tabTo(page, 'share');
    await saves(page, () => page.keyboard.press('Enter'));
    await tabTo(page, 'new-flake');
    await press(page, 'Enter');
    assert.equal(await active(page), 'keep-flake');
    await tabTo(page, 'start-new');
    await press(page, 'Enter');
    assert.equal(await active(page), 'name');
    await wait(page);
    await tabTo(page, 'play-design');
    await press(page, 'Enter');
    assert.deepEqual([await app.count(), await active(page)], [0, 'home']);
    await press(page, 'Control+z', 'Control+y');
    assert.equal(await app.count(), 0, 'nothing brings the old flake back');
    await clean(app);
  });
}

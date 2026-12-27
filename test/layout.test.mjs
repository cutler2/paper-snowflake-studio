// Criterion 21: everything fits, nothing overlaps, and everything is large enough to touch.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIFFICULTIES } from '../src/config.js';
import { message } from '../src/rules.js';
import { DIAMOND, open } from './browser.mjs';
import { PHONES, phone, scaleOf } from './screen.mjs';

const CODES = ['no-edge', 'centre', 'tiny-middle', 'joins', 'bridge', 'small', 'crosses', 'meets', 'most-lines', 'as-tight', 'no-cuts-left', 'no-cuts', 'tidied', 'folded', 'moved', 'too-many-lines', 'too-tight'];

/** Problems with the page as it stands. */
const faults = (page) => page.evaluate(() => {
  const found = [];
  const root = document.documentElement;
  if (root.scrollWidth > innerWidth || root.scrollHeight > innerHeight) found.push('the page scrolls');
  if (document.getElementById('app').getBoundingClientRect().height !== innerHeight) found.push('the page is not as tall as the screen');
  const shown = (e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible';
  const covered = !document.getElementById('over').hidden;
  const screen = [...document.querySelectorAll('.screen:not([hidden])')].at(-1);
  const all = [...document.querySelectorAll(screen ? `#${screen.id} :is(h2, p, button, #flake)` : covered ? '#over button, #over h2, #over p' : 'h1, #count, #app button, #area, #message, #hint, #keys')].filter(shown);
  const boxes = all.map((e) => {
    // Words are as large as their letters, not the box they are in.
    const range = document.createRange();
    range.selectNodeContents(e);
    return { e, name: e.id || e.textContent.trim(), b: (e.matches('p') ? range : e).getBoundingClientRect() };
  }).filter(({ b }) => b.width);
  boxes.forEach(({ e, name, b }, i) => {
    if (b.left < 0 || b.top < 0 || b.right > innerWidth + 0.5 || b.bottom > innerHeight + 0.5) found.push(`${name} is off the screen`);
    if (e.matches('button') && (b.width < 44 || b.height < 44)) found.push(`${name} is ${b.width} by ${b.height}`);
    if (e.matches('button') && e.scrollWidth > e.clientWidth + 1 && e.id !== 'small') found.push(`${name} is clipped`);
    for (const other of boxes.slice(i + 1)) {
      if (e.id === 'area' && document.getElementById('area').contains(other.e)) continue;
      const o = other.b;
      if (Math.min(b.right, o.right) - Math.max(b.left, o.left) > 0.5 && Math.min(b.bottom, o.bottom) - Math.max(b.top, o.top) > 0.5) found.push(`${name} overlaps ${other.name}`);
    }
  });
  return found;
});

for (const size of PHONES) {
  test(`21: at ${size.join(' by ')} everything fits, in every state`, async () => {
    const app = await open(phone(size));
    const { page } = app;
    const fine = async (state) => assert.deepEqual(await faults(page), [], state);
    const area = () => page.locator('#area').boundingBox();
    const start = await area();
    await fine('start');
    const least = { 390: 3.4, 375: 2.5, 360: 0, 412: 3.4 }[size[0]];
    const scale = await scaleOf(app);
    assert.ok(scale >= least, `${scale} points for each mm`);
    // Both Turn positions, with 16 clear at the sides and nothing cut off above or below.
    for (let i = 0; i < 2; i++) {
      for (const p of i ? [[100, 0], [50, 86.6]] : [[100, 0], [75, 43.3], [75, -43.3], [0, 0]]) {
        const [x, y] = await app.place(p);
        assert.ok(x >= 15.9 && x <= size[0] - 15.9 && y > start.y && y < start.y + start.height, `${p} is at ${x}, ${y}`);
      }
      await app.turn();
    }
    await app.cut(DIAMOND);
    await app.tool('line');
    await app.drag([[30, 0], [36, 10]]);
    await fine('a waiting line');
    for (const { name, width, height } of await app.dots()) assert.deepEqual([width, height], [44, 44], name);
    await page.tap('#small');
    await fine('the whole flake');
    await page.tap('#small');
    await app.tool('free');
    await app.drag([[30, -18], [30, 18]]);
    assert.ok(await page.isVisible('#flip'));
    await fine('three buttons');
    for (const code of CODES) {
      for (const level of Object.keys(DIFFICULTIES)) {
        const lines = await page.evaluate((text) => {
          const [line, notes] = ['message', 'notes'].map((id) => document.getElementById(id));
          document.getElementById('hint').hidden = true;
          line.textContent = text;
          return [line.getBoundingClientRect().height, notes.getBoundingClientRect().height];
        }, message(code, level));
        assert.ok(lines[0] <= lines[1], `${code} needs ${lines[0]} and has ${lines[1]}`);
      }
      await fine(code);
    }
    await page.focus('#stage');
    await page.keyboard.press('ArrowUp');
    await fine('the key guide');
    assert.ok(await page.isVisible('#keys'));
    assert.ok(await page.evaluate(() => { const k = document.getElementById('keys'); return k.scrollHeight <= 46 && k.scrollWidth <= k.clientWidth; }), 'the key guide has room');
    for (const id of ['tool', 'level']) {
      await page.tap(`#${id}`);
      await fine(`the ${id} menu`);
      await page.keyboard.press('Escape');
    }
    await page.tap('#cancel');
    await page.tap('#undo');
    await app.level('hard');
    await app.tool('free');
    await app.cut([[13, 0], [17, 5], [23, 0]]);
    await app.level('easy');
    assert.ok(await page.isVisible('.question'));
    await fine('the question');
    await page.tap('#keep');
    assert.deepEqual(await area(), start, 'the drawing area never moved');

    // 39: the screens after it, with their messages.
    await page.waitForTimeout(350);
    await page.tap('#unfold');
    await fine('the opening');
    await page.waitForSelector('#finish:not(.opening)');
    await page.waitForTimeout(350);
    const flake = await page.locator('#flake').boundingBox();
    assert.ok(Math.min(flake.width, flake.height) >= 0.85 * size[0], 'the flake is as large as fits');
    const say = (id, code) => page.evaluate(([one, text]) => { document.getElementById(one).textContent = text; }, [id, message(code, 'easy')]);
    await fine('your snowflake');
    await say('saved', 'not-saved');
    await fine('the picture could not be saved');
    await app.printScreen();
    await fine('print');
    const [first, second] = await Promise.all(['#with-steps svg', '#pattern-only svg'].map((id) => page.locator(id).boundingBox()));
    assert.ok(first.width > 120 && Math.abs(first.width / first.height - 218 / 281.4) < 0.01 && first.width === second.width, 'both pages show whole');
    await say('printed', 'not-printed');
    await fine('the print window did not open');
  });
}

test('it uses the whole screen when that changes, and a phone on its side keeps the drawing beside the controls', async () => {
  const app = await open();
  await app.tool('line');
  await app.drag([[46, 0], [60, 12]]);
  await app.page.setViewportSize({ width: 844, height: 340 });
  await app.settle();
  const [area, tool, cut] = await Promise.all(['#area', '#tool', '#cut'].map((id) => app.page.locator(id).boundingBox()));
  assert.ok(area.height === 340 && tool.x >= area.x + area.width && cut.y + cut.height <= 340);
  const [dot] = (await app.dots()).map((d) => d.at);
  const at = await app.place([46, 0]);
  assert.ok(Math.hypot(dot[0] - at[0], dot[1] - at[1]) < 0.5, 'the dots moved with the flake');
  for (const [width, height] of [[768, 1024], [1280, 720]]) {
    await app.page.setViewportSize({ width, height });
    await app.settle();
    assert.deepEqual(await faults(app.page), [], `${width} by ${height}`);
  }
  await app.drag([[60, 12], [80, 0]]);
  await app.page.tap('#cut');
  await app.unfold();
  await app.printScreen();
  for (const screen of ['print', 'your snowflake']) {
    for (const [width, height] of [[844, 340], [768, 1024], [1280, 720]]) {
      await app.page.setViewportSize({ width, height });
      await app.settle();
      assert.deepEqual(await faults(app.page), [], `${screen}, ${width} by ${height}`);
    }
    await app.page.tap(screen === 'print' ? '#close' : '#keep-designing');
    await app.page.waitForTimeout(350);
  }
});

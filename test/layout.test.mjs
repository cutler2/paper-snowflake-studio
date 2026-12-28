// Criterion 21: everything fits, nothing overlaps, and everything is large enough to touch.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { message } from '../src/rules.js';
import { DIAMOND, open } from './browser.mjs';
import { polar } from './drawing.mjs';
import { PHONES, phone, scaleOf } from './screen.mjs';

const CODES = ['no-edge', 'centre', 'tiny-middle', 'near-tip', 'joins', 'bridge', 'small', 'crosses', 'meets', 'most-lines', 'shape-off', 'shape-centre', 'shape-none', 'shape-none-small', 'as-tight', 'no-cuts', 'tidied', 'folded', 'left-paper', 'moved', 'too-many-lines', 'too-tight'];

/** Problems with the page as it stands. */
const faults = (page) => page.evaluate(() => {
  const found = [];
  const root = document.documentElement;
  if (root.scrollWidth > innerWidth || root.scrollHeight > innerHeight) found.push('the page scrolls');
  if (document.getElementById('app').getBoundingClientRect().height !== innerHeight) found.push('the page is not as tall as the screen');
  const shown = (e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible';
  const covered = !document.getElementById('over').hidden;
  const screen = [...document.querySelectorAll('.screen:not([hidden])')].at(-1);
  const all = [...document.querySelectorAll(screen ? `#${screen.id} :is(h2, p, button, #flake)` : covered ? '#over button, #over h2, #over p' : '#app h2, #count, #labels span, #app button, #area, #message, #hint, #keys')].filter(shown);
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
      const lines = await page.evaluate((text) => {
        const [line, notes] = ['message', 'notes'].map((id) => document.getElementById(id));
        document.getElementById('hint').hidden = true;
        line.textContent = text;
        return [line.getBoundingClientRect().height, notes.getBoundingClientRect().height];
      }, message(code));
      assert.ok(lines[0] <= lines[1], `${code} needs ${lines[0]} and has ${lines[1]}`);
      await fine(code);
    }
    await page.focus('#stage');
    await page.keyboard.press('ArrowUp');
    await fine('the key guide');
    assert.ok(await page.isVisible('#keys'));
    const guide = () => page.evaluate(() => { const [k, n] = ['keys', 'notes'].map((id) => document.getElementById(id)); return k.scrollHeight <= n.clientHeight && k.scrollWidth <= k.clientWidth; });
    assert.ok(await guide(), 'the key guide has room');
    await page.tap('#tool');
    await fine('the tool menu');
    await page.keyboard.press('Escape');
    await page.tap('#cancel');
    // S13: each label in turn, with more cuts than one digit holds.
    for (const label of ['Easy', 'Medium', 'Hard', 'Expert']) {
      await page.evaluate((name) => {
        document.getElementById('count').textContent = '12 cuts';
        for (const one of document.getElementById('labels').children) one.classList.toggle('now', one.textContent === name);
      }, label);
      await fine(`12 cuts, ${label}`);
    }
    assert.deepEqual(await area(), start, 'the drawing area never moved');

    // 28: the Shapes sheet, with the close-up wholly in view above it.
    await app.shapes();
    await fine('the Shapes sheet');
    const above = await area();
    const small = await page.locator('#small').boundingBox();
    for (let i = 0; i < 2; i++) {
      for (const p of i ? [[100, 0], [75, 43.3], [50, 86.6], [0, 0]] : [[100, 0], [75, 43.3], [75, -43.3], [0, 0]]) {
        const [x, y] = await app.place(p);
        assert.ok(x >= 15.9 && x <= size[0] - 15.9 && y > above.y && y < above.y + above.height, `${p} is at ${x}, ${y}`);
        // The small flake lies left of the crease that bounds the panels.
        if (p[0]) assert.ok(x > small.x + small.width || y < small.y, 'the small flake covers a panel');
      }
      await app.turn();
    }
    for (const name of ['house', 'tree', 'heart']) {
      await app.shape(name);
      await fine(name);
      assert.deepEqual(await area(), above);
    }
    for (const code of ['bridge', 'small', 'shape-off', 'shape-centre', 'shape-none', 'shape-none-small']) {
      await page.evaluate((text) => { document.getElementById('hint').hidden = true; document.getElementById('message').textContent = text; }, message(code));
      await fine(`the sheet and ${code}`);
    }
    await page.tap('#small');
    await fine('the sheet and the whole flake');
    const [corner, middle, tip] = [await page.locator('#small').boundingBox(), await app.place([0, 0]), await app.place([-50, 86.6])];
    assert.ok(tip[0] >= 0 && middle[1] < above.y + above.height, 'the whole flake is in view');
    for (let i = 0; i < 6; i++) {
      const at = ([x, y]) => [corner.x + 46 - x, corner.y + 46 - y];
      const [a, b] = await Promise.all([0, 60].map((d) => app.place(polar(100, 60 * i + d))));
      const [u, v] = [at(a), [b[0] - a[0], b[1] - a[1]]];
      const t = Math.min(1, Math.max(0, (u[0] * v[0] + u[1] * v[1]) / (v[0] ** 2 + v[1] ** 2)));
      assert.ok(Math.hypot(u[0] - t * v[0], u[1] - t * v[1]) >= 45, 'the small picture covers paper');
    }
    await page.tap('#small');
    await page.focus('#stage');
    await page.keyboard.press('ArrowDown');
    await page.evaluate(() => { document.getElementById('message').textContent = ''; document.getElementById('hint').hidden = true; document.getElementById('keys').hidden = false; });
    await fine('the key guide for a shape');
    assert.ok(await guide(), 'the key guide for a shape has room');
    // At any width, the minus stays on the line of its "and".
    const parted = await page.evaluate(() => {
      const keys = document.getElementById('keys');
      const text = keys.firstChild;
      const from = text.data.indexOf('+');
      const top = (i) => { const range = document.createRange(); range.setStart(text, i); range.setEnd(text, i + 1); return range.getBoundingClientRect().top; };
      const found = [];
      for (let width = 200; width <= 420; width++) {
        keys.style.width = `${width}px`;
        if (top(from) !== top(text.data.indexOf('-', from))) found.push(width);
      }
      keys.style.width = '';
      return found;
    });
    assert.deepEqual(parted, [], 'the key guide breaks before the minus');
    await page.tap('#close-shapes');
    assert.deepEqual(await area(), start);

    // 39: the screens after it, with their messages.
    await page.waitForTimeout(350);
    await page.tap('#unfold');
    await fine('the opening');
    await page.waitForSelector('#finish:not(.opening)');
    await page.waitForTimeout(350);
    const flake = await page.locator('#flake').boundingBox();
    assert.ok(Math.min(flake.width, flake.height) >= 0.85 * size[0], 'the flake is as large as fits');
    const say = (id, code) => page.evaluate(([one, text]) => { document.getElementById(one).textContent = text; }, [id, message(code)]);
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

for (const size of PHONES) {
  test(`29, 39: at ${size.join(' by ')} Surprise fits, in every state`, async () => {
    const app = await open(phone(size));
    const { page } = app;
    const fine = async (state) => assert.deepEqual(await faults(page), [], state);
    const start = await page.locator('#area').boundingBox();
    const inView = async (state) => {
      const [area, mystery] = await Promise.all(['#area', '#mystery'].map((id) => page.locator(id).boundingBox()));
      for (const p of [[0, 0], [100, 0], [75, 43.3]]) {
        const [x, y] = await app.place(p);
        assert.ok(x > 15 && x < size[0] - 15 && y > area.y && y < area.y + area.height, `${state}: ${p} is at ${x}, ${y}`);
        assert.ok(x > mystery.x + mystery.width || y < mystery.y, 'the question mark covers paper');
      }
    };
    await app.mode('surprise');
    assert.deepEqual(await page.locator('#area').boundingBox(), start, 'the drawing area never moved');
    assert.ok(await scaleOf(app) >= (size[1] === 664 ? 3.8 : 2.6), `${await scaleOf(app)} points for each mm`);
    await fine('start');
    await inView('start');
    await app.drag([polar(30, -4), polar(30, 34)]);
    assert.ok(await page.isVisible('#flip'));
    await fine('three buttons');
    await page.tap('#cut');
    await page.focus('#stage');
    await page.keyboard.press('ArrowUp');
    await fine('the key guide');
    await app.shapes('house');
    await fine('the Shapes sheet');
    await inView('the Shapes sheet');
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
  await app.mode('surprise');
  for (const [width, height] of [[844, 340], [768, 1024], [1280, 720]]) {
    await app.page.setViewportSize({ width, height });
    await app.settle();
    assert.deepEqual(await faults(app.page), [], `Surprise, ${width} by ${height}`);
  }
  await app.mode('design');
  await app.shapes('heart');
  for (const [width, height] of [[844, 340], [768, 1024], [1280, 720]]) {
    await app.page.setViewportSize({ width, height });
    await app.settle();
    assert.deepEqual(await faults(app.page), [], `the Shapes sheet, ${width} by ${height}`);
  }
  await app.page.tap('#close-shapes');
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

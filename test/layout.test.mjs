// Criterion 21: everything fits, nothing overlaps, and everything is large enough to touch.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { message } from '../src/rules.js';
import { DIAMOND, openClose as open } from './browser.mjs';
import { polar } from './drawing.mjs';
import { CODES, PHONES, computer, faults, filled, hasRoom, phone, scaleOf } from './screen.mjs';

/** Every hint in the code, so that a new one is measured too. */
const HINTS = [...(await readFile(new URL('../src/ui.js', import.meta.url), 'utf8')).match(/function hint\(\) \{[^]*?\n\}/)[0].matchAll(/'([A-Z][^']{10,})'/g)].map((m) => m[1]);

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
    for (const { name, width, height } of await app.dots()) assert.deepEqual([width, height].map(Math.round), [44, 44], name);
    await app.view('whole');
    await fine('the whole flake');
    await page.tap('#cancel');
    await app.tool('free');
    await app.view('triangle');
    await fine('Folded');
    assert.equal(await app.hint(), 'Dotted lines show the paper you cut away');
    await app.drag([polar(30, -4), polar(30, 34)]);
    await fine('a splitting line in Folded');
    await page.tap('#cancel');
    await app.view('close');
    await app.drag([[30, -18], [30, 18]]);
    assert.ok(await page.isVisible('#flip'));
    await fine('a splitting line');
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
    for (const text of HINTS) {
      await page.evaluate((words) => { const hint = document.getElementById('hint'); hint.hidden = false; hint.textContent = words; document.getElementById('message').textContent = ''; }, text);
      assert.ok(await page.evaluate(() => { const [h, n] = ['hint', 'notes'].map((id) => document.getElementById(id)); return h.scrollWidth <= h.clientWidth && h.getBoundingClientRect().height <= n.clientHeight; }), `${text} is clipped`);
      await fine(text);
    }
    await page.focus('#stage');
    await page.keyboard.press('ArrowUp');
    await fine('the key guide');
    assert.ok(await page.isVisible('#keys'));
    assert.ok(await hasRoom(page), 'the key guide has room');
    await page.tap('#cancel');
    await page.tap('#tool');
    await fine('the tool menu');
    await page.keyboard.press('Escape');
    for (const label of ['Easy', 'Medium', 'Hard', 'Expert']) {
      await page.evaluate((name) => { for (const e of document.querySelectorAll('#level .labels span')) e.classList.toggle('now', e.textContent === name); }, label);
      await fine(label);
    }
    assert.deepEqual(await area(), start, 'the drawing area never moved');

    // 28: the Shapes sheet, with the close-up wholly in view above it.
    await app.shapes();
    await fine('the Shapes sheet');
    const above = await area();
    for (let i = 0; i < 2; i++) {
      for (const p of i ? [[100, 0], [75, 43.3], [50, 86.6], [0, 0]] : [[100, 0], [75, 43.3], [75, -43.3], [0, 0]]) {
        const [x, y] = await app.place(p);
        assert.ok(x >= 15.9 && x <= size[0] - 15.9 && y > above.y && y < above.y + above.height, `${p} is at ${x}, ${y}`);
      }
      await app.turn();
    }
    for (const name of ['circle', 'skates', 'stockings', 'nativity', 'dog', 'bird']) { // one of each set
      await app.shape(name);
      await fine(name);
      assert.deepEqual(await area(), above);
    }
    for (const code of ['bridge', 'small', 'shape-off', 'shape-centre', 'shape-none', 'smallest', 'largest']) {
      await page.evaluate((text) => { document.getElementById('hint').hidden = true; document.getElementById('message').textContent = text; }, message(code));
      await fine(`the sheet and ${code}`);
    }
    await app.view('whole');
    await fine('the sheet and the whole flake');
    for (let i = 0; i < 6; i++) {
      const [x, y] = await app.place(polar(100, 60 * i));
      assert.ok(x >= 15.9 && x <= size[0] - 15.9 && y > above.y && y < above.y + above.height, `the whole flake is in view: ${x}, ${y}`);
    }
    await app.view('close');
    await page.focus('#stage');
    await page.keyboard.press('ArrowDown');
    await page.evaluate(() => { document.getElementById('message').textContent = ''; document.getElementById('hint').hidden = true; document.getElementById('keys').hidden = false; });
    await fine('the key guide for a shape');
    assert.ok(await hasRoom(page), 'the key guide for a shape has room');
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
    assert.ok(Math.min(flake.width, flake.height) >= (size[1] < 600 ? 0.77 : 0.85) * size[0], 'the flake is as large as fits');
    const say = (id, code) => page.evaluate(([one, text]) => { document.getElementById(one).textContent = text; }, [id, message(code)]);
    await fine('your snowflake');
    // S13: each label in turn, with more cuts than one digit holds.
    for (const label of ['Easy', 'Medium', 'Hard', 'Expert']) {
      await page.evaluate((name) => {
        document.getElementById('count').textContent = '12 cuts';
        for (const one of document.querySelectorAll('#scale .labels span')) one.classList.toggle('now', one.textContent === name);
      }, label);
      await fine(`12 cuts, ${label}`);
    }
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
  test(`29, 39: at ${size.join(' by ')} Folded fits, in every state, and the triangle is all in view`, async () => {
    const app = await open(phone(size));
    const { page } = app;
    const fine = async (state) => assert.deepEqual(await faults(page), [], state);
    const start = await page.locator('#area').boundingBox();
    const inView = async (state) => {
      const area = await page.locator('#area').boundingBox();
      for (const p of [[0, 0], [100, 0], [75, 43.3]]) {
        const [x, y] = await app.place(p);
        assert.ok(x > 15 && x < size[0] - 15 && y > area.y && y < area.y + area.height, `${state}: ${p} is at ${x}, ${y}`);
      }
    };
    await app.view('triangle');
    assert.deepEqual(await page.locator('#area').boundingBox(), start, 'the drawing area never moved');
    assert.ok(await scaleOf(app) >= (size[1] === 664 ? 3.7 : 2.6), `${await scaleOf(app)} points for each mm`);
    await fine('start');
    await inView('start');
    await app.drag([polar(30, -4), polar(30, 34)]);
    assert.ok(await page.isVisible('#flip'));
    await fine('a splitting line');
    await page.tap('#cut');
    await page.focus('#stage');
    await page.keyboard.press('ArrowUp');
    await fine('the key guide');
    await app.shapes('house');
    await fine('the Shapes sheet');
    await inView('the Shapes sheet');
  });
}

for (const size of [[768, 1024], [844, 340]]) {
  test(`37: at ${size.join(' by ')} nothing overlaps or is cut off in any state, and drawing never scrolls the page`, async () => {
    const app = await open(phone(size, { reducedMotion: 'reduce' }));
    const { page } = app;
    const fine = async (state) => {
      assert.deepEqual(await faults(page), [], state);
      assert.deepEqual(await page.evaluate(() => [scrollX, scrollY, document.getElementById('app').scrollTop, document.documentElement.scrollTop]), [0, 0, 0, 0], `${state}: it scrolled`);
    };
    const say = async (id, code) => {
      await page.evaluate(([one, text]) => { document.getElementById('hint').hidden = true; document.getElementById(one).textContent = text; }, [id, message(code)]);
      await fine(code);
    };
    await fine('start');
    // Strokes in every direction, from edge to edge of the drawing area.
    const { x, y, width, height } = await page.locator('#area').boundingBox();
    const [left, right, top, bottom] = [x + 20, x + width - 20, y + 20, y + height - 20];
    for (const stroke of [[[left, top], [left, bottom]], [[left, bottom], [left, top]], [[left, top], [right, top]], [[right, top], [left, top]], [[left, bottom], [right, top]], [[right, top], [left, bottom]]]) {
      await app.drag(stroke, { onPage: true, steps: 4 });
      await fine(`a stroke ${stroke}`);
      if (await page.isVisible('#cancel')) await page.tap('#cancel');
    }
    await app.cut(DIAMOND);
    await app.tool('line');
    await app.drag([[30, 0], [36, 10]]);
    await fine('a waiting line');
    await app.view('whole');
    await fine('the whole flake');
    await page.tap('#cancel');
    await app.tool('free');
    await app.view('triangle');
    await fine('Folded');
    assert.equal(await app.hint(), 'Dotted lines show the paper you cut away');
    await app.drag([polar(30, -4), polar(30, 34)]);
    await fine('a splitting line in Folded');
    await page.tap('#cancel');
    await app.view('close');
    await app.drag([[30, -18], [30, 18]]);
    assert.ok(await page.isVisible('#flip'));
    await fine('a splitting line');
    for (const code of CODES) await say('message', code);
    await page.focus('#stage');
    await page.keyboard.press('ArrowUp');
    assert.ok(await page.isVisible('#keys') && await hasRoom(page));
    await fine('the key guide');
    await page.tap('#cancel');
    await page.tap('#tool');
    await fine('the tool menu');
    await page.keyboard.press('Escape');
    for (const mode of ['the close-up', 'Folded']) {
      await app.view(mode === 'Folded' ? 'triangle' : 'close');
      await fine(mode);
      await app.shapes();
      await fine(`the Shapes sheet in ${mode}`);
      await app.shape('tree');
      await app.drag([[60, 5], [45, 5]]);
      await fine(`a shape in ${mode}`);
      await page.tap('#close-shapes');
    }
    await app.unfold();
    await fine('your snowflake');
    await say('saved', 'not-saved');
    await app.printScreen();
    await fine('print');
    await say('printed', 'not-printed');
  });
}

test('17: only the next step is filled, and what is chosen has a thick outline', async () => {
  for (const [options, wide] of [[phone(PHONES[0], { reducedMotion: 'reduce' }), false], [computer(undefined, { reducedMotion: 'reduce' }), true]]) {
    const app = await open(options);
    const { page } = app;
    const is = async (ids, state) => {
      if (wide) await page.mouse.move(5, 5); // off the button, which is darker under it
      assert.deepEqual(await filled(page), ids, `${wide ? 'a computer' : 'a phone'}, ${state}`);
    };
    await is([], 'nothing drawn');
    await app.drag(DIAMOND);
    await is(['cut'], 'a line waits');
    await app.drag([[8, -1], [14, 5], [23, -1]]);
    await is([], 'a line that cannot be cut');
    await app.press('#cancel');
    await app.cut(DIAMOND);
    await is(['unfold'], 'a cut');
    if (!wide) {
      const edge = (id) => page.evaluate((one) => getComputedStyle(document.getElementById(one), '::before').borderTopWidth, id);
      for (const [view, id] of [['center', 'center'], ['triangle', 'fold']]) {
        await app.view(view);
        await is(['unfold'], `${id} is on`);
        assert.equal(await edge(id), '2px', `${id} is on`);
        await app.press(`#${id}`);
        await app.view(view === 'center' ? 'close' : 'whole');
        assert.equal(await edge(id), '1px', `${id} is off`);
      }
      await app.press('#tool');
      await is([], 'the tool menu, over the rest');
      await page.keyboard.press('Escape');
    }
    await app.shapes();
    await is(wide ? ['unfold'] : [], 'the shapes');
    await app.shape('house');
    await is([wide ? 'cut' : 'cut-out'], 'a waiting shape');
    // Told apart without color: the outline, and the shape in it.
    const [on, off] = await page.evaluate(() => ['true', 'false'].map((chosen) => { const css = getComputedStyle(document.querySelector(`#shape [aria-checked=${chosen}]`)); return [css.boxShadow, css.borderTopColor]; }));
    assert.ok(on[0] !== 'none' && off[0] === 'none' && on[1] !== off[1]);
    await app.press(wide ? '#cancel' : '#close-shapes');
    await app.unfold();
    await is(['to-print'], 'your snowflake');
    await app.printScreen();
    await is(['print'], 'Print');
  }
});

test('19: every hint in the designer, and none speaks of a fold line', async () => {
  assert.ok(HINTS.length >= 13 && HINTS.every((text) => !/fold line/.test(text)), String(HINTS));
  for (const mouse of [false, true]) {
    const app = await open({ mouse, reducedMotion: 'reduce' });
    const is = async (text) => assert.equal(await app.hint(), text);
    for (const tool of ['line', 'curve', 'free']) {
      await app.tool(tool);
      await is('Draw on the paper');
    }
    await app.view('triangle');
    await is('Draw on the paper');
    await app.view('close');
    await app.tool('line');
    await app.drag([[36, 9], [44, 13]]);
    await is(`${mouse ? 'Click' : 'Tap'} Cut, or move the dots`);
    await app.press('#cancel');
    await app.drag([[30, 0], [32, 4]]);
    await is('Drag on to add a corner');
    await app.press('#cancel');
    await app.tool('free');
    await app.cut(DIAMOND);
    for (const tool of ['line', 'curve', 'free']) {
      await app.tool(tool);
      await is('Draw another cut');
    }
    await app.view('triangle');
    await is('Dotted lines show the paper you cut away');
  }
});

test('it uses the whole screen when that changes, and a phone on its side keeps the drawing beside the controls', async () => {
  const app = await open();
  await app.tool('line');
  await app.drag([[46, 0], [60, 12]]);
  await app.page.setViewportSize({ width: 844, height: 340 });
  await app.settle();
  const [area, zoom, cut] = await Promise.all(['#area', '#zoom', '#cut'].map((id) => app.page.locator(id).boundingBox()));
  assert.ok(area.height === 340 && zoom.x >= area.x + area.width && cut.y + cut.height <= 340);
  const [dot] = (await app.dots()).map((d) => d.at);
  const at = await app.place([46, 0]);
  assert.ok(Math.hypot(dot[0] - at[0], dot[1] - at[1]) < 0.5, 'the dots moved with the flake');
  for (const [width, height] of [[768, 1024]]) {
    await app.page.setViewportSize({ width, height });
    await app.settle();
    assert.deepEqual(await faults(app.page), [], `${width} by ${height}`);
  }
  await app.drag([[60, 12], [80, 0]]);
  await app.page.tap('#cut');
  await app.view('triangle');
  for (const [width, height] of [[844, 340], [768, 1024]]) {
    await app.page.setViewportSize({ width, height });
    await app.settle();
    assert.deepEqual(await faults(app.page), [], `Folded, ${width} by ${height}`);
  }
  await app.view('close');
  await app.shapes('heart');
  for (const [width, height] of [[844, 340], [768, 1024]]) {
    await app.page.setViewportSize({ width, height });
    await app.settle();
    assert.deepEqual(await faults(app.page), [], `the Shapes sheet, ${width} by ${height}`);
  }
  await app.page.tap('#close-shapes');
  await app.unfold();
  await app.printScreen();
  for (const screen of ['print', 'your snowflake']) {
    for (const [width, height] of [[844, 340], [768, 1024]]) {
      await app.page.setViewportSize({ width, height });
      await app.settle();
      assert.deepEqual(await faults(app.page), [], `${screen}, ${width} by ${height}`);
    }
    await app.page.tap(screen === 'print' ? '#close' : '#keep-designing');
    await app.page.waitForTimeout(350);
  }
});

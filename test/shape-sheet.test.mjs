// Criterion 28: the Shapes sheet, with real touches.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { unfold } from '../src/geometry.js';
import { dragTo, resize } from '../src/placing.js';
import { firstFit, newDesign, tryCut } from '../src/rules.js';
import { DIAMOND, openClose as open } from './browser.mjs';
import { polar } from './drawing.mjs';
import { PHONES, apart, computer, cutTinted, phone, refused, scaleOf } from './screen.mjs';

const CHOOSE = 'Choose a shape';
const DRAG = 'Drag it to move, or the corner to resize';
const EDGES = ['point', 'valley'];
const isOpen = (app) => app.page.isVisible('#shape-sheet');
const pressed = (app, name) => app.page.getAttribute(`#shape [value=${name}]`, 'aria-checked');
const wait = (app) => app.page.waitForTimeout(350); // a press this soon after another counts as a double tap
/** Everything about a waiting shape that can be seen. */
const look = async (app) => [await app.copies(), await app.copies('fall'), await app.ink(), await app.level(), await app.ready('cut-out')];
/** The same flake as the engine makes with this cut. */
async function isFlake(app, cut, design = newDesign()) {
  const made = tryCut(design, cut);
  assert.ok(made.ok, made.message);
  const far = apart(await app.flake(), unfold(made.design.outline));
  assert.ok(far < 0.05, `${JSON.stringify(cut)} is ${far} mm off`);
  return made.design;
}

const OLD = ['house', 'tree', 'heart']; // whose size range is the widest
// As the spec has them.
const LISTED = {
  Basics: ['Circle', 'Diamond', 'Triangle', 'Star', 'Hexagon'],
  Winter: ['Snowman', 'Mittens', 'Skates'],
  Holiday: ['Tree', 'Bell', 'Stockings'],
  Faith: ['Nativity', 'Angel', 'Star of Bethlehem', 'Cross'],
  Home: ['House', 'Heart', 'Family', 'Cat', 'Dog'],
  Nature: ['Flower', 'Leaf', 'Bird', 'Deer'],
};
const tab = async (app, name) => { await wait(app); await app.press(`#sets [value=${name}]`); };
const inSheet = (app) => app.page.evaluate(() => {
  const own = document.getElementById('sets');
  const strip = own.getBoundingClientRect();
  const tabs = [...own.children].map((e) => { const { left, right } = e.getBoundingClientRect(); return { name: e.value, left, right, whole: left >= strip.left && right <= strip.right + 0.5, seen: right > strip.left + 4 && left < strip.right - 4 }; });
  return { tabs, chosen: own.querySelector('[aria-checked=true]').value, at: own.scrollLeft, page: [scrollX, scrollY, document.getElementById('app').scrollLeft] };
});

test('8, 10: six sets hold the 24 shapes in order, it opens on Basics and later on the last one, and looking at a set leaves a waiting shape alone', async () => {
  for (const options of [{}, computer()]) {
    const app = await open(options);
    const { page } = app;
    const names = () => page.locator('#shape button').evaluateAll((all) => all.map((e) => e.getAttribute('aria-label')));
    await app.shapes();
    assert.equal((await inSheet(app)).chosen, 'Basics');
    assert.deepEqual(await page.locator('#sets button').allTextContents(), Object.keys(LISTED));
    for (const [set, shapes] of Object.entries(LISTED)) {
      await tab(app, set);
      assert.deepEqual(await names(), shapes);
      assert.deepEqual(await page.locator('#shape button').evaluateAll((all) => all.map((e) => [e.title, e.textContent, e.querySelector('svg').getBoundingClientRect().height >= 30])), shapes.map((name) => [name, '', true]));
      assert.equal(await page.locator('#shape [aria-checked=true]').count(), 0, 'choosing a set chooses no shape');
    }
    await app.shape('deer');
    const before = await look(app);
    await tab(app, 'Faith');
    assert.deepEqual([await look(app), await page.locator('#shape [aria-checked=true]').count()], [before, 0]);
    await tab(app, 'Nature');
    assert.equal(await pressed(app, 'deer'), 'true');
    await tab(app, 'Faith');
    await page.keyboard.press('Escape');
    await app.shapes();
    assert.deepEqual([(await inSheet(app)).chosen, await names(), await app.ink()], ['Faith', LISTED.Faith, '']);
    await page.reload();
    await app.shapes();
    assert.equal((await inSheet(app)).chosen, 'Basics');
    assert.deepEqual(app.errors, []);
  }
});

test('9: at every phone size the tabs slide under a finger, the chosen one comes wholly into view with part of another cut off, and Close and the page stay put', async () => {
  for (const size of [...PHONES, [844, 340]]) {
    const app = await open(phone(size));
    const { page } = app;
    await app.shapes();
    const [sheet, close] = [await page.locator('#shape-sheet').boundingBox(), await page.locator('#close-shapes').boundingBox()];
    assert.ok(sheet.height <= 158, `the sheet is ${sheet.height} tall`);
    const check = async (state) => {
      const { tabs, chosen, page: scrolled } = await inSheet(app);
      assert.ok(tabs.find(({ name }) => name === chosen).whole, `${size}: ${state} is not in view`);
      assert.ok(tabs.some(({ whole, seen }) => seen && !whole), `${size}: ${state}: nothing shows that there is more`);
      assert.deepEqual([scrolled, await page.locator('#close-shapes').boundingBox()], [[0, 0, 0], close]);
    };
    await check('Basics');
    for (const name of [...Object.keys(LISTED), 'Basics', 'Home', 'Winter']) {
      await page.focus('#sets [aria-checked=true]');
      await page.evaluate((value) => document.querySelector(`#sets [value=${value}]`).click(), name);
      await check(name);
    }
    // A finger slides them, and nothing else, until the last is reached.
    const strip = await page.locator('#sets').boundingBox();
    const y = strip.y + strip.height / 2;
    for (let i = 0; i < 3; i++) await app.drag([[strip.x + strip.width - 10, y], [strip.x + 10, y + 8]], { onPage: true });
    const { tabs, at, chosen, page: scrolled } = await inSheet(app);
    assert.deepEqual([at > 50, tabs.at(-1).whole, chosen, scrolled], [true, true, 'Winter', [0, 0, 0]], `${size}`);
    await app.context.close();
  }
});

test('28: the sheet opens with nothing chosen, and Cut it out then says to choose', async () => {
  const app = await open();
  const { page } = app;
  assert.equal(await page.textContent('#tools'), '\n    Draw\n    Shapes\n  ');
  await app.shapes();
  assert.deepEqual(await page.locator('#shape [aria-checked=true]').count(), 0);
  assert.deepEqual([await app.hint(), await app.ink(), await page.isVisible('#size'), await app.ready('cut-out')], [CHOOSE, '', false, false]);
  assert.ok(!(await page.isVisible('#tools')) && !(await page.isVisible('#actions')));
  await page.locator('#cut-out').tap({ force: true });
  assert.deepEqual([await app.message(), await page.getAttribute('#notes', 'class'), await isOpen(app)], [CHOOSE, 'fine', true]);
  // Neither a tap nor a drag does anything until there is a shape.
  await app.drag(DIAMOND);
  await app.tap([60, 0]);
  assert.deepEqual([await app.count(), await app.ink(), await app.hint(), await app.ready('undo')], [0, '', CHOOSE, false]);
  await app.shape('house');
  assert.deepEqual([await app.hint(), await app.ink(), await app.ready('cut-out'), await app.count()], [DRAG, 'live', true, 0]);
  assert.equal((await app.copies()).length, 12);
  assert.deepEqual(app.errors, []);
});

for (const size of PHONES) {
  test(`28: at ${size.join(' by ')}, in both Turn positions and the whole view, a shape starts on the centered crease, is dragged to the other, resized and cut`, async () => {
    for (const [i, edge] of EDGES.entries()) {
      for (const whole of i ? [false] : [false, true]) { // Turn counts only in the close-up
        const app = await open(phone(size));
        if (i) await app.turn();
        if (whole) await app.view('whole');
        const name = OLD[i + 2 * Number(whole)];
        await app.shapes(name);
        let cut = firstFit(newDesign(), name, 24, edge);
        const crease = i ? 30 : 0;
        const middle = polar(cut.at + 12, crease);
        // Held by its middle, along this crease, and then across to the next one.
        await app.drag([middle, polar(55, crease)]);
        cut = dragTo(cut, polar(55, crease));
        assert.equal(cut.edge, edge);
        const over = polar(60, crease + (i ? -30 : 30));
        await app.drag([polar(55, crease), over]);
        cut = dragTo(cut, over);
        assert.notEqual(cut.edge, edge);
        await app.pull(5);
        const { height } = await app.waiting();
        assert.ok(height > 24.5 && !Number.isInteger(height), `${height}`);
        cut = resize(cut, height);
        assert.ok(await app.ready('cut-out'), await app.message());
        await app.page.tap('#cut-out');
        await app.settle();
        assert.deepEqual([await app.count(), await isOpen(app), await app.page.evaluate(() => document.activeElement.id)], [1, false, 'stage']);
        await isFlake(app, cut);
        assert.deepEqual(app.errors, []);
        await app.context.close();
      }
    }
  });
}

test('16: a slow drag of the handle gives any size, stops at both ends with a message, and never moves the middle', async () => {
  for (const turned of [false, true]) {
    const app = await open();
    if (turned) await app.turn();
    await app.shapes('tree');
    const edge = EDGES[Number(turned)];
    const middle = Array.from({ length: 90 }, (_, i) => i).find((r) => tryCut(newDesign(), { type: 'shape', shape: 'tree', edge, at: r - 20, height: 40 }).ok);
    const start = await app.waiting();
    await app.drag([polar(start.at + 12, turned ? 30 : 0), polar(middle, turned ? 30 : 0)]);
    const LEAST = 'That is as small as scissors can manage.';
    const MOST = 'That is as large as this shape goes.';
    const { at, height: first } = await app.waiting();
    assert.equal(first, 24);
    const [x, y] = await app.handle();
    const sizes = [];
    const step = async (by) => {
      await app.touch('touchMove', [x + by, y + by]);
      await app.settle();
      const { at: now, height } = await app.waiting();
      assert.ok(Math.abs(now + height / 2 - at - 12) < 0.02, 'the middle has moved');
      const all = await app.copies();
      assert.equal(all.length, 12);
      return height;
    };
    await app.touch('touchStart', [x, y]);
    for (let by = 6; by <= 60; by += 1.5) sizes.push(await step(by));
    assert.deepEqual([sizes.at(-1), await app.message(), await app.hint()], [40, MOST, null]);
    assert.ok(sizes.slice(1).every((size, i) => size - sizes[i] < 1.2 && size >= sizes[i]), String(sizes));
    assert.ok(sizes.filter((size) => size % 1).length > 10, 'sizes between whole mm');
    await step(0);
    assert.equal(await app.hint(), 'Bigger or smaller, to any size that fits');
    const down = [];
    for (let by = -6; by >= -60; by -= 1.5) down.push(await step(by));
    assert.deepEqual([down.at(-1), await app.message(), await app.ready('cut-out')], [11, LEAST, true]);
    await app.lift();
    await app.settle();
    // By keys it goes on from there.
    await app.page.waitForTimeout(80);
    assert.deepEqual([await app.size(), await app.page.textContent('#said')], [11, `Tree, 11 mm, on a fold line ${turned ? 'between two points' : 'to a point'}`]);
    await app.page.focus('#stage');
    await app.page.keyboard.press('-');
    assert.equal(await app.message(), LEAST);
    await app.page.keyboard.press('+');
    assert.deepEqual([(await app.waiting()).height, await app.message()], [13, '']);
    await app.context.close();
  }
});

test('15, 18: a tap on the handle does nothing, a near miss outside the frame resizes, a cancelled drag puts the size back, and a screen reader moves the slider', async () => {
  const app = await open();
  const { page } = app;
  await app.shapes('house');
  const before = await look(app);
  const middle = async () => { const { at, height } = await app.waiting(); return at + height / 2; };
  const from = await middle();
  const [x, y] = await app.handle();
  for (const at of [[x, y], [x + 20, y + 20]]) {
    await page.touchscreen.tap(...at);
    await app.settle();
    assert.deepEqual(await look(app), before);
  }
  await app.slide([[x, y], [x + 20, y + 20]], { onPage: true });
  await app.settle();
  assert.notDeepEqual((await look(app))[0], before[0]);
  await app.touch('touchCancel');
  await app.settle();
  assert.deepEqual(await look(app), before);
  await app.drag([[x + 24, y + 24], [x + 34, y + 34]], { onPage: true });
  assert.ok(await app.size() > 24);
  assert.ok(Math.abs(await middle() - from) < 0.02, 'and it has not jumped to the finger');
  // A step of the slider's own, up or down, is 2 mm.
  const first = await app.size();
  for (const [by, more] of [[1, 2], [5, 4], [-1, 2]]) {
    const size = first + more;
    await page.evaluate((n) => { const e = document.getElementById('size'); e.value = Number(e.value) + n; e.dispatchEvent(new Event('input', { bubbles: true })); }, by);
    assert.deepEqual([await app.size(), await page.getAttribute('#size', 'aria-valuetext')], [size, `House, ${size} mm`]);
  }
  assert.deepEqual(await page.evaluate(() => { const { min, max, value } = document.getElementById('size'); return [min, max, value]; }), ['10', '40', String(first + 2)]);
  assert.deepEqual(app.errors, []);
});

test('28: the paper that goes is the paper tinted, on the first cut and beside others', async () => {
  const app = await open();
  await app.shapes('tree');
  assert.ok(await cutTinted(app, 'cut-out') > 100);
  await app.shapes('heart');
  await app.drag([polar(60, 0), polar(50, 30)]);
  assert.ok(await app.ready('cut-out'), await app.message());
  assert.ok(await cutTinted(app, 'cut-out') > 100);
});

test('28: a shape can be held anywhere on it, and a tap or drag elsewhere brings its middle to the finger', async () => {
  const app = await open();
  await app.shapes('house');
  const start = firstFit(newDesign(), 'house', 24);
  const middle = () => app.page.evaluate(() => {
    const { left, right, top, bottom } = document.querySelector('#main .line').getBoundingClientRect();
    return [(left + right) / 2, (top + bottom) / 2];
  });
  const before = await middle();
  await app.tap([start.at + 4, 5]);
  assert.deepEqual(await middle(), before, 'a tap on it moves nothing');
  const scale = await scaleOf(app);
  await app.drag([[start.at + 4, 5], [start.at - 6, 5]]);
  assert.ok(Math.abs((await middle())[1] - before[1] - 10 * scale) < 1, 'it moves as far as the finger');
  await app.tap([30, 6]);
  const at = await app.place([30, 0]);
  assert.ok(Math.abs((await middle())[1] - at[1]) < 1, 'and a tap elsewhere brings it there');
  await app.drag([polar(80, 22), polar(60, 28)]);
  assert.ok(await app.ready('cut-out'), await app.message());
  await app.page.tap('#cut-out');
  await app.settle();
  await isFlake(app, dragTo(start, polar(60, 28)));
});

test('28: a drag that is interrupted puts the shape back, and Cut it out by key while it is dragged cuts it as it was', async () => {
  const app = await open();
  await app.shapes('heart');
  const before = await look(app);
  const [from, to] = [polar(82, 0), polar(50, 30)];
  const second = () => app.page.evaluate(() => document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 99, isPrimary: false })));
  for (const stop of [() => app.touch('touchCancel'), second]) {
    await app.slide([from, to]);
    await app.settle();
    assert.notDeepEqual((await look(app))[0], before[0]);
    await stop();
    await app.settle();
    assert.deepEqual([await look(app), await app.message()], [before, '']);
    if (stop === second) await app.lift();
    await app.settle();
    assert.deepEqual(await look(app), before);
  }
  await app.slide([from, to]);
  await app.page.evaluate(() => document.getElementById('cut-out').click());
  await app.lift();
  await app.settle();
  assert.deepEqual([await app.count(), await isOpen(app)], [1, false]);
  await isFlake(app, firstFit(newDesign(), 'heart', 24));
});

test('28: Undo and Redo step through cuts while a shape waits, which is judged again and is no step itself', async () => {
  const app = await open();
  await app.cut(DIAMOND);
  await app.shapes('house');
  await app.drag([polar(60, 30), polar(62, 0)]);
  const before = await look(app);
  assert.deepEqual([before[2], before[4]], ['waiting', false]);
  await app.page.tap('#undo');
  assert.deepEqual([await app.count(), await app.ink(), await app.ready('cut-out'), await isOpen(app), await app.ready('undo')], [0, 'live', true, true, false]);
  assert.deepEqual(await app.copies(), before[0], 'and it has not moved');
  await app.page.tap('#redo');
  assert.deepEqual([await app.count(), await look(app)], [1, before]);
  await app.page.keyboard.press('Control+z');
  assert.equal(await app.count(), 0);
  await app.page.tap('#cut-out');
  assert.deepEqual([await app.count(), await app.ready('redo')], [1, false]);
  await app.page.tap('#undo');
  assert.equal(await app.count(), 0);
});

test('28: Close and Escape cut nothing, drop the shape, and leave the tool, the view and Undo as they were', async () => {
  const app = await open();
  await app.cut(DIAMOND);
  await app.tool('curve');
  await app.turn();
  const now = async () => [await app.design(), await app.page.textContent('#tool'), await app.page.getAttribute('#turn', 'aria-label'), await app.place([50, 0]), await app.level(), await app.ink(), await app.hint()];
  const before = await now();
  for (const close of [() => app.page.tap('#close-shapes'), () => app.page.keyboard.press('Escape')]) {
    await app.shapes('tree');
    await app.drag([polar(60, 0), polar(50, 30)]);
    await close();
    await app.settle();
    assert.deepEqual([await isOpen(app), await now()], [false, before]);
    await wait(app);
  }
  await app.shapes();
  assert.equal(await app.page.locator('#shape [aria-checked=true]').count(), 0, 'it opens with nothing chosen again');
});

test('28: a line that Redo brings back under the open sheet stays until a shape is chosen, without its dots, and choosing drops it', async () => {
  const app = await open();
  await app.drag([[8, -1], [14, 5], [23, -1]]); // which cannot be cut
  const line = () => app.page.getAttribute('#main .line', 'd');
  const [drawn, message, dots] = [await line(), await app.message(), await app.dots()];
  assert.ok(message && dots.length);
  const under = async () => { await app.page.tap('#undo'); await app.shapes(); await app.page.tap('#redo'); };
  await under();
  assert.deepEqual([await line(), await app.dots(), await app.message(), await app.hint()], [drawn, [], '', CHOOSE]);
  await app.page.tap('#close-shapes');
  await app.settle();
  assert.deepEqual([await line(), await app.dots(), await app.message()], [drawn, dots, message]);
  await under();
  await app.shape('heart');
  assert.notEqual(await line(), drawn);
  await app.page.tap('#close-shapes');
  assert.deepEqual([await app.ink(), await app.dots(), await app.count(), await app.ready('undo')], ['', [], 0, false]);
});

test('19, 28: every reason a shape cannot be cut is shown and said again by Cut it out, and changes nothing', async () => {
  const app = await open();
  await app.cut(DIAMOND);
  const cases = [
    [polar(62, 0), 'A shape needs uncut fold behind it. Slide it along.'],
    [polar(72, 30), 'That leaves a strip too thin to survive. Leave more paper here.'],
    [polar(21, 30), 'The center holds the flake together. Slide the shape away from it.'],
  ];
  await app.shapes('heart');
  await app.page.evaluate(() => {
    window.heard = [];
    new MutationObserver(() => { const { textContent } = document.getElementById('message'); if (textContent) window.heard.push(textContent); }).observe(document.getElementById('message'), { childList: true });
  });
  for (const [at, text] of cases) {
    await app.tap(at);
    assert.deepEqual([await app.message(), await app.ink(), await app.ready('cut-out')], [text, 'waiting', false]);
    assert.ok(await app.page.getAttribute('#main .spot', 'd'), 'the problem is outlined');
    await app.page.evaluate(() => { window.heard = []; });
    await refused(app, text, () => app.page.locator('#cut-out').tap({ force: true }));
    assert.deepEqual([await app.page.evaluate(() => window.heard), await isOpen(app)], [[text], true]);
  }
  await app.tap(polar(50, 30));
  assert.deepEqual([await app.message(), await app.ink()], ['', 'live']);
});

test('19: a shape gets the largest size that fits, then none, and Undo brings it in again', async () => {
  const app = await open();
  const NONE = 'There is no room left for this shape. Undo a cut to make room.';
  const said = async () => { await app.page.waitForTimeout(80); return app.page.textContent('#said'); };
  const sizes = [];
  for (let n = 0; n < 30; n++) {
    await app.shapes('heart');
    if (await app.message()) break;
    sizes.push(Number(/^Heart, (\d+) mm/.exec(await said())[1]));
    await app.page.tap('#cut-out');
  }
  assert.deepEqual([sizes[0], sizes.at(-1)], [24, 14]);
  const count = await app.count();
  assert.deepEqual([await app.message(), await app.ink(), await app.ready('cut-out'), await app.page.isVisible('#size'), await pressed(app, 'heart')], [NONE, '', false, false, 'true']);
  assert.deepEqual(await app.copies(), []);
  await refused(app, NONE, () => app.page.locator('#cut-out').tap({ force: true }));
  await app.drag([polar(60, 0), polar(40, 0)]); // there is nothing to drag
  assert.equal(await app.message(), NONE);
  // When Undo makes room, the shape that appears is said, as when it is chosen.
  await app.page.tap('#undo');
  assert.deepEqual([await app.message(), await app.ink()], ['', 'live']);
  assert.match(await said(), /Heart, 14 mm, on a fold line (to a point|between two points)$/);
  await app.page.tap('#redo');
  await app.page.locator('#cut-out').tap({ force: true });
  assert.equal(await app.count(), count, 'back on the cut it would repeat');
  // The size wanted is still the 24 mm of the first shape, not the last one that fitted.
  for (let n = 0; n < count; n++) await app.page.tap('#undo');
  await app.page.tap('#close-shapes');
  await app.shapes('house');
  assert.match(await said(), /^House, 24 mm/);
});

test('28: a first shape is Easy, on both creases', async () => {
  for (const i of [0, 1]) {
    for (const name of ['house', 'tree', 'heart']) {
      const app = await open();
      if (i) await app.turn();
      await app.shapes(name);
      await app.page.tap('#cut-out');
      assert.deepEqual([await app.count(), await app.level()], [1, 'Easy'], `${name} ${EDGES[i]}`);
      await app.context.close();
    }
  }
});

test('16, 17: growing into a cut or past the outside turns a shape dashed with the reason, never slides it, and shrinking brings it back', async () => {
  const app = await open();
  await app.shapes('house');
  const ends = async () => { const y = (await app.copies()).flat().map((p) => p[1]); return [Math.min(...y), Math.max(...y)]; };
  const middle = async () => { const b = await app.page.evaluate(() => { const r = document.querySelector('#main .line').getBoundingClientRect(); return [r.top, r.bottom]; }); return (b[0] + b[1]) / 2; };
  assert.equal(await app.ink(), 'live');
  const [start, before] = [await middle(), await ends()];
  let pulled = 0;
  while (await app.ready('cut-out')) {
    await app.pull(7);
    assert.ok(Math.abs(await middle() - start) < 0.5, 'the middle has moved');
    assert.ok(++pulled < 9);
  }
  assert.deepEqual([await app.message(), await app.ink()], ['That leaves a strip too thin to survive. Leave more paper here.', 'waiting']);
  assert.ok((await ends())[0] < before[0]);
  await app.pull(-7 * pulled);
  assert.deepEqual([await app.message(), await app.ink(), await app.ready('cut-out')], ['', 'live', true]);
  assert.ok(Math.abs(await middle() - start) < 0.5);
});

test('28: the last size set is used again, and the shape goes to the other crease when the centered one is full', async () => {
  const app = await open();
  await app.shapes('tree');
  await app.size(18);
  await app.page.tap('#cut-out');
  await wait(app);
  let design = tryCut(newDesign(), resize(firstFit(newDesign(), 'tree', 24), 18)).design;
  for (let n = 0; n < 8; n++) {
    const cut = firstFit(design, 'house', 18);
    await app.shapes('house');
    await app.page.tap('#cut-out');
    await app.settle();
    design = await isFlake(app, cut, design);
    if (cut.edge === 'valley') return;
    await wait(app);
  }
  assert.fail('the point crease never filled up');
});

test('the second half of a double tap on Shapes or Cut it out does not press what has just appeared there', async () => {
  const app = await open();
  const twice = (id) => app.page.evaluate((name) => {
    const box = document.getElementById(name).getBoundingClientRect();
    const [x, y] = [box.left + 20, box.top + box.height / 2];
    for (let i = 0; i < 2; i++) document.elementFromPoint(x, y).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
  }, id);
  await twice('shapes');
  assert.deepEqual([await isOpen(app), await app.page.locator('#shape-sheet [aria-checked=true]').count()], [true, 1]);
  await wait(app);
  await app.shape('heart');
  await twice('cut-out');
  assert.deepEqual([await isOpen(app), await app.count(), await app.page.isVisible('#finish')], [false, 1, false]);
  await app.shapes();
  await twice('close-shapes');
  assert.ok(!(await isOpen(app)));
});

test('10: two quick taps on a tab choose that tab, though the tabs slide under the finger, and a quick tap somewhere else counts', async () => {
  const app = await open();
  const { page } = app;
  /** Tap the middle of what can be seen of each of these in turn, each as soon as the page has answered the one before. */
  const quickly = (...taps) => page.evaluate((all) => {
    let at;
    for (const selector of all) {
      if (selector) {
        const { left, right, top, height } = document.querySelector(selector).getBoundingClientRect();
        const strip = selector.startsWith('#sets') ? document.getElementById('sets').getBoundingClientRect() : { left: 0, right: innerWidth };
        at = { clientX: (Math.max(left, strip.left) + Math.min(right, strip.right)) / 2, clientY: top + height / 2 };
      }
      document.elementFromPoint(at.clientX, at.clientY).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, ...at }));
    }
  }, taps);
  const again = null; // at the same place
  const chosen = async () => (await inSheet(app)).chosen;

  await quickly('#shapes', '#sets [value=Faith]');
  assert.equal(await chosen(), 'Faith', 'a tab tapped as soon as the sheet opens');
  for (const [from, to] of [['Basics', 'Holiday'], ['Basics', 'Faith'], ['Holiday', 'Winter'], ['Holiday', 'Home'], ['Nature', 'Holiday']]) {
    await page.evaluate((name) => document.querySelector(`#sets [value=${name}]`).click(), from);
    await wait(app);
    await quickly(`#sets [value=${to}]`, again);
    assert.equal(await chosen(), to, `${to} twice, from ${from}`);
    await wait(app);
  }
  await quickly('#sets [value=Winter]', '#shape [value=skates]');
  assert.deepEqual([await chosen(), await pressed(app, 'skates')], ['Winter', 'true'], 'a tab, then a shape of its set');
  await wait(app);
  await quickly('#sets [value=Holiday]', '#shape [value=bell]', '#sets [value=Faith]');
  assert.equal(await chosen(), 'Faith', 'the next tab, now where the last one was, after a shape');
  assert.deepEqual(app.errors, []);
});

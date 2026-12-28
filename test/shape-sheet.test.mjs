// Criterion 28: the Shapes sheet, with real touches.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITS, SHAPES } from '../src/config.js';
import { unfold } from '../src/geometry.js';
import { dragTo, resize, resizeToFit } from '../src/placing.js';
import { firstFit, newDesign, tryCut } from '../src/rules.js';
import { DIAMOND, open } from './browser.mjs';
import { polar } from './drawing.mjs';
import { PHONES, apart, cutTinted, expert, phone, refused, scaleOf } from './screen.mjs';

const CHOOSE = 'Choose a shape';
const DRAG = 'Drag it along a fold line, then tap Cut it out';
const EDGES = ['point', 'valley'];
const isOpen = (app) => app.page.isVisible('#shape-sheet');
const pressed = (app, name) => app.page.getAttribute(`#shape [value=${name}]`, 'aria-checked');
const wait = (app) => app.page.waitForTimeout(350); // a press this soon after another counts as a double tap
/** Everything about a waiting shape that can be seen. */
const look = async (app) => [await app.copies('main'), await app.copies('main', 'fall'), await app.ink(), await app.scale(), await app.ready('cut-out')];
/** The same flake as the engine makes with this cut. */
async function isFlake(app, cut, design = newDesign()) {
  const made = tryCut(design, cut);
  assert.ok(made.ok, made.message);
  const far = apart(await app.flake(), unfold(made.design.outline));
  assert.ok(far < 0.05, `${JSON.stringify(cut)} is ${far} mm off`);
  return made.design;
}

test('28: the sheet lists House, Tree and Heart only, opens with nothing chosen, and Cut it out then says to choose', async () => {
  const app = await open();
  const { page } = app;
  assert.equal(await page.textContent('#tools'), '\n    Draw\n    Shapes\n  ');
  await app.shapes();
  assert.deepEqual(await page.locator('#shape-sheet button').allTextContents(), ['Close', 'House', 'Tree', 'Heart', 'Smaller', 'Bigger', 'Cut it out']);
  assert.deepEqual(await page.locator('#shape-sheet [aria-checked=true]').count(), 0);
  assert.deepEqual([await app.hint(), await app.ink(), await app.ready('smaller'), await app.ready('bigger'), await app.ready('cut-out')], [CHOOSE, '', false, false, false]);
  assert.ok(!(await page.isVisible('#tools')) && !(await page.isVisible('#actions')));
  await page.locator('#cut-out').tap({ force: true });
  assert.deepEqual([await app.message(), await page.getAttribute('#notes', 'class'), await isOpen(app)], [CHOOSE, 'fine', true]);
  // Neither a tap nor a drag does anything until there is a shape.
  await app.drag(DIAMOND);
  await app.tap([60, 0]);
  assert.deepEqual([await app.count(), await app.ink(), await app.hint(), await app.ready('undo')], [0, '', CHOOSE, false]);
  await app.shape('house');
  assert.deepEqual([await app.hint(), await app.ink(), await app.ready('cut-out'), await app.count()], [DRAG, 'live', true, 0]);
  assert.deepEqual([(await app.copies('main')).length, (await app.copies('small')).length], [12, 12]);
  assert.deepEqual(app.errors, []);
});

for (const size of PHONES) {
  test(`28: at ${size.join(' by ')}, in both Turn positions and the whole view, a shape starts on the centered crease, is dragged to the other, resized and cut`, async () => {
    for (const [i, edge] of EDGES.entries()) {
      for (const whole of [false, true]) {
        const app = await open(phone(size));
        if (i) await app.turn();
        if (whole) await app.page.tap('#small');
        const name = Object.keys(SHAPES)[(i + Number(whole)) % 3];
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
        await app.page.tap('#bigger');
        cut = resize(cut, 30);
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

test('28: every shape, on both creases and at every height, gives the flake the engine makes, and Turn keeps it', async () => {
  for (const [i, edge] of EDGES.entries()) {
    for (const name of Object.keys(SHAPES)) {
      for (const [k, height] of LIMITS.heights.entries()) {
        const app = await open();
        if (i) await app.turn();
        await app.shapes(name);
        if (k !== 1) await app.page.tap(k ? '#bigger' : '#smaller');
        assert.deepEqual([await app.ready('smaller'), await app.ready('bigger')], [k > 0, k < 2]);
        const cut = resizeToFit(newDesign(), firstFit(newDesign(), name, 24, edge), height);
        // Inwards, where even the largest has room round it.
        const crease = i ? 30 : 0;
        await app.drag([polar(cut.at + height / 2, crease), polar(52, crease)]);
        await app.turn();
        assert.ok(await app.ready('cut-out'), `${name} ${height} ${edge}: ${await app.message()}`);
        await app.page.tap('#cut-out');
        await app.settle();
        await isFlake(app, { ...cut, at: 52 - height / 2 });
        await app.context.close();
      }
    }
  }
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
  assert.deepEqual(await app.copies('main'), before[0], 'and it has not moved');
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
  const now = async () => [await app.design(), await app.page.textContent('#tool'), await app.page.getAttribute('#turn', 'aria-label'), await app.place([50, 0]), await app.scale(), await app.ink(), await app.hint()];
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
  assert.equal(await pressed(app, 'tree'), 'false', 'it opens with nothing chosen again');
});

test('28: a waiting line stays until a shape is chosen, without its dots, and choosing drops it', async () => {
  const app = await open();
  await app.drag([[8, -1], [14, 5], [23, -1]]); // which cannot be cut
  const line = () => app.page.getAttribute('#main .line', 'd');
  const [drawn, message, dots] = [await line(), await app.message(), await app.dots()];
  assert.ok(message && dots.length);
  await app.shapes();
  assert.deepEqual([await line(), await app.dots(), await app.message(), await app.hint()], [drawn, [], '', CHOOSE]);
  await app.page.tap('#close-shapes');
  await app.settle();
  assert.deepEqual([await line(), await app.dots(), await app.message()], [drawn, dots, message]);
  await app.shapes('heart');
  assert.notEqual(await line(), drawn);
  await app.page.tap('#close-shapes');
  assert.deepEqual([await app.ink(), await app.dots(), await app.count(), await app.ready('undo')], ['start', [], 0, false]);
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

test('28: when a shape fits nowhere the page says so, and Smaller, Undo or another size look again', async () => {
  const app = await open();
  const NONE = 'There is no room left for this shape. Try a smaller one, or undo a cut.';
  const NONE_SMALLER = 'There is no room left for this shape. Undo a cut to make room.';
  // This cut leaves room on the crease for a small house only, once the large ones are in.
  await app.cut([[60, 0], [66, 8], [72, 0]]);
  await app.shapes('house');
  await app.page.tap('#bigger');
  await app.page.tap('#close-shapes');
  await app.shapes('house');
  while (await app.message() !== NONE) {
    await app.page.tap('#cut-out');
    await app.shapes('house');
  }
  const count = await app.count();
  assert.ok(count > 1);
  assert.deepEqual([await app.message(), await app.ink(), await app.ready('cut-out'), await app.ready('smaller'), await pressed(app, 'house')], [NONE, '', false, true, 'true']);
  assert.deepEqual(await app.copies('main'), []);
  await refused(app, NONE, () => app.page.locator('#cut-out').tap({ force: true }));
  await app.drag([polar(60, 0), polar(40, 0)]); // there is nothing to drag
  assert.equal(await app.message(), NONE);
  await app.page.tap('#undo');
  assert.deepEqual([await app.message(), await app.ink()], ['', 'live']);
  await app.page.tap('#redo');
  await app.page.locator('#cut-out').tap({ force: true });
  assert.equal(await app.count(), count, 'back on the cut it would repeat');
  await app.page.tap('#close-shapes');
  await app.shapes('house');
  await app.page.tap('#smaller');
  assert.deepEqual([await app.message(), await app.ready('smaller')], [NONE, true]);
  await app.page.tap('#smaller');
  assert.deepEqual([await app.message(), await app.ink(), await app.ready('smaller')], ['', 'live', false]);
  await app.page.tap('#cut-out');
  assert.equal(await app.count(), count + 1);
  // At the smallest size there is no smaller one to try.
  for (let n = 0; n < 12; n++) {
    await app.shapes('house');
    if (await app.message()) break;
    await app.page.tap('#cut-out');
  }
  assert.deepEqual([await app.message(), await app.ready('smaller')], [NONE_SMALLER, false]);
  // When Undo makes room, the shape that appears is said, as when it is chosen.
  await app.page.tap('#undo');
  assert.equal(await app.ink(), 'live');
  await app.page.waitForTimeout(80);
  assert.match(await app.page.textContent('#said'), /House, 18 mm, on a fold line (to a point|between two points)$/);
});

test('28: a first shape is Easy, and Bigger straight after choosing keeps it so and cuttable, on both creases', async () => {
  for (const [i, edge] of EDGES.entries()) {
    for (const name of Object.keys(SHAPES)) {
      const app = await open();
      if (i) await app.turn();
      await app.shapes(name);
      assert.match((await app.scale()).words, /make it Easy\.$/, `${name} ${edge}`);
      await app.page.tap('#bigger');
      assert.match((await app.scale()).words, /make it Easy\.$/, `bigger ${name} ${edge}`);
      assert.deepEqual([await app.message(), await app.ink(), await app.ready('cut-out')], ['', 'live', true], `${name} ${edge}`);
      await app.page.tap('#cut-out');
      await app.settle();
      await isFlake(app, resizeToFit(newDesign(), firstFit(newDesign(), name, 24, edge), 30));
      await app.context.close();
    }
  }
});

test('28: the last height is used again, and the shape goes to the other crease when the centered one is full', async () => {
  const app = await open();
  await app.shapes('tree');
  await app.page.tap('#smaller');
  await app.page.tap('#cut-out');
  await app.shapes('house');
  assert.deepEqual([await app.ready('smaller'), await app.ready('bigger')], [false, true]);
  await app.page.tap('#close-shapes');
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
  assert.deepEqual([await isOpen(app), await app.page.locator('#shape-sheet [aria-checked=true]').count()], [true, 0]);
  await wait(app);
  await app.shape('heart');
  await twice('cut-out');
  assert.deepEqual([await isOpen(app), await app.count(), await app.page.isVisible('#finish')], [false, 1, false]);
  await app.shapes();
  await twice('close-shapes');
  assert.ok(!(await isOpen(app)));
});

for (const strokes of [16, 25]) test(`a shape finds its place, and then that there is none, on a frilly Expert flake of ${strokes} strokes, on a processor 4 times slower`, async (t) => {
  const app = await expert({ more: strokes - 12 });
  const took = async (name) => {
    await app.cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const ms = await app.page.evaluate((value) => {
      const began = performance.now();
      document.querySelector(`#shape [value=${value}]`).click();
      document.getElementById('bar').getBoundingClientRect();
      return performance.now() - began;
    }, name);
    await app.cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    return ms;
  };
  const times = [];
  for (let full = false; !full;) {
    await app.shapes();
    times.push(await took('house'));
    full = /^There is no room/.test(await app.message());
    if (!full) await app.page.tap('#cut-out');
    assert.ok(times.length < 20);
  }
  times.push(await took('tree'), await took('heart'));
  t.diagnostic(`${strokes} strokes: ${times.map((ms) => ms.toFixed(0)).join(', ')} ms`);
  assert.ok(Math.max(...times) < 300, `${times} ms`);
});

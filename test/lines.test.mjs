// Line and Curve on the phone screen, with real touches.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITS } from '../src/config.js';
import { bendAt, measure } from './bend-checker.mjs';
import { AT_REST, openClose as open } from './browser.mjs';
import { polar } from './drawing.mjs';
import { inside, nearest, sidesOf } from './fold-checker.mjs';
import { apart, cutTinted, refused, scaleOf } from './screen.mjs';

const CORNERS = [[46, 0], [60, 13], [78, 0]];
const names = async (app) => (await app.dots()).map((d) => d.name);
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** Take hold of a dot, a little off its middle, and move it to a place on the flake. */
async function pull(app, i, to, { lift = true } = {}) {
  const { at } = (await app.dots())[i];
  const [x, y] = await app.place(to);
  const off = [9, -6];
  await app.slide([[at[0] + off[0], at[1] + off[1]], [x + off[0], y + off[1]]], { onPage: true });
  if (lift) await app.lift();
  await app.settle();
}
async function lineOf(corners = CORNERS, options) {
  const app = await open(options);
  await app.tool('line');
  await app.drag(corners.slice(0, 2));
  for (const p of corners.slice(2)) await app.drag([corners.at(-2), p]);
  return app;
}

test('10: a line with a corner, dot by dot, is only cut by Cut, and X drops it', async () => {
  const app = await open();
  const before = await app.drawn();
  await app.tool('line');
  assert.equal(await app.page.textContent('#tool'), 'Line');
  assert.equal(await app.hint(), 'Draw on the paper');
  assert.deepEqual([await app.page.isVisible('#cut'), await app.page.isVisible('#cancel')], [false, false]);
  await app.drag([[46, 2], [60, 13]]);
  assert.deepEqual(await names(app), ['Start dot, on a fold line', 'End dot, not on an edge']);
  assert.equal(await app.hint(), 'Tap Cut, or move the dots');
  assert.ok(await app.ready(), 'it can be cut as it is, or go on');
  await app.drag([[60, 13], [78, 3]]);
  assert.deepEqual(await names(app), ['Start dot, on a fold line', 'Corner dot 1', 'End dot, on a fold line']);
  assert.equal(await app.hint(), 'Tap Cut, or move the dots');
  assert.equal(await app.ink(), 'live');
  assert.deepEqual([await app.drawn(), await app.count()], [before, 0]);
  // A tap off the dots does nothing now.
  await app.tap([70, 25]);
  assert.equal((await names(app)).length, 3);

  await app.page.tap('#cancel');
  assert.deepEqual([await names(app), await app.drawn(), await app.count(), await app.ready('undo')], [[], before, 0, false]);
  assert.ok(!(await app.ready()));

  await app.drag(CORNERS.slice(0, 2));
  await app.tap([70, 12]); // a tap adds a line too
  await app.drag([[70, 25], [84, 1]]); // and so does a drag from anywhere off the dots
  assert.equal((await names(app)).length, 4);
  await app.page.tap('#cut');
  assert.deepEqual([await app.count(), await names(app)], [1, []]);
  assert.equal((await app.flake()).length, 7);
  assert.deepEqual(app.errors, []);
});

test('11: dots of a Line and a Curve can be dragged, the copies follow, and Cut removes the tinted paper', async () => {
  const curve = async () => {
    const app = await open();
    await app.tool('curve');
    await app.drag([[44, 0], [76, 0]]);
    assert.deepEqual(await names(app), ['Start dot, on a fold line', 'Middle dot', 'End dot, on a fold line']);
    assert.equal(await app.hint(), 'Pull the middle dot to bend it');
    assert.equal(await app.message(), '');
    await pull(app, 1, [60, 10]);
    return app;
  };
  for (const [make, moves] of [[() => lineOf(), [[42, 0], [58, 15], [80, 0]]], [curve, [[40, 0], [58, 13], [72, 0]]]]) {
    const app = await make();
    for (const [i, to] of moves.entries()) {
      const [line, tint] = [await app.copies(), await app.copies('fall')];
      await pull(app, i, to);
      assert.ok(gap((await app.dots())[i].at, await app.place(to)) < 2.5, `dot ${i} is where it was put`);
      const now = await app.copies();
      assert.equal(now.length, 12);
      now.forEach((copy, n) => assert.notDeepEqual(copy, line[n]));
      assert.notDeepEqual(await app.copies('fall'), tint);
    }
    assert.ok(await app.ready());
    // Compare the tint with the paper that goes, place by place.
    const [old, falls] = [await app.flake(), await app.copies('fall')];
    assert.equal(falls.length, 12);
    const back = await app.page.evaluate(() => { const m = document.querySelector('#main .paper').getScreenCTM().inverse(); return [m.a, m.b, m.c, m.d, m.e, m.f]; });
    const tinted = falls.map((loop) => loop.map(([x, y]) => [back[0] * x + back[2] * y + back[4], -(back[1] * x + back[3] * y + back[5])]));
    const near = nearest(tinted.flatMap((loop) => sidesOf(loop)));
    await app.page.tap('#cut');
    assert.equal(await app.count(), 1);
    const flake = await app.flake();
    let gone = 0;
    for (let x = -98; x < 98; x += 1.3) {
      for (let y = -98; y < 98; y += 1.3) {
        if (near([x, y]) < 0.1 || !inside([x, y], old)) continue;
        const cut = !inside([x, y], flake);
        gone += cut;
        assert.equal(cut, tinted.some((loop) => inside([x, y], [loop])), `at ${x}, ${y}`);
      }
    }
    assert.ok(gone > 300);
  }
});

test('13: a Line and a Curve that stop well short of every edge are drawn on to one, with their dots where they were put', async () => {
  for (const tool of ['line', 'curve']) {
    const app = await open();
    await app.tool(tool);
    const ends = [[36, 9], [44, 13]];
    await app.drag(ends);
    assert.deepEqual([await app.ink(), await app.ready(), await app.message()], ['live', true, '']);
    const dots = (await app.dots()).filter(({ name }) => /not on an edge/.test(name));
    assert.equal(dots.length, 2);
    for (const [i, p] of ends.entries()) assert.ok(gap(dots[i].at, await app.place(p)) < 1);
    const reach = Math.min(...(await app.copies()).map((copy) => gap(copy[0], dots[0].at)));
    assert.ok(reach > 20, 'the line goes on from its first dot');
    if (tool === 'line') {
      await app.drag([ends[1], [52, 9]]);
      assert.deepEqual([(await names(app))[1], await app.ready()], ['Corner dot 1', true]);
    }
    assert.ok(await cutTinted(app) > 100);
  }
});

test('14: the same Line in Center and in the close-up gives the same flake', async () => {
  const flakes = [];
  for (const near of [false, true]) {
    const app = await open();
    await app.tool('line');
    if (near) {
      await app.press('#center');
      await app.page.waitForFunction(AT_REST);
    }
    await app.drag([[36, 9], [44, 13]]);
    await app.press('#cut');
    assert.equal(await app.count(), 1);
    flakes.push(await app.flake());
  }
  assert.ok(apart(...flakes) < 0.1, `${apart(...flakes)} mm`);
});

test('12: a line that cannot be cut is dashed, says why, and Cut only repeats it; moving the dot back makes it ready', async () => {
  const app = await lineOf([[46, 0], [48, 14], [66, 14], [70, 0]]);
  assert.ok(await app.ready());
  for (const [i, bad, text, good] of [
    [2, [60, 0], 'The line meets an edge part way. Move a dot.', [66, 14]],
    [1, [6, 3], 'The center holds the flake together. Cut right across it to make a hole, or stay further out.', [48, 14]],
    [1, polar(55, 28), 'That leaves a strip too thin to survive. Leave more paper here.', [48, 14]],
  ]) {
    await pull(app, i, bad);
    assert.equal(await app.message(), text);
    assert.equal(await app.ink(), 'waiting');
    assert.notEqual(await app.page.evaluate(() => getComputedStyle(document.querySelector('#main .line')).strokeDasharray), 'none');
    assert.ok(!(await app.ready()));
    await refused(app, text, () => app.page.locator('#cut').tap({ force: true }));
    assert.equal((await names(app)).length, 4, 'the line stays');
    await pull(app, i, good);
    assert.ok(await app.ready(), `${text}: ${await app.message()}`);
    assert.equal(await app.ink(), 'live');
  }
  await app.page.tap('#cut');
  assert.equal(await app.count(), 1);
});

test('12: a line that crosses itself says so', async () => {
  const app = await lineOf([[40, 0], [60, 20], [60, 6], [34, 0]]);
  await refused(app, 'The line crosses itself. Try a simpler one.', () => app.page.locator('#cut').tap({ force: true }));
  await pull(app, 3, [74, 0]);
  assert.ok(await app.ready(), await app.message());
});

test('12: a petal that is too small says so, and an end moved off its edge is taken on to it', async () => {
  const app = await open();
  await app.tool('curve');
  await app.drag([[50, 0], [62, 0]]);
  await pull(app, 1, [56, 2]);
  await refused(app, 'That is too small to cut through 12 layers. Make it bigger.', () => app.page.locator('#cut').tap({ force: true }));
  await pull(app, 0, [48, 9]);
  assert.deepEqual([await app.message(), await app.ready(), (await names(app))[0]], ['', true, 'Start dot, not on an edge']);
});

test('13: a Line stops at eight lines, and its last dot can still be taken to an edge', async () => {
  const app = await lineOf([[42, 0], [46, 12], [50, 8], [54, 13], [58, 8], [62, 13], [66, 8], [70, 13], [74, 8]]);
  const text = 'One line can have up to 8 parts. Drag the last dot to an edge.';
  assert.equal(await app.message(), text);
  await app.tap([84, 12]);
  await app.drag([[84, 12], [86, 8]]);
  assert.deepEqual([(await names(app)).length, await app.message()], [9, text]);
  await pull(app, 8, [78, 1]);
  assert.deepEqual([(await names(app)).length, (await names(app))[8]], [9, 'End dot, on a fold line']);
  assert.ok(await app.ready());
  await app.page.tap('#cut');
  assert.equal(await app.count(), 1);
});

test('14: a curve goes through its middle dot, which stops at the tightest bend and says so', async () => {
  const app = await open();
  const { minRadius } = LIMITS;
  await app.tool('curve');
  await app.drag([[46, 0], [66, 0]]);
  const scale = await scaleOf(app);
  await pull(app, 1, [56, 5]);
  for (const pulled of [[56, 5], [56, 28]]) {
    await pull(app, 1, pulled);
    const [a, middle, b] = (await app.dots()).map((d) => d.at);
    const copy = (await app.copies()).find((line) => gap(line[0], a) < 1 && gap(line[24], middle) < 2);
    assert.ok(copy && gap(copy[24], middle) / scale <= 0.5, 'the curve passes through its dot');
    const { radius } = measure(bendAt(...[a, middle, b].map((p) => p.map((v) => v / scale))));
    assert.ok(radius >= minRadius - 0.1, `radius ${radius}`);
    if (pulled[1] === 28) {
      assert.ok(radius < minRadius + 0.25, `stopped early, at radius ${radius}`);
      assert.equal(await app.message(), 'That is as tight as scissors can turn through 12 layers.');
    }
  }
});

test('a curve bends to either side of its crease', async () => {
  const app = await open();
  await app.tool('curve');
  await app.drag([[44, 0], [76, 0]]);
  for (const side of [-9, 9]) {
    await pull(app, 1, [60, side]);
    assert.ok(gap((await app.dots())[1].at, await app.place([60, side])) < 2.5);
    assert.ok(await app.ready());
  }
});

test('a second finger puts a dot back, and a tap outside the tool menu only closes it', async () => {
  const app = await lineOf();
  const before = await app.dots();
  await pull(app, 1, [66, 20], { lift: false });
  assert.notDeepEqual(await app.dots(), before);
  await app.touch('touchStart', [200, 200], [100, 300]);
  await app.lift();
  await app.settle();
  assert.deepEqual(await app.dots(), before);
  assert.equal(await app.page.isVisible('#tools'), false, 'the tools step aside while it waits');
  await app.page.tap('#cancel');
  assert.equal((await app.dots()).length, 0);
  await app.page.tap('#tool');
  await app.page.touchscreen.tap(300, 200); // outside the menu: closes it and draws nothing
  assert.deepEqual([await app.page.isVisible('#over'), await app.ink()], [false, '']);
});

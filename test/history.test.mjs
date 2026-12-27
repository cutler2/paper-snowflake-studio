// Undo, Redo and difficulty on the page.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAMOND, open } from './browser.mjs';
import { polar } from './drawing.mjs';

const CUTS = [[[60, 0], [70, 11], [82, 0]], [[30, 0], [38, 9], [48, 0]], [polar(55, 30), polar(63, 21), polar(72, 30)]];
const names = async (app) => (await app.dots()).map((d) => d.name);

test('17: three undos reach the uncut flake, three redos bring the cuts back, and a new cut clears redo', async () => {
  const app = await open();
  const seen = [await app.drawn()];
  for (const stroke of CUTS) {
    await app.cut(stroke);
    seen.push(await app.drawn());
  }
  assert.equal(await app.count(), 3);
  for (let i = 2; i >= 0; i--) {
    await app.page.tap('#undo');
    assert.equal(await app.drawn(), seen[i]);
  }
  assert.ok(!(await app.ready('undo')));
  for (let i = 1; i <= 3; i++) {
    await app.page.tap('#redo');
    assert.equal(await app.drawn(), seen[i]);
  }
  assert.ok(!(await app.ready('redo')));
  await app.page.tap('#undo');
  assert.ok(await app.ready('redo'));
  await app.cut([polar(56, 30), polar(64, 20), polar(73, 30)]);
  assert.equal(await app.count(), 3, await app.message());
  assert.ok(!(await app.ready('redo')));
});

test('17: with a line waiting, Undo and Redo step through its dots first', async () => {
  const app = await open();
  await app.cut(CUTS[1]);
  await app.tool('line');
  await app.drag([[60, 0], [70, 12]]);
  await app.drag([[70, 12], [84, 0]]);
  const { at } = (await app.dots())[1];
  await app.drag([at, [at[0] + 20, at[1]]], { onPage: true });
  assert.ok(Math.abs((await app.dots())[1].at[0] - at[0] - 20) < 1.5);
  await app.page.tap('#undo');
  assert.ok(Math.abs((await app.dots())[1].at[0] - at[0]) < 0.5);
  await app.page.tap('#undo');
  assert.equal((await names(app)).length, 2);
  await app.page.tap('#redo');
  assert.equal((await names(app)).length, 3);
  await app.page.tap('#undo');
  await app.page.tap('#undo');
  assert.deepEqual([await names(app), await app.count()], [[], 1]);
  await app.page.tap('#undo');
  assert.equal(await app.count(), 0);
  await app.page.tap('#redo');
  assert.equal(await app.count(), 1);
});

test('17: a line brought back by Redo after a Turn has its dots near the middle of the view', async () => {
  const app = await open();
  await app.tool('line');
  await app.drag([[46, 0], [60, -13]]); // in the panel that Turn takes to the side
  await app.page.tap('#undo');
  await app.turn();
  await app.page.tap('#redo');
  const dots = await app.dots();
  assert.equal(dots.length, 2);
  // Seen from the crease now in the center, both are inside the two main panels.
  const centre = await app.place([0, 0]);
  for (const { at } of dots) assert.ok(Math.abs(at[0] - centre[0]) <= (centre[1] - at[1]) * Math.tan(Math.PI / 6) + 1, String(at));
});

test('a dot moved away and back adds no Undo step, after Turn, in the whole view, by finger or by key', async () => {
  const app = await open();
  for (const [tool, stroke] of [['free', [[46, 0], [62, -13], [80, 0]]], ['line', [[46, 0], polar(60, -28)]]]) {
    await app.tool(tool === 'free' ? 'line' : 'free').then(() => app.tool(tool));
    for (const look of [async () => {}, app.turn, () => app.page.tap('#small'), async () => { await app.page.tap('#undo'); await app.turn().catch(() => {}); await app.page.tap('#redo'); }]) {
      if (await app.page.isVisible('#cancel')) await app.page.tap('#cancel');
      if (!(await app.page.isVisible('#turn'))) await app.page.tap('#small');
      await app.drag(stroke);
      await look();
      const line = await app.copies('main');
      const [{ at }] = await app.dots();
      await app.drag([at, [at[0] + 9, at[1] + 12], at], { onPage: true });
      await app.page.tap('#undo');
      assert.deepEqual(await names(app), [], `${tool}, by finger: the one step takes back the line`);
      await app.page.tap('#redo');
      await app.page.locator('.dot').first().focus();
      for (const key of ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown']) await app.page.keyboard.press(key);
      assert.deepEqual([(await app.copies('main')).length, (await names(app)).length > 1], [line.length, true]);
      await app.page.tap('#undo');
      assert.deepEqual(await names(app), [], `${tool}, by key: the one step takes back the line`);
    }
  }
});

test('18: going up keeps every cut, and going down keeps a design that fits, as one step each', async () => {
  const app = await open();
  await app.cut(DIAMOND);
  const drawn = await app.drawn();
  for (const [level, most] of [['medium', 5], ['hard', 8], ['easy', 3]]) {
    await app.level(level);
    assert.equal(await app.drawn(), drawn);
    assert.equal(await app.page.textContent('#count'), `Cuts: 1 of ${most}`);
    assert.ok(!(await app.page.isVisible('#over')), 'nothing to ask');
  }
  await app.page.tap('#undo');
  assert.equal(await app.page.textContent('#count'), 'Cuts: 1 of 8');
  await app.page.tap('#redo');
  assert.equal(await app.page.textContent('#count'), 'Cuts: 1 of 3');
});

test('18: a design that does not fit asks first, Keep and Escape change nothing, and one Undo brings it back', async () => {
  const app = await open();
  await app.level('hard');
  await app.cut([[13, 0], [17, 5], [23, 0]]); // nearer the center than Easy allows
  assert.equal(await app.count(), 1, await app.message());
  const before = await app.design();
  await app.level('easy');
  assert.equal(await app.page.textContent('.question h2'), 'This flake is too detailed for Easy.');
  assert.deepEqual(await app.page.locator('.question button').allTextContents(), ['Keep Hard', 'Start a new Easy flake']);
  assert.equal(await app.page.textContent('.question p'), 'Undo brings your Hard flake back.');
  assert.equal(await app.design(), before, 'nothing changes while it asks');
  await app.page.tap('text=Keep Hard');
  assert.equal(await app.design(), before);
  await app.level('easy');
  await app.page.keyboard.press('Escape');
  assert.deepEqual([await app.design(), await app.page.isVisible('#over')], [before, false]);
  await app.level('easy');
  await app.page.tap('text=Start a new Easy flake');
  assert.deepEqual([await app.page.textContent('#count'), (await app.flake()).length], ['Cuts: 0 of 3', 1]);
  await app.page.tap('#undo');
  assert.deepEqual([await app.drawn(), await app.page.textContent('#count'), await app.page.textContent('#level')], [before.split(',Cuts')[0], 'Cuts: 1 of 8', 'Hard']);
});

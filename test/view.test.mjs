// Turn, Zoom, and where things are at every size.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrangeFolded } from '../src/view.js';
import { DIAMOND, openClose as open } from './browser.mjs';
import { polar } from './drawing.mjs';
import { apart, scaleOf } from './screen.mjs';

/** Which way a place on the flake lies from its center on the page, in degrees anticlockwise from the right. */
const heading = async (app) => app.page.evaluate(() => {
  const m = document.querySelector('#main .paper').getScreenCTM();
  const [a, b] = [[0, 0], [100, 0]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
  return (Math.atan2(a.y - b.y, b.x - a.x) * 180) / Math.PI;
});

test('15: Turn takes the flake exactly 30 degrees clockwise and back, and changes nothing else', async () => {
  const app = await open();
  await app.cut(DIAMOND);
  const [before, scale] = [await app.design(), await scaleOf(app)];
  for (const wanted of [60, 90, 60]) {
    await app.turn();
    assert.ok(Math.abs((await heading(app)) - wanted) < 1e-3);
    assert.equal(await app.page.getAttribute('#turn', 'aria-label'), `Turn. The fold line ${wanted === 60 ? 'between two points' : 'to a point'} is in the center`);
    assert.equal(await app.design(), before);
    assert.ok(Math.abs((await scaleOf(app)) - scale) < 1e-6);
  }
});

test('15: a waiting line stays in view when the flake turns, and gives the same cut', async () => {
  const flakes = [];
  for (const act of [[], ['whole'], ['whole', 'close'], ['turn'], ['turn', 'whole']]) {
    const app = await open();
    await app.tool('line');
    await app.drag(DIAMOND.slice(0, 2));
    await app.drag(DIAMOND.slice(1));
    for (const one of act) {
      if (one === 'turn') { // which steps aside while a line waits
        for (let k = 0; k < 2; k++) await app.page.tap('#undo');
        await app.turn();
        for (let k = 0; k < 2; k++) await app.page.tap('#redo');
      } else await app.view(one);
    }
    const dots = await app.dots();
    assert.equal(dots.length, 3);
    const area = await app.page.locator('#area').boundingBox();
    for (const { at: [x, y] } of dots) assert.ok(x > area.x && x < area.x + area.width && y > area.y && y < area.y + area.height, `${act}: a dot is out of view`);
    await app.page.tap('#cut');
    assert.equal(await app.count(), 1);
    flakes.push(await app.flake());
  }
  for (const flake of flakes) assert.ok(apart(flakes[0], flake) < 0.01);
});

test('16: Whole and Zoom swap the views, and Zoom comes back to the same turn', async () => {
  const app = await open();
  await app.cut(DIAMOND);
  await app.turn();
  const before = await app.design();
  const close = [await scaleOf(app), await app.place([50, 0])];
  await app.view('whole');
  assert.equal(await app.page.textContent('#zoom'), 'Zoom');
  assert.ok(!(await app.page.isVisible('#turn')));
  const area = await app.page.locator('#area').boundingBox();
  for (let a = 0; a < 360; a += 60) {
    const [x, y] = await app.place(polar(100, a));
    assert.ok(x > 0 && x < 390 && y > area.y && y < area.y + area.height, 'the whole flake is in view');
  }
  await app.view('close');
  assert.deepEqual([await scaleOf(app), await app.place([50, 0])], close);
  assert.equal(await app.design(), before);
  assert.ok(await app.page.isVisible('#turn'));
});

test('the folded triangle is upright and as large as fits', () => {
  for (const [w, h] of [[390, 402], [375, 286], [360, 242], [544, 340], [200, 600]]) {
    const { x, y, scale } = arrangeFolded(w, h);
    const corners = [[0, 0], polar(100, 75), polar(86.6, 105)].map((p) => [x + p[0] * scale, y - p[1] * scale]);
    const [xs, ys] = [0, 1].map((k) => corners.map((p) => p[k]));
    const [left, right, top, bottom] = [Math.min(...xs), w - Math.max(...xs), Math.min(...ys), h - Math.max(...ys)];
    assert.ok(Math.abs(left - right) < 0.01 && left >= 15.99 && top >= 11.99 && Math.abs(bottom - 12) < 0.01, `${w} by ${h}`);
    assert.ok(Math.min(left - 16, top - 12) < 0.01, 'it could not be larger');
  }
});

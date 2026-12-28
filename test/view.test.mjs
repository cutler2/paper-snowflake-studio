// Turn, the small flake, and where things are at every size.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrange, arrangeFolded } from '../src/view.js';
import { DIAMOND, open } from './browser.mjs';
import { polar } from './drawing.mjs';
import { apart, scaleOf } from './screen.mjs';

/** Which way a place on the flake lies from its center on the page, in degrees anticlockwise from the right. */
const heading = async (app, picture) => app.page.evaluate((id) => {
  const m = document.querySelector(`#${id} .paper`).getScreenCTM();
  const [a, b] = [[0, 0], [100, 0]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
  return (Math.atan2(a.y - b.y, b.x - a.x) * 180) / Math.PI;
}, picture);

test('15: Turn takes both pictures exactly 30 degrees clockwise and back, and changes nothing else', async () => {
  const app = await open();
  await app.cut(DIAMOND);
  const [before, scale] = [await app.design(), await scaleOf(app)];
  for (const wanted of [60, 90, 60]) {
    await app.turn();
    for (const picture of ['main', 'small']) assert.ok(Math.abs((await heading(app, picture)) - wanted) < 1e-3);
    assert.equal(await app.page.getAttribute('#turn', 'aria-label'), `Turn. The fold line ${wanted === 60 ? 'between two points' : 'to a point'} is in the center`);
    assert.equal(await app.design(), before);
    assert.ok(Math.abs((await scaleOf(app)) - scale) < 1e-6);
  }
});

test('15: Turn takes at most a quarter of a second', async () => {
  const app = await open();
  const times = await app.page.evaluate(() => new Promise((resolve) => {
    const began = performance.now();
    document.getElementById('turn').click();
    const moving = document.querySelector('#main .spin').getAnimations({ subtree: true }).concat(document.getAnimations());
    const look = () => (document.getAnimations().length ? requestAnimationFrame(look) : resolve([moving.length, performance.now() - began]));
    look();
  }));
  assert.ok(times[0] > 0, 'it moves');
  assert.ok(times[1] <= 290, `${times[1]} ms, with a frame or two to notice`);
});

test('15: a waiting line stays in view when the flake turns, and gives the same cut', async () => {
  const flakes = [];
  for (const act of [[], ['turn'], ['whole'], ['turn', 'whole'], ['whole', 'close']]) {
    const app = await open();
    await app.tool('line');
    await app.drag(DIAMOND.slice(0, 2));
    await app.drag(DIAMOND.slice(1));
    for (const one of act) await (one === 'turn' ? app.turn() : app.page.tap('#small'));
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

test('16: the small flake swaps the views, and comes back to the same turn', async () => {
  const app = await open();
  await app.cut(DIAMOND);
  await app.turn();
  const before = await app.design();
  const close = [await scaleOf(app), await app.place([50, 0])];
  await app.page.tap('#small');
  assert.equal(await app.page.getAttribute('#small', 'aria-label'), 'Show close-up');
  assert.ok(!(await app.page.isVisible('#turn')));
  const area = await app.page.locator('#area').boundingBox();
  for (let a = 0; a < 360; a += 60) {
    const [x, y] = await app.place(polar(100, a));
    assert.ok(x > 0 && x < 390 && y > area.y && y < area.y + area.height, 'the whole flake is in view');
  }
  await app.page.tap('#small');
  assert.deepEqual([await scaleOf(app), await app.place([50, 0])], close);
  assert.equal(await app.design(), before);
  assert.ok(await app.page.isVisible('#turn'));
});

test('the folded triangle is upright, as large as fits, and clear of the question mark', () => {
  for (const [w, h] of [[390, 402], [375, 286], [360, 242], [544, 340], [200, 600]]) {
    const { x, y, scale } = arrangeFolded(w, h);
    const corners = [[0, 0], polar(100, 75), polar(86.6, 105)].map((p) => [x + p[0] * scale, y - p[1] * scale]);
    const [xs, ys] = [0, 1].map((k) => corners.map((p) => p[k]));
    const [left, right, top, bottom] = [Math.min(...xs), w - Math.max(...xs), Math.min(...ys), h - Math.max(...ys)];
    assert.ok(Math.abs(left - right) < 0.01 && left >= 15.99 && top >= 11.99 && Math.abs(bottom - 12) < 0.01, `${w} by ${h}`);
    assert.ok(Math.min(left - 16, top - 12) < 0.01, 'it could not be larger');
    // The left fold, where it passes nearest the middle of the 92 wide circle.
    const [cx, cy] = [52, h - 52];
    const off = (x - cx) * Math.cos(Math.PI / 12) - (y - cy) * Math.sin(Math.PI / 12);
    if (w > 200) assert.ok(off >= 46, `${w} by ${h}: ${off}`);
  }
});

test('the small picture and Turn never cover the close-up panels, nor the small picture the whole flake', () => {
  const [r, turnR] = [46, 30];
  const off = (p, [a, b]) => {
    const d = [b[0] - a[0], b[1] - a[1]];
    const t = Math.min(1, Math.max(0, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2)));
    return Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1]);
  };
  for (const [w, h] of [[390, 390], [375, 274], [360, 286], [600, 450], [544, 340], [600, 700]]) {
    const circles = [[[6 + r, h - 6 - r], r], [[w - 8 - turnR, h - 8 - turnR], turnR]];
    for (const degrees of [90, 60]) {
      for (const whole of [false, true]) {
        const { main: { x, y, scale } } = arrange(w, h, whole);
        const at = (p) => [x + p[0] * scale, y - p[1] * scale];
        const corners = whole ? [0, 60, 120, 180, 240, 300].map((a) => at(polar(100, a + degrees)))
          : [[0, 0], ...[60, 90, 120].map((a) => at(polar((a - degrees) % 60 ? 86.6 : 100, a)))].map((p, i) => (i ? p : at(p)));
        for (const [c, radius] of whole ? circles.slice(0, 1) : circles) {
          corners.forEach((p, i) => assert.ok(off(c, [p, corners[(i + 1) % corners.length]]) >= radius - 0.01, `${w} by ${h}, whole ${whole}, turned ${degrees}`));
        }
        for (const [px, py] of corners) assert.ok(px >= 0 && px <= w && py >= 0 && py <= h);
      }
    }
  }
});

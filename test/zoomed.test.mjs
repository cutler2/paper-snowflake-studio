// The zoomed views, E1 to E5 of the spec: the switch, the small whole flake, Rotate, and that the corners stay out of the way.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAMOND, open } from './browser.mjs';
import { polar, turn } from './drawing.mjs';
import { PHONES, computer, faults, phone, scaleOf } from './screen.mjs';

const calm = { reducedMotion: 'reduce' };
const SIZES = [...PHONES, [844, 340], [667, 331]];
const pause = (page) => page.waitForTimeout(350); // a press this soon after another counts as a double tap
const viewOf = (page) => page.getAttribute('#app', 'data-view');

/** The two round buttons over the paper, as { at, r } on the page. */
const corners = (page) => page.evaluate(() => ['small', 'rotate'].map((id) => {
  const { x, y, width, height } = document.getElementById(id).getBoundingClientRect();
  return { at: [x + width / 2, y + height / 2], r: width / 2, round: width === height };
}));
const gap = (p, { at, r }) => Math.hypot(p[0] - at[0], p[1] - at[1]) - r;

/** E1 to E4, as the page stands in Top or Center. */
async function holds(app, what, area) {
  const { page } = app;
  assert.deepEqual(await faults(page), [], what);
  const row = await page.evaluate(() => [...document.querySelectorAll('#views button')].filter((e) => e.getClientRects().length).map((e) => [e.textContent, e.getAttribute('aria-pressed'), e.getBoundingClientRect().left, e.getBoundingClientRect().right]));
  const now = await viewOf(page);
  assert.deepEqual(row.map(([text, on]) => [text, on]), [['Whole', null], ['Top', String(now === 'close')], ['Center', String(now === 'center')]], what);
  assert.ok(row[0][3] === row[1][2] && row[1][3] === row[2][2], `${what}: the switch is joined`);
  const both = await corners(page);
  const [small, rotate] = both;
  assert.ok(small.round && rotate.round && small.r === rotate.r && small.r >= 24 && small.r <= 36, `${what}: ${JSON.stringify(both)}`);
  const box = await page.locator('#area').boundingBox();
  if (area) assert.deepEqual(box, area, `${what}: the paper's area has moved`);
  assert.ok(small.at[0] - small.r - box.x <= 6 && box.x + box.width - rotate.at[0] - rotate.r <= 6 && small.at[1] - small.r - box.y <= 6, `${what}: they are in the corners`);
  assert.deepEqual(await page.evaluate(() => [document.getElementById('small').getAttribute('aria-label'), document.getElementById('rotate').textContent, Boolean(document.querySelector('#small .here').getAttribute('d'))]), ['Show the whole flake', 'Rotate', true], what);
  if (now === 'close') {
    // The two panels, from their middle to their outer edge.
    const turned = /between two points/.test(await page.getAttribute('#rotate', 'aria-label'));
    const edge = turned ? [[100, 0], [50, 86.6]] : [[75, -43.3], [100, 0], [75, 43.3]];
    const places = edge.slice(1).flatMap((b, i) => Array.from({ length: 21 }, (_, k) => [0, 1].map((n) => edge[i][n] + ((b[n] - edge[i][n]) * k) / 20)));
    for (const p of await Promise.all(places.map(app.place))) assert.ok(both.every((one) => gap(p, one) >= -4), `${what}: ${p} is covered by ${JSON.stringify(both)}`);
  }
  for (const { name, at } of await app.dots()) assert.ok(both.every((one) => gap(at, one) >= 6), `${what}: ${name} is covered`);
  if (await page.locator('#size:visible').count()) {
    const at = await app.handle();
    assert.ok(both.every((one) => gap(at, one) >= 9), `${what}: the handle is covered`);
  }
}

test('E-a: at every phone size, in Top and Center, both rotations, blank, cut, with a line and with a shape, the switch and the corners are right, and cover no dot, handle or panel', () => Promise.all(SIZES.map(async (size) => {
  const app = await open(phone(size, calm));
  const { page } = app;
  const each = async (state, area) => {
    for (const view of ['close', 'center']) {
      for (const turned of [false, true]) {
        await app.view(view);
        await holds(app, `${size}, ${state}, ${view}${turned ? ', rotated' : ''}`, area);
        await app.turn();
      }
    }
    await app.view('close');
  };
  await app.view('close');
  const area = await page.locator('#area').boundingBox();
  await each('blank', area);
  // Lines up in the outer corners of the paper, where the buttons are nearest.
  for (const [state, line] of Object.entries({ 'a notch at a point': [[94, 0], [88, 6], [80, 0]], 'a notch at a side': [polar(83, 30), polar(80, 22), polar(72, 30)], 'the corner off': [[86, 0], polar(90, 12)], 'it splits': [polar(35, -6), polar(33, 15), polar(35, 36)] })) {
    for (const by of [0, 60]) {
      await app.view('whole'); // where all of the paper is in reach
      await app.drag(turn(line, by));
      assert.notEqual(await app.ink(), '', `${size}, ${state}`);
      await each(`${state}, ${by}`, area);
      await page.tap('#cancel');
    }
  }
  await app.view('close');
  await app.cut(DIAMOND);
  await each('a cut', area);
  await app.shapes('heart');
  await each('a shape');
  for (let k = 0; k < 9; k++) await page.keyboard.press('Shift+ArrowUp');
  await page.focus('#stage');
  for (let k = 0; k < 9; k++) await page.keyboard.press('Shift+ArrowUp');
  await each('a shape far out');
  await page.tap('#close-shapes');
  for (const view of ['whole', 'triangle']) {
    await pause(page);
    await app.view(view);
    assert.deepEqual([await page.isVisible('#small'), await page.isVisible('#rotate'), await page.isVisible('#top')], [false, false, false], view);
  }
  assert.deepEqual(app.errors, []);
})));

test('E4: a stroke passes under both corners without stopping, and a dot let go under one goes where it can be taken', async () => {
  const app = await open({ ...phone(PHONES[0]), ...calm });
  const { page } = app;
  await app.view('center');
  const [small, rotate] = await corners(page);
  const under = [[small.at[0], small.at[1] + 90], small.at, [195, small.at[1] + 60], rotate.at, [rotate.at[0], rotate.at[1] + 90]];
  await app.slide(under, { onPage: true });
  await app.settle();
  assert.equal(await app.ink(), 'live');
  const drawn = (await app.copies())[0];
  for (const { at } of [small, rotate]) assert.ok(drawn.some((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) < 2), 'it goes on under it');
  await app.lift();
  assert.equal(await viewOf(page), 'center', 'and presses nothing');
  if (await page.isVisible('#cancel')) await page.tap('#cancel');
  await app.view('close');
  await app.tool('line');
  await app.drag([await app.place([60, 0]), small.at], { onPage: true });
  for (const { at } of await app.dots()) assert.ok([small, rotate].every((one) => gap(at, one) >= 6), String(at));
  assert.deepEqual(app.errors, []);
});

test('E-b: from any view, any other is at most two taps away', async () => {
  const app = await open({ ...phone(PHONES[0]), ...calm });
  const { page } = app;
  const VIEWS = ['whole', 'close', 'center', 'triangle'];
  const ways = {};
  for (const from of VIEWS) {
    ways[from] = {};
    for (const id of ['zoom', 'fold', 'top', 'center', 'small']) {
      await app.view(from);
      await pause(page);
      if (!(await page.isVisible(`#${id}`))) continue;
      await page.tap(`#${id}`);
      ways[from][id] = await viewOf(page);
      await pause(page);
    }
  }
  assert.deepEqual(ways, {
    whole: { zoom: 'close', fold: 'triangle' },
    close: { zoom: 'whole', top: 'close', center: 'center', small: 'whole' },
    center: { zoom: 'whole', top: 'close', center: 'center', small: 'whole' },
    triangle: { zoom: 'close', fold: 'whole' },
  });
  for (const from of VIEWS) {
    const one = Object.values(ways[from]);
    const two = one.flatMap((view) => Object.values(ways[view]));
    for (const to of VIEWS) assert.ok(from === to || one.includes(to) || two.includes(to), `${from} to ${to}`);
  }
  // A double tap on the small flake counts once, and draws nothing.
  await app.tool('line');
  await app.view('close');
  await app.drag([[40, 0], [50, 12]]);
  await pause(page);
  const line = await page.getAttribute('#main .line', 'd');
  const [{ at }] = await corners(page);
  await page.touchscreen.tap(...at);
  await page.touchscreen.tap(...at);
  assert.deepEqual([await viewOf(page), await page.getAttribute('#main .line', 'd')], ['whole', line]);
});

test('E-c: the small flake shows what the large one does at once, also while a dot or a shape is dragged, and marks the part in view', async () => {
  const app = await open({ ...phone(PHONES[0]), ...calm });
  const { page } = app;
  await app.view('close');
  const seen = [];
  const same = async (what) => {
    await app.settle();
    const [large, small] = await page.evaluate(() => ['main', 'small'].map((id) => ['.paper', '.outline', '.line', '.fall', '.spot', '.wrong'].flatMap((name) => [...document.querySelectorAll(`#${id} ${name}`)].map((e) => e.getAttribute('d') ?? ''))));
    assert.deepEqual(small, large, what);
    assert.equal(small.length, 28, what);
    assert.notEqual(small.join(), seen.at(-1), `${what}: something has changed`);
    seen.push(small.join());
  };
  await same('blank');
  await app.drag(DIAMOND);
  await same('a line');
  const [, { at }] = await app.dots();
  await app.slide([at, [at[0] + 14, at[1] - 14]], { onPage: true });
  await same('a dot on the move');
  await app.lift();
  await page.tap('#cut');
  await same('a cut');
  await app.step('undo');
  await same('Undo');
  await app.step('redo');
  await same('Redo');
  await app.shapes('heart');
  await same('a shape');
  const { at: low, height } = await app.waiting();
  const middle = (await app.place([low + height / 2, 0]));
  await app.slide([middle, [middle[0], middle[1] - 30]], { onPage: true });
  await same('a shape on the move');
  await app.lift();
  await page.tap('#close-shapes');
  // The same way up as the large one, and the mark is what is in view.
  const mark = () => page.evaluate(() => {
    const heading = (id) => { const { a, b } = document.querySelector(`#${id} .paper`).getScreenCTM(); return Math.round(Math.atan2(-b, a) * 180 / Math.PI); };
    return [heading('main'), heading('small'), (document.querySelector('#small .here').getAttribute('d').match(/[La]/g) ?? []).join('')];
  });
  assert.deepEqual(await mark(), [90, 90, 'LLL']);
  await app.turn();
  assert.deepEqual(await mark(), [60, 60, 'LL']);
  await app.view('center');
  assert.deepEqual(await mark(), [60, 60, 'aa']);
  assert.deepEqual(app.errors, []);
});

test('E-d: "Turn" is nowhere in the words or names, and a computer has none of this', async () => {
  const words = (page) => page.evaluate(() => `${document.getElementById('app').textContent} ${document.getElementById('finish').textContent} ${document.getElementById('how').textContent} ${document.getElementById('said').textContent} ${[...document.querySelectorAll('[aria-label], [title]')].map((e) => `${e.getAttribute('aria-label')} ${e.title}`).join(' ')}`);
  const app = await open({ ...phone(PHONES[0]), ...calm });
  for (const view of ['whole', 'close', 'center', 'triangle']) {
    await app.view(view);
    if (view === 'close') await app.turn();
    await app.page.waitForTimeout(80);
    assert.doesNotMatch(await words(app.page), /\bturn/i, view);
  }
  const wide = await open(computer(undefined, calm));
  await wide.cut(DIAMOND);
  assert.doesNotMatch(await words(wide.page), /\bturn/i);
  for (const id of ['small', 'rotate', 'top', 'center', 'zoom', 'fold']) assert.equal(await wide.page.isVisible(`#${id}`), false, id);
});

/** Move the scissors point by the arrow keys to within half a mm of a place in the drawing area, and give where it is. */
async function steer(app, to) {
  const at = () => app.page.evaluate(() => {
    const [x, y] = document.querySelector('#main .point').getAttribute('d').match(/M([\d.-]+) ([\d.-]+)v7/).slice(1).map(Number);
    return [x, y + 15];
  });
  const mm = await scaleOf(app);
  for (const [k, less, more] of [[0, 'ArrowLeft', 'ArrowRight'], [1, 'ArrowUp', 'ArrowDown']]) {
    for (let n = 0; n < 80; n++) {
      const off = to[k] - (await at())[k];
      if (Math.abs(off) <= mm / 2) break;
      await app.page.keyboard.press(off < 0 ? less : more);
    }
  }
  const now = await at();
  assert.ok(Math.hypot(now[0] - to[0], now[1] - to[1]) < mm, `the scissors are at ${now}, not ${to}`);
  return now;
}

test('E4: by keyboard in Center, a line begun under a corner button goes on from there, and moves only to a copy that is all clear', async () => {
  // The far corners of the drawing area, where no copy of the first line is clear, and one is of the second.
  for (const [from, to, moves] of [[[352, 38], [332, 108], false], [[357, 63], [325, 125], true]]) {
    for (const mirrored of [false, true]) {
      const app = await open({ ...phone(PHONES[0]), ...calm });
      const { page } = app;
      await app.tool('line');
      await app.view('center');
      const box = await page.locator('#area').boundingBox();
      const what = `${from}${mirrored ? ', on the left' : ''}`;
      const side = ([x, y]) => [mirrored ? box.width - x : x, y];
      const onPage = ([x, y]) => [x + box.x, y + box.y];
      const both = await corners(page);
      await page.focus('#stage');
      await page.keyboard.press('ArrowUp'); // which shows the scissors
      const first = await steer(app, side(from));
      assert.ok(both.some((one) => gap(onPage(first), one) < 0), `${what}: it begins under a button`);
      await page.keyboard.press('Enter');
      const second = await steer(app, side(to));
      await page.waitForTimeout(350); // two at once are one press
      await page.keyboard.press('Enter');
      const copies = await app.copies();
      const near = (p, q, by = 3) => Math.hypot(p[0] - q[0], p[1] - q[1]) < by;
      // The first dot may have gone on to a fold within reach.
      assert.ok(copies.some((line) => line.some((p) => near(p, onPage(second))) && line.some((p) => near(p, onPage(first), 28))), `${what}: the line runs between the two places`);
      const dots = await app.dots();
      if (moves) {
        assert.equal(dots.length, 2, `${what}: both can be taken`);
        for (const { at } of dots) assert.ok(both.every((one) => gap(at, one) >= 6), `${what}: ${at} is covered`);
      } else assert.ok(dots.length === 1 && near(dots[0].at, onPage(second)), `${what}: the second dot stays where it was placed, not at ${JSON.stringify(dots)}`);
      // Enter where the last dot is cuts the line, so the scissors have gone along with it.
      await page.waitForTimeout(350);
      await page.keyboard.press('Enter');
      assert.deepEqual([(await app.copies()).length, await app.count()], [0, 1], `${what}: ${await app.message()}`);
      assert.deepEqual(app.errors, []);
    }
  }
});

test('E4: when a phone is turned in Top or Center, the dots of a waiting line are in view and under no button', async () => {
  for (const view of ['close', 'center']) {
    for (const right of [true, false]) {
      const app = await open({ ...phone([844, 340]), ...calm });
      const { page } = app;
      await app.tool('line');
      await app.view(view);
      const box = await page.locator('#area').boundingBox();
      // Far out at one side, where an upright phone has no room.
      const at = (x, y) => [box.x + (right ? box.width - x : x), box.y + y];
      await app.drag([at(12, box.height * 0.5), at(45, box.height * 0.6)], { onPage: true });
      const before = await app.dots();
      assert.ok(before.length === 2 && before.every((dot) => (dot.at[0] > box.x + box.width / 2) === right), `${view}: ${JSON.stringify(before)}`);
      await page.setViewportSize({ width: 390, height: 664 });
      await app.settle();
      await app.settle();
      const area = await page.locator('#area').boundingBox();
      const dots = await app.dots();
      assert.equal(dots.length, 2, `${view}: both dots are there`);
      const both = await corners(page);
      for (const { at: [x, y] } of dots) {
        assert.ok(x >= area.x - 1 && x <= area.x + area.width + 1 && y >= area.y - 1 && y <= area.y + area.height + 1, `${view}: ${[x, y]} is out of view`);
        assert.ok(both.every((one) => gap([x, y], one) >= 6), `${view}: ${[x, y]} is covered`);
      }
      assert.deepEqual(app.errors, []);
    }
  }
});

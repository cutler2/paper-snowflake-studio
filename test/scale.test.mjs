// The meter in the designer, and the scale on the finish screen, S8 to S13, A7, C1a and C1b of the spec. And what waits, when a drag of it fails.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAMOND, open as openWhole, openClose as open } from './browser.mjs';
import { COMPUTERS, OFF_PAPER, PHONES, computer, expert, faults, phone } from './screen.mjs';

const TRIM = [[84, -20], [80, 0], [84, 20]];
const ZIGZAG = [[46, 0], [50, 11], [55, 6], [61, 13], [66, 5], [72, 10], [76, 0]];
const ROUND_IT = [[38, 0], [60, 22], [86, 0]];
const calm = { reducedMotion: 'reduce' };
const said = async (app) => { await app.page.waitForTimeout(80); return app.page.textContent('#said'); };

test('A7: the level is one right word, only once there is a cut, and goes up, down and away with the cuts', async () => {
  for (const options of [phone([390, 664], calm), computer(COMPUTERS[0], calm)]) {
    const app = await openWhole(options);
    const { page } = app;
    const is = async (level, count) => assert.deepEqual([await app.level(), await app.count()], [level, count]);
    await is(null, 0);
    await app.cut(TRIM);
    await is('Easy', 1);
    await app.cut(ZIGZAG);
    await is('Medium', 2);
    assert.equal(await said(app), 'Medium, 2 cuts');
    assert.equal(await page.isVisible('#scale'), false, 'the full scale is not here');
    await app.cut(ROUND_IT);
    await is('Easy', 1);
    assert.equal(await said(app), 'Easy, 1 cut', 'the third cut takes in the other two');
    for (const [level, count] of [['Medium', 2], ['Easy', 1], [null, 0]]) {
      await app.press('#undo');
      await is(level, count);
    }
    await app.press('#redo');
    await is('Easy', 1);
    assert.deepEqual(app.errors, []);
  }
});

test('A7, C1b: while a line is refused, dashed, unfinished or drawn, the level is that of the flake as it is, and a waiting line or shape shows what it would do', async () => {
  const app = await open();
  await app.cut(TRIM);
  const same = async (what) => assert.deepEqual([await app.level(), await app.count()], ['Easy', 1], what);
  await app.drag(OFF_PAPER);
  await same('refused');
  await app.drag([[8, -1], [14, 5], [23, -1]]);
  assert.equal(await app.ink(), 'waiting');
  await same('dashed');
  await app.tool('line');
  await app.drag([[30, 0], [32, 4]]); // too short to be taken on to an edge
  assert.equal(await app.ink(), 'unfinished');
  await same('unfinished');
  await app.tool('free');
  await app.slide(ZIGZAG);
  await app.settle();
  await same('while it is drawn');
  await app.lift();
  await app.settle();
  const line = await app.meter();
  assert.deepEqual([line.label, line.words], ['Medium', 'Easy, 1 cut. This cut would make it Medium.']);
  assert.ok(line.by > 0.05 && line.full <= 0.25, JSON.stringify(line));
  await app.page.tap('#cancel');
  await same('dropped');
  await app.shapes('tree');
  const shape = await app.meter();
  assert.ok(shape.by > 0.05 && shape.label !== 'Easy' && Math.abs(shape.full - line.full) < 1e-6, JSON.stringify(shape));
  await app.page.tap('#cut-out');
  assert.equal(await app.count(), 2);
  const after = await app.meter();
  assert.deepEqual([after.label, after.by], [shape.label, 0]);
  assert.ok(Math.abs(after.full - shape.full - shape.by) < 1e-4, 'it did what was shown');
  await app.page.waitForTimeout(350);
  await app.drag([[36, -15], [36, 15]]); // it takes in what was cut nearer the center, or adds to it
  const { full, by } = await app.meter();
  await app.page.tap('#cut');
  assert.ok(Math.abs((await app.meter()).full - full - Math.max(0, by)) < 1e-4);
  const { label } = await app.meter();
  await app.unfold();
  assert.equal((await app.scale()).label, label);
});

test('C1b: a cut that takes others in shows, hollow, how much easier it would be', async () => {
  const app = await open();
  await app.cut(TRIM);
  await app.cut(ZIGZAG);
  await app.drag(ROUND_IT);
  const { label, by, words } = await app.meter();
  assert.ok(by < 0, String(by));
  assert.deepEqual([label, words], ['Easy', 'Medium, 2 cuts. This cut would make it Easy.']);
});

test('C1a: at every size the meter is whole and legible, moves nothing, and is not there on the blank paper', () => Promise.all([
  ...[...PHONES, [844, 340], [667, 331]].map((size) => [size, phone(size, calm)]), ...COMPUTERS.map((size) => [size, computer(size, calm)]),
].map(async ([size, options]) => {
  const app = await openWhole(options);
  const { page } = app;
  const name = size.join(' by ');
  const places = () => page.evaluate(() => ['home', 'undo', 'area', 'notes', 'views', 'all-tools', 'tools'].map((id) => {
    const { x, y, width, height } = document.getElementById(id).getBoundingClientRect();
    return width ? [id, x, y, width, height].join() : null;
  }));
  assert.equal(await page.isVisible('#level'), false, name);
  const blank = await places();
  await app.cut(TRIM);
  await app.drag(ZIGZAG);
  for (const label of ['Easy', 'Medium', 'Hard', 'Expert']) {
    await page.evaluate((now) => { for (const e of document.querySelectorAll('#level .labels span')) e.classList.toggle('now', e.textContent === now); }, label);
    assert.deepEqual(await faults(page), [], name);
    const { meter, words, home, undo, type } = await page.evaluate(() => {
      const box = (e) => { const { left, right, top, bottom } = e.getBoundingClientRect(); return { left, right, top, bottom }; };
      const labels = [...document.querySelectorAll('#level .labels span')];
      return { meter: box(document.querySelector('#level .meter')), words: labels.map(box), home: box(document.getElementById('home')), undo: box(document.getElementById('undo')),
        type: Math.min(...labels.map((e) => parseFloat(getComputedStyle(e).fontSize))) };
    });
    assert.ok(type >= 11, name);
    words.forEach((word, i) => {
      assert.ok(word.left >= (words[i - 1]?.right ?? meter.left - 2) + (i ? 2 : 0) && word.right <= meter.right + 2, `${name}: ${label}, word ${i}`);
    });
    if (size[0] >= 1000) assert.ok(meter.top >= home.bottom, name);
    else assert.ok(meter.left >= home.right && meter.right <= undo.left && meter.top >= home.top && meter.bottom <= home.bottom, name);
  }
  await app.press('#cut');
  const now = await places();
  blank.forEach((one, i) => { if (one && !one.startsWith('undo')) assert.equal(now[i], one, name); });
})));

test('a refused drawing again puts back the waiting cut, with its own tint and Cut', async () => {
  const app = await open();
  const all = async () => ({ ink: await app.ink(), tint: await app.copies('fall'), ready: await app.ready() });
  await app.drag([[55, 0], [62, 8], [69, 0]]);
  const before = await all();
  assert.deepEqual([before.ready, before.tint.length > 0], [true, true]);
  // The start dot goes up the crease, past where the line can be cut, and then well into the paper and across itself.
  const { at } = (await app.dots())[0];
  const up = await app.place([62, 0]);
  await app.slide([at, up, ...[[60, 0], [60, -30], [30, -30], [30, 110]].map(([x, y]) => [up[0] + x, up[1] + y])], { onPage: true });
  await app.lift();
  await app.settle();
  assert.equal(await app.message(), 'The line crosses itself. Try a simpler one.');
  assert.deepEqual(await all(), before);
  await app.page.tap('#cut');
  await app.settle();
  assert.equal(await app.count(), 1);
});

test('a drag that is interrupted puts back the waiting cut, with its own tint and Cut', async () => {
  const app = await open();
  const all = async () => [await app.copies(), await app.copies('fall'), await app.ink(), await app.ready()];
  await app.drag([[55, 0], [62, 8], [69, 0]]);
  const before = await all();
  const second = async () => app.page.evaluate(() => document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 99, isPrimary: false })));
  for (const [name, stop] of Object.entries({ cancel: () => app.touch('touchCancel'), second, escape: () => app.page.keyboard.press('Escape') })) {
    // Once as a moved dot, and once as a line begun again.
    for (const aside of [0, 40]) {
      const { at } = (await app.dots())[0];
      const up = await app.place([62, 0]);
      await app.slide([at, up, [up[0] + aside, up[1]]], { onPage: true });
      await stop();
      await app.settle();
      // Escape also drops the waiting line itself.
      if (name === 'escape') {
        assert.deepEqual([await app.ink(), await app.count()], ['', 0]);
      } else assert.deepEqual(await all(), before, `${name} ${aside}`);
      if (name !== 'cancel') await app.lift();
      await app.settle();
      if (name === 'escape') await app.drag([[55, 0], [62, 8], [69, 0]]);
      assert.deepEqual(await all(), before, `${name} ${aside}, after lifting`);
    }
  }
});

test('a button pressed by key while a dot is dragged acts on the waiting cut as it was', async () => {
  for (const id of ['cut', 'cancel']) {
    const app = await open();
    await app.drag([[55, 0], [62, 8], [69, 0]]);
    const { at } = (await app.dots())[2];
    await app.slide([at, await app.place([80, 0])], { onPage: true });
    await app.page.evaluate((name) => document.getElementById(name).click(), id);
    await app.settle();
    await app.lift();
    await app.settle();
    assert.deepEqual([await app.count(), (await app.dots()).length], [id === 'cut' ? 1 : 0, 0], id);
    if (id === 'cut') assert.equal((await app.flake()).slice(1).some((loop) => loop.some(([x]) => x > 72)), false, 'not as it was dragged');
  }
});

test('S11: twelve cuts can be made, up to Expert, and nothing is asked or refused for it', async () => {
  const app = await expert(); // which checks for a message or question after every cut
  assert.deepEqual([await app.count(), await app.hint(), await app.level()], [12, 'Draw another cut', 'Expert']);
  await app.unfold();
  const { label, count, words } = await app.scale();
  assert.deepEqual([label, count, words], ['Expert', '12 cuts', 'Expert, 12 cuts']);
});

test('A7, S12: the finish screen has the full scale, as wide with any number of cuts, and it is no control', async () => {
  const app = await open(calm);
  const { page } = app;
  const fulls = [];
  for (const [stroke, label, count] of [[TRIM, 'Easy', '1 cut'], [ZIGZAG, 'Medium', '2 cuts']]) {
    await app.cut(stroke);
    await app.unfold();
    const now = await app.scale();
    assert.deepEqual([now.label, now.count, now.words], [label, count, `${label}, ${count}`]);
    assert.deepEqual(await page.locator('#scale .labels span').allTextContents(), ['Easy', 'Medium', 'Hard', 'Expert']);
    fulls.push(now.full);
    if (label === 'Easy') await page.tap('#keep-designing');
  }
  assert.ok(fulls[0] > 0 && fulls[0] <= 0.25 && fulls[1] > 0.25 && fulls[1] <= 0.5, String(fulls));
  const wide = (text) => page.evaluate((words) => {
    if (words) document.getElementById('count').textContent = words;
    return document.querySelector('#scale .bar').getBoundingClientRect().width;
  }, text);
  const first = await wide();
  for (const text of ['1 cut', '9 cuts', '12 cuts']) assert.equal(await wide(text), first, text);
  const look = () => page.evaluate(() => document.body.outerHTML);
  const before = await look();
  const { x, y, width, height } = await page.locator('#scale').boundingBox();
  for (const part of [0.05, 0.3, 0.6, 0.95]) await page.touchscreen.tap(x + part * width, y + height / 2);
  await app.settle();
  assert.equal(await look(), before);
  assert.equal(await page.locator('#scale :is(button, a, input, [tabindex], [role])').count(), 0);
});

test('S12: New flake says how the flake stands', async () => {
  const app = await open(calm);
  await app.cut(DIAMOND);
  await app.unfold();
  await app.page.tap('#new-flake');
  await app.page.waitForFunction(() => document.getElementById('said').textContent === 'New flake. No cuts yet');
  assert.equal(await app.level(), null);
});

/** The grays of a part of a scale, on a screen of 3 dots to the point: how dark it is inside, `by` points from its edges, and along its upper edge. */
async function graysOf(app, id, by = 3) {
  const shot = (await app.page.screenshot()).toString('base64');
  const box = await app.page.locator(id).boundingBox();
  return app.page.evaluate(async ([data, b, inset]) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const ctx = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
    ctx.drawImage(image, 0, 0);
    const dark = (x, y, w, h) => {
      const { data: d } = ctx.getImageData(...[x, y, w, h].map((v) => Math.round(v * 3)));
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2] < 150) n++;
      return n / (d.length / 4);
    };
    return { inside: dark(b.x + inset, b.y + inset, b.width - 2 * inset, b.height - 2 * inset), edge: dark(b.x + 3, b.y, b.width - 6, 1) };
  }, [shot, box, by]);
}

test('C1b, S13: without color, what a waiting cut adds and what it takes away can be told apart on the meter, and from the solid part', async () => {
  for (const options of [phone(PHONES[0]), computer(COMPUTERS[0])]) {
    const app = await openWhole({ ...options, deviceScaleFactor: 3, ...calm });
    const grays = () => Promise.all(['full', 'change'].map((name) => graysOf(app, `#level .${name}`, 1.5)));
    await app.cut(TRIM);
    await app.cut([[20, 0], [25, 7], [30, 0]]);
    await app.drag(ZIGZAG);
    const [solid, adds] = await grays();
    await app.press('#cut');
    await app.settle();
    await app.drag(ROUND_IT);
    const [, goes] = await grays();
    const all = JSON.stringify({ solid, adds, goes });
    assert.ok((await app.meter()).by < 0, all);
    assert.ok(solid.inside > 0.95, `solid: ${all}`);
    assert.ok(adds.inside > 0.25 && adds.inside < 0.75, `striped: ${all}`);
    assert.ok(goes.inside < 0.15 && goes.edge > 0.3 && goes.edge < 0.9, `hollow, with a dashed outline: ${all}`);
  }
});

test('S13: without color, the current label and the solid part of the full scale can be told apart', async () => {
  const app = await open({ deviceScaleFactor: 3, ...calm });
  const grays = (id) => graysOf(app, id);
  await app.cut(TRIM);
  await app.cut(ZIGZAG);
  await app.unfold();
  const [solid, now, other] = [await grays('#scale .full'), await grays('#scale .now'), await grays('#scale .labels span:last-child')];
  assert.ok(solid.inside > 0.95, `solid ${solid.inside}`);
  assert.ok(now.inside > 0.6 && other.inside < 0.4, `the label ${now.inside}, the others ${other.inside}`);
});

// The meter in the designer, and the award on the finish screen, S8 to S13, A7, C1a, C1b, D-b and D-c of the spec. And what waits, when a drag of it fails.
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
    assert.equal((await app.meter()).count, '2 cuts');
    await app.cut(ROUND_IT);
    await is('Easy', 1);
    assert.equal(await said(app), 'Easy, 1 cut', 'the third cut takes in the other two');
    for (const [level, count] of [['Medium', 2], ['Easy', 1], [null, 0]]) {
      await app.step('undo');
      await is(level, count);
    }
    await app.step('redo');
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
  assert.equal(await app.award(), label);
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
  const places = () => page.evaluate(() => ['home', 'area', 'notes', 'views', 'all-tools', 'tools'].map((id) => {
    const { x, y, width, height } = document.getElementById(id).getBoundingClientRect();
    return width ? [id, x, y, id === 'tools' ? '' : width, height].join() : null; // the tools take the room of Describe, which leaves with the first cut
  }));
  assert.equal(await page.isVisible('#level'), false, name);
  const blank = await places();
  await app.cut(TRIM);
  await app.drag(ZIGZAG);
  for (const label of ['Easy', 'Medium', 'Hard', 'Expert']) {
    await page.evaluate((now) => { for (const e of document.querySelectorAll('#labels span')) e.classList.toggle('now', e.textContent === now); }, label);
    assert.deepEqual(await faults(page), [], name);
    const { meter, count, words, home, type } = await page.evaluate(() => {
      const box = (e) => { const { left, right, top, bottom } = e.getBoundingClientRect(); return { left, right, top, bottom }; };
      const labels = [...document.querySelectorAll('#labels span')];
      // The current one is as wide as its marker, and the others as their letters.
      const letters = (e) => { const range = document.createRange(); range.selectNodeContents(e); return range; };
      document.getElementById('count').textContent = '12 cuts';
      return { meter: box(document.getElementById('meter')), count: box(letters(document.getElementById('count'))), home: box(document.getElementById('home')),
        words: labels.map((e) => box(e.matches('.now') ? e : letters(e))), type: labels.map((e) => getComputedStyle(e).fontSize) };
    });
    assert.deepEqual(type, Array(4).fill('13px'), name);
    words.forEach((word, i) => {
      assert.ok(word.left >= (words[i - 1]?.right ?? meter.left - 5) + (i ? 1 : 0) && word.right <= meter.right + 5, `${name}: ${label}, word ${i}`);
      const part = meter.left + ((i + 0.5) * (meter.right - meter.left)) / 4;
      assert.ok(Math.abs((word.left + word.right) / 2 - part) < 0.6, `${name}: ${label}, word ${i} is under its part`);
    });
    if (size[0] >= 1000) assert.ok(meter.top >= home.bottom && count.left > home.right && count.bottom < home.bottom, name);
    else assert.ok(meter.left >= home.right && meter.right + 5 <= count.left && count.right <= size[0] && meter.top >= home.top && meter.bottom <= home.bottom, name);
  }
  await app.press('#cut');
  const now = await places();
  blank.forEach((one, i) => { if (one) assert.equal(now[i], one, name); });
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
  const { label, count, words } = await app.meter();
  assert.deepEqual([label, count, words], ['Expert', '12 cuts', 'Expert, 12 cuts']);
  await app.unfold();
  assert.equal(await app.award(), 'Expert');
});

test('D-b: the meter is drawn as it was before this change, and is as wide with any number of cuts', async () => {
  const app = await open(calm);
  const { page } = app;
  await app.cut(TRIM);
  await app.drag(ZIGZAG);
  const look = await page.evaluate(() => {
    const of = (one, ...names) => { const style = getComputedStyle(document.querySelector(one)); return names.map((name) => style[name]); };
    return [of('#bar', 'height', 'borderTopWidth', 'borderTopColor', 'backgroundColor'), of('#full', 'backgroundColor'), of('#change', 'borderTopWidth', 'borderTopStyle', 'borderTopColor'),
      of('#labels', 'fontSize', 'lineHeight', 'marginTop'), of('#labels .now', 'backgroundColor', 'color', 'fontWeight'), of('#count', 'fontSize', 'fontWeight')];
  });
  // As measured on `main` when this was built.
  const edge = await page.evaluate(() => getComputedStyle(document.getElementById('home')).borderTopWidth); // 1.5, or what the screen makes of it
  const [ink, white] = ['rgb(27, 49, 67)', 'rgb(255, 255, 255)'];
  assert.deepEqual(look, [['14px', edge, 'rgb(91, 122, 145)', white], [ink], [edge, 'solid', 'rgb(11, 92, 173)'], ['13px', '17px', '2px'], [ink, white, '600'], ['15px', '600']]);
  const wide = (text) => page.evaluate((words) => { document.getElementById('count').textContent = words; return document.getElementById('bar').getBoundingClientRect().width; }, text);
  const widths = [];
  for (const text of ['1 cut', '9 cuts', '12 cuts']) widths.push(await wide(text));
  assert.deepEqual(widths, Array(3).fill(widths[0]));
  assert.equal(await page.locator('#level :is(button, a, input, [tabindex], [role])').count(), 0);
});

test('D-c: the finish screen awards the level the meter had, in one large word under the title, read out, and it is no control', () => Promise.all([
  ...[...PHONES, [844, 340], [667, 331]].map((size) => [size, phone(size, calm)]), ...COMPUTERS.map((size) => [size, computer(size, calm)]),
].map(async ([size, options]) => {
  const app = await openWhole(options);
  const { page, cdp } = app;
  const name = size.join(' by ');
  for (const [stroke, level] of [[TRIM, 'Easy'], [ZIGZAG, 'Medium']]) {
    await app.cut(stroke);
    assert.equal(await app.level(), level, name);
    await app.unfold();
    assert.equal(await app.award(), level, name);
    assert.deepEqual(await faults(page), [], name);
    const { nodes } = await cdp.send('Accessibility.getFullAXTree');
    assert.equal(nodes.find((n) => n.role?.value === 'dialog' && n.name?.value === 'Your snowflake').description.value, `Level: ${level}`, name);
    assert.ok(nodes.some((n) => !n.ignored && n.role?.value === 'StaticText' && n.name.value === level), name);
    const [award, title, flake, print] = await Promise.all(['award', 'finish-title', 'flake', 'to-print'].map((id) => page.locator(`#${id}`).boundingBox()));
    assert.ok(award.y - title.y - title.height < 4 && award.y >= title.y + title.height - 8, `${name}: it is close under the title`);
    assert.ok(award.y + award.height <= print.y && (size[0] > size[1] && size[1] < 480 ? award.x >= flake.x + flake.width : award.y + award.height <= flake.y), `${name}: it is above the rest`);
    if (level === 'Easy') {
      await app.press('#edit');
      await page.waitForTimeout(350);
    }
  }
  assert.equal(await page.locator('#finish :is(#bar, #count), #award svg').count(), 0);
  // Large text, and otherwise like any other.
  assert.deepEqual(await page.evaluate(() => { const css = getComputedStyle(document.getElementById('achieved')); return [css.fontWeight, css.color, css.backgroundColor]; }), ['700', 'rgb(27, 49, 67)', 'rgba(0, 0, 0, 0)'], name);
  assert.deepEqual(await page.evaluate(() => { const e = document.getElementById('award'); return [e.tabIndex, e.querySelectorAll('button, a, [tabindex], [role]').length, getComputedStyle(e).cursor]; }), [-1, 0, 'auto']);
  // Tab goes round without stopping at it, and a press on it does nothing.
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => Boolean(document.activeElement.closest('#award'))), false, name);
  }
  const look = () => page.evaluate(() => document.body.outerHTML);
  await page.waitForSelector('#flake[role=button]'); // the hint comes a moment after the rest
  const before = await look();
  await app.press('#award', { force: true }); // it lets the press through to what is under it
  await app.settle();
  assert.equal(await look(), before, name);
  assert.deepEqual(app.errors, []);
})));

test('S12: New flake says how the flake stands', async () => {
  const app = await open(calm);
  await app.cut(DIAMOND);
  await app.unfold();
  await app.newFlake();
  await app.page.waitForFunction(() => document.getElementById('said').textContent === 'New flake. No cuts yet');
  assert.equal(await app.level(), null);
});

/** The grays of a part of a scale, on a screen of 3 dots to the point: how dark it is inside, `by` points from its edges, and along its upper edge. */
async function graysOf(app, id) {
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
  }, [shot, box, 3]);
}

test('C1b, S13: without color, what a waiting cut adds and what it takes away can be told apart on the meter, and from the solid part', async () => {
  for (const options of [phone(PHONES[0]), computer(COMPUTERS[0])]) {
    const app = await openWhole({ ...options, deviceScaleFactor: 3, ...calm });
    const grays = () => Promise.all(['full', 'change'].map((name) => graysOf(app, `#${name}`)));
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

test('S13: without color, the current label of the meter can be told from the others', async () => {
  const app = await open({ deviceScaleFactor: 3, ...calm });
  await app.cut(TRIM);
  await app.cut(ZIGZAG);
  const [now, other] = [await graysOf(app, '#labels .now'), await graysOf(app, '#labels span:last-child')];
  assert.ok(now.inside > 0.6 && other.inside < 0.4, `the label ${now.inside}, the others ${other.inside}`);
});

// S8 to S13: the scale on the page, with real touches.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAMOND, open } from './browser.mjs';
import { polar } from './drawing.mjs';
import { expert } from './screen.mjs';

const ZIGZAG = [[46, 0], [50, 11], [55, 6], [61, 13], [66, 5], [72, 10], [76, 0]];
const ROUND_IT = [[38, 0], [60, 22], [86, 0]];
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-4, `${a} and ${b}`);
const still = ({ label, full, change }) => ({ label, full, change });

test('S8: a waiting cut shows what it adds and the new label, Cut makes just that, and Cancel puts it back', async () => {
  const app = await open();
  await app.cut([[84, -20], [80, 0], [84, 20]]);
  const before = await app.scale();
  assert.deepEqual([before.label, before.change, before.words, await app.count()], ['Easy', 0, 'Easy, 1 cut', 1]);
  await app.drag(ZIGZAG);
  const shown = await app.scale();
  assert.deepEqual([shown.label, shown.change, await app.count()], ['Medium', 'adds', 1]);
  near(shown.full, before.full);
  assert.equal(shown.words, 'Easy, 1 cut. This cut would make it Medium.');
  await app.page.tap('#cancel');
  assert.deepEqual(await app.scale(), before);

  await app.drag(ZIGZAG);
  await app.page.tap('#cut');
  const after = await app.scale();
  assert.deepEqual([after.label, after.change, after.words, await app.count()], ['Medium', 0, 'Medium, 2 cuts', 2]);
  near(after.full, shown.full + shown.by);
});

test('S8: it follows a dot while that moves, and a flip', async () => {
  const app = await open();
  await app.tool('line');
  await app.drag([[46, 0], [60, 13]]);
  await app.drag([[60, 13], [78, 0]]);
  const wide = await app.scale();
  const { at } = (await app.dots())[2];
  await app.slide([at, await app.place([52, 0])], { onPage: true });
  await app.settle();
  const held = await app.scale();
  assert.ok(held.label === 'Medium' && held.by > wide.by, 'an opening of 6 counts before the finger lifts');
  await app.lift();
  await app.settle();
  assert.deepEqual(await app.scale(), held);
  await app.page.tap('#cancel');

  await app.tool('free');
  await app.cut([polar(84, -36), polar(84, 0), polar(84, 36)].flatMap((p, i, all) => (i ? [polar(84, -18 + 36 * (i - 1)), p] : [p])));
  assert.equal(await app.count(), 1, await app.message());
  await app.cut(DIAMOND);
  await app.drag([[24, -15], [24, 15]]);
  const middle = await app.scale();
  await app.page.tap('#flip');
  const outside = await app.scale();
  assert.notDeepEqual(still(outside), still(middle));
});

test('S8, S10: a refused drawing again puts back the waiting cut, with its own scale, tint and Cut', async () => {
  const app = await open();
  const all = async () => ({ scale: await app.scale(), ink: await app.ink(), tint: await app.copies('main', 'fall'), ready: await app.ready() });
  await app.drag([[55, 0], [62, 8], [69, 0]]);
  const before = await all();
  assert.deepEqual([before.scale.change, before.ready, before.tint.length > 0], ['adds', true, true]);
  // The start dot goes up the crease, past where the line can be cut, and then well into the paper.
  const { at } = (await app.dots())[0];
  const up = await app.place([62, 0]);
  await app.slide([at, up, [up[0] + 40, up[1]]], { onPage: true });
  await app.lift();
  await app.settle();
  assert.equal(await app.message(), 'Scissors have to start and finish at an edge. Take the line to an edge.');
  assert.deepEqual(await all(), before);
  await app.page.tap('#cut');
  await app.settle();
  const after = await app.scale();
  assert.deepEqual([after.label, await app.count()], [before.scale.label, 1]);
  near(after.full, before.scale.full + before.scale.by);
});

test('S8, S10: a drag that is interrupted puts back the waiting cut, with its own scale and Cut', async () => {
  const app = await open();
  const all = async () => [await app.scale(), await app.ink(), await app.ready()];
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
        assert.deepEqual((await app.scale()).words, 'No cuts yet');
      } else assert.deepEqual(await all(), before, `${name} ${aside}`);
      if (name !== 'cancel') await app.lift();
      await app.settle();
      if (name === 'escape') await app.drag([[55, 0], [62, 8], [69, 0]]);
      assert.deepEqual(await all(), before, `${name} ${aside}, after lifting`);
    }
  }
});

test('S8: a button pressed by key while a dot is dragged acts on the waiting cut as it was', async () => {
  for (const id of ['cut', 'cancel']) {
    const app = await open();
    await app.drag([[55, 0], [62, 8], [69, 0]]);
    const { full, by } = await app.scale();
    const { at } = (await app.dots())[2];
    await app.slide([at, await app.place([80, 0])], { onPage: true });
    await app.page.evaluate((name) => document.getElementById(name).click(), id);
    await app.settle();
    await app.lift();
    await app.settle();
    const after = await app.scale();
    assert.deepEqual([await app.count(), after.change, (await app.dots()).length], [id === 'cut' ? 1 : 0, 0, 0], id);
    near(after.full, id === 'cut' ? full + by : 0);
  }
});

test('the bar is as wide with 0 cuts as with 12', async () => {
  const app = await open();
  const wide = (text) => app.page.evaluate((words) => {
    if (words) document.getElementById('count').textContent = words;
    return document.getElementById('bar').getBoundingClientRect().width;
  }, text);
  const first = await wide();
  for (const text of ['1 cut', '9 cuts', '12 cuts']) assert.equal(await wide(text), first, text);
});

test('S9: a waiting cut that makes the flake easier shows what would go and the lower label, and Cut makes just that', async () => {
  const app = await open();
  await app.cut([[84, -20], [80, 0], [84, 20]]);
  await app.cut(ZIGZAG);
  const before = await app.scale();
  assert.equal(before.label, 'Medium');
  await app.drag(ROUND_IT);
  const shown = await app.scale();
  assert.deepEqual([shown.label, shown.change, shown.words], ['Easy', 'goes', 'Medium, 2 cuts. This cut would make it Easy.']);
  near(shown.full + shown.by, before.full);
  await app.page.tap('#cut');
  const after = await app.scale();
  assert.deepEqual([after.label, after.change, after.words], ['Easy', 0, 'Easy, 1 cut']);
  near(after.full, shown.full);
  assert.equal(await app.count(), 1, 'the third cut takes in the other two');
});

test('S10: with a line unfinished, dashed, refused or being drawn, the scale and count are those of the flake as it is', async () => {
  const app = await open();
  await app.cut(DIAMOND);
  const [now, count] = [await app.scale(), await app.count()];
  const same = async (what) => assert.deepEqual([await app.scale(), await app.count()], [now, count], what);
  await app.drag([[20, 9], [40, 14]]);
  await same('refused');
  await app.drag([[8, -1], [14, 5], [23, -1]]);
  assert.equal(await app.ink(), 'waiting');
  await same('dashed');
  await app.page.tap('#cancel');
  await app.tool('line');
  await app.drag([[30, 0], [36, 8]]);
  assert.equal(await app.ink(), 'unfinished');
  await same('unfinished');
  await app.page.tap('#cancel');
  await app.tool('free');
  await app.drag([[26, 0], [31, 9], [38, 0]]);
  assert.equal((await app.scale()).change, 'adds');
  await app.slide([polar(50, 30), polar(60, 20), polar(66, 25)]);
  await app.settle();
  await same('while a stroke is drawn in place of the waiting one');
  await app.lift();
});

test('S8, S10: a waiting shape shows what it would add as it is dragged, and nothing where it cannot be cut', async () => {
  const app = await open();
  await app.cut(DIAMOND);
  const now = await app.scale();
  await app.shapes();
  assert.deepEqual(await app.scale(), now, 'nothing is chosen yet');
  await app.shape('tree');
  const shown = await app.scale();
  assert.deepEqual([shown.change, await app.count()], ['adds', 1], await app.message());
  assert.match(shown.words, /^Easy, 1 cut\. This cut would make it (Medium|Hard)\.$/);
  // Onto the diamond, and back to where it can be cut, all in one drag.
  const from = await app.page.evaluate(() => { const { left, right, top, bottom } = document.querySelector('#main .line').getBoundingClientRect(); return [(left + right) / 2, (top + bottom) / 2]; });
  const onto = await app.place([62, 0]);
  await app.slide([from, onto], { onPage: true });
  await app.settle();
  assert.deepEqual([await app.scale(), await app.ink()], [now, 'waiting']);
  await app.touch('touchMove', from);
  await app.settle();
  assert.deepEqual(await app.scale(), shown);
  await app.lift();
  await app.settle();
  assert.deepEqual(await app.scale(), shown);
  await app.page.tap('#cut-out');
  const after = await app.scale();
  assert.deepEqual([after.label, after.change, await app.count()], [shown.label, 0, 2]);
  near(after.full, shown.full + shown.by);
  await app.page.waitForTimeout(350);
  await app.shapes('house');
  await app.page.tap('#close-shapes');
  assert.deepEqual(await app.scale(), after);
});

test('S11: twelve cuts can be made, up to Expert, and nothing is asked or refused for it', async () => {
  const app = await expert(); // which checks for a message or question after every cut
  assert.equal(await app.count(), 12);
  assert.equal(await app.hint(), 'Draw from one fold line to the next');
  assert.equal((await app.scale()).words, `Expert, ${await app.count()} cuts`);
  await app.unfold();
  assert.equal(await app.page.textContent('#judged'), `Expert, ${await app.count()} cuts`);
});

test('S12: the scale is no control: tapping it changes nothing, and it cannot take focus', async () => {
  const app = await open();
  await app.cut(DIAMOND);
  await app.page.waitForFunction(() => document.getElementById('said').textContent);
  const look = () => app.page.evaluate(() => document.body.outerHTML);
  const before = await look();
  const { x, y, width, height } = await app.page.locator('#scale').boundingBox();
  for (const part of [0.05, 0.3, 0.6, 0.95]) await app.page.touchscreen.tap(x + part * width, y + height / 2);
  await app.settle();
  assert.equal(await look(), before);
  assert.equal(await app.page.locator('#scale :is(button, a, input, [tabindex], [role])').count(), 0);
});

test('S12: New flake says how the scale stands', async () => {
  const app = await open({ reducedMotion: 'reduce' });
  await app.cut(DIAMOND);
  await app.unfold();
  assert.equal(await app.page.textContent('#judged'), 'Easy, 1 cut');
  await app.page.tap('#new-flake');
  await app.page.waitForFunction(() => document.getElementById('said').textContent === 'New flake. No cuts yet');
  assert.deepEqual(still(await app.scale()), { label: null, full: 0, change: 0 });
});

test('S13: without color, the current label, the solid part, what is added and what would go can be told apart', async () => {
  const app = await open({ deviceScaleFactor: 3 });
  /** The grays of a part of the scale: how dark it is inside, and along its upper edge. */
  const grays = async (id) => {
    const shot = (await app.page.screenshot()).toString('base64');
    const box = await app.page.locator(id).boundingBox();
    return app.page.evaluate(async ([data, b]) => {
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
      return { inside: dark(b.x + 3, b.y + 3, b.width - 6, b.height - 6), edge: dark(b.x + 3, b.y, b.width - 6, 1) };
    }, [shot, box]);
  };
  await app.cut([[84, -20], [80, 0], [84, 20]]);
  await app.cut([[20, 0], [25, 7], [30, 0]]);
  await app.drag(ZIGZAG);
  const [solid, adds, now] = [await grays('#full'), await grays('#change'), await grays('#labels .now')];
  await app.page.tap('#cut');
  await app.drag(ROUND_IT);
  const goes = await grays('#change');
  const other = await grays('#labels span:last-child');
  assert.ok(solid.inside > 0.95, `solid ${solid.inside}`);
  assert.ok(adds.inside > 0.25 && adds.inside < 0.75 && adds.edge > 0.95, `striped, with an outline: ${adds.inside}, ${adds.edge}`);
  assert.ok(goes.inside < 0.15 && goes.edge > 0.3 && goes.edge < 0.9, `hollow, with a dashed outline: ${goes.inside}, ${goes.edge}`);
  assert.ok(now.inside > 0.6 && other.inside < 0.4, `the label ${now.inside}, the others ${other.inside}`);
});

/** Drag from a place on the page up and down, on a processor 4 times slower, and hold every step to 50 ms. */
async function keepsUp(app, t, what, from) {
  await app.cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const { times, ready } = await app.page.evaluate(async ([x, y]) => {
    const stage = document.getElementById('stage');
    stage.setPointerCapture = () => {};
    const send = (type, dy) => stage.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 9, clientX: x, clientY: y + dy }));
    const real = window.requestAnimationFrame;
    const took = [];
    let could = 0;
    window.requestAnimationFrame = (f) => real((now) => {
      const began = performance.now();
      f(now);
      document.getElementById('bar').getBoundingClientRect();
      took.push(performance.now() - began);
      if (document.getElementById('scale-words').textContent.includes('This cut')) could++;
    });
    send('pointerdown', 0);
    for (let i = 0; i < 120; i++) {
      send('pointermove', 25 * Math.sin(i / 20));
      await new Promise((done) => { real(done); });
    }
    send('pointerup', 0);
    return { times: took.sort((a, b) => a - b), ready: could };
  }, from);
  const usual = times[Math.floor(times.length * 0.95)];
  t.diagnostic(`${what}, ${await app.count()} cuts, ${times.length} steps, ${ready} of them a cut that can be made: half within ${times[times.length >> 1].toFixed(1)} ms, 95% within ${usual.toFixed(1)}, worst ${times.at(-1).toFixed(1)}`);
  assert.ok(times.length > 60 && ready > 30, `${times.length} steps, ${ready} ready`);
  assert.ok(usual < 50, `${usual} ms`);
}

for (const strokes of [16, 25]) test(`a dot dragged on a frilly Expert flake of ${strokes} strokes keeps up with the scale, on a processor 4 times slower`, async (t) => {
  const app = await expert({ more: strokes - 12 });
  // A notch in the outer edge, between the frills, that stays ready to cut, so that every step runs every test.
  await app.tool('line');
  await app.drag([polar(92, 9), polar(74, 15)]);
  await app.drag([polar(74, 15), polar(89, 21)]);
  await keepsUp(app, t, `${strokes} strokes`, (await app.dots())[1].at);
});

test('a shape dragged on a frilly Expert flake keeps up with the scale, on a processor 4 times slower', async (t) => {
  // With room beside one kind of crease, so that most steps run every test.
  const spared = ([x, y]) => {
    const [r, a] = [Math.hypot(x, y), Math.abs((Math.atan2(y, x) * 180) / Math.PI)];
    return r > 26 && r < 64 && Math.abs(a - 30) < 18;
  };
  const app = await expert({ more: 10, cuts: 7, spared });
  await app.shapes('house');
  await app.page.tap('#smaller');
  await app.tap(polar(47, 30));
  assert.ok(await app.ready('cut-out'), await app.message());
  await keepsUp(app, t, 'a shape', await app.place(polar(47, 30)));
});

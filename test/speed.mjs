// How fast the page answers. `npm run check` runs this file last and by itself, because other tests beside it would slow it down.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { SHAPES } from '../src/config.js';
import { newDesign } from '../src/rules.js';
import { cutStroke } from '../src/strokes.js';
import { openClose as open } from './browser.mjs';
import { circle, polar, randomStroke } from './drawing.mjs';
import { beta, saved } from './describing.mjs';
import { computer, expert } from './screen.mjs';
import { seeded } from './support.mjs';

const counts = JSON.parse(await readFile(new URL('flake-counts.json', import.meta.url), 'utf8'));

/** Close the page when its test is over. While it is open, a slowed processor stays busy and slows the next test. */
const closed = (t, app) => {
  t.after(() => app.context.close());
  return app;
};

const CLOSE = 3.4; // screen points for each mm in the close-up of a 390 by 664 screen

test('15: Rotate takes at most a quarter of a second', async (t) => {
  const app = closed(t, await open());
  const times = await app.page.evaluate(() => new Promise((resolve) => {
    const began = performance.now();
    document.getElementById('rotate').click();
    const moving = document.querySelector('#main .spin').getAnimations({ subtree: true }).concat(document.getAnimations());
    const look = () => (document.getAnimations().length ? requestAnimationFrame(look) : resolve([moving.length, performance.now() - began]));
    look();
  }));
  assert.ok(times[0] > 0, 'it moves');
  assert.ok(times[1] <= 290, `${times[1]} ms, with a frame or two to notice`);
});

test('a stroke on a flake with seven cuts is quick, whether it is cut, moved or refused', (t) => {
  const random = seeded(7);
  const flakes = [];
  while (flakes.length < 15) {
    let design = newDesign();
    for (let i = 0; i < 150 && design.cuts.length < 7; i++) design = cutStroke(design, randomStroke(random), CLOSE).design ?? design;
    if (design.cuts.length === 7) flakes.push(design);
  }
  const times = [];
  for (const design of flakes) {
    for (let i = 0; i < 80; i++) {
      // Circles inside a panel are the slow case: each may be tried in 18 places.
      const stroke = i % 4 ? randomStroke(random)
        : circle(polar(35 + random() * 55, 30 * Math.floor(random() * 12) + 11 + random() * 8), 3.5 + random() * 3, random());
      const began = performance.now();
      const { code } = cutStroke(design, stroke, CLOSE);
      const took = performance.now() - began;
      if (code !== 'off-paper') times.push(took); // which is nothing to do
    }
  }
  times.sort((a, b) => a - b);
  const [usual, worst] = [times[Math.floor(times.length * 0.95)], times.at(-1)];
  t.diagnostic(`${times.length} strokes: 95% within ${usual.toFixed(0)} ms, worst ${worst.toFixed(0)} ms`);
  assert.ok(usual <= 75 && worst <= 200, `${usual} ms, worst ${worst} ms`);
});

for (const [where, options] of [['a phone', {}], ['a computer', computer()]]) test(`the live line keeps to one frame and the proposal and the cut to 300 ms each, on an Expert flake with ten cuts and a processor 4 times slower, on ${where}`, async (t) => {
  const app = closed(t, await expert(options));
  const [x, y] = await app.place([60, 0]); // the middle of the strokes
  await app.cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  // Time the page's own work: handling a move with its drawing, and lifting.
  const { drawing, lifting, cutting, cuts } = await app.page.evaluate(async ([left, top]) => {
    const stage = document.getElementById('stage');
    stage.setPointerCapture = () => {};
    const send = (type, x, y) => stage.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 9, clientX: left + x, clientY: top + y }));
    const real = window.requestAnimationFrame;
    const times = [];
    window.requestAnimationFrame = (f) => real((now) => {
      const began = performance.now();
      f(now);
      document.querySelector('#main .line').getBoundingClientRect();
      times.push(performance.now() - began);
    });
    send('pointerdown', 0, -15);
    for (let i = 0; i < 120; i++) {
      send('pointermove', 60 * Math.sin(i / 38), i - 15);
      await new Promise((done) => { real(done); });
    }
    send('pointerup', 0, 105);
    // The time to lift, and to cut, for arches all over both panels. Most are refused by the strength test, which is the slow part.
    const time = (act) => {
      const began = performance.now();
      act();
      document.querySelector('#main .paper').getBoundingClientRect();
      return performance.now() - began;
    };
    const [lifting, cutting] = [[], []];
    for (let i = 0; i < 40; i++) {
      const [x, y, wide] = [15 * (i % 10) - 75, 45 * Math.floor(i / 10) - 65, (i % 2 ? 1 : -1) * 45];
      send('pointerdown', x, y);
      for (let k = 1; k <= 30; k++) send('pointermove', x + wide * Math.sin(k / 9.5), y + 3 * k);
      lifting.push(time(() => send('pointerup', x, y + 90)));
      if (document.getElementById('cut').getAttribute('aria-disabled') === 'true') continue;
      cutting.push(time(() => document.getElementById('cut').click()));
      document.getElementById('undo').click();
    }
    return { drawing: times.sort((a, b) => a - b), lifting: Math.max(...lifting), cutting: Math.max(...cutting), cuts: cutting.length };
  }, [x, y]);
  const usual = drawing[Math.floor(drawing.length * 0.95)];
  t.diagnostic(`${drawing.length} frames: 95% within ${usual.toFixed(1)} ms; lifting took at most ${lifting.toFixed(0)} ms, and Cut ${cutting.toFixed(0)} ms, ${cuts} times`);
  assert.ok(drawing.length > 50 && usual <= 16, `${usual} ms`);
  assert.ok(cuts > 0 && lifting <= 300 && cutting <= 300, `${lifting} and ${cutting} ms`);
});

test('9: the opening keeps up, with the snow behind it and a processor 4 times slower', async (t) => {
  const app = closed(t, await open({ title: true }));
  await app.page.waitForSelector('#snow svg', { state: 'attached' });
  await app.cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await app.page.waitForTimeout(500);
  const times = [];
  for (let i = 0; i < 3; i++) {
    times.push(...await app.page.evaluate(() => new Promise((done) => {
      const all = [];
      let last = 0;
      const next = (now) => {
        if (last) all.push(now - last);
        last = now;
        if (all.length && document.querySelector('.sways')) done(all);
        else requestAnimationFrame(next);
      };
      document.getElementById('hero').click();
      requestAnimationFrame(next);
    })));
    await app.page.waitForTimeout(400);
  }
  times.sort((a, b) => a - b);
  const usual = times[Math.floor(times.length * 0.95)];
  t.diagnostic(`${times.length} frames: 95% within ${usual.toFixed(0)} ms, worst ${times.at(-1).toFixed(0)}`);
  assert.ok(times.length > 150 && usual <= 50, `${usual} ms, ${times.length} frames`);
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
      document.querySelector('#main .line').getBoundingClientRect();
      took.push(performance.now() - began);
      if (document.getElementById('area').dataset.ink === 'live') could++;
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

for (const strokes of [16, 25]) test(`a dot dragged on a frilly Expert flake of ${strokes} strokes keeps up, on a processor 4 times slower`, async (t) => {
  const app = closed(t, await expert({ more: strokes - 12 }));
  // A notch in the outer edge, between the frills, that stays ready to cut, so that every step runs every test.
  await app.tool('line');
  await app.drag([polar(92, 9), polar(74, 15)]);
  await app.drag([polar(74, 15), polar(89, 21)]);
  await keepsUp(app, t, `${strokes} strokes`, (await app.dots())[1].at);
});

for (const strokes of [16, 25]) test(`a Line that stops short of every edge keeps up on a frilly Expert flake of ${strokes} strokes, on a processor 4 times slower`, async (t) => {
  const app = closed(t, await expert({ more: strokes - 12 }));
  // Every step looks for the shortest way on to an edge that can be cut, from both ends.
  await app.tool('line');
  await app.drag([polar(80, 12), polar(84, 17)]);
  await keepsUp(app, t, `${strokes} strokes`, (await app.dots())[1].at);
});

test('a shape dragged on a frilly Expert flake keeps up, on a processor 4 times slower', async (t) => {
  // With room beside one kind of crease, so that most steps run every test.
  const spared = ([x, y]) => {
    const [r, a] = [Math.hypot(x, y), Math.abs((Math.atan2(y, x) * 180) / Math.PI)];
    return r > 26 && r < 64 && Math.abs(a - 30) < 18;
  };
  const app = closed(t, await expert({ more: 10, cuts: 7, spared }));
  await app.shapes('house');
  await app.size(18);
  await app.tap(polar(47, 30));
  assert.ok(await app.ready('cut-out'), await app.message());
  await keepsUp(app, t, 'a shape', await app.place(polar(47, 30)));
});

test('14: on a flake with ten cuts and a processor 4 times slower, the outline follows the handle within 50 ms, never later than 100, and is dashed or solid at once', async (t) => {
  // Its cuts leave room beside one kind of crease, so that growing goes from what can be cut to what cannot, and back.
  const spared = ([x, y]) => {
    const [r, a] = [Math.hypot(x, y), Math.abs((Math.atan2(y, x) * 180) / Math.PI)];
    return r > 38 && r < 66 && Math.abs(a - 30) < 14;
  };
  const app = closed(t, await expert({ more: 10, cuts: 10, spared }));
  assert.ok(await app.count() >= 10);
  for (const shape of ['deer', 'bird', 'house']) {
    await app.shapes(shape);
    await app.tap(polar(52, 30));
    await app.size(Math.max(18, SHAPES[shape].sizes[0]));
    assert.ok(await app.ready('cut-out'), `${shape}: ${await app.message()}`);
    await app.cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const { waits, inks, sizes, rested } = await app.page.evaluate(async ([x, y]) => {
      const stage = document.getElementById('stage');
      stage.setPointerCapture = () => {};
      const { left, right } = document.querySelector('#main .line').getBoundingClientRect();
      const outward = Math.sign(x - (left + right) / 2);
      const send = (type, by) => stage.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 9, clientX: x + outward * by, clientY: y + by }));
      const ink = () => document.getElementById('area').dataset.ink;
      const [waits, inks, sizes] = [[], new Set(), new Set()];
      const by = (i) => 18 * Math.sin(i / 19);
      send('pointerdown', 0);
      for (let i = 1; i <= 120; i++) {
        // From the movement until the frame that shows it has been laid out.
        const began = performance.now();
        send('pointermove', by(i));
        await new Promise(requestAnimationFrame);
        document.querySelector('#main .line').getBoundingClientRect();
        waits.push(performance.now() - began);
        sizes.add(document.querySelector('#main .line').getAttribute('d'));
        inks.add(ink());
      }
      const held = ink();
      send('pointerup', by(120));
      return { waits: waits.sort((a, b) => a - b), inks: [...inks].sort(), sizes: sizes.size, rested: [held, ink()] };
    }, await app.handle());
    await app.cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    const [usual, worst] = [waits[Math.floor(waits.length * 0.95)], waits.at(-1)];
    t.diagnostic(`${shape}, ${await app.count()} cuts, ${sizes} sizes: half within ${waits[60].toFixed(1)} ms, 95% within ${usual.toFixed(1)}, worst ${worst.toFixed(1)}`);
    assert.ok(sizes > 40 && usual <= 50 && worst <= 100, `${sizes} sizes, ${usual} ms, worst ${worst} ms`);
    assert.deepEqual([inks, rested[0]], [['live', 'waiting'], rested[1]], `${shape}: dashed and solid`);
    await app.page.tap('#close-shapes');
  }
});

for (const strokes of [16, 25]) test(`a shape finds its place, and then that there is none, on a frilly Expert flake of ${strokes} strokes, on a processor 4 times slower`, async (t) => {
  const app = closed(t, await expert({ more: strokes - 12 }));
  const took = async (name) => {
    await app.cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    const ms = await app.page.evaluate((value) => {
      const began = performance.now();
      document.querySelector(`#shape [value=${value}]`).click();
      document.querySelector('#main .line').getBoundingClientRect();
      return performance.now() - began;
    }, name);
    await app.cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    return ms;
  };
  const times = [];
  for (let full = false; !full;) {
    await app.shapes();
    if (!times.length) await app.press('#sets [value=Home]');
    times.push(await took('house'));
    full = /^There is no room/.test(await app.message());
    if (!full) await app.page.tap('#cut-out');
    assert.ok(times.length < 20);
  }
  times.push(await took('cat'), await took('heart'));
  t.diagnostic(`${strokes} strokes: ${times.map((ms) => ms.toFixed(0)).join(', ')} ms`);
  assert.ok(Math.max(...times) < 300, `${times} ms`);
});

/** In the page: note the page's own work in each frame, in ms, and how long the frame before it was on the screen. */
function noteFrames() {
  const real = window.requestAnimationFrame;
  window.frames = [];
  window.requestAnimationFrame = (act) => real((now) => {
    const began = performance.now();
    act(now);
    const work = performance.now() - began;
    const last = window.frames.at(-1);
    const over = !document.querySelector('.opening, .falling'); // what was moving
    const ended = document.getElementById('fall').hidden; // the scene, if it had begun
    if (last?.now === now) Object.assign(last, { work: last.work + work, over, ended });
    else window.frames.push({ now, work, over, ended, long: last ? now - last.now : 0, done: performance.now() });
  });
}

for (const [where, options] of [['a phone', {}], ['a computer', computer()]]) test(`006, F24 and F25: the most detailed flake opens smoothly while its scene is made ready, falls within 200 ms of the tap, and takes at most 16 ms of each frame, on a processor 4 times slower, on ${where}`, async (t) => {
  // It can share a picture, so that one is made ahead.
  const before = (one) => one.addInitScript(() => {
    Navigator.prototype.canShare = () => true;
    Navigator.prototype.share = async () => {};
    window.made = [];
    const { toBlob } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.toBlob = function give(done, ...rest) {
      const mark = { asked: performance.now() };
      window.made.push(mark);
      toBlob.call(this, (blob) => { mark.done = performance.now(); done(blob); }, ...rest);
    };
  });
  const app = closed(t, await expert({ more: 13, before, ...options }));
  const { page, cdp } = app;
  await page.waitForTimeout(350);
  await page.evaluate(noteFrames);
  await cdp.send('HeapProfiler.collectGarbage'); // what drawing 25 strokes in a few seconds has left behind
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const list = (ms) => [...ms].sort((a, b) => a - b);
  const of = (ms, part) => list(ms)[Math.min(ms.length - 1, Math.floor(ms.length * part))].toFixed(1);

  const opening = await page.evaluate(async () => {
    window.frames.length = 0;
    const began = performance.now();
    document.getElementById('unfold').click();
    const pressed = performance.now() - began;
    const is = (test) => new Promise((ok) => { const look = () => (test() ? ok(performance.now() - began) : setTimeout(look, 5)); look(); });
    const flat = await is(() => !document.querySelector('#finish.opening'));
    const frames = window.frames.filter(({ over }) => !over);
    return { pressed, flat, hint: await is(() => document.getElementById('tap-hint').textContent), frames };
  });
  const [long, work] = ['long', 'work'].map((one) => opening.frames.map((frame) => frame[one]));
  t.diagnostic(`the opening: ${long.length} frames, 95% at most ${of(long, 0.95)} ms, worst ${of(long, 1)}; the page's own work, worst ${of(work, 1)}; flat after ${opening.flat.toFixed(0)} ms, and the hint after ${opening.hint.toFixed(0)}`);

  const { first, frames, waited, closing } = await page.evaluate(async () => {
    // The flake is tapped at the worst moment, just as the picture for Share is on its way.
    const from = performance.now();
    while (!window.made.length) await new Promise((ok) => { setTimeout(ok, 2); });
    const waited = window.made[0].asked - from;
    window.frames.length = 0;
    const began = performance.now();
    document.querySelector('#flake .ring').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    while (!document.getElementById('fall').hidden) await new Promise((ok) => { setTimeout(ok, 50); });
    document.getElementById('finish').classList.remove('opening');
    // The frame that ends it already lays out the folded paper, and belongs to the opening that follows.
    const last = window.frames.findIndex(({ ended }) => ended);
    return { waited, first: window.frames[0].done - began, frames: window.frames.slice(0, last), closing: window.frames[last].work };
  });
  const own = frames.map((frame) => frame.work);
  t.diagnostic(`the scene: it moves ${first.toFixed(0)} ms after the tap; ${own.length} frames, 95% within ${of(own, 0.95)} ms, worst ${of(own, 1)}, and ${closing.toFixed(1)} to end it; the picture for Share was begun ${waited.toFixed(0)} ms after the hint, and took ${(await page.evaluate(() => window.made[0].done - window.made[0].asked)).toFixed(0)}`);
  assert.ok(waited > 700, 'the picture waits until the opening is long over');
  assert.ok(opening.frames.length > 30 && Math.max(...long) <= 50, `a frame of ${of(long, 1)} ms in the opening`);
  assert.ok(opening.hint - opening.flat <= 500, `the hint came ${opening.hint - opening.flat} ms after the buttons`);
  assert.ok(first <= 200, `${first} ms`);
  assert.ok(own.length > 50 && Math.max(...own) <= 16, `${of(own, 1)} ms`);
  assert.ok(closing <= 50, `${closing} ms to end it`);
});

// Those with the fewest and the most selected pictures and the hardest to fit, or with EVERY_ANSWER=1 all, which takes 8 minutes.
const ANSWERS = process.env.EVERY_ANSWER ? [...saved.keys()] : [0, 5, 7, 8, 17];
for (const n of ANSWERS) test(`011, 6 to 9: all styles of answer ${n} are made in time and shown at once, and the page never stands still for more than 200 ms, on a processor 4 times slower`, async (t) => {
  const { words, answer } = saved[n];
  const app = closed(t, await beta());
  await app.describe({ words, answer, flakes: false });
  await app.page.waitForTimeout(500);
  await app.cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const { first, gap, styles } = await app.page.evaluate(async () => {
    const LIMIT = 20_000;
    const flakes = document.getElementById('flakes');
    let [first, gap, last] = [null, 0, performance.now()];
    const began = last;
    document.getElementById('make').click();
    while (last - began < LIMIT) {
      await new Promise((done) => { setTimeout(done); });
      const now = performance.now();
      gap = Math.max(gap, now - last);
      last = now;
      if (flakes.children.length) first ??= now - began;
    }
    // Now every style is ready. The one in view comes last.
    const styles = {};
    for (const name of ['crystal', 'geometric', 'natural']) {
      const pressed = performance.now();
      document.querySelector(`#styles [value=${name}]`).click();
      await new Promise((done) => { requestAnimationFrame(() => setTimeout(done)); }); // it is painted
      styles[name] = { count: flakes.children.length, took: performance.now() - pressed, words: document.getElementById('making').textContent };
      await new Promise((done) => { setTimeout(done, 400); });
    }
    return { first, gap, styles };
  });
  t.diagnostic(`first after ${(first / 1000).toFixed(1)} s, longest without a rest ${gap.toFixed(0)} ms, ${Object.entries(styles).map(([name, { count, took }]) => `${name} ${count} flakes shown in ${took.toFixed(0)} ms`).join(', ')}`);
  assert.ok(first <= 3000, `the first flake came after ${first} ms`);
  assert.ok(gap <= 200, `${gap} ms without a rest`);
  for (const [name, { count, took, words: under }] of Object.entries(styles)) {
    assert.notEqual(under, 'Making flakes.', `${name} is not done after 20 s`);
    assert.ok(count >= Math.min(3, counts[words][name]), `${name}: ${count} flakes`);
    assert.ok(took <= 300, `${name} was shown after ${took} ms`);
  }
});

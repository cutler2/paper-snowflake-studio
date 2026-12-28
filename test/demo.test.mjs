// The demo: the cut that waits the first time, the few things shown with it, Skip, and what the page remembers of it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SETS } from '../src/config.js';
import { DEMO_CUT, SEEN } from '../src/demo.js';
import { open } from './browser.mjs';
import { COMPUTERS, DESIGN, PHONES, active, back, computer, faults, filled, isTitle, phone, press, tabTo, where } from './screen.mjs';

const calm = { reducedMotion: 'reduce' };
const SIZES = [...[...PHONES, [844, 340]].map((size) => [size, phone(size)]), ...COMPUTERS.map((size) => [size, computer(size)])];
const isWide = ([width]) => width >= 1000;
const HINT = 'Tap Cut, or draw your own';
const QUIET = { phone: ['home', 'skip', 'small', 'tool', 'shapes', 'cut'], computer: ['home', 'skip', 'cut'] };
const HIDDEN = { phone: ['scale', 'count', 'undo', 'redo', 'fold', 'center', 'turn'], computer: ['bar', 'count', 'undo', 'redo', 'folded'] };
const pause = (page) => page.waitForTimeout(350); // a press this soon after another counts as a double tap

/** The designer with the demo cut waiting, once a first press counts. */
async function start(options) {
  const app = await open({ ...calm, demo: true, ...options });
  await pause(app.page);
  return app;
}
async function go(app, id) {
  await app.press(`#${id}`);
  await pause(app.page);
}
/** The buttons of the designer that can be seen, but for the shapes and tools, and which of some other things can be. */
const shown = (page) => page.evaluate(() => [...document.querySelectorAll('#app button[id]')].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => e.id));
const visible = (page, ids) => page.evaluate((all) => all.filter((id) => document.getElementById(id).checkVisibility({ visibilityProperty: true })), ids);
const isQuiet = async (page) => (await visible(page, ['skip', 'undo'])).join() === 'skip';
/** Whether the demo cut waits, as it was put there. */
const isDemo = async (app) => await app.ink() === 'live' && (await app.hint())?.replace('Click', 'Tap') === HINT && !(await app.page.isVisible('#cancel'));
const isBlank = async (app) => [await app.copies('main'), await app.dots(), await app.ink()].flat().join() === '';
const said = async (page) => {
  await page.waitForTimeout(60);
  return page.evaluate(() => document.getElementById('said').textContent);
};
/** Where everything that can be seen is: the drawing area, buttons and the paper. */
const places = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#app :is(button, #area, #main .paper)')]
  .filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => {
    const { x, y, width, height } = e.getBoundingClientRect();
    return [e.id || e.value || 'paper', [x, y, width, height]];
  })));

test('1, 17: the first time, exactly the quiet screen is there at every size, with only Cut filled, and nothing scrolls, clips or overlaps', () => Promise.all(SIZES.map(async ([size, options]) => {
  const app = await start(options);
  const { page } = app;
  const kind = isWide(size) ? 'computer' : 'phone';
  assert.deepEqual([await shown(page), await visible(page, HIDDEN[kind])], [QUIET[kind], []], String(size));
  assert.equal(await page.locator('#all-tools button, #shape button').locator('visible=true').count(), isWide(size) ? 3 + SETS.Basics.length : 0, String(size));
  assert.deepEqual([await app.hint(), await faults(page), await filled(page)], [isWide(size) ? HINT.replace('Tap', 'Click') : HINT, [], ['cut']], String(size));
  const { width, height } = await page.locator('#skip').boundingBox();
  assert.ok(width >= 44 && height >= 44, `${width} by ${height}`);
  assert.deepEqual(app.errors, []);
})));

test('3: after the first cut, and after Skip, all is there and nothing has moved. Before, neither Tab nor a screen reader finds it', () => Promise.all(SIZES.flatMap(([size, options]) => ['cut', 'skip'].map(async (id) => {
  const app = await start(options);
  const { page } = app;
  const name = `${size} ${id}`;
  const before = await places(page);
  const tree = await page.locator('#app').ariaSnapshot();
  assert.doesNotMatch(tree, /Undo|Redo|Folded|Center|Turn|cuts|Easy/, name);
  assert.match(tree, /Skip the demo/);
  const reached = new Set();
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    reached.add(await active(page));
  }
  assert.ok(reached.has('skip') && reached.has('cut'), [...reached].join());
  assert.deepEqual(['undo', 'redo', 'fold', 'turn', 'center'].filter((one) => reached.has(one)), [], name);
  await go(app, id);
  const kind = isWide(size) ? 'computer' : 'phone';
  assert.deepEqual([await visible(page, HIDDEN[kind]), await visible(page, ['skip'])], [HIDDEN[kind], []], name);
  const after = await places(page);
  const both = Object.keys(before).filter((key) => after[key]);
  assert.ok(both.length >= (isWide(size) ? 12 : 5), both.join());
  for (const key of both) assert.deepEqual(after[key], before[key], `${name}: ${key}`);
  assert.deepEqual([await faults(page), app.errors], [[], []], name);
}))));

test('2: one press on Cut, at any moment, makes six diamonds, "1 cut" and an Easy flake', () => Promise.all([500, 2000, 10000].flatMap((ms) => [phone([390, 664]), computer()].map(async (options) => {
  const app = await open({ demo: true, ...options });
  await app.page.waitForTimeout(ms);
  await app.press('#cut');
  assert.deepEqual([await app.count(), (await app.scale()).label], [1, 'Easy']);
  const loops = await app.flake();
  assert.deepEqual(loops.map((loop) => loop.length).sort(), [12, 4, 4, 4, 4, 4, 4].sort());
  assert.deepEqual(app.errors, []);
}))));

test('5: each thing that can be done while it waits does what it should', async () => {
  const app = await start();
  const { page } = app;
  const undo = () => page.keyboard.press('Control+z');
  assert.equal(await isDemo(app), true);
  const line = await app.copies('main');
  assert.equal((await app.dots()).length, 3);
  // Undo does nothing to it, and Shapes opened and closed leaves it.
  await undo();
  assert.equal(await isDemo(app), true);
  await go(app, 'shapes');
  await go(app, 'close-shapes');
  assert.equal(await isDemo(app), true);
  assert.deepEqual(await app.copies('main'), line);
  // A dot moved makes it the person's own, and so does a new line. Undo goes back one step at a time.
  const [, corner] = await app.dots();
  await app.drag([corner.at, [corner.at[0] + 25, corner.at[1]]], { onPage: true });
  assert.deepEqual([await page.isVisible('#cancel'), await app.hint(), await isQuiet(page)], [true, 'Move the dots, draw it again, or tap Cut', true]);
  const moved = await app.copies('main');
  await app.drag([[24, 0], [30, 8], [36, 0]]);
  assert.deepEqual([await page.isVisible('#cancel'), await isQuiet(page)], [true, true]);
  await undo();
  assert.deepEqual([await app.copies('main'), await page.isVisible('#cancel')], [moved, true]);
  await undo();
  assert.deepEqual([await app.copies('main'), await isDemo(app)], [line, true]);
  // After Cancel the paper is blank and it stays quiet.
  await app.drag([[24, 0], [30, 8], [36, 0]]);
  await go(app, 'cancel');
  await undo();
  assert.deepEqual([await isBlank(app), await isQuiet(page), await app.hint(), await filled(page)], [true, true, 'Draw a line anywhere', []]);
  await app.press('#cut', { force: true });
  assert.equal(await app.message(), 'Draw a line first.');
  // The first cut may be a shape.
  await app.shapes('heart');
  assert.equal(await isQuiet(page), true);
  await go(app, 'cut-out');
  assert.deepEqual([await app.count(), await isQuiet(page)], [1, false]);
  await go(app, 'undo');
  assert.deepEqual([await isQuiet(page), await isBlank(app), app.errors], [false, true, []], 'nothing hides again');
});

test('5: Escape, another tool and a shape each drop it, and it stays quiet', async () => {
  for (const [act, options] of [
    [(app) => app.page.keyboard.press('Escape')], [(app) => app.tool('line')], [(app) => app.tool('curve'), computer()],
    [async (app) => { await app.shapes('heart'); await go(app, 'close-shapes'); }],
    [async (app) => { await app.shapes('heart'); await go(app, 'cancel'); }, computer()],
  ]) {
    const app = await start(options);
    await act(app);
    await app.settle();
    assert.deepEqual([await isBlank(app), await isQuiet(app.page), app.errors], [true, true, []], String(act));
  }
});

test('Skip gives blank paper from any state, with every button, no step back and no second press', async () => {
  for (const [act, options] of [
    [() => {}], [() => {}, computer()], [(app) => app.drag([[24, 0], [30, 8], [36, 0]])], [(app) => app.shapes()], [(app) => app.shapes('heart')], [(app) => app.shapes('heart'), computer()],
  ]) {
    const app = await start(options);
    const { page } = app;
    await act(app);
    await pause(page);
    const { x, y, width, height } = await page.locator('#skip').boundingBox();
    // Over Undo and then over Redo, twice.
    for (let i = 0; i < 2; i++) await page.mouse.click(x + width * 0.8, y + height / 2);
    assert.equal(await said(page), 'Blank paper.');
    assert.deepEqual([await isBlank(app), await isQuiet(page), await active(page), await page.isVisible('#shape-sheet') && !options, await filled(page)], [true, false, 'stage', false, []], String(act));
    assert.deepEqual([await app.ready('undo'), await app.ready('redo'), await where(page), app.errors], [false, false, DESIGN, []]);
    await pause(page);
    await page.keyboard.press('Control+z');
    assert.equal(await isBlank(app), true);
    if (!options) {
      await back(page);
      assert.equal(await isTitle(page), true, 'the sheet left no step behind');
    }
  }
});

test('6: it plays once on a device, again if that is forgotten, and once for each load where nothing can be stored', async () => {
  const app = await open({ ...calm, demo: true, title: true });
  const { page } = app;
  const design = async () => {
    await pause(page);
    await go(app, 'play-design');
  };
  const stored = () => page.evaluate(() => Object.keys(localStorage));
  assert.deepEqual(await stored(), [], 'the title alone does not count');
  await design();
  assert.deepEqual([await isDemo(app), await stored()], [true, [SEEN]]);
  await page.reload();
  await design();
  assert.deepEqual([await isBlank(app), await isQuiet(page), await app.hint()], [true, false, 'Draw a line anywhere']);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await design();
  assert.equal(await isDemo(app), true);
  assert.deepEqual([app.errors, app.requests.filter((url) => !/^(data|blob|file):/.test(url))], [[], []]);
});

test('6: storage that throws, is full or is missing changes nothing else', async () => {
  const full = () => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); }; };
  const throws = () => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('no', 'SecurityError'); } }); };
  const missing = () => { Object.defineProperty(window, 'localStorage', { value: undefined }); };
  for (const broken of [full, throws, missing]) {
    const app = await open({ ...calm, demo: true, title: true, before: (page) => page.addInitScript(broken) });
    const { page } = app;
    for (let load = 0; load < 2; load++) {
      await pause(page);
      await go(app, 'play-design');
      assert.deepEqual([await isDemo(app), await shown(page)], [true, QUIET.phone], broken.name);
      await go(app, load ? 'skip' : 'home');
      if (!load) {
        await go(app, 'play-design');
        assert.equal(await isDemo(app), true, 'as it was left');
        await page.reload();
      }
    }
    await go(app, 'home');
    await go(app, 'play-design');
    assert.deepEqual([await isBlank(app), await isQuiet(page), app.errors], [true, false, []], broken.name);
  }
});

test('7: Home and Back lead to the ordinary title, Design to what was left, and New flake never plays it', async () => {
  const app = await start();
  const { page } = app;
  for (const leave of [() => go(app, 'home'), () => back(page)]) {
    await leave();
    assert.deepEqual([await isTitle(page), await page.isVisible('#keep-going'), await page.isVisible('#play-design')], [true, false, true]);
    await go(app, 'play-design');
    assert.equal(await isDemo(app), true);
  }
  await app.drag([[24, 0], [30, 8], [36, 0]]);
  const line = await app.copies('main');
  await go(app, 'home');
  await go(app, 'play-design');
  assert.deepEqual([await app.copies('main'), await isQuiet(page)], [line, true]);
  await go(app, 'cut');
  await go(app, 'home');
  await go(app, 'start-over');
  await go(app, 'play-design');
  assert.deepEqual([await isBlank(app), await isQuiet(page), app.errors], [true, false, []]);
});

test('21: by keyboard alone it can be cut, skipped, or replaced by a Line, and each phrase is said once', async () => {
  const spoken = (page) => page.evaluate(() => {
    window.heard = [];
    new MutationObserver(() => { const { textContent } = document.getElementById('said'); if (textContent) window.heard.push(textContent); })
      .observe(document.getElementById('said'), { childList: true, characterData: true, subtree: true });
  });
  const heard = (page) => page.evaluate(() => window.heard);
  const begin = async () => {
    const app = await open({ ...calm, demo: true, title: true });
    await spoken(app.page);
    await pause(app.page);
    await tabTo(app.page, 'play-design');
    await press(app.page, 'Enter');
    assert.equal(await active(app.page), 'home');
    await app.page.waitForTimeout(100);
    assert.deepEqual(await heard(app.page), ['A first cut is ready.']);
    return app;
  };
  const cut = await begin();
  const order = [];
  for (let i = 0; i < 9; i++) {
    await press(cut.page, 'Tab');
    order.push((await active(cut.page)).replace(/,.*/, ''));
  }
  assert.deepEqual([...order.slice(0, 2), ...order.slice(5)], ['skip', 'stage', 'small', 'tool', 'shapes', 'cut']);
  await tabTo(cut.page, 'stage', 'Shift+Tab');
  await press(cut.page, 'Enter', 'Enter');
  assert.deepEqual([await cut.count(), await active(cut.page)], [1, 'stage']);
  await cut.page.waitForTimeout(100);
  const words = await heard(cut.page);
  assert.equal(words.length, 2);
  assert.match(words[1], /Easy/);

  const skip = await begin();
  await press(skip.page, 'Tab', 'Enter');
  await skip.page.waitForTimeout(100);
  assert.deepEqual([await active(skip.page), await isBlank(skip), await heard(skip.page)], ['stage', true, ['A first cut is ready.', 'Blank paper.']]);

  // A Line between two places that are off every edge, after dropping what waits.
  const own = await begin();
  const { page } = own;
  await press(page, 'Tab', 'Tab', 'Escape');
  assert.equal(await isBlank(own), true);
  await press(page, 'ArrowRight', 'Shift+ArrowRight', 'Enter');
  await pause(page);
  for (let i = 0; i < 4; i++) await press(page, 'Shift+ArrowUp');
  await press(page, 'Enter');
  assert.equal((await own.dots()).length, 2);
  await pause(page);
  await press(page, 'Enter');
  assert.deepEqual([await own.count(), await active(page), await isQuiet(page), own.errors], [1, 'stage', false, []], await own.message());
});

// ---- What moves ----

/** The demo cut with its trace running. */
const moving = (options) => start({ reducedMotion: 'no-preference', ...options });
const animations = (page) => page.evaluate(() => [...document.querySelectorAll('#area *')].flatMap((e) => e.getAnimations()).filter((a) => a.animationName)
  .map((a) => `${a.animationName} ${a.effect.getTiming().duration} ${a.effect.getTiming().iterations} ${a.effect.target.closest('#main, #small').id}`));

test('4: a dot runs along the cut every 7 seconds, in the large picture only, and until it ends there are no dots to take', () => Promise.all([phone([390, 664]), computer()].map(async (options) => {
  const app = await moving(options);
  const { page } = app;
  assert.deepEqual([[...new Set(await animations(page))].sort(), await app.dots()], [['run 7000 Infinity main', 'tint 7000 Infinity main', 'trace 7000 Infinity main'], []]);
  // What is seen of the line, the blue part and the dot at a moment of the seven seconds.
  const at = (ms) => page.evaluate((time) => {
    const one = (name) => document.querySelector(`#main .${name}`);
    for (const a of ['line', 'fall', 'tracer'].flatMap((name) => one(name).getAnimations())) a.currentTime = time;
    const px = (e, name) => parseFloat(getComputedStyle(e)[name]);
    const long = px(one('line'), 'strokeDasharray');
    return { drawn: 1 - px(one('line'), 'strokeDashoffset') / long, blue: px(one('fall'), 'opacity'), dot: -px(one('tracer'), 'strokeDashoffset') / long, shows: px(one('tracer'), 'opacity') };
  }, ms);
  const [first, middle, drawn, rest] = [await at(0), await at(750), await at(1500), await at(5000)];
  assert.ok(first.drawn < 0.01 && first.blue === 0 && Math.abs(first.dot) < 0.01, JSON.stringify(first));
  assert.ok(middle.drawn > 0.3 && middle.drawn < 0.7 && Math.abs(middle.drawn - middle.dot) < 0.02 && middle.blue === 0 && middle.shows === 1, JSON.stringify(middle));
  assert.ok(drawn.drawn > 0.99 && Math.abs(drawn.dot - 1) < 0.02, JSON.stringify(drawn));
  assert.deepEqual([rest.drawn, rest.blue, rest.shows], [1, 1, 0]);
  // The line is as long as it is drawn, whatever the size of the flake.
  const [line] = await app.copies('main');
  const long = line.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0);
  assert.ok(Math.abs(await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector('#main .line')).strokeDasharray)) - long) < 0.5);
  assert.deepEqual(app.errors, []);
})));

test('4: any touch, click or key ends the trace for good. A tap only stops it, and a drag from where a dot would be draws a new line', async () => {
  const wide = computer();
  for (const [act, options] of [
    [(app) => app.tap([60, 0])], [async (app) => app.page.mouse.click(...(await app.place([60, 0]))), wide], [(app) => app.page.keyboard.press('Shift')],
    [(app) => app.page.focus('#stage')], [(app) => app.page.evaluate(() => document.getElementById('notes').click())],
  ]) {
    const app = await moving(options);
    const line = await app.copies('main');
    await act(app);
    await app.settle();
    assert.deepEqual([await animations(app.page), (await app.dots()).length, await app.copies('main'), await app.page.isVisible('#cancel')], [[], 3, line, false], String(act));
  }
  const app = await moving();
  await app.drag([DEMO_CUT[2], [66, -12], [54, 0]]);
  const { page } = app;
  assert.deepEqual([await animations(page), await page.isVisible('#cancel')], [[], true]);
  await page.keyboard.press('Control+z');
  assert.equal(await isDemo(app), true, 'the new line was a step of its own');
  // Back from the title it starts again if the cut is unchanged.
  await go(app, 'home');
  await go(app, 'play-design');
  assert.deepEqual([new Set(await animations(page)).size, await app.dots()], [3, []]);
  await back(page);
  await go(app, 'play-design');
  assert.equal(new Set(await animations(page)).size, 3);
  await app.drag([[24, 0], [30, 8], [36, 0]]);
  await go(app, 'home');
  await go(app, 'play-design');
  assert.deepEqual([await animations(page), (await app.dots()).length > 0, app.errors], [[], true, []]);
});

/** The scale and place of the large picture and of the small one, as they are seen now. */
const seen = (page) => page.evaluate(() => ['main', 'small'].map((id) => { const { a, b, e, f } = document.querySelector(`#${id} .paper`).getScreenCTM(); return [Math.hypot(a, b), e, f].map((v) => Math.round(v * 100) / 100); }));
const isStepping = (page) => page.evaluate(() => document.getElementById('area').matches('.stepping, .away'));

test('8: the first cut is followed by a step back to the whole flake, which ends on the close-up', async () => {
  for (const size of [[390, 664], [360, 560], [844, 340]]) {
    const app = await moving(phone(size));
    const { page } = app;
    const close = await seen(page);
    const whole = await (async () => {
      const other = await open(phone(size, calm));
      await go(other, 'small');
      return (await seen(other.page))[0];
    })();
    await page.evaluate(() => {
      window.frames = [];
      document.getElementById('cut').addEventListener('click', () => {
        const from = performance.now();
        const look = () => {
          const { a, b, e, f } = document.querySelector('#main .paper').getScreenCTM();
          const shows = (id) => document.getElementById(id).checkVisibility({ visibilityProperty: true });
          window.frames.push({ ms: performance.now() - from, at: [Math.hypot(a, b), e, f], still: shows('undo') && shows('scale'), round: ['fold', 'turn', 'center'].filter(shows).length, over: !document.getElementById('area').matches('.stepping') });
          if (performance.now() - from < 3200) requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      });
    });
    await app.press('#cut');
    await page.waitForTimeout(3400);
    const frames = await page.evaluate(() => window.frames);
    const near = (a, b) => a.every((v, k) => Math.abs(v - b[k]) < 0.05);
    const out = frames.filter(({ at }) => near(at, whole));
    assert.ok(out.length && out[0].ms > 800 && out[0].ms < 1050, `whole at ${out[0]?.ms}`);
    assert.ok(out.at(-1).ms - out[0].ms > 800, `for ${out.at(-1).ms - out[0].ms}`);
    const end = frames.find(({ over }) => over);
    assert.ok(end.ms >= 2400 && end.ms <= 2800, `over at ${end.ms}`);
    assert.ok(frames.every(({ still, round, over }) => still && round === (over ? 3 : 0)), 'the scale and Undo at once, the round buttons at the end');
    assert.deepEqual([await seen(page), app.errors], [close, []], String(size));
  }
});

test('8: a press, a stroke or a key in the step back ends it at once, and counts', async () => {
  for (const ms of [500, 1500, 2300]) {
    const cut = async () => {
      const app = await moving();
      const close = await seen(app.page);
      await app.press('#cut');
      await app.page.waitForTimeout(ms);
      assert.equal(await isStepping(app.page), true);
      return { app, close };
    };
    const first = await cut();
    await first.app.press('#unfold');
    assert.deepEqual([await first.app.page.isVisible('#finish'), await isStepping(first.app.page)], [true, false], `Unfold at ${ms}`);

    const { app, close } = await cut();
    // Where the close-up will have the line, worked out from where it was.
    const [[scale, x, y]] = close;
    const wanted = [[24, 0], [30, 8], [36, 0]];
    const places = wanted.map(([along, side]) => [x - side * scale, y - along * scale]);
    await app.slide(places, { onPage: true });
    assert.deepEqual([await isStepping(app.page), await seen(app.page)], [false, close]);
    await app.lift();
    await app.settle();
    const copies = await app.copies('main');
    const misses = copies.map((line) => Math.max(...[places[0], places[2]].map((p) => Math.min(...line.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1]))))));
    assert.ok(Math.min(...misses) < 3, `the stroke lies under the finger at ${ms}: ${misses}`);

    const key = await cut();
    await key.app.page.keyboard.press('ArrowUp');
    assert.deepEqual([await isStepping(key.app.page), await seen(key.app.page), await key.app.page.isVisible('#keys')], [false, key.close, true], `a key at ${ms}`);
  }
});

test('8: a double tap on Cut makes one cut and lets the step back run. There is none in the whole view, on a computer or after Skip', async () => {
  const twice = await moving();
  const { x, y, width, height } = await twice.page.locator('#cut').boundingBox();
  for (let i = 0; i < 2; i++) await twice.page.touchscreen.tap(x + width / 2, y + height / 2);
  await twice.page.waitForTimeout(350);
  assert.deepEqual([await twice.count(), await isStepping(twice.page), await twice.page.isVisible('#finish')], [1, true, false]);
  await twice.page.waitForTimeout(2600);
  assert.equal(await isStepping(twice.page), false);
  await go(twice, 'undo');
  await twice.cut(DEMO_CUT);
  assert.equal(await isStepping(twice.page), false, 'only the first cut has one');

  for (const [act, options] of [[(app) => go(app, 'small')], [() => {}, computer()], [(app) => go(app, 'skip')]]) {
    const app = await moving(options);
    await act(app);
    if (await isBlank(app)) await app.drag(DEMO_CUT);
    await app.press('#cut');
    assert.deepEqual([await app.count(), await isStepping(app.page), app.errors], [1, false, []], String(act));
  }
  // A shape from the sheet, where the drawing area grows again at the same time.
  const app = await moving();
  const close = await seen(app.page);
  await app.shapes('heart');
  await app.press('#cut-out');
  assert.equal(await isStepping(app.page), true);
  await app.page.waitForTimeout(3000);
  assert.deepEqual([await isStepping(app.page), await seen(app.page)], [false, close]);
});

test('22: with reduced motion nothing moves on the quiet screen or after the first cut, and the dots are there at once', () => Promise.all([phone([390, 664]), computer()].map(async (options) => {
  const app = await start(options);
  const { page } = app;
  assert.equal((await app.dots()).length, 3);
  const still = async (name) => {
    const first = await page.screenshot();
    await page.waitForTimeout(1000);
    assert.ok(first.equals(await page.screenshot()), name);
  };
  await still('the quiet screen');
  await app.press('#cut');
  await app.settle();
  await still('after the cut');
})));

test('the demo cut has the places that the spec gives it', () => assert.deepEqual(DEMO_CUT, [[44, 0], [58, 13], [74, 0]]));

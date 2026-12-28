// The title screen: what it says and where, the designer behind it, and the way in and back.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAMOND, open } from './browser.mjs';
import { FLAKES } from '../src/flakes.js';
import { COMPUTERS, PHONES, active, computer, phone, press } from './screen.mjs';

const SIZES = [...[...PHONES, [844, 340]].map((size) => [size, phone(size)]), ...COMPUTERS.map((size) => [size, computer(size)])];
const calm = { reducedMotion: 'reduce' };
const at = (options) => open({ title: true, ...options });

/** What is in view: 'title' or 'designer', and the mode chosen in the designer. */
const where = (page) => page.evaluate(() => [
  document.getElementById('app').inert ? 'title' : 'designer', document.querySelector('#mode [aria-checked=true]').id, document.getElementById('title').hidden,
]);
const DESIGN = ['designer', 'design', true];
const SURPRISE = ['designer', 'surprise', true];
const isTitle = async (page) => (await where(page)).join().startsWith('title') && !(await where(page))[2];
const back = async (page) => {
  await page.evaluate(() => history.back());
  await page.waitForTimeout(350);
};

test('1: the page opens on the title with these words and no others, and at every size nothing scrolls, clips or overlaps', () => Promise.all(SIZES.map(async ([size, options]) => {
  const { page, errors } = await at(options);
  assert.ok(await isTitle(page));
  const { words, found } = await page.evaluate(() => {
    const title = document.getElementById('title');
    const boxes = [...title.querySelectorAll('h1, p, button')].map((e) => {
      const range = document.createRange();
      range.selectNodeContents(e);
      return { name: e.id || 'the sentence', b: (e.matches('button') ? e : range).getBoundingClientRect(), clipped: e.scrollWidth > e.clientWidth + 1 };
    });
    const found = [];
    if (title.scrollHeight > title.clientHeight || title.scrollWidth > title.clientWidth) found.push('the title scrolls');
    if (document.documentElement.scrollHeight > innerHeight || title.clientHeight !== innerHeight) found.push('the page is not as tall as the screen');
    boxes.forEach(({ name, b, clipped }, i) => {
      if (clipped || b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight) found.push(`${name} is cut off`);
      if (name !== 'name' && name !== 'the sentence' && Math.min(b.width, b.height) < 44) found.push(`${name} is ${b.width} by ${b.height}`);
      for (const { name: other, b: o } of boxes.slice(i + 1)) {
        if (Math.min(b.right, o.right) > Math.max(b.left, o.left) && Math.min(b.bottom, o.bottom) > Math.max(b.top, o.top)) found.push(`${name} overlaps ${other}`);
      }
    });
    const wide = document.getElementById('picture').getScreenCTM().a * 200; // from point to point
    if (wide < 200) found.push(`the flake is ${wide} across`);
    return { words: title.innerText.split(/\n+/).filter(Boolean), found };
  });
  assert.deepEqual(words, ['Paper Snowflake Studio', 'Design a snowflake, then print it and cut it out.', 'Design', 'Surprise'], String(size));
  assert.deepEqual([found, errors], [[], []], String(size));
})));

test('4: Design and Surprise each open the designer in that mode, with one step for Back, which returns to the title and keeps the flake', async () => {
  for (const options of [{}, computer()]) {
    const app = await at(options);
    const { page } = app;
    const steps = () => page.evaluate(() => history.state?.screens ?? 0);
    await app.press('#play-surprise');
    assert.deepEqual([await where(page), await active(page), await steps()], [SURPRISE, 'surprise', 1]);
    await back(page);
    assert.deepEqual([await isTitle(page), await active(page), await steps()], [true, 'name', 0]);
    // Forward opens nothing.
    await page.evaluate(() => history.forward());
    await page.waitForTimeout(350);
    assert.deepEqual([await isTitle(page), await steps()], [true, 0]);
    await app.press('#play-design');
    assert.deepEqual([await where(page), await active(page)], [DESIGN, 'design']);
    await page.waitForTimeout(350);
    await app.cut(DIAMOND);
    // A waiting line is still there after coming back.
    await app.drag([[26, 0], [32, 9], [38, 0]]);
    const before = [await app.design(), await app.dots()];
    await back(page);
    assert.ok(await isTitle(page));
    // Undo and Escape belong to the designer.
    for (const key of ['Control+z', 'Escape']) await page.keyboard.press(key);
    await app.press('#play-design');
    await app.settle();
    assert.deepEqual([await app.design(), await app.dots()], before);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    assert.deepEqual([await where(page), app.errors], [DESIGN, []], 'Escape never leaves the designer');
  }
});

test('4: with a sheet, a menu or the finish screen open, Back closes that first, and where history fails the buttons still open the designer', async () => {
  const app = await at({ reducedMotion: 'reduce' });
  const { page } = app;
  await page.tap('#play-design');
  await page.waitForTimeout(350);
  await app.cut(DIAMOND);
  await page.waitForTimeout(350);
  for (const [button, layer] of [['shapes', 'shape-sheet'], ['tool', 'over'], ['unfold', 'finish']]) {
    await page.tap(`#${button}`);
    assert.ok(await page.isVisible(`#${layer}`));
    await back(page);
    assert.deepEqual([await page.isVisible(`#${layer}`), await where(page)], [false, DESIGN], layer);
  }
  await back(page);
  assert.ok(await isTitle(page));
  for (const broken of ['() => { throw new Error("not here"); }', '() => {}']) {
    const other = await at();
    await other.page.evaluate(`for (const name of ['pushState', 'replaceState', 'go', 'back']) history[name] = ${broken}`);
    await other.page.tap('#play-surprise');
    assert.deepEqual([await where(other.page), other.errors], [SURPRISE, []]);
  }
});

test('4: a window that changes between phone and computer size on the title is fitted when the designer opens, with its waiting shape', async () => {
  const app = await at(computer());
  const { page } = app;
  await app.press('#play-design');
  await app.shapes('house');
  await back(page);
  await page.setViewportSize({ width: 390, height: 664 });
  await app.settle();
  assert.deepEqual([await isTitle(page), await page.evaluate(() => document.getElementById('shape-sheet').inert)], [true, false]);
  await app.press('#play-design');
  await app.settle();
  assert.deepEqual([await where(page), await page.isVisible('#close-shapes'), (await app.copies('main')).length, app.errors], [DESIGN, true, 12, []]);
});

test('6: a double tap on Design or Surprise does the same as one tap, whatever has appeared under the finger', async () => {
  for (const [size, options] of [...SIZES.slice(0, 3), SIZES[5]]) {
    for (const name of ['design', 'surprise']) {
      const app = await at(options);
      const { page } = app;
      const spot = await page.evaluate((id) => { const b = document.getElementById(id).getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; }, `play-${name}`);
      for (let i = 0; i < 2; i++) await page.touchscreen.tap(...spot);
      await page.waitForTimeout(100);
      const state = () => page.evaluate(() => [document.getElementById('over').hidden, document.getElementById('shape-sheet').hidden, document.getElementById('message').textContent, document.getElementById('area').dataset.ink]);
      assert.deepEqual([await where(page), await active(page), await state()], [name === 'design' ? DESIGN : SURPRISE, name, [true, true, '', 'start']], `${size} ${name}`);
      // After that the same place is the designer's own.
      await page.waitForTimeout(350);
      const under = await page.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('#stage, button')?.id, spot);
      if (under === 'tool') {
        await page.touchscreen.tap(...spot);
        assert.ok(await page.isVisible('#over'), `${size} ${name}`);
      }
      assert.deepEqual(app.errors, []);
    }
  }
});

/** What the picture shows: 'cone', 'unfolding' or 'open', and the outline of an open flake. */
const picture = (page) => page.evaluate(() => {
  const open = document.querySelector('#picture .outline')?.getAttribute('d');
  return { stage: open ? 'open' : document.getElementById('cone') ? 'cone' : 'unfolding', open, scissors: document.querySelectorAll('.scissors').length };
});
/** A page whose clock only moves when told to, and `run`, which moves it on to so many ms after the start. */
async function stopped(options) {
  const app = await at({ ...options, before: async (page) => { await page.clock.install({ time: 0 }); await page.clock.pauseAt(1000); } });
  let now = 0;
  return { ...app, async run(to) { await app.page.clock.runFor(to - now); now = to; } };
}

test('2, 3: a whole cone, two snips, a cut cone and an unfolding, with no jump, ending on the flake that was cut, while nothing else moves', async () => {
  for (const options of [{}, computer()]) {
    const { page, run, errors } = await stopped(options);
    const look = () => page.evaluate(() => {
      const on = (path) => {
        const m = path.getScreenCTM();
        return path.getAttribute('d').match(/-?[\d.]+ -?[\d.]+/g).map((pair) => { const p = new DOMPoint(...pair.split(' ').map(Number)).matrixTransform(m); return [p.x, p.y]; });
      };
      const boxes = [...document.querySelectorAll('#hero, #name, #title p, #play button')].map((e) => { const { x, y, width, height } = e.getBoundingClientRect(); return [x, y, width, height]; });
      const [cone, open] = ['#cone', '#picture .outline'].map((name) => document.querySelector(name));
      return { boxes: String(boxes), cone: cone && on(cone), layers: [...document.querySelectorAll('#unfolding path')].map(on), open: open && on(open) };
    });
    const far = (a, b) => Math.max(...a.map((p) => Math.min(...b.map((q) => Math.hypot(p[0] - q[0], p[1] - q[1])))));
    const first = await look();
    assert.equal(first.cone.length, 3, 'whole');
    let [before, changes, started, ended, most] = [first, 0, 0, 0, 0];
    for (let t = 16; t <= 3600 && !ended; t += 16) {
      await run(t);
      const now = await look();
      assert.equal(now.boxes, first.boxes, `${t} ms`);
      if (now.cone) {
        if (String(now.cone) !== String(before.cone)) changes++;
        assert.deepEqual(now.cone[0], first.cone[0], 'the tip stays');
      } else if (now.layers.length) {
        if (!started) {
          started = t;
          for (const layer of now.layers) assert.ok(far(layer, before.cone) < 1.5, `${far(layer, before.cone)} points when it starts to unfold`);
        } else {
          now.layers.forEach((layer, i) => layer.forEach((p, k) => { most = Math.max(most, Math.hypot(p[0] - before.layers[i][k][0], p[1] - before.layers[i][k][1])); }));
        }
      } else {
        ended = t;
        const all = before.layers.flat(); // the frame before, still moving
        assert.ok(far(now.open, all) < 4, `${far(now.open, all)} points when it lies open`);
      }
      before = now;
    }
    assert.equal(changes, 2, 'two snips');
    assert.ok(started >= 1400 && ended >= 2500 && ended <= 3500, `${started} to ${ended} ms`);
    // Half way through a fold, the outermost corner goes this far in one frame, of 16 ms.
    const reach = await page.evaluate(() => document.getElementById('picture').getScreenCTM().a * 100);
    assert.ok(most < 0.11 * reach, `a corner moves ${most} points in a frame`);
    assert.deepEqual(errors, []);
  }
});

test('4: pressed at any moment, Design and Surprise open the designer with one tap, and leave nothing of the opening', () => Promise.all(
  [100, 1000, 2000, 4000].flatMap((ms) => [['design', DESIGN], ['surprise', SURPRISE]].map(async ([name, there]) => {
    const { page, errors } = await at();
    await page.waitForTimeout(ms);
    await page.tap(`#play-${name}`);
    assert.deepEqual(await where(page), there, `${ms} ms`);
    assert.equal(await page.evaluate(() => document.getAnimations().filter((a) => document.getElementById('title').contains(a.effect.target)).length), 0, 'nothing on the title moves');
    await page.waitForTimeout(400);
    await back(page);
    const { stage, scissors } = await picture(page);
    assert.deepEqual([await isTitle(page), stage, scissors, errors], [true, 'open', 0, []]);
  }),
)));

test('5, 6, 11: each press of the flake cuts the next of five, also in mid-opening, says so once, and a double tap counts once', async () => {
  const { page, run, errors } = await stopped();
  const said = () => page.textContent('#said');
  await run(3200);
  assert.equal(await said(), '', 'the opening says nothing');
  await page.evaluate(() => {
    window.words = [];
    new MutationObserver(() => { if (document.getElementById('said').textContent) window.words.push(document.getElementById('said').textContent); }).observe(document.getElementById('said'), { childList: true });
  });
  const seen = [(await picture(page)).open];
  for (let i = 1; i <= FLAKES.length; i++) {
    await page.tap('#hero');
    assert.equal((await picture(page)).stage, 'cone');
    await run(3200 + i * 4000);
    seen.push((await picture(page)).open);
  }
  assert.equal(new Set(seen).size, 5);
  assert.equal(seen[5], seen[0]);
  assert.deepEqual(await page.evaluate(() => window.words), Array(5).fill('Another flake.'));
  // In mid-opening, at each stage of it. The clock of a press is the page's own, so a double tap is two presses at once.
  let now = 23200;
  let n = 0;
  for (const ms of [400, 1000, 2000]) {
    await page.tap('#hero');
    await run(now += ms);
    await page.tap('#hero');
    await page.tap('#hero');
    assert.equal((await picture(page)).stage, 'cone');
    await run(now += 4000);
    n = (n + 2) % 5;
    assert.deepEqual(await picture(page), { stage: 'open', open: seen[n], scissors: 0 }, `${ms} ms`);
  }
  assert.deepEqual(errors, []);
});

test('6: a tap on Design just after one on the flake counts', async () => {
  const { page } = await at();
  await page.evaluate(() => {
    for (const id of ['hero', 'play-design']) {
      const { x, y, width, height } = document.getElementById(id).getBoundingClientRect();
      document.getElementById(id).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: x + width / 2, clientY: y + height / 2 }));
    }
  });
  assert.deepEqual(await where(page), DESIGN);
});

test('8: with reduced motion the open flake is there at once and stands still, on load and after a tap', async () => {
  const { page } = await at(calm);
  const seen = [];
  for (let i = 0; i < 2; i++) {
    const { stage, open } = await picture(page);
    assert.equal(stage, 'open');
    seen.push(open);
    const shots = [await page.screenshot()];
    await page.waitForTimeout(1000);
    shots.push(await page.screenshot());
    assert.ok(shots[0].equals(shots[1]));
    await page.tap('#hero');
  }
  assert.notEqual(seen[0], seen[1]);
});

test('10: by keyboard alone the flake changes and either mode starts, with focus always visible, and only what is in view can be reached', async () => {
  for (const [presses, there] of [[1, DESIGN], [2, SURPRISE]]) {
    const { page } = await at(calm);
    assert.equal(await page.evaluate(() => document.activeElement === document.body), true, 'loading moves no focus');
    await press(page, 'Tab');
    assert.equal(await active(page), 'hero');
    const { open } = await picture(page);
    await press(page, 'Enter');
    assert.equal(await active(page), 'hero');
    assert.notEqual((await picture(page)).open, open);
    for (let i = 0; i < presses; i++) await press(page, 'Tab');
    await press(page, 'Enter');
    assert.deepEqual(await where(page), there);
    await back(page);
    await page.keyboard.press('Tab');
    assert.equal(await active(page), 'play-design', 'from the name, the first large button is next');
  }
});

test('10: words have a contrast of 4.5 and more, wherever the snow is, and the edges of buttons 3', async () => {
  const { page } = await at(calm);
  const light = (color) => {
    const [r, g, b] = color.match(/[\d.]+/g).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const css = await page.evaluate(() => Object.fromEntries(['name', 'play-design', 'play-surprise'].map((id) => { const { color, backgroundColor, borderTopColor } = getComputedStyle(document.getElementById(id)); return [id, { color, backgroundColor, borderTopColor }]; })));
  const darkest = 'rgb(169 201 224)'; // of the background, behind the middle of the flake
  assert.ok(ratio(css.name.color, darkest) >= 4.5, 'and snow is lighter still');
  for (const id of ['play-design', 'play-surprise']) assert.ok(ratio(css[id].color, css[id].backgroundColor) >= 4.5);
  assert.ok(ratio(css['play-surprise'].borderTopColor, 'rgb(223 234 243)') >= 3);
  assert.ok(ratio(css['play-design'].backgroundColor, 'rgb(223 234 243)') >= 3);
});

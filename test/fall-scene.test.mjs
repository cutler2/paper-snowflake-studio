// Change 006, F6, F7, F9 to F11, F20 and F22: the scene itself, from pictures of it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';
import { PUNS } from '../src/fall.js';
import { DIAMOND, open } from './browser.mjs';
import { polar } from './drawing.mjs';
import { EVERY, calm, cameBack, ends, faded, fall, finished, pictureAfter, run, runOut, shown } from './falling.mjs';
import { contrast, expert } from './screen.mjs';

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`);

/** In the page: two pictures of paper on green. How many dots differ, and how far, in dots, the outlines are apart at most, up to 6. */
async function outlinesApart([a, b]) {
  const read = async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const ctx = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
    ctx.drawImage(image, 0, 0);
    const { data: px } = ctx.getImageData(0, 0, image.width, image.height);
    return { w: image.width, h: image.height, on: Uint8Array.from({ length: px.length / 4 }, (_, i) => Number(px[i * 4] > 45)) };
  };
  const [one, two] = [await read(a), await read(b)];
  const { w, h } = one;
  /** How far from a dot the nearest one with this value is. */
  const far = ({ on }, x, y, value) => {
    let best = 6;
    for (let dy = -5; dy <= 5; dy++) {
      for (let dx = -5; dx <= 5; dx++) {
        if (x + dx < 0 || y + dy < 0 || x + dx >= w || y + dy >= h) continue;
        if (on[(y + dy) * w + x + dx] === value) best = Math.min(best, Math.hypot(dx, dy));
      }
    }
    return best;
  };
  let [worst, differ, paper] = [0, 0, 0];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      paper += one.on[i];
      if (one.on[i] === two.on[i]) continue;
      differ++;
      worst = Math.max(worst, far(two, x, y, one.on[i]), far(one, x, y, two.on[i]));
    }
  }
  return { worst, differ, paper };
}

test('F6: at every size the first picture of the scene shows the flake where, and as, it was on the page', () => Promise.all(EVERY.map(async ([name, options]) => {
  // A deep cut near one side, so that a flake turned by a little would not fit.
  const app = await finished(options, { cuts: [[[46, 0], [52, 14], [80, 0]], [polar(70, 30), polar(84, 20), polar(92, 30)]] });
  const { page } = app;
  await page.addStyleTag({ content: `.bare body { background: rgb(0, 160, 0); } .bare :is(.screen, #fall) { background: none; }
    .bare body * { visibility: hidden !important; } .bare :is(.screen:not(.falling) #opened g *, #scene) { visibility: visible !important; }` });
  const take = async () => {
    await faded(app);
    await page.evaluate(() => { document.documentElement.className = 'bare'; });
    const picture = await page.screenshot();
    await page.evaluate(() => { document.documentElement.className = ''; });
    return picture.toString('base64');
  };
  const before = await take();
  await fall(app);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#opened .paper')).visibility), 'hidden', `${name}: the page's own is gone at once`);
  const { worst, differ, paper } = await page.evaluate(outlinesApart, [before, await take()]);
  assert.ok(paper > 5000, `${name}: ${paper} dots of paper`);
  assert.ok(worst <= 2, `${name}: ${worst} dots apart, and ${differ} of ${paper} differ`);
  assert.deepEqual(app.errors, []);
  await app.context.close();
})));

test('F6: nothing turns or mirrors it. Every flake looks the same in a mirror, so this puts something else in its place', async () => {
  const { outputFiles } = await build({ entryPoints: [new URL('../src/scene.js', import.meta.url).pathname], bundle: true, format: 'iife', globalName: 'scenes', write: false });
  const { page } = await open();
  const wrong = await page.evaluate(`(async () => {
    ${outputFiles[0].text}
    const canvas = Object.assign(document.createElement('canvas'), { style: 'position: fixed; inset: 0; width: 300px; height: 400px; z-index: 9' });
    document.body.append(canvas);
    const scene = scenes.createScene(canvas, {});
    if (!scene.wake()) return 'no graphics';
    const letter = 'M60 -40L60 40L45 40L45 -20L20 -20L20 20L5 20L5 -20L-60 -20L-60 -40Z'; // an F, once the page has turned it with a point to the top
    for (const _ of scene.prepare(letter, { scale: 1.2 })) await new Promise((ok) => { setTimeout(ok); }); // the graphics finish only between tasks
    scene.start({ x: 140, y: 170, radius: 120, calm: false, during() {}, done() {} });
    const read = (from) => {
      const ctx = Object.assign(document.createElement('canvas'), { width: 300, height: 400 }).getContext('2d');
      from(ctx);
      const { data } = ctx.getImageData(0, 0, 300, 400);
      return Array.from({ length: 300 * 400 }, (_, i) => data[i * 4 + 3] > 127);
    };
    const drawn = read((ctx) => ctx.drawImage(canvas, 0, 0, 300, 400));
    const wanted = (flip) => read((ctx) => {
      ctx.translate(140, 170);
      ctx.scale(1.2 * flip, 1.2);
      ctx.rotate(-Math.PI / 2);
      ctx.fill(new Path2D(letter));
      ctx.lineWidth = 1.6 / 1.2;
      ctx.stroke(new Path2D(letter));
    });
    scene.end();
    return [1, -1].map((flip) => { const other = wanted(flip); return drawn.filter((v, i) => v !== other[i]).length; });
  })()`);
  assert.ok(wrong[0] < 400 && wrong[1] > 4000, `${wrong[0]} dots differ, and ${wrong[1]} in a mirror`);
});

test('F7: on the page each thing happens when the spec says', async () => {
  const app = await finished();
  const { page } = app;
  await fall(app);
  const changes = await page.evaluate(() => {
    const found = {};
    const pun = document.getElementById('pun');
    hold.run(12000, 16, (ms) => {
      if (pun.matches('.on')) found.pun ??= ms / 1000;
      else if (found.pun) found.gone ??= ms / 1000;
      if (document.getElementById('fall').hidden) found.ends ??= ms / 1000;
      return found.ends;
    });
    hold.quiet = false;
    return found;
  });
  for (const [what, wanted] of Object.entries({ pun: 6.8, gone: 10.65, ends: 11.1 })) near(changes[what], wanted, 0.2, what);
  await cameBack(app);

  // And what is drawn: it falls until 5.6, lies still until 6.1, is a pool from 8.7, shrinks from 8.95, and is gone by 10.85.
  await fall(app);
  const at = {};
  let before = 0;
  for (const time of [2, 5.2, 5.65, 6.05, 6.8, 8.7, 8.95, 9.8, 10.85]) {
    at[time] = await pictureAfter(app, (time - before) * 1000);
    before = time;
  }
  const line = JSON.stringify(at);
  assert.notDeepEqual(at[5.2], at[5.65], line);
  assert.ok(at[2].bottom < at[5.65].bottom, line);
  assert.deepEqual(at[5.65], at[6.05], 'it lies still');
  near((at[6.05].left + at[6.05].right) / 2, 195, 9, 'in the middle of the width, but for the one point that is nearer than the one across'); // `fall.test.mjs` measures its middle
  assert.ok(at[6.05].bottom - at[6.05].top < 0.92 * (at[6.05].right - at[6.05].left), 'it lies on the ground');
  assert.notDeepEqual(at[6.05], at[6.8], 'it melts');
  assert.ok(at[6.8].right - at[6.8].left < at[6.05].right - at[6.05].left, 'from its points inward');
  near(at[8.95].area / at[8.7].area, 1, 0.02, 'the pool');
  assert.ok(at[9.8].area < 0.85 * at[8.95].area && at[9.8].area > 0, line);
  assert.equal(at[10.85].area, 0, line);
  assert.deepEqual(app.errors, []);
});

test('F9: a flake with one cut, a lopsided one, one open in the middle and the most detailed one each fall, melt and come back', () => Promise.all([
  [{}, { cuts: [DIAMOND] }],
  [{}, { cuts: [[[30, 0], [44, 16], [50, 4], [88, 0]]] }],
  [{}, { cuts: [[[40, -25], [40, 25]], DIAMOND] }],
  [{ teeth: 12, more: 13 }, { cuts: [], make: expert }],
].map(async ([options, how], i) => {
  const app = await finished(options, how);
  const { page } = app;
  if (i < 3) assert.equal(await page.evaluate(() => { // whether there is paper in the middle
    const paper = document.querySelector('#opened .paper');
    return paper.isPointInFill(Object.assign(document.getElementById('flake').createSVGPoint(), { x: 0, y: 0 }));
  }), i !== 2);
  await fall(app);
  const falling = await pictureAfter(app, 3000);
  const lying = await pictureAfter(app, 2700);
  const pool = await pictureAfter(app, 3100);
  const last = await pictureAfter(app, 2100);
  // How much of it is paper: a pool closes over every hole.
  const full = ({ left, right, top, bottom, area }) => area / ((right - left) * (bottom - top));
  assert.ok(falling.area > 5000 && lying.area > 5000 && pool.area > 5000 && !last.area, `${i}: ${JSON.stringify([falling, lying, pool, last])}`);
  assert.ok(full(pool) > 0.68, `${i}: ${full(pool)}`);
  if (i === 2) assert.ok(full(lying) < full(pool), 'its hole falls with it');
  await runOut(app);
  await cameBack(app, String(i));
  assert.deepEqual(app.errors, []);
  await app.context.close();
})));

test('F10: at every size each pun is whole, on at most two lines, with no word split, and clear of the flake and the puddle', () => Promise.all(EVERY.map(async ([name, options]) => {
  const app = await finished(options);
  const { page } = app;
  await fall(app);
  await run(app, 6700);
  const tops = [];
  for (const ms of [100, 500, 500, 500, 700]) tops.push((await pictureAfter(app, ms)).top);
  assert.ok(await page.evaluate(() => document.getElementById('pun').matches('.on')), name);
  const found = await page.evaluate((puns) => {
    const pun = document.getElementById('pun');
    const boxes = [];
    for (const text of puns) {
      pun.textContent = text;
      const words = [...text.matchAll(/\S+/g)].map(({ index, 0: word }) => {
        const range = document.createRange();
        range.setStart(pun.firstChild, index);
        range.setEnd(pun.firstChild, index + word.length);
        return range;
      });
      // Where it comes from, and where it drifts to.
      for (const on of [false, true]) {
        pun.classList.toggle('on', on);
        for (const a of pun.getAnimations()) a.finish();
        const rects = words.map((range) => [...range.getClientRects()].map(({ left, right, top, bottom }) => ({ left, right, top, bottom })));
        boxes.push({ text, on, rects, size: parseFloat(getComputedStyle(pun).fontSize), weight: getComputedStyle(pun).fontWeight });
      }
    }
    return boxes;
  }, PUNS);
  const { width, height } = options.viewport;
  for (const { text, on, rects, size, weight } of found) {
    const what = `${name}, ${text}, ${on ? 'at the end' : 'at first'}`;
    assert.ok(rects.every((parts) => parts.length === 1), `${what}: a word is split`);
    const all = rects.flat();
    assert.ok(new Set(all.map(({ top }) => Math.round(top))).size <= 2, `${what}: more than two lines`);
    assert.ok(all.every((r) => r.left >= 8 && r.right <= width - 8 && r.top >= 0 && r.bottom <= height), `${what}: ${JSON.stringify(all)}`);
    // A line is higher than its letters, which end about a fifth of their size above its bottom, or a few points for a comma or a y.
    const lowest = Math.max(...all.map(({ bottom }) => bottom)) - 0.04 * size;
    assert.ok(lowest <= Math.min(...tops), `${what}: it reaches ${lowest}, and the flake begins at ${tops}`);
    assert.ok(size >= 24 && weight === '700', `${what}: ${size} px`);
  }
  await app.context.close();
})));

test('F11: seven scenes in a row show all six puns, word for word, before the first one comes again, and nothing is stored', async () => {
  const app = await finished();
  const { page } = app;
  const seen = [];
  const stored = () => page.evaluate(async () => [JSON.stringify(localStorage), JSON.stringify(sessionStorage), document.cookie, (await indexedDB.databases()).length]);
  const before = await stored();
  for (let i = 0; i < 7; i++) {
    await fall(app);
    if (i === 3) { // one that ends before its pun shows none, so that this one comes next
      await run(app, 6000);
      assert.equal(await page.textContent('#pun'), '');
      await page.keyboard.press('Escape');
      await cameBack(app);
      await fall(app);
    }
    await run(app, 7000);
    seen.push(await page.textContent('#pun'));
    await page.keyboard.press('Escape');
    await cameBack(app);
  }
  const first = PUNS.indexOf(seen[0]);
  assert.ok(first >= 0);
  assert.deepEqual(seen, [...PUNS.slice(first), ...PUNS.slice(0, first), PUNS[first]]);
  assert.deepEqual(await stored(), before);
});

test('F11: over 30 loads of the page the first pun is not always the same', async () => {
  const seen = await Promise.all(Array.from({ length: 5 }, async () => {
    const puns = [];
    for (let i = 0; i < 6; i++) { // a new page each time
      const app = await finished(calm);
      await fall(app);
      await run(app, 1500);
      puns.push(await app.page.textContent('#pun'));
      await app.context.close();
    }
    return puns;
  }));
  assert.equal(seen.flat().length, 30);
  assert.ok(seen.flat().every((pun) => PUNS.includes(pun)), seen.join());
  assert.ok(new Set(seen.flat()).size > 1, seen.join());
});

test('F20: the puns are at least 4.5 to 1 against the sky and what falls before it, as measured in a picture', async () => {
  for (const [name, options] of [EVERY[0], EVERY[6], EVERY[7]]) {
    const app = await finished(options);
    const { page } = app;
    await fall(app);
    await run(app, 7600);
    await faded(app);
    const clip = await page.evaluate(() => {
      const range = document.createRange();
      range.selectNodeContents(document.getElementById('pun'));
      const { x, y, width, height } = range.getBoundingClientRect();
      return { x, y, width, height };
    });
    const { darkest: ink } = await ends(page, await page.screenshot({ clip }));
    await page.evaluate(() => { document.getElementById('pun').style.color = 'transparent'; });
    const { darkest: sky } = await ends(page, await page.screenshot({ clip }));
    assert.ok(contrast(ink, sky) >= 4.5, `${name}: ${contrast(ink, sky)}, ${ink} on ${sky}`);
    await app.context.close();
  }
});

test('F22: with reduced motion the flake lies on the ground from the first picture, with no fall, no snow and no drifting pun, and is simply there again', async () => {
  const still = await finished(calm);
  const { page } = still;
  const usual = await finished();
  await fall(usual);
  const lying = await pictureAfter(usual, 5700);

  await page.evaluate(() => { hold.points = 0; });
  await fall(still);
  // The page and the scene fade into each other.
  const fades = () => page.evaluate(() => document.getAnimations().map((a) => [a.effect.target.id || a.effect.target.className, a.animationName ?? a.transitionProperty, a.effect.getComputedTiming().endTime]));
  const going = await fades();
  assert.ok(going.length > 4 && going.every(([, what, ms]) => ['opacity', 'come'].includes(what) && ms <= 600), JSON.stringify(going));
  for (const id of ['scene', 'sky', 'opened']) assert.ok(going.some(([one]) => one === id), id);
  const first = await pictureAfter(still, 20);
  for (const side of ['left', 'right', 'top', 'bottom']) near(first[side], lying[side], 1, side);
  assert.deepEqual(await pictureAfter(still, 420), first, 'it lies still');

  // The pun comes and goes at the usual pace, in one place.
  await run(still, 800);
  const pun = () => page.evaluate(() => { const { x, y } = document.getElementById('pun').getBoundingClientRect(); return [document.getElementById('pun').matches('.on'), x, y]; });
  const [on, ...place] = await pun();
  assert.ok(on);
  assert.ok((await fades()).every(([id, what]) => id !== 'pun' || what === 'opacity'));
  assert.equal(await page.evaluate(() => hold.points), 0, 'no snow');
  await run(still, 1800);
  assert.deepEqual(await pun(), [true, ...place]);
  assert.ok((await pictureAfter(still, 1000)).area < 0.98 * (await pictureAfter(usual, 3100)).area, 'it has melted, and dries');
  assert.ok(await page.evaluate(() => hold.points) > 0, 'with wisps');
  await run(still, 1200);
  assert.deepEqual([await shown(still), await page.evaluate(() => document.getElementById('pun').matches('.on'))], ['finish,fall', false]);
  const passed = await runOut(still);
  near((20 + 420 + 800 + 1800 + 1000 + 1200 + passed) / 1000, 5.5, 0.2, 'from first to last');
  assert.deepEqual(await page.evaluate(() => [document.querySelectorAll('#opening path').length, document.getElementById('finish').className]), [0, 'screen'], 'it does not unfold again');
  assert.ok((await fades()).every(([, what, ms]) => what === 'opacity' && ms <= 600));
  await cameBack(still, '', { calm: true });
  assert.deepEqual([...still.errors, ...usual.errors], []);
});

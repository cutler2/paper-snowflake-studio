// Change 006, F1 to F5: the hint, and the flake as a button. F20 for the hint, and F26: nothing is asked for.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { message } from '../src/rules.js';
import { DIAMOND, openClose } from './browser.mjs';
import { EVERY, calm, cameBack, done, ends, faded, fall, finished, held, hint, middle, pressAt, ready, run, shown } from './falling.mjs';
import { active, back, contrast, faults, phone } from './screen.mjs';

const boxes = (page) => page.evaluate(() => Object.fromEntries(['finish-title', 'flake', 'award', 'show-folded', 'to-print', 'save', 'keep-designing', 'new-flake'].map((id) => {
  const { x, y, width, height } = document.getElementById(id).getBoundingClientRect();
  return [id, [x, y, width, height]];
})));
const words = (page, id) => page.evaluate((name) => {
  const range = document.createRange();
  range.selectNodeContents(document.getElementById(name));
  const { left, right, top, bottom } = range.getBoundingClientRect();
  return { left, right, top, bottom };
}, id);

/** Before this change, on `main`: the flake across, and the width and height of Folded, and the width of each of the four buttons, all 48 high. */
const BEFORE = {
  '390 by 664': { flake: 370, folded: [104, 44], button: 181 },
  '375 by 548': { flake: 292, folded: [104, 44], button: 173.5 },
  '360 by 560': { flake: 304, folded: [104, 44], button: 166 },
  '360 by 640': { flake: 340, folded: [104, 44], button: 166 },
  '412 by 750': { flake: 392, folded: [104, 44], button: 192 },
  '844 by 340': { flake: 328, folded: [104, 44], button: 146 },
  '667 by 331': { flake: 319, folded: [104, 44], button: 141.6 },
  '1280 by 720': { flake: 448, folded: [104, 44], button: 286 },
  '1024 by 768': { flake: 496, folded: [104, 44], button: 286 },
  '1000 by 600': { flake: 328, folded: [104, 44], button: 286 },
};

test('F1, F2, F3: at every size the hint is in its place, everything fits, the flake keeps its size, and nothing moves when the hint comes or goes', () => Promise.all(EVERY.map(async ([name, options]) => {
  const app = await held(options);
  const { page } = app;
  await done(app);
  assert.equal(await hint(app), '', `${name}: not while it opens`);
  const during = await boxes(page);
  await ready(app);
  assert.equal(await hint(app), options.mouse ? 'Click the flake' : 'Tap the flake', name);
  assert.deepEqual(await faults(page), [], name);
  const now = await boxes(page);
  assert.deepEqual(now, during, `${name}: nothing moves when it comes`);

  const [at, level] = [await words(page, 'tap-hint'), await words(page, 'achieved')];
  const [x, y, width, height] = now.flake;
  const between = (a, b) => (a + b) / 2;
  const { width: w, height: h } = options.viewport;
  const beside = w > h && h < 480;
  assert.ok(at.bottom <= level.top + 1 && level.top - at.bottom < 12, `${name}: just above the level word`);
  if (beside) assert.ok(at.left >= x + width, `${name}: beside the flake`);
  else assert.ok(at.top >= y + height - 1 && Math.abs(between(at.left, at.right) - between(x, x + width)) < 1, `${name}: centered under the flake`);
  assert.ok(Math.abs(between(at.left, at.right) - between(level.left, level.right)) < 1, `${name}: centered over the level word`);
  const look = await page.evaluate(() => ['tap-hint', 'award'].map((id) => { const { fontSize, color, fontWeight } = getComputedStyle(document.getElementById(id)); return [parseFloat(fontSize), color, fontWeight]; }));
  assert.ok(look[0][0] >= 14 && look[0][2] === '400', `${name}: ${look[0]}`);
  const light = ([, color]) => color.match(/\d+/g).reduce((sum, v) => sum + Number(v), 0);
  assert.ok(light(look[0]) > light(look[1]), 'it is lighter than the level word');

  const old = BEFORE[name];
  const across = Math.min(width, height);
  assert.ok(across >= 0.97 * old.flake, `${name}: the flake is ${across}, and was ${old.flake}`);
  for (const id of ['to-print', 'save', 'keep-designing', 'new-flake']) assert.ok(Math.abs(now[id][2] - old.button) < 1 && now[id][3] === 48, `${name}: ${id} is ${now[id]}`);
  assert.deepEqual(now['show-folded'].slice(2).map(Math.round), old.folded, `${name}: Folded`);

  // A message takes the place of both, and a tap on the flake clears it.
  await page.evaluate((text) => { document.getElementById('saved').textContent = text; }, message('not-saved'));
  assert.deepEqual([await page.isVisible('#tap-hint'), await page.isVisible('#award'), await faults(page)], [false, false, []], name);
  assert.deepEqual(await boxes(page), now, `${name}: nothing moves for a message`);
  await fall(app);
  assert.equal(await page.textContent('#saved'), '');
  await page.keyboard.press('Escape');
  await cameBack(app, name);
  assert.deepEqual([await boxes(page), await faults(page)], [now, []], `${name}: after a scene`);

  // Folded up, it goes, and nothing moves.
  await app.press('#show-folded');
  await run(app, 2000);
  assert.equal(await hint(app), '', name);
  assert.deepEqual([await boxes(page), await faults(page)], [now, []], `${name}: folded`);
  assert.deepEqual(app.errors, []);
  await app.context.close();
})));

test('F3: the hint follows what is used, the finger or the mouse, also after a scene', async () => {
  const app = await finished();
  const { page } = app;
  const by = (pointerType) => page.evaluate((type) => { document.getElementById('finish-title').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true, pointerType: type, clientX: 5, clientY: 5 })); }, pointerType);
  assert.equal(await hint(app), 'Tap the flake');
  await by('mouse');
  assert.equal(await hint(app), 'Click the flake');
  await run(app, 400);
  await page.mouse.click(...await middle(app));
  await run(app, 400);
  await page.mouse.click(...await middle(app));
  await cameBack(app);
  assert.equal(await hint(app), 'Click the flake');
  await by('touch');
  assert.equal(await hint(app), 'Tap the flake');
});

test('F4: while the paper opens, folds or lies folded, a tap does nothing and Tab passes it by. The flake is a button, holes and all, before Folded', async () => {
  const app = await held({}, { cuts: [[[24, -15], [24, 15]], DIAMOND] }); // open in the middle
  const { page } = app;
  /** It is a picture: a tap does nothing, and Tab does not stop at it. */
  const isPicture = async (what, name = /^The finished flake, (un)?folded$/) => {
    const at = await page.evaluate(() => { const e = document.getElementById('flake'); return [e.getAttribute('role'), e.getAttribute('tabindex'), e.getAttribute('aria-label')]; });
    assert.deepEqual(at.slice(0, 2), ['img', null], what);
    assert.match(at[2], name, what);
    await pressAt(app, await middle(app));
    assert.equal(await shown(app), 'finish', what);
    await page.focus('#finish-title');
    for (let i = 0; i < 7; i++) {
      await page.keyboard.press('Tab');
      assert.notEqual(await active(page), 'flake', what);
    }
    for (const key of ['Enter', ' ']) await page.evaluate((k) => document.getElementById('flake').dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })), key);
    assert.equal(await shown(app), 'finish', what);
    await run(app, 400);
  };
  await done(app);
  await isPicture('it opens');
  await ready(app);
  for (const step of ['it folds', 'it unfolds']) {
    await app.press('#show-folded');
    await run(app, 300);
    await isPicture(step);
    if (step === 'it folds') {
      await run(app, 2000);
      await isPicture('it lies folded', /, folded$/);
    }
  }
  await ready(app);
  assert.equal(await page.getAttribute('#flake', 'aria-label'), 'The finished flake, unfolded. Let it fall');
  await page.focus('#finish-title');
  await page.keyboard.press('Tab');
  assert.equal(await active(page), 'flake');
  await page.keyboard.press('Tab');
  assert.equal(await active(page), 'show-folded');
  // The circle and nothing else: the hole in the middle, a place near its edge, and one just past it.
  const [x, y] = await middle(app);
  const radius = await page.evaluate(() => document.querySelector('.ring').getBoundingClientRect().width / 2);
  assert.equal(await page.evaluate(([px, py]) => getComputedStyle(document.elementFromPoint(px, py)).cursor, [x, y]), 'pointer');
  for (const [part, falls] of [[1.03, false], [0, true], [0.97, true]]) {
    await pressAt(app, [x + radius * part * Math.SQRT1_2, y + radius * part * Math.SQRT1_2]);
    assert.equal(await shown(app), falls ? 'finish,fall' : 'finish', `at ${part} of its radius`);
    if (falls) {
      await page.keyboard.press('Escape');
      await cameBack(app);
    }
    await run(app, 400);
  }
  assert.deepEqual(app.errors, []);
});

test('F4: the flake never falls by itself in 60 seconds', async () => {
  const app = await openClose();
  const { page } = app;
  await app.cut(DIAMOND);
  await page.waitForTimeout(350);
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 60000);
  await page.tap('#unfold');
  await page.clock.runFor(2000);
  for (let i = 0; i < 40 && await page.getAttribute('#flake', 'role') !== 'button'; i++) await page.clock.runFor(100);
  assert.ok(await page.isVisible('#to-print'));
  assert.equal(await page.textContent('#tap-hint'), 'Tap the flake');
  await page.clock.runFor(60000);
  assert.deepEqual([await page.isVisible('#fall'), await page.textContent('#tap-hint')], [false, 'Tap the flake']);
});

for (const [why, broken] of Object.entries({
  'there are no such graphics': () => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function get(kind, ...rest) { return kind === 'webgl2' ? null : getContext.call(this, kind, ...rest); };
  },
  'they fail to start': () => {
    const { getContext } = HTMLCanvasElement.prototype;
    HTMLCanvasElement.prototype.getContext = function get(kind, ...rest) { if (kind === 'webgl2') throw new Error('no'); return getContext.call(this, kind, ...rest); };
  },
  'a shader does not compile': () => { WebGL2RenderingContext.prototype.getProgramParameter = () => false; },
  'there is no room for the pictures': () => { WebGL2RenderingContext.prototype.getError = () => 1285; },
})) test(`F5: where the scene cannot be drawn, because ${why}, there is no hint and no button, and all else works, with no error`, async () => {
  const app = await held({ before: (page) => page.addInitScript(broken) });
  const { page } = app;
  await done(app);
  for (let i = 0; i < 8; i++) {
    await run(app, 500);
    await page.waitForTimeout(5);
  }
  assert.ok(await page.isVisible('#to-print'));
  assert.deepEqual([await hint(app), await page.getAttribute('#flake', 'role'), await page.getAttribute('#flake', 'aria-label')], ['', 'img', 'The finished flake, unfolded']);
  await pressAt(app, await middle(app));
  assert.equal(await shown(app), 'finish');
  assert.deepEqual(await faults(page), []);
  await run(app, 400);
  await page.tap('#show-folded');
  await run(app, 2000);
  assert.equal(await page.getAttribute('#show-folded', 'aria-pressed'), 'true');
  await Promise.all([page.waitForEvent('download'), page.tap('#save')]);
  await page.tap('#to-print');
  assert.equal(await shown(app), 'finish,printing');
  await run(app, 400);
  await page.tap('#close');
  await run(app, 400);
  await page.tap('#new-flake');
  assert.deepEqual([await shown(app), await app.count()], ['', 0]);
  assert.deepEqual(app.errors, []);
});

test('F20: the hint is at least 4.5 to 1 against what is behind it, as measured in a picture of it', async () => {
  for (const [, options] of [EVERY[0], EVERY[5], EVERY[7]]) {
    const app = await finished({ ...options, deviceScaleFactor: 3 });
    await faded(app);
    const { left, right, top, bottom } = await words(app.page, 'tap-hint');
    const picture = await app.page.screenshot({ clip: { x: left, y: top, width: right - left, height: bottom - top } });
    const { darkest, lightest } = await ends(app.page, picture);
    assert.ok(contrast(darkest, lightest) >= 4.5, `${contrast(darkest, lightest)}`);
    // The background is the lighter of the two, and hardly changes behind so small a word.
    assert.ok(contrast(lightest, [223, 234, 243]) < 1.15, `${lightest}`);
    await app.context.close();
  }
});

test('F3, F26: with reduced motion the hint comes too, leaving the page and coming back works, and nothing is asked for over the network', async () => {
  const app = await finished(calm);
  const { page } = app;
  assert.equal(await hint(app), 'Tap the flake');
  await back(page);
  assert.equal(await shown(app), '');
  await run(app, 400);
  await app.press('#unfold');
  assert.equal(await hint(app), 'Tap the flake', 'the same flake needs no getting ready');
  await run(app, 400);
  await fall(app);
  await run(app, 6000);
  await cameBack(app, '', { calm: true });
  assert.deepEqual(app.requests.filter((url) => !/^(data|blob):/.test(url)), [page.url()]);
  assert.deepEqual(app.errors, []);
});

// The designer's own table: which controls each state has, where they stay, and what they lead to. A1, A3 to A6 and A8 to A10
// of the spec. A2 is in `draw` and `finer`, and A7 in `scale`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAMOND, open } from './browser.mjs';
import { mirror, polar, turn } from './drawing.mjs';
import { COMPUTERS, PHONES, active, apart, computer, faults, phone, press, scaleOf, tabTo } from './screen.mjs';

const calm = { reducedMotion: 'reduce' };
const SPLITS = [polar(35, -6), polar(33, 15), polar(35, 36)]; // from fold to fold, a little past both
const pause = (page) => page.waitForTimeout(350); // a press this soon after another counts as a double tap
async function go(app, id) {
  await app.press(`#${id}`);
  await pause(app.page);
}
/** Every control of the designer that can be seen, by its id, with its box and words. The shapes and tools of a choice count as one. */
const controls = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#app button, #level, #all-tools, #sets, #shape, #folded')]
  .filter((e) => e.getClientRects().length && !e.parentElement.closest('#all-tools, #sets, #shape'))
  .map((e) => { const { x, y, width, height } = e.getBoundingClientRect(); return [e.id, { box: [x, y, width, height], text: e.matches('button') ? e.textContent.trim() : '' }]; })));
const VIEWS = ['zoom', 'fold', 'top', 'center'];
const ZOOMED = ['small', 'rotate', 'zoom', 'top', 'center'];

/** Holds each state to its controls, and every control to the place it had in the states before. */
function table(app, what) {
  const { page } = app;
  const places = new Map();
  return async (state, wanted, words = {}, { sheet = false } = {}) => {
    const name = `${what}, ${state}`;
    const now = await controls(page);
    assert.deepEqual(Object.keys(now).sort(), [...wanted].sort(), name);
    for (const [id, text] of Object.entries(words)) assert.equal(now[id].text, text, name);
    assert.deepEqual(await faults(page), [], name);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#area button')].filter((e) => e.getClientRects().length).map((e) => e.id)), wanted.includes('top') ? ['small', 'rotate'] : [], `${name}: what lies over the paper`);
    now.area = { box: Object.values(await page.locator('#area').boundingBox()) };
    for (const [id, { box }] of Object.entries(now)) {
      // The view buttons share their row out. On an upright phone the sheet is taller than the rows it stands in, and the row above it goes up.
      if (VIEWS.includes(id) || (sheet && ['area', 'undo', 'redo', 'small', 'rotate'].includes(id))) continue;
      // On a phone the first cut takes Describe away, and Draw and Shapes share its room. They stay in their row.
      const place = ['tool', 'shapes'].includes(id) ? [box[1], box[3]] : box;
      if (!places.has(id)) places.set(id, place);
      assert.deepEqual(place, places.get(id), `${name}: ${id} has moved`);
    }
    if (!sheet) for (const id of VIEWS.filter((one) => now[one])) {
      if (!places.has('row')) places.set('row', now[id].box[1]);
      assert.equal(now[id].box[1], places.get('row'), `${name}: the view row has moved`);
    }
  };
}

test('A1, A3, A6: at every phone size each state has its controls and no others, and none of them moves', () => Promise.all([...PHONES, [844, 340], [667, 331]].map(async (size) => {
  const app = await open(phone(size, calm));
  const { page } = app;
  const is = table(app, size.join(' by '));
  const shows = async (view) => assert.equal(await page.getAttribute('#app', 'data-view'), view, String(size));
  const TOOLS = ['tool', 'shapes'];
  const WAITS = ['cancel', 'cut'];
  const upright = size[0] < size[1];
  await pause(page);
  await is('blank', ['home', 'zoom', 'fold', ...TOOLS, 'describe-here'], { zoom: 'Zoom', fold: 'Folded', tool: 'Draw', shapes: 'Shapes' });
  await app.drag(DIAMOND);
  await is('a line', ['home', 'zoom', 'fold', ...WAITS], { cut: 'Cut' });
  await go(app, 'cut');
  await shows('whole');
  await is('a cut', ['home', 'level', 'undo', 'redo', 'zoom', 'fold', ...TOOLS, 'unfold'], { unfold: 'Done' });
  await go(app, 'undo');
  await is('undone', ['home', 'undo', 'redo', 'zoom', 'fold', ...TOOLS, 'describe-here']);
  await go(app, 'redo');
  await app.drag(SPLITS);
  await is('a line that splits', ['home', 'level', 'undo', 'redo', 'zoom', 'fold', 'flip', ...WAITS], { flip: 'Swap sides' });
  await go(app, 'zoom');
  await shows('close');
  await is('zoomed, a line that splits', ['home', 'level', 'undo', 'redo', ...ZOOMED, 'flip', ...WAITS], { zoom: 'Whole' });
  await go(app, 'cancel');
  await is('zoomed', ['home', 'level', 'undo', 'redo', ...ZOOMED, ...TOOLS, 'unfold'], { top: 'Top', center: 'Center', rotate: 'Rotate', unfold: 'Done' });
  await app.drag([[24, 0], [30, 7], [36, 0]]);
  await is('zoomed, a line', ['home', 'level', 'undo', 'redo', ...ZOOMED, ...WAITS]);
  await go(app, 'cut');
  await shows('close');
  await go(app, 'center');
  await shows('center');
  await is('Center', ['home', 'level', 'undo', 'redo', ...ZOOMED, ...TOOLS, 'unfold'], { zoom: 'Whole' });
  assert.equal(await page.getAttribute('#center', 'aria-pressed'), 'true');
  await go(app, 'top');
  await shows('close');
  await app.shapes();
  await is('zoomed, the sheet', ['home', 'level', 'undo', 'redo', ...ZOOMED, 'close-shapes', 'sets', 'shape', 'cut-out'], { 'cut-out': 'Cut it out' }, { sheet: upright });
  await go(app, 'close-shapes');
  await go(app, 'zoom');
  await shows('whole');
  await app.shapes('house');
  await is('a shape', ['home', 'level', 'undo', 'redo', 'zoom', 'close-shapes', 'sets', 'shape', 'cut-out'], {}, { sheet: upright });
  await go(app, 'close-shapes');
  await go(app, 'fold');
  await shows('triangle');
  await is('Folded', ['home', 'level', 'undo', 'redo', 'zoom', 'fold', ...TOOLS, 'unfold'], { unfold: 'Unfold' });
  await app.drag([polar(60, 33), polar(66, 22), polar(72, 33)]);
  await is('Folded, a line', ['home', 'level', 'undo', 'redo', 'zoom', 'fold', ...WAITS]);
  await go(app, 'cancel');
  await app.drag([polar(18, -8), polar(18, 38)]);
  await is('Folded, a line that splits', ['home', 'level', 'undo', 'redo', 'zoom', 'fold', 'flip', ...WAITS]);
  await go(app, 'cancel');
  await go(app, 'fold');
  await shows('whole');
  await is('and back', ['home', 'level', 'undo', 'redo', 'zoom', 'fold', ...TOOLS, 'unfold']);
  assert.deepEqual(app.errors, []);
})));

test('A3, A10: at every computer size the panel has its controls in order, dimmed and out of reach while a line waits, and none of them moves', () => Promise.all(COMPUTERS.map(async (size) => {
  const app = await open(computer(size, calm));
  const { page } = app;
  const is = table(app, size.join(' by '));
  const GROUP = ['all-tools', 'sets', 'shape'];
  const dimmed = () => page.evaluate(() => ['all-tools', 'sets', 'shape'].map((id) => {
    const [e, seen] = [document.querySelector(`#${id} button`), []];
    for (let n = e; n; n = n.parentElement) seen.push(Number(getComputedStyle(n).opacity));
    return Boolean(e.closest('[inert]')) && Math.min(...seen) < 0.6;
  }));
  await pause(page);
  await is('blank', ['home', ...GROUP, 'describe-here']);
  await app.drag(DIAMOND);
  await is('a line', ['home', ...GROUP, 'cancel', 'cut'], { cut: 'Cut' });
  assert.deepEqual(await dimmed(), [true, true, true]);
  const { x, y, width, height } = await page.locator('#all-tools [value=line]').boundingBox();
  await page.mouse.click(x + width / 2, y + height / 2);
  assert.deepEqual([(await app.dots()).length, await page.getAttribute('#all-tools [value=line]', 'aria-checked')], [3, 'false'], 'it cannot be pressed');
  await go(app, 'cut');
  const all = ['home', 'level', 'undo', 'redo', ...GROUP, 'folded', 'unfold'];
  await is('a cut', all, { unfold: 'Done' });
  assert.deepEqual(await dimmed(), [false, false, false]);
  const now = await controls(page);
  const tops = ['home', 'all-tools', 'sets', 'shape', 'folded', 'unfold'].map((id) => now[id].box[1]);
  assert.deepEqual(tops, [...tops].sort((a, b) => a - b), 'from top to bottom');
  assert.ok(now.level.box[1] >= now.home.box[1] + 44 && now.level.box[1] < now['all-tools'].box[1], 'the meter is under the top row');
  await app.drag(SPLITS);
  await is('a line that splits', ['home', 'level', 'undo', 'redo', ...GROUP, 'folded', 'flip', 'cancel', 'cut'], { flip: 'Swap sides' });
  const [flip, hint, area] = await Promise.all(['#flip', '#notes', '#area'].map((id) => page.locator(id).boundingBox()));
  assert.ok(hint.y >= area.y + area.height && flip.y >= hint.y + hint.height && flip.x + flip.width < area.x + area.width, 'the words and Swap sides are below the paper');
  await go(app, 'cancel');
  await app.shapes('heart');
  await is('a shape', ['home', 'level', 'undo', 'redo', ...GROUP, 'folded', 'cancel', 'cut'], { cut: 'Cut it out' });
  assert.deepEqual(await dimmed(), [false, false, false], 'the shapes stay usable');
  await go(app, 'cancel');
  await go(app, 'undo');
  await is('undone', ['home', 'undo', 'redo', ...GROUP, 'describe-here']);
  assert.deepEqual(app.errors, []);
})));

test('A4, A6: a line drawn on the whole flake waits in any of the twelve panels, Zoom shows all of it with its dots, X leaves the paper as it was, and Undo works', async () => {
  const app = await open(calm);
  const { page } = app;
  const stroke = [[40, 1], [52, 13], [66, 9], [74, 1]];
  const blank = await app.drawn();
  const area = await page.locator('#area').boundingBox();
  let first;
  for (let panel = 0; panel < 12; panel++) {
    const what = `panel ${panel}`;
    await app.drag(turn(panel % 2 ? mirror(stroke) : stroke, 30 * (panel + (panel % 2))));
    assert.deepEqual([await app.ink(), await app.ready(), (await app.copies()).length, await app.drawn()], ['live', true, 12, blank], `${what}: ${await app.message()}`);
    const names = (await app.dots()).map((d) => d.name);
    const scale = await scaleOf(app);
    await go(app, 'zoom');
    assert.ok(await scaleOf(app) > 1.2 * scale, 'it is nearer');
    const dots = await app.dots();
    assert.ok(dots.length >= names.length && dots.length >= 3, `${what}: ${dots.length} dots`);
    for (const { name, at: [x, y] } of dots) {
      assert.ok(x > area.x && x < area.x + area.width && y > area.y && y < area.y + area.height, `${what}: ${name} is out of view`);
      assert.equal(await page.evaluate((at) => document.elementFromPoint(...at).id, [x, y]), 'stage', `${what}: ${name} is covered`);
    }
    const near = (await app.copies()).filter((copy) => dots.every(({ at }) => copy.some((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) < 12)));
    assert.ok(near.some((copy) => copy.every(([x, y]) => x > area.x && x < area.x + area.width && y > area.y && y < area.y + area.height)), `${what}: the line is not all in view`);
    await go(app, 'cancel');
    assert.deepEqual([await app.drawn(), await app.ink(), await app.can('undo')], [blank, '', false], what);
    await go(app, 'zoom');
    if (panel % 4) continue;
    await app.cut(turn(stroke, 30 * panel));
    first ??= await app.flake();
    assert.deepEqual([await app.count(), apart(first, await app.flake()) < 0.5], [1, true], what);
    await go(app, 'undo');
    assert.equal(await app.drawn(), blank);
  }
  assert.deepEqual(app.errors, []);
});

test('A8: without color, the next step is dark, and the edges of the view buttons are lighter than those of the tools', async () => {
  const app = await open({ ...calm, deviceScaleFactor: 3 });
  const { page } = app;
  await app.cut(DIAMOND);
  const shot = (await page.screenshot()).toString('base64');
  const boxes = await Promise.all(['unfold', 'tool', 'shapes', 'zoom', 'fold'].map((id) => page.locator(`#${id}`).boundingBox()));
  /** Of each button, the gray of its fill, and the darkest one down through its upper edge. */
  const [next, ...rest] = await page.evaluate(async ([data, all]) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const ctx = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
    ctx.drawImage(image, 0, 0);
    const gray = (x, y) => { const [r, g, b] = ctx.getImageData(Math.round(x * 3), Math.round(y * 3), 1, 1).data; return 0.3 * r + 0.59 * g + 0.11 * b; };
    return all.map(({ x, y, width, height }) => {
      const down = Array.from({ length: 36 }, (_, i) => gray(x + width / 2, y + i / 3)); // 12 points, above the words
      return { fill: gray(x + 20, y + height * 0.3), edge: Math.min(...down) };
    });
  }, [shot, boxes]);
  const [draw, shapes, zoom, fold] = rest;
  assert.ok(next.fill < 110 && rest.every(({ fill }) => fill > 210), JSON.stringify([next, ...rest]));
  for (const view of [zoom, fold]) for (const tool of [draw, shapes]) assert.ok(view.edge - tool.edge > 30, JSON.stringify([view, tool]));
});

test('A9: by keyboard alone a line is drawn, swapped, dropped, drawn again, seen near, cut and unfolded, with the focus never lost', async () => {
  for (const options of [{ viewport: { width: 390, height: 664 }, hasTouch: false, isMobile: false }, computer()]) {
    const app = await open({ ...options, ...calm });
    const { page } = app;
    const wide = await page.isVisible('#all-tools');
    const lost = () => page.evaluate(() => document.activeElement === document.body);
    const keys = async (...all) => { // `press` sees to it that the focus is in sight
      for (const key of all) {
        await press(page, key);
        assert.equal(await lost(), false, `the focus is gone after ${key}`);
      }
    };
    const to = async (id) => { await tabTo(page, id); await pause(page); await keys('Enter'); };
    const times = (n, key) => Array(n).fill(key);
    await tabTo(page, 'stage');
    await keys(...times(6, 'Shift+ArrowDown'), 'Enter', ...times(4, 'Shift+ArrowRight'), 'Enter');
    assert.deepEqual([await app.ready(), await page.isVisible('#flip')], [true, true], await app.message());
    const tint = () => page.getAttribute('#main .fall', 'd');
    const before = await tint();
    await to('flip');
    assert.notEqual(await tint(), before);
    assert.equal(await active(page), 'flip');
    await to('cancel');
    assert.deepEqual([await active(page), await app.ink(), await app.count()], ['stage', '', 0]);
    await keys(...times(4, 'Shift+ArrowLeft'), 'Enter', ...times(4, 'Shift+ArrowRight'), 'Enter');
    assert.ok(await app.ready(), await app.message());
    if (!wide) {
      await to('zoom');
      assert.deepEqual([await active(page), await page.getAttribute('#app', 'data-view')], ['zoom', 'close']);
    }
    await to('cut');
    assert.deepEqual([await active(page), await app.count()], ['stage', 1], await app.message());
    await to('unfold');
    assert.equal(await active(page), 'finish-title');
    assert.deepEqual(app.errors, []);
  }
});

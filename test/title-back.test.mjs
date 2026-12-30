// Coming back to the title: your flake on it, Keep going, New flake and the home button. And its pages, How it works, About and Privacy.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { DIAMOND, open, openClose } from './browser.mjs';
import { COMPUTERS, DESIGN, PHONES, active, back, computer, faults, isTitle, phone, press, startsAfresh, tabTo, where } from './screen.mjs';

const calm = { reducedMotion: 'reduce' };
const SIZES = [...[...PHONES, [844, 340]].map((size) => [size, phone(size, calm)]), ...COMPUTERS.map((size) => [size, computer(size, calm)])];
const ORDINARY = ['Paper Snowflake Studio', 'Design a snowflake, then print it and cut it out.', 'Design', 'Describe Beta', 'How it works', 'About', 'Privacy'];
const YOURS = ['Paper Snowflake Studio', 'Keep going', 'New flake', 'How it works', 'About', 'Privacy'];

const pause = (page) => page.waitForTimeout(350); // a press this soon after another counts as a double tap
/** Press a button that may just have appeared, and wait until the next can be pressed. */
async function go(app, id) {
  await app.press(`#${id}`);
  await pause(app.page);
}
/** Open at the designer, once a first press counts. */
async function start(options) {
  const app = await openClose({ ...calm, ...options });
  await pause(app.page);
  return app;
}
const words = (page) => page.evaluate(() => document.getElementById('title').innerText.split(/\n+/).filter(Boolean));
/** Your flake on the title: its name, whether it is folded, and its outline. Null when the title is the ordinary one. */
const yours = (page) => page.evaluate(() => {
  const e = document.getElementById('yours');
  if (!e.getClientRects().length) return null;
  return { name: e.getAttribute('aria-label'), folded: Boolean(e.querySelector('.wedge')), d: e.querySelector('.outline').getAttribute('d') };
});
/** How many rows the links on the title take. */
const rows = (page) => page.evaluate(() => new Set([...document.querySelectorAll('#more button')].map((e) => e.getBoundingClientRect().top)).size);
const reads = (page) => page.evaluate(() => document.getElementById('said').textContent);

test('15: the top row is home, the level, Undo and Redo and nothing else, whole and 44 points at every size, and home leads to a title where nothing is cut off', () => Promise.all(SIZES.map(async ([size, options]) => {
  const app = await start(options);
  const { page } = app;
  const top = () => page.evaluate(() => [...document.querySelectorAll('#app header > :not(.unseen)')].filter((e) => e.getClientRects().length).map((e) => {
    const { x, y, right, bottom, width, height } = e.getBoundingClientRect();
    return { id: e.id, x, y, right, bottom, width, height };
  }));
  const wide = size[0] >= 1000;
  assert.deepEqual((await top()).map(({ id }) => id), ['home'], String(size));
  await app.cut([[26, 0], [32, 9], [38, 0]]);
  await app.cut(DIAMOND);
  await go(app, 'undo');
  const row = await top();
  assert.deepEqual(row.map(({ id }) => id), ['home', 'level'], String(size));
  const [home, level] = row;
  assert.deepEqual([home.width, home.height], [44, 44], String(size));
  assert.ok(home.y >= 0 && (wide ? home.bottom <= level.y : home.right <= level.x), String(size));
  // Home is at one end of the row and the meter reaches the other, in line with what is under them.
  if (wide) {
    const panel = await page.locator('#all-tools').boundingBox();
    assert.deepEqual([home.x, level.right], [panel.x, panel.x + panel.width], String(size));
  } else {
    const area = await page.locator('#area').boundingBox();
    assert.equal(size[0] - level.right, home.x - (size[1] === 340 ? area.width : 0), String(size));
  }
  await go(app, 'redo');
  assert.deepEqual(await faults(page), []);
  for (const view of wide ? ['open'] : ['open', 'folded']) {
    if (view === 'folded') await app.view('triangle');
    await go(app, 'home');
    assert.deepEqual([await isTitle(page), await words(page)], [true, YOURS], String(size));
    const found = await page.evaluate(() => {
      const title = document.getElementById('title');
      const path = document.querySelector('#yours .outline');
      const places = path.getAttribute('d').match(/-?[\d.]+ -?[\d.]+/g).map((pair) => new DOMPoint(...pair.split(' ').map(Number)).matrixTransform(path.getScreenCTM()));
      const [xs, ys] = [places.map((p) => p.x), places.map((p) => p.y)];
      const flake = { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
      const rest = [...title.querySelectorAll('#name, button')].filter((e) => e.getClientRects().length).map((e) => e.getBoundingClientRect());
      const out = [flake, ...rest].filter((b) => b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight).length;
      const over = rest.filter((b) => Math.min(b.right, flake.right) > Math.max(b.left, flake.left) && Math.min(b.bottom, flake.bottom) > Math.max(b.top, flake.top)).length;
      return { scrolls: title.scrollHeight > title.clientHeight, out, over, small: flake.bottom - flake.top < 200 };
    });
    assert.deepEqual(found, { scrolls: false, out: 0, over: 0, small: false }, `${size} ${view}`);
    assert.equal(await rows(page), 1, `${size} ${view}, the links share one row`);
    await go(app, 'keep-going');
  }
  assert.deepEqual(app.errors, []);
})));

test('1, 15: nothing that sways or falls makes the title scroll, at any size, with our flake or yours, and the links share one row', () => Promise.all([...SIZES, [[667, 375]]].map(async ([size]) => {
  const app = await open({ title: true, ...(size[0] >= 1000 ? computer(size) : phone(size)) });
  const { page } = app;
  /** The most that the title can scroll, at any moment of what moves on it, and what that is. */
  const moments = () => page.evaluate(() => {
    const title = document.getElementById('title');
    const all = document.getAnimations();
    let most = 0;
    for (const a of all) a.pause();
    for (let i = 0; i <= 100; i++) {
      for (const a of all) {
        const { delay, duration } = a.effect.getTiming();
        a.currentTime = delay + (duration * i) / 100.1;
      }
      most = Math.max(most, title.scrollHeight - title.clientHeight, title.scrollWidth - title.clientWidth);
    }
    for (const a of all) a.play();
    return { most, moving: all.map((a) => a.animationName).sort().join(' ') };
  });
  const still = { most: 0, moving: 'fall fall fall fall sway' };
  await page.waitForSelector('#snow svg', { state: 'attached' });
  assert.deepEqual([await moments(), await rows(page)], [still, 1], `${size}, ours`);
  await go(app, 'play-design');
  await app.cut(DIAMOND);
  await pause(page);
  await go(app, 'home');
  assert.deepEqual([await words(page), await moments(), await rows(page), app.errors], [YOURS, still, 1, []], `${size}, yours`);
})));

test('16: the title is the ordinary one without a cut, also with a line waiting or a cut undone, and shows a flake with one', async () => {
  const app = await start();
  const { page } = app;
  const ordinary = async () => {
    await go(app, 'home');
    assert.deepEqual([await words(page), await yours(page), await active(page)], [ORDINARY, null, 'name']);
    assert.ok(await page.getAttribute('#picture .outline', 'd'));
    await go(app, 'play-design');
  };
  await ordinary();
  await app.drag(DIAMOND);
  await ordinary();
  assert.equal((await app.dots()).length, 3, 'the line still waits');
  await go(app, 'cut');
  const drawn = await app.drawn();
  await app.drag([[26, 0], [32, 9], [38, 0]]);
  await go(app, 'home');
  assert.deepEqual([await words(page), await yours(page), await active(page)], [YOURS, { name: 'Your snowflake', folded: false, d: drawn }, 'name']);
  assert.equal(await page.locator('#title :is(button, [role=button]) #yours').count(), 0, 'it is a picture');
  await go(app, 'keep-going');
  assert.equal(await page.locator('#title .paper').count(), 0, 'nothing of it stays on the title');
  await go(app, 'cancel');
  await go(app, 'undo');
  await ordinary();
  await go(app, 'redo');
  assert.equal(await app.count(), 1);
  assert.deepEqual(app.errors, []);
});

test('17: Keep going restores view, Rotate, tool, Undo and a waiting line, and then Center and Folded', async () => {
  const app = await start();
  const { page } = app;
  await app.cut(DIAMOND);
  await app.cut([[26, 0], [32, 9], [38, 0]]);
  await go(app, 'undo');
  await app.turn();
  await app.tool('line');
  await app.drag([[40, 0], [48, 8]]);
  const look = async () => [await where(page), await app.design(), await app.dots(), await page.textContent('#zoom'), await page.getAttribute('#rotate', 'aria-label'), await page.textContent('#tool')];
  const before = await look();
  assert.equal(before[2].length, 2);
  await go(app, 'home');
  await go(app, 'keep-going');
  assert.deepEqual([await look(), await active(page)], [before, 'home']);
  await go(app, 'cancel');
  await go(app, 'center');
  await go(app, 'home');
  await go(app, 'keep-going');
  assert.equal(await page.getAttribute('#center', 'aria-pressed'), 'true');
  await app.view('triangle');
  await go(app, 'home');
  await go(app, 'keep-going');
  assert.deepEqual([await where(page), await active(page), await page.getAttribute('#fold', 'aria-pressed')], [DESIGN, 'home', 'true']);
});

test('17: an open sheet closes and drops its shape, which a computer keeps', async () => {
  const app = await start();
  const { page } = app;
  await app.cut(DIAMOND);
  await app.shapes('heart');
  await go(app, 'home');
  assert.ok(await isTitle(page));
  await page.waitForTimeout(350);
  assert.equal(await page.evaluate(() => history.state?.screens ?? 0), 0);
  await go(app, 'keep-going');
  assert.deepEqual([await page.isVisible('#shape-sheet'), await app.copies(), await where(page)], [false, [], DESIGN]);

  const wide = await start(computer());
  await wide.cut(DIAMOND);
  await wide.shapes('heart');
  const line = await wide.copies();
  await go(wide, 'home');
  await go(wide, 'keep-going');
  assert.deepEqual(await wide.copies(), line);
  await go(wide, 'home');
  await wide.newFlake('start-over');
  await pause(wide.page);
  await go(wide, 'play-design');
  assert.deepEqual([await wide.page.locator('#shape [aria-checked=true]').count(), await wide.ink(), wide.errors, app.errors], [0, '', [], []], 'New flake drops it');
});

/** The title with your flake and a line that waits, for New flake. */
async function toTitle(options) {
  const app = await start(options);
  await app.cut(DIAMOND);
  await app.drag([[26, 0], [32, 9], [38, 0]]);
  await pause(app.page);
  const line = await app.dots();
  await go(app, 'home');
  return { ...app, line };
}

test('18: once confirmed, New flake shows the ordinary title and plays the opening, and nothing brings the old flake back', async () => {
  const app = await toTitle({ reducedMotion: 'no-preference' });
  const { page } = app;
  await app.newFlake('start-over');
  assert.deepEqual([await isTitle(page), await words(page), await yours(page), await active(page), await page.locator('#cone').count()], [true, ORDINARY, null, 'name', 1]);
  await page.waitForTimeout(100);
  assert.equal(await reads(page), 'New flake. No cuts yet');
  await page.keyboard.press('Control+z');
  await page.waitForSelector('#picture .outline', { state: 'attached' });
  await page.evaluate(() => history.forward());
  await pause(page);
  assert.deepEqual([await isTitle(page), await words(page), await page.isVisible('#ask')], [true, ORDINARY, false]);
  await go(app, 'play-design');
  await startsAfresh(app);
  await back(page);
  assert.deepEqual([await isTitle(page), await words(page), app.errors], [true, ORDINARY, []]);
});

test('18: New flake on the title asks first, over the title, and each way to keep the flake leaves everything as it was, at every size', () => Promise.all(SIZES.map(async ([size, options]) => {
  const app = await toTitle(options);
  const { page } = app;
  const look = async () => [await isTitle(page), await words(page), await yours(page), await app.design(), await app.ink()];
  const before = await look();
  const ways = {
    'Keep this one': () => app.press('#keep-flake'),
    Escape: () => page.keyboard.press('Escape'),
    Back: () => back(page),
    'a tap outside': () => (options.mouse ? page.mouse.click(8, 8) : page.touchscreen.tap(8, 8)),
  };
  for (const [way, keep] of Object.entries(ways)) {
    await go(app, 'start-over');
    assert.deepEqual([await page.isVisible('#ask'), await active(page), await look(), await page.evaluate(() => document.getElementById('title').inert), await faults(page)], [true, 'keep-flake', before, true, []], `${size} ${way}`);
    await app.press('#ask-title');
    assert.ok(await page.isVisible('#ask'), 'a tap on the question itself keeps it open');
    await keep();
    await pause(page);
    assert.deepEqual([await page.isVisible('#ask'), await active(page), await look(), await page.evaluate(() => [document.getElementById('title').inert, history.state?.screens ?? 0])], [false, 'start-over', before, [false, 0]], `${size} ${way}`);
  }
  await go(app, 'keep-going');
  assert.deepEqual(await app.dots(), app.line, `${size}, the line still waits`);
  assert.ok(app.line.length > 1, String(size));
  await go(app, 'cancel');
  assert.deepEqual([await app.can('undo'), await app.count(), app.errors], [true, 1, []], String(size));
})));

test('18: under the question on the title, a screen reader finds nothing else', async () => {
  const app = await toTitle();
  await go(app, 'start-over');
  const tree = (await app.cdp.send('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored && n.name?.value && /^(dialog|heading|button|image|img)$/.test(n.role.value)).map((n) => `${n.role.value}: ${n.name.value}`);
  assert.deepEqual(tree, ['dialog: Start a new flake?', 'heading: Start a new flake?', 'button: Keep this one', 'button: New flake']);
});

test('19: left in Folded, the title shows the folded triangle, and the open flake only when Unfold was pressed on it as it is', async () => {
  const app = await start();
  const { page } = app;
  await app.view('triangle');
  await app.cut(DIAMOND);
  await pause(page);
  const triangle = await app.drawn();
  const folded = { name: 'Your snowflake, still folded', folded: true, d: triangle };
  await go(app, 'home');
  assert.deepEqual(await yours(page), folded);
  assert.equal(await page.evaluate(() => document.querySelector('#yours .uncut').getAttribute('d')), await page.evaluate(() => document.querySelector('#main .uncut').getAttribute('d')));
  assert.equal(await page.evaluate(() => document.querySelector('#yours').getAnimations().length), 0, 'and it is still');
  await go(app, 'keep-going');
  await app.unfold();
  await go(app, 'edit');
  await go(app, 'home');
  const { name, folded: isFolded, d } = await yours(page);
  assert.deepEqual([name, isFolded, d === triangle], ['Your snowflake', false, false]);
  await go(app, 'keep-going');
  await app.cut([[26, 0], [32, 9], [38, 0]]);
  await pause(page);
  await go(app, 'home');
  assert.deepEqual([(await yours(page)).name, (await yours(page)).folded], ['Your snowflake, still folded', true]);
  // Undo brings back the flake that was unfolded. And with the paper open in the designer, the title shows it open.
  await go(app, 'keep-going');
  await go(app, 'undo');
  await go(app, 'home');
  assert.deepEqual(await yours(page), { name: 'Your snowflake', folded: false, d });
  await go(app, 'keep-going');
  await go(app, 'redo');
  await go(app, 'fold');
  await go(app, 'home');
  assert.deepEqual([(await yours(page)).name, (await yours(page)).folded], ['Your snowflake', false]);
  assert.deepEqual(app.errors, []);
});

test('20: Back goes from Print to finish, designer and title, one press each, and from an open sheet first to the designer', async () => {
  const app = await start();
  const { page } = app;
  await app.cut(DIAMOND);
  await app.unfold();
  await app.printScreen();
  for (const [shown, hidden] of [['finish', 'printing'], ['app', 'finish'], ['title', null]]) {
    await back(page);
    assert.ok(await page.isVisible(`#${shown}`));
    if (hidden) assert.equal(await page.isVisible(`#${hidden}`), false);
    assert.equal(await isTitle(page), shown === 'title');
  }
  await go(app, 'keep-going');
  await app.shapes();
  await back(page);
  assert.deepEqual([await page.isVisible('#shape-sheet'), await where(page)], [false, DESIGN]);
  await back(page);
  assert.ok(await isTitle(page));
});

test('21: where history throws or does nothing, the home button, Keep going and New flake still work', async () => {
  for (const broken of ['() => { throw new Error("not here"); }', '() => {}']) {
    const app = await open({ ...calm, title: true });
    const { page } = app;
    await page.evaluate(`for (const name of ['pushState', 'replaceState', 'go', 'back']) history[name] = ${broken}`);
    await go(app, 'play-design');
    await app.cut(DIAMOND);
    await app.shapes();
    await go(app, 'home');
    assert.deepEqual([await isTitle(page), await words(page)], [true, YOURS]);
    await go(app, 'keep-going');
    assert.deepEqual(await where(page), DESIGN);
    await go(app, 'home');
    for (const keep of [() => go(app, 'keep-flake'), () => page.keyboard.press('Escape')]) {
      await go(app, 'start-over');
      assert.ok(await page.isVisible('#ask'));
      await keep();
      assert.deepEqual([await isTitle(page), await words(page), await page.isVisible('#ask')], [true, YOURS, false]);
      await pause(page);
    }
    await app.newFlake('start-over');
    await pause(page);
    assert.deepEqual([await words(page), app.errors], [ORDINARY, []]);
    await go(app, 'play-design');
    await startsAfresh(app);
    // And from the finish page.
    await app.cut(DIAMOND);
    await app.unfold();
    await app.newFlake();
    await pause(page);
    await startsAfresh(app);
    assert.deepEqual(app.errors, []);
  }
});

test('22: a double tap on home, Keep going or New flake does the same as one tap', async () => {
  for (const [size, options] of [...SIZES.slice(0, 3), SIZES[5]]) {
    const app = await start(options);
    const { page } = app;
    await app.cut(DIAMOND);
    await pause(page);
    const twice = async (id) => {
      const { x, y, width, height } = await page.locator(`#${id}`).boundingBox();
      for (let i = 0; i < 2; i++) await page.touchscreen.tap(x + width / 2, y + height / 2);
      await page.waitForTimeout(400);
    };
    await twice('home');
    assert.deepEqual([await isTitle(page), await words(page)], [true, YOURS], String(size));
    const before = await app.design();
    await twice('keep-going');
    assert.deepEqual([await where(page), await app.design(), await app.ink(), await page.isVisible('#over')], [DESIGN, before, '', false], String(size));
    await twice('home');
    const asks = async () => [await isTitle(page), await words(page), await page.isVisible('#ask'), await app.design()];
    await twice('start-over');
    assert.deepEqual(await asks(), [true, YOURS, true, before], `${size}, it only asks`);
    await twice('keep-flake');
    assert.deepEqual(await asks(), [true, YOURS, false, before], String(size));
    await twice('start-over');
    const drawn = page.evaluate(() => new Promise((done) => { document.getElementById('start-new').addEventListener('click', () => setTimeout(() => done(document.querySelector('#picture .outline').getAttribute('d')))); }));
    await twice('start-new');
    assert.deepEqual((await asks()).slice(0, 3), [true, ORDINARY, false], String(size));
    assert.equal(await page.getAttribute('#picture .outline', 'd'), await drawn, `${size}, and the flake under it is not pressed`);
    assert.deepEqual(app.errors, []);
  }
});

test('22: a quick press of home counts just after Cut. After Edit, which stands where home then is, it is the second half of a double tap', async () => {
  const app = await start();
  const { page } = app;
  const both = (...ids) => page.evaluate((names) => {
    for (const name of names) {
      const { x, y, width, height } = document.getElementById(name).getBoundingClientRect();
      document.getElementById(name).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1, clientX: x + width / 2, clientY: y + height / 2 }));
    }
  }, ids);
  // A stroke between two presses of Cut makes them two.
  await app.drag(DIAMOND);
  const [first, stroke] = await page.evaluate(() => {
    const { x, y, width, height } = document.getElementById('cut').getBoundingClientRect();
    const press = { bubbles: true, cancelable: true, isPrimary: true, detail: 1, clientX: x + width / 2, clientY: y + height / 2 };
    const seen = [];
    document.body.addEventListener('click', () => seen.push('cut'));
    const down = (more) => document.body.dispatchEvent(new PointerEvent('pointerdown', { ...press, detail: 0, ...more }));
    document.getElementById('cut').dispatchEvent(new MouseEvent('click', press));
    down({ clientY: 300 });
    down();
    document.body.dispatchEvent(new MouseEvent('click', press));
    return [seen[0], seen[1]];
  });
  assert.deepEqual([first, stroke, await app.count()], ['cut', 'cut', 1]);
  await pause(page);
  await go(app, 'undo');
  await app.drag(DIAMOND);
  await both('cut', 'home');
  assert.deepEqual([await isTitle(page), await words(page)], [true, YOURS]);
  await pause(page);
  await go(app, 'keep-going');
  await app.unfold();
  await both('edit', 'home');
  assert.deepEqual(await where(page), DESIGN, 'one more press than Edit needs does not leave the designer');
  await pause(page);
  await go(app, 'home');
  assert.deepEqual([await isTitle(page), app.errors], [true, []]);
});

test('23: by keyboard alone, home, Keep going and New flake, with focus where it is wanted', async () => {
  const app = await start();
  const { page } = app;
  await app.cut(DIAMOND);
  await tabTo(page, 'home', 'Shift+Tab');
  await press(page, 'Enter');
  assert.equal(await active(page), 'name');
  await page.keyboard.press('Tab');
  assert.equal(await active(page), 'keep-going');
  await press(page, 'Enter');
  assert.deepEqual([await where(page), await active(page)], [DESIGN, 'home']);
  await press(page, 'Escape', 'Escape');
  assert.deepEqual(await where(page), DESIGN);
  for (const key of ['Enter', 'Tab', 'Tab']) await page.keyboard.press(key);
  /** Whether the question is there after each repeat of a key held down. */
  const hold = async () => {
    const asked = [];
    for (let i = 0; i < 4; i++) {
      await page.keyboard.down('Enter');
      asked.push(await page.isVisible('#ask'));
    }
    await page.keyboard.up('Enter');
    return asked;
  };
  assert.deepEqual([await hold(), await active(page)], [Array(4).fill(true), 'keep-flake'], 'held down, it asks once');
  assert.deepEqual([await hold(), await active(page)], [Array(4).fill(false), 'start-over'], 'and is answered once');
  await press(page, 'Enter', 'Tab');
  assert.equal(await active(page), 'start-new');
  await page.keyboard.press('Enter');
  assert.deepEqual([await active(page), await words(page)], ['name', ORDINARY]);
  await page.keyboard.press('Tab');
  assert.equal(await active(page), 'play-design');
  // After a press the ring would only be in the way.
  const other = await start();
  await go(other, 'home');
  assert.deepEqual([await active(other.page), await other.page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle)], ['name', 'none']);
});

// ---- How it works, About and Privacy. What is only about Privacy is in `privacy.test.mjs` ----

const at = (options) => open({ ...calm, title: true, ...options });
const wordsOf = (page, id) => page.evaluate((name) => document.getElementById(name).innerText.split(/\n+/).filter(Boolean), id);
const HOW = ['How it works', 'Close', 'Design', 'Print', 'Fold', 'The steps are on the printed page.', 'Cut', 'Unfold', 'You need a printer, paper and scissors.'];
const STORY = (await readFile(new URL('../changes/004-splash-screen/intent.md', import.meta.url), 'utf8')).match(/^> .+$/gm).map((line) => line.slice(2));
const ABOUT = ['About', 'Close', ...STORY.slice(0, 3), 'No sign-in, no ads and no tracking.', 'Send feedback', 'Opens GitHub. Posts are public, so leave out anything personal.'];

test('14: How it works and About have these words and no others, fit at every size, and at twice the text size all can be reached', () => Promise.all(SIZES.map(async ([size]) => {
  const app = await at(size[0] >= 1000 ? computer(size) : phone(size));
  const { page } = app;
  assert.equal(STORY.length, 4);
  for (const [id, wanted] of [['how', [...HOW, 'Play the demo', 'Start designing']], ['about', ABOUT]]) {
    await go(app, `to-${id}`);
    const fits = () => page.evaluate((name) => { const e = document.getElementById(name); return [e.scrollHeight <= e.clientHeight, e.scrollWidth <= e.clientWidth]; }, id);
    assert.deepEqual([await wordsOf(page, id), await faults(page), await fits()], [wanted, [], [true, true]], `${size} ${id}`);
    await go(app, `close-${id}`);
  }
  // Twice the size, as a phone set to larger text makes it.
  await page.evaluate(() => {
    const all = [...document.querySelectorAll('.screen :is(h1, h2, h3, p, #privacy li, button, #feedback a)')].map((e) => [e, parseFloat(getComputedStyle(e).fontSize)]);
    for (const [e, px] of all) e.style.fontSize = `${2 * px}px`;
  });
  await page.waitForFunction(() => { const name = document.getElementById('name'); return name.scrollWidth <= name.clientWidth; }); // it is made to fit
  for (const id of ['title', 'how', 'about', 'privacy']) {
    if (id !== 'title') await go(app, `to-${id}`);
    const lost = await page.evaluate((name) => {
      const root = document.getElementById(name);
      const boxes = [...root.querySelectorAll('h1, h2, h3, p, #privacy li, button:not(#hero), #feedback a')].filter((e) => e.getClientRects().length).map((e) => {
        e.scrollIntoView();
        const range = document.createRange();
        const rects = [];
        for (const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); walk.nextNode();) { range.selectNodeContents(walk.currentNode); rects.push(...range.getClientRects()); }
        const [left, top] = ['left', 'top'].map((k) => Math.min(...rects.map((r) => r[k])));
        const [right, bottom] = ['right', 'bottom'].map((k) => Math.max(...rects.map((r) => r[k])));
        return { name: e.textContent, left, right, top: top + root.scrollTop, bottom: bottom + root.scrollTop };
      });
      return boxes.flatMap((b, i) => [
        ...(b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > root.scrollHeight + 1 ? [`${b.name} is cut off`] : []),
        ...boxes.slice(i + 1).filter((o) => Math.min(b.right, o.right) - Math.max(b.left, o.left) > 1 && Math.min(b.bottom, o.bottom) - Math.max(b.top, o.top) > 1).map((o) => `${b.name} overlaps ${o.name}`),
      ]);
    }, id);
    assert.deepEqual(lost, [], `${size} ${id}, twice the size`);
    const broken = await page.evaluate((name) => [...document.querySelectorAll(`#${name} :is(h1, h2)`)].flatMap((e) => [...e.textContent.matchAll(/\S+/g)].filter(({ 0: word, index }) => {
      const range = document.createRange();
      range.setStart(e.firstChild, index);
      range.setEnd(e.firstChild, index + word.length);
      return range.getClientRects().length > 1;
    }).map(([word]) => word)), id);
    assert.deepEqual(broken, [], `${size} ${id}, no word is broken`);
    if (id !== 'title') await go(app, `close-${id}`);
  }
  assert.deepEqual(app.errors, []);
})));

test('14: a screen reader hears five numbered steps and nothing about the pictures', async () => {
  const app = await at();
  await go(app, 'to-how');
  const nodes = (await app.cdp.send('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored).map((n) => `${n.role?.value}: ${n.name?.value ?? ''}`);
  assert.equal(nodes.filter((n) => n.startsWith('listitem')).length, 5);
  assert.ok(nodes.includes('dialog: How it works') && nodes.some((n) => n.startsWith('list:')), String(nodes));
  assert.ok(!nodes.some((n) => /^(image|img|graphics)/i.test(n)), String(nodes));
});

test('20: Back leads from each page to the title, and after Start designing or Keep going from the designer to the title', async () => {
  const app = await at();
  const { page } = app;
  const steps = () => page.evaluate(() => history.state?.screens ?? 0);
  for (const id of ['how', 'about', 'privacy']) {
    await go(app, `to-${id}`);
    assert.deepEqual([await page.isVisible(`#${id}`), await page.isVisible('#title'), await active(page), await steps()], [true, false, `${id}-title`, 1]);
    await back(page);
    assert.deepEqual([await page.isVisible(`#${id}`), await isTitle(page), await active(page), await steps()], [false, true, `to-${id}`, 0]);
  }
  await go(app, 'to-how');
  await go(app, 'start');
  assert.deepEqual([await where(page), await active(page), await steps(), await page.isVisible('#how')], [DESIGN, 'home', 1, false]);
  await go(app, 'fold');
  await app.cut(DIAMOND);
  await pause(page);
  await back(page);
  assert.ok(await isTitle(page));
  await go(app, 'to-how');
  assert.deepEqual(await wordsOf(page, 'how'), [...HOW, 'Play the demo', 'Keep going']);
  await go(app, 'start');
  assert.deepEqual([await where(page), await app.count(), await page.getAttribute('#fold', 'aria-pressed')], [DESIGN, 1, 'true'], 'as it was left');
  await back(page);
  assert.ok(await isTitle(page));
  await app.newFlake('start-over');
  await pause(page);
  await go(app, 'to-how');
  assert.deepEqual(await wordsOf(page, 'how'), [...HOW, 'Play the demo', 'Start designing']);
  assert.deepEqual(app.errors, []);
});

test('20, 21: a page opened during the opening ends it, and where history fails its buttons still work', async () => {
  for (const broken of [null, '() => { throw new Error("not here"); }', '() => {}']) {
    const app = await at({ reducedMotion: 'no-preference' });
    const { page } = app;
    if (broken) await page.evaluate(`for (const name of ['pushState', 'replaceState', 'go', 'back']) history[name] = ${broken}`);
    await page.tap('#to-about');
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0, 'nothing moves out of sight');
    await pause(page);
    await go(app, 'close-about');
    assert.deepEqual([await isTitle(page), await page.locator('#picture .outline').count(), await page.locator('.scissors').count()], [true, 1, 0]);
    assert.equal(await page.locator('#snow svg').count(), 4, 'it snows, as after an opening');
    await go(app, 'to-how');
    await go(app, 'start');
    assert.deepEqual([await where(page), app.errors], [DESIGN, []]);
    await go(app, 'home');
    assert.ok(await isTitle(page));
  }
});

test('22: a double tap on any of the three links, Close or Start designing does the same as one tap', async () => {
  for (const [size, options] of [...SIZES.slice(0, 3), SIZES[5]]) {
    const app = await at(options);
    const { page } = app;
    const twice = async (id) => {
      const { x, y, width, height } = await page.locator(`#${id}`).boundingBox();
      for (let i = 0; i < 2; i++) await page.touchscreen.tap(x + width / 2, y + height / 2);
      await page.waitForTimeout(400);
    };
    const drawn = await page.getAttribute('#picture .outline', 'd');
    for (const id of ['how', 'about', 'privacy']) {
      await twice(`to-${id}`);
      assert.ok(await page.isVisible(`#${id}`), `${size} ${id}`);
      await twice(`close-${id}`);
      assert.deepEqual([await isTitle(page), await page.getAttribute('#picture .outline', 'd')], [true, drawn], `${size} ${id}`);
    }
    await twice('to-how');
    await twice('start');
    assert.deepEqual([await where(page), await app.ink(), await page.isVisible('#over'), await page.isVisible('#shape-sheet'), await app.message()], [DESIGN, '', false, false, ''], String(size));
  }
});

test('22: a second press that goes down in time and is held does nothing either, and the next one counts', async () => {
  const app = await at();
  const { page } = app;
  const seen = await page.evaluate(async () => {
    const later = (ms) => new Promise((done) => { setTimeout(done, ms); });
    const { x, y, width, height } = document.getElementById('to-how').getBoundingClientRect();
    const how = { bubbles: true, cancelable: true, isPrimary: true, detail: 1, clientX: x + width / 2, clientY: y + height / 2 };
    const down = () => document.elementFromPoint(how.clientX, how.clientY).dispatchEvent(new PointerEvent('pointerdown', { ...how, detail: 0 }));
    const lift = () => { for (const type of ['mousedown', 'click']) document.elementFromPoint(how.clientX, how.clientY).dispatchEvent(new MouseEvent(type, how)); };
    const open = () => ['title', 'how'].find((id) => !document.getElementById(id).hidden) ?? 'designer';
    const states = [document.elementFromPoint(how.clientX, how.clientY).id];
    down();
    lift();
    states.push(open(), document.elementFromPoint(how.clientX, how.clientY).id);
    await later(200);
    down();
    await later(170);
    lift();
    states.push(open());
    down();
    lift();
    return [...states, open()];
  });
  assert.deepEqual([seen, app.errors], [['to-how', 'how', 'play-demo', 'how', 'designer'], []]);
});

test('23: by keyboard alone, each page opens, closes with Escape or Close, and gives the focus back to its link', async () => {
  const app = await at();
  const { page } = app;
  for (const id of ['how', 'about', 'privacy']) {
    for (const close of ['Escape', 'Close']) {
      await tabTo(page, `to-${id}`);
      await page.keyboard.press('Enter');
      assert.equal(await active(page), `${id}-title`);
      await press(page, 'Tab');
      assert.equal(await active(page), `close-${id}`);
      await page.keyboard.press(close === 'Escape' ? 'Escape' : 'Enter');
      assert.deepEqual([await isTitle(page), await active(page)], [true, `to-${id}`]);
    }
  }
  await tabTo(page, 'to-how', 'Shift+Tab');
  await page.keyboard.press('Enter');
  await press(page, 'Tab', 'Tab');
  assert.equal(await active(page), 'play-demo');
  await press(page, 'Tab');
  assert.equal(await active(page), 'start');
  await page.keyboard.press('Enter');
  assert.deepEqual([await where(page), await active(page)], [DESIGN, 'home']);
});

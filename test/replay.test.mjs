// The demo played again: from How it works, on paper of its own, and back to the flake that was under way just as it was.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAMOND, open } from './browser.mjs';
import { DESIGN, COMPUTERS, PHONES, active, back, computer, faults, filled, isTitle, phone, press, tabTo, where } from './screen.mjs';

const calm = { reducedMotion: 'reduce' };
const SIZES = [...[...PHONES, [844, 340]].map((size) => [size, phone(size, calm)]), ...COMPUTERS.map((size) => [size, computer(size, calm)])];
const HINT = /^(Tap|Click) Cut, or draw your own$/;
const CUTS = [DIAMOND, [[24, 0], [31, 7], [38, 0]], [[86, 0], [90, 5], [95, 0]]];
const pause = (page) => page.waitForTimeout(350); // a press this soon after another counts as a double tap

async function start(options) {
  const app = await open({ ...calm, ...options });
  await pause(app.page);
  return app;
}
async function go(app, id) {
  await app.press(`#${id}`);
  await app.page.mouse.move(1, 1); // off the button, which has another color under a mouse
  await pause(app.page);
}
/** From the designer to the demo, by the title and How it works. */
async function play(app) {
  for (const id of ['home', 'to-how', 'play-demo']) await go(app, id);
}
const visible = (page, ...ids) => page.evaluate((all) => all.filter((id) => document.getElementById(id).checkVisibility({ visibilityProperty: true })), ids);
const isQuiet = async (page) => (await visible(page, 'skip', 'undo')).join() === 'skip';
const isDemo = async (app) => HINT.test(await app.hint()) && await app.ink() === 'live' && await app.count() === 0;
const heard = async (page) => {
  await page.waitForTimeout(60);
  return page.textContent('#said');
};

/** Everything about the flake that can be seen, or that a screen reader finds. */
const look = async (app) => ({
  ...await app.page.evaluate(() => {
    const read = (id, name) => document.getElementById(id).getAttribute(name);
    return {
      pictures: [...document.querySelectorAll('#main path, #small path, #folded path')].map((e) => [e.getAttribute('class'), e.getAttribute('d')]),
      places: [...document.querySelectorAll('#main .spin')].map((e) => e.style.transform),
      buttons: [...document.querySelectorAll('#app button')].filter((e) => e.checkVisibility({ visibilityProperty: true }))
        .map((e) => [e.id || e.value, e.textContent, ...['aria-label', 'aria-disabled', 'aria-checked', 'aria-pressed'].map((name) => e.getAttribute(name))]),
      size: document.getElementById('size').hidden ? null : read('size', 'aria-valuetext'),
      words: ['message', 'hint', 'count', 'scale-words'].map((id) => document.getElementById(id).textContent),
    };
  }),
  dots: await app.dots(), ink: await app.ink(), scale: await app.scale(),
});
/** What is seen at every step of Undo, all the way back, and then of Redo. */
async function steps(app) {
  const all = [];
  for (const id of ['undo', 'redo']) {
    for (let i = 0; i < 20 && await app.ready(id); i++) {
      await app.press(`#${id}`);
      await app.settle();
      all.push(await look(app));
    }
  }
  return all;
}

/** Three cuts of which one is undone, Turn on, the Line tool, and a waiting line with a moved dot. */
async function under(options, view = []) {
  const app = await start(options);
  for (const cut of CUTS) await app.cut(cut);
  await app.press('#undo');
  if (await app.page.isVisible('#turn')) await app.turn();
  await app.tool('line');
  for (const id of view) await go(app, id);
  const middle = await app.page.locator('#area').boundingBox();
  const from = view.includes('fold') ? await app.place([56, 16]) : [middle.x + middle.width / 2 + 8, middle.y + middle.height * 0.3];
  await app.drag([from, [from[0] + 30, from[1] + 45]], { onPage: true });
  const [{ at }] = await app.dots();
  await app.drag([at, [at[0] + 8, at[1] - 24]], { onPage: true });
  assert.deepEqual([(await app.dots()).length, await app.ready()], [2, true], `${view} ${await app.message()}`);
  await app.page.evaluate(() => document.activeElement.blur());
  await pause(app.page);
  return app;
}
const END = {
  skip: (app) => go(app, 'skip'),
  async 'to-flake'(app) {
    // Everything that a replay can change.
    await go(app, 'cut');
    await app.cut([[24, 0], [31, 7], [38, 0]]);
    if (await app.page.isVisible('#turn')) {
      await app.turn();
      await go(app, 'fold');
    }
    await app.tool('curve');
    await go(app, 'to-flake');
  },
  home: async (app) => { await go(app, 'cut'); await go(app, 'home'); await go(app, 'keep-going'); },
  back: async (app) => { await app.shapes('heart'); await back(app.page); if (!await isTitle(app.page)) await back(app.page); await go(app, 'keep-going'); },
};

for (const [name, options, view] of [
  ['the close-up', {}, []], ['Center', {}, ['center']], ['the whole view', {}, ['small']], ['Folded', {}, ['fold']], ['a phone on its side', phone([844, 340]), []], ['a computer', computer(), []],
]) test(`25, 26: a replay ended by Skip, Back to my flake, Home or Back returns all of the flake, from ${name}`, async () => {
  const twin = await under(options, view);
  const before = await look(twin);
  const wanted = await steps(twin);
  assert.ok(wanted.length >= 7, `${wanted.length} steps`);
  await Promise.all(Object.entries(END).map(async ([id, end]) => {
    const app = await under(options, view);
    assert.deepEqual(await look(app), before);
    await play(app);
    assert.deepEqual([await isDemo(app), await isQuiet(app.page)], [true, true], id);
    await end(app);
    assert.deepEqual(await look(app), before, id);
    assert.deepEqual(await steps(app), wanted, id);
    assert.deepEqual(app.errors, []);
  }));
});

test('25: a shape that waits on a computer comes back, with its size and set, also if the window is a phone by then', async () => {
  const begin = async () => {
    const app = await start(computer());
    await app.cut(DIAMOND);
    await app.shapes('house');
    await app.size(21);
    await app.page.evaluate(() => document.activeElement.blur());
    await pause(app.page);
    return app;
  };
  const app = await begin();
  const before = await look(app);
  await play(app);
  assert.deepEqual([await isDemo(app), await app.page.getAttribute('#sets [value=Basics]', 'aria-checked')], [true, 'true']);
  await go(app, 'cut');
  await go(app, 'to-flake');
  assert.deepEqual(await look(app), before);

  for (const end of ['skip', 'home']) {
    const other = await begin();
    const shape = await other.waiting();
    await play(other);
    await other.page.setViewportSize({ width: 390, height: 664 });
    await other.settle();
    await go(other, end);
    if (end === 'home') await go(other, 'keep-going');
    assert.deepEqual([await other.page.isVisible('#shape-sheet'), await other.waiting(), await faults(other.page)], [true, shape, []], end);
    await go(other, 'close-shapes');
    assert.deepEqual([await other.count(), await other.copies('main'), other.errors], [1, [], []]);
    await back(other.page);
    assert.equal(await isTitle(other.page), true, 'the sheet left no step behind');
  }
});

test('25: the size that the next shape starts at, the set on a phone and the place of the scissors point come back too', async () => {
  const after = async (replayed) => {
    const app = await start();
    const { page } = app;
    await app.cut(CUTS[1]);
    await app.shapes('house');
    await app.size(16);
    await go(app, 'close-shapes');
    await page.focus('#stage');
    for (let i = 0; i < 4; i++) await page.keyboard.press('Shift+ArrowRight');
    await pause(page);
    if (replayed) {
      await play(app);
      await page.focus('#stage');
      await page.keyboard.press('Shift+ArrowUp');
      await go(app, 'cut');
      await app.shapes('heart');
      await app.size(30);
      await go(app, 'close-shapes');
      await go(app, 'to-flake');
    }
    await page.focus('#stage');
    await page.keyboard.press('ArrowUp');
    const place = await page.getAttribute('#main .point', 'd');
    await app.shapes();
    const chosen = await page.getAttribute('#sets [value=Home]', 'aria-checked');
    await app.shape('cat');
    return [place, chosen, await app.size()];
  };
  const [plain, replayed] = [await after(false), await after(true)];
  assert.deepEqual([plain[1], plain[2]], ['true', 16]);
  assert.deepEqual(replayed, plain);
});

test('21: a line that splits the flake says which piece falls away when it is drawn, and not again after a replay', async () => {
  const app = await start();
  await app.tool('line');
  await app.drag([[55, 0], [55 * Math.cos(Math.PI / 6), 55 / 2]]);
  assert.match(await heard(app.page), /falls away/);
  await play(app);
  await go(app, 'skip');
  assert.deepEqual([await app.page.isVisible('#flip'), await heard(app.page)], [true, 'Your flake is back.']);
});

test('17, 26: in a replay Back to my flake is in the place of Unfold and Print, the only dark button, and Undo, Redo and the views work on its paper', () => Promise.all([[], [computer()]].map(async ([options]) => {
  const app = await start(options);
  const { page } = app;
  await app.cut(CUTS[1]);
  const own = await app.drawn();
  await pause(page);
  await play(app);
  assert.deepEqual([await filled(page), await visible(page, 'to-flake', 'unfold', 'show-print', 'cancel')], [['cut'], []]);
  await go(app, 'cut');
  const actions = () => visible(page, 'to-flake', 'unfold', 'show-print', 'cancel', 'cut');
  assert.deepEqual([await actions(), await filled(page), await app.count(), await app.hint(), await faults(page)], [['to-flake'], ['to-flake'], 1, 'Every cut repeats all the way around', []]);
  assert.notEqual(await app.drawn(), own);
  await app.drag(CUTS[1]);
  assert.deepEqual([await actions(), await filled(page)], [['cancel', 'cut'], ['cut']]);
  await go(app, 'cancel');
  if (!options) {
    for (const id of ['center', 'turn', 'fold', 'fold', 'small', 'small']) {
      await go(app, id);
      assert.deepEqual([await actions(), await faults(page)], [['to-flake'], []], id);
    }
  }
  await go(app, 'undo');
  assert.deepEqual([await app.count(), await actions(), await app.hint()], [0, ['to-flake'], 'Draw a line anywhere']);
  await go(app, 'redo');
  assert.equal(await app.count(), 1);
  await go(app, 'to-flake');
  assert.deepEqual([await app.drawn(), await actions(), app.errors], [own, options ? ['unfold', 'show-print'] : ['unfold'], []]);
})));

test('26: in a replay, Cancel leaves its quiet screen with nothing drawn, and Skip still leads back', async () => {
  const app = await start();
  await app.cut(DIAMOND);
  const own = await app.drawn();
  await pause(app.page);
  await play(app);
  await app.page.keyboard.press('Escape');
  await app.settle();
  assert.deepEqual([await isQuiet(app.page), await filled(app.page), await visible(app.page, 'to-flake', 'cut')], [true, [], ['cut']]);
  await go(app, 'skip');
  assert.deepEqual([await app.drawn(), await isQuiet(app.page), await app.count()], [own, false, 1]);
});

test("26: the browser's own Print prints the paper on the screen, in a replay and after it", async () => {
  const printed = (app) => app.page.evaluate(() => { dispatchEvent(new Event('beforeprint')); return document.getElementById('paper').innerHTML; });
  const pageOf = async (cut) => {
    const app = await start();
    await app.cut(cut);
    return printed(app);
  };
  const [first, second] = [await pageOf(CUTS[1]), await pageOf(DIAMOND)];
  const app = await start();
  await app.cut(CUTS[1]);
  assert.equal(await printed(app), first);
  await pause(app.page);
  await play(app);
  await app.drag(DIAMOND);
  await app.press('#cut');
  assert.equal(await printed(app), second);
  await go(app, 'to-flake');
  assert.equal(await printed(app), first);
});

test("26: the title shows the person's flake after a replay left by Home, folded if it was, and reloading warns only if that has cuts", async () => {
  const app = await start();
  const { page } = app;
  await app.cut(DIAMOND);
  await pause(page);
  await go(app, 'fold');
  await go(app, 'home');
  const yours = () => page.evaluate(() => { const e = document.getElementById('yours'); return [e.getAttribute('aria-label'), e.innerHTML]; });
  const before = await yours();
  assert.equal(before[0], 'Your snowflake, still folded');
  for (const id of ['to-how', 'play-demo', 'cut', 'home']) await go(app, id);
  assert.deepEqual([await isTitle(page), await yours()], [true, before]);

  /** Whether leaving the page would ask first. */
  const warns = (one) => one.page.evaluate(() => !dispatchEvent(new Event('beforeunload', { cancelable: true })));
  for (const id of ['to-how', 'play-demo']) await go(app, id);
  assert.equal(await warns(app), true, 'before any cut in the replay');
  const other = await start();
  await other.drag(DIAMOND);
  await play(other);
  await go(other, 'cut');
  assert.deepEqual([await visible(other.page, 'to-flake'), await warns(other)], [['to-flake'], false], 'only a line waits');
});

test('27: with nothing under way it is the ordinary first screen, and the paper is theirs', async () => {
  for (const [first, options] of [[() => {}], [() => {}, computer()], [async (app) => { await app.tool('curve'); await go(app, 'small'); }]]) {
    const app = await start(options);
    const { page } = app;
    await first(app);
    await play(app);
    assert.deepEqual([await isDemo(app), await isQuiet(page), await app.page.isVisible(options ? '#all-tools' : '#turn')], [true, true, Boolean(options)]);
    await go(app, 'home');
    assert.deepEqual([await page.isVisible('#play-design'), await page.isVisible('#keep-going')], [true, false]);
    await go(app, 'to-how');
    await go(app, 'play-demo');
    await go(app, 'skip');
    assert.deepEqual([await app.copies('main'), await isQuiet(page), await active(page), await visible(page, 'to-flake')], [[], false, 'stage', []]);
    await play(app);
    await go(app, 'cut');
    assert.deepEqual([await app.count(), await visible(page, 'to-flake', 'unfold'), await app.hint()], [1, ['unfold'], 'Cut again, or unfold it']);
    assert.deepEqual(app.errors, []);
  }
});

test('6, 27: played before the designer was ever opened, it counts as seen', async () => {
  const app = await open({ ...calm, demo: true, title: true });
  await pause(app.page);
  for (const id of ['to-how', 'play-demo', 'skip', 'home', 'play-design']) await go(app, id);
  assert.deepEqual([await isQuiet(app.page), await app.copies('main')], [false, []]);
  await app.page.reload();
  await pause(app.page);
  await go(app, 'play-design');
  assert.deepEqual([await isQuiet(app.page), await app.copies('main'), app.errors], [false, [], []]);
});

test('28: a double tap on Skip, Play the demo or Back to my flake does the same as one tap', () => Promise.all(SIZES.map(async ([size, options]) => {
  const app = await start(options);
  const { page } = app;
  const twice = async (id) => {
    const { x, y, width, height } = await page.locator(`#${id}`).boundingBox();
    for (let i = 0; i < 2; i++) await page.mouse.click(x + width / 2, y + height / 2);
    await pause(page);
  };
  await app.cut(DIAMOND);
  await pause(page);
  const before = await look(app);
  for (const end of ['skip', 'to-flake']) {
    await go(app, 'home');
    await go(app, 'to-how');
    await twice('play-demo');
    assert.deepEqual([await isDemo(app), await isQuiet(page), await visible(page, 'cancel')], [true, true, []], String(size));
    if (end === 'to-flake') await twice('cut');
    await twice(end);
    assert.deepEqual([await look(app), await where(page)], [before, DESIGN], `${size} ${end}`);
  }
  assert.deepEqual(app.errors, []);
})));

test('24: Play the demo stands beside Start designing or Keep going, as wide, in one row, and only the other is dark', () => Promise.all(SIZES.map(async ([size, options]) => {
  const app = await start(options);
  const { page } = app;
  for (const text of ['Start designing', 'Keep going']) {
    if (text === 'Keep going') {
      await go(app, 'close-how');
      await go(app, 'play-design');
      await app.cut(DIAMOND);
      await pause(page);
    }
    await go(app, 'home');
    await go(app, 'to-how');
    assert.deepEqual([await page.textContent('#play-demo'), await page.textContent('#start'), await filled(page), await faults(page)], ['Play the demo', text, ['start'], []], String(size));
    const [one, other] = [await page.locator('#play-demo').boundingBox(), await page.locator('#start').boundingBox()];
    assert.ok(one.height >= 44 && one.y === other.y && one.height === other.height && Math.abs(one.width - other.width) < 0.5 && one.x + one.width < other.x, `${size} ${JSON.stringify([one, other])}`);
    if (size[0] > size[1]) assert.ok(Math.abs(one.x + other.x + other.width - size[0]) < 1, `${size}: centered`);
    const lines = await page.evaluate(() => ['play-demo', 'start'].map((id) => { const range = document.createRange(); range.selectNodeContents(document.getElementById(id)); return range.getClientRects().length; }));
    assert.deepEqual(lines, [1, 1], `${size}: each on one line`);
  }
})));

test('21: by keyboard alone it is played, left and heard, each phrase once', async () => {
  const app = await start();
  const { page } = app;
  await app.cut(DIAMOND);
  await pause(page);
  await go(app, 'home');
  await page.evaluate(() => {
    window.heard = [];
    const said = document.getElementById('said');
    new MutationObserver(() => { if (said.textContent) window.heard.push(said.textContent); }).observe(said, { childList: true });
  });
  const all = async () => { await page.waitForTimeout(80); return page.evaluate(() => window.heard.splice(0)); };
  for (const end of ['skip', 'to-flake']) {
    await tabTo(page, 'to-how');
    await press(page, 'Enter');
    await tabTo(page, 'play-demo');
    await press(page, 'Enter');
    assert.deepEqual([await active(page), await all()], ['home', ['A first cut is ready.']]);
    if (end === 'to-flake') {
      await tabTo(page, 'cut');
      await press(page, 'Enter');
      assert.equal(await active(page), 'stage');
      await all();
      await pause(page);
    }
    await tabTo(page, end);
    await press(page, 'Enter');
    assert.deepEqual([await active(page), await all()], ['stage', ['Your flake is back.']], end);
    await tabTo(page, 'home', 'Shift+Tab');
    await press(page, 'Enter');
  }
  assert.equal(await heard(page), 'Your flake is back.');
});

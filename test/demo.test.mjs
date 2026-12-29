// The demo: three steps on a screen of its own, before the designer. B1 to B4 of the spec.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAMOND, open } from './browser.mjs';
import { COMPUTERS, PHONES, active, computer, faults, phone } from './screen.mjs';

const SIZES = [...[...PHONES, [844, 340], [667, 331]].map((size) => [size, phone(size)]), ...COMPUTERS.map((size) => [size, computer(size)])];
const STEPS = [
  ['Demo 1 of 3', 'One cut repeats all the way around', 'Cut'],
  ['Demo 2 of 3', 'Folded paper keeps the surprise', 'Unfold'],
  ['Demo 3 of 3', 'Print it, then fold and cut the real one', 'Make my own'],
];
const calm = { reducedMotion: 'reduce' };
const pause = (page) => page.waitForTimeout(350); // a press this soon after another counts as a double tap

/** What is open. */
const where = (page) => page.evaluate(() => {
  const screen = [...document.querySelectorAll('.screen:not([hidden])')].at(-1);
  return screen ? screen.id : document.getElementById('app').inert ? 'nothing' : 'designer';
});
const words = (page) => page.evaluate(() => {
  const text = (e) => e.textContent.trim();
  const demo = document.getElementById('demo');
  return { step: [text(demo.querySelector('.top p')), text(document.getElementById('demo-note')), text(document.getElementById('demo-next'))], buttons: [...demo.querySelectorAll('button')].map(text) };
});
async function start(options) {
  const app = await open({ title: true, demo: true, ...calm, ...options });
  await pause(app.page);
  return app;
}
async function go(app, id) {
  await app.press(`#${id}`);
  await pause(app.page);
}
const blank = (page) => page.evaluate(() => document.getElementById('steps').hidden && document.getElementById('level').hidden && !document.querySelector('#main .line').getAttribute('d'));
/** Everything in the designer that a person made or chose. */
const designer = (page) => page.evaluate(() => [
  ...['#main .paper', '#main .line', '#main .fall'].map((s) => document.querySelector(s).getAttribute('d')),
  ...[...document.querySelectorAll('.dot')].map((e) => e.getAttribute('aria-label') + e.style.transform),
  ...[...document.querySelectorAll('#app button')].map((e) => [e.id, e.hidden, e.getAttribute('aria-disabled'), e.getAttribute('aria-checked'), e.getAttribute('aria-pressed'), e.textContent].join()),
  document.getElementById('app').dataset.view, document.getElementById('hint').textContent, document.getElementById('level').textContent,
]);

test('B1, B2: the first Design plays the demo with exactly its words, and three taps lead through it to blank paper, once for each device', async () => {
  const app = await start();
  const { page } = app;
  await go(app, 'play-design');
  for (const step of STEPS) {
    assert.equal(await where(page), 'demo');
    assert.deepEqual(await words(page), { step, buttons: ['Skip', step[2]] });
    assert.equal(await active(page), 'demo-next');
    assert.equal(await page.textContent('#said'), `${step[1]}.`);
    await go(app, 'demo-next');
  }
  assert.deepEqual([await where(page), await blank(page)], ['designer', true]);
  await go(app, 'home');
  await go(app, 'play-design');
  assert.equal(await where(page), 'designer');
  assert.equal(await page.evaluate(() => localStorage.length), 1);
  await page.reload();
  await pause(page);
  await go(app, 'play-design');
  assert.deepEqual([await where(page), app.errors], ['designer', []]);
});

test('B1: where storage throws, it plays once for each time the page loads', async () => {
  const app = await start({ before: (page) => page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('no'); } })) });
  const { page } = app;
  for (let load = 0; load < 2; load++) {
    await go(app, 'play-design');
    assert.equal(await where(page), 'demo');
    await go(app, 'skip-demo');
    assert.equal(await where(page), 'designer');
    await go(app, 'home');
    await go(app, 'play-design');
    assert.equal(await where(page), 'designer');
    await page.reload();
    await pause(page);
  }
  assert.deepEqual(app.errors, []);
});

test('B2: from every step Skip and Escape lead to the designer, and Back to the title with the focus on Design', async () => {
  for (const reducedMotion of ['reduce', 'no-preference']) {
    for (let step = 0; step < 3; step++) {
      for (const [how, to] of [['skip', 'designer'], ['escape', 'designer'], ['back', 'title']]) {
        const app = await start({ reducedMotion });
        const { page } = app;
        await go(app, 'play-design');
        for (let i = 0; i < step; i++) await go(app, 'demo-next');
        if (how === 'skip') await app.press('#skip-demo');
        else if (how === 'escape') await page.keyboard.press('Escape');
        else await page.goBack();
        await pause(page);
        assert.deepEqual([await where(page), await blank(page), await page.innerHTML('#demo-picture'), app.errors], [to, true, '', []], `${how} from step ${step + 1}`);
        if (how === 'back') assert.equal(await active(page), 'play-design');
        else {
          await page.goBack();
          await pause(page);
          assert.equal(await where(page), 'title', 'the designer is one step from the title');
        }
        await page.context().close();
      }
    }
  }
});

test('B2: a double tap counts once, a tap in the middle of an animation counts at once, and a key held down is one press', async () => {
  const app = await start({ reducedMotion: 'no-preference' });
  const { page } = app;
  const twice = async (id) => {
    const { x, y, width, height } = await page.locator(`#${id}`).boundingBox();
    for (let i = 0; i < 2; i++) await page.touchscreen.tap(x + width / 2, y + height / 2);
    await pause(page);
  };
  await twice('play-design');
  for (const [step] of STEPS) {
    assert.equal((await words(page)).step[0], step);
    await twice('demo-next');
  }
  assert.deepEqual([await where(page), await blank(page)], ['designer', true]);

  const keys = await start();
  await keys.page.focus('#play-design');
  await keys.page.keyboard.press('Enter');
  await keys.page.keyboard.down('Enter');
  for (let i = 0; i < 5; i++) await keys.page.keyboard.down('Enter'); // repeats
  await keys.page.keyboard.up('Enter');
  assert.equal((await words(keys.page)).step[0], 'Demo 2 of 3');
  assert.deepEqual([app.errors, keys.errors], [[], []]);
});

test('B3: played from How it works, it leaves the flake, the waiting line, the view and the steps to undo as they were', async () => {
  for (const options of [phone([390, 664]), computer()]) {
    const app = await start(options);
    const { page } = app;
    await go(app, 'play-design');
    await go(app, 'skip-demo');
    await app.cut(DIAMOND);
    await pause(page);
    if (!options.mouse) await go(app, 'zoom');
    await app.drag([[20, 0], [27, 6], [34, 0]]);
    const before = await designer(page);
    assert.ok(before[1], 'a line waits');
    for (const how of ['skip-demo', 'demo-next', 'Escape', 'back']) {
      await go(app, 'home');
      await go(app, 'to-how');
      await go(app, 'play-demo');
      assert.deepEqual((await words(page)).step, STEPS[0]);
      if (how === 'demo-next') for (let i = 0; i < 3; i++) await go(app, how);
      else if (how === 'skip-demo') await go(app, how);
      else if (how === 'Escape') await page.keyboard.press(how);
      else {
        await page.goBack();
        await pause(page);
        assert.deepEqual([await where(page), await active(page)], ['title', 'to-how']);
        await go(app, 'keep-going');
      }
      await pause(page);
      assert.equal(await where(page), 'designer', how);
      assert.deepEqual(await designer(page), before, how);
    }
    for (let i = 0; i < 2; i++) await go(app, 'undo');
    assert.equal(await app.can('undo'), false);
    assert.deepEqual(app.errors, []);
  }
});

test('B4: at every size each step fits, the picture is large and over nothing, and with reduced motion it is still', () => Promise.all(SIZES.map(async ([size, options]) => {
  const app = await start({ ...options, ...calm });
  const { page } = app;
  await go(app, 'play-design');
  for (const [step] of STEPS) {
    const at = `${step} at ${size}`;
    assert.deepEqual(await faults(page), [], at);
    const { over, share, drawn } = await page.evaluate(() => {
      const box = (e) => e.getBoundingClientRect();
      const picture = document.getElementById('demo-picture');
      const paper = box(picture.querySelector('.page rect, .cone, .paper'));
      const others = [...document.querySelectorAll('#demo .top p, #demo .top button, #demo-note, #demo-next')].map((e) => {
        const range = document.createRange();
        range.selectNodeContents(e);
        return e.matches('button') ? box(e) : box(range);
      });
      return {
        over: others.some((o) => Math.min(o.right, paper.right) > Math.max(o.left, paper.left) && Math.min(o.bottom, paper.bottom) > Math.max(o.top, paper.top))
          || paper.left < 0 || paper.top < 0 || paper.right > innerWidth || paper.bottom > innerHeight,
        share: Math.max(paper.width / picture.clientWidth, paper.height / picture.clientHeight),
        drawn: Math.max(paper.width, paper.height),
      };
    });
    assert.equal(over, false, at);
    assert.ok(share > 0.6 && drawn > 200, `${at}: ${share}, ${drawn}`);
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0, at);
    const first = await page.screenshot();
    await page.waitForTimeout(1000);
    assert.ok(first.equals(await page.screenshot()), at);
    await go(app, 'demo-next');
  }
})));

test('B4: with motion nothing leaves the screen on the way, and each step comes to its last picture', () => Promise.all(SIZES.map(async ([size, options]) => {
  const app = await start({ ...options, reducedMotion: 'no-preference' });
  const { page } = app;
  await go(app, 'play-design');
  for (const last of ['.cone', '.page']) {
    await app.press('#demo-next');
    const out = await page.evaluate((wanted) => new Promise((done) => {
      const began = performance.now();
      let worst = 0;
      const look = () => {
        for (const e of document.querySelectorAll('#demo-picture :is(.sections path, .cone, .paper)')) {
          const m = e.getScreenCTM();
          const places = e.getAttribute('d').match(/-?[\d.]+/g).map(Number);
          for (let i = 0; i < places.length; i += 2) {
            const { x, y } = new DOMPoint(places[i], places[i + 1]).matrixTransform(m);
            worst = Math.max(worst, -x, -y, x - innerWidth, y - innerHeight);
          }
        }
        if (performance.now() - began < 3400) requestAnimationFrame(look);
        else done([Math.ceil(worst), Boolean(document.querySelector(`#demo-picture ${wanted}`))]);
      };
      look();
    }), last);
    assert.deepEqual(out, [0, true], `${last} at ${size}`);
  }
})));

test('B4: How it works fits with Play the demo beside Start designing, and Start designing goes straight to the paper', () => Promise.all(SIZES.map(async ([size, options]) => {
  const app = await start({ ...options, ...calm });
  await go(app, 'to-how');
  assert.deepEqual((await faults(app.page)).filter((fault) => fault !== 'the page scrolls'), [], String(size));
  const [demo, design] = await Promise.all(['play-demo', 'start'].map((id) => app.page.locator(`#${id}`).boundingBox()));
  assert.ok(demo.y === design.y && demo.x < design.x, String(size));
  await go(app, 'start');
  assert.equal(await where(app.page), 'designer');
})));

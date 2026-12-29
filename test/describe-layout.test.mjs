// How the screens of Describe look at every size, and how they are used by keyboard and heard. The numbers are the criteria of
// `changes/007-describe-your-flake/spec.md`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAMOND, open } from './browser.mjs';
import { KEY, errorOf } from './claude.mjs';
import { answers, beta, refuses, saved } from './describing.mjs';
import { COMPUTERS, DESIGN, PHONES, active, back, computer, contrast, faults, isTitle, phone, press, tabTo, where } from './screen.mjs';

const SIDEWAYS = [844, 340];
const SIZES = [...[...PHONES, SIDEWAYS].map((size) => [size, phone(size)]), ...COMPUTERS.map((size) => [size, computer(size)])];

/**
 * What is wrong with a screen as it stands. It may scroll down, so each control is brought into view first, and must then be
 * whole, take a press, and be large enough. `large`: the letters are twice their size.
 */
const problems = (page, id, large = false) => page.evaluate(([name, twice]) => {
  const root = document.getElementById(name);
  const found = [];
  const shown = (e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible' && !e.closest('[hidden]');
  if (twice) {
    const sizes = [...root.querySelectorAll('*')].map((e) => [e, parseFloat(getComputedStyle(e).fontSize)]);
    for (const [e, size] of sizes) if (e.style) e.style.fontSize = `${2 * size}px`;
  }
  if (root.scrollWidth > root.clientWidth || document.documentElement.scrollWidth > innerWidth) found.push('it scrolls sideways');
  if (document.documentElement.scrollHeight > innerHeight) found.push('the page scrolls');
  const words = (e) => { const range = document.createRange(); range.selectNodeContents(e); return range.getBoundingClientRect(); };
  const called = (e) => e.id || e.value || e.textContent.trim().slice(0, 30);
  for (const e of [...root.querySelectorAll('button, a, input, textarea')].filter(shown)) {
    e.scrollIntoView({ block: 'center' });
    if (e.scrollWidth > e.clientWidth + 1 && e.matches('button')) found.push(`${called(e)} is clipped`);
    for (const b of e.getClientRects()) {
      if (b.left < 0 || b.right > innerWidth + 0.5) found.push(`${called(e)} is off the side`);
      if (b.height <= innerHeight && (b.top < -0.5 || b.bottom > innerHeight + 0.5)) found.push(`${called(e)} cannot be brought into view`);
      // Where a press lands on it, up and down and from side to side, through its middle.
      const [x, y] = [b.left + b.width / 2, Math.min(Math.max(b.top + b.height / 2, 1), innerHeight - 1)];
      const takes = (px, py) => { const at = document.elementFromPoint(px, py); return at === e || e.contains(at); };
      if (!takes(x, y)) { found.push(`${called(e)} is covered by ${document.elementFromPoint(x, y)?.id}`); continue; }
      let [wide, high] = [0, 0];
      for (let k = -40; k <= 40; k += 0.5) { wide += takes(x + k, y) / 2; high += takes(x, y + k) / 2; }
      if (wide < 44 || high < 44) found.push(`${called(e)} takes a press on ${wide} by ${high}`);
    }
  }
  root.scrollTop = 0;
  const all = [...root.querySelectorAll('h2, p, li, label, button, input, textarea, #flakes svg, #flakes b, #flakes span, #wait svg')].filter(shown)
    .map((e) => ({ e, name: called(e) || e.parentNode.textContent.trim(), b: (e.matches('h2, p, li, label, b, span') ? words(e) : e.getBoundingClientRect()) })).filter(({ b }) => b.width);
  all.forEach(({ e, name: one, b }, i) => {
    if (b.left < -0.5 || b.right > innerWidth + 0.5) found.push(`${one} goes past the side`);
    for (const { e: other, name: two, b: o } of all.slice(i + 1)) {
      if (e.contains(other) || (e.matches('#styles *') && other.matches('#styles *'))) continue; // the styles share their edges
      if (Math.min(b.right, o.right) - Math.max(b.left, o.left) > 0.5 && Math.min(b.bottom, o.bottom) - Math.max(b.top, o.top) > 0.5) found.push(`${one} overlaps ${two}`);
    }
  });
  return found;
}, [id, large]);

/** Go through every screen and state, and call `look(state, id of the screen)` at each. */
async function through(app, look) {
  const { page } = app;
  await app.go('#describe-title');
  await look('the key', 'key');
  await app.go('#continue');
  await look('no key', 'key');
  await app.go('#to-get-key');
  await look('how to get a key', 'get-key');
  await app.go('#close-get-key');
  await page.fill('#key-field', KEY);
  await app.go('#continue');
  await look('the description', 'describe');
  await page.fill('#words', 'A cat on a scarf. '.repeat(15).slice(0, 262));
  await look('too long', 'describe');
  await page.fill('#words', 'A cat on a scarf. '.repeat(11).slice(0, 190));
  await look('a few left', 'describe');
  app.reply = refuses(402, errorOf('billing_error'));
  await app.go('#design-it');
  await page.waitForSelector('#describe-message:not(:empty)');
  await look('a message', 'describe');
  const answer = app.hold(answers(saved[3].answer));
  await app.go('#design-it');
  await look('the wait', 'describe');
  answer();
  const flakes = await page.evaluate(() => (matchMedia('(min-width: 1000px) and (min-height: 600px)').matches ? 'describe' : 'pick'));
  await page.waitForSelector('#flakes button', { timeout: 60000 });
  const boxes = () => page.evaluate(() => [...document.querySelectorAll('#flakes > div')].map((e) => { const { x, y, width, height } = e.getBoundingClientRect(); return [x, y, width, height].map(Math.round).join(); }));
  const early = await boxes();
  await app.ready();
  assert.deepEqual(await boxes(), early, 'nothing moves when a flake comes');
  await look('the flakes', flakes);
  if (flakes === 'pick') {
    await app.go('#close-pick');
    await look('See your flakes', 'describe');
    await app.go('#see-flakes');
  }
}

for (const [size, options] of SIZES) {
  test(`3, 4, 27: at ${size.join(' by ')} everything of Describe can be reached, nothing overlaps, and the flakes are large`, async () => {
    const app = await beta(options);
    const { page } = app;
    await page.waitForTimeout(300);
    assert.deepEqual(await faults(page), [], 'the title');
    const title = await page.evaluate(() => {
      const [stand, flake, design, describe] = ['#stand', '#picture', '#play-design', '#describe-title'].map((name) => document.querySelector(name).getBoundingClientRect());
      return { high: Math.min(stand.height, flake.height), under: describe.top >= design.bottom, scrolls: document.getElementById('title').scrollHeight > innerHeight };
    });
    assert.ok(title.under && !title.scrolls && title.high >= (size === SIDEWAYS ? 150 : 200), JSON.stringify(title));
    await through(app, async (state, id) => assert.deepEqual(await problems(page, id), [], state));
    const across = await page.evaluate(() => [...document.querySelectorAll('#flakes button .outline')].map((e) => { const { width, height } = e.getBoundingClientRect(); return Math.max(width, height); }));
    assert.ok(across.length >= 3 && Math.min(...across) >= 110, `${across}`);

    // The words and flakes stay when the window turns, or grows to a computer's and back.
    const [names, words] = [await app.names(), await page.inputValue('#words')];
    for (const [width, height] of [[...size].reverse(), [1280, 720], [390, 664], size]) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(80);
      assert.deepEqual([await app.names(), await page.inputValue('#words'), app.asked.length], [names, words, 2]);
      assert.ok(await page.isVisible('#flakes button'), `${width} by ${height}`);
    }

    // In the designer, before and after a cut.
    await app.go('#flakes button');
    await page.waitForTimeout(350);
    assert.deepEqual(await faults(page), [], 'a flake just picked');
    if (await page.isVisible('#show-triangle')) {
      await app.go('#show-triangle');
      assert.deepEqual(await faults(page), [], 'the same, folded');
    }
    const places = [];
    for (const with_ of [true, false]) {
      const one = with_ ? await beta({ ...options, title: false }) : await open({ ...options, title: false });
      const rect = () => one.page.evaluate(() => { const { x, y, width, height } = document.getElementById('area').getBoundingClientRect(); return [x, y, width, height]; });
      assert.equal(await one.page.isVisible('#describe-here'), with_);
      const blank = await rect();
      assert.deepEqual(await faults(one.page), []);
      await one.cut(DIAMOND);
      assert.deepEqual(await rect(), blank);
      places.push(blank);
    }
    assert.deepEqual(places[0], places[1], 'the drawing area has its place with and without the flag');
    assert.deepEqual(app.faults(), []);
  });
}

test('27: with letters twice their size everything can still be read and pressed, by scrolling down only', () => Promise.all(SIZES.map(async ([size, options]) => {
  // One state at a time, each on a page of its own, since the letters stay large.
  const app = await beta(options);
  const { page } = app;
  await through(app, async (state, id) => {
    const found = await problems(page, id, true);
    assert.deepEqual(found, [], `${size}: ${state}`);
    await page.evaluate((name) => { for (const e of document.getElementById(name).querySelectorAll('*')) if (e.style) e.style.fontSize = ''; }, id);
  });
})));

test('3: Describe is not on the title with a flake on the paper, and is there again after starting over', async () => {
  const app = await beta({ title: false });
  const { page } = app;
  await app.cut(DIAMOND);
  await app.go('#home');
  assert.deepEqual([await app.shows('keep-going'), await app.shows('describe-title')], [true, false]);
  await page.waitForTimeout(350);
  await app.newFlake('start-over');
  await page.waitForTimeout(350);
  assert.ok(await app.shows('describe-title'));
});

test('27: words, edges and the focus ring stand out against the darkest and lightest of what is behind them', async () => {
  for (const [, options] of [SIZES[0], SIZES.at(-1)]) {
    const app = await beta(options);
    await through(app, async (state, id) => {
      const seen = await app.page.evaluate((name) => {
        const rgb = (text) => text.match(/[\d.]+/g).map(Number);
        const clear = (color) => rgb(color).length === 4 && rgb(color)[3] === 0;
        const behind = (e) => { for (let at = e; at && at.id !== name; at = at.parentNode) if (!clear(getComputedStyle(at).backgroundColor)) return [rgb(getComputedStyle(at).backgroundColor)]; return [[179, 207, 227], [237, 244, 249]]; };
        const shown = [...document.querySelectorAll(`#${name} *`)].filter((e) => e.getClientRects().length && !e.closest('svg'));
        const text = shown.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())).concat(shown.filter((e) => e.value && e.matches('textarea, input')));
        return {
          text: text.filter((e) => e.getAttribute('aria-disabled') !== 'true').map((e) => [e.textContent.trim().slice(0, 30), rgb(getComputedStyle(e).color), behind(e)]),
          edges: shown.filter((e) => e.matches('button, input, textarea') && !clear(getComputedStyle(e).borderTopColor) && getComputedStyle(e).borderTopStyle !== 'none' && parseFloat(getComputedStyle(e).borderTopWidth))
            .map((e) => [e.id || e.value, rgb(getComputedStyle(e).borderTopColor), behind(e.parentNode)]),
        };
      }, id);
      assert.ok(seen.text.length > 4 && seen.edges.length);
      for (const [what, color, all] of seen.text) for (const b of all) assert.ok(contrast(color, b) >= 4.5, `${state}: "${what}" is ${contrast(color, b).toFixed(2)}`);
      for (const [what, color, all] of seen.edges) for (const b of all) assert.ok(contrast(color, b) >= 3, `${state}: the edge of ${what} is ${contrast(color, b).toFixed(2)}`);
    });
    const ring = await app.page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--focus').trim());
    const [r, g, b] = ring.match(/\w\w/g).map((two) => parseInt(two, 16));
    for (const at of [[179, 207, 227], [237, 244, 249], [255, 255, 255]]) assert.ok(contrast([r, g, b], at) >= 3, `the ring, ${ring}`);
  }
});

test('27: with reduced motion nothing moves, and otherwise only the flake of the wait and the flakes that come', async () => {
  for (const reducedMotion of ['reduce', 'no-preference']) {
    const app = await beta({ reducedMotion });
    await through(app, async (state, id) => {
      const moving = await app.page.evaluate((name) => document.getAnimations().filter(({ effect }) => document.getElementById(name).contains(effect.target)).map(({ animationName }) => animationName), id);
      assert.deepEqual([...new Set(moving)].filter((name) => name !== 'come'), state === 'the wait' && reducedMotion !== 'reduce' ? ['sway'] : [], state);
      if (reducedMotion === 'reduce') assert.deepEqual(moving, [], state);
    });
  }
});

test('24: names and a sentence of 500 characters, with HTML in them, are shown as they are, cut short, and break nothing', async () => {
  const evil = '<img src=x onerror="window.bad=1"><script>window.bad=1</script>';
  for (const text of [evil + 'x'.repeat(500), 'W'.repeat(500)]) {
    await Promise.all([SIZES[1], SIZES[5], SIZES.at(-1)].map(async ([size, options]) => {
      const app = await beta(options);
      const { page } = app;
      const answer = structuredClone(saved[3].answer);
      for (const picture of answer.pictures) picture.name = text;
      app.reply = answers({ ...answer, left_out: text });
      await app.describe();
      const seen = await page.evaluate(() => ({ left: document.getElementById('left-out').textContent, names: [...document.querySelectorAll('#flakes span')].map((e) => e.textContent), bad: window.bad, put: document.querySelectorAll('#choices :is(img, script)').length }));
      assert.deepEqual([seen.bad, seen.put], [undefined, 0]);
      assert.ok(seen.left.length > 100 && seen.left.length <= 160 && text.startsWith(seen.left.replace(/…$/, '').trim()), seen.left);
      assert.ok(seen.names.length >= 3 && seen.names.every((name) => name.length <= 30), `${seen.names}`);
      assert.deepEqual(await problems(page, await app.shows('pick') ? 'pick' : 'describe'), [], `${size}`);
      assert.deepEqual(app.errors, []);
    }));
  }
});

test('with the keyboard of a phone up, the key and the description end above it, and every control can still be reached', async () => {
  // Chromium has no such keyboard here, so what the browser tells of it is put in its place.
  const app = await beta({ before: (page) => page.addInitScript(() => {
    const seen = Object.assign(new EventTarget(), { height: innerHeight, width: innerWidth, scale: 1, offsetTop: 0, offsetLeft: 0 });
    Object.defineProperty(window, 'visualViewport', { value: seen, configurable: true });
    window.keyboard = (height, offsetTop = 0) => { Object.assign(seen, { height, offsetTop }); seen.dispatchEvent(new Event('resize')); };
  }) });
  const { page } = app;
  const fits = async (id, field, ids) => {
    await app.go(`#${field}`);
    await page.evaluate(() => window.keyboard(330, 20));
    const box = await page.locator(`#${id}`).boundingBox();
    assert.deepEqual([box.y, box.height], [20, 330], id);
    for (const one of ids) {
      const { top, bottom } = await page.evaluate((name) => { const e = document.getElementById(name); e.scrollIntoView({ block: 'nearest' }); return e.getBoundingClientRect().toJSON(); }, one);
      assert.ok(top >= 20 && bottom <= 350, `${one} is at ${top} to ${bottom}`);
    }
    assert.equal(await active(page), field);
    await page.evaluate(() => window.keyboard(innerHeight));
    assert.equal((await page.locator(`#${id}`).boundingBox()).height, 664);
  };
  await app.go('#describe-title');
  await fits('key', 'key-field', ['key-field', 'continue', 'to-get-key', 'design-myself', 'close-key']);
  await page.fill('#key-field', KEY);
  await app.go('#continue');
  await fits('describe', 'words', ['words', 'design-it', 'close-describe', 'describe-privacy']);
  for (const id of ['key-field', 'words']) assert.ok(await page.evaluate((name) => parseFloat(getComputedStyle(document.getElementById(name)).fontSize), id) >= 16, 'so that an iPhone does not zoom in');
});

test('26: by keyboard alone from the title to a picked flake, with the focus always seen, and each thing heard once', async () => {
  for (const options of [{}, computer()]) {
    const app = await beta({ ...options, before: (page) => page.addInitScript(() => {
      window.heard = [];
      addEventListener('DOMContentLoaded', () => new MutationObserver(() => { const { textContent } = document.getElementById('said'); if (textContent) window.heard.push(textContent); }).observe(document.getElementById('said'), { childList: true, characterData: true, subtree: true }));
    }) });
    const { page } = app;
    const enter = async () => { await page.waitForTimeout(350); await page.keyboard.press('Enter'); };
    const heard = async () => { await page.waitForTimeout(80); return page.evaluate(() => window.heard.splice(0)); };
    const tree = async () => (await app.cdp.send('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored).map((n) => ({ role: n.role?.value, name: n.name?.value ?? '', description: n.description?.value ?? '' }));
    const button = (nodes, name) => nodes.filter((n) => n.role === 'button' && n.name.startsWith(name)).map((n) => [n.name, n.description]);

    assert.deepEqual(button(await tree(), 'Describe'), [['Describe, beta', 'Needs a Claude API key']]);
    await tabTo(page, 'describe-title');
    await enter();
    assert.equal(await active(page), 'key-title');
    const key = await tree();
    assert.ok(key.some(({ role, name }) => role === 'dialog' && name === 'Add your Claude key') && key.some(({ role, name }) => role === 'textbox' && name === 'Claude API key'));
    // How to get a key and Privacy, there and back.
    for (const [id, screen, at] of [['to-get-key', 'get-key', 'get-key-title'], ['key-privacy', 'privacy', 'about-describe']]) {
      await tabTo(page, id);
      await enter();
      assert.deepEqual([await app.shows(screen), await active(page)], [true, at]);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(100);
      assert.deepEqual([await app.shows(screen), await active(page)], [false, id]);
    }
    await tabTo(page, 'key-field', 'Shift+Tab');
    await page.keyboard.type(KEY);
    await enter();
    assert.equal(await active(page), 'describe-heading');
    assert.ok((await tree()).some(({ role, name }) => role === 'textbox' && name === 'What is your flake about?'));
    await tabTo(page, 'words');
    await page.keyboard.type('Our dog');
    await tabTo(page, 'Natural');
    await press(page, 'ArrowLeft', 'ArrowRight');
    assert.equal(await active(page), 'Natural');
    await heard();

    const late = app.hold();
    await tabTo(page, 'design-it');
    await enter();
    assert.deepEqual([await active(page), await heard()], ['stop-asking', ['Claude is drawing your pictures. This can take a minute.']]);
    await enter();
    assert.deepEqual([await active(page), await app.shows('stop-asking')], ['design-it', false]);
    late();
    app.reply = answers(saved[3].answer);
    await enter();
    await app.ready();
    await page.waitForTimeout(200);
    assert.equal(await active(page), 'pick-title');
    const said = (await heard()).at(-1);
    const count = (await app.names()).length;
    const all = `Claude is drawing your pictures. This can take a minute. Fitting them into flakes. ${count} flakes. Pick one. ${saved[3].answer.left_out}`;
    assert.ok(all.endsWith(said) && said.endsWith(saved[3].answer.left_out), said);
    const names = await app.names();
    const flakes = await tree();
    for (const name of names) assert.equal(flakes.filter((n) => n.role === 'button' && n.name === name).length, 1);
    assert.deepEqual(flakes.filter(({ role }) => role === 'radio').map(({ name }) => name), ['Geometric', 'Natural', 'Crystal']);
    await tabTo(page, 'Natural', options.mouse ? 'Shift+Tab' : 'Tab');
    await press(page, 'ArrowRight');
    await app.ready();
    assert.equal(await active(page), 'Crystal');
    await press(page, 'ArrowLeft');
    await tabTo(page, names[1]);
    await heard();
    await enter();
    await page.waitForTimeout(200);
    assert.deepEqual([await where(page), await active(page)], [DESIGN, 'stage']);
    const picked = await heard();
    assert.match(picked.at(-1), new RegExp(`^${names[1].split(':')[0]}, \\d+ cuts?$`));
    assert.equal(picked.length, 1);
    // The choices again, and every screen closed by keys.
    await tabTo(page, 'pick-another');
    await enter();
    assert.equal(await active(page), 'pick-title');
    for (let i = options.mouse ? 1 : 2; i; i--) {
      await page.keyboard.press('Escape');
      await page.waitForTimeout(150);
    }
    assert.deepEqual([await where(page), await active(page), app.errors], [DESIGN, 'pick-another', []]);
    // By Undo there is nothing to take back, and from blank paper Describe leads here too.
    await back(page);
    assert.ok(await isTitle(page));
  }
});

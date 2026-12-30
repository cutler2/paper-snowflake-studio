// How the screens of Describe look at every size, and how they are used by keyboard and heard. The numbers are the criteria of
// `changes/010-bring-your-ai/spec.md`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAMOND } from './browser.mjs';
import { BEACH, beta } from './describing.mjs';
import { DESIGN, active, back, computer, contrast, faults, isTitle, phone, press, tabTo, where } from './screen.mjs';

const SIDEWAYS = [844, 340];
const SIZES = [...[[320, 568], [360, 640], [390, 664], [430, 932], SIDEWAYS].map((size) => [size, phone(size)]), ...[[1000, 600], [1280, 720]].map((size) => [size, computer(size)])];
// Two pictures with one name, names in two lines, a sentence from the AI, and more pictures than fit on any screen.
const ANSWER = { ...BEACH.answer, pictures: [...BEACH.answer.pictures, ...BEACH.answer.pictures.slice(0, 2)], left_out: BEACH.answer.left_out || 'We could not draw the name of your dog.' };
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1'; // which has one more line than the others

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
    if (e.scrollWidth > e.clientWidth + 1 && e.matches('button:not(#row-1)')) found.push(`${called(e)} is clipped`);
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
  const all = [...root.querySelectorAll('h2, h3, p, li, label, button, a, textarea, #flakes svg, #flakes b, #flakes span, #tiles svg, #tiles span')].filter(shown)
    .map((e) => ({ e, name: called(e) || e.parentNode.textContent.trim(), b: (e.matches('h2, h3:not(:has(#row-1:not([hidden]))), p, li, label, a, b, span') ? words(e) : e.getBoundingClientRect()) })).filter(({ b }) => b.width);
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
  const wide = await page.evaluate(() => matchMedia('(min-width: 1000px) and (min-height: 600px)').matches);
  await app.go('#describe-title');
  await look('step 1', 'describe');
  await page.fill('#words', 'A cat on a scarf. '.repeat(15).slice(0, 262));
  await look('too long', 'describe');
  await page.fill('#words', 'A cat on a scarf. '.repeat(11).slice(0, 190));
  await look('a few left', 'describe');
  await page.fill('#words', '');
  await app.go('#copy');
  await look('a message in step 1', 'describe');
  await app.request('Something nice about our summer at the lake house');
  await look('step 2', 'describe');
  await app.paste('nothing');
  await app.go('#no-code');
  await page.evaluate(() => { navigator.clipboard.readText = () => Promise.reject(new Error('no')); });
  const box = async () => { await page.evaluate(() => { document.getElementById('paste-message').textContent = "There's no drawing in that. Copy the whole answer and paste it again."; }); };
  await box();
  await look('a problem, the help and the box', 'describe');
  await page.evaluate(() => { delete navigator.clipboard.readText; navigator.clipboard.readText = async () => window.clip.text; });
  await app.paste(ANSWER);
  await look('the pictures', wide ? 'describe' : 'pictures');
  await app.go('#make');
  for (const style of ['crystal', 'geometric', 'natural']) {
    await app.go(`#styles [value=${style}]`);
    await app.ready();
    await look(`the ${style} flakes`, wide ? 'describe' : 'pick');
  }
}

for (const [size, options] of SIZES) {
  test(`23: at ${size.join(' by ')} everything of Describe can be reached, nothing overlaps, and the pictures and flakes are large`, async () => {
    const app = await beta({ ...options, ...(!options.mouse && { userAgent: IPHONE }) });
    const { page } = app;
    await page.waitForTimeout(300);
    assert.deepEqual(await faults(page), [], 'the title');
    await through(app, async (state, id) => assert.deepEqual(await problems(page, id), [], state));
    const across = (name) => page.evaluate((what) => [...document.querySelectorAll(what)].map((e) => { const { width, height } = e.getBoundingClientRect(); return Math.max(width, height); }), name);
    for (const style of ['crystal', 'geometric', 'natural']) {
      await app.go(`#styles [value=${style}]`);
      const flakes = await across('#flakes .outline');
      assert.ok(flakes.length && Math.min(...flakes) >= 110, `${style}: ${flakes}`);
    }
    if (size === SIDEWAYS) assert.ok(await page.evaluate(() => getComputedStyle(document.getElementById('flakes')).gridTemplateColumns.split(' ').length >= 3), 'rows of at least three');
    await app.go('#change-pictures');
    await page.waitForTimeout(100);
    const pictures = await across('#tiles path');
    assert.ok(pictures.length === ANSWER.pictures.length && Math.min(...pictures) >= 110, `${pictures}`);
    await app.go('#make');
    // In the designer, before and after a cut.
    await app.go('#flakes button');
    await page.waitForTimeout(350);
    assert.deepEqual(await faults(page), [], 'a flake just picked');
    const one = await beta({ ...options, title: false });
    const rect = () => one.page.evaluate(() => { const { x, y, width, height } = document.getElementById('area').getBoundingClientRect(); return [x, y, width, height].map(Math.round); });
    assert.ok(await one.page.isVisible('#describe-here'));
    const blank = await rect();
    assert.deepEqual(await faults(one.page), []);
    await one.cut(DIAMOND);
    assert.deepEqual(await rect(), blank, 'the paper stays where it is when Describe leaves');
    assert.deepEqual([app.errors, one.errors], [[], []]);
  });
}

test('23: with letters twice their size everything can still be read and pressed, by scrolling down only', async () => {
  for (const [size, options] of SIZES) {
    // The letters are made large for one state at a time.
    const app = await beta({ ...options, ...(!options.mouse && { userAgent: IPHONE }) });
    const { page } = app;
    await through(app, async (state, id) => {
      assert.deepEqual(await problems(page, id, true), [], `${size}: ${state}`);
      await page.evaluate((name) => { for (const e of document.getElementById(name).querySelectorAll('*')) if (e.style) e.style.fontSize = ''; }, id);
    });
    await app.context.close();
  }
});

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

test('23: words, edges and the focus ring stand out against the darkest and lightest of what is behind them', async () => {
  for (const [, options] of [SIZES[0], SIZES.at(-1)]) {
    const app = await beta(options);
    await through(app, async (state, id) => {
      const seen = await app.page.evaluate((name) => {
        const rgb = (text) => text.match(/[\d.]+/g).map(Number);
        const clear = (color) => rgb(color).length === 4 && rgb(color)[3] === 0;
        const behind = (e) => { for (let at = e; at && at.id !== name; at = at.parentNode) if (!clear(getComputedStyle(at).backgroundColor)) return [rgb(getComputedStyle(at).backgroundColor)]; return [[179, 207, 227], [237, 244, 249]]; };
        const shown = [...document.querySelectorAll(`#${name} *`)].filter((e) => e.getClientRects().length && !e.closest('svg'));
        const text = shown.filter((e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())).concat(shown.filter((e) => e.value && e.matches('textarea')));
        return {
          text: text.filter((e) => e.getAttribute('aria-disabled') !== 'true').map((e) => [e.textContent.trim().slice(0, 30), rgb(getComputedStyle(e).color), behind(e)]),
          edges: shown.filter((e) => e.matches('button, #field, #paste-box, #tell a, #apps a') && !clear(getComputedStyle(e).borderTopColor) && getComputedStyle(e).borderTopStyle !== 'none' && parseFloat(getComputedStyle(e).borderTopWidth))
            .map((e) => [e.id || e.value, rgb(getComputedStyle(e).borderTopColor), behind(e.parentNode)]),
        };
      }, id);
      assert.ok(seen.text.length > 4 && seen.edges.length);
      const tick = await app.page.evaluate(() => { const e = document.querySelector('#tiles [aria-pressed="true"]'); return e && [getComputedStyle(e, '::after').backgroundColor, getComputedStyle(e).backgroundColor].map((color) => color.match(/\d+/g).map(Number)); });
      if (state === 'the pictures') assert.ok(contrast(...tick) >= 3 && contrast(tick[0], [255, 255, 255]) >= 3, 'the tick');
      for (const [what, color, all] of seen.text) for (const b of all) assert.ok(contrast(color, b) >= 4.5, `${state}: "${what}" is ${contrast(color, b).toFixed(2)}`);
      for (const [what, color, all] of seen.edges) for (const b of all) assert.ok(contrast(color, b) >= 3, `${state}: the edge of ${what} is ${contrast(color, b).toFixed(2)}`);
    });
    const ring = await app.page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--focus').trim());
    const [r, g, b] = ring.match(/\w\w/g).map((two) => parseInt(two, 16));
    for (const at of [[179, 207, 227], [237, 244, 249], [255, 255, 255]]) assert.ok(contrast([r, g, b], at) >= 3, `the ring, ${ring}`);
  }
});

test('23: with reduced motion nothing moves, and otherwise only the flakes that come', async () => {
  for (const reducedMotion of ['reduce', 'no-preference']) {
    const app = await beta({ reducedMotion });
    await through(app, async (state, id) => {
      const moving = await app.page.evaluate((name) => document.getAnimations().filter(({ effect }) => document.getElementById(name).contains(effect.target)).map(({ animationName }) => animationName), id);
      assert.deepEqual([...new Set(moving)].filter((name) => name !== 'come'), [], state);
      if (reducedMotion === 'reduce') assert.deepEqual(moving, [], state);
    });
  }
});

test('8, 23: long names and a long sentence are cut short, and break nothing', async () => {
  await Promise.all([SIZES[0], SIZES[4], SIZES.at(-1)].map(async ([size, options]) => {
    const app = await beta(options);
    const { page } = app;
    const long = 'W'.repeat(500);
    await app.request();
    await app.paste({ ...ANSWER, pictures: ANSWER.pictures.map((picture) => ({ ...picture, name: long })), left_out: long });
    assert.deepEqual(await problems(page, await app.shows('pictures') ? 'pictures' : 'describe'), [], `${size}`);
    await app.go('#make');
    await page.waitForSelector('#flakes button', { timeout: 60_000 });
    assert.ok((await app.names()).every((name) => name.split(': ')[1].length === 30));
    assert.deepEqual([await problems(page, await app.shows('pick') ? 'pick' : 'describe'), app.errors], [[], []], `${size}`);
  }));
});

test('with the keyboard of a phone up, the steps end above it, and every control can still be reached', async () => {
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
    // An iPhone lays see-through buttons over the strip between the screen and the keyboard. The designer must not show there.
    const strip = () => page.screenshot({ clip: { x: 0, y: 350, width: 390, height: 664 - 350 } });
    const before = await strip();
    await page.evaluate(() => { document.getElementById('app').style.visibility = 'hidden'; });
    assert.ok(before.equals(await strip()), 'nothing of the designer shows under the screen');
    await page.evaluate(() => { document.getElementById('app').style.visibility = ''; });
    if (field === 'words') {
      const copy = await page.locator('#copy').boundingBox();
      assert.ok(copy.y + copy.height <= 350, 'Copy the request is not cut off');
    }
    for (const one of ids) {
      const { top, bottom } = await page.evaluate((name) => { const e = document.getElementById(name); e.scrollIntoView({ block: 'nearest' }); return e.getBoundingClientRect().toJSON(); }, one);
      assert.ok(top >= 20 && bottom <= 350.5, `${one} is at ${top} to ${bottom}`);
    }
    assert.equal(await active(page), field);
    await page.evaluate(() => window.keyboard(innerHeight));
    assert.equal((await page.locator(`#${id}`).boundingBox()).height, 664);
  };
  await app.go('#describe-title');
  await fits('describe', 'words', ['words', 'copy', 'close-describe', 'describe-privacy']);
  // On its side there is only room for the description.
  await page.setViewportSize({ width: 844, height: 340 });
  await page.evaluate(() => { document.getElementById('describe').scrollTop = 0; window.keyboard(150); });
  const field = await page.locator('#words').boundingBox();
  assert.ok(field.y >= 0 && field.y + field.height <= 150.5, `the description is at ${field.y}`);
  await page.setViewportSize({ width: 390, height: 664 });
  await page.evaluate(() => window.keyboard(innerHeight));
  await app.request();
  await page.evaluate(() => { navigator.clipboard.readText = () => Promise.reject(new Error('no')); });
  await app.go('#row-3');
  await app.go('#paste');
  await fits('describe', 'paste-box', ['paste-box', 'paste', 'row-1', 'close-describe', 'describe-privacy']);
  for (const id of ['paste-box', 'words']) assert.ok(await page.evaluate((name) => parseFloat(getComputedStyle(document.getElementById(name)).fontSize), id) >= 16, 'so that an iPhone does not zoom in');
});

test('22: by keyboard alone from the title to a picked flake, with the focus always seen, and each thing heard once', async () => {
  for (const options of [{}, computer()]) {
    const app = await beta(options);
    const { page } = app;
    const wide = Boolean(options.mouse);
    const enter = async () => { await page.waitForTimeout(350); await page.keyboard.press('Enter'); await page.waitForTimeout(60); };
    const tree = async () => (await app.cdp.send('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored).map((n) => ({ role: n.role?.value, name: n.name?.value ?? '', description: n.description?.value ?? '', pressed: n.properties?.find((p) => p.name === 'pressed')?.value.value }));
    const named = (nodes, role) => nodes.filter((n) => n.role === role).map(({ name }) => name);

    await tabTo(page, 'describe-title');
    await enter();
    assert.equal(await active(page), 'describe-heading');
    const first = await tree();
    assert.ok(named(first, 'dialog').includes('Describe your snowflake') && named(first, 'textbox').includes('1 What is your flake about?'));
    assert.ok(named(first, 'heading').includes('2 Open your AI app'));
    // Privacy, there and back.
    await tabTo(page, 'describe-privacy');
    await enter();
    assert.deepEqual([await app.shows('privacy'), await active(page)], [true, 'about-describe']);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    assert.deepEqual([await app.shows('privacy'), await active(page)], [false, 'describe-privacy']);
    await tabTo(page, 'words', 'Shift+Tab');
    await page.keyboard.type(BEACH.words);
    await tabTo(page, 'copy');
    await app.heard();
    await enter();
    assert.deepEqual([await active(page), await app.heard()], ['title-2', ['Copied.']]);
    await tabTo(page, 'row-1', 'Shift+Tab');
    await enter();
    assert.equal(await active(page), 'title-1');
    await tabTo(page, 'row-2');
    await enter();
    assert.equal(await active(page), 'title-2');
    assert.ok(named(await tree(), 'button').includes(`Step 1, change: ${BEACH.words}`));
    await tabTo(page, 'ChatGPT');
    await tabTo(page, 'row-3');
    await enter();
    assert.equal(await active(page), 'title-3');
    await tabTo(page, 'paste-box');
    await press(page, 'Tab');
    assert.equal(await active(page), 'paste');
    await page.evaluate((text) => { window.clip.text = text; }, JSON.stringify(ANSWER));
    await enter();
    await page.waitForTimeout(100);
    assert.deepEqual([await active(page), await app.heard()], ['pictures-title', []]);
    const tiles = (await tree()).filter(({ role, pressed }) => role === 'button' && pressed !== undefined);
    assert.deepEqual(tiles.map(({ name, pressed }) => [name, String(pressed) === 'true']), await app.tiles());
    assert.ok(tiles.some(({ name }) => /, 2 of 2$/.test(name)));
    await tabTo(page, 'make');
    await enter();
    assert.equal(await active(page), 'pick-title');
    await app.ready();
    const count = (await app.names()).length;
    const missing = await page.innerText('#making');
    assert.equal((await app.heard()).join(' '), `Making flakes. ${count} flake${count === 1 ? '' : 's'}. Pick one. ${missing}`.trim());
    await tabTo(page, 'Natural');
    await press(page, 'ArrowRight');
    await app.ready();
    assert.equal(await active(page), 'Crystal');
    const said = (await app.heard()).join(' ');
    assert.match(said, new RegExp(`^(Making flakes\\. )?${(await app.names()).length} flakes?\\. Pick one\\.`));
    await press(page, 'ArrowLeft');
    await app.ready();
    const names = await app.names();
    assert.deepEqual(named(await tree(), 'button').filter((name) => names.includes(name)), names);
    await tabTo(page, names[0]);
    await app.heard();
    await enter();
    await page.waitForTimeout(200);
    assert.deepEqual([await where(page), await active(page)], [DESIGN, 'stage']);
    const picked = await app.heard();
    assert.equal(picked.length, 1);
    assert.match(picked[0], new RegExp(`^${names[0].split(':')[0]}, \\d+ cuts?$`));
    await tabTo(page, 'pick-another');
    await enter();
    assert.equal(await active(page), 'pick-title');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    assert.deepEqual([await where(page), await active(page), app.errors], [DESIGN, 'pick-another', []]);
    await back(page);
    assert.ok(await isTitle(page));
  }
});

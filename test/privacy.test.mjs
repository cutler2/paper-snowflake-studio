// The Privacy page, and the links that lead out of the app. The numbers are the criteria of `changes/008-privacy-page/spec.md`.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { DIAMOND, open, pdfPages, readPdf, run } from './browser.mjs';
import { KEY } from './claude.mjs';
import { PAGE, SPEC } from './describing.mjs';
import { COMPUTERS, DESIGN, PHONES, active, computer, isTitle, phone, press, tabTo, where } from './screen.mjs';

const calm = { reducedMotion: 'reduce' };
const SIZES = [...[...PHONES, [844, 340]].map((size) => [size, phone(size, calm)]), ...COMPUTERS.map((size) => [size, computer(size, calm)])];
const TEXT = (await readFile(new URL('../changes/008-privacy-page/spec.md', import.meta.url), 'utf8')).match(/^> .+$/gm).map((line) => line.slice(2));
const ISSUES = 'https://github.com/cutler2/paper-snowflake-studio/issues';
const STATEMENT = 'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement';
/** Each link that leads out: the page it is on, and where it leads. */
const LINKS = [['about', 'Send feedback', ISSUES], ['privacy', "GitHub's privacy statement", STATEMENT], ['privacy', 'our GitHub page', ISSUES]];

const at = (options) => open({ ...calm, title: true, ...options });
/** Press a button that may just have appeared, and wait until the next can be pressed. */
async function go(app, id) {
  await app.press(`#${id}`);
  await app.page.waitForTimeout(350);
}
/** The accessibility tree of what is open: role, name, description and level of each node. */
const heard = async (app) => (await app.cdp.send('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored)
  .map((n) => ({ role: n.role?.value, name: n.name?.value ?? '', description: n.description?.value ?? '', level: n.properties?.find((p) => p.name === 'level')?.value.value }));

test('2, 12: Privacy has the words of the spec and no others, as headings, paragraphs and one list, and its links say that they open a new tab', async () => {
  assert.equal(TEXT.length, 20);
  const app = await at();
  await go(app, 'to-privacy');
  const seen = await app.page.evaluate(() => [...document.querySelectorAll('#privacy :is(h2, h3, p, li, button)')].map((e) => [e.tagName, e.innerText]));
  assert.deepEqual(seen.map(([, text]) => text), [TEXT[0], 'Close', ...TEXT.slice(1)]);
  assert.equal((await app.page.innerText('#privacy')).replace(/\s+/g, ' ').trim(), seen.map(([, text]) => text).join(' '), 'nothing lies outside those');
  const tree = await heard(app);
  assert.ok(tree.some(({ role, name }) => role === 'dialog' && name === 'Privacy'));
  assert.deepEqual(tree.filter(({ role }) => role === 'heading').map(({ name, level }) => [name, level]), [
    ['Privacy', 2], ['What you make', 3], ['What stays on your device', 3], ['Who runs the website', 3], ['Children', 3], ['Changes', 3], ['Questions', 3], ['Terms', 2],
  ]);
  assert.equal(tree.filter(({ role }) => role === 'list').length, 1);
  assert.equal(tree.filter(({ role }) => role === 'listitem').length, 4);
  assert.deepEqual(seen.slice(-4).map(([tag]) => tag), ['LI', 'LI', 'LI', 'LI']);
  assert.deepEqual(tree.filter(({ role }) => role === 'link').map(({ name }) => name), LINKS.slice(1).map(([, words]) => `${words} (opens in a new tab)`));
  await go(app, 'close-privacy');
  await go(app, 'to-about');
  const [link, ...more] = (await heard(app)).filter(({ role }) => role === 'link');
  assert.deepEqual([link.name, link.description, more, app.errors], ['Send feedback (opens in a new tab)', 'Opens GitHub. Posts are public, so leave out anything personal.', [], []]);
});

test('007, 25: with Describe, its lines stand in their places, its links lead where the spec says, and the rest is as it was', async () => {
  const added = SPEC.match(/^> .+$/gm).map((line) => line.slice(2));
  assert.equal(added.length, 12);
  const after = (start, lines) => { const at = all.findIndex((line) => line.startsWith(start)); assert.ok(at > 0, start); all.splice(at + 1, 0, ...lines); };
  const all = [...TEXT];
  after('GitHub hosts this site.', added.slice(0, 9));
  after('This app is made for families.', added.slice(9, 10));
  all.push(...added.slice(10));
  const links = [
    ['deletes what you send within 30 days', 'https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-api-data'],
    ["doesn't train its AI on it", 'https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training'],
  ];
  for (const [size, options] of SIZES) {
    const app = await at({ url: `${PAGE}?beta`, ...options });
    const { page, context } = app;
    await context.route(/^https:/, (route) => route.fulfill({ contentType: 'text/html', body: '<title>there</title>' }));
    await go(app, 'to-privacy');
    assert.deepEqual(await page.evaluate(() => [document.activeElement.id, document.getElementById('privacy').scrollTop]), ['privacy-title', 0]);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#privacy :is(h2, h3, p, li)')].map((e) => e.innerText)), all);
    assert.ok(await page.evaluate(() => { const e = document.getElementById('privacy'); return e.scrollWidth <= e.clientWidth; }), `${size}`);
    await go(app, 'close-privacy');
    // From the key and from the description it opens at its own heading, and leads back to where it was opened.
    for (const from of ['key-privacy', 'describe-privacy']) {
      if (from === 'key-privacy') await go(app, 'describe-title');
      else {
        await page.fill('#key-field', KEY);
        await go(app, 'continue');
      }
      await go(app, from);
      const { focus, top, row } = await page.evaluate(() => ({ focus: document.activeElement.id, top: document.activeElement.getBoundingClientRect().top, row: document.querySelector('#privacy .top').getBoundingClientRect().bottom }));
      assert.equal(focus, 'about-describe');
      assert.ok(top >= row - 1 && top < size[1] - 40, `${size}: the heading is at ${top}, below ${row}`);
      if (size === PHONES[0]) for (const [words, address] of links) {
        const link = page.getByRole('link', { name: `${words} (opens in a new tab)`, exact: true });
        assert.deepEqual(await link.evaluate((e) => [e.textContent, e.href, e.target, e.rel]), [words, address, '_blank', 'noopener noreferrer']);
        const middle = await link.evaluate((e) => { e.scrollIntoView({ block: 'center' }); const b = e.getClientRects()[0]; return [b.x + b.width / 2, b.y + b.height / 2]; }); // it goes over two lines
        const [tab] = await Promise.all([context.waitForEvent('page'), page.touchscreen.tap(...middle)]);
        await tab.close();
      }
      await go(app, 'close-privacy');
      assert.equal(await active(page), from);
    }
    assert.deepEqual(app.errors, []);
  }
});

test('3: nothing shown or spoken on the title, About or Privacy is about Describe, Claude, Anthropic or keys', async () => {
  const { page } = await at();
  for (const id of ['title', 'about', 'privacy']) {
    const words = await page.evaluate((name) => { const e = document.getElementById(name); return e.textContent + [...e.querySelectorAll('[aria-label], [title], [alt]')].map((x) => ['aria-label', 'title', 'alt'].map((a) => x.getAttribute(a)).join(' ')).join(' '); }, id);
    assert.ok(words.length > 50);
    assert.doesNotMatch(words, /describe|claude|anthropic|\bkeys?\b/i, id);
  }
});

test('5: the flake with hearts in About is at least 64 points across at every size', () => Promise.all(SIZES.map(async ([size, options]) => {
  const app = await at(options);
  await go(app, 'to-about');
  const across = await app.page.evaluate(() => {
    const path = document.querySelector('#hearts .outline');
    const m = path.getScreenCTM();
    const xs = path.getAttribute('d').match(/-?[\d.]+ -?[\d.]+/g).map((pair) => new DOMPoint(...pair.split(' ').map(Number)).matrixTransform(m).x);
    return Math.max(...xs) - Math.min(...xs);
  });
  assert.ok(across >= 64, `${size}: ${across}`);
})));

test('6, 7, 14: Privacy never scrolls sideways, can be read to its end with Close in view, opens at the top, and has two columns only on a computer', () => Promise.all(SIZES.map(async ([size, options]) => {
  const app = await at(options);
  const { page } = app;
  const name = String(size);
  await go(app, 'to-privacy');
  const seen = await page.evaluate(() => {
    const root = document.getElementById('privacy');
    const wordsOf = (e) => { const range = document.createRange(); range.selectNodeContents(e); return range.getBoundingClientRect(); };
    const sections = [...root.querySelectorAll('section')].map((section) => {
      const { left, right } = section.getBoundingClientRect();
      return { left, inside: [...section.querySelectorAll('h2, h3, p, li')].every((e) => { const b = wordsOf(e); return b.left >= left && b.right <= right + 0.5; }) };
    });
    const texts = [...root.querySelectorAll('p, li')].map((e) => { const css = getComputedStyle(e); return [parseFloat(css.fontSize) >= 16, css.textAlign]; });
    // How much of each line of a link takes a press, near its ends and in its middle. The text around it must not cover it.
    const links = [...root.querySelectorAll('a')].flatMap((e) => {
      e.scrollIntoView({ block: 'center' });
      return [...e.getClientRects()].flatMap((b) => [b.left + 2, b.left + b.width / 2, b.right - 2].map((x) => {
        let takes = 0;
        for (let y = b.top + 0.25; y < b.bottom; y += 0.5) takes += document.elementFromPoint(x, y) === e ? 0.5 : 0;
        return takes;
      }));
    });
    // Under the top row a link takes no press, so it never covers Close.
    const under = [...root.querySelectorAll('a')].map((e) => {
      const row = root.querySelector('.top').getBoundingClientRect();
      root.scrollTop += e.getClientRects()[0].top - row.top;
      return [...e.getClientRects()].some((b) => { for (let y = 1; y < row.bottom; y += 2) if (document.elementFromPoint(b.left + b.width / 2, y) === e) return true; return false; });
    });
    root.scrollTop = 1e6;
    const last = wordsOf([...root.querySelectorAll('li')].at(-1));
    const close = document.getElementById('close-privacy').getBoundingClientRect();
    const hit = document.elementFromPoint(close.x + close.width / 2, close.y + close.height / 2).id;
    return { sideways: root.scrollWidth > root.clientWidth, sections, texts, links, under, last: last.bottom <= innerHeight, close: [close.top >= 0, close.width >= 44, close.height >= 44, hit], wide: root.querySelector('#policy').getBoundingClientRect().width };
  });
  assert.equal(seen.sideways, false, name);
  assert.ok(seen.last, `${name}: the last line comes into view`);
  assert.deepEqual(seen.close, [true, true, true, 'close-privacy'], name);
  assert.ok(seen.texts.every(([large, align]) => large && align === 'left'), name);
  assert.ok(seen.links.length >= 6 && seen.links.every((height) => height >= 44), `${name}: ${seen.links}`);
  assert.deepEqual(seen.under, [false, false], name);
  const computerSize = size[0] >= 1000;
  assert.equal(new Set(seen.sections.map(({ left }) => Math.round(left))).size, computerSize ? 2 : 1, name);
  assert.ok(seen.sections.every(({ inside }) => inside), `${name}: each heading is over its text`);
  if (!computerSize) assert.ok(seen.wide <= 640, `${name}: ${seen.wide} wide`);
  await go(app, 'close-privacy');
  assert.ok(await isTitle(page), name);
  await go(app, 'to-privacy');
  assert.deepEqual([await page.evaluate(() => document.getElementById('privacy').scrollTop), app.errors], [0, []], name);
})));

test('8, 10: each link opens one new tab and leaves the app as it was, with the cut, and a double tap on Privacy opens none', async () => {
  for (const options of [{}, computer()]) {
    const app = await at(options);
    const { page, context } = app;
    // Nothing leaves this machine: the test answers for GitHub.
    await context.route(/^https:/, (route) => route.fulfill({ contentType: 'text/html', body: '<title>there</title>' }));
    const asked = [];
    page.on('dialog', (d) => { asked.push(d.type()); d.dismiss(); });
    await go(app, 'play-design');
    await app.cut(DIAMOND);
    await page.waitForTimeout(350);
    const design = await app.design();
    await go(app, 'home');
    const { x, y, width, height } = await page.locator('#to-privacy').boundingBox();
    for (let i = 0; i < 2; i++) await (options.mouse ? page.mouse.click(x + width / 2, y + height / 2) : page.touchscreen.tap(x + width / 2, y + height / 2));
    await page.waitForTimeout(400);
    assert.deepEqual([await page.isVisible('#privacy'), context.pages().length], [true, 1]);
    await go(app, 'close-privacy');
    for (const [id, words, address] of LINKS) {
      await go(app, `to-${id}`);
      const link = `#${id} a:text-is("${words}")`;
      assert.deepEqual(await page.locator(link).evaluate((e) => [e.href, e.target, e.rel]), [address, '_blank', 'noopener noreferrer']);
      const [tab] = await Promise.all([context.waitForEvent('page'), app.press(link)]);
      await tab.waitForURL(address);
      await page.waitForTimeout(200);
      assert.deepEqual([context.pages().length, await tab.evaluate(() => [window.opener, document.referrer]), await page.isVisible(`#${id}`)], [2, [null, ''], true], words);
      await tab.close();
      await go(app, `close-${id}`);
    }
    await go(app, 'keep-going');
    assert.deepEqual([await where(page), await app.design(), asked, app.errors], [DESIGN, design, [], []]);
  }
});

test('9: where history throws or does nothing, Close still closes Privacy', async () => {
  for (const broken of ['() => { throw new Error("not here"); }', '() => {}']) {
    const app = await at();
    await app.page.evaluate(`for (const name of ['pushState', 'replaceState', 'go', 'back']) history[name] = ${broken}`);
    await go(app, 'to-privacy');
    assert.ok(await app.page.isVisible('#privacy'));
    await go(app, 'close-privacy');
    assert.deepEqual([await isTitle(app.page), await active(app.page), app.errors], [true, 'to-privacy', []]);
  }
});

test('11: by keyboard alone, Privacy is read to its end and its links are reached, with the focus clear of the top row, and in About Tab goes on to Send feedback', () => Promise.all([SIZES[0], SIZES[1], SIZES[5], SIZES.at(-1)].map(async ([size, options]) => {
  const app = await at(options);
  const { page } = app;
  const name = String(size);
  const down = () => page.evaluate(() => { const e = document.getElementById('privacy'); return [e.scrollTop, e.scrollHeight - e.clientHeight]; });
  await tabTo(page, 'to-privacy');
  await page.keyboard.press('Enter');
  assert.equal(await active(page), 'privacy-title');
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(300);
  const [first, end] = await down();
  assert.ok(end > 0 && first > 0, `${name}: ${first} of ${end}`);
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('PageDown');
    await page.waitForTimeout(150);
  }
  assert.ok(Math.abs((await down())[0] - end) <= 1, `${name}: ${await down()}`);
  /** Whether the ring round what has the focus, 5 points with its gap, is in view and not under the top row. */
  const clear = () => page.evaluate(() => {
    const e = document.activeElement;
    const top = e.closest('.top') ? 0 : document.querySelector('#privacy .top').getBoundingClientRect().bottom;
    return [...e.getClientRects()].every((b) => b.top - 5 >= top && b.bottom + 5 <= innerHeight);
  });
  await press(page, 'Tab');
  assert.deepEqual([await active(page), await clear()], ['close-privacy', true], name);
  for (const [, words] of LINKS.slice(1)) {
    await press(page, 'Tab');
    await page.waitForTimeout(300);
    assert.deepEqual([await active(page), await clear()], [`${words} (opens in a new tab)`, true], name);
    assert.ok(await page.evaluate(() => [...document.activeElement.getClientRects()].every((b) => b.height < 24)), `${name}: the ring is round the words, not through the line above`);
  }
  await press(page, 'Shift+Tab');
  await page.waitForTimeout(300);
  assert.ok(await clear(), `${name}, and on the way back`);
  await page.keyboard.press('Escape');
  assert.deepEqual([await isTitle(page), await active(page)], [true, 'to-privacy']);
  await tabTo(page, 'to-about', 'Shift+Tab');
  await page.keyboard.press('Enter');
  await press(page, 'Tab');
  assert.equal(await active(page), 'close-about');
  await press(page, 'Tab');
  assert.deepEqual([await active(page), app.errors], ['Send feedback (opens in a new tab)', []]);
})));

test('13: words have a contrast of 4.5 on the darkest of what is behind them, and the edge of Send feedback and the focus ring 3', async () => {
  const { page } = await at();
  const light = (color) => {
    const [r, g, b] = color.match(/[\d.]+/g).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const { words, edge, ring, glows } = await page.evaluate(() => ({
    words: [...document.querySelectorAll('#more button, :is(#about, #privacy) :is(h2, h3, p, li, a)')].map((e) => [e.textContent, getComputedStyle(e).color]),
    edge: getComputedStyle(document.querySelector('#feedback a')).borderTopColor,
    ring: getComputedStyle(document.documentElement).getPropertyValue('--focus'),
    glows: ['title', 'about', 'privacy'].map((id) => getComputedStyle(document.getElementById(id)).backgroundImage.match(/rgb\([^)]*\)/)[0]), // the middle of the glow is the darkest
  }));
  assert.deepEqual([glows, ring], [['rgb(169, 201, 224)', 'rgb(179, 207, 227)', 'rgb(179, 207, 227)'], '#0a4bb5']);
  for (const [text, color] of words) assert.ok(ratio(color, glows[0]) >= 4.5, text);
  assert.ok(ratio(edge, glows[1]) >= 3, `the edge is ${ratio(edge, glows[1])}`);
  assert.ok(ratio('rgb(10, 75, 181)', glows[0]) >= 3);
});

test("16: with Privacy open, the browser's own Print gives the same sheet as without it", async () => {
  const app = await at();
  await go(app, 'play-design');
  await app.cut(DIAMOND);
  await app.page.waitForTimeout(350);
  await go(app, 'home');
  const without = await app.pdf({ format: 'Letter' });
  await go(app, 'to-privacy');
  const file = await app.pdf({ format: 'Letter' });
  assert.ok(readPdf(file).cuts.length);
  assert.deepEqual([pdfPages(file), readPdf(file)], [pdfPages(without), readPdf(without)]);
  const words = String(run('pdftotext', file, '-'));
  assert.equal(words, String(run('pdftotext', without, '-')));
  assert.doesNotMatch(words, /Privacy|GitHub|cookies|Terms/);
});

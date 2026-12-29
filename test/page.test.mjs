// The built file itself: what it holds, asks for and keeps.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, readdir, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { DIAMOND, open } from './browser.mjs';
import { SEEN } from '../src/seen.js';
import { computer } from './screen.mjs';

test('nothing is requested after loading, and nothing is stored but that the demo was seen, whatever is opened', async () => {
  const app = await open({ title: true, demo: true, reducedMotion: 'reduce' });
  const go = async (id) => {
    await app.press(`#${id}`);
    await app.page.waitForTimeout(350); // a press this soon after another counts as a double tap
  };
  for (const id of ['how', 'about', 'privacy']) {
    await go(`to-${id}`);
    assert.ok(await app.page.isVisible(`#${id}`));
    await go(`close-${id}`);
  }
  await go('play-design');
  assert.ok(await app.page.isVisible('#demo'));
  for (let i = 0; i < 3; i++) await go('demo-next');
  await app.cut(DIAMOND);
  await app.drag([[50, 6], [60, 40]]); // refused
  await app.tool('line');
  await app.drag(DIAMOND.slice(0, 2));
  await app.page.tap('#zoom');
  await app.step('undo');
  await app.turn();
  await app.unfold();
  await Promise.all([app.page.waitForEvent('download'), app.page.tap('#share')]);
  await app.printScreen();
  await app.page.tap('#pattern-only');
  await app.page.tap('#print');
  // data: and blob: addresses are the page's own memory and never reach a network.
  assert.deepEqual(app.requests.filter((url) => !/^(data|blob):/.test(url)), [app.page.url()]);
  assert.deepEqual(await app.context.cookies(), []);
  // Caches and service workers need a site with an address of its own, so from a file there may be none to ask about.
  const stored = await app.page.evaluate(async () => [Object.keys(localStorage), sessionStorage.length, (await indexedDB.databases()).length, await caches.keys().catch(() => []), (await navigator.serviceWorker?.getRegistrations().catch(() => [])) ?? []]);
  assert.deepEqual(stored, [[SEEN], 0, 0, [], []], 'only that the demo was seen');
  assert.deepEqual(app.errors, []);
  const html = await readFile(new URL('../dist/paper-snowflake-studio.html', import.meta.url), 'utf8');
  assert.deepEqual(html.match(/(src|href)="\/\/|url\(["']?(https?:)?\/\/|fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|serviceWorker|caches\.|document\.cookie|indexedDB/g), null);
  assert.doesNotMatch(html, /anthropic|api[ -]?key|claude key/i);
});

test('5: the only addresses in the built file are those that the pages link to', async () => {
  const html = await readFile(new URL('../dist/paper-snowflake-studio.html', import.meta.url), 'utf8');
  const found = new Set(html.match(/\b[a-z]+:\/\/[^\s"'`<>;]*/gi));
  found.delete('http://www.w3.org/2000/svg'); // the name of a format, which nothing opens
  assert.deepEqual([...found].sort(), [
    'chatgpt://',
    'claude://',
    'https://chatgpt.com/',
    'https://claude.ai/new',
    'https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement',
    'https://gemini.google.com/app',
    'https://github.com/cutler2/paper-snowflake-studio/issues',
  ]);
  assert.doesNotMatch(html, /we collect nothing about you/i);
});

test('the built file carries the licences of the code inside it, in full', async () => {
  const html = await readFile(new URL('../dist/paper-snowflake-studio.html', import.meta.url), 'utf8');
  // Browsers only look for the character set in the first 1024 bytes.
  assert.ok(Buffer.from(html).subarray(0, 1024).includes('<meta charset="utf-8">'));
  for (const file of ['boost-1.0.txt', 'jsbn.txt']) {
    const licence = await readFile(new URL(`../licenses/${file}`, import.meta.url), 'utf8');
    assert.ok(licence.length > 1000 && html.includes(licence.trimEnd()), file);
  }
  for (const holder of ['Angus Johnson 2010-2017', 'Copyright (c) 2003-2005  Tom Wu', 'Copyright (c) 2005-2009  Tom Wu']) assert.ok(html.includes(holder), holder);
});

test('40: nothing is left of the old screen, and no style, element or export is unused', async () => {
  const folder = new URL('../src/', import.meta.url);
  const src = Object.fromEntries(await Promise.all((await readdir(folder)).map(async (name) => [name, await readFile(new URL(name, folder), 'utf8')])));
  for (const options of [{}, computer()]) {
    const { page } = await open(options);
    const text = await page.evaluate(() => document.body.innerText + [...document.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')).join());
    assert.doesNotMatch(text, /Start over|Difficulty|Free cut|Ideas|Keep the shape/i);
    assert.equal(await page.locator('select, input:not(#size), #level button').count(), 0, 'nothing chooses a level');
  }
  // What change 003 took out: Smaller and Bigger, the fixed heights, sliding on resize, and dashed folds on the triangle.
  for (const [name, text] of Object.entries(src)) {
    assert.doesNotMatch(text, /[">'](smaller|bigger|sizes)["<']|#sizes|heightFrom|resizeToFit|shape-none-small|LIMITS\.heights|\bheights:|snow ?crystal|candy ?cane/i, name);
  }
  // What change 006 took out: Save picture, Keep designing and the old Folded button of the finish page.
  for (const [name, text] of Object.entries(src)) {
    assert.doesNotMatch(text, /Save picture|Keep designing|keep-designing|Saving|#save\b|["']save["']|savePicture|show-folded[^;]*aria-pressed/, name);
  }
  // What change 010 took out: the key for Claude, its screens, the request and the wait.
  for (const [name, text] of Object.entries(src)) {
    assert.doesNotMatch(text, /needsKey|data-key|key-field|get-key|remove-key|here-needs|title-needs|design-it|stop-asking|see-flakes|ask\.js|anthropic|swapScreen/i, name);
    assert.doesNotMatch(text, /\bSCHEMA\b|\bINSTRUCTIONS\b/, name);
  }
  const html = src['index.html'];
  const code = Object.entries(src).filter(([name]) => name.endsWith('.js'));
  const has = (text, word) => new RegExp(`(?<![\\w-])${word}(?![\\w-])`).test(text);
  const used = (word, but) => code.some(([name, text]) => name !== but && has(text, word));
  // Every id and class with a style is in the page or put there by the code, and every id in the page is styled or used.
  const css = (src['style.css'] + src['print.css']).replace(/\/\*[^]*?\*\//g, '');
  const names = new Set([...css.matchAll(/([^{}]*)\{/g)].flatMap(([, rule]) => (rule.trim().startsWith('@') ? [] : [...rule.matchAll(/[.#]([a-z][\w-]*)/g)].map((m) => m[1]))));
  assert.ok(names.size > 50, `${names.size} names`);
  assert.deepEqual([...names].filter((name) => !has(html, name) && !used(name)), [], 'styles for nothing');
  const ids = [...html.matchAll(/ id="([\w-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ids.filter((id) => !has(css, id) && !used(id) && html.split(id).length < 3), [], 'elements nobody uses');
  // Every export is used by another file, or by a test.
  const tests = await Promise.all((await readdir(new URL('.', import.meta.url))).map((name) => readFile(new URL(name, import.meta.url), 'utf8')));
  const unused = code.flatMap(([file, text]) => [...text.matchAll(/export (?:async )?(?:const|function|let) (\w+)/g)].map((m) => m[1])
    .filter((name) => !used(name, file) && !tests.some((test) => has(test, name))).map((name) => `${name} in ${file}`));
  assert.deepEqual(unused, []);
});

test('it builds from a folder with spaces in its name', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'paper snowflake '));
  const home = fileURLToPath(new URL('..', import.meta.url));
  for (const item of ['src', 'licenses', 'build.mjs', 'package.json']) await cp(join(home, item), join(folder, item), { recursive: true });
  await symlink(join(home, 'node_modules'), join(folder, 'node_modules'));
  execFileSync(process.execPath, [join(folder, 'build.mjs')], { stdio: 'pipe' });
  const [made, own] = await Promise.all([folder, home].map((f) => readFile(join(f, 'dist/paper-snowflake-studio.html'), 'utf8')));
  assert.equal(made, own);
  await rm(folder, { recursive: true });
});

test('older browsers are asked to confirm leaving too', async () => {
  const app = await open();
  const answer = () => app.page.evaluate(() => {
    const event = document.createEvent('BeforeUnloadEvent');
    event.initEvent('beforeunload', false, true);
    dispatchEvent(event);
    return [event.defaultPrevented, event.returnValue];
  });
  assert.deepEqual(await answer(), [false, '']);
  await app.cut(DIAMOND);
  const [stopped, value] = await answer();
  assert.ok(stopped && value);
});

test('leaving with cuts made asks first', async () => {
  for (const cut of [true, false]) {
    const app = await open();
    if (cut) await app.cut(DIAMOND);
    const asked = [];
    app.page.on('dialog', (d) => {
      asked.push(d.type());
      d.accept();
    });
    await app.page.reload();
    assert.deepEqual(asked, cut ? ['beforeunload'] : []);
  }
});

test('it fills a sandboxed frame of any height, with no storage, dialogs or network', async () => {
  const html = await readFile(new URL('../dist/paper-snowflake-studio.html', import.meta.url), 'utf8');
  const page = await (await open()).context.newPage();
  const errors = [];
  // Going back within a frame loads no page, so there is no end of it to wait for.
  const back = () => page.goBack({ timeout: 1000 }).catch(() => {});
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.setContent('<meta name="viewport" content="width=device-width"><body style="margin:0;height:100vh"><iframe sandbox="allow-scripts" style="border:0;width:100%;height:520px"></iframe>');
  await page.evaluate((text) => { document.querySelector('iframe').srcdoc = text; }, html);
  const frame = await (await page.waitForSelector('iframe')).contentFrame();
  await frame.waitForSelector('#main .paper[d^=M]', { state: 'attached' });
  const seen = await frame.evaluate(() => [innerHeight, document.getElementById('app').getBoundingClientRect().height, document.documentElement.scrollHeight]);
  assert.deepEqual(seen, [520, 520, 520]);
  // As the CEO sees it, with a splitting line waiting: nothing scrolls and all three buttons are in view.
  assert.ok(await frame.isVisible('#demo'), 'with nowhere to note that it was seen, the demo plays');
  await frame.evaluate(() => document.getElementById('skip-demo').click());
  await page.setViewportSize({ width: 390, height: 620 });
  await page.evaluate(() => { document.querySelector('iframe').style.height = '620px'; });
  await frame.waitForFunction(() => innerHeight === 620);
  await frame.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  const at = await frame.evaluate(() => {
    const m = document.querySelector('#main .paper').getScreenCTM();
    return [[24, -15], [24, 15]].map(([x, y]) => { const p = new DOMPoint(x, -y).matrixTransform(m); return [p.x, p.y]; });
  });
  await page.mouse.move(...at[0]);
  await page.mouse.down();
  await page.mouse.move(...at[1], { steps: 8 });
  await page.mouse.up();
  await frame.waitForSelector('#flip:not([hidden])');
  const low = await frame.evaluate(() => [document.documentElement.scrollHeight, document.documentElement.scrollWidth, ...['cancel', 'flip', 'cut'].map((id) => document.getElementById(id).getBoundingClientRect().bottom)]);
  assert.deepEqual(low.slice(0, 2), [620, 390]);
  assert.ok(low.slice(2).every((y) => y <= 620), String(low));
  await frame.click('#cut');
  assert.equal(await frame.isVisible('#level'), true);
  assert.equal(await frame.textContent('#labels .now'), 'Easy');
  // Unfold and Print open and close, a blocked print is owned up to, and Back works or does no harm.
  await frame.waitForTimeout(350);
  await frame.click('#unfold');
  await frame.waitForSelector('#to-print');
  await frame.waitForTimeout(350);
  await frame.click('#share');
  await frame.waitForFunction(() => document.getElementById('share').textContent === 'Download');
  await frame.click('#to-print');
  await frame.waitForTimeout(350);
  const fits = await frame.evaluate(() => [document.getElementById('print').getBoundingClientRect().bottom <= innerHeight, document.documentElement.scrollHeight]);
  assert.deepEqual(fits, [true, 620]);
  await frame.click('#print');
  await frame.waitForFunction(() => /^The print window did not open/.test(document.getElementById('printed').textContent));
  await back();
  await frame.waitForSelector('#printing', { state: 'hidden' });
  await frame.waitForTimeout(350);
  await frame.click('#edit');
  assert.equal(await frame.isVisible('#level'), true);
  assert.equal(await frame.textContent('#labels .now'), 'Easy');
  // So do the tool menu and the Shapes sheet, by button and by Back.
  for (const [button, layer] of [['tool', 'over'], ['shapes', 'shape-sheet']]) {
    await frame.waitForTimeout(350);
    await frame.click(`#${button}`);
    await frame.waitForSelector(`#${layer}`);
    await back();
    await frame.waitForSelector(`#${layer}`, { state: 'hidden' });
  }
  await frame.waitForTimeout(350);
  await frame.click('#shapes');
  await frame.waitForTimeout(350);
  await frame.click('#sets [value=Home]');
  await frame.click('#shape [value=house]');
  const sheet = await frame.evaluate(() => [document.getElementById('shape-sheet').getBoundingClientRect().bottom, document.documentElement.scrollHeight]);
  assert.deepEqual(sheet, [620, 620]);
  await frame.click('#cut-out');
  await frame.waitForFunction(() => /, 2 cuts$/.test(document.getElementById('said').textContent));
  await frame.evaluate(() => { for (const id of ['zoom', 'rotate']) document.getElementById(id).click(); });
  assert.match(await frame.getAttribute('#rotate', 'aria-label'), /between two points/);
  assert.deepEqual(errors, []);
});

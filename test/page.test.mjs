// The built file itself: what it holds, asks for and keeps.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { DIAMOND, open } from './browser.mjs';

test('nothing is requested after loading, and nothing is stored', async () => {
  const app = await open();
  await app.drag(DIAMOND);
  await app.drag([[50, 6], [60, 40]]); // refused
  await app.tool('line');
  await app.drag(DIAMOND.slice(0, 2));
  await app.page.tap('#turn');
  await app.page.tap('#small');
  await app.page.tap('#undo');
  await app.level('hard');
  // data: and blob: addresses are the page's own memory and never reach a network.
  assert.deepEqual(app.requests.filter((url) => !/^(data|blob):/.test(url)), [app.page.url()]);
  assert.deepEqual(await app.context.cookies(), []);
  const stored = await app.page.evaluate(async () => [localStorage.length, sessionStorage.length, (await indexedDB.databases()).length]);
  assert.deepEqual(stored, [0, 0, 0]);
  const html = await readFile(new URL('../dist/paper-snowflake-studio.html', import.meta.url), 'utf8');
  assert.deepEqual(html.match(/(src|href)="https?:[^"]*"|url\(["']?https?:|fetch\(|XMLHttpRequest|sendBeacon|WebSocket/g), null);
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
  await app.drag(DIAMOND);
  const [stopped, value] = await answer();
  assert.ok(stopped && value);
});

test('leaving with cuts made asks first', async () => {
  for (const cut of [true, false]) {
    const app = await open();
    if (cut) await app.drag(DIAMOND);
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
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.setContent('<body style="margin:0;height:100vh"><iframe sandbox="allow-scripts" style="border:0;width:100%;height:520px"></iframe>');
  await page.evaluate((text) => { document.querySelector('iframe').srcdoc = text; }, html);
  const frame = await (await page.waitForSelector('iframe')).contentFrame();
  await frame.waitForSelector('#main .paper[d^=M]', { state: 'attached' });
  const seen = await frame.evaluate(() => [innerHeight, document.getElementById('app').getBoundingClientRect().height, document.documentElement.scrollHeight]);
  assert.deepEqual(seen, [520, 520, 520]);
  await frame.evaluate(() => { document.getElementById('turn').click(); });
  assert.match(await frame.getAttribute('#turn', 'aria-label'), /between two points/);
  assert.deepEqual(errors, []);
});

// The site as it is published: `dist/site`, made by the same build as the one-file app. The numbers are the criteria of
// `changes/009-public-website/spec.md`.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { SEEN } from '../src/seen.js';
import { DIAMOND, open } from './browser.mjs';

const BASE = 'https://cutler2.github.io/paper-snowflake-studio/';
const LINE = 'Design a snowflake, then print it and cut it out.';
const TAGS = {
  description: LINE,
  canonical: BASE,
  'og:type': 'website',
  'og:title': 'Paper Snowflake Studio',
  'og:description': LINE,
  'og:url': BASE,
  'og:image': `${BASE}preview.png`,
  'og:image:width': '1200',
  'og:image:height': '630',
  'og:image:alt': 'The name Paper Snowflake Studio beside a paper snowflake',
  'twitter:card': 'summary_large_image',
  'apple-touch-icon': 'icon.png',
  'apple-mobile-web-app-title': 'Snowflakes',
};
const dist = new URL('../dist/', import.meta.url);
const [app, site] = await Promise.all(['paper-snowflake-studio.html', 'site/index.html'].map((name) => readFile(new URL(name, dist), 'utf8')));
const headOf = (html) => html.slice(0, html.indexOf('</head>'));

/** Every meta and link tag in the head but those of the app itself, as [name, value]. */
const tagsOf = (html) => [...headOf(html).matchAll(/<(?:meta|link)\b[^>]*>/g)].map(([tag]) => {
  const get = (name) => tag.match(new RegExp(` ${name}="([^"]*)"`))?.[1];
  return [get('name') ?? get('property') ?? get('rel') ?? 'charset', get('content') ?? get('href') ?? get('charset')];
}).filter(([name]) => !['charset', 'referrer', 'viewport', 'icon'].includes(name));

/** The header of a PNG, and whether any of it can be transparent. */
function png(bytes) {
  assert.equal(bytes.toString('latin1', 0, 8), '\x89PNG\r\n\x1a\n');
  let clear = [4, 6].includes(bytes[25]); // the color types with an alpha channel
  for (let at = 8; at < bytes.length; at += bytes.readUInt32BE(at) + 12) clear ||= bytes.toString('latin1', at + 4, at + 8) === 'tRNS';
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), clear };
}

/** `dist/site` at the address it has on GitHub Pages, but on this machine. `asked` is every address asked for. */
const asked = [];
const server = createServer(async (request, response) => {
  asked.push(request.url);
  const [, name] = request.url.match(/^\/paper-snowflake-studio\/([\w.-]*)$/) ?? [];
  const body = name === undefined ? null : await readFile(new URL(`site/${name || 'index.html'}`, dist)).catch(() => null);
  response.writeHead(body ? 200 : 404, { 'Content-Type': !name || name.endsWith('.html') ? 'text/html' : 'image/png' });
  response.end(body);
});
await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
after(() => {
  server.closeAllConnections();
  server.close();
});

test('1: the build writes the one-file app and a site of exactly three files, and leaves nothing old in the site', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'snowflake-site-'));
  const home = fileURLToPath(new URL('..', import.meta.url));
  for (const item of ['src', 'licenses', 'build.mjs', 'package.json']) await cp(join(home, item), join(folder, item), { recursive: true });
  await symlink(join(home, 'node_modules'), join(folder, 'node_modules'));
  for (let build = 0; build < 2; build++) {
    execFileSync(process.execPath, [join(folder, 'build.mjs')], { stdio: 'pipe' });
    assert.deepEqual((await readdir(join(folder, 'dist'))).sort(), ['paper-snowflake-studio.html', 'site']);
    assert.deepEqual((await readdir(join(folder, 'dist/site'))).sort(), ['icon.png', 'index.html', 'preview.png']);
    await writeFile(join(folder, 'dist/site/old.txt'), 'old');
  }
  await rm(folder, { recursive: true });
});

test('2, 3: the site has each tag for shared links once, the one-file app has none, and otherwise they are the same', () => {
  assert.deepEqual(tagsOf(app), []);
  assert.doesNotMatch(headOf(app).replace(/<meta http-equiv="Content-Security-Policy" [^>]+>/, ''), /https?:/);
  const tags = tagsOf(site);
  assert.equal(tags.length, Object.keys(TAGS).length);
  assert.deepEqual(Object.fromEntries(tags), TAGS);
  assert.equal(site.replace(/(?<=<\/title>\n)(<(meta|link) [^>]*>\n)+/, ''), app);
});

test('4, 5: the pictures that the tags name are there, with the right size and none of them see-through, and the tab icon is in the page', async () => {
  const [preview, icon] = await Promise.all([TAGS['og:image'].slice(BASE.length), TAGS['apple-touch-icon']].map((name) => readFile(new URL(`site/${name}`, dist))));
  assert.deepEqual(png(preview), { width: 1200, height: 630, clear: false });
  assert.ok(preview.length < 1e6, `${preview.length} bytes`);
  assert.deepEqual(png(icon), { width: 180, height: 180, clear: false });
  const [, tab] = headOf(app).match(/<link rel="icon" href="data:image\/png;base64,([^"]+)">/);
  assert.deepEqual(png(Buffer.from(tab, 'base64')), { width: 32, height: 32, clear: false });
});

test('8, 9: used from end to end, the site asks for nothing but its own page, and stores only that the demo was seen', async (t) => {
  const url = `http://127.0.0.1:${server.address().port}/paper-snowflake-studio/`;
  const { page, context, errors, requests, ...hand } = await open({ url, title: true, demo: true, reducedMotion: 'reduce' });
  const go = async (id) => {
    await hand.press(`#${id}`);
    await page.waitForTimeout(350); // a press this soon after another counts as a double tap
  };
  const shown = () => page.evaluate(() => [...document.querySelectorAll('.screen:not([hidden])')].at(-1)?.id);
  await page.waitForTimeout(350);
  // Every page that the title leads to, whichever there are.
  const links = await page.evaluate(() => [...document.querySelectorAll('#more button')].map((e) => e.id));
  assert.ok(links.includes('to-about'), String(links));
  for (const link of links) {
    const id = link.slice('to-'.length);
    await go(link);
    assert.equal(await shown(), id);
    await go(`close-${id}`);
    assert.equal(await shown(), 'title');
  }
  t.diagnostic(`opened ${links}`);
  await go('play-design');
  assert.equal(await shown(), 'demo');
  for (let step = 0; step < 3; step++) await go('demo-next');
  assert.equal(await shown(), undefined, 'the designer');
  await hand.cut(DIAMOND);
  assert.equal(await hand.count(), 1);
  await hand.unfold();
  const [download] = await Promise.all([page.waitForEvent('download'), hand.press('#share')]);
  assert.equal(download.suggestedFilename(), 'snowflake.png');
  await hand.printScreen();
  await page.evaluate(() => { addEventListener('beforeprint', () => { document.body.dataset.printed = 'yes'; }); });
  await hand.press('#print');
  await page.waitForSelector('[data-printed]');

  assert.deepEqual(errors, []);
  assert.deepEqual(requests.filter((address) => !/^(data|blob):/.test(address)), [url]);
  assert.deepEqual(asked, ['/paper-snowflake-studio/'], 'what reached the server');
  assert.deepEqual(await context.cookies(), []);
  const stored = await page.evaluate(async () => [Object.keys(localStorage), sessionStorage.length, (await indexedDB.databases()).length, (await caches.keys()).length]);
  assert.deepEqual(stored, [[SEEN], 0, 0, 0]);
});

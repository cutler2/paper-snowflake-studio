// What the tests of Describe share: the page with the flag, and a stand-in for Anthropic that answers when told to.
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { open } from './browser.mjs';
import { API, KEY, streamOf } from './claude.mjs';

export const PAGE = new URL('../dist/paper-snowflake-studio.html', import.meta.url).href;
export const saved = JSON.parse(await readFile(new URL('answers.json', import.meta.url), 'utf8'));
export const SPEC = await readFile(new URL('../changes/007-describe-your-flake/spec.md', import.meta.url), 'utf8');

const headers = { 'access-control-allow-origin': '*' };
export const answers = (answer, how) => (route) => route.fulfill({ status: 200, headers, contentType: 'text/event-stream', body: streamOf(answer, how) });
export const refuses = (status, body) => (route) => route.fulfill({ status, headers, contentType: 'application/json', body: JSON.stringify(body) });

/**
 * The page at its title with `?beta`. `app.reply` is what the stand-in does with the next request, and `app.hold()` makes it
 * wait until the function that gives back is called. `app.asked` is every request it got.
 */
export async function beta({ url = `${PAGE}?beta`, title = true, ...options } = {}) {
  const asked = [];
  const app = await open({
    url, title, reducedMotion: 'reduce', ...options,
    before: async (page) => {
      await page.context().route(/^(https?|wss?):/, async (route) => {
        const request = route.request();
        if (request.url() !== API) return route.fulfill({ contentType: 'text/html', body: '<title>there</title>' });
        asked.push({ headers: await request.allHeaders(), body: request.postData() });
        return app.reply(route).catch(() => {}); // the page may have given it up
      });
      await options.before?.(page);
    },
  });
  const { page } = app;
  app.asked = asked;
  app.reply = answers(saved[3].answer);
  app.hold = (then = app.reply) => {
    let release;
    const held = new Promise((done) => { release = done; });
    app.reply = async (route) => { await held; return then(route); };
    return release;
  };
  /** Press, once a press here counts. */
  app.go = async (selector) => {
    await page.waitForTimeout(350);
    await app.press(selector);
  };
  app.shows = (id) => page.isVisible(`#${id}`);
  app.said = async () => { await page.waitForTimeout(60); return page.textContent('#said'); };
  app.toDescription = async (from = '#describe-title') => {
    await app.go(from);
    if (await app.shows('key')) {
      await page.fill('#key-field', KEY);
      await app.go('#continue');
    }
  };
  /** Describe something, and wait for the flakes, or only for the first. */
  app.describe = async (words = 'Hockey season and our cat Milo', { all = true } = {}) => {
    if (!await app.shows('describe')) await app.toDescription();
    await page.fill('#words', words);
    await app.go('#design-it');
    await page.waitForSelector('#flakes button', { timeout: 60000 });
    if (all) await app.ready();
  };
  app.ready = () => page.waitForFunction(() => /^(Tap|Click) the one/.test(document.getElementById('pick-hint').textContent), null, { timeout: 90000 });
  app.names = () => page.evaluate(() => [...document.querySelectorAll('#flakes button')].map((e) => e.getAttribute('aria-label')));
  app.pictures = () => page.evaluate(() => [...document.querySelectorAll('#flakes .outline')].map((e) => e.getAttribute('d')));
  /** What went wrong on the page. A browser notes each refused request by itself. */
  app.faults = () => app.errors.filter((text) => !/^Failed to load resource/.test(text));
  return app;
}

/** Where the page is, built with changes to its source: { file: change }. */
export async function rebuilt(changes) {
  const folder = await mkdtemp(join(tmpdir(), 'describe-'));
  after(() => rm(folder, { recursive: true }));
  const home = fileURLToPath(new URL('..', import.meta.url));
  for (const item of ['src', 'licenses', 'build.mjs', 'package.json']) await cp(join(home, item), join(folder, item), { recursive: true });
  await symlink(join(home, 'node_modules'), join(folder, 'node_modules'));
  for (const [name, change] of Object.entries(changes)) {
    const file = join(folder, 'src', name);
    await writeFile(file, change(await readFile(file, 'utf8')));
  }
  execFileSync(process.execPath, [join(folder, 'build.mjs')], { stdio: 'pipe' });
  return pathToFileURL(join(folder, 'dist/paper-snowflake-studio.html')).href;
}

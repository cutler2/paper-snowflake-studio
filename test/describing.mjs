// What the tests of Describe share: the page with the flag, and stand-ins for the clipboard and for speech.
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { open } from './browser.mjs';

export const PAGE = new URL('../dist/paper-snowflake-studio.html', import.meta.url).href;
export const saved = JSON.parse(await readFile(new URL('answers.json', import.meta.url), 'utf8'));
export const SPEC = await readFile(new URL('../changes/010-bring-your-ai/spec.md', import.meta.url), 'utf8');
export const BEACH = saved[0]; // for "Our beach trip and our dog"

/** In the page: `window.clip` is the clipboard, { text, reads, writes, older }, and `older` counts copies the older way. */
function standInForClipboard({ write, read, older }) {
  const clip = { text: '', reads: 0, writes: 0, older: 0 };
  window.clip = clip;
  const no = () => Promise.reject(new DOMException('no', 'NotAllowedError'));
  const clipboard = {
    writeText: async (text) => { clip.writes++; if (!write) return no(); clip.text = text; },
    readText: async () => { clip.reads++; if (clip.wait) await clip.wait; return read ? clip.text : no(); },
  };
  if (read === null) delete clipboard.readText;
  Object.defineProperty(Navigator.prototype, 'clipboard', { get: () => clipboard, configurable: true });
  document.execCommand = (name) => {
    clip.older++;
    const box = document.activeElement;
    if (older && name === 'copy') clip.text = box.value.slice(box.selectionStart, box.selectionEnd);
    return older;
  };
}

/** In the page: `window.mics` are all that ever listened. `available` is what the browser answers, or undefined for one that can't be asked. */
function standInForSpeech(available) {
  delete window.SpeechRecognition;
  delete window.webkitSpeechRecognition;
  window.mics = [];
  window.asked = [];
  window.installs = 0;
  if (available === null) return;
  window.SpeechRecognition = class {
    constructor() { this.calls = []; this.results = []; window.mics.push(this); }

    start() { this.calls.push('start'); if (window.noStart) throw new Error('no'); }

    stop() { this.calls.push('stop'); setTimeout(() => this.onend?.({})); }

    abort() { this.calls.push('abort'); setTimeout(() => { this.onerror?.({ error: 'aborted' }); this.onend?.({}); }); }

    hears(words) {
      this.results.push(Object.assign([{ transcript: words }], { isFinal: true }));
      this.onresult?.({ resultIndex: 0, results: this.results }); // some browsers send the old ones again
    }

    fails(error) { this.onerror?.({ error }); this.onend?.({}); }
  };
  window.SpeechRecognition.install = async () => { window.installs++; };
  if (available !== undefined) window.SpeechRecognition.available = async (options) => { window.asked.push(options); return available; };
}

/**
 * The page at its title with `?beta`. `clipboard` says whether the browser lets the page `write` and `read`, where null is a
 * browser that can't read, and whether the `older` way of copying works. `speech` is false for a browser without it.
 */
export async function beta({ url = `${PAGE}?beta`, title = true, clipboard, speech = true, available, ...options } = {}) {
  const app = await open({
    url, title, reducedMotion: 'reduce', ...options,
    before: async (page) => {
      await page.context().route(/^(https?|wss?):/, (route) => route.fulfill({ contentType: 'text/html', body: '<title>there</title>' }));
      await page.addInitScript(standInForClipboard, { write: true, read: true, older: true, ...clipboard });
      await page.addInitScript(standInForSpeech, speech ? available : null);
      await page.addInitScript(() => {
        window.heard = [];
        addEventListener('DOMContentLoaded', () => {
          const said = document.getElementById('said');
          if (said) new MutationObserver(() => { if (said.textContent) window.heard.push(said.textContent); }).observe(said, { childList: true });
        });
      });
      await options.before?.(page);
    },
  });
  const { page } = app;
  /** Press, once a press here counts. */
  app.go = async (selector) => {
    await page.waitForTimeout(350);
    await app.press(selector);
  };
  app.shows = (id) => page.isVisible(`#${id}`);
  /** What was said since this was last asked. */
  app.heard = async () => { await page.waitForTimeout(80); return page.evaluate(() => window.heard.splice(0)); };
  app.clip = () => page.evaluate(() => window.clip.text);
  /** Write a description and copy the request. */
  app.request = async (words = BEACH.words) => {
    if (!await app.shows('describe')) await app.go('#describe-title');
    if (await app.shows('row-1')) await app.go('#row-1');
    await page.fill('#words', words);
    await app.go('#copy');
    await page.waitForTimeout(50);
  };
  /** Press Paste with this on the clipboard. */
  app.paste = async (answer = BEACH.answer) => {
    await page.evaluate((text) => { window.clip.text = text; }, typeof answer === 'string' ? answer : JSON.stringify(answer));
    await app.go('#paste');
    await page.waitForTimeout(80);
  };
  /** From the title to the pictures, or with `flakes` to the flakes, all of them or the first. */
  app.describe = async ({ words, answer, flakes = 'all' } = {}) => {
    await app.request(words);
    await app.paste(answer);
    if (!flakes) return;
    await app.go('#make');
    if (flakes === 'all') await app.ready();
    else await page.waitForSelector('#flakes button', { timeout: 60_000 });
  };
  app.ready = () => page.waitForFunction(() => document.getElementById('making').textContent !== 'Making flakes.' && document.getElementById('choices').getClientRects().length, null, { timeout: 90_000 });
  app.names = () => page.evaluate(() => [...document.querySelectorAll('#flakes button')].map((e) => e.getAttribute('aria-label')));
  app.pictures = () => page.evaluate(() => [...document.querySelectorAll('#flakes .outline')].map((e) => e.getAttribute('d')));
  /** The pictures to select: name, and whether each is selected. */
  app.tiles = () => page.evaluate(() => [...document.querySelectorAll('#tiles button')].map((e) => [e.getAttribute('aria-label'), e.getAttribute('aria-pressed') === 'true']));
  /** What is kept for a reload. */
  app.kept = () => page.evaluate(() => JSON.parse(sessionStorage.getItem('paper-snowflake-studio describe')));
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
    const [before, now] = [await readFile(file, 'utf8')].flatMap((text) => [text, change(text)]);
    if (before === now) throw new Error(`nothing changed in ${name}`);
    await writeFile(file, now);
  }
  execFileSync(process.execPath, [join(folder, 'build.mjs')], { stdio: 'pipe' });
  return pathToFileURL(join(folder, 'dist/paper-snowflake-studio.html')).href;
}

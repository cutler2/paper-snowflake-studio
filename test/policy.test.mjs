// The content security policy of the built page: what it says, and what a browser makes of it. The rest of the browser
// tests show that the app still works under it, printing, sharing and the falling flake included.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { open } from './browser.mjs';

const read = (name) => readFile(new URL(`../dist/${name}`, import.meta.url), 'utf8');

test('23: the policy names the page\'s one script and nothing to connect to, and comes before anything it governs', async () => {
  for (const name of ['paper-snowflake-studio.html', 'site/index.html']) {
    const html = await read(name);
    const [, policy] = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/);
    const scripts = [...html.matchAll(/<script>([^]*?)<\/script>/g)].map((m) => m[1]);
    assert.equal(scripts.length, 1);
    const hash = createHash('sha256').update(scripts[0]).digest('base64');
    assert.deepEqual(policy.split('; '), [
      "default-src 'none'", `script-src 'sha256-${hash}'`, "style-src 'unsafe-inline'", "img-src 'self' data: blob:",
      "base-uri 'none'", "form-action 'none'",
    ], name);
    assert.ok(html.indexOf(policy) < html.search(/<(link|style|script|title)/), name);
  }
});

test('23: with and without the flag, nothing from another address runs, loads or is reached', async () => {
  for (const flag of ['', '?beta']) {
    const url = new URL(`../dist/paper-snowflake-studio.html${flag}`, import.meta.url).href;
    const reached = [];
    const { page } = await open({
      url,
      before: (page) => page.context().route(/^(https?|wss?):/, (route) => {
        reached.push(new URL(route.request().url()).origin);
        return route.fulfill({ headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: 'ok' });
      }),
    });
    const found = await page.evaluate(async () => {
      const ask = (address) => fetch(address, { method: 'POST' }).then((r) => r.status, () => 'blocked');
      const load = (tag, fields) => new Promise((done) => {
        const element = Object.assign(document.createElement(tag), fields, { onload: () => done('loaded'), onerror: () => done('blocked') });
        document.body.append(element);
      });
      const inline = document.createElement('script');
      inline.textContent = 'window.ran = true';
      document.body.append(inline);
      return {
        request: await ask('https://example.com/collect'),
        app: await ask('https://chatgpt.com/'),
        socket: await new Promise((done) => { const one = new WebSocket('wss://example.com'); one.onopen = () => done('open'); one.onerror = () => done('blocked'); }),
        script: await load('script', { src: 'https://example.com/a.js' }),
        image: await load('img', { src: 'https://example.com/a.png' }),
        style: await load('link', { rel: 'stylesheet', href: 'https://example.com/a.css' }),
        inline: window.ran ?? 'blocked',
      };
    });
    assert.deepEqual(found, { request: 'blocked', app: 'blocked', socket: 'blocked', script: 'blocked', image: 'blocked', style: 'blocked', inline: 'blocked' }, flag);
    assert.deepEqual(reached, [], flag);
  }
});

// Speak, with a stand-in for the browser's speech recognition. The numbers are the criteria of `changes/010-bring-your-ai/spec.md`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { beta } from './describing.mjs';
import { active } from './screen.mjs';

/** What the microphone was told so far, for the last time it was used. */
const calls = (page) => page.evaluate(() => window.mics.at(-1)?.calls ?? null);
const hears = (page, words) => page.evaluate((text) => window.mics.at(-1).hears(text), words);
const listens = async (app) => [await app.page.innerText('#speak'), await app.shows('listening')];
const [ON, OFF] = [['Stop', true], ['Speak', false]];

test('9: without speech recognition there is no Speak button, and nothing in its place', async () => {
  const app = await beta({ speech: false });
  await app.go('#describe-title');
  assert.equal(await app.page.locator('#speak, #listening').count(), 0);
  const [field, words] = await app.page.evaluate(() => ['field', 'words'].map((id) => document.getElementById(id).getBoundingClientRect().height));
  assert.ok(field - words <= 4, `${field - words} points more than the words`);
});

test('9: the microphone starts on a tap only, and finished words are added after those there, each once', async () => {
  const app = await beta();
  const { page } = app;
  await app.go('#describe-title');
  await page.fill('#words', 'Our dog ');
  assert.deepEqual([await page.evaluate(() => window.mics.length), await listens(app)], [0, OFF]);
  await app.go('#speak');
  assert.deepEqual([await calls(page), await listens(app), await active(page)], [['start'], ON, 'speak']);
  assert.deepEqual(await page.evaluate(() => { const { lang, continuous, interimResults } = window.mics[0]; return [lang, continuous, interimResults, document.getElementById('listening').getAttribute('aria-hidden')]; }), [await page.evaluate(() => navigator.language), true, false, 'true']);
  await app.heard();
  await hears(page, ' and the beach');
  await hears(page, 'at night ');
  assert.deepEqual([await page.inputValue('#words'), await app.heard()], ['Our dog and the beach at night', []]);
  await app.go('#speak');
  await page.waitForTimeout(50);
  assert.deepEqual([await calls(page), await listens(app), await active(page), await app.heard()], [['start', 'stop'], OFF, 'speak', ['and the beach at night']]);
  // The last words may come after Stop.
  await app.go('#speak');
  await page.evaluate(() => { const mic = window.mics.at(-1); mic.stop = () => { mic.hears('in June'); mic.onend({}); }; });
  await app.go('#speak');
  assert.deepEqual([await page.inputValue('#words'), await listens(app)], ['Our dog and the beach at night in June', OFF]);
  // A double tap starts it once and does not stop it.
  await page.waitForTimeout(350);
  const count = await page.evaluate(() => window.mics.length);
  const { x, y, width, height } = await page.locator('#speak').boundingBox();
  for (let i = 0; i < 2; i++) await page.touchscreen.tap(x + width / 2, y + height / 2);
  await page.waitForTimeout(50);
  assert.deepEqual([await page.evaluate(() => window.mics.length), await listens(app), app.errors], [count + 1, ON, []]);
});

test('9: going over 200 ends listening and cuts no word off', async () => {
  const app = await beta();
  const { page } = app;
  await app.go('#describe-title');
  await page.fill('#words', 'a'.repeat(195));
  await app.go('#speak');
  await app.heard();
  await hears(page, 'snowflakes');
  const message = '6 characters too long. Pick the one or two things that matter most.';
  assert.deepEqual([await page.inputValue('#words'), await page.innerText('#words-left'), await listens(app), await calls(page), await app.heard()], [`${'a'.repeat(195)} snowflakes`, message, OFF, ['start', 'abort'], [`snowflakes ${message}`]]);
});

test('9: listening ends on copying, on Close, under Privacy and when the page is hidden, and later words are ignored', async () => {
  const hide = (page) => page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  for (const [how, end] of [['copy', (app) => app.go('#copy')], ['close', (app) => app.go('#close-describe')], ['Privacy', (app) => app.go('#describe-privacy')], ['myself', (app) => app.go('#design-myself')], ['hidden', (app) => hide(app.page)]]) {
    const app = await beta();
    const { page } = app;
    await app.go('#describe-title');
    await page.fill('#words', 'Our dog');
    await app.go('#speak');
    await end(app);
    await page.waitForTimeout(80);
    await hears(page, 'too late');
    assert.deepEqual([await calls(page), await page.inputValue('#words'), await page.evaluate(() => document.getElementById('words-message').textContent), await page.evaluate(() => document.getElementById('speak').textContent), app.errors], [['start', 'abort'], 'Our dog', '', 'Speak', []], how);
  }
});

test('9: each way that Speak fails has its words, spoken once', async () => {
  const REFUSED = "The microphone isn't allowed. You can change this in your browser's settings.";
  const NOTHING = 'Nothing was heard. Try again.';
  const BROKEN = "Speak isn't working here. Type instead.";
  const app = await beta();
  const { page } = app;
  await app.go('#describe-title');
  for (const [error, words] of [['not-allowed', REFUSED], ['no-speech', NOTHING], ['network', BROKEN], ['service-not-allowed', BROKEN], ['audio-capture', BROKEN], ['aborted', BROKEN], [null, NOTHING]]) {
    await app.go('#speak');
    assert.equal(await page.innerText('#words-message'), '');
    await app.heard();
    await page.evaluate((one) => (one ? window.mics.at(-1).fails(one) : window.mics.at(-1).onend({})), error);
    assert.deepEqual([await page.innerText('#words-message'), await app.heard(), await listens(app)], [words, [words], OFF], `${error}`);
  }
  await page.evaluate(() => { window.noStart = true; });
  await app.go('#speak');
  assert.deepEqual([await page.innerText('#words-message'), await listens(app), app.errors], [BROKEN, OFF, []]);
});

test('10: speech is recognized on the device exactly when the browser says that it can be, which is asked once, on the first press, and nothing is downloaded', async () => {
  for (const [available, local] of [['available', true], ['downloadable', undefined], ['downloading', undefined], ['unavailable', undefined], [undefined, undefined]]) {
    const app = await beta({ available });
    const { page } = app;
    await app.go('#describe-title');
    assert.deepEqual(await page.evaluate(() => window.asked), []);
    for (let i = 0; i < 2; i++) {
      await app.go('#speak');
      await page.waitForTimeout(30);
      assert.deepEqual([await calls(page), await page.evaluate(() => window.mics.at(-1).processLocally)], [['start'], local], `${available}`);
      await app.go('#speak');
      await page.waitForTimeout(30);
    }
    const lang = await page.evaluate(() => navigator.language);
    assert.deepEqual(await page.evaluate(() => [window.asked, window.installs]), [available ? [{ langs: [lang], processLocally: true }] : [], 0]);
  }
});

test('Stop, or leaving, while the browser is still being asked leaves the microphone off', async () => {
  for (const end of ['#speak', '#close-describe']) {
    const app = await beta({ available: 'available' });
    const { page } = app;
    await page.evaluate(() => { window.SpeechRecognition.available = () => new Promise((done) => { window.letGo = done; }); });
    await app.go('#describe-title');
    await app.go('#speak');
    assert.deepEqual(await listens(app), ON);
    await app.go(end);
    await page.evaluate(() => window.letGo('available'));
    await page.waitForTimeout(50);
    assert.deepEqual([(await calls(page)).includes('start'), await page.evaluate(() => document.getElementById('speak').textContent), app.errors], [false, 'Speak', []], end);
  }
});

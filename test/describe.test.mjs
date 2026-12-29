// Describe, from the button to the flake in the designer. The numbers are the criteria of `changes/007-describe-your-flake/spec.md`.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { DIAMOND, open } from './browser.mjs';
import { KEY, MARK, errorOf } from './claude.mjs';
import { PAGE, SPEC, answers, beta, rebuilt, refuses, saved } from './describing.mjs';
import { DESIGN, active, back, computer, isTitle, where } from './screen.mjs';

const wide = computer();
const FITTING = 'Fitting them into flakes.';
const WAITING = 'Claude is drawing your pictures. This can take a minute.';
const wordsOf = (page, id) => page.evaluate((name) => document.getElementById(name).innerText.split(/\n+/).map((line) => line.trim()).filter(Boolean), id);
const value = (page) => page.inputValue('#words');

test('1: without the flag nothing of Describe is in the page, and with it in any form it shows for that visit only', async () => {
  const context = await open({ title: true });
  const { page } = context;
  for (const query of ['', '?other=1', '?beta', '?beta=1', '?x=1&beta', '']) {
    await page.goto(PAGE + query);
    const on = /beta/.test(query);
    assert.equal(await page.isVisible('#describe-title'), on, query);
    const seen = await page.evaluate(() => {
      const all = [...document.body.querySelectorAll('*:not(script)')];
      return all.flatMap((e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.data)
        .concat(['aria-label', 'title', 'alt', 'href', 'placeholder'].map((name) => e.getAttribute(name) ?? ''))).join(' ');
    });
    assert.equal(/describe|claude|anthropic|\bbeta\b|api key/i.test(seen), on, query);
    if (!on) assert.equal(await page.locator('[data-beta]').count(), 0);
  }
  assert.deepEqual([context.requests.filter((url) => !/^(file|data|blob):/.test(url)), context.errors], [[], []]);
});

test('1: with the setting on, everyone has it', async () => {
  const url = await rebuilt({ 'config.js': (text) => text.replace('DESCRIBE_FOR_ALL = false', 'DESCRIBE_FOR_ALL = true') });
  const { page } = await open({ url, title: true });
  assert.ok(await page.isVisible('#describe-title'));
});

test('a trial that asks in another way and needs no key has no key screen, no way to remove one and no notice', async () => {
  const url = await rebuilt({ 'ask.js': () => `export const needsKey = false;
    export const ask = async (words, key, signal) => { window.got = [words, key, signal instanceof AbortSignal]; return ${JSON.stringify(saved[0].answer)}; };` });
  for (const options of [{}, wide]) {
    const app = await beta({ url: `${url}?beta`, ...options });
    const { page } = app;
    assert.deepEqual((await wordsOf(page, 'describe-title')).join(' '), 'Describe Beta');
    await app.describe('A dog');
    assert.deepEqual(await page.evaluate(() => window.got), ['A dog', '', true]);
    assert.equal(await page.locator('#key, #get-key, #remove-key, #here-needs, #title-needs').count(), 0);
    await app.go('#flakes button');
    await app.go('#home');
    await page.waitForTimeout(350);
    await app.newFlake('start-over');
    await app.go('#play-design');
    assert.ok(await app.shows('describe-here'));
    await page.evaluate(() => dispatchEvent(new Event('pagehide')));
    assert.deepEqual([app.asked, app.errors], [[], []]);
  }
});

test('2, 8: every screen has the words of the spec and no others, and the links lead where it says, each in a new tab', async () => {
  const app = await beta();
  const { page, context } = app;
  assert.deepEqual(await wordsOf(page, 'describe-title'), ['Describe Beta', 'Needs a Claude API key']);
  await app.go('#describe-title');
  const [, uses, straight] = SPEC.match(/- "(Describe uses Claude[^"]+)"\n- "(Your key goes[^"]+)"/);
  assert.deepEqual(await wordsOf(page, 'key'), ['Add your Claude key', 'Beta', 'Close', uses, straight, 'Claude API key', 'Continue', 'How to get a key', 'Privacy', 'Design it myself']);
  await page.fill('#key-field', 'half a k');
  await app.go('#to-get-key');
  const steps = [...SPEC.matchAll(/^\d\. "(.+)" (https:\S+)$/gm)];
  assert.equal(steps.length, 4);
  assert.deepEqual(await wordsOf(page, 'get-key'), ['How to get a key', 'Close', ...steps.map(([, words]) => words.replace(/[[\]]/g, '')), 'Each design costs less than 50 cents, paid to Anthropic.']);
  for (const [, words, address] of steps) {
    const name = words.match(/\[(.+)\]/)[1];
    const link = page.getByRole('link', { name: `${name} (opens in a new tab)`, exact: true });
    assert.deepEqual(await link.evaluate((e) => [e.textContent, e.getAttribute('href'), e.rel]), [name, address, 'noopener noreferrer']);
    const [tab] = await Promise.all([context.waitForEvent('page'), link.tap()]);
    assert.equal(context.pages().length, 2);
    await tab.close();
  }
  await app.go('#close-get-key');
  assert.deepEqual([await page.inputValue('#key-field'), await active(page)], ['half a k', 'to-get-key']);
  await page.fill('#key-field', KEY);
  await app.go('#continue');
  assert.deepEqual(await wordsOf(page, 'describe'), ['What is your flake about?', 'Beta', 'Close', 'Style', 'Geometric', 'Natural', 'Crystal', 'Design it', 'Remove my key', 'Privacy']);
  assert.deepEqual(await page.evaluate(() => [document.querySelector('#styles [aria-checked=true]').value, document.getElementById('words').placeholder]), ['natural', '']);
  const answer = app.hold();
  await page.fill('#words', 'A cat');
  await app.go('#design-it');
  assert.deepEqual(await wordsOf(page, 'describe'), ['What is your flake about?', 'Beta', 'Close', 'Style', 'Geometric', 'Natural', 'Crystal', WAITING, 'Stop', 'Remove my key', 'Privacy']);
  answer();
  await page.waitForSelector('#pick:not([hidden])');
  await app.ready();
  const shown = await wordsOf(page, 'pick');
  assert.deepEqual([shown.slice(0, 5), shown.slice(-2)], [['Pick one', 'Back', 'Geometric', 'Natural', 'Crystal'], ['Tap the one you like', saved[3].answer.left_out]]);
  assert.deepEqual(app.errors, []);
});

test('5, 6, 22: the key is asked for once a visit, hidden, and gone from the page after Continue, also from what the field can take back', async () => {
  for (const options of [{}, wide]) {
    const app = await beta(options);
    const { page } = app;
    await app.go('#describe-title');
    assert.deepEqual([await active(page), await page.evaluate(() => { const e = document.getElementById('key-field'); return [e.type, e.form, e.autocomplete, e.spellcheck]; })], ['key-title', ['password', null, 'off', false]]);
    for (const typed of ['', '   ']) {
      await page.fill('#key-field', typed);
      await app.go('#continue');
      assert.deepEqual([await page.innerText('#key-message'), await app.said(), await app.shows('key')], ['Paste your key first.', 'Paste your key first.', true]);
    }
    // A press, as by a finger or a mouse, puts the focus in the field.
    await app.go('#key-field');
    assert.equal(await active(page), 'key-field');
    await page.keyboard.type(`  ${KEY} `);
    await page.keyboard.press('Enter');
    assert.deepEqual([await app.shows('key'), await app.shows('describe'), await active(page), app.asked.length], [false, true, 'describe-heading', 0]);
    const html = () => page.evaluate(() => document.documentElement.outerHTML + [...document.querySelectorAll('input, textarea')].map((e) => e.value).join());
    assert.ok(!(await html()).includes(KEY));
    // Close leads to the button, and then the description opens at once.
    await app.go('#words');
    assert.equal(await active(page), 'words');
    await app.go('#close-describe');
    assert.deepEqual([await isTitle(page), await active(page)], [true, 'describe-title']);
    await app.go('#describe-title');
    assert.ok(await app.shows('describe'));
    await app.go('#remove-key');
    await page.focus('#key-field');
    for (const undo of ['Control+z', 'Control+z', 'Control+z']) await page.keyboard.press(undo);
    assert.equal(await page.inputValue('#key-field'), '');
    // Closed half way, the field is empty.
    await page.fill('#key-field', KEY);
    await app.go('#close-key');
    assert.ok(!(await html()).includes(KEY));
    assert.deepEqual(app.errors, []);
  }
});

test('3, 7: neither Describe nor Design it myself plays the demo, and Design still does', async () => {
  for (const way of ['title', 'designer']) {
    const app = await beta({ demo: true });
    const { page } = app;
    if (way === 'designer') {
      await app.go('#play-design');
      await app.go('#skip-demo');
      await app.go('#describe-here');
    } else await app.go('#describe-title');
    await app.go('#design-myself');
    assert.deepEqual([await where(page), await app.shows('demo'), await app.shows('level')], [DESIGN, false, false]);
    if (way === 'designer') continue;
    await app.go('#home');
    await app.go('#play-design');
    assert.ok(await app.shows('demo'));
  }
});

test('4: in the designer Describe is there on blank paper only, and never while something waits', async () => {
  for (const options of [{}, wide]) {
    const app = await beta({ title: false, ...options });
    const { page } = app;
    const there = () => Promise.all(['describe-here', 'here-needs', 'pick-another'].map(app.shows));
    const [yes, no] = [[true, true, false], [false, false, false]];
    assert.deepEqual(await there(), yes);
    await app.drag([[30, 0], [36, 10], [44, 0]]);
    assert.ok(await app.shows('cancel'));
    assert.deepEqual(await there(), no, 'a line waits');
    await app.go('#cut');
    assert.deepEqual(await there(), no, 'a cut');
    await app.step('undo');
    assert.deepEqual(await there(), yes, 'after Undo');
    await app.shapes(options.mouse ? 'house' : undefined);
    assert.deepEqual(await there(), no, 'a shape or the sheet');
    await app.go(options.mouse ? '#cancel' : '#close-shapes');
    await app.cut(DIAMOND);
    await app.unfold();
    await app.newFlake();
    assert.deepEqual(await there(), yes, 'after New flake');
    await app.go('#describe-here');
    await app.go('#close-key');
    assert.deepEqual([await where(page), await active(page), app.errors], [DESIGN, 'describe-here', []]);
  }
});

test('9: characters are counted without the spaces round them, an emoji as one, and more than 200 are not sent', async () => {
  const app = await beta();
  const { page } = app;
  await app.toDescription();
  const counter = () => page.innerText('#words-left');
  const can = async () => await page.getAttribute('#design-it', 'aria-disabled') !== 'true';
  const TOO = 'too long. Pick the one or two things that matter most.';
  for (const one of ['a', '\u{1F431}', '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}']) {
    for (const [count, words] of [[159, ''], [160, '40 characters left'], [199, '1 character left'], [200, '0 characters left'], [201, `1 character ${TOO}`], [262, `62 characters ${TOO}`]]) {
      await page.fill('#words', ` \n ${one.repeat(count)}  `);
      assert.deepEqual([await counter(), await can()], [words, count <= 200], `${count} of ${one}`);
    }
  }
  await page.waitForTimeout(350);
  await page.locator('#design-it').tap({ force: true });
  assert.equal(await app.said(), `62 characters ${TOO}`);
  for (const empty of ['', ' \n ']) {
    await page.fill('#words', empty);
    await app.go('#design-it');
    assert.deepEqual([await page.innerText('#describe-message'), await app.said()], ['Write something first.', 'Write something first.']);
  }
  await page.fill('#words', 'A');
  assert.equal(await page.innerText('#describe-message'), '', 'typing takes the message away');
  // It is spoken at 40, 20 and 10 left and on going over, and at no other key.
  await page.fill('#words', 'a'.repeat(158));
  await page.evaluate(() => {
    window.heard = [];
    new MutationObserver(() => { const { textContent } = document.getElementById('said'); if (textContent) window.heard.push(textContent); }).observe(document.getElementById('said'), { childList: true });
  });
  await page.focus('#words');
  await page.keyboard.press('Control+End');
  for (let i = 0; i < 45; i++) await page.keyboard.type('b', { delay: i % 5 ? 0 : 60 });
  await page.waitForTimeout(80);
  assert.deepEqual(await page.evaluate(() => window.heard), ['40 characters left', '20 characters left', '10 characters left', `1 character ${TOO}`]);
  assert.deepEqual([app.asked, app.errors], [[], []]);
});

test('10, 11: one press or a double tap makes one request, and Stop, Close, Back and Escape each end it and keep the words', async () => {
  for (const options of [{}, wide]) {
    const app = await beta(options);
    const { page } = app;
    await app.toDescription();
    await page.fill('#words', 'A cat');
    await page.waitForTimeout(350);
    const ended = () => page.evaluate(() => ['design-it', 'stop-asking', 'wait'].map((id) => !document.getElementById(id).hidden).concat(document.getElementById('words').readOnly));
    const late = [];
    for (const [i, end] of [() => app.go('#stop-asking'), () => app.go('#close-describe'), () => back(page), () => page.keyboard.press('Escape')].entries()) {
      if (!await app.shows('describe')) await app.go('#describe-title');
      late.push(app.hold());
      const { x, y, width, height } = await page.locator('#design-it').boundingBox();
      await page.waitForTimeout(350);
      for (let k = 0; k < 2; k++) await (options.mouse ? page.mouse.click(x + width / 2, y + height / 2) : page.touchscreen.tap(x + width / 2, y + height / 2));
      assert.deepEqual([await ended(), await active(page), await app.said()], [[false, true, true, true], 'stop-asking', WAITING]);
      await page.waitForTimeout(100);
      assert.equal(app.asked.length, i + 1);
      await end();
      if (!i) assert.equal(await active(page), 'design-it');
      assert.deepEqual([await ended(), await value(page)], [[true, false, false, false], 'A cat']);
    }
    for (const answer of late) answer();
    await page.waitForTimeout(300);
    assert.deepEqual([await isTitle(page), await page.innerText('#describe-message'), await page.locator('#flakes button').count(), app.faults()], [true, '', 0, []]);
  }
});

test('12: flakes come one by one, each in its own place, move nothing, and can be picked before the last is there', async () => {
  for (const options of [{}, wide]) {
    const app = await beta(options);
    const { page } = app;
    await app.toDescription();
    await page.fill('#words', 'Our beach trip and our dog');
    app.reply = answers(saved[0].answer);
    await page.waitForTimeout(350);
    await app.cdp.send('Emulation.setCPUThrottlingRate', { rate: 5 });
    await app.press('#design-it');
    const seen = await page.evaluate(() => new Promise((done) => {
      const all = [];
      const look = () => {
        const places = [...document.querySelectorAll('#flakes > div')];
        if (places.every((e) => e.firstChild) && places[0].getClientRects().length) {
          const now = { ready: places.map((e) => Boolean(e.querySelector('button'))), levels: places.map((e) => e.querySelector('b')?.textContent), boxes: places.map((e) => { const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height].map(Math.round).join(); }).join(' '), hint: document.getElementById('pick-hint').textContent };
          if (all.at(-1)?.ready.join() !== now.ready.join()) all.push(now);
        }
        if (all.at(-1)?.ready.filter(Boolean).length === 2) done(all);
        else requestAnimationFrame(look);
      };
      look();
    }));
    assert.deepEqual(seen.map(({ ready }) => ready), [[false, false, false, false], [true, false, false, false], [true, true, false, false]]);
    assert.deepEqual(seen[0].levels, ['Easy', 'Medium', 'Hard', 'Expert']);
    assert.ok(seen.every(({ hint, boxes }) => hint === FITTING && boxes === seen[0].boxes));
    await app.press('#flakes button');
    await app.cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    assert.deepEqual([await where(page), await app.level(), app.errors], [DESIGN, 'Easy', []]);
  }
});

test('13, 14, 17, 18: the flakes by level, styles without a request, picking, Undo down to the picked flake, and Pick another', async () => {
  for (const options of [{}, wide]) {
    const app = await beta(options);
    const { page } = app;
    await app.describe('Grandma’s garden');
    assert.equal(await active(page), 'pick-title');
    const natural = [await app.names(), await app.pictures()];
    const LEVELS = ['Easy', 'Medium', 'Hard', 'Expert'];
    const levels = natural[0].map((name) => name.match(/^(\w+): .+/)[1]);
    assert.ok(levels.length >= 3);
    assert.deepEqual(levels, LEVELS.filter((level) => levels.includes(level)));
    assert.equal(await app.said(), `${levels.length} flakes. Pick one. ${saved[3].answer.left_out}`);
    // By the arrow keys, and back within a second.
    await page.focus('#styles [value=natural]');
    await page.keyboard.press('ArrowRight');
    assert.equal(await active(page), 'Crystal');
    await app.ready();
    const crystal = await app.pictures();
    assert.notDeepEqual(crystal, natural[1]);
    assert.match(await app.said(), /^\d flakes?\. Pick one\.$/, 'what was left out is said once');
    const began = Date.now();
    await app.go('#styles [value=natural]');
    assert.deepEqual([await app.names(), await app.pictures()], natural);
    assert.ok(Date.now() - began < 1350);
    assert.equal(app.asked.length, 1);

    const pickLast = async () => { await app.go('#flakes button >> nth=-1'); await page.waitForTimeout(100); };
    await pickLast();
    const chosen = async () => [await where(page), await active(page), await app.level(), await app.shows('steps'), await app.shows('pick-another'), await app.shows('here-needs'), await page.getAttribute('#app', 'data-view')];
    assert.deepEqual(await chosen(), [DESIGN, 'stage', levels.at(-1), false, true, false, 'whole']);
    assert.match(await app.said(), new RegExp(`^${levels.at(-1)}, \\d+ cuts?$`));
    const flake = await app.drawn();
    assert.equal(flake, natural[1].at(-1));

    // Closing the choices leaves it, and picking another replaces it.
    await app.go('#pick-another');
    assert.deepEqual([[await app.names(), await app.pictures()], await value(page), await active(page)], [natural, 'Grandma’s garden', 'pick-title']);
    if (!options.mouse) await app.go('#close-pick');
    await app.go('#close-describe');
    assert.deepEqual([await where(page), await app.drawn(), await active(page)], [DESIGN, flake, 'pick-another']);
    await app.go('#pick-another');
    await app.go('#flakes button');
    assert.deepEqual([await app.level(), await app.shows('steps')], [levels[0], false]);
    const easy = await app.drawn();
    let own = 0;
    for (const [from, to] of [[88, 97], [70, 76], [60, 66], [50, 56], [40, 46], [30, 36], [20, 26]]) {
      for (const turn of [0, Math.PI / 6]) {
        if (own === 2) break;
        const before = await app.drawn();
        const at = ([r, a]) => [r * Math.cos(turn + a), r * Math.sin(turn + a)];
        await app.cut([[from, 0], [(from + to) / 2, 7 / from], [to, 0]].map(at));
        if (await app.shows('cancel')) await app.press('#cancel');
        if (await app.drawn() !== before) own++;
        assert.equal(await app.shows('pick-another'), own === 0);
      }
    }
    assert.equal(own, 2);
    for (let i = 0; i < 2; i++) await app.step('undo');
    assert.deepEqual([await app.drawn(), await app.can('undo'), await app.shows('pick-another')], [easy, false, true]);
    await page.keyboard.press('Control+z');
    assert.equal(await app.drawn(), easy);
    // Finished, shared and printed like any other. Leaving asks first.
    await app.unfold();
    const [file] = await Promise.all([page.waitForEvent('download'), app.press('#share')]);
    assert.equal(file.suggestedFilename(), 'snowflake.png');
    await app.printScreen();
    assert.equal(await page.evaluate(() => document.querySelectorAll('#paper svg').length > 0), true);
    const asks = [];
    page.on('dialog', (d) => { asks.push(d.type()); d.accept(); });
    await page.reload();
    assert.deepEqual([asks, app.asked.length, app.errors], [['beforeunload'], 1, []]);
  }
});

test('14: a level with nothing and a style with nothing have their lines', async () => {
  const url = (when) => rebuilt({ 'compose.js': (text) => text.replace('if (!pictures.length) return null;', `if (${when}) return null;`) });
  const never = `${await url('true')}?beta`;
  for (const options of [{}, wide]) {
    const app = await beta({ url: never, ...options });
    app.reply = answers({ ...saved[3].answer, left_out: '' });
    await app.toDescription();
    await app.page.fill('#words', 'Needles');
    await app.go('#design-it');
    await app.page.waitForSelector('#nothing:not([hidden])', { timeout: 60000 });
    assert.deepEqual([await app.page.innerText('#choices').then((text) => text.replace(/^Pick one\s+/, '').trim()), (await app.said()).split(`${FITTING} `).at(-1)], ['Nothing fits this style. Try another.', 'Nothing fits this style. Try another.']);
  }
  const app = await beta({ url: `${await url("level === 'Hard'")}?beta` });
  await app.describe();
  assert.equal(await app.page.innerText('#flakes > div >> nth=2'), 'Nothing fits Hard in this style.');
});

test('19: on a phone, Back and See your flakes show the same flakes again, until the words change', async () => {
  const app = await beta();
  const { page } = app;
  await app.describe();
  const flakes = await app.pictures();
  await app.go('#close-pick');
  assert.deepEqual([await app.shows('describe'), await active(page)], [true, 'see-flakes']);
  await app.go('#see-flakes');
  assert.deepEqual(await app.pictures(), flakes);
  await back(page);
  await page.fill('#words', 'Something else');
  assert.equal(await app.shows('see-flakes'), false);
  await page.fill('#words', 'Hockey season and our cat Milo ');
  assert.equal(await app.shows('see-flakes'), true);
  assert.equal(app.asked.length, 1);
});

test('20: each failure has its words, keeps the description, asks nothing again and shows nothing of the error', async () => {
  const [, table] = SPEC.match(/\| What happened \| Words \|\n\|---\|---\|\n([^]+?)\n\n/);
  const rows = table.split('\n').map((row) => row.split('|')[2].trim().replace(/^"|"$/g, ''));
  assert.equal(rows.length, 10);
  const [declined, offline, busy, limit, turnedDown, notAllowed, unusable, late, other] = rows;
  const cases = [
    [declined, answers({ declined: true, pictures: saved[0].answer.pictures, left_out: `${MARK} no` })], [declined, answers('', { stop: 'refusal' })],
    [offline, (route) => route.abort()], [offline, answers(saved[0].answer, { end: false })],
    ...[429, 500, 529].map((status) => [busy, refuses(status, errorOf('api_error'))]),
    [limit, refuses(402, errorOf('billing_error'))], [limit, refuses(429, errorOf('rate_limit_error', 'enforced_spend_limit_reached'))],
    [turnedDown, refuses(400, errorOf('invalid_request_error'))], [notAllowed, refuses(403, errorOf('permission_error'))],
    [unusable, answers(`{"declined": "${MARK}`)], [unusable, answers({ declined: false, pictures: [], left_out: MARK })], [unusable, answers(null)],
    [other, refuses(404, errorOf('not_found_error'))],
  ];
  const app = await beta();
  const { page } = app;
  await app.toDescription();
  await page.fill('#words', 'Our dog');
  const nothingOfIt = async () => assert.ok(!(await page.evaluate(() => document.documentElement.outerHTML)).includes(MARK) && !app.errors.join().includes(MARK) && !app.errors.join().includes(KEY));
  for (const [i, [words, reply]] of cases.entries()) {
    app.reply = reply;
    await app.go('#design-it');
    await page.waitForSelector('#describe-message:not(:empty)');
    assert.deepEqual([await page.innerText('#describe-message'), (await app.said()).replace(`${WAITING} `, ''), await active(page), await value(page), app.asked.length], [words, words, 'design-it', 'Our dog', i + 1], words);
    await nothingOfIt();
  }
  // A key that is not accepted is forgotten, and another leads back to the words.
  app.reply = refuses(401, errorOf('authentication_error'));
  await app.go('#design-it');
  await page.waitForSelector('#key:not([hidden])');
  const REFUSED = 'Claude did not accept this key. Check it, or make a new one.';
  assert.deepEqual([await page.innerText('#key-message'), (await app.said()).replace(`${WAITING} `, ''), await active(page), await page.inputValue('#key-field')], [REFUSED, REFUSED, 'key-title', '']);
  await nothingOfIt();
  await page.fill('#key-field', 'another');
  await app.go('#continue');
  assert.deepEqual([await app.shows('describe'), await value(page)], [true, 'Our dog']);
  // 3 minutes without an answer.
  app.hold();
  await page.clock.install();
  const asked = app.asked.length;
  await page.focus('#design-it');
  await page.keyboard.press('Enter'); // the clock of a tap is not the one that is stopped
  for (let i = 0; i < 100 && app.asked.length === asked; i++) await new Promise((done) => { setTimeout(done, 20); });
  assert.equal(app.asked.at(-1).headers['x-api-key'], 'another');
  await page.clock.runFor(179000);
  assert.ok(await app.shows('stop-asking'));
  await page.clock.runFor(1500);
  assert.deepEqual([await page.innerText('#describe-message'), app.faults()], [late, []]);
});

test('an answer that comes while Privacy lies over the description waits until that closes', async () => {
  for (const options of [{}, wide]) {
    const app = await beta(options);
    const { page } = app;
    await app.toDescription();
    await page.fill('#words', 'Our dog');
    for (const [reply, shown] of [[refuses(401, errorOf('authentication_error')), 'key'], [answers(saved[3].answer), 'choices']]) {
      const answer = app.hold(reply);
      await app.go('#design-it');
      await app.go('#describe-privacy');
      answer();
      await page.waitForTimeout(300);
      assert.deepEqual([await active(page), await page.evaluate(() => document.getElementById('privacy').inert)], ['about-describe', false]);
      if (shown === 'key') await app.go('#close-privacy');
      else await back(page);
      await page.waitForTimeout(100);
      assert.ok(await app.shows(shown), shown);
      if (shown === 'key') {
        await page.fill('#key-field', KEY);
        await app.go('#continue');
      }
    }
    // And Back still takes one screen at a time.
    if (!options.mouse) await back(page);
    await back(page);
    assert.deepEqual([await isTitle(page), app.faults()], [true, []]);
  }
});

test('an answer that comes behind Privacy is shown the way the window is when that closes', async () => {
  for (const [from, to, at] of [[[768, 1024], [1024, 768], 'choices'], [[1024, 768], [768, 1024], 'pick']]) {
    for (const turnsFirst of [true, false]) {
      const app = await beta({ viewport: { width: from[0], height: from[1] } });
      const { page } = app;
      const turn = async () => { await page.setViewportSize({ width: to[0], height: to[1] }); await page.waitForTimeout(150); };
      await app.toDescription();
      await page.fill('#words', 'Our dog');
      const answer = app.hold();
      await app.go('#design-it');
      await app.go('#describe-privacy');
      if (turnsFirst) await turn();
      answer();
      await page.waitForTimeout(300);
      if (!turnsFirst) await turn();
      await app.go('#close-privacy');
      await page.waitForTimeout(100);
      assert.deepEqual([await app.shows('describe-form'), await app.shows('pick'), await app.shows('choices')], [true, at === 'pick', true], `${from} to ${to}, ${turnsFirst}`);
      await app.ready();
      assert.equal((await app.names()).length, 4);
      assert.deepEqual(app.faults(), []);
    }
  }
});

test('an answer that comes behind Privacy opens nothing once Back has left the description too', async () => {
  for (const reply of [answers(saved[3].answer), refuses(401, errorOf('authentication_error'))]) {
    const app = await beta();
    const { page } = app;
    await app.toDescription();
    await page.fill('#words', 'Our dog');
    const answer = app.hold(reply);
    await app.go('#design-it');
    await app.go('#describe-privacy');
    answer();
    await page.waitForTimeout(300);
    await page.evaluate(() => history.go(-2));
    await page.waitForTimeout(300);
    assert.deepEqual([await isTitle(page), await app.shows('pick'), await app.shows('key'), app.faults()], [true, false, false, []]);
  }
});

test('Back from the flakes puts the focus on the heading if See your flakes is not there', async () => {
  const app = await beta();
  const { page } = app;
  await app.describe('Our dog');
  await app.go('#close-pick');
  assert.equal(await active(page), 'see-flakes');
  await app.go('#see-flakes');
  await app.go('#flakes button');
  await app.go('#pick-another');
  await app.go('#close-pick');
  await page.fill('#words', 'Our cat');
  await app.go('#close-describe');
  await app.go('#pick-another');
  await app.go('#close-pick');
  assert.deepEqual([await app.shows('see-flakes'), await active(page)], [false, 'describe-heading']);
});

test('21, 22: after a full session the key is found nowhere but in the requests to Anthropic, and is forgotten on removal, on a reload and on leaving', async () => {
  const app = await beta();
  const { page } = app;
  const logs = [];
  page.on('console', (m) => logs.push(m.text()));
  await app.toDescription();
  await page.fill('#words', 'Our dog');
  app.reply = refuses(529, errorOf('overloaded_error'));
  await app.go('#design-it');
  await page.waitForSelector('#describe-message:not(:empty)');
  app.reply = answers(saved[3].answer);
  await app.describe('Our dog');
  await app.go('#flakes button');
  await app.unfold();
  const [file] = await Promise.all([page.waitForEvent('download'), app.press('#share')]);
  const picture = await readFile(await file.path(), 'latin1');
  await app.printScreen();
  const sheet = await readFile(await app.pdf({ format: 'Letter' }), 'latin1');
  const sheetText = await page.innerHTML('#paper');
  await app.go('#close');
  await app.go('#edit');
  await app.go('#pick-another');
  await app.go('#close-pick');
  await app.go('#remove-key');
  assert.deepEqual([await page.innerText('#key-message'), await app.said()], ['Your key is removed.', 'Your key is removed.']);
  const kept = await page.evaluate(async () => JSON.stringify([
    document.documentElement.outerHTML, [...document.querySelectorAll('input, textarea')].map((e) => e.value), location.href, history.state, { ...localStorage }, { ...sessionStorage },
    document.cookie, await indexedDB.databases(), await caches.keys().catch(() => []), window.name,
  ]));
  for (const [name, text] of Object.entries({ kept, picture, sheet, sheetText, logs: logs.join(), errors: app.errors.join(), cookies: JSON.stringify(await app.context.cookies()) })) assert.ok(!text.includes(KEY), name);
  assert.ok(app.asked.length === 2 && app.asked.every(({ headers, body }) => headers['x-api-key'] === KEY && !body.includes(KEY) && !Object.entries(headers).some(([name, text]) => name !== 'x-api-key' && text.includes(KEY))));
  assert.ok(app.requests.every((url) => !url.includes(KEY)));
  await app.go('#close-key');
  assert.ok(!await app.shows('pick') && !await app.shows('key'));

  const other = await beta();
  await other.toDescription();
  await other.page.reload();
  await other.go('#describe-title');
  assert.ok(await other.shows('key'), 'after a reload');
  await other.page.fill('#key-field', KEY);
  await other.go('#continue');
  await other.page.goto('about:blank');
  await other.page.goBack();
  if (!await other.shows('describe')) await other.go('#describe-title');
  else {
    await other.page.fill('#words', 'Our dog');
    await other.go('#design-it');
  }
  assert.ok(await other.shows('key'), 'after Back');
  // As when the browser keeps the page: the description is still open, and no longer has a key.
  await other.page.fill('#key-field', KEY);
  await other.go('#continue');
  await other.page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true })));
  assert.equal(await other.shows('remove-key'), false);
  await other.page.fill('#words', 'Our dog');
  await other.go('#design-it');
  assert.deepEqual([await other.shows('key'), other.asked], [true, []]);
});

test('24: what Claude writes is shown as plain text, cut short, and runs nothing', async () => {
  const nasty = `<img src=x onerror="window.ran=1"><script>window.ran=1</script>${'x'.repeat(500)}`;
  const pictures = saved[3].answer.pictures.map((picture) => ({ ...picture, name: nasty, idea: nasty }));
  for (const options of [{}, wide]) {
    const app = await beta(options);
    const { page } = app;
    app.reply = answers({ declined: false, pictures, left_out: nasty });
    await app.describe();
    const seen = await page.evaluate(() => ({
      name: document.querySelector('#flakes span').textContent, left: document.getElementById('left-out').textContent, ran: window.ran,
      made: document.querySelectorAll('#choices :is(img, script)').length, wide: document.querySelector('.screen:not([hidden]) #choices').scrollWidth > document.getElementById('choices').clientWidth,
    }));
    assert.deepEqual(seen, { name: nasty.slice(0, 30), left: nasty.slice(0, 160), ran: undefined, made: 0, wide: false });
    assert.deepEqual(app.errors, []);
  }
});

test('27: turning a phone or resizing a window loses no words, flakes or request', async () => {
  const app = await beta(wide);
  const { page } = app;
  const size = async (width, height) => { await page.setViewportSize({ width, height }); await page.waitForTimeout(150); };
  await app.toDescription();
  await page.fill('#words', 'Our dog');
  const answer = app.hold();
  await app.go('#design-it');
  await size(390, 664);
  assert.deepEqual([await app.shows('stop-asking'), await value(page), await active(page)], [true, 'Our dog', 'stop-asking']);
  answer();
  await page.waitForSelector('#pick:not([hidden])');
  await app.ready();
  const flakes = await app.pictures();
  await size(844, 340);
  assert.ok(await app.shows('pick'));
  await size(1280, 720);
  assert.deepEqual([await app.shows('pick'), await app.shows('choices'), await app.shows('see-flakes'), await app.pictures(), await active(page)], [false, true, false, flakes, 'pick-title']);
  await size(390, 664);
  assert.deepEqual([await app.shows('pick'), await app.pictures()], [true, flakes]);
  await size(1280, 720);
  await page.focus('#words');
  await size(390, 664);
  assert.deepEqual([await app.shows('describe'), await app.shows('pick'), await app.shows('see-flakes'), await active(page)], [true, false, true, 'words']);
  await app.go('#see-flakes');
  await app.go('#flakes button');
  assert.deepEqual([await where(page), app.asked.length, app.errors], [DESIGN, 1, []]);
});

test('27: a window that gets smaller during a second request keeps the wait, whatever ends it, and never leaves old flakes to press', async () => {
  const second = { ...saved[0].answer, left_out: 'The second answer.' };
  for (const [from, to] of [[[1280, 720], [390, 664]], [[1024, 768], [768, 1024]]]) {
    for (const end of ['answer', 'failure', 'stop']) {
      const at = `${from} to ${to}, ${end}`;
      const app = await beta(computer(from));
      const { page } = app;
      await app.describe('Our dog');
      const old = await app.names();
      const release = app.hold(end === 'failure' ? refuses(529, errorOf('overloaded_error')) : answers(second));
      await app.go('#design-it');
      await page.focus('#flakes button');
      await page.setViewportSize({ width: to[0], height: to[1] });
      await page.waitForTimeout(150);
      assert.deepEqual([await app.shows('pick'), await app.shows('stop-asking'), await app.shows('see-flakes'), await active(page)], [false, true, false, 'describe-heading'], at);
      if (end === 'stop') await app.go('#stop-asking');
      release();
      if (end === 'answer') {
        await page.waitForSelector('#pick:not([hidden])');
        assert.deepEqual([await page.innerText('#left-out'), await active(page)], ['The second answer.', 'pick-title'], at);
        await app.ready();
        assert.notDeepEqual(await app.names(), old, at);
        await app.go('#close-pick');
      } else {
        await page.waitForSelector('#design-it:not([hidden])');
        await page.waitForTimeout(300);
        assert.deepEqual([await app.shows('pick'), await active(page)], [false, 'design-it'], at);
      }
      // Nothing is left waiting for Privacy to close.
      await app.go('#describe-privacy');
      await app.go('#close-privacy');
      await page.waitForTimeout(100);
      assert.deepEqual([await app.shows('describe'), await app.shows('pick')], [true, false], at);
      await app.go('#see-flakes');
      const shown = await app.names();
      if (end !== 'answer') assert.deepEqual(shown, old, at);
      await app.go('#flakes button');
      assert.deepEqual([await where(page), app.asked.length, app.faults()], [DESIGN, 2, []], at);
      await app.context.close();
    }
  }
});

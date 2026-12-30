// Describe, from the button to the flake in the designer. The numbers are the criteria of `changes/010-bring-your-ai/spec.md`.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { requestFor } from '../src/request.js';
import { DIAMOND, open } from './browser.mjs';
import { BEACH, PAGE, SPEC, beta, rebuilt, saved } from './describing.mjs';
import { DESIGN, active, back, computer, isTitle, where } from './screen.mjs';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X)';
const wide = computer();
const BOTH = [{}, wide];
const wordsOf = (page, id) => page.evaluate((name) => document.getElementById(name).innerText.split(/\n+/).map((line) => line.trim()).filter(Boolean), id);
const value = (page) => page.inputValue('#words');
const shown = async (app, ...ids) => { const all = []; for (const id of ids) if (await app.shows(id)) all.push(id); return all; };
const OPENING = ['Design a snowflake with your favorite AI app. Copy a request into ChatGPT, Claude, Gemini or another app, then paste its answer back here. This feature is still in beta.'];
const APPS = ['Your request is copied. Paste it into a new chat and send it.', 'ChatGPT', 'Claude', 'Gemini', 'Copy again'];
const HELP = "Send this in the same chat: Reply with only the JSON, in one code block. If that doesn't help, try another AI app.";
const FEEDBACK = ['Which AI drew these, and how did it do?', 'Send feedback', 'Opens GitHub. Posts are public, so leave out anything personal.'];
/** A build whose flakes come slowly: each step of making one rests this long. */
const slowly = (ms) => rebuilt({ 'picking.js': (text) => text.replace('setTimeout(done);', `setTimeout(done, ${ms});`) });

test('1: everyone has Describe, marked Beta, and an old link with ?beta opens the same page', async () => {
  const context = await open({ title: true });
  const { page } = context;
  for (const query of ['', '?beta']) {
    await page.goto(PAGE + query);
    assert.deepEqual([(await wordsOf(page, 'describe-title')).join(' '), await page.evaluate(() => ['describe-title', 'describe-here'].map((id) => { const e = document.getElementById(id); return [e.getAttribute('aria-label'), e.getAttribute('aria-describedby')]; }))], ['Describe Beta', [['Describe, beta', null], ['Describe, beta', null]]], query);
    assert.equal(await page.evaluate(() => sessionStorage.length), 0, query);
    assert.doesNotMatch(await page.content(), /api key/i);
  }
  assert.deepEqual([context.requests.filter((url) => !/^(file|data|blob):/.test(url)), context.errors], [[], []]);
});

test('2, 3: on a phone each screen has the words of the spec and no others, with step 1 alone, and then one step at a time', async () => {
  for (const words of [...OPENING, HELP, ...FEEDBACK]) assert.ok(SPEC.includes(words), words);
  const app = await beta();
  const { page } = app;
  const top = ['Describe your snowflake', 'Beta'];
  const [two, three] = ['2 Open your AI app', '3 Paste the answer'];
  await app.go('#describe-title');
  assert.deepEqual(await wordsOf(page, 'describe'), [...top, ...OPENING, '1 What is your flake about?', 'Copy the request', two, three, 'Design it myself', 'Privacy']);
  assert.deepEqual(await shown(app, 'row-1', 'row-2', 'row-3'), [], 'nothing opens steps 2 and 3');
  await app.request();
  assert.deepEqual(await wordsOf(page, 'describe'), [...top, `1 ${BEACH.words}`, two, ...APPS, three, 'Design it myself', 'New description', 'Privacy']);
  await app.go('#row-3');
  const steps = [...top, `1 ${BEACH.words}`, two, three, 'The answer is a block of code. Tap its Copy button.', 'Paste', "I didn't get code"];
  const bottom = ['Design it myself', 'New description', 'Privacy'];
  assert.deepEqual(await wordsOf(page, 'describe'), [...steps, ...bottom]);
  assert.equal(await page.getAttribute('#row-1', 'aria-label'), `Step 1, change: ${BEACH.words}`);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#describe h3')].map((e) => e.innerText)), [`1 ${BEACH.words}`, two, three]);
  await app.go('#no-code');
  assert.deepEqual(await wordsOf(page, 'describe'), [...steps, HELP, ...bottom]);
  await app.go('#no-code');
  // Step 1 opens again with what is in it, and the others by either row.
  await app.go('#row-1');
  assert.deepEqual([await active(page), await value(page), await shown(app, 'copy', 'paste', 'row-2', 'row-3')], ['title-1', BEACH.words, ['copy', 'row-2', 'row-3']]);
  for (const [n, part] of [[3, 'paste'], [2, 'apps']]) {
    await app.go(`#row-${n}`);
    assert.deepEqual([await active(page), await shown(app, 'copy', 'apps', 'paste')], [`title-${n}`, [part]]);
  }
  await app.paste();
  const names = (await app.tiles()).map(([name]) => name);
  assert.deepEqual(await wordsOf(page, 'pictures'), ['Pick your pictures', 'Back', ...names, 'Make flakes', BEACH.answer.left_out].filter(Boolean));
  await app.go('#make');
  await app.ready();
  const flakes = (await app.names()).flatMap((name) => name.split(': '));
  const missing = await page.innerText('#making');
  assert.deepEqual(await wordsOf(page, 'pick'), ['Pick one', 'Geometric', 'Natural', 'Crystal', ...flakes, missing, 'Change the pictures', 'New description', ...FEEDBACK].filter(Boolean));
  await app.go('#change-pictures');
  await app.go('#close-pictures');
  assert.deepEqual([await active(page), await app.shows('see-pictures')], ['title-3', true]);
  await app.go('#see-pictures');
  assert.deepEqual([await app.shows('pictures'), await active(page), app.errors], [true, 'pictures-title', []]);
});

test('2, 3: on a computer one step is open at a time too, with the uncut flake, the pictures and the flakes to their right, one at a time', async () => {
  const app = await beta(wide);
  const { page } = app;
  await app.go('#describe-title');
  assert.deepEqual(await wordsOf(page, 'describe'), ['Describe your snowflake', 'Beta', ...OPENING, '1 What is your flake about?', 'Copy the request', '2 Open your AI app', '3 Paste the answer', 'Design it myself', 'Privacy']);
  const right = async () => [await shown(app, 'describe-picture', 'picturing', 'choices'), await page.evaluate(() => Math.min(...['describe-picture', 'picturing', 'choices'].map((id) => document.getElementById(id).getBoundingClientRect()).filter(({ width }) => width).map(({ left }) => left)) > document.getElementById('describe-form').getBoundingClientRect().right)];
  assert.deepEqual(await right(), [['describe-picture'], true]);
  await app.request();
  assert.deepEqual([await active(page), await shown(app, 'copy', 'apps', 'paste', 'row-1', 'row-2', 'describe-intro')], ['title-2', ['apps', 'row-1']]);
  await app.paste();
  assert.deepEqual([await right(), await active(page), await shown(app, 'close-pictures', 'see-pictures')], [[['picturing'], true], 'pictures-title', []]);
  await app.go('#make');
  assert.deepEqual([await right(), await active(page)], [[['choices'], true], 'pick-title']);
  await app.ready();
  await app.go('#change-pictures');
  assert.deepEqual([await right(), await active(page)], [[['picturing'], true], 'pictures-title']);
  // Close and Escape keep everything for the next time, and Back too.
  for (const leave of [() => app.go('#close-describe'), () => page.keyboard.press('Escape'), () => back(page)]) {
    await leave();
    await page.waitForTimeout(100);
    assert.deepEqual([await isTitle(page), await active(page)], [true, 'describe-title']);
    await app.go('#describe-title');
    assert.deepEqual(await right(), [['picturing'], true]);
  }
  assert.deepEqual(app.errors, []);
});

test('4: Copy puts the whole request on the clipboard, also the older way, and opens step 2 only if that worked', async () => {
  for (const options of BOTH) {
    for (const [clipboard, works] of [[{}, true], [{ write: false }, true], [{ write: false, older: false }, false]]) {
      const app = await beta({ clipboard, ...options });
      const { page } = app;
      await app.request('  Our dog,\n and  Grandma\u2019s pies ');
      const message = "Your browser didn't allow copying. Try another browser.";
      if (works) {
        assert.equal(await app.clip(), requestFor('Our dog, and Grandma\u2019s pies'));
        assert.ok((await app.clip()).endsWith('\nOur dog, and Grandma\u2019s pies'));
        assert.deepEqual([await active(page), await app.shows('paste'), await app.heard()], ['title-2', false, ['Copied.']]);
        await page.evaluate(() => { window.clip.text = ''; });
        await app.go('#copy-again');
        await page.waitForTimeout(50);
        assert.deepEqual([await page.innerText('#copy-again'), await app.clip(), await app.heard(), await active(page)], ['Copied', requestFor('Our dog, and Grandma\u2019s pies'), ['Copied.'], 'copy-again']);
        await page.waitForTimeout(2100);
        assert.equal(await page.innerText('#copy-again'), 'Copy again');
      } else {
        assert.deepEqual([await page.innerText('#words-message'), await app.heard(), await active(page), await app.clip()], [message, [message], 'copy', '']);
        assert.deepEqual([await app.shows('copy-again'), await app.shows('new-description'), await app.shows('paste')], [false, false, false]);
      }
      assert.deepEqual([await page.locator('body > textarea').count(), app.errors], [0, []]);
      await app.context.close();
    }
  }
});

test('4: characters are counted without the spaces round them, an emoji as one, and nothing or more than 200 is not copied', async () => {
  const app = await beta();
  const { page } = app;
  await app.go('#describe-title');
  const counter = () => page.innerText('#words-left');
  const can = async () => await page.getAttribute('#copy', 'aria-disabled') !== 'true';
  const TOO = 'too long. Pick the one or two things that matter most.';
  for (const one of ['a', '\u{1F431}', '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}']) {
    for (const [count, words] of [[159, ''], [160, '40 characters left'], [199, '1 character left'], [200, '0 characters left'], [201, `1 character ${TOO}`], [262, `62 characters ${TOO}`]]) {
      await page.fill('#words', ` \n ${one.repeat(count)}  `);
      assert.deepEqual([await counter(), await can()], [words, count <= 200], `${count} of ${one}`);
    }
  }
  await page.waitForTimeout(350);
  await app.heard();
  await page.locator('#copy').tap({ force: true });
  assert.deepEqual(await app.heard(), [`62 characters ${TOO}`]);
  for (const empty of ['', ' \n ']) {
    await page.fill('#words', empty);
    await app.go('#copy');
    assert.deepEqual([await page.innerText('#words-message'), await app.heard()], ['Write something first.', ['Write something first.']]);
  }
  await page.fill('#words', 'A');
  assert.equal(await page.innerText('#words-message'), '', 'typing takes the message away');
  assert.deepEqual([await app.clip(), await app.shows('paste')], ['', false]);
  // It is spoken at 40, 20 and 10 left and on going over, and at no other key.
  await page.fill('#words', 'a'.repeat(158));
  await page.focus('#words');
  await page.keyboard.press('Control+End');
  for (let i = 0; i < 45; i++) await page.keyboard.type('b', { delay: i % 5 ? 0 : 60 });
  assert.deepEqual(await app.heard(), ['40 characters left', '20 characters left', '10 characters left', `1 character ${TOO}`]);
  assert.deepEqual(app.errors, []);
});

test('5: the links to the AI apps have their addresses and names, and on an iPhone or iPad two of them open the app', async () => {
  const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15';
  const as = (platform, touches) => (page) => page.addInitScript(([name, most]) => {
    Object.defineProperty(Navigator.prototype, 'platform', { get: () => name });
    Object.defineProperty(Navigator.prototype, 'maxTouchPoints', { get: () => most });
  }, [platform, touches]);
  const web = (name, href) => [name, href, '_blank', 'noopener noreferrer', `${name} (opens in a new tab)`];
  const app = (name, href) => [name, href, null, null, null];
  const [chatgpt, claude, gemini] = [web('ChatGPT', 'https://chatgpt.com/'), web('Claude', 'https://claude.ai/new'), web('Gemini', 'https://gemini.google.com/app')];
  const apple = [app('ChatGPT', 'chatgpt://'), app('Claude', 'claude://'), gemini, chatgpt, claude];
  for (const [what, options, expected] of [
    ['an iPhone', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1', before: as('iPhone', 5) }, apple],
    ['an iPad that calls itself a Mac', { userAgent: MAC, before: as('MacIntel', 5) }, apple],
    ['an Android phone', { userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36', before: as('Linux armv81', 5) }, [chatgpt, claude, gemini]],
    ['a Mac', { ...wide, userAgent: MAC, before: as('MacIntel', 0) }, [chatgpt, claude, gemini]],
  ]) {
    const one = await beta(options);
    await one.request();
    const links = await one.page.evaluate(() => [...document.querySelectorAll('#describe-form a')].map((e) => [e.textContent, ...['href', 'target', 'rel', 'aria-label'].map((name) => e.getAttribute(name))]));
    assert.deepEqual(links, expected, what);
    assert.deepEqual(await one.shows('websites') ? await one.page.innerText('#websites') : null, expected === apple ? 'No app? Use the website: ChatGPT or Claude.' : null, what);
    const [tab] = await Promise.all([one.context.waitForEvent('page'), one.press('#apps a >> nth=2')]);
    await tab.waitForURL('https://gemini.google.com/app');
    assert.equal(await tab.evaluate(() => window.opener), null);
  }
});

test('6: Paste, the box that stands in for it, and the keyboard each take an answer, and no part of it is ever in the page', async () => {
  const text = JSON.stringify(BEACH.answer);
  const pasteKey = (page, target, data) => page.evaluate(([id, words]) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text/plain', words);
    const event = new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true });
    (document.getElementById(id) ?? document.body).dispatchEvent(event);
    return event.defaultPrevented;
  }, [target, data]);
  for (const options of BOTH) {
    const taken = async (app, how) => {
      await app.page.waitForTimeout(100);
      assert.deepEqual([(await app.tiles()).length, await active(app.page)], [BEACH.answer.pictures.length, 'pictures-title'], how);
      const all = await app.page.evaluate(() => document.documentElement.outerHTML.replace(/<script>[^]*<\/script>/, '') + [...document.querySelectorAll('input, textarea')].map((e) => e.value).join());
      assert.doesNotMatch(all, /"half"|"declined"|"pictures":|\[\[/, how);
      assert.deepEqual(app.errors, []);
      await app.context.close();
    };
    const app = await beta(options);
    await app.request();
    assert.equal(await app.page.evaluate(() => window.clip.reads), 0, 'the clipboard is only read on a press');
    await app.paste();
    assert.equal(await app.page.evaluate(() => window.clip.reads), 1);
    await taken(app, 'Paste');
    for (const read of [false, null]) {
      for (const way of ['paste', 'input']) {
        const other = await beta({ clipboard: { read }, ...options });
        const { page } = other;
        await other.request();
        await other.paste();
        assert.deepEqual([await active(page), await page.evaluate(() => document.getElementById('paste-box').placeholder)], ['paste-box', 'Paste it here']);
        await page.keyboard.type('hello');
        assert.deepEqual([await page.inputValue('#paste-box'), await other.shows('picturing')], ['', false], 'it stays empty');
        if (way === 'paste') assert.equal(await pasteKey(page, 'paste-box', text), true);
        else await page.fill('#paste-box', text);
        await taken(other, `the box, ${read}, ${way}`);
      }
    }
    const keyed = await beta(options);
    await keyed.go('#describe-title');
    assert.equal(await pasteKey(keyed.page, 'title-1', text), false, 'step 3 is not open yet');
    assert.equal(await pasteKey(keyed.page, 'words', text), false, 'in the description it is pasted as words');
    await keyed.request();
    await keyed.go('#row-3');
    assert.equal(await keyed.shows('picturing'), false);
    await keyed.go('#describe-privacy');
    assert.equal(await pasteKey(keyed.page, 'about-describe', text), false, 'under Privacy');
    await keyed.go('#close-privacy');
    assert.equal(await pasteKey(keyed.page, 'title-3', text), true);
    await taken(keyed, 'the keyboard');
  }
});

test('6: an answer that comes after Describe was left is dropped', async () => {
  const late = await beta();
  await late.request();
  await late.page.evaluate(() => { window.clip.wait = new Promise((done) => { window.letGo = done; }); });
  await late.paste();
  await late.go('#close-describe');
  await late.page.evaluate(() => window.letGo());
  await late.page.waitForTimeout(100);
  await late.go('#describe-title');
  assert.deepEqual([await late.shows('paste'), await late.shows('pictures'), await late.shows('see-pictures')], [true, false, false]);
});

test('7: each problem has its words above Paste, spoken once, with the focus on Paste, and earlier pictures stay', async () => {
  const rows = [...SPEC.matchAll(/^\| (Nothing|Our own request|No drawing|Declined by the AI|No picture that can be cut) \| "(.+)" \|$/gm)].map(([, , words]) => words);
  assert.equal(rows.length, 5);
  const pasted = ['', requestFor('Our dog'), 'What a lovely idea!', { declined: true, pictures: [], left_out: '' }, { declined: false, pictures: [{ name: 'dots', half: [[0, 0]] }], left_out: '' }];
  for (const options of BOTH) {
    const app = await beta(options);
    const { page } = app;
    await app.request();
    for (const [i, words] of rows.entries()) {
      await app.heard();
      await app.paste(pasted[i]);
      assert.deepEqual([await page.innerText('#paste-message'), await app.heard(), await active(page)], [words, [words], 'paste']);
      assert.ok(await page.evaluate(() => document.getElementById('paste-message').getBoundingClientRect().bottom <= document.getElementById('paste').getBoundingClientRect().top));
    }
    await app.paste();
    if (!options.mouse) await app.go('#close-pictures');
    assert.equal(await page.innerText('#paste-message'), '');
    await app.paste('nothing');
    if (!options.mouse) await app.go('#see-pictures');
    assert.equal((await app.tiles()).length, BEACH.answer.pictures.length);
    if (!options.mouse) await app.go('#close-pictures');
    // With a part missing, what is there is used.
    const whole = JSON.stringify(BEACH.answer);
    await app.heard();
    await app.paste(whole.slice(0, whole.lastIndexOf('"idea"')));
    assert.deepEqual([(await app.tiles()).length, await page.innerText('#partly'), await app.heard()], [BEACH.answer.pictures.length - 1, 'Part of the answer was missing.', ['Part of the answer was missing.']]);
  }
});

test('8: names and the sentence with HTML and a script in them are plain text and run nothing', async () => {
  const nasty = `<img src=x onerror="window.ran=1"><script>window.ran=1</script>${'x'.repeat(500)}`;
  const pictures = BEACH.answer.pictures.map((picture) => ({ ...picture, name: nasty, idea: nasty }));
  for (const options of BOTH) {
    const app = await beta(options);
    const { page } = app;
    await app.describe({ answer: { declined: false, pictures, left_out: nasty }, flakes: 'first' });
    const seen = await page.evaluate(() => ({
      names: ['#tiles span', '#flakes span'].map((name) => document.querySelector(name).textContent), left: document.getElementById('left-out').textContent, ran: window.ran,
      made: document.querySelectorAll(':is(#picturing, #choices) :is(img, script)').length,
    }));
    assert.deepEqual(seen, { names: [nasty.slice(0, 30), nasty.slice(0, 30)], left: nasty.slice(0, 160), ran: undefined, made: 0 });
    assert.deepEqual(app.errors, []);
  }
});

test('11: pictures of what the person named come first and start selected, or all if there is none, and each says whether it is', async () => {
  const [dog, ...others] = BEACH.answer.pictures;
  const pictures = [...others.slice(0, 2), { ...dog, name: 'dogs' }, { ...dog, name: 'palm trees' }, { ...dog, name: 'dogs' }];
  const answer = { ...BEACH.answer, pictures };
  const app = await beta();
  const { page } = app;
  await app.request();
  await app.paste(answer);
  const rest = [others[0].name, others[1].name, 'palm trees'].map((name) => [name, false]);
  assert.deepEqual(await app.tiles(), [['dogs, 1 of 2', true], ['dogs, 2 of 2', true], ...rest]);
  const borders = await page.evaluate(() => [...document.querySelectorAll('#tiles button')].map((e) => [getComputedStyle(e).boxShadow !== 'none', getComputedStyle(e, '::before').content !== 'none']));
  assert.deepEqual(borders, [[true, true], [true, true], [false, false], [false, false], [false, false]], 'a thicker border and a tick');
  // With none selected there is nothing to make.
  await app.go('#tiles button >> nth=0');
  await app.go('#tiles button >> nth=1');
  assert.equal(await page.getAttribute('#make', 'aria-disabled'), 'true');
  await app.heard();
  await app.go('#make >> visible=true').catch(() => {});
  await page.waitForTimeout(350);
  await page.locator('#make').tap({ force: true });
  assert.ok((await app.heard()).every((words) => words === 'Select a picture first.'));
  assert.deepEqual([await page.innerText('#pictures-message'), await app.shows('pick')], ['Select a picture first.', false]);
  await app.go('#tiles button >> nth=3');
  assert.deepEqual([await page.innerText('#pictures-message'), await page.getAttribute('#make', 'aria-disabled')], ['', 'false']);
  const none = await beta();
  await none.request('Something nice');
  await none.paste(answer);
  assert.deepEqual((await none.tiles()).map(([, on]) => on), [true, true, true, true, true]);
});

test('13: with flakes made slowly, each comes in its ranked place, and can be opened before the last is done', async () => {
  const url = await slowly(60);
  for (const options of BOTH) {
    const app = await beta({ url, ...options });
    const { page } = app;
    await app.request('Something nice');
    await app.paste();
    await page.evaluate(() => {
      window.orders = [];
      new MutationObserver((all) => { window.orders.push([all.length, all.every(({ addedNodes, removedNodes }) => addedNodes.length + removedNodes.length === 1), [...document.querySelectorAll('#flakes b')].map((e) => e.textContent)]); }).observe(document.getElementById('flakes'), { childList: true });
    });
    await app.go('#make');
    assert.equal(await page.innerText('#making'), 'Making flakes.');
    await page.waitForFunction(() => document.querySelectorAll('#flakes button').length === 2, null, { timeout: 60_000 });
    // The focus stays on its flake when others come.
    await page.focus('#flakes button');
    const focused = await active(page);
    await page.waitForFunction(() => document.querySelectorAll('#flakes button').length === 3 || document.getElementById('making').textContent !== 'Making flakes.', null, { timeout: 60_000 });
    assert.equal(await active(page), focused);
    const orders = await page.evaluate(() => window.orders);
    const RANK = ['Easy', 'Medium', 'Hard', 'Expert'];
    for (const [, single, levels] of orders) assert.ok(single && levels.every((level, i) => !i || RANK.indexOf(level) >= RANK.indexOf(levels[i - 1])), JSON.stringify(orders));
    const level = await page.innerText('#flakes button >> nth=-1 >> b');
    await app.go('#flakes button >> nth=-1');
    await page.waitForTimeout(100);
    assert.equal((await where(page)).join(), DESIGN.join());
    assert.ok(RANK.indexOf(await app.level()) >= RANK.indexOf(level));
    assert.deepEqual(app.errors, []);
    await app.context.close();
  }
});

test('13: a press held while another flake arrives opens the flake it began on, or none', async () => {
  const app = await beta(wide);
  const { page } = app;
  await app.describe();
  const drawn = await app.pictures();
  assert.ok(drawn.length >= 2);
  const at = await page.evaluate(() => { const b = document.querySelector('#flakes button').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
  await page.waitForTimeout(350);
  await page.mouse.move(...at);
  await page.mouse.down();
  await page.evaluate(() => { const [first, second] = document.querySelectorAll('#flakes button'); first.before(second); }); // as when one comes before it
  await page.mouse.up();
  await page.waitForTimeout(100);
  assert.ok(await app.shows('choices'), 'nothing opened');
  // A tap that lands on another than it began on, as some browsers have it.
  await page.evaluate(() => {
    const [first, second] = document.querySelectorAll('#flakes button');
    first.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, isPrimary: true }));
    second.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
  });
  assert.ok(await app.shows('choices'));
  await page.mouse.click(...at);
  await page.waitForTimeout(100);
  assert.deepEqual([await where(page), await app.drawn()], [DESIGN, drawn[1]]);
});

test('15, 16: what fits nowhere is named for the style in view alone, a selection makes new flakes from what is then selected, and the same ones are not made again', async () => {
  const url = await rebuilt({ 'compose.js': (text) => text.replace('if (!pictures.length) return null;', "pictures = pictures.filter(({ name }) => !/teacups|stars/.test(name)); if (!pictures.length || style === 'crystal') return null;") });
  const [dog, house] = BEACH.answer.pictures;
  const answer = { ...BEACH.answer, pictures: [{ ...dog, name: 'dogs' }, { ...house, name: 'umbrellas' }, { ...dog, name: 'teacups' }, { ...dog, name: 'stars' }] };
  for (const options of BOTH) {
    const app = await beta({ url, ...options });
    const { page } = app;
    await app.request('Something nice');
    await app.paste(answer);
    await app.heard();
    await app.go('#make');
    await app.ready();
    const count = (await app.names()).length;
    const words = "Didn't fit: teacups and stars.";
    assert.deepEqual([await page.innerText('#making'), (await app.heard()).join(' ')], [words, `Making flakes. ${count} flakes. Pick one. ${words}`]);
    const flakes = await app.pictures();
    // The same selection shows them again.
    await app.go('#change-pictures');
    await app.go('#tiles button >> nth=0');
    await app.go('#tiles button >> nth=0');
    await app.go('#make');
    assert.deepEqual([await app.pictures(), await app.heard()], [flakes, []]);
    await app.go('#change-pictures');
    await app.go('#tiles button >> nth=0');
    await app.go('#make');
    await app.ready();
    assert.ok((await app.names()).length && (await app.names()).every((name) => name.endsWith(': umbrellas')), `${await app.names()}`);
    await app.heard();
    await app.go('#styles [value=crystal]');
    await app.ready();
    const nothing = 'Nothing fits this style. Try another, or select more pictures.';
    assert.deepEqual([await app.names(), await page.innerText('#making'), (await app.heard()).join(' ')], [[], nothing, `Making flakes. ${nothing}`]);
    await app.go('#styles [value=geometric]');
    await app.ready();
    assert.ok((await app.names()).length);
    assert.notEqual(await page.innerText('#making'), nothing);
    assert.deepEqual([(await app.kept()).style, app.errors], ['geometric', []]);
    await app.context.close();
  }
});

const RESTING = { 'picking.js': (text) => text.replace('setTimeout(done);', 'setTimeout(done, 40); window.rests = (window.rests ?? 0) + 1;') };
test('16: after leaving half way no work goes on, and on return the flakes made are there, however few, and all styles are finished', async () => {
  const url = await rebuilt(RESTING);
  for (const [way, options] of [['Close', {}], ['Back', {}], ['Change the pictures', {}], ['a flake', {}], ['Close', wide], ['Change the pictures', wide], ['a flake', wide]]) {
    const app = await beta({ url, ...options });
    const { page } = app;
    await app.describe({ words: 'Something nice', flakes: 'first' });
    // At once, before there are more.
    if (way === 'Back') await back(page);
    else if (way === 'a flake') await app.go('#flakes button');
    else await page.evaluate((id) => document.getElementById(id).click(), way !== 'Close' ? 'change-pictures' : options.mouse ? 'close-describe' : 'close-pick');
    await page.waitForTimeout(300);
    const [rests, kept] = [await page.evaluate(() => window.rests), await app.pictures()];
    await page.waitForTimeout(600);
    assert.deepEqual([await page.evaluate(() => window.rests), await app.pictures()], [rests, kept], way);
    if (way === 'Close') await app.go('#describe-title');
    else if (way === 'a flake') await app.go('#pick-another');
    else {
      assert.ok(await app.shows('picturing'), way);
      await app.go('#make');
    }
    assert.ok(await app.shows('choices'), way);
    assert.equal(await page.innerText('#making'), 'Making flakes.', way);
    await app.ready();
    const all = await app.pictures();
    assert.ok(all.length > kept.length && kept.every((one) => all.includes(one)), `${way}: ${kept.length} and then ${all.length}`);
    for (const style of ['geometric', 'crystal']) {
      await app.go(`#styles [value=${style}]`);
      await app.ready();
      assert.ok((await app.pictures()).length, `${way}, ${style}`);
    }
    assert.deepEqual(app.errors, []);
    await app.context.close();
  }
});

const STYLES = ['geometric', 'natural', 'crystal'];
test('011, 10, 11: a style that is chosen half way is made next, and once all are done each shows the same flakes, says how many, and makes nothing', async () => {
  const url = await rebuilt(RESTING);
  for (const options of BOTH) {
    const app = await beta({ url, ...options });
    const { page } = app;
    await app.describe({ flakes: 'first' }); // Natural
    const natural = await app.pictures();
    await app.heard();
    await app.go('#styles [value=crystal]');
    assert.deepEqual([await app.names(), await page.innerText('#making'), await active(page)], [[], 'Making flakes.', 'Crystal']);
    await app.go('#styles [value=natural]');
    assert.deepEqual((await app.pictures()).filter((one) => natural.includes(one)), natural);
    await app.go('#styles [value=crystal]');
    await page.waitForSelector('#flakes button', { timeout: 60_000 });
    assert.deepEqual(new Set(await app.heard()), new Set(['Making flakes.']), 'nothing is said of a style out of view');
    const seen = {};
    for (const style of STYLES) {
      await app.go(`#styles [value=${style}]`);
      await app.ready();
      seen[style] = await app.pictures();
    }
    assert.ok(natural.every((one) => seen.natural.includes(one)));
    assert.equal(new Set(Object.values(seen).flat()).size, Object.values(seen).flat().length);
    await app.heard();
    const rests = await page.evaluate(() => window.rests);
    for (const style of [...STYLES, 'natural']) {
      await app.go(`#styles [value=${style}]`);
      const count = seen[style].length;
      assert.deepEqual(await app.pictures(), seen[style], style);
      assert.equal(await active(page), style[0].toUpperCase() + style.slice(1));
      assert.deepEqual(await app.heard(), [`${count} flake${count === 1 ? '' : 's'}. Pick one. ${await page.innerText('#making')}`.trim()], style);
    }
    assert.deepEqual([await page.evaluate(() => window.rests), app.errors], [rests, []]);
    await app.context.close();
  }
});

test('011, 12: another selection leaves no old flake in any style, and one that is changed back keeps all', async () => {
  const app = await beta({ url: await rebuilt(RESTING) });
  const { page } = app;
  await app.describe({ words: 'Something nice', flakes: 'first' });
  await app.go('#styles [value=geometric]');
  await page.waitForSelector('#flakes button', { timeout: 60_000 });
  const before = await app.pictures();
  const tile = async (n) => app.go(`#tiles button >> nth=${n}`);
  await app.go('#change-pictures');
  await tile(0);
  await tile(0);
  await app.go('#make');
  const again = await app.pictures();
  assert.ok(before.length && before.every((one) => again.includes(one)));
  await app.go('#change-pictures');
  const [[gone]] = await app.tiles();
  await tile(0);
  await app.go('#make');
  for (const style of STYLES) {
    await app.go(`#styles [value=${style}]`);
    await app.ready();
    const names = await app.names();
    assert.ok(names.length && !names.some((name) => name.includes(gone)), `${style}: ${names}`);
    assert.ok(!(await app.pictures()).some((one) => before.includes(one)), style);
  }
  assert.deepEqual(app.errors, []);
});

test('14: time while the page is hidden is not counted, and a mix that ran out of time with no flakes is made again', async () => {
  const before = (page) => page.addInitScript(() => {
    const real = performance.now.bind(performance);
    window.skip = 0;
    performance.now = () => real() + window.skip;
    window.hide = (on) => {
      Object.defineProperty(document, 'hidden', { value: on, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    };
  });
  const app = await beta({ url: await rebuilt(RESTING), before });
  const { page } = app;
  await app.describe({ words: 'Something nice', flakes: false });
  await page.waitForTimeout(350);
  await page.evaluate(() => { document.getElementById('make').click(); window.skip = 30_000; });
  await app.ready();
  assert.deepEqual([await app.names(), await page.innerText('#making')], [[], 'Nothing fits this style. Try another, or select more pictures.']);
  await page.evaluate(() => { window.skip = 0; });
  await app.go('#change-pictures');
  await app.go('#make');
  await page.waitForSelector('#flakes button');
  await page.evaluate(() => { window.hide(true); window.skip = 60_000; window.hide(false); });
  await page.waitForTimeout(300);
  assert.equal(await page.innerText('#making'), 'Making flakes.');
  await app.ready();
  assert.ok((await app.names()).length >= 3);
  assert.deepEqual(app.errors, []);
});

test('6: a clipboard that is read only after Privacy was opened is dropped', async () => {
  const app = await beta();
  const { page } = app;
  await app.request();
  await page.evaluate(() => { window.clip.wait = new Promise((done) => { window.letGo = done; }); });
  await app.paste();
  await app.go('#describe-privacy');
  await page.evaluate(() => window.letGo());
  await page.waitForTimeout(100);
  assert.deepEqual(await shown(app, 'privacy', 'pictures'), ['privacy']);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  assert.deepEqual([await shown(app, 'privacy', 'pictures', 'paste', 'see-pictures'), app.errors], [['paste'], []]);
});

test('with the flag and motion, Done opens the finish screen, and no id is there twice', async () => {
  const app = await beta({ title: false, reducedMotion: 'no-preference' });
  const { page } = app;
  await app.cut(DIAMOND);
  await app.go('#unfold');
  await page.waitForTimeout(300);
  assert.deepEqual([await app.shows('finish'), app.errors], [true, []]);
  await page.waitForSelector('#finish:not(.opening)', { timeout: 20_000 });
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('[id]')].map(({ id }) => id).filter((id, i, all) => all.indexOf(id) !== i)), []);
});

test('17: a picked flake is like any other, with nothing to undo, and Pick another brings back the same flakes until the first own cut', async () => {
  for (const options of BOTH) {
    const app = await beta(options);
    const { page } = app;
    await app.describe();
    const all = [await app.names(), await app.pictures()];
    await app.go('#flakes button >> nth=-1');
    await page.waitForTimeout(100);
    assert.deepEqual([await where(page), await active(page), await app.shows('steps'), await app.shows('pick-another'), await page.getAttribute('#app', 'data-view'), await app.drawn()], [DESIGN, 'stage', false, true, 'whole', all[1].at(-1)]);
    await app.go('#pick-another');
    assert.deepEqual([[await app.names(), await app.pictures()], await active(page)], [all, 'pick-title']);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    assert.deepEqual([await where(page), await active(page)], [DESIGN, 'pick-another']);
    // The flake button goes past the designer to the title, as the designer's own does.
    await app.go('#pick-another');
    await app.go(options.mouse ? '#close-describe' : '#close-pick');
    assert.equal(await isTitle(page), true);
    await app.go('#keep-going');
    assert.deepEqual([await where(page), await app.drawn()], [DESIGN, all[1].at(-1)]);
    // Also from the pictures, where it was left.
    await app.go('#pick-another');
    await app.go('#change-pictures');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    assert.deepEqual([await where(page), await active(page)], [DESIGN, 'pick-another']);
    await app.go('#pick-another');
    assert.deepEqual(await app.pictures(), all[1]);
    await app.go('#flakes button');
    const picked = await app.drawn();
    assert.equal(picked, all[1][0]);
    let own = false;
    for (const from of [88, 80, 70, 60, 50, 40, 30, 20]) for (const turn of [0, Math.PI / 6]) {
      if (own) continue;
      const at = ([r, a]) => [r * Math.cos(turn + a), r * Math.sin(turn + a)];
      await app.cut([[from, 0], [from + 4, 7 / from], [from + 8, 0]].map(at));
      if (await app.shows('cancel')) await app.press('#cancel');
      own = await app.drawn() !== picked;
    }
    assert.ok(own);
    assert.equal(await app.shows('pick-another'), false);
    await app.step('undo');
    assert.deepEqual([await app.drawn(), await app.can('undo'), await app.shows('pick-another')], [picked, false, true]);
    await app.unfold();
    const [file] = await Promise.all([page.waitForEvent('download'), app.press('#share')]);
    assert.equal(file.suggestedFilename(), 'snowflake.png');
    await app.printScreen();
    assert.ok(await page.evaluate(() => document.querySelectorAll('#paper svg').length > 0));
    await app.go('#close');
    await page.waitForTimeout(350);
    await app.newFlake();
    assert.deepEqual([await app.shows('describe-here'), await app.shows('pick-another'), await app.kept(), app.errors], [true, false, null, []]);
  }
});

test('19: New flake, on the finish page or the title, leads to the title with nothing left of the description or the drawing', async () => {
  for (const options of BOTH) {
    for (const from of ['new-flake', 'start-over']) {
      const app = await beta(options);
      const { page } = app;
      await app.describe({ flakes: 'first' });
      await app.go('#flakes button');
      assert.ok(await app.shows('pick-another'));
      if (from === 'new-flake') await app.unfold();
      else await app.go('#home');
      await page.waitForTimeout(350);
      await app.newFlake(from, false);
      await page.waitForTimeout(350);
      assert.deepEqual([await isTitle(page), await active(page), await app.shows('describe-title'), await app.shows('yours'), await page.evaluate(() => sessionStorage.length)], [true, 'name', true, false, 0], from);
      await app.go('#describe-title');
      assert.deepEqual([await value(page), await active(page), await app.shows('copy'), await app.tiles(), await app.names(), await shown(app, 'pictures', 'pick', 'new-description', 'row-2')], ['', 'describe-heading', true, [], [], []], from);
      await app.go('#design-myself');
      assert.deepEqual([await app.count(), await app.shows('pick-another'), app.errors], [0, false, []]);
      await app.context.close();
    }
  }
});

test('19: New description empties everything, and copying other words forgets the old pictures and flakes, but not the same words', async () => {
  for (const options of BOTH) {
    const app = await beta(options);
    const { page } = app;
    const toSteps = async () => { if (!options.mouse) { await app.go('#change-pictures'); await app.go('#close-pictures'); } };
    await app.describe({ flakes: 'first' });
    await toSteps();
    await app.request(` ${BEACH.words.replace(' ', '\n')} `);
    assert.equal((await app.tiles()).length, BEACH.answer.pictures.length);
    await app.go('#row-3');
    assert.equal(await app.shows(options.mouse ? 'picturing' : 'see-pictures') || await app.shows('choices'), true);
    await app.request('Our cat');
    assert.deepEqual([await app.tiles(), await app.names(), await app.shows('see-pictures'), (await app.kept()).pasted, (await app.kept()).copied], [[], [], false, '', 'Our cat']);
    if (options.mouse) assert.ok(await app.shows('describe-picture'));
    for (const from of ['start-again', 'new-description']) {
      if (from === 'start-again' && options.mouse) continue; // a computer has the other in view
      await app.describe({ words: 'Something nice', flakes: from === 'start-again' && 'first' });
      if (from === 'new-description' && !options.mouse) await app.go('#close-pictures');
      await app.go(`#${from}`);
      assert.deepEqual([await value(page), await active(page), await page.evaluate(() => sessionStorage.length), await app.tiles(), await app.names(), await shown(app, 'pictures', 'pick', 'new-description')], ['', 'title-1', 0, [], [], []], from);
      assert.deepEqual([await app.shows('copy'), await app.shows('paste')], [true, false]);
      await app.go('#close-describe');
      assert.equal(await page.evaluate(() => sessionStorage.length), 0);
    }
    assert.deepEqual(app.errors, []);
  }
});

test('Design it myself opens the designer as it is and never plays the demo, and in the designer Describe is there on blank paper only', async () => {
  const fresh = await beta({ demo: true });
  await fresh.go('#describe-title');
  await fresh.go('#design-myself');
  assert.deepEqual([await where(fresh.page), await fresh.shows('demo')], [DESIGN, false]);
  for (const options of BOTH) {
    const app = await beta({ title: false, ...options });
    const { page } = app;
    const there = () => shown(app, 'describe-here', 'pick-another');
    assert.deepEqual(await there(), ['describe-here']);
    await app.go('#describe-here');
    await app.go('#design-myself');
    assert.deepEqual([await where(page), await active(page)], [DESIGN, 'describe-here']);
    await app.drag([[30, 0], [36, 10], [44, 0]]);
    assert.deepEqual([await app.shows('cancel'), await there()], [true, []], 'a line waits');
    await app.go('#cut');
    assert.deepEqual(await there(), [], 'a cut');
    await app.step('undo');
    assert.deepEqual(await there(), ['describe-here'], 'after Undo');
    await app.shapes(options.mouse ? 'house' : undefined);
    assert.deepEqual(await there(), [], 'a shape or the sheet');
    await app.go(options.mouse ? '#cancel' : '#close-shapes');
    await app.cut(DIAMOND);
    await app.unfold();
    await app.newFlake();
    assert.deepEqual([await there(), app.errors], [['describe-here'], []]);
  }
});

test('Back closes the screen on top, Close and Escape leave Describe from each, and it opens again where the person was', async () => {
  const app = await beta();
  const { page } = app;
  await app.describe({ flakes: 'first' });
  for (const [screen, close] of [['pick', '#close-pick'], ['pictures', null], ['describe', '#close-describe']]) {
    for (const leave of [close && (() => app.go(close)), () => page.keyboard.press('Escape')].filter(Boolean)) {
      await leave();
      await page.waitForTimeout(150);
      assert.deepEqual([await isTitle(page), await active(page), await shown(app, 'pick', 'pictures', 'describe')], [true, 'describe-title', []], screen);
      await app.go('#describe-title');
      assert.ok(await app.shows(screen), screen);
    }
    await back(page);
    assert.equal(await app.shows(screen), false);
  }
  assert.ok(await isTitle(page));
  // Privacy lies over the steps, and only it closes.
  await app.go('#describe-title');
  assert.ok(await app.shows('paste'));
  await app.go('#describe-privacy');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  assert.deepEqual([await app.shows('describe'), await active(page), app.errors], [true, 'describe-privacy', []]);
});

test('3: a double tap on Copy opens step 2 only, and leaving the page keeps the place in the flakes on a computer', async () => {
  for (const options of BOTH) {
    const app = await beta(options);
    const { page } = app;
    await app.go('#describe-title');
    await page.fill('#words', BEACH.words);
    await page.waitForTimeout(400);
    await page.dblclick('#copy', { delay: 10 });
    await page.waitForTimeout(400);
    assert.deepEqual([(await app.kept()).step, await shown(app, 'apps', 'paste-box')], [2, ['apps']]);
    await app.go('#row-1');
    await page.waitForTimeout(400);
    await page.dblclick('#row-2', { delay: 10 });
    await page.waitForTimeout(400);
    assert.deepEqual([(await app.kept()).step, await shown(app, 'apps', 'paste-box')], [2, ['apps']]);
    assert.deepEqual(app.errors, []);
  }
  const app = await beta(wide);
  const { page } = app;
  await app.describe({ flakes: 'first' });
  await app.go('#row-2');
  await page.locator('#choices button').first().focus();
  const before = await page.evaluate(() => document.activeElement.outerHTML.slice(0, 80));
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  assert.deepEqual([(await app.kept()).step, await page.evaluate(() => document.activeElement.outerHTML.slice(0, 80))], [3, before]);
});

test('3: an app or website link opens step 3 and is followed, an app that is missing on an iPhone gives way to its website, and so does leaving the page in step 2', async () => {
  for (const options of [{}, wide, { userAgent: IPHONE }]) {
    const app = await beta(options);
    const { page } = app;
    await app.request();
    if (options.userAgent) await page.evaluate(() => { window.open = () => null; }); // blocked
    const followed = [];
    await page.exposeFunction('follows', (href) => followed.push(href));
    await page.evaluate(() => addEventListener('click', (event) => { const link = event.target.closest('a'); if (link) { window.follows(link.href); if (!link.target) event.preventDefault(); } }));
    const opens = !options.userAgent && page.waitForEvent('popup');
    await app.go('#apps a');
    if (opens) assert.equal((await opens).url(), 'https://chatgpt.com/');
    await page.waitForTimeout(100);
    if (!options.userAgent) assert.deepEqual([followed.length, await shown(app, 'copy', 'apps', 'paste-box'), (await app.kept()).step], [1, ['paste-box'], 3]);
    else {
      // An app that isn't installed: nothing opens, so the website takes its place.
      const names = ['ChatGPT', 'Claude'];
      const sites = ['https://chatgpt.com/', 'https://claude.ai/new'];
      for (const [i, name] of names.entries()) {
        const link = `#apps a:nth-child(${i + 1})`;
        if (i) await app.go(link);
        await page.waitForTimeout(1000);
        assert.deepEqual([await page.innerText('#apps-message'), await page.getAttribute(link, 'href'), await shown(app, 'apps', 'paste-box')], [`${name} didn't open. Tap it again for the website.`, sites[i], ['apps']]);
        const popup = page.waitForEvent('popup');
        await app.go(link);
        await popup;
        await page.waitForTimeout(100);
        assert.deepEqual([await shown(app, 'apps', 'paste-box'), await page.textContent('#apps-message')], [['paste-box'], '']);
        await app.go('#row-2');
      }
      await app.go('#websites a');
      await page.waitForTimeout(100);
      assert.deepEqual([followed, await shown(app, 'apps', 'paste-box')], [['chatgpt://', sites[0], 'claude://', sites[1], sites[0]], ['paste-box']]);
      // Where it isn't blocked, the website opens by itself, once, and can't reach this page.
      const alone = await beta(options);
      await alone.request();
      await alone.page.evaluate(() => addEventListener('click', (event) => { if (event.target.closest('a')) event.preventDefault(); }));
      const tabs = [];
      alone.context.on('page', (tab) => tabs.push(tab));
      await alone.go('#apps a:nth-child(2)');
      await alone.page.waitForTimeout(1300);
      assert.deepEqual([tabs.map((tab) => tab.url()), await tabs[0].evaluate(() => window.opener), await shown(alone, 'apps', 'paste-box'), await alone.page.textContent('#apps-message'), alone.errors], [[sites[1]], null, ['paste-box'], '', []]);
      // The new tab has no copy of what this tab keeps.
      assert.equal((await alone.kept()).copied.length > 0, true);
      await tabs[0].goto(PAGE);
      assert.equal(await tabs[0].evaluate(() => sessionStorage.length), 0);
      // While it may still open the button is busy, and pressing it again does nothing.
      const busy = await beta(options);
      await busy.request();
      await busy.page.evaluate(() => { window.open = () => null; });
      const seen = await busy.page.evaluate(() => {
        let count = 0;
        addEventListener('click', (event) => { if (event.target.closest('a') && !event.defaultPrevented) { count += 1; event.preventDefault(); } });
        const link = document.querySelector('#apps a');
        for (let i = 0; i < 3; i++) link.click();
        return [count, link.getAttribute('aria-busy'), getComputedStyle(link, '::after').width, document.getElementById('apps-message').textContent];
      });
      assert.deepEqual([seen, await shown(busy, 'apps', 'websites', 'paste-box')], [[1, 'true', '22px', ''], ['apps', 'websites']]);
      await busy.page.waitForTimeout(1000);
      assert.deepEqual([await busy.page.locator('#apps [aria-busy]').count(), await busy.page.getAttribute('#apps a', 'href')], [0, sites[0]]);
      // An app that opens hides the page, and nothing is said about it.
      const other = await beta(options);
      await other.request();
      await other.page.evaluate(() => { window.open = () => null; });
      await other.page.evaluate(() => addEventListener('click', (event) => { if (event.target.closest('a')) event.preventDefault(); }));
      await other.go('#apps a');
      await other.page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
      await other.page.waitForTimeout(1000);
      assert.deepEqual([await shown(other, 'apps', 'paste-box'), await other.page.textContent('#apps-message'), await other.page.getAttribute('#apps a', 'href')], [['paste-box'], '', 'chatgpt://']);
      // The same when it opens late, because the iPhone asked first.
      await other.page.evaluate(() => Object.defineProperty(document, 'hidden', { value: false, configurable: true }));
      await other.go('#row-2');
      await other.go('#apps a');
      await other.page.waitForTimeout(1000);
      assert.equal(await other.page.getAttribute('#apps a', 'href'), sites[0]);
      await other.page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
      assert.deepEqual([await shown(other, 'apps', 'paste-box'), await other.page.textContent('#apps-message'), await other.page.getAttribute('#apps a', 'href'), other.errors], [['paste-box'], '', 'chatgpt://', []]);
    }
    assert.deepEqual(app.errors, []);
  }
  const app = await beta({ viewport: { width: 360, height: 420 } });
  const { page } = app;
  await app.request();
  for (const hidden of [true, false]) await page.evaluate((is) => { Object.defineProperty(document, 'hidden', { value: is, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, hidden);
  const { top, bottom } = await page.evaluate(() => ({ top: document.getElementById('title-3').getBoundingClientRect().top, bottom: document.getElementById('paste').getBoundingClientRect().bottom }));
  assert.ok(top >= 0 && bottom <= 420, `${top} to ${bottom}`);
});

test('23: turning a phone or resizing a window loses nothing, at each place, also while Privacy lies over it', async () => {
  const app = await beta(wide);
  const { page } = app;
  const size = async (width, height) => { await page.setViewportSize({ width, height }); await page.waitForTimeout(150); };
  const places = () => shown(app, 'pick', 'pictures', 'describe-form', 'picturing', 'choices');
  await app.request();
  await size(390, 664);
  assert.deepEqual([await shown(app, 'copy', 'paste'), await active(page)], [[], 'title-2']);
  await size(1280, 720);
  await app.paste();
  const tiles = await app.tiles();
  await size(844, 340);
  assert.deepEqual([(await places()).slice(0, 2), await app.tiles(), await active(page)], [['pictures', 'describe-form'], tiles, 'pictures-title']);
  await app.go('#make');
  await size(1280, 720); // while they are made
  await app.ready();
  const flakes = await app.pictures();
  assert.ok(flakes.length);
  assert.deepEqual([await places(), await active(page)], [['describe-form', 'choices'], 'pick-title']);
  await size(390, 664);
  assert.deepEqual([(await places())[0], await app.pictures(), await active(page)], ['pick', flakes, 'pick-title']);
  await back(page);
  await back(page);
  assert.deepEqual([await places(), await app.shows('paste')], [['describe-form'], true]);
  // Someone who writes stays at the steps when the window gets narrow.
  await size(1280, 720);
  await app.go('#make');
  await app.go('#row-1');
  await page.focus('#words');
  await size(390, 664);
  assert.deepEqual([await places(), await active(page), await app.shows('copy')], [['describe-form'], 'words', true]);
  await app.go('#row-2');
  await size(1280, 720);
  await app.go('#make');
  await app.go('#describe-privacy');
  await size(390, 664);
  assert.deepEqual([await app.shows('privacy'), await active(page)], [true, 'about-describe']);
  await app.go('#close-privacy');
  await page.waitForTimeout(100);
  assert.deepEqual([await app.shows('describe'), await value(page), await app.tiles()], [true, BEACH.words, tiles]);
  assert.deepEqual(app.errors, []);
});

test('20: a full session makes no request but the page itself', async () => {
  const app = await beta();
  const { page } = app;
  await app.describe({ answer: saved[0].answer });
  await app.go('#flakes button');
  await app.unfold();
  await Promise.all([page.waitForEvent('download'), app.press('#share')]);
  await app.printScreen();
  await app.press('#print');
  assert.deepEqual(app.requests.filter((url) => !/^(data|blob):/.test(url)), [PAGE]);
  assert.deepEqual(await page.evaluate(() => Object.keys(sessionStorage)), ['paper-snowflake-studio describe']);
  const page2 = await readFile(new URL('../dist/paper-snowflake-studio.html', import.meta.url), 'utf8');
  assert.doesNotMatch(page2, /connect-src/);
  assert.deepEqual(app.errors, []);
});

test('19: after New description with a picked flake in the designer, nothing is stored until something is copied', async () => {
  for (const options of BOTH) {
    const app = await beta(options);
    const { page } = app;
    const stored = () => page.evaluate(() => sessionStorage.length);
    await app.describe({ flakes: 'first' });
    await app.go('#flakes button');
    await app.go('#pick-another');
    await app.go(options.mouse ? '#new-description' : '#start-again');
    assert.equal(await stored(), 0);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
    assert.deepEqual([await where(page), await stored()], [DESIGN, 0]);
    await app.go('#pick-another');
    assert.equal(await stored(), 0);
    await app.request('Our cat');
    assert.deepEqual([(await app.kept()).copied, app.errors], ['Our cat', []]);
  }
});

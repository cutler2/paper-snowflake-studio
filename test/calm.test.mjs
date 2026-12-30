// The calmer finished page of change 006, G1 to G6: what is on it and where, the round button, the fold lines, Share, and the
// question before a new flake. `page.test.mjs` holds G7, and `finish.test.mjs` folds the flake up at every size.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { DIAMOND, openClose as open } from './browser.mjs';
import { polar } from './drawing.mjs';
import { EVERY, calm, fall, faded, finished, middle, pressAt } from './falling.mjs';
import { active, back, contrast, faults, filled, isTitle, startsAfresh } from './screen.mjs';

/** On `main` before this change: how large the flake was across. */
const BEFORE = {
  '390 by 664': 370, '375 by 548': 292, '360 by 560': 304, '360 by 640': 340, '412 by 750': 392, '844 by 340': 328, '667 by 331': 319,
  '1280 by 720': 448, '1024 by 768': 496, '1000 by 600': 328,
};
const LOPSIDED = [polar(70, 30), polar(84, 20), polar(92, 30)];
const rest = (page) => page.waitForTimeout(350); // a press this soon after another counts as a double tap

/** The finish page, with the flake able to fall. */
async function flat(options, cuts = [DIAMOND]) {
  const app = await open(options);
  for (const cut of cuts) await app.cut(cut);
  const [level, design] = [await app.level(), await app.design()];
  await app.unfold();
  await app.page.waitForSelector('#flake[role=button]');
  return { ...app, was: { level, design } };
}

test('G1, G2, G3: at every size the page holds what it should, in order, with the flake no smaller, the level large, and the round button clear of the circle', () => Promise.all(EVERY.map(async ([name, options]) => {
  const app = await flat({ ...options, ...calm }, [DIAMOND, LOPSIDED]);
  const { page, was } = app;
  assert.deepEqual(await faults(page), [], name); // which holds each control to 44 points, too
  const look = await page.evaluate(() => {
    const seen = (e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible';
    const about = (id) => {
      const e = document.getElementById(id);
      const { x, y, width, height } = e.getBoundingClientRect();
      const { fontSize, backgroundColor, borderTopWidth, borderTopStyle } = getComputedStyle(e);
      return [id, { x, y, width, height, right: x + width, bottom: y + height, mid: x + width / 2, font: parseFloat(fontSize), fill: backgroundColor, border: borderTopStyle === 'none' ? 0 : parseFloat(borderTopWidth), text: e.textContent }];
    };
    const controls = [...document.querySelectorAll('#finish :is(button, a, input, [role=button])')].filter(seen).map((e) => e.id);
    const fonts = [...document.querySelectorAll('#finish *')].filter((e) => seen(e) && !e.closest('.unseen, h2, #award') && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim())).map((e) => parseFloat(getComputedStyle(e).fontSize));
    const [circle, button] = [document.querySelector('.ring'), document.getElementById('show-folded')].map((e) => { const b = e.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2, b.width / 2]; });
    return {
      controls, fonts, circle, button, ...Object.fromEntries(['edit', 'finish-title', 'new-flake', 'award', 'flake', 'tap-hint', 'to-print', 'share', 'show-folded'].map(about)),
      shape: document.querySelector('#show-folded path').getAttribute('d'), edge: getComputedStyle(document.getElementById('show-folded')).boxShadow,
    };
  });
  assert.deepEqual(look.controls, ['edit', 'new-flake', 'flake', 'show-folded', 'to-print', 'share'], name);
  const { edit, award, flake, share } = look;
  const [title, fresh, hint, print] = ['finish-title', 'new-flake', 'tap-hint', 'to-print'].map((id) => look[id]);
  assert.deepEqual([edit.text, title.text, fresh.text, print.text, share.text], ['Edit', 'Your snowflake', 'New flake', 'Print', 'Download'], name);
  const under = await page.evaluate(() => ['edit', 'new-flake'].map((id) => {
    const { x, width, bottom } = document.getElementById(id).getBoundingClientRect();
    return document.elementFromPoint(x + width / 2, bottom - 0.5)?.id;
  }));
  assert.deepEqual(under, ['edit', 'new-flake'], `${name}: the level covers no button`);
  assert.ok(edit.right <= title.x && title.right <= fresh.x && Math.abs(edit.y - fresh.y) < 1, `${name}: the top row`);
  for (const plain of [edit, fresh]) assert.ok(plain.fill === 'rgba(0, 0, 0, 0)' && !plain.border && plain.font < print.font, `${name}: plain text`);
  assert.ok(award.y >= title.bottom - 8 && Math.abs(award.mid - title.mid) < 1.5, `${name}: the level, centered under the title`);
  const { width: w, height: h } = options.viewport;
  if (w > h && h < 480) assert.ok([edit, award, hint, print, share].every(({ x }) => x >= flake.right), `${name}: beside the flake`);
  else assert.ok(award.bottom <= flake.y && flake.bottom <= hint.y + 1, `${name}: above and below the flake`);
  assert.ok(award.bottom <= hint.y && hint.bottom <= print.y, `${name}: the words above Print`);
  if (Math.abs(print.y - share.y) < 1) assert.ok(h < 801 && w >= 600 && print.right <= share.x, `${name}: side by side only where it is low`);
  else assert.ok(share.y >= print.bottom && Math.abs(share.x - print.x) < 1, `${name}: Share below Print`);
  assert.ok(Math.abs(print.width - share.width) < 1 && Math.abs(print.height - share.height) < 1, `${name}: the same size`);
  assert.deepEqual(await filled(page), ['to-print'], name);
  assert.ok(share.border >= 1, `${name}: outlined`);
  assert.ok(Math.min(flake.width, flake.height) >= BEFORE[name] - 0.5, `${name}: ${Math.min(flake.width, flake.height)} across, and was ${BEFORE[name]}`);

  // G2
  assert.ok(award.font >= 22 && award.font > Math.max(...look.fonts), `${name}: ${award.font} px, and ${look.fonts}`);
  assert.deepEqual([award.text, await app.award()], [`Level: ${was.level}`, was.level], name);

  // G3
  const [[cx, cy, r], [bx, by, half]] = [look.circle, look.button];
  assert.ok(half >= 24 && half <= 30, `${name}: ${2 * half} across`);
  assert.ok(Math.hypot(bx - cx, by - cy) >= r + half && bx > cx && by > cy, `${name}: at the lower right, clear of the circle`);
  assert.ok(contrast(look.edge.match(/\d+/g).slice(0, 3).map(Number), [223, 234, 243]) >= 3, `${name}: its edge`);
  await rest(page);
  await app.press('#show-folded');
  const [closed, open, whole] = await page.evaluate(() => ['#closed path', '#show-folded path', '#opened .paper'].map((one) => document.querySelector(one).getAttribute('d')));
  assert.deepEqual([look.shape, open], [closed, whole], `${name}: it shows what a press brings, with every cut`);

  // The question.
  await rest(page);
  await app.press('#new-flake');
  assert.deepEqual([await faults(page), await active(page)], [[], 'keep-flake'], name);
  assert.deepEqual(app.errors, []);
  await app.context.close();
})));

/** In the page: how much darker a picture of it is along the 12 fold lines than close beside them, on whole paper, at most, in steps of 255. */
async function foldsIn(png) {
  const image = new Image();
  image.src = `data:image/png;base64,${png}`;
  await image.decode();
  const ctx = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
  ctx.drawImage(image, 0, 0);
  const { data } = ctx.getImageData(0, 0, image.width, image.height);
  const box = document.querySelector('.ring').getBoundingClientRect();
  const many = image.width / innerWidth;
  const each = box.width / 212; // points for each mm
  const mean = (angle, by) => { // along a line from the middle, `by` points beside the fold
    let [sum, n] = [0, 0];
    for (let r = 14; r < 40; r += 0.2) {
      const [x, y] = [box.x + box.width / 2 + r * each * Math.cos(angle) - by * Math.sin(angle), box.y + box.height / 2 + r * each * Math.sin(angle) + by * Math.cos(angle)];
      sum += data[(Math.round(y * many) * image.width + Math.round(x * many)) * 4];
      n++;
    }
    return sum / n;
  };
  return Math.max(...Array.from({ length: 12 }, (_, i) => {
    const angle = (i * Math.PI) / 6;
    return Math.min(mean(angle, -4), mean(angle, 4)) - Math.min(...[-1, -0.5, 0, 0.5, 1].map((by) => mean(angle, by)));
  }));
}

test('G4: the fold lines go within a second of the flake lying flat, each time, and the falling flake has none. The designer, the folded paper and the sheet keep theirs', async () => {
  const app = await open({ deviceScaleFactor: 2 });
  const { page } = app;
  await app.cut(DIAMOND);
  assert.deepEqual(await page.evaluate(() => { const css = getComputedStyle(document.querySelector('#main .creases')); return [css.opacity, css.stroke !== 'none']; }), ['1', true], 'the designer');
  const lines = () => page.evaluate(() => Number(getComputedStyle(document.querySelector('#opened .creases')).opacity));
  await page.waitForTimeout(350);
  await page.tap('#unfold');
  for (const what of ['on arrival', 'unfolded again']) {
    if (what !== 'on arrival') {
      await page.tap('#show-folded');
      await page.waitForSelector('#closed path');
      assert.ok(await page.evaluate(() => getComputedStyle(document.querySelector('#closed path')).stroke !== 'none'), 'the folded paper has its edges');
      await rest(page);
      await page.tap('#show-folded');
    }
    // The first moment at which it lies flat, and what is there a second later.
    const [at, later] = await page.evaluate(() => new Promise((ok) => {
      const now = () => Number(getComputedStyle(document.querySelector('#opened .creases')).opacity);
      const look = () => {
        if (document.querySelector('.opening, #opening path') || !document.querySelector('#opened').getClientRects().length) return void requestAnimationFrame(look);
        const first = now();
        return void setTimeout(() => ok([first, now()]), 1000);
      };
      look();
    }));
    assert.ok(at > 0.8 && later === 0, `${what}: ${at}, then ${later}`);
  }
  const shot = async () => page.evaluate(foldsIn, (await page.screenshot()).toString('base64'));
  assert.ok(await shot() < 2, 'nothing is to be seen of them');
  await page.addStyleTag({ content: '.lined #opened .creases { opacity: 1; }' });
  await page.evaluate(() => document.documentElement.classList.add('lined'));
  assert.ok(await shot() > 6, 'and this measure would see them');
  await page.evaluate(() => document.documentElement.classList.remove('lined'));
  assert.ok(await page.locator('#paper [data-role=step] .crease, #paper .crease').count() > 0, 'the sheet');

  const falls = await finished({ deviceScaleFactor: 2 });
  await fall(falls);
  await faded(falls);
  assert.ok(await falls.page.evaluate(foldsIn, (await falls.page.screenshot()).toString('base64')) < 2, 'the falling flake');

  const still = await flat(calm);
  assert.deepEqual(await still.page.evaluate(() => [getComputedStyle(document.querySelector('#opened .creases')).opacity, document.getAnimations().length]), ['0', 0], 'with reduced motion they are never there');
  assert.equal(await lines(), 0);
  assert.deepEqual([...app.errors, ...falls.errors, ...still.errors], []);
});

/** A share menu for the page. `answer` is what comes of it: '' for shared, 'waits', or the name of an error. What it was given is noted. */
const withMenu = (answer, more = '') => ({
  before: (page) => page.addInitScript(`(() => {
    window.answer = ${JSON.stringify(answer)};
    window.shares = [];
    Navigator.prototype.canShare = ({ files }) => files.length === 1 && files[0].type === 'image/png';
    Navigator.prototype.share = async (data) => {
      window.shares.push({ keys: Object.keys(data), files: data.files, active: navigator.userActivation.isActive });
      if (window.answer === 'waits') await new Promise((ok) => { window.shut = ok; });
      else if (window.answer) throw new DOMException('no', window.answer);
    };
    ${more}
  })()`),
});
const label = ({ page }) => page.evaluate(() => ['share', 'saved'].map((id) => document.getElementById(id).textContent));
const countDownloads = ({ page }) => {
  const all = [];
  page.on('download', (file) => all.push(file));
  return all;
};

test('G5: Share hands one PNG to the device, with no words or link, and it is the very picture that Download saves', async () => {
  const plain = await flat(calm);
  assert.deepEqual(await label(plain), ['Download', '']);
  const [file] = await Promise.all([plain.page.waitForEvent('download'), plain.page.tap('#share')]);
  assert.equal(file.suggestedFilename(), 'snowflake.png');
  const wanted = (await readFile(await file.path())).toString('base64');

  for (const early of [true, false]) { // pressed before the picture is made ahead, and after
    const app = await flat({ ...calm, ...withMenu('') });
    const { page } = app;
    const downloads = countDownloads(app);
    if (!early) await page.waitForTimeout(2500);
    const at = await page.evaluate(() => {
      document.getElementById('share').click();
      return [document.getElementById('share').textContent, document.getElementById('share').getAttribute('aria-disabled')];
    });
    assert.deepEqual(at, early ? ['Preparing…', 'true'] : ['Share', 'false']);
    await page.waitForFunction(() => window.shares.length);
    const [given] = await page.evaluate(async () => Promise.all(window.shares.map(async ({ keys, files }) => ({
      keys, files: await Promise.all(files.map(async (f) => [f.name, f.type, btoa(Array.from(new Uint8Array(await f.arrayBuffer()), (v) => String.fromCharCode(v)).join(''))])),
    }))));
    assert.deepEqual([given.keys, given.files.length, given.files[0].slice(0, 2)], [['files'], 1, ['snowflake.png', 'image/png']]);
    assert.ok(given.files[0][2] === wanted, 'the same picture');
    await page.waitForTimeout(100);
    assert.deepEqual([await label(app), downloads.length, app.errors], [['Share', ''], 0, []]);
    // By a finger the browser counts the press as fresh.
    await page.waitForTimeout(700);
    await page.tap('#share');
    await page.waitForFunction(() => window.shares.length === 2);
    assert.equal(await page.evaluate(() => window.shares[1].active), true);
    await app.context.close();
  }
});

test('G5: with reduced motion and no scene the picture is made ahead all the same, also after Edit and Done again', async () => {
  const app = await open({ ...calm, ...withMenu('', `
    const context = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function getContext(type, ...rest) { return type === 'webgl2' ? null : context.call(this, type, ...rest); };
    window.made = 0;
    const real = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function toBlob(done, ...rest) { real.call(this, (blob) => { done(blob); window.made++; }, ...rest); };`) });
  const { page } = app;
  await app.cut(DIAMOND);
  await app.unfold();
  await app.press('#edit');
  await app.unfold();
  await page.waitForFunction(() => window.made, null, { timeout: 5000 });
  await page.waitForTimeout(1200); // in which a second one would be made
  const now = await page.evaluate(async () => {
    document.getElementById('share').click();
    const words = document.getElementById('share').textContent;
    for (let i = 0; i < 20; i++) await null; // no timer comes between the press and the menu
    return [words, window.shares.length, window.made];
  });
  assert.deepEqual([now, app.errors], [['Share', 1, 1], []]);
});

test('G5: a refused share downloads instead, a closed menu says nothing, and a menu still open takes no second press', async () => {
  const app = await flat({ ...calm, ...withMenu('NotAllowedError') });
  const { page } = app;
  const downloads = countDownloads(app);
  for (const refusal of ['NotAllowedError', 'DataError', 'TypeError']) {
    await page.evaluate((name) => { window.answer = name; }, refusal);
    const [file] = await Promise.all([page.waitForEvent('download'), page.tap('#share')]);
    assert.deepEqual([file.suggestedFilename(), await label(app)], ['snowflake.png', ['Share', '']], refusal);
    await page.waitForTimeout(700); // or the next press counts as this one
  }
  await page.evaluate(() => { window.answer = 'AbortError'; });
  await page.tap('#share');
  await page.waitForTimeout(700);
  assert.deepEqual([await label(app), downloads.length, await page.evaluate(() => window.shares.length)], [['Share', ''], 3, 4]);
  await page.evaluate(() => { window.answer = 'waits'; });
  for (let i = 0; i < 2; i++) {
    await page.tap('#share');
    await page.waitForTimeout(700);
  }
  assert.deepEqual([await label(app), await page.evaluate(() => window.shares.length)], [['Share', ''], 5]);
  await page.evaluate(() => window.shut());
  await page.waitForTimeout(700);
  await page.tap('#share');
  await page.waitForFunction(() => window.shares.length === 6);
  assert.deepEqual([downloads.length, app.errors], [3, []]);
});

test('G5: where the browser says no to pictures, or fails when asked, the button reads Download, and downloads', async () => {
  for (const no of ['Navigator.prototype.canShare = () => false;', 'Navigator.prototype.canShare = () => { throw new Error("no"); };', 'Navigator.prototype.canShare = undefined;']) {
    const app = await flat({ ...calm, ...withMenu('', no) });
    assert.deepEqual(await label(app), ['Download', ''], no);
    await Promise.all([app.page.waitForEvent('download'), app.page.tap('#share')]);
    assert.deepEqual([await app.page.evaluate(() => window.shares.length), app.errors], [0, []], no);
    await app.context.close();
  }
});

test('G5: a picture that cannot be made is owned up to, also when it was tried ahead, and the next press tries again', async () => {
  const app = await flat({ ...calm, ...withMenu('', `
    window.tries = 0;
    const real = HTMLCanvasElement.prototype.toBlob;
    HTMLCanvasElement.prototype.toBlob = function toBlob(done, ...rest) { window.tries++; if (window.mended) real.call(this, done, ...rest); else done(null); };`) });
  const { page } = app;
  const downloads = countDownloads(app);
  await page.waitForFunction(() => window.tries === 1);
  assert.deepEqual(await label(app), ['Share', ''], 'nobody has asked yet');
  await page.tap('#share');
  await page.waitForFunction(() => document.getElementById('saved').textContent);
  assert.deepEqual([await label(app), await faults(page)], [['Share', 'The picture could not be saved. Try again.'], []]);
  await page.evaluate(() => { window.mended = true; });
  await page.waitForTimeout(700);
  await page.tap('#share');
  await page.waitForFunction(() => window.shares.length === 1);
  assert.deepEqual([await label(app), downloads.length, app.errors], [['Share', ''], 0, []]);
});

test('G6: New flake changes nothing until it is confirmed, each way to keep the flake leads back, and nothing restores it after that', async () => {
  const app = await flat(calm, [DIAMOND, [[26, 0], [32, 9], [38, 0]]]);
  const { page, was } = app;
  const showing = () => page.evaluate(() => ['finish', 'ask'].filter((id) => !document.getElementById(id).hidden).join());
  const ask = async () => {
    await rest(page);
    await app.press('#new-flake');
    assert.deepEqual([await showing(), await active(page), await app.design()], ['finish,ask', 'keep-flake', was.design]);
    await rest(page);
  };
  await ask();
  const tree = (await app.cdp.send('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored && n.name?.value && /^(dialog|heading|button)$/.test(n.role.value)).map((n) => `${n.role.value}: ${n.name.value}`);
  assert.deepEqual(tree, ['dialog: Start a new flake?', 'heading: Start a new flake?', 'button: Keep this one', 'button: New flake'], 'and nothing under it');
  await page.tap('#ask-title');
  assert.equal(await showing(), 'finish,ask', 'a tap on the question itself keeps it open');
  await app.press('#keep-flake');
  const ways = {
    'Keep this one': async () => {}, // pressed above
    Escape: () => page.keyboard.press('Escape'),
    Back: () => back(page),
    'a tap outside': () => page.touchscreen.tap(195, 60),
    'a tap on the flake under it': async () => pressAt(app, await middle(app).then(([x]) => [x, 180])),
  };
  for (const [way, keep] of Object.entries(ways)) {
    if (way !== 'Keep this one') await ask();
    await keep();
    assert.deepEqual([await showing(), await active(page), await app.design(), await page.isVisible('#fall')], ['finish', 'new-flake', was.design, false], way);
  }
  await ask();
  await app.press('#start-new');
  assert.deepEqual([await showing(), await isTitle(page), await active(page)], ['', true, 'name']);
  await rest(page);
  await app.press('#play-design');
  assert.deepEqual([await app.count(), await active(page)], [0, 'home']);
  await startsAfresh(app);
  assert.deepEqual(app.errors, []);
});

test('G6: a double tap on New flake only asks, and a double tap on either answer presses nothing under it', async () => {
  const app = await flat(calm);
  const { page, was } = app;
  const twice = async (id) => {
    const { x, y, width, height } = await page.locator(`#${id}`).boundingBox();
    for (let i = 0; i < 2; i++) await page.touchscreen.tap(x + width / 2, y + height / 2);
    await rest(page);
  };
  await twice('new-flake');
  assert.deepEqual([await page.isVisible('#ask'), await app.design()], [true, was.design]);
  await twice('keep-flake');
  assert.deepEqual([await page.isVisible('#ask'), await page.isVisible('#fall'), await page.isVisible('#finish')], [false, false, true]);
  await app.press('#new-flake');
  await rest(page);
  await twice('start-new');
  assert.deepEqual([await page.isVisible('#finish'), await isTitle(page), await page.isVisible('#play-design'), app.errors], [false, true, true, []]);
});

test('G6: Enter held down on New flake asks once, and held on Keep this one closes the question once', async () => {
  const app = await flat(calm);
  const { page, was } = app;
  const hold = async () => {
    const seen = [];
    for (let i = 0; i < 6; i++) {
      await page.keyboard.down('Enter');
      seen.push(await page.isVisible('#ask'));
    }
    await page.keyboard.up('Enter');
    return seen;
  };
  await page.focus('#new-flake');
  assert.deepEqual([await hold(), await active(page)], [Array(6).fill(true), 'keep-flake']);
  assert.deepEqual([await hold(), await active(page)], [Array(6).fill(false), 'new-flake']);
  assert.deepEqual([await app.design(), app.errors], [was.design, []]);
});

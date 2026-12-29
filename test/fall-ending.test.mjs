// Change 006, F12 to F19, F21 and F23: every way out of the scene, and what is there after it.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { DIAMOND, run as shell } from './browser.mjs';
import { EVERY, calm, cameBack, done, faded, fall, finished, held, middle, pictureAfter, pressAt, ready, run, runOut, shown } from './falling.mjs';
import { active, back, computer, contrast, faults, press, tabTo } from './screen.mjs';

const moments = { falling: 2500, melting: 7500, drying: 9900 };
const goBack = (app) => app.page.evaluate(() => history.back());
const ways = {
  'a tap': (app) => pressAt(app, [30, 40]),
  Enter: (app) => app.page.keyboard.press('Enter'),
  Space: (app) => app.page.keyboard.press('Space'),
  Escape: (app) => app.page.keyboard.press('Escape'),
  Back: goBack,
};

for (const [way, end] of Object.entries(ways)) test(`F12, F15: ${way} ends the scene while it falls, melts or dries, and leads to the finish page. One more Back leads to the designer`, async () => {
  const app = await finished();
  const { page } = app;
  for (const [when, ms] of Object.entries(moments)) {
    await fall(app);
    await run(app, ms);
    assert.equal(await active(page), 'stop-fall');
    await end(app);
    await cameBack(app, `${way}, ${when}`);
    // A second scene works.
    await fall(app);
    await run(app, 1000);
    await end(app);
    await cameBack(app, `${way} again, ${when}`);
    await back(page);
    assert.equal(await shown(app), '', when);
    assert.equal(await page.evaluate(() => document.getElementById('app').inert), false);
    await run(app, 400);
    await done(app);
    await ready(app);
    assert.equal(await active(page), 'finish-title', 'on arrival the focus stays on the title');
  }
  assert.deepEqual(app.errors, []);
});

test('F15: when the scene has run its course, the page comes back in the same way, and so it does with the focus elsewhere', async () => {
  const app = await finished();
  for (let i = 0; i < 2; i++) {
    await fall(app);
    await runOut(app);
    await cameBack(app, String(i));
    assert.equal(await app.page.evaluate(() => getComputedStyle(document.querySelector('.ring')).stroke), 'none', 'a finger needs no ring');
  }
  // Someone who has gone on to something else keeps the focus.
  await fall(app);
  await run(app, 1000);
  await app.page.keyboard.press('Escape');
  await run(app, 200);
  await app.page.evaluate(() => { document.activeElement.blur(); });
  await ready(app);
  assert.notEqual(await active(app.page), 'flake');
});

test('F13: the second half of a double tap does not end what the first began, nor does a key still held down. A tap a second later does', async () => {
  const app = await finished();
  const { page } = app;
  const at = await middle(app);
  for (const gap of [100, 250]) {
    await fall(app);
    await run(app, gap, 10);
    await pressAt(app, [at[0] + 6, at[1] - 4]);
    assert.equal(await shown(app), 'finish,fall', `${gap} ms`);
    await run(app, 1000 - gap);
    assert.equal(await shown(app), 'finish,fall', `${gap} ms`);
    await pressAt(app, at);
    await cameBack(app, `${gap} ms`);
  }
  for (const key of ['Enter', 'Space']) {
    await page.focus('#flake');
    for (let i = 0; i < 60; i++) { // 2 seconds, as a key repeats
      await page.keyboard.down(key);
      await run(app, 33, 33);
    }
    assert.equal(await shown(app), 'finish,fall', `${key} held`);
    await page.keyboard.up(key);
    await run(app, 100);
    assert.equal(await shown(app), 'finish,fall', `${key} let go`);
    // Held down again, it ends the scene once, and does not start the next.
    for (let i = 0; i < 60; i++) {
      await page.keyboard.down(key);
      await run(app, 33, 33);
      if (key === 'Space' && i === 5) await page.keyboard.up(key); // Space counts when it is let go
    }
    assert.equal(await shown(app), 'finish', `${key} ends it`);
    await ready(app);
    await page.keyboard.down(key);
    assert.equal(await shown(app), 'finish', `${key} is still down`);
    await page.keyboard.up(key);
    await cameBackSoon(app);
  }
  assert.deepEqual(app.errors, []);
});
/** The page as it is after a scene, when it has long been back. */
async function cameBackSoon(app) {
  await run(app, 400);
  assert.deepEqual([await shown(app), await active(app.page), await app.page.getAttribute('#flake', 'role')], ['finish', 'flake', 'button']);
}

for (const still of [false, true]) test(`F14: a tap that ends the scene presses nothing underneath, wherever it lands${still ? ', with reduced motion' : ''}`, async () => {
  const app = await finished(still ? calm : {});
  const { page } = app;
  const design = await app.design();
  const places = await page.evaluate(() => ['to-print', 'share', 'edit', 'new-flake', 'show-folded', 'flake', 'finish-title'].map((id) => {
    const { x, y, width, height } = document.getElementById(id).getBoundingClientRect();
    return [id, [x + width / 2, y + height / 2]];
  }));
  for (const [id, at] of places) {
    for (const twice of still ? [false, true] : [false]) {
      await fall(app);
      await run(app, 1500);
      await pressAt(app, at);
      if (twice) { // nor does the second half of a double tap
        await run(app, 150);
        await pressAt(app, at);
      }
      await page.waitForTimeout(70); // a picture would be on its way
      assert.deepEqual([await shown(app), await page.textContent('#share'), await page.getAttribute('#show-folded', 'aria-label'), await page.isVisible('#ask'), await app.design()], ['finish', 'Download', 'Fold it up', false, design], id);
      await ready(app);
    }
  }
  assert.deepEqual(app.errors, []);
});

test('F16: another width ends the scene and leaves the page right for it. Another height does not, and the scene still fills the screen', () => Promise.all([
  [{}, [664, 390]], [{ viewport: { width: 844, height: 340 } }, [390, 700]], [computer(), [1000, 720]], [computer(), [1300, 640]], [calm, [360, 664]],
].map(async ([options, [width, height]]) => {
  const app = await finished(options);
  const { page } = app;
  const old = page.viewportSize();
  await fall(app);
  await run(app, 2500);
  for (const by of [-80, 80, 0]) {
    await page.setViewportSize({ width: old.width, height: old.height + by });
    await page.waitForFunction((h) => document.getElementById('scene').height === Math.round(h * Math.min(2.5, devicePixelRatio)), old.height + by, { polling: 20 });
    await run(app, 100);
    assert.equal(await shown(app), 'finish,fall', `${by} higher`);
    const fills = await page.evaluate(() => ['sky', 'scene', 'stop-fall'].map((id) => { const b = document.getElementById(id).getBoundingClientRect(); return [b.x, b.y, b.width, b.height].join(); }));
    assert.deepEqual(new Set(fills), new Set([`0,0,${old.width},${old.height + by}`]), `${by} higher`);
  }
  const { left, right, area } = await pictureAfter(app, 100);
  assert.ok(area > 5000 && right > left, 'and the flake is still there');
  await page.setViewportSize({ width, height });
  await cameBack(app, `${width} by ${height}`, { calm: options === calm });
  await run(app, 400);
  assert.deepEqual(await faults(page), [], `${width} by ${height}`);
  // The next one starts from its new place.
  await fall(app);
  const first = await pictureAfter(app, 0.1);
  if (options !== calm) {
    const [x] = await page.evaluate(() => { const b = document.querySelector('.ring').getBoundingClientRect(); return [b.x + b.width / 2]; });
    assert.ok(Math.abs((first.left + first.right) / 2 - x) < 2, `${JSON.stringify(first)}, not round ${x}`);
  }
  assert.deepEqual(app.errors, []);
  await app.context.close();
})));

/** The browser takes the graphics away, or gives them back. */
const graphics = ({ page }, what) => page.evaluate((name) => new Promise((ok) => {
  const canvas = document.getElementById('scene');
  window.losing ??= canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
  canvas.addEventListener(name === 'loseContext' ? 'webglcontextlost' : 'webglcontextrestored', () => setTimeout(ok), { once: true });
  window.losing[name]();
}), what);

test('F17: with the graphics lost during the scene the page comes back. The next tap works if they return, and else there is no hint', async () => {
  const app = await finished();
  const { page } = app;
  const isPicture = async (what) => {
    assert.deepEqual([await shown(app), await page.textContent('#tap-hint'), await page.getAttribute('#flake', 'role'), await page.getAttribute('#flake', 'tabindex')], ['finish', '', 'img', null], what);
    await pressAt(app, await middle(app));
    assert.equal(await shown(app), 'finish', what);
    await run(app, 400);
  };
  for (const ms of [2000, 7500]) {
    await fall(app);
    await run(app, ms);
    await graphics(app, 'loseContext');
    assert.equal(await shown(app), 'finish');
    assert.equal(await active(page), 'finish-title');
    await run(app, 1000);
    // They return while the paper opens.
    if (ms === 2000) await graphics(app, 'restoreContext');
    await run(app, 1500);
    if (ms !== 2000) {
      assert.ok(await page.isVisible('#to-print'));
      assert.equal(await active(page), 'finish-title');
      await isPicture('they do not return');
      await page.focus('#finish-title');
      await graphics(app, 'restoreContext'); // or only later
    }
    await ready(app);
    assert.equal(await active(page), 'flake');
    await fall(app);
    assert.ok((await pictureAfter(app, 1000)).area > 5000, 'and it is no empty screen');
    await page.keyboard.press('Escape');
    await cameBack(app);
  }
  // Lost on the page itself, with the focus on the flake, which is then no button.
  assert.equal(await active(page), 'flake');
  await graphics(app, 'loseContext');
  assert.equal(await active(page), 'finish-title', 'the focus is not lost with it');
  await isPicture('lost on the page');
  await page.focus('#finish-title');
  await graphics(app, 'restoreContext');
  await ready(app);
  // Lost in the designer, and back at the next Done or not.
  await page.tap('#edit');
  await graphics(app, 'loseContext');
  await run(app, 400);
  await done(app);
  await run(app, 3000);
  await isPicture('lost in the designer');
  await graphics(app, 'restoreContext');
  await ready(app);
  await fall(app);
  assert.deepEqual(app.errors, []);
});

test('F18: with no frames for 20 seconds, as in a hidden tab, the scene goes on from where it was', async () => {
  const app = await finished();
  const { page } = app;
  await fall(app);
  await run(app, 2500);
  const before = await pictureAfter(app, 10);
  const after = await page.evaluate(() => { hold.bare = true; hold.run(20000, 20000); const box = hold.picture(); hold.bare = false; return box; });
  assert.ok(Math.abs(after.top - before.top) < 12 && Math.abs(after.left - before.left) < 12, `${JSON.stringify(before)}, then ${JSON.stringify(after)}`);
  await run(app, 4100);
  assert.equal(await page.textContent('#pun'), '', 'at 6.66 s');
  await run(app, 300);
  assert.notEqual(await page.textContent('#pun'), '', 'at 6.96 s');
});

test('F19: by keyboard alone the flake falls, comes back and falls again, with the focus always somewhere, and a whole ring of 3 to 1 on the page', async () => {
  for (const [name, options] of [EVERY[2], EVERY[7]]) {
    const app = await held(options);
    const { page } = app;
    await tabTo(page, 'unfold');
    await press(page, 'Enter');
    await ready(app);
    await tabTo(page, 'flake');
    for (const [start, stop] of [['Enter', 'Space'], ['Space', 'Enter'], ['Enter', 'Escape']]) {
      await page.keyboard.press(start);
      assert.deepEqual([await shown(app), await active(page)], ['finish,fall', 'stop-fall'], name);
      await run(app, 1500);
      await page.keyboard.press(stop);
      await cameBack(app, `${name}: ${start}, ${stop}`);
    }
    // All the way round, the ring has its color, and what lies on both sides of it is another.
    await faded(app);
    const shot = (await page.screenshot()).toString('base64');
    const rings = await page.evaluate(async (data) => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const ctx = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
      ctx.drawImage(image, 0, 0);
      const { x, y, width, height } = document.querySelector('.ring').getBoundingClientRect();
      const many = image.width / innerWidth;
      const color = (r, a) => [...ctx.getImageData(Math.round((x + width / 2 + r * Math.cos(a)) * many - 0.5), Math.round((y + height / 2 + r * Math.sin(a)) * many - 0.5), 1, 1).data.slice(0, 3)];
      const r = document.querySelector('.ring').r.baseVal.value * document.getElementById('flake').getScreenCTM().a;
      return Array.from({ length: 180 }, (_, i) => [-4.5, 0, 4.5].map((by) => color(r + by, (i * Math.PI) / 90)));
    }, shot);
    for (const [inner, ring, outer] of rings) {
      for (const beside of [inner, outer]) assert.ok(contrast(ring, beside) >= 3, `${name}: ${ring} beside ${beside}`);
    }
    assert.equal(await page.evaluate(() => { const css = getComputedStyle(document.querySelector('.ring')); return `${css.stroke} ${css.strokeWidth} ${css.vectorEffect}`; }), `${await page.evaluate(() => { const e = document.createElement('i'); e.style.color = 'var(--focus)'; document.body.append(e); const { color } = getComputedStyle(e); e.remove(); return color; })} 3px non-scaling-stroke`);
    await run(app, 400);
    await fall(app);
    await run(app, 1000);
    await pressAt(app, [40, 40]);
    await cameBack(app);
    assert.deepEqual(app.errors, []);
    await app.context.close();
  }
});

for (const still of [false, true]) test(`F21: one thing can be reached during the scene, by its name, and the pun is announced once${still ? ', with reduced motion' : ''}`, async () => {
  const app = await finished(still ? calm : {});
  const { page, cdp } = app;
  const tree = async () => (await cdp.send('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored && n.name?.value).map((n) => `${n.role.value}: ${n.name.value}`);
  assert.ok((await tree()).includes('button: The finished flake, unfolded. Let it fall'));
  assert.ok(!(await tree()).some((name) => /Tap the flake/.test(name)), 'its name says it already');
  await page.evaluate(() => {
    window.heard = [];
    for (const e of document.querySelectorAll('[role=status], [role=alert], [aria-live]')) {
      new MutationObserver(() => { if (e.textContent && !e.closest('[inert]')) window.heard.push([e.id, e.textContent]); }).observe(e, { childList: true, characterData: true, subtree: true });
    }
  });
  await fall(app);
  const name = `The flake is ${still ? 'melting' : 'falling'}. Back to your snowflake`;
  const during = async (pun) => {
    assert.deepEqual((await tree()).filter((one) => !/^(RootWebArea|StaticText|InlineTextBox)/.test(one)), [`button: ${name}`]);
    assert.deepEqual((await tree()).filter((one) => /^StaticText/.test(one)).map((one) => one.slice(12)), pun ? [pun] : []);
    assert.equal(await active(page), 'stop-fall');
    const { width, height } = await page.locator('#stop-fall').boundingBox();
    assert.deepEqual({ width, height }, page.viewportSize());
  };
  await during('');
  await run(app, still ? 1500 : 7000);
  const pun = await page.textContent('#pun');
  await during(pun);
  await run(app, 3000);
  await page.keyboard.press('Tab');
  assert.ok(['stop-fall', ''].includes(await page.evaluate(() => document.activeElement.id)), 'Tab reaches nothing else');
  await page.focus('#stop-fall');
  await runOut(app);
  await cameBack(app, '', { calm: still });
  assert.deepEqual(await page.evaluate(() => window.heard), [['pun', pun]]);
  assert.equal(await page.getAttribute('#pun', 'role'), 'status', 'politely');
});

test('F23: the design, Undo, the saved picture and the printed page are the same before and after a scene, and a page printed during it too', async () => {
  const cuts = [DIAMOND, [[26, 0], [32, 9], [38, 0]]];
  const [app, other] = [await held({}, { cuts }), await finished({}, { cuts })]; // two pages, because a picture is made only once
  const { page } = app;
  const design = await app.design();
  await done(app);
  await ready(app);
  const save = async (from) => {
    const [file] = await Promise.all([from.waitForEvent('download'), from.tap('#share')]);
    return readFile(await file.path());
  };
  const printed = async () => shell('pdftocairo', '-svg', await app.pdf({ format: 'Letter' }), '-').toString();
  const [picture, sheet] = [await save(other.page), await printed()];
  await run(app, 400);
  await fall(app);
  await run(app, 3000);
  assert.equal(await printed(), sheet, 'printed during the scene');
  assert.equal(await shown(app), 'finish,fall', 'which goes on');
  assert.ok((await pictureAfter(app, 100)).area > 5000);
  await runOut(app);
  await cameBack(app);
  assert.ok((await save(page)).equals(picture), 'the picture');
  assert.equal(await printed(), sheet, 'the printed page');
  await run(app, 400);
  await page.tap('#edit');
  assert.equal(await app.design(), design);
  for (const left of [1, 0]) {
    await page.keyboard.press('Control+z');
    assert.equal(await app.count(), left, 'Undo takes back the cuts, one by one');
  }
  assert.deepEqual(app.errors, []);
});

test('F23: a save under way finishes as usual, also when it fails, which the page then says', async () => {
  const first = await finished();
  const [file] = await Promise.all([first.page.waitForEvent('download'), (async () => {
    await first.page.tap('#share');
    await run(first, 400);
    await fall(first);
  })()]);
  assert.equal(file.suggestedFilename(), 'snowflake.png');
  assert.equal(await shown(first), 'finish,fall');
  await first.page.keyboard.press('Escape');
  await cameBack(first);
  assert.equal(await first.page.textContent('#share'), 'Download');

  const app = await finished();
  const { page } = app;
  await page.evaluate(() => { HTMLCanvasElement.prototype.toBlob = (give) => setTimeout(() => give(null), 100); });
  await page.tap('#share');
  await run(app, 400);
  await fall(app);
  await page.waitForFunction(() => document.getElementById('saved').textContent, null, { polling: 20 });
  assert.equal(await shown(app), 'finish,fall');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(50); // the focus moves on by the browser's own clock
  await run(app, 2500);
  assert.ok(await page.isVisible('#saved'));
  assert.deepEqual([await active(page), await faults(page)], ['flake', []]);
  await fall(app); // a tap on the flake clears it
  assert.equal(await page.textContent('#saved'), '');
  assert.deepEqual(app.errors, []);
});

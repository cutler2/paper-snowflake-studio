import assert from 'node:assert/strict';
import { test } from 'node:test';
import { open } from './browser.mjs';

const active = (page) => page.evaluate(() => {
  const e = document.activeElement;
  return e.id || e.value || e.tagName;
});
/** Press Tab until a control has focus, checking on the way that focus can always be seen. */
async function tabTo(page, name, back = false) {
  for (let i = 0; i < 30; i++) {
    if ((await active(page)) === name) return;
    await page.keyboard.press(back ? 'Shift+Tab' : 'Tab');
    const seen = await page.evaluate(() => {
      const e = document.activeElement;
      if (e === document.body) return true;
      const shown = e.matches('input') ? e.closest('label') : e;
      const { outlineStyle, outlineWidth } = getComputedStyle(shown);
      const box = shown.getBoundingClientRect();
      return outlineStyle !== 'none' && parseFloat(outlineWidth) >= 2 && box.width > 0;
    });
    assert.ok(seen, `no focus ring on ${await active(page)}`);
  }
  assert.fail(`Tab never reached ${name}`);
}
const press = async (page, ...keys) => {
  for (const key of keys) await page.keyboard.press(key);
};
const times = (n, key) => Array(n).fill(key);

test('the whole task with the keyboard alone', async () => {
  const app = await open();
  const { page } = app;
  await tabTo(page, 'easy');
  await press(page, 'ArrowRight');
  assert.equal(await page.textContent('#count'), 'Cuts used: 0 of 5');

  // A free cut with two corners, starting where the scissors point waits on the point edge.
  await tabTo(page, 'wedge');
  assert.ok(await page.isVisible('#keys') && await page.isVisible('#point'));
  await press(page, 'Enter', ...times(2, 'Shift+ArrowLeft'), 'Enter', ...times(2, 'Shift+ArrowUp'), ...times(3, 'ArrowUp'), 'Enter');
  await press(page, ...times(4, 'Shift+ArrowRight'), 'Enter');
  assert.equal(await app.count(), 1, await app.message());

  // Start a line and drop it.
  const before = await app.design();
  await press(page, ...times(6, 'Shift+ArrowDown'));
  await press(page, 'Enter', 'Escape');
  assert.equal(await page.locator('#drawn').count(), 0);

  // Place, change edge, slide, resize and cut a shape; then place another and cancel it.
  await tabTo(page, 'tree', true);
  await press(page, 'Enter');
  await tabTo(page, 'wedge');
  const preview = () => page.getAttribute('#preview', 'd');
  let last = await preview();
  for (const key of ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'Shift+ArrowDown', '-', '+', 'ArrowRight', 'ArrowLeft']) {
    await press(page, key);
    const now = await preview();
    assert.notEqual(now, last, `${key} did nothing`);
    last = now;
  }
  await press(page, 'Enter');
  assert.equal(await app.count(), 2, await app.message());
  await tabTo(page, 'heart', true);
  await press(page, 'Enter');
  assert.ok(await page.isVisible('#shape-controls'));
  await press(page, 'Escape');
  assert.equal(await page.isVisible('#shape-controls'), false);
  assert.equal(await active(page), 'heart', 'focus is not lost');

  await press(page, 'Control+z');
  assert.equal(await app.design(), before);
  await tabTo(page, 'over');
  await press(page, 'Enter');
  assert.equal(await app.count(), 0);
  assert.equal(await active(page), 'over', 'focus stays on a button that has nothing left to do');
  await press(page, 'Control+z');
  assert.equal(await app.count(), 1);

  await tabTo(page, 'unfold');
  await press(page, 'Enter');
  assert.equal(await page.isVisible('#wedge'), false);
  await press(page, 'Escape');
  assert.ok(await page.isVisible('#wedge'));
  assert.equal(await active(page), 'unfold');
  await tabTo(page, 'print');
  await press(page, 'Enter');
  assert.equal(await page.evaluate(() => window.printed), 1);
  await tabTo(page, 'save');
  await Promise.all([page.waitForEvent('download'), press(page, 'Enter')]);
  assert.deepEqual(app.errors, []);
});

/** The task through a pointer: `hit` presses a control or a place, `slide` drags across the wedge. */
async function wholeTask(app, hit, slide) {
  const { page } = app;
  await hit('#levels label:nth-of-type(2)');
  assert.equal(await page.textContent('#count'), 'Cuts used: 0 of 5');
  await slide([42, -0.5], [42, 11], [54, 11], [54, -0.5]);
  assert.equal(await app.count(), 1, await app.message());
  await hit('[value=heart]');
  const first = await page.getAttribute('#preview', 'd');
  await slide([60, 10], [50, 25]);
  assert.notEqual(await page.getAttribute('#preview', 'd'), first, 'dragging moves the shape');
  await hit('#smaller');
  await hit('#bigger');
  await hit('#smaller');
  await hit('#cut');
  assert.equal(await app.count(), 2, await app.message());
  await hit('[value=house]');
  await hit('#cancel');
  await hit('#undo');
  assert.equal(await app.count(), 1);
  await hit([75, 0]);
  await hit('#cancel-line');
  await hit('#over');
  await hit('#undo');
  assert.equal(await app.count(), 1);
  await hit('#unfold');
  assert.equal(await page.isVisible('#wedge'), false);
  await hit('#unfold');
  assert.ok(await page.isVisible('#wedge'));
  await hit('#print');
  assert.equal(await page.evaluate(() => window.printed), 1);
  await Promise.all([page.waitForEvent('download'), hit('#save')]);
  assert.deepEqual(app.errors, []);
}

const middleOf = async (app, target) => {
  if (Array.isArray(target)) return app.place(target);
  const box = await app.page.locator(target).boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
};

test('the whole task with the mouse alone', async () => {
  const app = await open();
  await wholeTask(app, async (target) => app.page.mouse.click(...(await middleOf(app, target))), app.drag);
});

test('the whole task with touch alone', async () => {
  const app = await open({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  const cdp = await app.context.newCDPSession(app.page);
  const touch = (type, at) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: at ? [{ x: at[0], y: at[1] }] : [] });
  await wholeTask(
    app,
    async (target) => app.page.touchscreen.tap(...(await middleOf(app, target))),
    async (...points) => {
      const at = await Promise.all(points.map(app.place));
      await touch('touchStart', at[0]);
      for (let i = 1; i < at.length; i++) {
        for (let t = 1; t <= 10; t++) await touch('touchMove', [0, 1].map((k) => at[i - 1][k] + ((at[i][k] - at[i - 1][k]) * t) / 10));
      }
      await touch('touchEnd');
    },
  );
});

// ---- Colour ----

const rgb = (css) => css.match(/[\d.]+/g).map(Number);
const light = ([r, g, b]) => {
  const [R, G, B] = [r, g, b].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * R + 0.7152 * G + 0.0722 * B;
};
const contrast = (a, b) => {
  const [x, y] = [light(rgb(a)), light(rgb(b))].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

test('text is at least 4.5:1, and outlines, controls and the focus ring at least 3:1', async () => {
  const app = await open();
  const measure = () => app.page.evaluate(() => {
    const shown = (e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible';
    const behind = (e) => {
      for (let n = e; n; n = n.parentElement) {
        const c = getComputedStyle(n).backgroundColor;
        if (!/, 0\)$/.test(c)) return c;
      }
      return 'rgb(255, 255, 255)';
    };
    const css = (e) => getComputedStyle(e);
    const ownText = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    return {
      text: [...document.querySelectorAll('#app *')].filter((e) => shown(e) && ownText(e))
        .map((e) => [e.textContent.trim(), e.closest('svg') ? css(e).fill : css(e).color, behind(e)]),
      borders: [...document.querySelectorAll('#app button, .segments label')].filter(shown)
        .map((e) => [e.textContent.trim(), css(e).borderTopColor, behind(e.parentElement)]),
      strokes: [...document.querySelectorAll('#wedge .paper, #wedge .preview, #wedge .drawn, #wedge .spot, #wedge .keep')]
        .flatMap((e) => [behind(e), 'rgb(255, 255, 255)'].map((b) => [e.getAttribute('class'), css(e).stroke, b])),
    };
  });
  const check = async (state) => {
    const { text, borders, strokes } = await measure();
    for (const [what, a, b] of text) assert.ok(contrast(a, b) >= 4.5, `${state}: "${what}" is ${contrast(a, b).toFixed(2)}`);
    for (const [what, a, b] of [...borders, ...strokes]) assert.ok(contrast(a, b) >= 3, `${state}: ${what} is ${contrast(a, b).toFixed(2)}`);
  };
  // The header sits on the darkest part of the page's gradient at worst.
  for (const b of ['rgb(223, 234, 243)', 'rgb(248, 251, 253)', 'rgb(219, 232, 242)']) assert.ok(contrast('rgb(10, 75, 181)', b) >= 3);
  assert.ok(contrast('rgb(27, 49, 67)', 'rgb(223, 234, 243)') >= 4.5);
  await check('start');
  await app.drag([50, 8], [55, 9]);
  await app.message();
  await check('refused');
  await app.tool('house');
  await check('placing');
  await app.page.click('#cut');
  await app.tap([20, 0]);
  await check('drawing');
  await app.page.focus('#wedge');
  await check('keys');
  await app.page.click('#unfold');
  await check('unfolded');
});

test('messages and the cut count are announced', async () => {
  const app = await open();
  const live = await app.page.evaluate(() => ['message', 'count'].map((id) => document.getElementById(id).getAttribute('role')));
  assert.deepEqual(live, ['status', 'status']);
  // Every control has a name.
  const { nodes } = await (await app.context.newCDPSession(app.page)).send('Accessibility.getFullAXTree');
  const controls = nodes.filter((n) => !n.ignored && ['button', 'radio', 'application', 'image'].includes(n.role?.value));
  assert.ok(controls.length >= 13);
  for (const node of controls) assert.ok(node.name?.value, `a ${node.role.value} has no name`);
  // The count speaks when it changes, and only then.
  await app.page.evaluate(() => {
    window.counted = 0;
    new MutationObserver(() => window.counted++).observe(document.getElementById('count'), { childList: true, characterData: true, subtree: true });
  });
  await app.tool('house');
  await app.page.click('#bigger');
  await app.page.click('#cancel');
  assert.equal(await app.page.evaluate(() => window.counted), 0, 'nothing was cut, so the count stays quiet');
  await app.tool('house');
  await app.page.click('#cut');
  assert.equal(await app.page.evaluate(() => window.counted), 1);
  await app.page.click('#undo');
  // The same refusal twice changes the live region twice, so it is read twice.
  await app.page.evaluate(() => {
    window.said = [];
    new MutationObserver(() => window.said.push(document.getElementById('message').textContent)).observe(document.getElementById('message'), { childList: true });
  });
  for (let i = 0; i < 2; i++) {
    await app.drag([50, 8], [55, 9]);
    await app.message();
  }
  assert.equal((await app.page.evaluate(() => window.said)).filter(Boolean).length, 2);
});

// ---- Layout ----

/** Problems with the layout as it stands: overlaps, clipped text, small targets, things off screen. */
const layoutFaults = (page, noScroll) => page.evaluate((mustFit) => {
  const faults = [];
  const root = document.documentElement;
  if (root.scrollWidth > innerWidth) faults.push('scrolls sideways');
  if (mustFit && root.scrollHeight > innerHeight) faults.push(`scrolls down by ${root.scrollHeight - innerHeight}`);
  const shown = (e) => e.getClientRects().length > 0;
  const items = [...document.querySelectorAll('#app h1, #app p, #app button, #app .segments label, #app .stage')].filter(shown);
  const boxes = items.map((e) => ({ name: e.id || e.textContent.trim(), e, b: e.getBoundingClientRect() }));
  boxes.forEach(({ name, e, b }, i) => {
    if (!b.width || !b.height) return;
    if (b.left < 0 || b.right > innerWidth + 0.5) faults.push(`${name} runs off the side`);
    if (e.scrollWidth > e.clientWidth + 1 && !e.matches('svg')) faults.push(`${name} is clipped`);
    if (e.matches('button, label') && (b.width < 44 || b.height < 44)) faults.push(`${name} is ${b.width} by ${b.height}`);
    for (const other of boxes.slice(i + 1)) {
      const o = other.b;
      if (o.width && Math.min(b.right, o.right) - Math.max(b.left, o.left) > 2 && Math.min(b.bottom, o.bottom) - Math.max(b.top, o.top) > 1) {
        faults.push(`${name} overlaps ${other.name}`);
      }
    }
  });
  return faults;
}, noScroll);

for (const [width, height, fits] of [[1280, 720, true], [1024, 768, true], [768, 1024, false], [360, 640, false]]) {
  test(`${width} by ${height}: ${fits ? 'everything fits without scrolling' : 'nothing overlaps, is clipped or scrolls sideways'}`, async () => {
    const app = await open({ viewport: { width, height } });
    const check = async (state) => assert.deepEqual(await layoutFaults(app.page, fits), [], state);
    await check('start');
    await app.tool('house');
    await check('placing');
    await app.page.click('#cut');
    await app.page.focus('#wedge');
    await app.tap([20, 0]);
    await check('drawing');
    // The longest message, with the key guide showing.
    await app.page.evaluate(() => {
      document.getElementById('message').textContent = 'That would cut into the centre, which holds the flake together. Stay outside the marked area.';
    });
    await check('message');
    await app.page.click('#unfold');
    await app.page.waitForFunction(() => !document.querySelector('#opening path'));
    await check('unfolded');
  });
}

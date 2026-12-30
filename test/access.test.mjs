// Criteria 25 to 27: keys, screen readers, contrast, motion, and no dead buttons.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAMOND, openClose as open } from './browser.mjs';
import { polar } from './drawing.mjs';
import { OFF_PAPER, active, computer, contrast, press, scaleOf, tabTo } from './screen.mjs';

const times = (n, key) => Array(n).fill(key);
const desktop = { viewport: { width: 390, height: 664 }, hasTouch: false, isMobile: false };

test('25: with the keyboard alone: a Line with a corner, a Curve, moving a dot, cancel, turn, view, undo and redo', async () => {
  const app = await open(desktop);
  const { page } = app;
  const names = async () => (await app.dots()).map((d) => d.name);
  await tabTo(page, 'stage');
  assert.ok(await page.isVisible('#keys'));
  assert.ok(await page.getAttribute('#main .point', 'd'), 'the scissors point shows');

  // Enter in Freehand becomes a Line and places the first dot, on the crease 60 from the center.
  await press(page, 'Enter');
  assert.equal(await page.textContent('#tool'), 'Line');
  assert.match(await app.message(), /this is now a Line/);
  assert.deepEqual(await names(), ['Start dot, on a fold line']);
  await press(page, ...times(2, 'Shift+ArrowRight'), ...times(3, 'ArrowRight'), 'Shift+ArrowUp', 'Enter');
  assert.deepEqual(await names(), ['Start dot, on a fold line', 'End dot, not on an edge']);
  await press(page, 'Shift+ArrowUp', ...times(2, 'Shift+ArrowUp'), ...times(2, 'Shift+ArrowLeft'), ...times(3, 'ArrowLeft'), 'Enter');
  assert.deepEqual(await names(), ['Start dot, on a fold line', 'Corner dot 1', 'End dot, on a fold line']);

  // Move the corner, one mm at a time, as one step.
  await tabTo(page, 'Corner dot 1');
  const [before, scale] = [(await app.dots())[1].at, await scaleOf(app)];
  await press(page, ...times(3, 'ArrowLeft'));
  assert.ok(Math.abs((await app.dots())[1].at[0] - before[0] + 3 * scale) < 0.5);
  await press(page, 'Control+z');
  assert.ok(Math.abs((await app.dots())[1].at[0] - before[0]) < 0.1);
  // Small steps can take an end off its crease, although it joins the crease while it is near.
  await tabTo(page, 'End dot');
  await press(page, ...times(7, 'ArrowRight'));
  assert.equal((await names())[2], 'End dot, not on an edge');
  await press(page, 'Control+z');
  await press(page, 'Enter');
  assert.equal(await app.count(), 1, await app.message());
  assert.equal(await active(page), 'stage');

  // Rotate and the whole flake, and back.
  await tabTo(page, 'rotate');
  await press(page, 'Enter');
  assert.match(await page.getAttribute('#rotate', 'aria-label'), /between two points/);
  await press(page, 'Enter');
  await tabTo(page, 'zoom', 'Shift+Tab');
  await press(page, 'Enter');
  assert.equal(await page.getAttribute('#zoom', 'aria-label'), 'Zoom in');
  await press(page, 'Enter');

  // A Curve lower down the same crease. Its middle dot takes focus as soon as there is one.
  await tabTo(page, 'tool');
  await press(page, 'Enter');
  assert.equal(await active(page), 'Line');
  await press(page, 'ArrowDown', 'Enter');
  assert.deepEqual([await active(page), await page.textContent('#tool')], ['tool', 'Curve']);
  await tabTo(page, 'stage', 'Shift+Tab');
  await press(page, ...times(7, 'Shift+ArrowDown'));
  // The scissors point was left at 80, so this is from 45 to 25.
  await press(page, 'Enter', ...times(4, 'Shift+ArrowDown'), 'Enter');
  assert.equal(await active(page), 'Middle dot', `${await names()} ${await app.message()}`);
  await press(page, ...times(9, 'ArrowRight'));
  assert.ok(await app.ready(), await app.message());
  await press(page, 'Escape');
  assert.deepEqual([await names(), await active(page), await app.count()], [[], 'stage', 1]);
  await press(page, 'Enter', ...times(4, 'Shift+ArrowUp'), 'Enter', ...times(9, 'ArrowLeft'), 'Enter');
  assert.equal(await app.count(), 2, await app.message());

  await press(page, 'Control+z');
  assert.equal(await app.count(), 1);
  await press(page, 'Control+Shift+z');
  assert.equal(await app.count(), 2);
  await press(page, 'Meta+z', 'Control+y');
  assert.equal(await app.count(), 2);
  await tabTo(page, 'undo', 'Shift+Tab');
  await press(page, 'Enter');
  assert.equal(await app.count(), 1);
  await press(page, 'Tab', 'Enter');
  assert.equal(await app.count(), 2);

  // Nothing is left to redo. Its button stays, with the focus, and does nothing.
  assert.deepEqual([await active(page), await page.isVisible('#redo'), await app.can('redo')], ['redo', true, false]);
  await press(page, 'Enter');
  assert.deepEqual([await active(page), await app.count()], ['redo', 2]);
  assert.deepEqual(app.errors, []);
});

test('21: by keyboard, a Line between two places off the edges is cut by Enter where its last dot was placed, but not by a double press', async () => {
  const app = await open(desktop);
  const { page } = app;
  await tabTo(page, 'stage');
  await press(page, 'Shift+ArrowRight', ...times(4, 'ArrowRight'), 'Enter', ...times(2, 'Shift+ArrowUp'), 'Enter', 'Enter');
  assert.deepEqual([(await app.dots()).map((d) => d.name), await app.ready(), await app.count()], [['Start dot, not on an edge', 'End dot, not on an edge'], true, 0]);
  await page.waitForTimeout(350);
  await press(page, 'Enter');
  assert.deepEqual([await app.count(), await active(page)], [1, 'stage'], await app.message());
});

test('25: arrow keys that cannot move a dot add no Undo step, and Undo still takes back the line', async () => {
  const app = await open();
  const { page } = app;
  await app.cut(DIAMOND);
  await app.tool('line');
  await app.drag([[32, 9], [37, 9]]);
  const line = await app.dots();
  assert.equal(line.length, 2);
  await page.evaluate(() => document.querySelector('.dot').focus());
  await press(page, 'Shift+ArrowUp'); // onto the end dot, where it cannot go
  assert.deepEqual(await app.dots(), line);
  // Going on is a step of its own, not part of drawing the line.
  await press(page, 'Shift+ArrowUp');
  assert.notDeepEqual(await app.dots(), line);
  await press(page, 'Control+z');
  assert.deepEqual([await app.dots(), await app.count()], [line, 1]);
  await press(page, 'Shift+ArrowUp');
  assert.ok(await app.can('redo'), 'a move that changes nothing keeps Redo');
  await app.step('undo');
  assert.deepEqual([await app.dots(), await app.count()], [[], 1], 'the line goes, and the cut stays');
  await app.step('undo');
  assert.equal(await app.count(), 0);
  await app.step('redo');
  assert.equal(await app.count(), 1);
});

test('25: Unfold, Print and back by keyboard alone, with focus kept in the open screen and given back', async () => {
  const app = await open({ ...desktop, reducedMotion: 'reduce' });
  const { page } = app;
  await page.focus('#stage');
  await press(page, 'Enter', ...times(2, 'Shift+ArrowRight'), ...times(2, 'Shift+ArrowUp'), 'Enter', ...times(2, 'Shift+ArrowLeft'), 'Shift+ArrowUp', 'Enter', 'Enter');
  assert.equal(await app.count(), 1, await app.message());
  await tabTo(page, 'unfold');
  await press(page, 'Enter');
  assert.equal(await active(page), 'finish-title');
  const inside = (id) => page.evaluate((name) => { const e = document.activeElement; return e === document.body || document.getElementById(name).contains(e); }, id);
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    assert.ok(await inside('finish'));
  }
  await tabTo(page, 'to-print');
  await press(page, 'Enter');
  assert.equal(await active(page), 'print-title');
  const order = [];
  for (let i = 0; i < 3; i++) {
    await press(page, 'Tab');
    order.push(await active(page));
  }
  assert.deepEqual(order, ['close', 'with-steps', 'print']);
  await tabTo(page, 'with-steps', 'Shift+Tab');
  await press(page, 'ArrowDown');
  assert.deepEqual([await active(page), await page.getAttribute('#with-steps', 'aria-checked')], ['pattern-only', 'false']);
  await press(page, 'Escape');
  assert.equal(await active(page), 'to-print');
  await press(page, 'Escape');
  assert.equal(await active(page), 'unfold');
  await press(page, 'Enter');
  await tabTo(page, 'new-flake');
  await press(page, 'Enter');
  assert.equal(await active(page), 'keep-flake');
  await tabTo(page, 'start-new');
  await press(page, 'Enter');
  assert.deepEqual([await active(page), await app.count()], ['stage', 0]);
  await press(page, 'Control+z', 'Control+y');
  assert.equal(await app.count(), 0, 'nothing brings the old flake back');
});

test('26: both screens, their pictures and the choice have names for screen readers', async () => {
  const app = await open({ reducedMotion: 'reduce' });
  await app.cut(DIAMOND);
  const tree = async () => (await app.cdp.send('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored && n.name?.value).map((n) => `${n.role.value}: ${n.name.value}`);
  await app.unfold();
  await app.page.waitForSelector('#flake[role=button]');
  let seen = await tree();
  for (const name of ['dialog: Your snowflake', 'heading: Your snowflake', 'button: Print', 'button: Download', 'button: Edit', 'button: Fold it up', 'button: New flake']) assert.ok(seen.includes(name), name);
  assert.ok(seen.includes('button: The finished flake, unfolded. Let it fall'), String(seen));
  assert.ok(!seen.some((name) => /Undo|Unfold$/.test(name)), 'the drawing is out of reach');
  await app.page.tap('#show-folded');
  assert.ok((await tree()).some((name) => /^(image|img|graphics-document): The finished flake, folded$/i.test(name)), String(await tree()));
  assert.ok((await tree()).includes('button: Unfold it'));
  await app.page.waitForTimeout(350);
  await app.printScreen();
  seen = await tree();
  for (const name of ['dialog: Print', 'radiogroup: What to print', 'radio: With folding steps', 'radio: Pattern only', 'button: Print', 'button: Close']) assert.ok(seen.includes(name), `${name} in ${seen}`);
  assert.ok(!seen.some((name) => /Download|Fold in half|^switch/.test(name)));
});

test('26, S12: messages, the level, dots and Rotate are there for screen readers, and every control has a name', async () => {
  const app = await open();
  const { page } = app;
  const speaking = await page.evaluate(() => ['#message', '#said', '#scale-words', '#award'].map((one) => document.querySelector(one).getAttribute('role')));
  assert.deepEqual(speaking, ['status', 'status', null, null]);
  await page.evaluate(() => {
    window.heard = { message: [], said: [] };
    for (const [id, list] of Object.entries(window.heard)) {
      const e = document.getElementById(id);
      new MutationObserver(() => { if (e.textContent) list.push(e.textContent); }).observe(e, { childList: true, characterData: true, subtree: true });
    }
  });
  const heard = async () => {
    await page.waitForTimeout(80);
    return page.evaluate(() => window.heard);
  };
  await app.drag(OFF_PAPER);
  await app.message();
  await app.drag(OFF_PAPER);
  assert.equal((await heard()).message.length, 2, 'the same refusal is read twice');
  await app.drag(DIAMOND);
  const { at } = (await app.dots())[1];
  await app.drag([at, [at[0] + 8, at[1]]], { onPage: true });
  assert.deepEqual((await heard()).said, [], 'the scale is quiet until something is cut');
  const level = async () => {
    const { nodes: all } = await app.cdp.send('Accessibility.getFullAXTree');
    return all.filter((n) => !n.ignored && n.role?.value === 'StaticText' && /Easy|Medium|Hard|Expert/.test(n.name.value)).map((n) => n.name.value);
  };
  assert.deepEqual(await level(), []);
  await app.page.tap('#cut');
  assert.deepEqual(await level(), ['Easy, 1 cut'], 'it is there to read, once');
  assert.deepEqual((await heard()).said, ['Easy, 1 cut']);
  await app.step('undo');
  assert.equal((await heard()).said.at(-1), 'No cuts yet');
  await app.step('redo');
  assert.deepEqual((await heard()).said, ['Easy, 1 cut', 'No cuts yet', 'Easy, 1 cut'], 'each is said once');
  await app.turn();
  assert.match((await heard()).said.at(-1), /between two points is in the center/);
  await app.tool('line');
  const spoken = async (...wanted) => {
    const { nodes } = await app.cdp.send('Accessibility.getFullAXTree');
    const controls = nodes.filter((n) => !n.ignored && ['button', 'application', 'group'].includes(n.role?.value));
    for (const node of controls) assert.ok(node.name?.value, `a ${node.role.value} has no name`);
    const names = controls.map((n) => n.name.value);
    for (const name of wanted) assert.ok(names.some((one) => one.startsWith(name)), `${name} in ${names}`);
  };
  await spoken('Title screen', 'Undo', 'Show the whole flake', 'Whole flake', 'Top', 'Center', 'Rotate. The fold line between two points is in the center', 'Line. Drawing tool: Line', 'Shapes', 'Done');
  await app.step('undo');
  await spoken('Redo');
  await app.drag([polar(30, 0), polar(30, 30)]);
  await spoken('Undo', 'Whole flake', 'Swap sides', 'Drop this line', 'Cut', 'Start dot, ');
});

test('26, 28: a shape by keyboard alone: chosen, slid, moved to the other crease, resized, cut and closed, all said', async () => {
  const app = await open(desktop);
  const { page } = app;
  const said = async () => { await page.waitForTimeout(80); return page.textContent('#said'); };
  await tabTo(page, 'shapes');
  await press(page, 'Enter');
  // The tabs are one stop, and so are the shapes. Going through the tabs chooses no shape.
  assert.equal(await active(page), 'Basics');
  await press(page, 'ArrowLeft', 'ArrowLeft');
  assert.deepEqual([await active(page), await app.hint(), await app.ink()], ['Home', 'Choose a shape', '']);
  await press(page, 'Tab');
  assert.equal(await active(page), 'close-shapes');
  await press(page, 'Tab');
  assert.equal(await active(page), 'House');
  await press(page, 'ArrowLeft');
  assert.deepEqual([await active(page), await said()], ['Dog', 'Dog, 24 mm, on a fold line to a point']);
  await press(page, 'ArrowRight');
  assert.deepEqual([await active(page), await said()], ['House', 'House, 24 mm, on a fold line to a point']);
  await press(page, 'ArrowRight');
  assert.deepEqual([await active(page), await said()], ['Heart', 'Heart, 24 mm, on a fold line to a point']);
  await tabTo(page, 'stage', 'Shift+Tab');
  assert.match(await page.textContent('#keys'), /^Up and Down slide it/);
  assert.ok(await page.isVisible('#keys') && !(await page.isVisible('#hint')));
  const top = async () => Math.min(...(await app.copies()).flat().map((p) => p[1]));
  const scale = Math.hypot(...[0, 1].map(((a, b) => (k) => a[k] - b[k])(await app.place([0, 0]), await app.place([1, 0]))));
  const before = await top();
  await press(page, 'ArrowDown', 'Shift+ArrowDown', 'Shift+ArrowDown', 'ArrowUp');
  assert.ok(Math.abs((await top()) - before - 10 * scale) < 0.1, 'it slid 10 mm inwards');
  await press(page, 'ArrowRight');
  assert.equal(await said(), 'Heart, 24 mm, on a fold line between two points');
  await press(page, '-');
  assert.equal(await said(), 'Heart, 22 mm, on a fold line between two points');
  await press(page, '+', '+', '+', '+');
  await said();
  await press(page, 'ArrowLeft');
  assert.equal(await said(), 'Heart, 30 mm, on a fold line to a point');
  // The handle is a slider, which says its own value. On it, the arrow keys resize.
  await press(page, 'Tab');
  assert.deepEqual([await active(page), await page.textContent('#keys')], ['size', 'Up and Down resize. Enter cuts. Escape closes.']);
  const heard = await said();
  for (const [key, mm] of [['ArrowUp', 32], ['ArrowDown', 30], ['ArrowRight', 32], ['ArrowLeft', 30], ['+', 32], ['-', 30]]) {
    await press(page, key);
    assert.deepEqual([await page.getAttribute('#size', 'aria-valuetext'), await said()], [`Heart, ${mm} mm`, heard], key);
  }
  await press(page, 'Shift+Tab');
  assert.equal(await active(page), 'stage');
  await said();
  // Out where it cannot be cut, Enter only says why, and that covers the key guide.
  await press(page, ...times(6, 'Shift+ArrowUp'), 'Enter');
  assert.deepEqual([await app.count(), await page.isVisible('#keys')], [0, false]);
  assert.match(await app.message(), /^A shape needs uncut fold/);
  await press(page, ...times(4, 'Shift+ArrowDown'), 'Enter');
  assert.deepEqual([await app.count(), await active(page), await page.isVisible('#shape-sheet')], [1, 'stage', false], await app.message());
  assert.equal(await said(), 'Easy, 1 cut');
  assert.equal(await page.isVisible('#keys'), true);

  await tabTo(page, 'shapes');
  await press(page, 'Enter', 'Escape');
  assert.deepEqual([await active(page), await app.count(), await page.isVisible('#shape-sheet')], ['shapes', 1, false]);
  await press(page, 'Enter');
  await tabTo(page, 'close-shapes');
  await press(page, 'Enter');
  assert.equal(await active(page), 'shapes');
  assert.deepEqual(app.errors, []);
});

test('25, 28: Enter held down or pressed twice cuts once and starts no line, however the cut is made', async () => {
  const held = async (page) => { for (let i = 0; i < 4; i++) await page.keyboard.down('Enter'); await page.keyboard.up('Enter'); };
  const twice = async (page) => { await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); };
  const ways = {
    'a shape': async (app) => { await app.shapes('house'); await app.page.focus('#stage'); },
    'Cut it out': async (app) => { await app.shapes('house'); await app.page.focus('#cut-out'); },
    'a waiting line': async (app) => { await app.drag(DIAMOND); await app.page.focus('#stage'); },
    Cut: async (app) => { await app.drag(DIAMOND); await app.page.focus('#cut'); },
  };
  for (const [name, ready] of Object.entries(ways)) {
    for (const enter of [held, twice]) {
      const app = await open();
      await ready(app);
      await enter(app.page);
      const now = async () => [await app.count(), await app.page.textContent('#tool'), (await app.dots()).length, await app.message()];
      assert.deepEqual(await now(), [1, 'Draw', 0, ''], `${name}, ${enter.name}`);
      // After a moment, Enter starts a line as ever, and holding it places one dot and leaves the words up.
      await app.page.waitForTimeout(350);
      await held(app.page);
      const [count, tool, dots, message] = await now();
      assert.deepEqual([count, tool, dots], [1, 'Line', 1]);
      assert.match(message, /this is now a Line/);
      await app.context.close();
    }
  }
});

test('28: Escape held down or pressed twice closes the sheet and keeps a line that Redo brought back meanwhile', async () => {
  const app = await open();
  const { page } = app;
  await app.drag(DIAMOND);
  const dots = await app.dots();
  const held = async () => { for (let i = 0; i < 4; i++) await page.keyboard.down('Escape'); await page.keyboard.up('Escape'); };
  const twice = async () => { await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); };
  for (const escape of [held, twice]) {
    await app.step('undo');
    await app.shapes();
    await app.step('redo');
    await escape();
    await app.settle();
    assert.deepEqual([await page.isVisible('#shape-sheet'), await app.dots()], [false, dots], escape.name);
  }
  await page.waitForTimeout(350);
  await page.keyboard.press('Escape');
  assert.deepEqual(await app.dots(), [], 'and later it drops the line');
});

test('26: the Shapes sheet, its choice and its buttons have names for screen readers, and the drawing stays in reach', async () => {
  const app = await open();
  await app.cut(DIAMOND);
  await app.shapes('tree');
  const { nodes } = await app.cdp.send('Accessibility.getFullAXTree');
  const seen = nodes.filter((n) => !n.ignored && n.name?.value).map((n) => `${n.role.value}: ${n.name.value}`);
  for (const name of ['dialog: Shapes', 'heading: Shapes', 'button: Close', 'radiogroup: Shape set', 'radio: Holiday', 'radiogroup: Shape', 'radio: Tree', 'radio: Bell', 'radio: Stockings', 'slider: Size', 'button: Cut it out', 'button: Undo', 'application: Your snowflake']) assert.ok(seen.includes(name), `${name} in ${seen}`);
  assert.deepEqual(nodes.filter((n) => n.role?.value === 'radio' && n.properties.some((p) => p.name === 'checked' && p.value.value === 'true')).map((n) => n.name.value).sort(), ['Holiday', 'Tree']);
});

const rgb = (css) => css.match(/[\d.]+/g).slice(0, 3).map(Number);

/** Ways to measure and to check the contrast of all that is on the page now. */
function contrastOf(app) {
  const measure = () => app.page.evaluate(() => {
    const css = (e, part) => getComputedStyle(e, part);
    const shown = (e) => e.getClientRects().length && css(e).visibility === 'visible';
    const behind = (e) => {
      for (let n = e; n; n = n.parentElement) if (!/, 0\)$/.test(css(n).backgroundColor)) return css(n).backgroundColor;
      return 'rgb(223, 234, 243)'; // the darkest end of the page's background
    };
    const own = (e) => [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    return {
      text: [...document.querySelectorAll('#app *, #over *, .screen *')].filter((e) => shown(e) && own(e)).map((e) => [e.textContent, css(e).color, behind(e)]),
      borders: [...document.querySelectorAll(':is(#app, .screen, #ask) button:not(.main, #pages button)')].filter(shown).map((e) => [e.id, css(e, e.closest('#views, #steps') ? '::before' : null).borderTopColor, behind(e.parentElement)]),
      strokes: ['.outline', '.creases', '.line', '.spot', '.wrong'].map((name) => [name, css(document.querySelector(`#main ${name}`)).stroke]),
      dots: [...document.querySelectorAll('.dot')].map((e) => css(e, '::before').borderTopColor),
      focus: css(document.documentElement).getPropertyValue('--focus'),
    };
  });
  const surfaces = [[255, 255, 255], [219, 232, 242]]; // paper, and the drawing area behind it
  const check = async (state) => {
    const { text, borders, strokes, dots } = await measure();
    for (const [what, a, b] of text) assert.ok(contrast(rgb(a), rgb(b)) >= 4.5, `${state}: "${what}" is ${contrast(rgb(a), rgb(b)).toFixed(2)}`);
    for (const [what, a, b] of borders) assert.ok(contrast(rgb(a), rgb(b)) >= 3, `${state}: the edge of ${what}`);
    // Creases lie only on paper, but folded they are its sides.
    for (const [what, a] of strokes) for (const b of what === '.creases' && state !== 'triangle' ? surfaces.slice(0, 1) : surfaces) assert.ok(contrast(rgb(a), b) >= 3, `${state}: ${what} is ${contrast(rgb(a), b).toFixed(2)}`);
    for (const a of dots) for (const b of surfaces) assert.ok(contrast(rgb(a), b) >= 3);
  };
  return { measure, check, surfaces };
}

test('26: text is at least 4.5 to 1, and paper, creases, lines, dots, controls and focus at least 3 to 1', async () => {
  const app = await open({ deviceScaleFactor: 3 }); // as on an iPhone
  const { measure, check, surfaces } = contrastOf(app);
  await check('start');
  for (const view of ['center', 'whole', 'triangle', 'close']) {
    await app.view(view);
    await check(view);
  }
  await app.drag(OFF_PAPER);
  await app.message();
  await check('refused');
  await app.tool('line');
  await app.drag(DIAMOND.slice(0, 2));
  await check('a waiting line');
  await app.page.focus('#stage');
  await check('keys');
  await app.page.tap('#cancel');
  await app.page.tap('#tool');
  await check('menu');
  await app.page.keyboard.press('Escape');
  await app.page.waitForTimeout(350);
  await app.shapes();
  await check('the Shapes sheet');
  await app.shape('heart');
  await check('a waiting shape');
  await app.page.tap('#close-shapes');
  await app.tool('free');
  await app.cut(DIAMOND);
  await app.unfold();
  await app.page.evaluate(() => { document.getElementById('saved').textContent = 'The picture could not be saved.'; });
  await check('your snowflake');
  await app.printScreen();
  await check('print');
  await app.page.evaluate(() => { document.getElementById('printed').textContent = 'The print window did not open.'; });
  await check('print, with a message');
  const [on, off] = await app.page.evaluate(() => ['with-steps', 'pattern-only'].map((id) => getComputedStyle(document.getElementById(id)).borderTopColor));
  assert.ok(contrast(rgb(on), [223, 234, 243]) >= 3 && on !== off, 'the chosen page is outlined');
  await app.page.tap('#close');
  await app.page.waitForTimeout(350);
  await app.page.tap('#new-flake');
  await check('a new flake?');
  await app.page.waitForTimeout(350);
  await app.page.tap('#start-new');
  await app.page.waitForTimeout(350);
  await app.page.tap('#play-design');
  await app.view('close');
  for (const b of [...surfaces, [223, 234, 243]]) assert.ok(contrast([10, 75, 181], b) >= 3, 'focus ring');
  assert.equal((await measure()).focus.trim(), '#0a4bb5');
  // As painted, with the paper's grain and shading over it, creases are still clear.
  const shot = (await app.page.screenshot()).toString('base64');
  const at = await app.place([70, 0]);
  const [darkest, usual] = await app.page.evaluate(async ([data, [x, y]]) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const ctx = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
    ctx.drawImage(image, 0, 0);
    const sum = (p) => p[0] + p[1] + p[2];
    const read = (left) => { const { data: d } = ctx.getImageData(left * 3, (y - 40) * 3, 6, 120); return Array.from({ length: 720 }, (_, i) => [...d.slice(i * 4, i * 4 + 3)]).sort((a, b) => sum(a) - sum(b)); };
    return [read(x - 1)[0], read(x + 12)[360]];
  }, [shot, at]);
  assert.ok(contrast(darkest, usual) >= 3, `creases are ${contrast(darkest, usual).toFixed(2)}`);
});

test('26, 39: on a computer too, text and controls stand out, and everything has a name in reading order', async () => {
  const app = await open(computer());
  const { page } = app;
  const { check } = contrastOf(app);
  await check('start');
  const tree = async () => (await app.cdp.send('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored && n.name?.value).map((n) => `${n.role.value}: ${n.name.value}`);
  let names = await tree();
  for (const name of ['radiogroup: Drawing tool', 'radio: Freehand', 'radio: Line', 'radio: Curve', 'group: Shapes', 'heading: Shapes', 'radiogroup: Shape set', 'radio: Basics', 'radiogroup: Shape', 'radio: Circle', 'application: Your snowflake']) assert.ok(names.includes(name), `${name} in ${names}`);
  assert.ok(!names.some((name) => /Rotate|Zoom|Whole|Folded|Close|dialog|Cut|Undo|Redo|Done|Unfold|Print/.test(name)), String(names));
  const order = [];
  for (let i = 0; i < 5; i++) {
    await press(page, 'Tab');
    order.push(await active(page));
  }
  assert.deepEqual(order, ['home', 'stage', 'Freehand', 'Basics', 'Circle']);
  await app.drag([[60, 95], [80, 90]]); // off the paper, and refused
  await check('refused');
  await app.tool('line');
  await app.drag(DIAMOND.slice(0, 2));
  await check('a waiting line');
  await app.press('#cancel');
  await app.shapes('heart');
  await check('a waiting shape');
  names = await tree();
  assert.ok(names.includes('button: Cut it out') && names.includes('button: Drop this shape') && !names.includes('button: Cut'), String(names));
  await app.press('#cut');
  await page.focus('#stage');
  await check('keys');
});

test('26: Center, Folded and a shape there by keyboard alone, with names, focus always in sight, and every change said', async () => {
  const app = await open(desktop);
  const { page } = app;
  const said = async () => { await page.waitForTimeout(80); return page.textContent('#said'); };
  const tree = async () => (await app.cdp.send('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored && n.name?.value);
  const order = [];
  for (let i = 0; i < 9; i++) {
    await press(page, 'Tab');
    order.push(await active(page));
  }
  assert.deepEqual(order, ['home', 'stage', 'small', 'rotate', 'zoom', 'top', 'center', 'tool', 'shapes']);
  await tabTo(page, 'center', 'Shift+Tab');
  await press(page, 'Enter');
  assert.deepEqual([await active(page), await said(), await page.getAttribute('#center', 'aria-pressed')], ['center', 'Center, closer view.', 'true']);
  // A hole, by keys: the scissors point stays within the view.
  await tabTo(page, 'stage', 'Shift+Tab');
  await press(page, ...times(20, 'Shift+ArrowUp'));
  const [point, area] = await Promise.all(['#main .point', '#area'].map((one) => page.locator(one).boundingBox()));
  assert.ok(point.y + point.height / 2 >= area.y - 1, 'the scissors point has left the view');
  await tabTo(page, 'top');
  await press(page, 'Enter');
  assert.deepEqual([await active(page), await said(), await page.getAttribute('#top', 'aria-pressed')], ['top', 'Top, close-up.', 'true']);
  // The small flake leads to the whole one, which has no such button, so the focus goes to the paper.
  await tabTo(page, 'small', 'Shift+Tab');
  await press(page, 'Enter');
  assert.deepEqual([await active(page), await said()], ['stage', 'Whole flake.']);
  await tabTo(page, 'zoom');
  await press(page, 'Enter');
  await said();
  await press(page, 'Enter');
  assert.deepEqual([await active(page), await said()], ['zoom', 'Whole flake.']);
  await press(page, 'Enter');
  assert.equal(await said(), 'Top, close-up.');
  await press(page, 'Enter');
  await said();

  await tabTo(page, 'fold');
  await press(page, 'Enter');
  assert.deepEqual([await active(page), await said()], ['fold', 'Folded triangle.']);
  const button = (await tree()).find((n) => n.role.value === 'button' && n.name.value === 'Folded');
  assert.equal(button.properties.find((p) => p.name === 'pressed').value.value, 'true');
  const names = (await tree()).map((n) => `${n.role.value}: ${n.name.value}`);
  assert.ok(names.includes('application: Folded triangle') && !names.some((name) => /your snowflake|open flake|whole flake|close-up/i.test(name)), String(names));
  await tabTo(page, 'shapes');
  await press(page, 'Enter', 'ArrowRight', 'Tab', 'Tab', 'Space');
  assert.match(await said(), /^Snowman, 24 mm, on the right fold line$/);
  await tabTo(page, 'size', 'Shift+Tab');
  await press(page, '+', 'Shift+Tab', 'ArrowRight');
  assert.match(await said(), /^Snowman, 26 mm, on the left fold line$/);
  await press(page, 'Shift+ArrowDown', 'Enter');
  assert.deepEqual([await app.count(), await active(page)], [1, 'stage'], await app.message());
  await tabTo(page, 'fold');
  await press(page, 'Enter');
  assert.deepEqual([await active(page), await said()], ['fold', 'Open flake.']);
  assert.deepEqual(app.errors, []);
});

test('26: with reduced motion, Rotate is instant', async () => {
  const app = await open({ reducedMotion: 'reduce' });
  const moving = await app.page.evaluate(() => {
    document.getElementById('rotate').click();
    return document.getAnimations().length;
  });
  assert.equal(moving, 0);
  const m = await app.page.evaluate(() => { const { a, b } = document.querySelector('#main .paper').getScreenCTM(); return Math.atan2(-b, a) * 180 / Math.PI; });
  assert.ok(Math.abs(m - 60) < 1e-6);
});

test('27: every button that can be pressed does something, and nothing names a later feature', async () => {
  const states = {
    start: async () => {},
    cuts: async (app) => { await app.cut(DIAMOND); await app.cut([[26, 0], [32, 9], [38, 0]]); await app.step('undo'); },
    waiting: async (app) => { await app.tool('line'); await app.drag(DIAMOND.slice(0, 2)); await app.drag(DIAMOND.slice(1)); await app.step('undo'); await app.step('redo'); },
    splitting: async (app) => { await app.drag([[24, -15], [24, 15]]); },
    whole: (app) => app.view('whole'),
    Center: (app) => app.view('center'),
    Folded: async (app) => { await app.cut(DIAMOND); await app.view('triangle'); },
    'a waiting shape in Folded': async (app) => { await app.view('triangle'); await app.shapes('cross'); },
    'tool menu': async (app) => { await app.page.tap('#tool'); },
    'your snowflake': async (app) => { await app.cut(DIAMOND); await app.unfold(); },
    'a new flake?, on the title': async (app) => { await app.cut(DIAMOND); await app.page.tap('#home'); await app.page.waitForTimeout(350); await app.page.tap('#start-over'); },
    'a new flake?': async (app) => { await app.cut(DIAMOND); await app.unfold(); await app.page.tap('#new-flake'); },
    print: async (app) => { await app.cut(DIAMOND); await app.unfold(); await app.printScreen(); },
    'Shapes sheet': async (app) => { await app.cut(DIAMOND); await app.shapes(); },
    'a waiting shape': async (app) => { await app.cut(DIAMOND); await app.shapes('tree'); },
    'on a computer': async (app) => { await app.cut(DIAMOND); await app.cut([[26, 0], [32, 9], [38, 0]]); await app.step('undo'); },
    'on a computer, a waiting line': async (app) => { await app.drag([[24, -15], [24, 15]]); },
    'on a computer, a waiting shape': async (app) => { await app.shapes('tree'); },
    'a waiting line in Folded': async (app) => { await app.view('triangle'); await app.drag([polar(24, -5), polar(24, 35)]); },
  };
  // Of each choice, one button that is not chosen stands for the rest, which other tests go through.
  const usable = () => {
    const chosen = new Set();
    return [...document.querySelectorAll('button')].filter((b) => {
      if (!b.getClientRects().length || getComputedStyle(b).visibility !== 'visible' || b.getAttribute('aria-disabled') === 'true' || b.closest('[inert]')) return false;
      if (b.matches('#top[aria-pressed=true], #center[aria-pressed=true]')) return false; // the view that is shown
      if (!b.matches('[role=radio]')) return true;
      if (b.matches('[aria-checked=true]') || chosen.has(b.parentElement)) return false;
      return chosen.add(b.parentElement);
    });
  };
  const pressEach = async ([state, prepare]) => {
    const options = { reducedMotion: 'reduce', ...(state.startsWith('on a computer') && { viewport: { width: 1280, height: 720 } }) };
    let count = 1;
    for (let i = 0; i < count; i++) {
      const own = await open(options);
      await prepare(own);
      if (!i) count = await own.page.evaluate(`(${usable})().length`);
      assert.ok(count >= 2, state);
      await own.page.waitForTimeout(350); // a press right after another counts as a double tap
      // The print window, and a saved picture, show outside the page.
      await own.page.evaluate(() => { addEventListener('beforeprint', () => { document.body.dataset.done = 'print'; }); });
      const saved = own.page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
      const name = await own.page.evaluate(`(() => { const b = (${usable})()[${i}]; b.dataset.press = ''; return b.id || b.textContent; })()`);
      const look = () => own.page.evaluate(() => document.body.outerHTML.replace(/data-press=""/g, ''));
      const before = await look();
      await own.page.tap('[data-press]');
      if (name === 'share') assert.ok(await saved, 'a picture is offered');
      else assert.notEqual(await look(), before, `${state}: ${name} does nothing`);
      const words = await own.page.evaluate(() => [...document.querySelectorAll('body, body *')].flatMap((e) => [e.getAttribute('aria-label'), e.getAttribute('title')]).join(' ') + document.body.innerText);
      assert.doesNotMatch(words, /Ideas|Keep the shape|Start over|later/, `${state}: ${name}`);
      await own.context.close();
    }
  };
  // Three states at a time.
  const left = Object.entries(states);
  await Promise.all([0, 1, 2].map(async () => { while (left.length) await pressEach(left.shift()); }));
});

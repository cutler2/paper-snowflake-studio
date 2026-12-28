// Criteria 29 and 30: Surprise, with real touches. Places are mm on the folded triangle, the right fold along x.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHAPES } from '../src/config.js';
import { DIAMOND, open, pdfPages, renderPdf, run } from './browser.mjs';
import { circle, polar, trace } from './drawing.mjs';
import { parsePath } from './fold-checker.mjs';
import { apart, computer, cutTinted, refused } from './screen.mjs';

const NO_PEEKING = 'No peeking until you unfold';
const LEFT_BITE = [polar(30, 32), polar(36, 16), polar(45, 32)];
const still = { reducedMotion: 'reduce' };
async function surprise(options) {
  const app = await open(options);
  await app.mode('surprise');
  return app;
}
const names = async (app) => (await app.dots()).map((d) => d.name);
const said = async (app) => { await app.page.waitForTimeout(80); return app.page.textContent('#said'); };
const tree = async (app) => (await app.cdp.send('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored && n.name?.value).map((n) => `${n.role.value}: ${n.name.value}`);

/** Drawings that say nothing about a flake, because a page nobody has cut on has them too: icons, folds and the like. */
const blank = await (async () => {
  const { page, context } = await open();
  const all = await page.evaluate(() => [...document.getElementById('sets').children].flatMap((tab) => {
    tab.click(); // for the pictures of the shapes in it
    return [...document.querySelectorAll('path')].map((e) => e.getAttribute('d'));
  }));
  await context.close();
  return all;
})();

/** Everything in the whole document, seen or not, that gives the flake away. */
async function peeks(app) {
  const found = await app.page.evaluate((known) => {
    const seen = [];
    const own = { line: 0, fall: 0 };
    const text = (e) => `${e.tagName} ${e.getAttribute('class')} in ${e.closest('[id]')?.id}`;
    for (const e of document.querySelectorAll('polygon, polyline, canvas, image, img, use')) {
      if (e.id !== 'grain' && (e.getAttribute('href') || e.src || !e.matches('image, img'))) seen.push(text(e));
    }
    for (const e of document.querySelectorAll('path')) {
      const d = e.getAttribute('d');
      if (!d) continue;
      for (const name of Object.keys(own)) if (e.matches(`.${name}`)) own[name]++;
      if (known.includes(d) || e.matches('.line, .wrong, .spot, .point, .frame')) continue; // what the hand has drawn may go off the paper
      const places = d.match(/-?[\d.]+(e-?\d+)?/g).map(Number);
      for (let i = 0; i < places.length; i += 2) {
        const [x, y] = [places[i], -places[i + 1]];
        if (y < -0.01 || x * Math.sin(Math.PI / 6) - y * Math.cos(Math.PI / 6) < -0.01 || Math.hypot(x, y) > 100.01) {
          seen.push(`${text(e)} at ${x}, ${y}`);
          break;
        }
      }
    }
    for (const [name, times] of Object.entries(own)) if (times > 1) seen.push(`${times} copies of the ${name}`);
    const paper = document.getElementById('paper');
    if (paper.innerHTML !== '<p>Unfold your snowflake first, then print it.</p>') seen.push(`printed: ${paper.innerHTML.slice(0, 80)}`);
    return seen;
  }, blank);
  const words = (await tree(app)).filter((name) => /your snowflake(?!, still folded)|whole flake|close-up|to a point|between two points|finished flake|: print|save picture|crease|panel/i.test(name));
  return [...found, ...words];
}
const secret = async (app, what) => assert.deepEqual(await peeks(app), [], what);

/** The title shows the flake folded, and gives nothing more away. */
async function onTitle(app) {
  await app.page.waitForTimeout(350); // a press this soon after another counts as a double tap
  await app.press('#home');
  assert.ok((await tree(app)).includes('image: Your snowflake, still folded'), String(await tree(app)));
  await secret(app, 'the title');
  await app.page.waitForTimeout(350);
  await app.press('#keep-going');
  await secret(app, 'Keep going');
}

test('29: nothing gives the flake away at any step, and the same check finds it in Design', async () => {
  const app = await open(still);
  const { page } = app;
  await app.cut(DIAMOND);
  const open_ = await peeks(app);
  for (const part of [/paper in main/, /paper in small/, /printed/, /whole flake/]) assert.ok(open_.some((one) => part.test(one)), `${part} in ${open_}`);
  await app.unfold(); // so that its pictures have been made
  await app.printScreen();
  assert.ok((await peeks(app)).some((one) => /image null in (with-steps|pattern-only)/.test(one)));
  await page.tap('#close');
  await page.waitForTimeout(350);
  await page.tap('#keep-designing');
  await app.mode('surprise');
  await secret(app, 'on switching');
  await app.slide(LEFT_BITE);
  await app.settle();
  await secret(app, 'while drawing');
  await app.lift();
  await app.settle();
  await secret(app, 'a waiting line');
  await page.tap('#cut');
  await secret(app, 'a cut');
  await app.drag([[50, 9], [55, 12]]);
  assert.ok(await app.message());
  await secret(app, 'a refused stroke');
  await app.drag([polar(18, -8), polar(18, 38)]);
  await page.tap('#flip');
  await secret(app, 'a splitting line, flipped');
  await page.tap('#flip');
  await page.tap('#cut');
  await secret(app, 'a hole');
  await onTitle(app);
  await app.shapes('tree');
  await secret(app, 'a waiting shape');
  await page.tap('#cut-out');
  await page.tap('#undo');
  await secret(app, 'Undo');
  await page.tap('#redo');
  await secret(app, 'Redo');
  await app.unfold();
  assert.ok((await peeks(app)).some((one) => /paper in/.test(one)), 'and here it is');
  assert.equal(await page.getAttribute('#finish-clip path', 'd'), await page.getAttribute('#flake .paper', 'd'), 'with its folds and grain all over');
  assert.ok(await page.locator('#paper svg').count(), 'the browser can print it now');
  await app.printScreen();
  await page.tap('#close');
  await page.waitForTimeout(350);
  await page.tap('#keep-designing');
  await secret(app, 'Keep designing');
  await app.unfold();
  await page.keyboard.press('Escape');
  await secret(app, 'Escape');
  await app.unfold();
  await page.tap('#new-flake');
  assert.deepEqual([await app.count(), await page.getAttribute('#surprise', 'aria-checked'), await app.hint()], [0, 'true', NO_PEEKING]);
  await page.tap('#undo');
  assert.ok(await app.count() > 0);
  await secret(app, 'New flake and Undo');
  assert.deepEqual(app.errors, []);
});

test('29, 39: on a computer nothing gives the flake away either: no triangle beside it, no small flake and no Print', async () => {
  const app = await open(computer(undefined, still));
  const { page } = app;
  await app.cut(DIAMOND);
  assert.ok((await peeks(app)).some((one) => /: print/i.test(one)), 'Print is offered in Design');
  await app.press('#show-print', { force: true }); // so that its pictures have been made
  await page.waitForTimeout(350);
  await app.press('#show-print');
  await page.waitForTimeout(350);
  await app.press('#close');
  await app.mode('surprise');
  const alone = async (what) => {
    await secret(app, what);
    assert.deepEqual(await page.evaluate(() => ['#show-print', '#folded', '#small', '#turn'].filter((id) => document.querySelector(id).getClientRects().length)), [], what);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#folded path:not(.facets, .creases)')].map((e) => e.getAttribute('d') ?? '').join('')), '', what);
  };
  await alone('on switching');
  await app.drag(LEFT_BITE);
  await alone('a waiting line');
  await app.press('#cut');
  await alone('a cut');
  await onTitle(app);
  await app.shapes('tree');
  await alone('a waiting shape');
  await app.press('#cancel');
  await app.press('#undo');
  await alone('Undo');
  await app.unfold();
  await app.press('#keep-designing');
  await alone('Keep designing');
});

test('29: the browser’s own Print gives one line of words until Unfold, also where it does not say that it prints', async () => {
  const app = await surprise(still);
  const { page } = app;
  await app.cut(DIAMOND);
  await page.evaluate(() => { addEventListener('beforeprint', (event) => event.stopImmediatePropagation(), true); });
  const read = async () => {
    const file = await app.pdf({ format: 'Letter' });
    assert.equal(pdfPages(file), 1);
    const { w, h, at } = renderPdf(file, 36);
    const rows = Array.from({ length: h }, (_, y) => y).filter((y) => Array.from({ length: w }, (_, x) => at(x, y)[0]).some((v) => v < 200));
    return [String(run('pdftotext', file, '-')).trim(), rows.at(-1) - rows[0]];
  };
  const [text, tall] = await read();
  assert.equal(text, 'Unfold your snowflake first, then print it.');
  assert.ok(tall < 30, `only the words are printed, not ${tall} rows`);
  await app.unfold();
  assert.match((await read())[0], /Fold on the lines, then cut/);
  await page.tap('#keep-designing');
  assert.equal((await read())[0], text);
  await app.mode('design');
  assert.match((await read())[0], /Fold on the lines, then cut/);
});

test('29: the triangle is there with its hint and starting line, a question mark instead of the flake, and no Turn', async () => {
  const app = await surprise();
  const { page } = app;
  assert.deepEqual([await page.isVisible('#small'), await page.isVisible('#turn'), await page.textContent('#mystery'), await app.ink()], [false, false, '?', 'start']);
  for (const tool of ['free', 'line', 'curve']) {
    if (tool !== 'free') await app.tool(tool);
    assert.equal(await app.hint(), NO_PEEKING, tool);
  }
  assert.deepEqual((await tree(app)).filter((name) => /application|radio|heading/.test(name)).sort(), ['application: Folded triangle', 'heading: Paper Snowflake Studio', 'radio: Design', 'radio: Surprise', 'radiogroup: Mode']);
  assert.equal(await page.title(), 'Paper Snowflake Studio');
  // Center at the bottom, upright.
  const [tip, right, left] = await Promise.all([[0, 0], polar(86.6, 0), polar(86.6, 30)].map(app.place));
  assert.ok(Math.abs(right[1] - left[1]) < 0.1 && Math.abs(right[0] + left[0] - 2 * tip[0]) < 0.1 && tip[1] > right[1] + 200);
  // Strokes pass over the question mark, and what is drawn is the usual hint's business.
  const { x, y } = await page.locator('#mystery').boundingBox();
  await app.tool('free');
  await app.slide([[x + 46, y + 46], await app.place(polar(50, 15))], { onPage: true });
  await app.settle();
  assert.deepEqual([(await app.copies('main')).length, await app.hint()], [1, 'Lift your finger to see the cut']);
  await app.lift();
});

test('29: every tool cuts the triangle, also from outside the paper, and exactly the tint goes', async () => {
  const app = await surprise();
  // Freehand, begun and ended well off the paper.
  await app.drag([[44, -14], [54, 13], [64, -14]]);
  assert.deepEqual([await app.message(), await app.hint(), (await app.copies('main', 'fall')).length], ['', 'Move the dots, draw it again, or tap Cut', 1]);
  assert.ok(await cutTinted(app) > 10);
  await app.tool('line');
  await app.drag([polar(58, 36), polar(64, 18)]);
  assert.deepEqual(await names(app), ['Start dot, on a fold line', 'End dot, not on an edge'], 'a dot stays on the paper');
  await app.drag([polar(64, 18), polar(74, 39)]);
  assert.deepEqual(await names(app), ['Start dot, on a fold line', 'Corner dot 1', 'End dot, on a fold line']);
  assert.ok(await cutTinted(app) > 10, await app.message());
  await app.tool('curve');
  await app.drag([[70, 0], [86, 0]]);
  const { at } = (await app.dots())[1];
  await app.drag([at, [at[0] - 24, at[1]]], { onPage: true });
  assert.ok(await cutTinted(app) > 5, await app.message());
  // A dot dragged off the paper stops at the fold it left by, and does not come back in by the other.
  await app.tool('line');
  await app.drag([[20, 0], [26, 9]]);
  const [, end] = await app.dots();
  await app.drag([end.at, await app.place([30, -40])], { onPage: true });
  assert.equal((await names(app)).at(-1), 'End dot, on a fold line');
  const last = (await app.dots()).at(-1).at;
  const fold = await app.place([30, 0]);
  assert.ok(Math.hypot(last[0] - fold[0], last[1] - fold[1]) < 2);
});

test('29: the middle comes out as a hole, Flip cut changes which piece goes, and the hole can be bitten larger', async () => {
  const app = await surprise();
  await app.drag([polar(28, -6), polar(28, 36)]);
  assert.equal(await app.hint(), 'The blue part falls away. Flip it, or tap Cut');
  const fall = () => app.page.getAttribute('#main .fall', 'd');
  const first = await fall();
  await app.page.tap('#flip');
  assert.notEqual(await fall(), first);
  await app.page.tap('#flip');
  assert.ok(await cutTinted(app) > 10);
  const top = async () => (await app.flake())[0].reduce((most, p) => Math.min(most, Math.hypot(...p)), 100);
  assert.ok(await top() > 24, 'the tip is missing');
  await app.drag(trace((t) => polar(27 + 16 * Math.sin(Math.PI * t), 26 * t + 2), 40), { steps: 1 });
  assert.ok(await app.ready(), await app.message());
  const small = await app.drawn();
  await app.page.tap('#cut');
  assert.deepEqual([await app.count(), await app.drawn() === small], [1, false], 'the hole is still one cut');
  await app.mode('design');
  assert.equal((await app.flake()).filter((loop) => loop.length > 3).length, 2, 'one hole, all round');
});

test('29: shapes start on the right fold, go to the left one, and are cut as tinted', async () => {
  for (const name of ['tree', 'angel', 'cat']) {
    const label = SHAPES[name].name;
    const app = await surprise();
    await app.shapes(name);
    assert.equal(await app.hint(), 'Drag it to move, or the corner to resize');
    assert.equal(await said(app), `${label}, 24 mm, on the right fold line`);
    assert.equal((await app.copies('main')).length, 1);
    // Dragged past the right fold it stays there, and past the left one it goes there.
    await app.drag([[70, 3], [55, -30]]);
    assert.ok(await app.ready('cut-out'), await app.message());
    const right = await app.page.getAttribute('#main .line', 'd');
    assert.ok(parsePath(right)[0].some((p) => Math.abs(p[1]) < 0.01));
    await app.drag([polar(55, 3), polar(60, 50)]);
    assert.equal(await said(app), `${label}, 24 mm, on the left fold line`);
    assert.ok(await cutTinted(app, 'cut-out') > 20, await app.message());
    assert.equal(await app.page.isVisible('#shape-sheet'), false);
    await app.context.close();
  }
});

test('29, 19: every reason a line cannot be cut is given in Surprise too', async () => {
  const app = await surprise();
  const cut = () => app.page.locator('#cut').tap({ force: true });
  const NO_EDGE = 'Scissors have to start and finish at an edge. Take the line to an edge.';
  for (const [text, stroke] of [[NO_EDGE, [[50, 9], [70, 12]]], [NO_EDGE, [[50, -22], [80, -25]]], ['The line crosses itself. Try a simpler one.', [[40, 0], [60, 20], [60, 5], [40, 15], [34, 0]]]]) {
    await refused(app, text, () => app.drag(stroke));
    assert.equal(await app.ink(), 'refused');
  }
  for (const [text, stroke] of [
    ['The center holds the flake together. Cut right across it to make a hole, or stay further out.', [[8, -1], [14, 5], [23, -1]]],
    ['That is too small to cut through 12 layers. Make it bigger.', [[50, 0], [52, 5], [54, 0]]],
    ['That leaves a strip too thin to survive. Leave more paper here.', [[35, 0], [35, 19], [60, 19], [60, 0]]],
  ]) {
    await app.drag(stroke);
    assert.equal(await app.message(), text);
    await refused(app, text, cut);
  }
  // Those that go with a cut that can be made.
  for (const [text, stroke] of [
    ['Your line left the paper, so one part was cut. Move the dots or draw it again if it is not what you wanted.', [[40, -4], [50, 13], [62, -5], [72, 9], [80, -4]]],
    ['Scissors can only cut out a whole shape at a fold, so yours moved there.', circle(polar(60, 13), 7)],
    ['Tidied your cut so scissors can follow it. Move the dots or draw it again if it is not what you wanted.', [[40, 0], ...Array.from({ length: 11 }, (_, i) => [42 + 3 * i, i % 2 ? 6 : 10]), [76, 0]]],
  ]) {
    await app.drag(stroke, { steps: stroke.length > 20 ? 1 : 8 });
    assert.deepEqual([await app.message(), await app.ready()], [text, true]);
  }
  await app.drag([polar(4, -20), polar(4, 50)]);
  await refused(app, 'That is too close to the center. Move the line further out.', cut);
  await app.drag([polar(9, -20), polar(9, 50)]);
  await app.page.tap('#flip');
  await refused(app, 'That would leave only a tiny middle. Flip the cut to make a hole.', cut);
  await app.page.tap('#flip');
  await app.page.tap('#cut');
  await app.drag([[4, 1], [70, 14], [108, 20]]);
  await refused(app, 'That would cut the flake into pieces. Stop before the center hole.', cut);
  await app.page.tap('#cancel');

  await app.tool('line');
  await app.drag([[46, 0], [52, 12]]);
  for (const p of [[56, 5], [60, 12], [64, 5], [68, 12], [72, 5], [76, 12], [80, 5]]) await app.tap(p);
  await refused(app, 'One line can have up to 8 parts. Drag the last dot to an edge.', cut);
  await app.page.tap('#cancel');
  await app.drag([[46, 0], [60, 13]]);
  await app.drag([[60, 13], [66, 13]]);
  await app.drag([[66, 13], [78, 0]]);
  const { at } = (await app.dots())[1];
  await app.drag([at, await app.place([60, -10])], { onPage: true });
  await refused(app, 'The line meets an edge part way. Move a dot.', cut);
  await app.tool('curve');
  await app.drag([[46, 0], [58, 0]]);
  const middle = (await app.dots())[1].at;
  await app.drag([middle, [middle[0] - 90, middle[1]]], { onPage: true });
  assert.equal(await app.message(), 'That is as tight as scissors can turn through 12 layers.');
});

test('29, 19: every reason a shape cannot be cut is given in Surprise too, and Unfold with no cuts', async () => {
  const app = await surprise();
  await app.page.locator('#unfold').tap({ force: true });
  assert.equal(await app.message(), 'Make a cut first.');
  await app.cut(DIAMOND);
  await app.shapes('heart');
  for (const [at, text] of [
    [polar(62, 0), 'A shape needs uncut fold behind it. Slide it along.'],
    [polar(72, 30), 'That leaves a strip too thin to survive. Leave more paper here.'],
    [polar(21, 30), 'The center holds the flake together. Slide the shape away from it.'],
  ]) {
    await app.tap(at);
    await refused(app, text, () => app.page.locator('#cut-out').tap({ force: true }));
  }
  await app.page.tap('#close-shapes');
  let text = '';
  for (let n = 0; n < 12 && !text; n++) {
    await app.shapes('house');
    text = await app.message();
    if (!text) await app.page.tap('#cut-out');
  }
  assert.equal(text, 'There is no room left for this shape. Undo a cut to make room.');
});

test('30: the same cuts give the same flake, scale and count in either mode', async () => {
  const made = [];
  for (const mode of ['design', 'surprise']) {
    const app = await open(still);
    await app.mode(mode);
    await app.cut([polar(24, 1), polar(26, 15), polar(24, 29)]);
    await app.cut(DIAMOND);
    await app.tool('line');
    await app.drag([polar(44, 30), polar(50, 18)]);
    await app.drag([polar(50, 18), polar(58, 30)]);
    await app.page.tap('#cut');
    await app.tool('curve');
    await app.drag([polar(64, 30), polar(77, 30)]);
    const { at } = (await app.dots())[1];
    await app.drag([at, await app.place(polar(70, 22))], { onPage: true });
    await app.page.tap('#cut');
    assert.equal(await app.count(), 4, await app.message());
    const scale = await app.scale();
    await app.unfold();
    const flake = parsePath(await app.page.getAttribute('#flake .paper', 'd'));
    assert.equal(await app.page.textContent('#judged'), `${scale.label}, 4 cuts`);
    made.push([flake, scale.label]);
    if (mode === 'surprise') {
      await app.page.tap('#keep-designing');
      await app.mode('design');
      assert.ok(apart(await app.flake(), flake) < 1e-6, 'Design shows what was unfolded');
      assert.deepEqual(await app.scale(), scale);
    }
  }
  assert.ok(apart(made[0][0], made[1][0]) <= 0.5);
  assert.equal(made[0][1], made[1][1]);
});

const LOOKS = { 'as it opens': async () => {}, turned: (app) => app.turn(), whole: (app) => app.page.tap('#small') };
test('30: switching drops what waits, says so, and keeps cuts, scale, count, Undo, Redo, tool, view and Turn', () => Promise.all(Object.entries(LOOKS).map(async ([look, prepare]) => {
  const app = await open();
  const { page } = app;
  await app.cut(DIAMOND);
  await app.cut([[26, 0], [32, 9], [38, 0]]);
  await page.tap('#undo');
  const kept = async () => [await app.count(), await app.scale(), await app.ready('undo'), await app.ready('redo'), await page.textContent('#tool'), await app.dots(), await app.message()];
  const view = async () => [await app.drawn(), await page.getAttribute('#turn', 'aria-label'), await page.getAttribute('#small', 'aria-label'), await app.place([50, 0])];
  const steps = () => page.evaluate(() => history.state?.screens ?? 0);
  const waits = {
    nothing: async () => {},
    'a waiting line': () => app.drag([[84, 0], [88, 9], [96, 0]]),
    'a line not finished': async () => { await app.tool('line'); await app.drag([[30, 0], [36, 8]]); },
    'a shape': () => app.shapes('house'),
    'the sheet alone': () => app.shapes(),
    'a line taken back': async () => { await app.tool('line'); await app.drag([[30, 0], [36, 8]]); await page.tap('#undo'); },
  };
  await prepare(app);
  for (const [what, wait] of Object.entries(waits)) {
    await page.waitForTimeout(350);
    if (await page.textContent('#tool') !== 'Draw') await app.tool('free');
    const [before, seen] = [await kept(), await view()];
    for (const mode of ['surprise', 'design']) {
      await wait();
      before[4] = await page.textContent('#tool');
      await app.mode(mode);
      const state = `${what}, ${look}, to ${mode}`;
      assert.deepEqual(await kept(), before, state);
      assert.deepEqual([await page.isVisible('#shape-sheet'), await page.evaluate(() => document.activeElement.id), await app.ink()], [false, mode, ''], state);
      assert.equal(await page.evaluate(() => document.querySelector('.turning')), null);
      assert.match(await said(app), mode === 'surprise' ? /^Surprise\. The flake stays hidden until you unfold it\.$/ : /^Design\. /);
      await page.waitForTimeout(250);
      assert.equal(await steps(), 1, `${state}: Back has nothing left to close but the designer`);
    }
    assert.deepEqual(await view(), seen, `${what}, ${look}`);
  }
  await app.mode('surprise');
  await page.tap('#redo');
  assert.equal(await app.count(), 2);
  // The mode already chosen does nothing, not even to a waiting line.
  await app.drag([[84, 0], [88, 9], [96, 0]]);
  const dots = await app.dots();
  assert.ok(dots.length);
  await app.mode('surprise');
  assert.deepEqual(await app.dots(), dots);
  assert.deepEqual(app.errors, []);
})));

test('22: Surprise gives nothing away whatever was in view and waiting before, and Design then shows the open flake', () => Promise.all(Object.entries({
  'the close-up': [], Center: ['center'], 'the whole flake': ['small'], Folded: ['fold'], 'Folded, from the whole flake': ['small', 'fold'],
}).map(async ([what, way]) => {
  const app = await open(still);
  const { page } = app;
  const opened = async () => [await page.getAttribute('#small', 'aria-label'), await app.place([50, 0])];
  const hidden = () => page.evaluate(() => ['small', 'fold', 'center', 'turn'].filter((id) => document.getElementById(id).getClientRects().length));
  await app.cut(DIAMOND);
  if (what.endsWith('whole flake')) await page.tap('#small');
  const wanted = await opened();
  if (what.endsWith('whole flake')) await page.tap('#small');
  const waits = {
    nothing: async () => {},
    'a waiting line': (from) => app.drag(from === 'Center' ? [polar(12, -17), polar(12, 17)] : [polar(24, 0), polar(32, 15), polar(38, 0)]),
    ...(what !== 'Center' && { 'a waiting shape': () => app.shapes('heart') }), // the sheet ends Center
  };
  for (const [name, wait] of Object.entries(waits)) {
    for (const id of way) await page.tap(`#${id}`);
    await wait(what);
    if (name !== 'nothing') assert.ok((await app.copies('small')).length, `${what}, ${name}: ${await app.message()}`);
    await app.mode('surprise');
    await secret(app, `${what}, ${name}`);
    assert.deepEqual([await hidden(), (await app.dots()).length, await page.isVisible('#size'), await page.isVisible('#mystery')], [[], 0, false, true], `${what}, ${name}`);
    assert.ok(!(await tree(app)).some((one) => /^button: Folded|open flake|heart/i.test(one)));
    await app.drag([polar(24, 0), polar(32, 15), polar(38, 0)]);
    await secret(app, `${what}, ${name}, then a line`);
    await app.mode('design');
    assert.deepEqual([await opened(), await app.count()], [wanted, 1], `${what}, ${name}: the open flake again`);
    assert.equal(await page.getAttribute('#fold', 'aria-pressed'), 'false');
    if (what.endsWith('whole flake')) await page.tap('#small'); // back to the close-up
    await page.waitForTimeout(350);
  }
  assert.deepEqual(app.errors, []);
})));

/** Press something the way a screen reader does: a click, with no touch or key before it. */
const click = (app, selector) => app.page.evaluate((one) => document.querySelector(one).click(), selector);

test('a press without a touch or key also ends the last message and a refused stroke', async () => {
  const app = await open();
  const { page } = app;
  const NO_EDGE = /^Scissors have to start/;
  const refuse = async () => {
    await app.drag([[50, 9], [55, 12]]);
    assert.match(await app.message(), NO_EDGE);
    assert.equal(await app.ink(), 'refused');
  };
  const gone = async (what) => {
    assert.equal(await app.message(), '', what);
    assert.notEqual(await app.ink(), 'refused', what);
    assert.equal(await page.getAttribute('#main .wrong', 'd'), '', what);
  };
  for (const mode of ['surprise', 'design']) {
    await refuse();
    await click(app, `#${mode}`);
    await gone(mode);
  }
  for (const tool of ['free', 'line']) { // the one in use, and another
    await refuse();
    await click(app, '#tool');
    await click(app, `#over [value=${tool}]`);
    await gone(tool);
  }
  await app.drag([[46, 0], [60, 13]]);
  await click(app, '#cut');
  assert.match(await app.message(), NO_EDGE, 'the press that gives a message keeps it');
  await click(app, '#cancel');
  await gone('cancel');
});

test('arrow keys on a choice leave the browser its shortcuts, and held down they change the mode once', async () => {
  const app = await open(still);
  const { page } = app;
  /** Whether the page left the key to the browser. */
  const press = (selector, more) => page.evaluate(([one, rest]) => document.querySelector(one).dispatchEvent(
    new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true, ...rest })), [selector, more]);
  const chosen = (group) => page.evaluate((one) => document.querySelector(`${one} [aria-checked=true]`)?.id || document.querySelector(`${one} [aria-checked=true]`)?.value, group);
  await app.cut(DIAMOND);
  const choices = {
    '#mode': async () => {},
    '#shape': () => app.shapes('house'),
    '#pages': async () => { await page.tap('#close-shapes'); await app.unfold(); await app.printScreen(); },
  };
  for (const [group, show] of Object.entries(choices)) {
    await show();
    const [now, was] = [`${group} [aria-checked=true]`, await chosen(group)];
    for (const key of ['altKey', 'ctrlKey', 'metaKey']) {
      assert.equal(await press(now, { [key]: true }), true, `${group}, ${key}`);
      assert.equal(await chosen(group), was, `${group}, ${key}`);
    }
    if (group === '#mode') {
      await press(now, { repeat: true });
      assert.equal(await chosen(group), was, 'held down');
    }
    assert.equal(await press(now, {}), false, group);
    assert.notEqual(await chosen(group), was, group);
    if (group === '#mode') await app.mode('design');
  }
  await page.tap('#close');
  await page.waitForTimeout(350);
  await page.tap('#keep-designing');
  await page.tap('#tool');
  const focused = () => page.evaluate(() => document.activeElement.value);
  const was = await focused();
  assert.equal(await press('#over [aria-checked=true]', { key: 'ArrowDown', altKey: true }), true);
  assert.equal(await focused(), was);
  assert.equal(await press('#over [aria-checked=true]', { key: 'ArrowDown' }), false);
  assert.notEqual(await focused(), was);
});

test('31, 41: from Surprise, Keep designing, Escape and Back return to the triangle as it was, and Back closes the sheet', async () => {
  const app = await surprise(still);
  const { page } = app;
  await app.cut(DIAMOND);
  await app.tool('curve');
  const now = async () => [await app.design(), await page.textContent('#tool'), await app.place([50, 0]), await page.getAttribute('#surprise', 'aria-checked'), await app.hint()];
  const before = await now();
  const back = () => page.evaluate(() => history.back());
  for (const leave of [() => page.tap('#keep-designing'), () => page.keyboard.press('Escape'), back]) {
    await app.unfold();
    await leave();
    await page.waitForTimeout(350);
    assert.deepEqual([await page.isVisible('#finish'), await now()], [false, before]);
  }
  await app.shapes('tree');
  await back();
  await page.waitForTimeout(350);
  assert.deepEqual([await page.isVisible('#shape-sheet'), await now()], [false, before]);
});

test('38: by keyboard alone: into Surprise, a Line with a corner, a dot that stops at a fold, a shape, and Unfold', async () => {
  const app = await open({ ...still, hasTouch: false, isMobile: false });
  const { page } = app;
  const press = async (...keys) => { for (const key of keys) await page.keyboard.press(key); };
  const times = (n, key) => Array(n).fill(key);
  const active = () => page.evaluate(() => document.activeElement.id);
  await press('Tab', 'Tab');
  assert.equal(await active(), 'design');
  await press('ArrowRight');
  assert.equal(await active(), 'surprise');
  await press('ArrowRight');
  assert.equal(await active(), 'design', 'it goes round');
  await press('ArrowLeft', ...times(3, 'Tab'));
  assert.equal(await active(), 'stage');
  // It starts on the right fold, 60 from the center, and cannot leave the paper there.
  await press('Enter');
  assert.deepEqual([await names(app), await page.textContent('#tool')], [['Start dot, on a fold line'], 'Line']);
  await press(...times(2, 'Shift+ArrowLeft'), 'Shift+ArrowUp', 'Enter', ...times(10, 'Shift+ArrowRight'));
  const point = await page.evaluate(() => { const { left, right, top, bottom } = document.querySelector('#main .point').getBoundingClientRect(); return [(left + right) / 2, (top + bottom) / 2]; });
  const [centre, out] = [await app.place([0, 0]), await app.place([100, 0])];
  const off = ((point[0] - centre[0]) * (out[1] - centre[1]) - (point[1] - centre[1]) * (out[0] - centre[0])) / Math.hypot(out[0] - centre[0], out[1] - centre[1]);
  assert.ok(Math.abs(off) < 1, `the scissors point is ${off} off the fold`);
  await press('Enter');
  assert.deepEqual(await names(app), ['Start dot, on a fold line', 'Corner dot 1', 'End dot, on a fold line']);
  assert.ok(await app.ready(), await app.message());
  // Its corner cannot be taken past the left fold either.
  await press('Tab', 'Tab', ...times(12, 'Shift+ArrowLeft'));
  assert.deepEqual(await names(app), ['Start dot, on a fold line', 'Corner dot 1, on a fold line', 'End dot, on a fold line']);
  await press('Control+z');
  assert.ok(await app.ready(), await app.message());
  await page.focus('#stage');
  await press('Enter');
  assert.equal(await app.count(), 1, await app.message());
  await press('Tab', 'Tab');
  assert.equal(await active(), 'shapes');
  await page.waitForTimeout(350);
  await press('Enter', ...times(4, 'ArrowRight'), 'Tab', 'Tab', 'Space');
  assert.match(await said(app), /^House, 24 mm, on the (right|left) fold line$/);
  await page.focus('#stage');
  await press('ArrowRight');
  assert.match(await said(app), /on the left fold line$/);
  await press('ArrowDown');
  assert.ok(await app.ready('cut-out'), await app.message());
  await press('Enter');
  assert.equal(await app.count(), 2, await app.message());
  await secret(app, 'after keys');
  await page.waitForTimeout(350);
  await press(...times(3, 'Tab'), 'Enter');
  assert.equal(await active(), 'finish-title');
  assert.deepEqual(app.errors, []);
});

// Criteria 20 to 24 of spec 003, and 19 of spec 004: the folded triangle, wherever it is drawn, and the Folded view of a
// phone, where every tool, reason and key works as it does on the open flake. Places are mm, the right fold along x.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHAPES } from '../src/config.js';
import { dist, freshOutline, lerp, nearestOnOutline } from '../src/geometry.js';
import { DIAMOND, open } from './browser.mjs';
import { circle, polar, trace } from './drawing.mjs';
import { inside, parsePath } from './fold-checker.mjs';
import { PHONES, apart, computer, cutTinted, faults, phone, refused, scaleOf } from './screen.mjs';

const UNCUT = freshOutline().map(({ p }) => p);

/** The cuts of criterion 23, each on top of the last. Places are on the fold line to a point and up to the next. */
const CUTS = {
  'no cuts': null,
  'a shape cut from a fold': DIAMOND,
  'the tip snipped': [polar(18, -4), polar(18, 34)],
  'the outside trimmed': [polar(92, -4), polar(80, 34)],
};
const PLACES = {
  'Folded, on a phone': ['#main', { deviceScaleFactor: 3 }, (app) => app.press('#fold')],
  'the panel of a computer': ['#folded', computer(undefined, { deviceScaleFactor: 3 }), async () => {}],
};

/** The color on the page at each of these places on the triangle, three dots to a point. */
async function colors(app, root, places) {
  const shot = (await app.page.screenshot()).toString('base64');
  return app.page.evaluate(async ([data, selector, all]) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const ctx = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0);
    const m = document.querySelector(`${selector} .paper`).getScreenCTM();
    return all.map(([x, y]) => {
      const p = new DOMPoint(x, -y).matrixTransform(m);
      return [...ctx.getImageData(Math.floor(p.x * 3), Math.floor(p.y * 3), 1, 1).data.slice(0, 3)];
    });
  }, [shot, root, places]);
}
const isDark = ([r, g, b]) => r + g + b < 3 * 150;

for (const [where, [root, options, prepare]] of Object.entries(PLACES)) {
  test(`23, 24: in ${where}, dots show all of the uncut triangle where paper is gone, and a firm line goes round what is left`, async (t) => {
    const app = await open(options);
    await prepare(app);
    const path = (name) => app.page.getAttribute(`${root} .${name}`, 'd');
    const dots = await path('uncut');
    assert.deepEqual(parsePath(dots)[0].map((p) => p.map((v) => v.toFixed(1))), UNCUT.map((p) => p.map((v) => v.toFixed(1))));
    const [, background] = await colors(app, root, [[0, 0], [50, -8]]);
    const scale = await app.page.evaluate((one) => { const { a, b } = document.querySelector(`${one} .paper`).getScreenCTM(); return Math.hypot(a, b); }, root);
    for (const [name, stroke] of Object.entries(CUTS)) {
      if (stroke) await app.cut(options.mouse ? stroke.map(([x, y]) => (name.startsWith('a shape') ? [x, y] : polar(Math.hypot(x, y), (Math.atan2(y, x) * 180) / Math.PI))) : stroke);
      const [paper] = parsePath(await path('paper'));
      assert.deepEqual([await path('outline'), await path('uncut')], [await path('paper'), dots], `${name}: the dots have moved, or the line does not go round`);
      const outline = paper.map((p) => ({ p }));
      // All the way round the uncut triangle, five places to a point.
      const round = UNCUT.flatMap((a, i) => {
        const b = UNCUT[(i + 1) % UNCUT.length];
        const n = Math.ceil(dist(a, b) * scale * 5);
        return Array.from({ length: n }, (_, k) => lerp(a, b, k / n));
      });
      const seen = await colors(app, root, round);
      const kept = round.map((p) => nearestOnOutline(p, outline).dist * scale < 0.01);
      assert.ok(seen.every((color, i) => !kept[i] || isDark(color)), `${name}: the line is broken`);
      // Away from where the paper's own edge ends, what is gone has dots with wide gaps.
      const gone = seen.filter((_, i) => nearestOnOutline(round[i], outline).dist * scale > 3);
      const part = gone.filter(isDark).length / gone.length;
      if (name === 'no cuts') assert.equal(gone.length, 0);
      else assert.ok(gone.length > 100 && part > 0.15 && part < 0.34, `${name}: ${part} of the dotted line is dark`);
      t.diagnostic(`${name}: ${(100 * part || 0).toFixed(0)}% of the dotted line is dark`);
      // Everywhere else it is plain white or plain background, also round a center that is not cut. The dashes
      // that show how to start lie further out than 40.
      const grid = [];
      for (let r = 5; r < (stroke ? 98 : 40); r += r < 14 ? 1 : 2) for (let a = 3; a < 28; a += 2) grid.push(polar(r, a));
      const clear = grid.filter((p) => inside(p, [UNCUT]) && [outline, UNCUT.map((q) => ({ p: q }))].every((one) => nearestOnOutline(p, one).dist * scale > 3));
      const found = await colors(app, root, clear);
      const even = where.startsWith('the panel') ? 6 : 0; // the page behind the panel shades from top to bottom
      clear.forEach((p, i) => {
        const wanted = inside(p, [paper]) ? [255, 255, 255] : background;
        assert.ok(found[i].every((v, k) => Math.abs(v - wanted[k]) <= (inside(p, [paper]) ? 0 : even)), `${name}: ${p} is ${found[i]}`);
      });
    }
    assert.equal(await app.count(), 3);
    assert.deepEqual(app.errors, []);
  });
}

const still = (app) => app.page.waitForFunction(() => !document.querySelector('.turning'));
const said = async (app) => { await app.page.waitForTimeout(80); return app.page.textContent('#said'); };
/** What is seen of an open view. */
const look = async (app) => [await scaleOf(app), await app.place([50, 0]), await app.place([50, 30]), await app.page.getAttribute('#small', 'aria-label'), await app.page.isVisible('#turn')];

test('20: in Folded every tool and a shape of each set can be cut, and gives the flake that the open one does', async () => {
  const shape = (name, at) => async (app) => {
    await app.shapes(name);
    await app.drag([[(await app.waiting()).at + 12, 0], [at, 0]]);
  };
  const ways = {
    Freehand: (app) => app.drag([polar(40, -2), polar(46, 14), polar(56, -2)], { steps: 20 }),
    'a hole': (app) => app.drag([polar(26, -4), polar(26, 34)]),
    Line: async (app) => { await app.tool('line'); await app.drag([polar(44, 0), polar(50, 15)]); await app.drag([polar(50, 15), polar(60, 0)]); },
    Curve: async (app) => { await app.tool('curve'); await app.drag([[50, 0], [70, 0]]); const { at } = (await app.dots())[1]; await app.drag([at, await app.place([60, 11])], { onPage: true }); },
    Circle: shape('circle', 60), Mittens: shape('mittens', 60), Bell: shape('bell', 60), Cross: shape('cross', 60), Heart: shape('heart', 60), Leaf: shape('leaf', 60),
  };
  await Promise.all([0, 1, 2].map(async (part) => {
    const apps = await Promise.all([open(), open()]);
    await apps[1].press('#fold');
    for (const [name, make] of Object.entries(ways).filter((_, i) => i % 3 === part)) {
      const made = [];
      for (const [isFolded, app] of apps.entries()) {
        await make(app);
        const id = await app.page.isVisible('#cut-out') ? 'cut-out' : 'cut';
        assert.ok(await app.ready(id), `${name}: ${await app.message()}`);
        assert.deepEqual([(await app.copies('main')).length, await app.page.isVisible('#small')], isFolded ? [1, false] : [12, true], name);
        await app.press(`#${id}`);
        assert.equal(await app.count(), 1, name);
        if (isFolded) {
          assert.deepEqual(await faults(app.page), [], name);
          await app.press('#fold');
        }
        made.push(parsePath(await app.drawn()));
        if (isFolded) await app.press('#fold');
        await app.press('#undo');
        if (await app.page.textContent('#tool') !== 'Draw') await app.tool('free');
      }
      assert.ok(made[0].flat().length > 6 && apart(...made) < 0.5, `${name}: ${apart(...made)} mm apart`);
    }
    for (const { errors } of apps) assert.deepEqual(errors, []);
  }));
});

test('21: Folded pressed again goes back to the view and turn left, and a waiting line survives with its steps', async () => {
  const views = {
    'the close-up': [async () => {}],
    'the close-up, turned': [(app) => app.turn()],
    'the whole flake': [(app) => app.press('#small')],
    Center: [(app) => app.press('#center'), (app) => app.press('#center')], // which goes back to the close-up
  };
  await Promise.all(Object.entries(views).map(async ([what, [prepare, back = async () => {}]]) => {
    const app = await open();
    const { page } = app;
    await app.tool('line');
    await app.drag([[44, 0], [56, 13]]);
    await app.drag([[56, 13], [70, 0]]);
    await prepare(app);
    await still(app);
    await back(app);
    await still(app);
    const [opened, line] = [await look(app), await page.getAttribute('#main .line', 'd')];
    if (what === 'Center') {
      await app.press('#center');
      await still(app);
    }
    for (const time of ['once', 'twice']) {
      await app.press('#fold');
      assert.equal(await said(app), 'Folded triangle.');
      assert.deepEqual(await page.evaluate(() => ['small', 'center', 'turn', 'fold'].filter((one) => document.getElementById(one).getClientRects().length)), ['fold'], what);
      assert.deepEqual([await page.getAttribute('#fold', 'aria-pressed'), await page.getAttribute('#stage', 'aria-label')], ['true', 'Folded triangle']);
      assert.deepEqual([await page.getAttribute('#main .line', 'd'), (await app.dots()).length], [line, 3], what);
      await app.press('#fold');
      assert.equal(await said(app), 'Open flake.');
      assert.deepEqual([await look(app), await page.getAttribute('#main .line', 'd'), await page.getAttribute('#fold', 'aria-pressed')], [opened, line, 'false'], `${what}, ${time}`);
    }
    // Its two steps are still two steps, in Folded too.
    await app.press('#fold');
    await app.press('#undo');
    assert.equal((await app.dots()).length, 2);
    await app.press('#undo');
    assert.deepEqual([(await app.dots()).length, await app.ready('undo')], [0, false]);
    await app.press('#redo');
    await app.press('#redo');
    await app.press('#cut');
    assert.equal(await app.count(), 1);
    assert.equal(await app.hint(), 'Dotted lines show the paper you cut away');
    assert.deepEqual(app.errors, []);
  }));
});

test('21: a waiting shape survives when a window that grows opens the paper, with its place and size', async () => {
  const app = await open({ isMobile: false });
  const { page } = app;
  await app.press('#fold');
  await app.shapes('bell');
  assert.match(await said(app), /^Bell, 24 mm, on the right fold line$/);
  await app.drag([[(await app.waiting()).at + 10, 0], polar(60, 40)]);
  assert.match(await said(app), /^Bell, 24 mm, on the left fold line$/);
  await app.pull(8);
  const before = await app.waiting();
  assert.ok(before.height > 25);
  assert.ok(!(await page.isVisible('#fold')), 'the tool row is hidden');
  await page.setViewportSize({ width: 1280, height: 720 });
  await app.settle();
  await page.setViewportSize({ width: 390, height: 664 });
  await app.settle();
  assert.deepEqual([await app.waiting(), await page.isVisible('#shape-sheet'), await page.isVisible('#turn'), await page.locator('#size:visible').count()], [before, true, true, 1]);
  await page.waitForTimeout(350);
  await app.press('#cut-out');
  assert.equal(await app.count(), 1, await app.message());
});

const quiet = { reducedMotion: 'reduce' };
const LEFT_BITE = [polar(30, 32), polar(36, 16), polar(45, 32)];
const names = async (app) => (await app.dots()).map((d) => d.name);
const tree = async (app) => (await app.cdp.send('Accessibility.getFullAXTree')).nodes.filter((n) => !n.ignored && n.name?.value).map((n) => `${n.role.value}: ${n.name.value}`);
async function folded(options) {
  const app = await open(options);
  await app.press('#fold');
  return app;
}

/** Whatever can be seen or heard that shows the flake open: paper outside the triangle, more than one copy of what waits, or a name. */
async function openFlake(app) {
  const found = await app.page.evaluate(() => {
    const shown = [...document.querySelectorAll('.paper, #cone, #unfolding path, .fall, .line')].filter((e) => e.getAttribute('d') && e.getClientRects().length && getComputedStyle(e).visibility === 'visible' && !e.closest('[inert]'));
    const name = (e) => `${e.getAttribute('class')} in ${e.closest('[id]').id}`;
    const papers = shown.filter((e) => e.matches('.paper') && e.getAttribute('d').match(/-?[\d.]+ -?[\d.]+/g).some((pair) => {
      const [x, y] = pair.split(' ').map(Number);
      return y > 0.01 || x * Math.sin(Math.PI / 6) + y * Math.cos(Math.PI / 6) < -0.01;
    }));
    const copies = ['fall', 'line'].filter((one) => shown.filter((e) => e.matches(`.${one}`)).length > 1);
    return [...papers.map(name), ...copies];
  });
  return [...found, ...(await tree(app)).filter((name) => /your snowflake(?!, still folded)|open flake|whole flake|close-up/i.test(name))];
}

test('19: with the designer in Folded, neither it nor the title shows the open flake until Unfold, whatever is done and at every phone size', () => Promise.all([...PHONES, [844, 340]].map(async (size) => {
  const app = await open(phone(size, quiet));
  const { page } = app;
  const hidden = async (what) => assert.deepEqual([await openFlake(app), await page.isVisible('#small')], [[], false], `${size}, ${what}`);
  const tap = async (id) => { await page.tap(`#${id}`); await page.waitForTimeout(350); };
  await app.cut(DIAMOND);
  const seen = await openFlake(app);
  for (const part of [/paper in main/, /paper in small/, /whole flake/i]) assert.ok(seen.some((one) => part.test(one)), `the check finds ${part} in ${seen}`);
  await page.waitForTimeout(350);
  await tap('fold');
  await hidden('on folding');
  await app.slide(LEFT_BITE);
  await app.settle();
  await hidden('while drawing');
  await app.lift();
  await app.settle();
  await hidden('a waiting line');
  await tap('home');
  await hidden('the title');
  await tap('keep-going');
  await hidden('Keep going');
  await tap('cut');
  await hidden('a cut');
  await app.drag([polar(18, -8), polar(18, 38)]);
  await hidden('a splitting line');
  await tap('flip');
  await hidden('the other piece');
  await tap('cancel');
  await app.shapes('tree');
  await hidden('a waiting shape');
  await tap('close-shapes');
  await tap('undo');
  await hidden('Undo');
  await tap('redo');
  await hidden('Redo');
  await app.unfold();
  assert.ok((await openFlake(app)).some((one) => /paper in/.test(one)), 'and here it is');
  await tap('keep-designing');
  await hidden('Keep designing');
  await tap('home');
  assert.ok((await openFlake(app)).includes('image: Your snowflake'), 'the title shows it open now');
  await tap('keep-going');
  await hidden('Keep going, once unfolded');
  await app.cut([polar(62, 32), polar(66, 22), polar(72, 32)]);
  assert.equal(await app.count(), 3, await app.message());
  await page.waitForTimeout(350);
  await tap('home');
  assert.deepEqual([await openFlake(app), (await tree(app)).includes('image: Your snowflake, still folded')], [[], true], `${size}, after one more cut`);
  assert.deepEqual(app.errors, []);
})));

test('the small flake is hidden in Folded, and is right again when the paper opens, with what was cut and waits', async () => {
  for (const [view, label] of [['close', 'Show whole flake'], ['whole', 'Show close-up']]) {
    const app = await open(quiet);
    const { page } = app;
    if (view === 'whole') await app.press('#small');
    else await app.turn();
    const place = () => page.evaluate(() => document.querySelector('#small .paper').getAttribute('d') && document.querySelector('#small .spin').getAttribute('style'));
    const before = await place();
    await app.press('#fold');
    assert.equal(await page.isVisible('#small'), false);
    // The paper where it lay can be drawn on.
    const { x, y, height } = await page.locator('#area').boundingBox();
    await app.slide([[x + 52, y + height - 52], await app.place(polar(50, 15))], { onPage: true });
    await app.settle();
    assert.deepEqual([(await app.copies('main')).length, await app.hint()], [1, 'Lift your finger to see the cut']);
    await app.lift();
    await app.cut(DIAMOND);
    await app.drag(LEFT_BITE);
    assert.ok(await app.ready(), await app.message());
    await app.press('#fold');
    assert.deepEqual([await page.isVisible('#small'), await page.getAttribute('#small', 'aria-label'), await place()], [true, label, before]);
    assert.deepEqual([await page.getAttribute('#small .paper', 'd'), (await app.copies('small')).length], [await app.drawn(), 12]);
    assert.deepEqual(app.errors, []);
  }
});

test('29: the triangle stands on its tip, upright, with its starting line and no Turn or Center', async () => {
  const app = await folded();
  const { page } = app;
  assert.deepEqual([await page.isVisible('#turn'), await page.isVisible('#center'), await app.ink(), (await app.copies('main')).length], [false, false, 'start', 1]);
  assert.deepEqual((await tree(app)).filter((name) => /application|radio|heading/.test(name)).sort(), ['application: Folded triangle', 'heading: Paper Snowflake Studio']);
  const [tip, right, left] = await Promise.all([[0, 0], polar(86.6, 0), polar(86.6, 30)].map(app.place));
  assert.ok(Math.abs(right[1] - left[1]) < 0.1 && Math.abs(right[0] + left[0] - 2 * tip[0]) < 0.1 && tip[1] > right[1] + 200);
});

test('29: in Folded every tool cuts the triangle, also from outside the paper, and exactly the tint goes', async () => {
  const app = await folded();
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

test('29: in Folded the middle comes out as a hole, Flip cut changes which piece goes, and the hole can be bitten larger', async () => {
  const app = await folded();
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
  await app.press('#fold');
  assert.equal((await app.flake()).filter((loop) => loop.length > 3).length, 2, 'one hole, all round');
});

test('29: in Folded shapes start on the right fold, go to the left one, and are cut as tinted', async () => {
  for (const name of ['tree', 'angel', 'cat']) {
    const label = SHAPES[name].name;
    const app = await folded();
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

test('29, 19: every reason a line cannot be cut is given in Folded too', async () => {
  const app = await folded();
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

test('29, 19: every reason a shape cannot be cut is given in Folded too, and Unfold with no cuts', async () => {
  const app = await folded();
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

test('30: the same cuts give the same flake, scale and count open or in Folded', async () => {
  const made = [];
  for (const isFolded of [false, true]) {
    const app = await (isFolded ? folded : open)(quiet);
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
    if (isFolded) {
      await app.page.tap('#keep-designing');
      await app.press('#fold');
      assert.ok(apart(await app.flake(), flake) < 1e-6, 'the open view shows what was unfolded');
      assert.deepEqual(await app.scale(), scale);
    }
  }
  assert.ok(apart(made[0][0], made[1][0]) <= 0.5);
  assert.equal(made[0][1], made[1][1]);
});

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
  for (const what of ['Folded', 'open again']) {
    await refuse();
    await click(app, '#fold');
    await gone(what);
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

test('31, 41: from Folded, Keep designing, Escape and Back return to the triangle as it was, and Back closes the sheet', async () => {
  const app = await folded(quiet);
  const { page } = app;
  await app.cut(DIAMOND);
  await app.tool('curve');
  const now = async () => [await app.design(), await page.textContent('#tool'), await app.place([50, 0]), await page.getAttribute('#fold', 'aria-pressed'), await app.hint()];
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

test('38: by keyboard alone: into Folded, a Line with a corner, a dot that stops at a fold, a shape, and Unfold', async () => {
  const app = await open({ ...quiet, hasTouch: false, isMobile: false });
  const { page } = app;
  const press = async (...keys) => { for (const key of keys) await page.keyboard.press(key); };
  const times = (n, key) => Array(n).fill(key);
  const active = () => page.evaluate(() => document.activeElement.id);
  await press('Tab');
  assert.equal(await active(), 'home');
  await press(...times(9, 'Tab'));
  assert.equal(await active(), 'fold');
  await press('Enter', ...times(3, 'Shift+Tab'));
  assert.equal(await active(), 'stage');
  // It starts in the middle of the paper, 60 from the center, and cannot leave the paper at the right fold.
  await press(...times(4, 'Shift+ArrowRight'), 'Enter');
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
  assert.deepEqual(await openFlake(app), [], 'after keys');
  await page.waitForTimeout(350);
  await press(...times(4, 'Tab'), 'Enter');
  assert.equal(await active(), 'finish-title');
  assert.deepEqual(app.errors, []);
});

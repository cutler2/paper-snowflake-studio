// Criteria 20 to 24: the folded triangle, wherever it is drawn, and the Folded view of a phone.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dist, freshOutline, lerp, nearestOnOutline } from '../src/geometry.js';
import { DIAMOND, open } from './browser.mjs';
import { polar } from './drawing.mjs';
import { inside, parsePath } from './fold-checker.mjs';
import { apart, computer, faults, scaleOf } from './screen.mjs';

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
  Surprise: ['#main', { deviceScaleFactor: 3 }, (app) => app.mode('surprise')],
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
const small = (app) => app.page.getAttribute('#small .paper', 'd');
const said = async (app) => { await app.page.waitForTimeout(80); return app.page.textContent('#said'); };
/** What is seen of an open view. */
const look = async (app) => [await scaleOf(app), await app.place([50, 0]), await app.place([50, 30]), await app.page.getAttribute('#small', 'aria-label'), await app.page.isVisible('#turn')];

test('20: in Folded every tool and a shape of each set can be cut, live in the small flake, and gives the flake that the open one does', async () => {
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
      for (const [folded, app] of apps.entries()) {
        await make(app);
        const id = await app.page.isVisible('#cut-out') ? 'cut-out' : 'cut';
        assert.ok(await app.ready(id), `${name}: ${await app.message()}`);
        assert.deepEqual([(await app.copies('main')).length, (await app.copies('small')).length], [folded ? 1 : 12, 12], name);
        await app.press(`#${id}`);
        assert.equal(await app.count(), 1, name);
        made.push(parsePath(folded ? await small(app) : await app.drawn()));
        if (folded) assert.deepEqual(await faults(app.page), [], name);
        await app.press('#undo');
        if (await app.page.textContent('#tool') !== 'Draw') await app.tool('free');
      }
      assert.ok(made[0].flat().length > 6 && apart(...made) < 0.5, `${name}: ${apart(...made)} mm apart`);
    }
    // While the finger is down, the small flake shows the stroke in every panel.
    await apps[1].slide([polar(40, 5), polar(60, 20)]);
    await apps[1].settle();
    assert.equal((await apps[1].copies('small')).length, 12);
    await apps[1].lift();
    for (const { errors } of apps) assert.deepEqual(errors, []);
  }));
});

test('21: Folded and the small flake both go back to the view and turn left, and a waiting line survives with its steps', async () => {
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
    for (const id of ['fold', 'small']) {
      await app.press('#fold');
      assert.equal(await said(app), 'Folded triangle.');
      assert.deepEqual(await page.evaluate(() => ['small', 'center', 'turn', 'fold'].filter((one) => document.getElementById(one).getClientRects().length)), ['small', 'fold'], what);
      assert.deepEqual([await page.getAttribute('#fold', 'aria-pressed'), await page.getAttribute('#small', 'aria-label'), await page.getAttribute('#stage', 'aria-label')], ['true', 'Show open flake', 'Folded triangle']);
      assert.deepEqual([await page.getAttribute('#main .line', 'd'), (await app.dots()).length], [line, 3], what);
      await app.press(`#${id}`);
      assert.equal(await said(app), 'Open flake.');
      assert.deepEqual([await look(app), await page.getAttribute('#main .line', 'd'), await page.getAttribute('#fold', 'aria-pressed')], [opened, line, 'false'], `${what}, by ${id}`);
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

test('21: a waiting shape survives the way back from Folded, with its place and size, and the sheet stays open', async () => {
  const app = await open();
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
  await app.press('#small');
  assert.deepEqual([await app.waiting(), await page.isVisible('#shape-sheet'), await page.isVisible('#turn'), await page.locator('#size:visible').count()], [before, true, true, 1]);
  await app.press('#small');
  assert.equal(await page.getAttribute('#small', 'aria-label'), 'Show close-up', 'and now it swaps the open views');
  await app.press('#cut-out');
  assert.equal(await app.count(), 1, await app.message());
});

// Criteria 20 to 24: the folded triangle, wherever it is drawn, and the Folded view of a phone.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dist, freshOutline, lerp, nearestOnOutline } from '../src/geometry.js';
import { DIAMOND, open } from './browser.mjs';
import { polar } from './drawing.mjs';
import { inside, parsePath } from './fold-checker.mjs';
import { computer } from './screen.mjs';

const UNCUT = freshOutline().map(({ p }) => p);

/** The cuts of criterion 23, each on top of the last. Places are on the fold line to a point and up to the next. */
const CUTS = {
  'no cuts': null,
  'a shape cut from a fold': DIAMOND,
  'the tip snipped': [polar(18, -4), polar(18, 34)],
  'the outside trimmed': [polar(92, -4), polar(80, 34)],
};
const PLACES = {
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
      if (!stroke) continue; // the dashes that show how to start are on it
      // Everywhere else it is plain white or plain background.
      const grid = [];
      for (let r = 14; r < 98; r += 2) for (let a = 3; a < 28; a += 2) grid.push(polar(r, a));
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

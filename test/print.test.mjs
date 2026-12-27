import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sheetSvg } from '../src/sheet.js';
import { newDesign, tryCut } from '../src/rules.js';
import { unfold } from '../src/geometry.js';
import { open, pdfPages, readPdf, renderPdf } from './browser.mjs';
import { compare, flatStage, fold, foldAndCut, inside, matchDrawing, readDrawings, readSvg } from './fold-checker.mjs';
import { LEVELS, flakeOnSheet, randomDesign } from './support.mjs';

const PAPERS = { Letter: [215.9, 279.4], A4: [210, 297] };

test('the page prints as one page on Letter and A4, 180 square, 13 clear of the edge, in greys', async () => {
  const app = await open();
  await app.tool('heart');
  await app.page.click('#cut');
  await app.page.click('#print');
  assert.equal(await app.page.evaluate(() => window.printed), 1);

  for (const [format, [width, height]] of Object.entries(PAPERS)) {
    // Browsers add a header unless the page leaves no margin for it, so ask for one.
    for (const headers of [false, true]) {
      const options = { format, printBackground: false, displayHeaderFooter: headers };
      const file = await app.pdf(headers ? { ...options, margin: { top: '10mm', bottom: '10mm', left: '10mm', right: '10mm' } } : options);
      const name = `${format}, headers ${headers ? 'on' : 'off'}`;
      assert.equal(pdfPages(file), 1, name);
      const image = renderPdf(file, 100);
      const mm = 25.4 / 100;
      assert.ok(Math.abs(image.w * mm - width) < 1 && Math.abs(image.h * mm - height) < 1, `${name}: page size`);
      assert.ok(Math.abs(readPdf(file).size - 180) < 1, `${name}: square`);
      for (let y = 0; y < image.h; y++) {
        for (let x = 0; x < image.w; x++) {
          const [r, g, b] = image.at(x, y);
          assert.ok(r === g && g === b, `${name}: colour at ${x}, ${y}`);
          // Judge a pixel by its far side, so that one straddling the line does not count.
          const edge = Math.min(x + 1, y + 1, image.w - x, image.h - y) * mm;
          if (edge < 13) assert.ok(r > 250, `${name}: ink ${edge.toFixed(1)} from the edge`);
        }
      }
    }
  }
  assert.deepEqual(app.errors, []);
});

test('the printed file itself folds and cuts into the flake on screen', async () => {
  const app = await open();
  for (const level of LEVELS) {
    for (const seed of [3, 11, 20]) {
      const design = randomDesign(level, seed);
      await app.page.evaluate((svg) => { document.getElementById('paper').innerHTML = svg; }, sheetSvg(design.outline));
      const sheet = readPdf(await app.pdf({ format: seed === 11 ? 'A4' : 'Letter' }));
      assert.equal(sheet.folds.length, 6);
      const gap = compare(foldAndCut(sheet), flakeOnSheet(design));
      assert.ok(gap <= 0.5, `${level} seed ${seed}: ${gap}`);
    }
  }
});

test('the sheet the page prints matches the flake the page shows', async () => {
  const app = await open();
  await app.page.click('text=Hard');
  await app.tool('tree');
  await app.page.click('#cut');
  await app.drag([52, 40], [47, 18], [30, 25]);
  await app.drag([60, -8], [40, 10], [44, -6]);
  assert.equal(await app.count(), 3, await app.message());
  assert.ok(compare(foldAndCut(await app.sheet()), await app.flakeOnSheet()) <= 0.5);
});

test('all six steps have a drawing and a caption of at least 9 point, with the three notes', async () => {
  const app = await open();
  await app.tool('house');
  await app.page.click('#cut');
  await app.page.emulateMedia({ media: 'print' });
  const { steps, sizes, all } = await app.page.evaluate(() => ({
    steps: [...document.querySelectorAll('#sheet [data-role=step]')].map((g) => ({
      caption: [...g.querySelectorAll('[data-role=caption] tspan')].map((t) => t.textContent).join(' '),
      drawn: g.querySelectorAll('.art path').length,
      box: (({ left, right }) => [left, right])(g.getBoundingClientRect()),
    })),
    // In mm on the page, whatever a drawing is scaled by.
    sizes: [...document.querySelectorAll('#sheet text')].map((t) =>
      parseFloat(getComputedStyle(t).fontSize) * t.getCTM().a / document.getElementById('sheet').getCTM().a),
    all: document.getElementById('sheet').textContent,
  }));
  assert.equal(steps.length, 6);
  for (const step of steps) assert.ok(step.drawn > 0 && step.caption.length > 15, step.caption);
  for (let i = 1; i < 6; i++) assert.ok(steps[i].box[0] >= steps[i - 1].box[1] - 1, `steps ${i} and ${i + 1} overlap`);
  // A point is 0.3528 mm.
  for (const size of sizes) assert.ok(size / 0.3528 >= 9, `type of ${size / 0.3528} pt`);
  for (const note of ['Print at 100%', 'Fold first, cut last', '12 layers are thick: a grown-up may need to help cut']) assert.ok(all.includes(note));
});

test('fold letters sit only where the paper falls away, whatever is cut', () => {
  for (const level of LEVELS) {
    for (let seed = 1; seed < 15; seed++) {
      const { outline } = randomDesign(level, seed);
      const { letters, waste } = readSvg(sheetSvg(outline));
      assert.equal(letters.length, 12);
      for (const { p } of letters) {
        for (let a = 0; a < 6.28; a += 0.4) {
          assert.ok(inside([p[0] + 3 * Math.cos(a), p[1] + 1.35 + 3 * Math.sin(a)], waste), `letter at ${p}`);
        }
      }
    }
  }
});

test('the uncut wedge prints as a plain hexagon', () => {
  const design = newDesign('easy');
  assert.ok(compare(foldAndCut(readSvg(sheetSvg(design.outline))), flakeOnSheet(design)) < 0.01);
  assert.equal(unfold(design.outline).length, 1);
  assert.ok(!tryCut(design, { type: 'free', points: [[90, 0], [67.5, 38.97]] }).ok, 'the trim cannot be cut again');
});

test('every step drawing shows the real sheet at that stage, turned but never distorted', () => {
  for (const level of LEVELS) {
    for (const seed of [3, 11, 20]) {
      const svg = sheetSvg(randomDesign(level, seed).outline);
      const sheet = readSvg(svg);
      const stages = { flat: flatStage(sheet) };
      fold(sheet, stages);
      const drawings = readDrawings(svg);
      assert.deepEqual(drawings.map((d) => d.stage), ['flat', 'flat', 'triangle', 'right third over', 'both thirds over', 'wedge', 'flat']);
      // Each fold is shown where the line with its letter is.
      assert.deepEqual(drawings.map((d) => [...new Set(d.creases.map((c) => c.n))].join('')), ['', 'A', 'B', 'B', 'C', '', '']);
      for (const i of [0, 1, 5, 6]) assert.ok(drawings[i].printed.length, `drawing ${i + 1} shows no pattern`);
      drawings.forEach((drawn, i) => {
        assert.notEqual(matchDrawing(drawn, stages[drawn.stage]), null, `${level} seed ${seed}: drawing ${i + 1} is not the sheet`);
      });
    }
  }
});

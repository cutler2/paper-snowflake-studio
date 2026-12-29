import assert from 'node:assert/strict';
import { test } from 'node:test';
import { openPrint } from '../src/print.js';
import { sheetSvg } from '../src/sheet.js';
import { newDesign, tryCut } from '../src/rules.js';
import { unfold } from '../src/geometry.js';
import { openSheet, pdfPages, readPdf, renderPdf, run } from './browser.mjs';
import { A4, LETTER, compare, compareWedge, flatStage, fold, foldAndCut, inside, matchDrawing, readDrawings, readSvg } from './fold-checker.mjs';
import { flakeOnSheet, randomDesign, randomHole, wedgeCuts } from './support.mjs';

const PAPERS = { Letter: [215.9, 279.4], A4: [210, 297] };
const SHEETS = { Letter: LETTER, A4 };

const SHAPE = (shape) => ({ type: 'shape', shape, edge: 'point', at: 50, height: 24 });

/** The captions differ when the chop is the only cut there is. */
const TO_CUT = {
  'with a shape to cut': SHAPE('house'),
  'with a hole to cut': { type: 'free', points: [[24, 0], [24, 13.8564]], falls: 'center' },
  'with nothing left after the chop': { type: 'free', points: [[60, 0], [52, 30.0222]] },
};

/** A design with a center hole and at least one more cut. */
function holed() {
  for (let seed = 1; ; seed++) {
    const design = randomHole(seed);
    if (design.cuts.length > 1 && design.cuts.some((cut) => cut.falls)) return design;
  }
}

/** What is printed around the flake: titles, captions, drawings and fold letters, as boxes in mm, y up. */
const stepBoxes = (page) => page.evaluate(() => {
  const m = document.getElementById('sheet').getScreenCTM().inverse();
  const box = (e) => {
    const r = e.getBoundingClientRect();
    const [a, b] = [[r.left, r.bottom], [r.right, r.top]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
    return [a.x, -a.y, b.x, -b.y];
  };
  // A slanting shape does not fill its box, so drawings also give points along their lines.
  const along = (e) => {
    const n = Math.ceil(e.getTotalLength() / 5);
    return Array.from({ length: n + 1 }, (_, i) => e.getPointAtLength((e.getTotalLength() * i) / n).matrixTransform(e.getScreenCTM()).matrixTransform(m)).map((p) => [p.x, -p.y]);
  };
  const corners = ([x0, y0, x1, y1]) => [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
  const found = [];
  for (const g of document.querySelectorAll('#sheet [data-role=step]')) {
    // Line by line, because a caption can be ragged. The box of a line of type has room above and below its letters.
    const lines = [...g.children].filter((e) => e.matches('text')).flatMap((t) => [t.matches('[data-role=caption]') ? [...t.children] : [t]].flat());
    lines.forEach((t) => {
      const [x0, y0, x1, y1] = box(t);
      found.push({ name: `step ${g.dataset.step} "${t.textContent}"`, box: [x0, y0 + 0.5, x1, y1 - 0.6] });
    });
    g.querySelectorAll('.art path, .art circle').forEach((e) => found.push({ name: `step ${g.dataset.step} drawing`, box: box(e), points: along(e) }));
  }
  document.querySelectorAll('#sheet [data-role=fold-letter]').forEach((t) => found.push({ name: `letter ${t.textContent}`, box: box(t.previousElementSibling) }));
  return found.map((f) => ({ points: corners(f.box), ...f }));
});

for (const steps of [true, false]) test(`32: the page prints as one page on Letter and A4, flake 200 and centred, 13 clear of the edge, in greys, ${steps ? 'with steps' : 'pattern only'}`, async () => {
  const app = await openSheet([SHAPE('heart')], { steps });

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
      const sheet = readPdf(file, SHEETS[format]);
      const reach = (k) => [Math.min, Math.max].map((f) => f(...sheet.outer.map((p) => p[k])));
      assert.ok(Math.abs(reach(1)[1] - reach(1)[0] - 200) < 1, `${name}: size`);
      for (const k of [0, 1]) {
        const flake = (reach(k)[0] + reach(k)[1]) / 2;
        assert.ok(Math.abs(flake - (sheet.paper[0][k] + sheet.paper[2][k]) / 2) < 1, `${name}: centre`);
      }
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

test('a dialog set to landscape never loses part of the pattern', async () => {
  const app = await openSheet([SHAPE('heart')]);
  const size = (file) => String(run('pdfinfo', file)).match(/Page size:\s+([\d.]+) x ([\d.]+)/).slice(1).map((v) => (v * 25.4) / 72);
  const words = (file) => String(run('pdftotext', file, '-')).split(/\s+/).filter(Boolean).sort().join(' ');
  for (const format of ['Letter', 'A4']) {
    const upright = words(await app.pdf({ format }));
    // The page asks for portrait, and keeps the paper that is in the printer.
    const asked = await app.pdf({ format, landscape: true });
    assert.equal(pdfPages(asked), 1);
    size(asked).forEach((v, k) => assert.ok(Math.abs(v - PAPERS[format][k]) < 1, `${format} came out ${size(asked)}`));
    const sheet = readPdf(asked, SHEETS[format]);
    const ys = sheet.outer.map((p) => p[1]);
    assert.ok(Math.abs(Math.max(...ys) - Math.min(...ys) - 200) < 1, 'full size');

    // A browser that prints landscape all the same: everything is there, clear of the edges, only smaller.
    const ignore = await app.page.addStyleTag({ content: '@page { size: auto; }' });
    const file = await app.pdf({ format, landscape: true });
    await ignore.evaluate((tag) => tag.remove());
    assert.equal(pdfPages(file), 1);
    const [width, height] = size(file);
    assert.ok(width > height, 'this must be a landscape page to prove anything');
    assert.equal(words(file), upright);
    const image = renderPdf(file, 100);
    const mm = 25.4 / 100;
    const inked = [];
    for (let y = 0; y < image.h; y++) for (let x = 0; x < image.w; x++) if (image.at(x, y)[0] < 200) inked.push([(x + 0.5) * mm, (y + 0.5) * mm]);
    const reach = [0, 1].map((k) => inked.reduce(([a, b], p) => [Math.min(a, p[k]), Math.max(b, p[k])], [Infinity, 0]));
    assert.ok(reach[0][0] > 12 && reach[1][0] > 12 && reach[0][1] < width - 12 && reach[1][1] < height - 12, `${reach}`);
    assert.ok(reach[1][1] - reach[1][0] > height - 32, 'it should still be as large as fits');
  }
});

test('the printed sheet gives the document its height, because Safari prints a blank page without one', async () => {
  const app = await openSheet([SHAPE('heart')]);
  await app.page.emulateMedia({ media: 'print' });
  const found = await app.page.evaluate(() => {
    const paper = document.getElementById('paper');
    const heights = [document.documentElement, document.body, paper].map((e) => e.getBoundingClientRect().height);
    // A body with no height of its own shows whether the sheet is in the flow.
    document.body.style.setProperty('height', 'auto', 'important');
    paper.style.height = `${innerHeight}px`;
    return { heights, held: document.body.getBoundingClientRect().height, page: innerHeight };
  });
  assert.ok(found.page > 0);
  assert.deepEqual(found.heights, [found.page, found.page, found.page]);
  assert.equal(found.held, found.page, 'the sheet is out of the flow');
});

test('if a browser does not know how tall the page is, the pattern runs on instead of being cut off', async () => {
  const app = await openSheet([SHAPE('heart')]);
  await app.page.addStyleTag({ content: '@page { size: auto; } @media print { html, body, #paper { height: auto !important; } }' });
  const file = await app.pdf({ format: 'Letter', landscape: true });
  const words = String(run('pdftotext', file, '-'));
  for (const word of ['Print at 100%', 'Fold in half', 'Chop', 'Unfold']) assert.ok(words.includes(word), word);
});

test('step 4 sends people to step 5 before it is cut off, and step 5 says how to finish', async () => {
  const captions = (design) => [...sheetSvg(design.outline).matchAll(/<g data-role="step"[^>]*>(.*?)<g transform/g)]
    .map(([, g]) => g.replace(/<\/tspan><tspan[^>]*>/g, ' ').replace(/<[^>]*>/g, ''));
  const house = tryCut(newDesign(), { type: 'shape', shape: 'house', edge: 'point', at: 50, height: 24 }).design;
  // A line right across: one part or the other goes. If the outside does, the chop is all there is to cut, and if the middle does, the hole is cut too.
  const line = { type: 'free', points: [[60, 0], [52, 30.02]] };
  const [across, inner] = ['outside', 'center'].map((falls) => tryCut(newDesign(), line, { falls }).design);
  const hole = tryCut(newDesign(), TO_CUT['with a hole to cut'], { strict: true }).design;
  for (const design of [house, across, inner, hole]) {
    const [, , , four, five] = captions(design);
    assert.match(four, /First read step 5, on the back\. Then cut off/);
    assert.match(five, /[Uu]nfold gently.*blank side is the good side/);
  }
  for (const design of [house, inner, hole]) assert.match(captions(design)[4], /Cut the other solid lines\. Shaded parts fall away/);
  // Here the chop is the only cut there is.
  assert.doesNotMatch(captions(across)[4], /other solid lines|shaded/i);
  assert.match(captions(across)[4], /No more lines to cut/);
});

test('the printed file itself folds and cuts into the flake on screen', async () => {
  const app = await openSheet([]);
  for (const seed of [3, 11, 20, 28, 35, 42, 49, 56, 63, 'hole']) {
    const design = seed === 'hole' ? holed() : randomDesign(seed);
    // Some of them without the steps.
    await app.put(sheetSvg(design.outline, { steps: seed % 20 !== 0 && seed !== 49 }));
    const format = seed === 11 || seed === 49 ? 'A4' : 'Letter';
    const sheet = readPdf(await app.pdf({ format }), SHEETS[format]);
    assert.equal(sheet.folds.length, 6);
    const paper = foldAndCut(sheet);
    const gaps = [compare(paper, flakeOnSheet(design)), compareWedge(paper, wedgeCuts(design))];
    assert.ok(Math.max(...gaps) <= 0.5, `seed ${seed}: ${gaps}`);
  }
});

test('all six steps have a drawing and a caption of at least 9 point, with the three notes', async () => {
  const app = await openSheet([SHAPE('house')]);
  await app.page.emulateMedia({ media: 'print' });
  const { steps, sizes, all } = await app.page.evaluate(() => ({
    steps: [...document.querySelectorAll('#sheet [data-role=step]')].map((g) => ({
      caption: [...g.querySelectorAll('[data-role=caption] tspan')].map((t) => t.textContent).join(' '),
      drawn: g.querySelectorAll('.art path').length,
    })),
    // In mm on the page, whatever a drawing is scaled by.
    sizes: [...document.querySelectorAll('#sheet text, #sheet tspan')].map((t) =>
      parseFloat(getComputedStyle(t).fontSize) * t.closest('text').getCTM().a / document.getElementById('sheet').getCTM().a),
    all: document.getElementById('sheet').textContent,
  }));
  assert.equal(steps.length, 6);
  for (const step of steps) assert.ok(step.drawn > 0 && step.caption.length > 15, step.caption);
  // A point is 0.3528 mm.
  for (const size of sizes) assert.ok(size / 0.3528 >= 9, `type of ${size / 0.3528} pt`);
  for (const note of ['Print at 100%, on one side', 'Fold on the lines, then cut', '12 layers are thick: a grown-up may need to help cut']) assert.ok(all.includes(note), note);
});

for (const [what, cut] of Object.entries(TO_CUT)) test(`nothing around the flake touches anything else, and none of it is on the flake, ${what}`, async () => {
  const app = await openSheet([cut]);
  await app.page.emulateMedia({ media: 'print' });
  const boxes = await stepBoxes(app.page);
  const flake = flakeOnSheet(app.design);
  for (const [i, { name, box, points }] of boxes.entries()) {
    const [x0, y0, x1, y1] = box;
    for (const p of points) assert.ok(!inside(p, [flake[0]]), `${name} is on the flake`);
    for (const other of boxes.slice(i + 1)) {
      if (name === other.name && name.endsWith('drawing')) continue;
      const [a0, b0, a1, b1] = other.box;
      const overlap = Math.min(Math.min(x1, a1) - Math.max(x0, a0), Math.min(y1, b1) - Math.max(y0, b0));
      assert.ok(overlap <= 0, `${name} and ${other.name} overlap by ${overlap}`);
    }
  }
});

for (const [what, cut] of Object.entries(TO_CUT)) test(`every step still faces the person, upright and unfolded, when it is needed, ${what}`, async () => {
  const app = await openSheet([cut]);
  await app.page.emulateMedia({ media: 'print' });
  const boxes = await stepBoxes(app.page);
  const needed = { 2: ['half', 'front'], 3: ['quarter', 'front'], 4: ['cone', 'front'], 5: ['cone', 'back'] };
  for (const [paperName, paper] of Object.entries(SHEETS)) {
    const stages = {};
    fold(readSvg(await app.page.innerHTML('#paper'), paper), stages);
    for (const [i, [stage, side]] of Object.entries(needed)) {
      const { part, map } = stages[stage][side];
      const own = boxes.filter(({ name }) => name.startsWith(`step ${i}`));
      assert.ok(own.length >= 3, `step ${i} has a title, a caption and a drawing`);
      for (const { name, points } of own) {
        for (const p of points) assert.ok(inside(p, [part]), `${paperName}: ${name} is not on the ${side} of the ${stage}`);
      }
      // The half and the quarter are not turned at all, so they read upright as they lie.
      if (stage !== 'cone') assert.ok([1, 0, 0, 1].every((v, k) => Math.abs(map[k] - v) < 1e-6), `step ${i} is turned`);
    }
    // On the front of the cone, held with its point up, the print leans by 15 degrees.
    const { map } = stages.cone.front;
    const lean = (Math.atan2(map[2], map[0]) * 180) / Math.PI + 45;
    assert.ok(Math.abs(lean + 15) < 0.01, `step 4 leans by ${lean}`);
  }
});

test('fold letters sit only where the paper is chopped off, whatever is cut', () => {
  for (let seed = 1; seed < 40; seed++) {
    const { letters, outer } = readSvg(sheetSvg(randomDesign(seed).outline));
    assert.equal(letters.length, 12);
    for (const { p } of letters) {
      for (let a = 0; a < 6.28; a += 0.4) {
        assert.ok(!inside([p[0] + 2.4 * Math.cos(a), p[1] + 1.35 + 2.4 * Math.sin(a)], [outer]), `letter at ${p}`);
      }
    }
  }
});

test('hatching stays on the flake, so the steps are printed on clean paper', () => {
  const { waste } = readSvg(sheetSvg(randomDesign(3).outline));
  for (const [x, y] of waste.flat()) assert.ok(Math.abs(x) * 0.5 + Math.abs(y) * Math.sqrt(0.75) < 86.61 && Math.abs(x) < 86.61, `${x}, ${y}`);
});

test('the uncut wedge prints as a plain hexagon', () => {
  const design = newDesign();
  assert.ok(compare(foldAndCut(readSvg(sheetSvg(design.outline))), flakeOnSheet(design)) < 0.01);
  assert.equal(unfold(design.outline).length, 1);
  assert.ok(!tryCut(design, { type: 'free', points: [[100, 0], [75, 43.3]] }).ok, 'the trim cannot be cut again');
});

test('every step drawing shows the real sheet at that stage, turned but never distorted', () => {
  for (const seed of [3, 11, 20, 28, 35, 'hole']) {
    const svg = sheetSvg((seed === 'hole' ? holed() : randomDesign(seed)).outline);
    // The drawings are of Letter, so on A4 only the paper's own edges may differ, by half of 297 less 279.4.
    for (const [name, paper, edge] of [['Letter', LETTER, 0.5], ['A4', A4, 9.4]]) {
      const sheet = readSvg(svg, paper);
      const stages = { flat: flatStage(sheet) };
      fold(sheet, stages);
      const drawings = readDrawings(svg);
      assert.deepEqual(drawings.map((d) => d.stage), ['flat', 'half', 'quarter', 'top third over', 'cone', 'chopped, from the back', 'flat']);
      // Each fold is shown where the line with its letter is.
      assert.deepEqual(drawings.map((d) => [...new Set(d.creases.map((c) => c.n))].join('')), ['A', 'B', 'C', 'C', '', '', '']);
      drawings.forEach((drawn, i) => {
        assert.ok(drawn.printed.length, `drawing ${i + 1} shows no pattern`);
        const turn = matchDrawing(drawn, stages[drawn.stage], edge);
        assert.notEqual(turn, null, `${name}, seed ${seed}: drawing ${i + 1} is not the sheet`);
        // Until it is a cone, the paper lies in the hand just as it is drawn.
        if (i < 4) assert.equal(turn, 0, `drawing ${i + 1} is turned`);
      });
    }
  }
});

test('asking to print leaves no listener or timer behind, whatever comes of it', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const page = { listeners: new Set(), timers: new Set() };
  const { setTimeout: set, clearTimeout: clear } = globalThis;
  const fakes = {
    addEventListener: (type, heard) => page.listeners.add(heard),
    removeEventListener: (type, heard) => page.listeners.delete(heard),
    setTimeout: (act, ms) => {
      const id = set(() => { page.timers.delete(id); act(); }, ms);
      page.timers.add(id);
      return id;
    },
    clearTimeout: (id) => { page.timers.delete(id); clear(id); },
  };
  const before = Object.fromEntries([...Object.keys(fakes), 'print'].map((name) => [name, globalThis[name]]));
  t.after(() => Object.assign(globalThis, before));
  Object.assign(globalThis, fakes);
  const left = () => [page.listeners.size, page.timers.size];

  globalThis.print = () => { for (const heard of [...page.listeners]) heard(); };
  assert.equal(await openPrint(), true);
  assert.deepEqual(left(), [0, 0], 'it opened');
  globalThis.print = () => {};
  const asked = openPrint();
  assert.deepEqual(left(), [1, 1]);
  t.mock.timers.tick(1500);
  assert.equal(await asked, false);
  assert.deepEqual(left(), [0, 0], 'nothing happened');
  globalThis.print = () => { throw new Error('blocked'); };
  assert.equal(await openPrint().catch(() => false), false);
  assert.deepEqual(left(), [0, 0], 'it was refused');
});

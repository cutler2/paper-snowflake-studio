// 32, 33: the printed page as text, with and without its steps.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { SHAPES } from '../src/config.js';
import { fromData } from '../src/design.js';
import { sheetSvg } from '../src/sheet.js';
import { provePaperMatches } from './designs.mjs';
import { randomMix } from './support.mjs';

// Designs with the SHA-256 of the sheet each one had before there was a choice of steps.
const SAVED = JSON.parse(await readFile(new URL('sheets.json', import.meta.url), 'utf8'));

test('32: with steps, saved designs print exactly the page they did before', () => {
  assert.equal(SAVED.length, 19);
  for (const [i, { sheet, design }] of SAVED.entries()) {
    const { outline } = fromData(design).design;
    assert.equal(createHash('sha256').update(sheetSvg(outline)).digest('hex'), sheet, `design ${i + 1}`);
    assert.equal(sheetSvg(outline, { steps: true }), sheetSvg(outline));
  }
});

test('32: pattern only is the same page with the six steps taken out, and nothing else', () => {
  for (const { design } of SAVED) {
    const { outline } = fromData(design).design;
    const page = sheetSvg(outline);
    const from = page.indexOf('<g data-role="step"');
    const steps = page.slice(from, -'</svg>'.length);
    assert.equal(steps.match(/<g data-role="step"/g).length, 6);
    assert.equal(steps.match(/<g/g).length, steps.match(/<\/g>/g).length);
    const pattern = sheetSvg(outline, { steps: false });
    assert.equal(pattern, `${page.slice(0, from)}</svg>`);
    for (const words of ['Print at 100%, on one side. Fold on the lines, then cut.', 'a grown-up may need to help cut']) assert.ok(pattern.includes(words));
    assert.equal(pattern.match(/data-role="fold-letter"/g).length, 12);
  }
});

test('11, 33: designs that mix shapes with cuts drawn by hand match paper, in both versions', (t) => {
  let worst = 0;
  let mixed = 0;
  const shapes = new Set();
  for (let seed = 1, made = 0; made < 120; seed++) {
    const design = randomMix(seed);
    if (new Set(design.cuts.map((cut) => cut.type)).size < 2) continue;
    made++;
    for (const cut of design.cuts) if (cut.type === 'shape') shapes.add(cut.shape);
    if (design.cuts.some(({ via }) => via)) mixed++;
    worst = Math.max(worst, provePaperMatches(design, `mix ${seed}`));
  }
  assert.ok(mixed >= 80, `${mixed} with a bend`);
  assert.equal(shapes.size, Object.keys(SHAPES).length);
  t.diagnostic(`${mixed} of 120 have a bend too, worst gap ${worst.toFixed(4)} mm`);
});

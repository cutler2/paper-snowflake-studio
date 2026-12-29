// Random strokes and what became of each in the version before lines were joined, which `old-strokes.json` holds. It was
// recorded with that version by `node test/old-strokes.mjs`, and must not be recorded again: it is what "as before" means.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { newDesign, tryCut } from '../src/rules.js';
import { cutStroke } from '../src/strokes.js';
import { acrossMiddle, randomStroke, smallStroke } from './drawing.mjs';
import { randomCut, randomDesign, seeded } from './support.mjs';

const FILE = fileURLToPath(new URL('old-strokes.json', import.meta.url));
const SCALES = [1.64, 2.5, 3.4, 3.8];
const STROKES = 2600;

/** The strokes, each with its flake, uncut or cut by rules that joining does not touch, and drawn on it open or folded. */
export function* strokes() {
  const random = seeded(510);
  // In two flakes a line splits the paper so that its smaller part stayed, which is no longer what a new line does.
  const asThen = (own, design) => tryCut(design, randomCut(own, design), { falls: 'outside' });
  const flakes = [newDesign(), ...Array.from({ length: 24 }, (_, i) => randomDesign(i, 25, [15, 16].includes(i) ? asThen : undefined))];
  for (let i = 0; i < STROKES; i++) {
    const draw = [smallStroke, randomStroke, smallStroke, acrossMiddle][i % 4];
    yield { design: i % 3 ? flakes[1 + (i % 24)] : flakes[0], stroke: draw(random), scale: SCALES[Math.floor(i / 4) % 4], how: { flat: i % 5 === 0 } };
  }
}

/** What became of a stroke, in a few letters: whether it can be cut, and a digest of the cut or the reason, to a thousandth of a mm. */
export function outcome({ ok, code, cut, falls, panel, notice }) {
  const rounded = JSON.stringify([code, cut, falls, panel, notice], (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 || 0 : v));
  return (ok ? '+' : '-') + createHash('sha1').update(rounded).digest('hex').slice(0, 7);
}

/** One for each stroke, or null for one that was refused for not reaching an edge. */
export const recorded = () => JSON.parse(readFileSync(FILE, 'utf8'));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const all = [...strokes()].map(({ design, stroke, scale, how }) => {
    const result = cutStroke(design, stroke, scale, how);
    return result.code === 'no-edge' ? null : outcome(result);
  });
  writeFileSync(FILE, `${JSON.stringify(all).replace(/(.{150,170}?,)/g, '$1\n')}\n`);
  console.log(`${all.length} strokes, ${all.filter((one) => one?.[0] === '+').length} cut, ${all.filter((one) => !one).length} not at an edge`);
}

// Seeded random designs, and the page's own geometry moved into the sheet's position.
import { loosen } from '../src/bends.js';
import { LIMITS, SHAPES } from '../src/config.js';
import { joinAt, nearestOnOutline, unfold } from '../src/geometry.js';
import { newDesign, tryCut } from '../src/rules.js';
import { score } from '../src/score.js';
import { SHEET_TURN } from '../src/sheet.js';
import { cutStroke } from '../src/strokes.js';
import { acrossMiddle, randomStroke, smallStroke } from './drawing.mjs';

export function seeded(seed) {
  let a = seed >>> 0; // mulberry32
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (random, list) => list[Math.floor(random() * list.length)];

/** The smallest size of a shape, 24 mm and the largest. */
export const sizesOf = (shape) => [SHAPES[shape].sizes[0], 24, SHAPES[shape].sizes[1]];

/** Any size of a shape, to a tenth of a mm, and as often as not one of its smaller ones. */
function anySize(random, shape) {
  const [smallest, largest] = SHAPES[shape].sizes;
  return Math.round((smallest + (largest - smallest) * random() * (random() < 0.5 ? 0.4 : 1)) * 10) / 10;
}

export function randomCut(random, { outline }) {
  if (random() < 0.35) {
    const shape = pick(random, Object.keys(SHAPES));
    return { type: 'shape', shape, edge: pick(random, ['point', 'valley']), at: LIMITS.centre + Math.round(random() * 100) / 2, height: anySize(random, shape) };
  }
  return randomLine(random, outline);
}

/** Start on an edge away from the centre, wander, and come back to an edge nearby. */
function randomLine(random, outline) {
  const corners = outline.map((v) => v.p);
  const onEdge = () => {
    for (;;) {
      const i = Math.floor(random() * corners.length);
      const t = random();
      const [a, b] = [corners[i], corners[(i + 1) % corners.length]];
      const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      if (Math.hypot(...p) > LIMITS.centre) return p;
    }
  };
  const start = onEdge();
  const reach = LIMITS.minOpening * (1 + 2 * random());
  const turn = random() * 2 * Math.PI;
  const end = nearestOnOutline([start[0] + reach * Math.cos(turn), start[1] + reach * Math.sin(turn)], outline).point;
  const points = [start];
  const corners2 = Math.floor(random() * Math.min(LIMITS.maxLines, 5));
  const inward = random() * 2 * Math.PI;
  for (let i = 1; i <= corners2; i++) {
    const t = i / (corners2 + 1);
    const out = (0.4 + 0.6 * random()) * reach;
    points.push([0, 1].map((k) => start[k] + (end[k] - start[k]) * t + out * [Math.cos(inward), Math.sin(inward)][k]));
  }
  return { type: 'free', points: [...points, end] };
}

/** One bend from edge to edge, its middle point pulled anywhere, often as far as it will go. */
function randomBend(random, outline) {
  const { points } = randomLine(random, outline);
  const [a, b] = [points[0], points.at(-1)].map((p) => joinAt(p, outline).p);
  const pull = random() * 2 * Math.PI;
  const far = random() * 2 * LIMITS.minOpening;
  const via = [(a[0] + b[0]) / 2 + far * Math.cos(pull), (a[1] + b[1]) / 2 + far * Math.sin(pull)];
  return { type: 'free', points: [a, b], via: [loosen({ a, b, via }, LIMITS.minRadius).via] };
}

const SCALES = [1.64, 2.5, 3.4, 3.8]; // the flake on screen, from the whole of it on a small phone to close up on a large one

/** One try by hand: a stroke on the open flake, or an exact Line or Curve as its dots would leave it. */
function drawByHand(random, design) {
  const kind = random();
  if (kind < 0.7) return cutStroke(design, randomStroke(random), pick(random, SCALES));
  const cut = (kind < 0.8 ? randomLine : randomBend)(random, design.outline);
  return tryCut(design, cut, { exact: true });
}

export const randomDrawing = (seed) => randomDesign(seed, 200, drawByHand);

/**
 * Many small strokes, for the hardest flakes there are. In every other design they overlap into frilly edges.
 * In the rest each one has to be a cut of its own.
 */
export const randomFrill = (seed) => randomDesign(seed, 150, (random, design) => {
  const result = cutStroke(design, smallStroke(random), 3.4);
  return result.ok && seed % 2 && score(result.design.outline).cuts <= design.cuts.length ? { ok: false } : result;
}, seed % 4 < 2 ? 12 : 25);

/** The same, but with a stroke right across the panels now and then, and bites that start in the middle. */
const drawHole = (random, design) => (random() < 0.5
  ? cutStroke(design, acrossMiddle(random), pick(random, SCALES))
  : drawByHand(random, design));
export const randomHole = (seed) => randomDesign(seed, 80, drawHole);

/** Shapes, and lines drawn by hand of every kind, in one design. */
export const randomMix = (seed) => randomDesign(seed, 200, (random, design) => (random() < 0.4
  ? placeCut(random, design)
  : drawByHand(random, design)));

const placeCut = (random, design) => tryCut(design, randomCut(random, design));

/** A design with up to the target number of cuts, or as many as fit in `tries` attempts. */
export function randomDesign(seed, tries = 60, attempt = placeCut, most = 8) {
  const random = seeded(seed);
  const target = random() < 0.4 ? most : 1 + Math.floor(random() * most);
  let design = newDesign();
  for (let i = 0; i < tries && design.cuts.length < target; i++) {
    const result = attempt(random, design);
    if (result.ok) design = result.design;
  }
  return design;
}

export const turned = (loops, degrees) => {
  const [c, s] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  return loops.map((loop) => loop.map(([x, y]) => [x * c - y * s, x * s + y * c]));
};

/** The flake shown on screen, turned to lie where the sheet prints it. */
export const flakeOnSheet = (design) => turned(unfold(design.outline), SHEET_TURN);

/** The cut lines of the folded wedge itself, taken straight from its labelled sides. */
export const wedgeCuts = ({ outline }) =>
  outline.flatMap(({ p, edge }, i) => (edge === 'cut' || edge === 'trim' ? [[p, outline[(i + 1) % outline.length].p]] : []));

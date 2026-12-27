// Seeded random designs, and the page's own geometry moved into the sheet's position.
import { DIFFICULTIES, SHAPES } from '../src/config.js';
import { nearestOnOutline, unfold } from '../src/geometry.js';
import { newDesign, tryCut } from '../src/rules.js';
import { SHEET_TURN } from '../src/sheet.js';

export const LEVELS = Object.keys(DIFFICULTIES);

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

function randomCut(random, { outline }, limits) {
  if (random() < 0.35) {
    return {
      type: 'shape', shape: pick(random, Object.keys(SHAPES)), edge: pick(random, ['point', 'valley']),
      at: limits.centre + Math.round(random() * 100) / 2, height: pick(random, limits.heights),
    };
  }
  // Start on an edge away from the centre, wander, and come back to an edge nearby.
  const corners = outline.map((v) => v.p);
  const onEdge = () => {
    for (;;) {
      const i = Math.floor(random() * corners.length);
      const t = random();
      const [a, b] = [corners[i], corners[(i + 1) % corners.length]];
      const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      if (Math.hypot(...p) > limits.centre) return p;
    }
  };
  const start = onEdge();
  const reach = limits.minOpening * (1 + 2 * random());
  const turn = random() * 2 * Math.PI;
  const end = nearestOnOutline([start[0] + reach * Math.cos(turn), start[1] + reach * Math.sin(turn)], outline).point;
  const points = [start];
  const corners2 = Math.floor(random() * Math.min(limits.maxLines, 5));
  const inward = random() * 2 * Math.PI;
  for (let i = 1; i <= corners2; i++) {
    const t = i / (corners2 + 1);
    const out = (0.4 + 0.6 * random()) * reach;
    points.push([0, 1].map((k) => start[k] + (end[k] - start[k]) * t + out * [Math.cos(inward), Math.sin(inward)][k]));
  }
  return { type: 'free', points: [...points, end] };
}

/** A design with up to the target number of cuts, or as many as fit in `tries` attempts. */
export function randomDesign(difficulty, seed, tries = 60) {
  const random = seeded(seed);
  const limits = DIFFICULTIES[difficulty];
  const target = random() < 0.4 ? limits.maxCuts : 1 + Math.floor(random() * limits.maxCuts);
  let design = newDesign(difficulty);
  for (let i = 0; i < tries && design.cuts.length < target; i++) {
    const result = tryCut(design, randomCut(random, design, limits));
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

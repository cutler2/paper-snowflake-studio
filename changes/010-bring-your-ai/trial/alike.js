// Trial only: how alike two flakes look, whichever pictures they were made from.
import { inPolygon } from '/home/user/paper-snowflake-studio/src/geometry.js';

const [RINGS, SLICES, FINE] = [10, 5, 3];

/** How much paper there is in each small part of the folded wedge, for a flake drawn at a standard size. */
export function lookOf(outline) {
  const line = outline.map(({ p }) => p);
  const far = Math.max(...line.map(([x, y]) => Math.hypot(x, y)));
  const angles = line.filter(([x, y]) => Math.hypot(x, y) > 1).map(([x, y]) => Math.atan2(y, x));
  const [low, high] = [Math.min(...angles), Math.max(...angles)];
  const look = [];
  for (let slice = 0; slice < SLICES; slice++) for (let ring = 0; ring < RINGS; ring++) {
    let paper = 0;
    for (let i = 0; i < FINE; i++) for (let j = 0; j < FINE; j++) {
      const out = far * Math.sqrt((ring + (i + 0.5) / FINE) / RINGS); // so that every part is as large
      const angle = low + (high - low) * ((slice + (j + 0.5) / FINE) / SLICES);
      if (inPolygon([out * Math.cos(angle), out * Math.sin(angle)], line)) paper++;
    }
    look.push(paper / FINE ** 2);
  }
  return look;
}
const mean = (a, b) => a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length;
const turned = (look) => Array.from({ length: SLICES }, (_, i) => look.slice((SLICES - 1 - i) * RINGS, (SLICES - i) * RINGS)).flat();
/** From 0, the same, to 1. A flake turned by a twelfth is the same flake. */
export const apart = (a, b) => Math.min(mean(a, b), mean(turned(a), b));

/**
 * How a picture stands in a flake: a "hole", paper at the "edge", or paper in a "window", with more of the flake beyond it.
 * `at` is a place inside the picture.
 */
export function placeOf({ paper, at }, outline) {
  if (!paper) return 'hole';
  const line = outline.map(({ p }) => p);
  const from = Math.hypot(...at);
  let left = false;
  for (let out = from; out < 100; out += 0.5) {
    const isPaper = inPolygon([(at[0] * out) / from, (at[1] * out) / from], line);
    if (left && isPaper) return 'window';
    left ||= !isPaper;
  }
  return 'edge';
}

/**
 * `a` and `b` are { look, shows }, where `shows` lists each picture with its place. Paper pictures are what a flake is
 * known by, so two with the same one in the same place are alike, whatever is round it. So are two with the same holes only.
 */
export function tooAlike(a, b) {
  const paper = a.shows.filter((one) => !one.endsWith('hole'));
  return paper.some((one) => b.shows.includes(one)) || a.shows.join() === b.shows.join() || apart(a.look, b.look) < 0.2;
}

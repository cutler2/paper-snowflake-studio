// The waiting shape, as plain data: a cut in the design format that slides along either kind of crease.
import { LIMITS, RADIUS } from './config.js';
import { VALLEY, distToLine, inPolygon, offFold, toPanel } from './geometry.js';
import { shapeLine, tryCut } from './rules.js';
import { foldPoint, panelOf } from './strokes.js';

const CLOSER = 2; // mm nearer another crease has to be before a dragged shape goes there, so that it does not flicker
const WAY = { point: [1, 0], valley: VALLEY };
const LENGTH = { point: RADIUS, valley: RADIUS * VALLEY[0] };
const other = (edge) => (edge === 'point' ? 'valley' : 'point');

/** The shape with something changed. It never leaves its crease at either end, though it may lie where it cannot be cut. */
function put(cut, change) {
  const next = { ...cut, ...change };
  return { ...next, at: Math.max(0, Math.min(LENGTH[next.edge] - next.height, next.at)) };
}

/** From a place on the open flake to the middle of the copy of the shape there, or no way at all if none is within `reach`. */
export function grip(cut, place, reach) {
  const p = foldPoint(place);
  const half = shapeLine(cut);
  if (!inPolygon(p, half) && distToLine(p, [...half, half[0]]) > reach) return [0, 0];
  const middle = toPanel(WAY[cut.edge].map((v) => v * (cut.at + cut.height / 2)), panelOf(place));
  return [0, 1].map((k) => middle[k] - place[k]);
}

/** Bring the middle of the shape as near to a place on the open flake as its creases allow. */
export function dragTo(cut, place) {
  const p = foldPoint(place);
  const edge = offFold(p, cut.edge) - offFold(p, other(cut.edge)) > CLOSER ? other(cut.edge) : cut.edge;
  return put(cut, { edge, at: p[0] * WAY[edge][0] + p[1] * WAY[edge][1] - cut.height / 2 });
}

/** Slide it outwards by so many mm. */
export const slide = (cut, by) => put(cut, { at: cut.at + by });
export const otherCrease = (cut) => put(cut, { edge: other(cut.edge) });

/** The next height on offer, `by` steps up, or undefined past the last. */
export const heightFrom = (height, by) => LIMITS.heights[LIMITS.heights.indexOf(height) + by];
/** Another height, with the middle in the same place. */
export const resize = (cut, height) => put(cut, { height, at: cut.at + (cut.height - height) / 2 });

const STEP = 0.5; // mm between the places tried
/** The same, but one that could be cut slides to the nearest place where it still can, if there is any. */
export function resizeToFit(design, cut, height) {
  const fits = (one) => tryCut(design, one, { quick: true }).ok;
  const next = resize(cut, height);
  if (fits(next) || !fits(cut)) return next;
  for (let by = STEP; by < RADIUS; by += STEP) {
    for (const way of [by, -by]) {
      const moved = slide(next, way);
      // Past either end of the crease it would only stay at the end.
      if (Math.abs(moved.at - next.at) > by - STEP && fits(moved)) return moved;
    }
  }
  return next;
}

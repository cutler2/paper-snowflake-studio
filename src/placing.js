// The waiting shape, as plain data: a cut in the design format that slides along either kind of crease.
import { RADIUS } from './config.js';
import { VALLEY, distToLine, inPolygon, offFold, toPanel } from './geometry.js';
import { shapeLine } from './rules.js';
import { foldPoint, panelOf } from './strokes.js';

const CLOSER = 2; // mm nearer another crease has to be before a dragged shape goes there, so that it does not flicker
const WAY = { point: [1, 0], valley: VALLEY };
const LENGTH = { point: RADIUS, valley: RADIUS * VALLEY[0] };
const other = (edge) => (edge === 'point' ? 'valley' : 'point');

/** The middle of a shape, on its fold. */
export const middleOf = ({ edge, at, height }) => WAY[edge].map((v) => v * (at + height / 2));

/**
 * The shape in another place. It never leaves its crease at either end, though it may lie where it cannot be cut. If
 * growing has taken it past an end, it goes no further past it, and comes back without a jump.
 */
function put(cut, { edge = cut.edge, at }) {
  const ends = [0, LENGTH[edge] - cut.height];
  const [low, high] = edge === cut.edge ? [Math.min(ends[0], cut.at), Math.max(ends[1], cut.at)] : ends;
  return { ...cut, edge, at: Math.max(low, Math.min(high, at)) };
}

/** From a place on the open flake to the middle of the copy of the shape there, or no way at all if none is within `reach`. */
export function grip(cut, place, reach) {
  const p = foldPoint(place);
  const half = shapeLine(cut);
  if (!inPolygon(p, half) && distToLine(p, [...half, half[0]]) > reach) return [0, 0];
  const middle = toPanel(middleOf(cut), panelOf(place));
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
export const otherCrease = (cut) => put(cut, { edge: other(cut.edge), at: cut.at });

/** Another height, with the middle in the same place, also where that takes it past an end of its crease. */
export const resize = (cut, height) => ({ ...cut, height, at: cut.at + (cut.height - height) / 2 });

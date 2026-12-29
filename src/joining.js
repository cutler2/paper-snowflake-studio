// Takes the loose ends of a line on to the paper's folds and edges, so that any line drawn by hand can be a cut.
import { JOIN, MERGE } from './config.js';
import { area, dist, nearestOnOutline, stretchesOnPaper } from './geometry.js';

const FOLDS = ['point', 'valley'];
const ITS_OWN = ['crosses', 'leaves', 'slit']; // reasons that a way on can give a line that had none of them

/**
 * The ways to take an end on: none if it is within `reach` of an edge, and otherwise straight to the nearest place on each
 * fold and on the nearest other edge, if the paper goes all the way there. Each is { side, to, far }.
 */
function waysOn(p, outline, reach) {
  const near = nearestOnOutline(p, outline);
  if (near.dist <= reach) return [{ side: outline[near.index].edge, to: null, far: 0 }];
  const nearest = {};
  outline.forEach((corner, i) => {
    const side = FOLDS.includes(corner.edge) ? corner.edge : 'edge';
    const { point: to, dist: far } = nearestOnOutline(p, [corner, outline[(i + 1) % outline.length]]);
    if (!(nearest[side]?.far <= far)) nearest[side] = { side, to, far };
  });
  return Object.values(nearest).filter(({ to, far }) => {
    const [run, more] = stretchesOnPaper([p, to], outline);
    return run && !more && dist(run.line[0], run.line.at(-1)) > far - MERGE;
  });
}

/** From one fold to the other, a line takes off the whole outside or middle, which few mean, so that counts as longer. */
const runsAcross = (a, b) => a.side !== b.side && FOLDS.includes(a.side) && FOLDS.includes(b.side);

/** How much of the way between the two folds a line spans, seen from the center: 1 from one fold to the other. */
const spanOf = (line) => {
  const turns = line.map(([x, y]) => Math.atan2(y, x));
  return (Math.max(...turns) - Math.min(...turns)) / (Math.PI / 6);
};
/** Whether a line spans so little that it is not taken for one right across while it can be cut any other way. */
export const isShort = (line) => spanOf(line) < JOIN.spans;

/** Whether a line that ends on edges runs from one fold to the other. */
export const isAcross = (points, outline) => {
  const [a, b] = [points[0], points.at(-1)].map((p) => ({ side: outline[nearestOnOutline(p, outline).index].edge }));
  return runsAcross(a, b);
};

/** Whether a cut would take more than half of the paper there is, which nobody means who has only drawn a line on it. */
export const takesMost = ({ removed }, outline) => Boolean(removed) && Math.abs(area(removed)) > Math.abs(area(outline.map(({ p }) => p))) / 2;

/**
 * Join both ends of a line, given as the places along it. `attempt(start, end)` tries it with a place added before it and after it, or null for none.
 * Returns { result, start, end } for the shortest way that can be cut and leaves half of the paper, or that can be cut, or for the shortest there is, or null if an end is
 * not on the paper.
 */
export function joinEnds(points, outline, reach, attempt) {
  const [starts, ends] = [points[0], points.at(-1)].map((p) => waysOn(p, outline, reach));
  const short = isShort(points);
  const ways = starts.flatMap((a) => ends.map((b) => {
    const across = runsAcross(a, b);
    return { start: a.to, end: b.to, last: across && short, cost: (a.far + b.far) * (across ? JOIN.across : 1) };
  })).sort((a, b) => a.last - b.last || a.cost - b.cost);
  let [shortest, large] = [null, null];
  for (const { start, end } of ways) {
    const result = attempt(start, end);
    if (result.ok && !takesMost(result, outline)) return { result, start, end };
    if (result.ok) {
      large ??= { result, start, end };
      continue;
    }
    // Whoever drew the line is not to blame for what only the way on did wrong, if another way fails for a reason of their own.
    if (!shortest || (ITS_OWN.includes(shortest.result.code) && !ITS_OWN.includes(result.code))) shortest = { result, start, end };
  }
  return large ?? shortest;
}

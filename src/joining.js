// Takes the loose ends of a line on to the paper's folds and edges, so that any line drawn by hand can be a cut.
import { JOIN, MERGE } from './config.js';
import { dist, nearestOnOutline, stretchesOnPaper } from './geometry.js';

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

/** Whether a line that ends on edges runs from one fold to the other. */
export const isAcross = (points, outline) => {
  const [a, b] = [points[0], points.at(-1)].map((p) => ({ side: outline[nearestOnOutline(p, outline).index].edge }));
  return runsAcross(a, b);
};

/**
 * Join both ends of a line. `attempt(start, end)` tries it with a place added before it and after it, or null for none.
 * Returns { result, start, end } for the shortest way that can be cut, or for the shortest there is, or null if an end is
 * not on the paper.
 */
export function joinEnds(points, outline, reach, attempt) {
  const [starts, ends] = [points[0], points.at(-1)].map((p) => waysOn(p, outline, reach));
  const ways = starts.flatMap((a) => ends.map((b) => ({ start: a.to, end: b.to, cost: (a.far + b.far) * (runsAcross(a, b) ? JOIN.across : 1) })))
    .sort((a, b) => a.cost - b.cost);
  let shortest = null;
  for (const { start, end } of ways) {
    const result = attempt(start, end);
    if (result.ok) return { result, start, end };
    // Whoever drew the line is not to blame for what only the way on did wrong, if another way fails for a reason of their own.
    if (!shortest || (ITS_OWN.includes(shortest.result.code) && !ITS_OWN.includes(result.code))) shortest = { result, start, end };
  }
  return shortest;
}

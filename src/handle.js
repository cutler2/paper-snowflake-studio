// The handle that resizes the waiting shape: where it goes, which touches it takes, and what size a finger asks for.
// Places are in points in the drawing area, with y down. `at` says how the flake lies there: { toArea, size, whole,
// half, covers }, where `whole` is whether all of it is in view, `half` whether it is folded, so that half a shape shows, and
// `covers` the round buttons over the paper, as { place, r }.
import { dist, toPanel } from './geometry.js';
import { middleOf } from './placing.js';
import { shapeLine } from './rules.js';

const OUT = 14; // from the corner of the frame, both ways
const TOUCH = 22; // half its touch area
const NEAR_MISS = 36; // how far from its middle a touch outside the frame still takes it
const CORNERS = [[1, 1], [1, -1], [-1, -1], [-1, 1]]; // the lower right first, and then round

/** The other panel that a copy of a shape reaches into. */
const besides = (panel, edge) => (panel + ((panel % 2 === 0) === (edge === 'valley') ? 1 : 11)) % 12;
const middleAt = (cut, copy, { toArea }) => toArea(toPanel(middleOf(cut), copy));

/** The smallest upright box round one copy of a shape: [left, top, right, bottom]. */
function frameOf(cut, copy, { toArea, half }) {
  const line = shapeLine(cut);
  const seen = (half ? [copy] : [copy, besides(copy, cut.edge)]).flatMap((panel) => line.map((p) => toArea(toPanel(p, panel))));
  const [xs, ys] = [0, 1].map((k) => seen.map((p) => p[k]));
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
const cornerOf = ([left, top, right, bottom], [x, y]) => [x > 0 ? right : left, y > 0 ? bottom : top];

/** Where the handle is, the frame, and its corner there, for a shape whose `copy` has the handle at this `corner`. */
export function handleOf(cut, { copy, corner }, at) {
  const frame = frameOf(cut, copy, at);
  const from = cornerOf(frame, corner);
  return { frame, from, place: from.map((v, k) => v + OUT * corner[k]) };
}

/**
 * Which copy of a shape has the handle, and at which corner: { copy, corner }. It is the copy nearest the middle of the
 * view, or the top if the whole flake shows. `now` wins a tie. If the handle has no room there, it is the next one that has.
 */
export function chooseHandle(cut, at, now = 0) {
  const { size, whole, half, covers = [] } = at;
  const off = (copy) => {
    const middle = middleAt(cut, copy, at);
    return whole ? middle[1] : dist(middle, size.map((v) => v / 2));
  };
  const nearest = (copies) => copies.reduce((best, n) => (off(n) < off(best) - 1e-6 ? n : best));
  const copies = half ? [0] : [now, ...Array.from({ length: 12 }, (_, n) => n).filter((n) => n !== now)];
  // Folded, the paper lies on one side of the fold only.
  const inwards = cut.edge === 'point' ? -1 : 1;
  const corners = half ? [...CORNERS].sort((a, b) => inwards * (b[0] - a[0])) : CORNERS;
  const isFree = (copy, corner) => {
    const { place } = handleOf(cut, { copy, corner }, at);
    return covers.every((one) => dist(place, one.place) >= TOUCH + one.r);
  };
  const isClear = (copy, corner) => handleOf(cut, { copy, corner }, at).place.every((v, k) => v >= TOUCH && v <= size[k] - TOUCH) && isFree(copy, corner);
  const first = nearest(copies);
  for (let left = copies; left.length;) {
    const copy = nearest(left);
    const corner = corners.find((one) => isClear(copy, one));
    if (corner) return { copy, corner };
    left = left.filter((n) => n !== copy);
  }
  return { copy: first, corner: corners.find((one) => isFree(first, one)) ?? corners[0] };
}

/** Whether a touch is for the handle, and not for the shape. */
export function isOnHandle(touch, { frame: [left, top, right, bottom], place }) {
  const inside = touch[0] >= left - 1 && touch[0] <= right + 1 && touch[1] >= top - 1 && touch[1] <= bottom + 1;
  return dist(touch, place) <= (inside ? TOUCH : NEAR_MISS);
}

/** The size in mm that puts the handle nearest to a place, as the corner moves straight away from the middle. It may be no size the shape can have. */
export function sizeFor(cut, { copy, corner }, at, place) {
  const middle = middleAt(cut, copy, at);
  const each = cornerOf(frameOf(cut, copy, at), corner).map((v, k) => (v - middle[k]) / cut.height); // for each mm of size
  const [x, y] = place.map((v, k) => v - OUT * corner[k] - middle[k]);
  return (x * each[0] + y * each[1]) / (each[0] ** 2 + each[1] ** 2);
}

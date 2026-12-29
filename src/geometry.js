// The folded wedge as one closed outline, and what cutting and unfolding do to it.
// Coordinates are mm, y up, centre of the flake at the origin. The point edge lies along
// angle 0 and the valley edge along 30 degrees.
//
// An outline is an array of { p: [x, y], edge } running anticlockwise, where `edge` labels the side
// from this corner to the next: 'point', 'valley', 'trim' or 'cut'. It starts at the centre or, once
// that is cut away, where the centre hole meets the point edge. The hole's own sides then come last.
import { MERGE, ON_EDGE, RADIUS } from './config.js';

const DEG = Math.PI / 180;
export const VALLEY = [Math.cos(30 * DEG), Math.sin(30 * DEG)];
const isFold = (edge) => edge === 'point' || edge === 'valley';

export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];

export function freshOutline() {
  const inner = RADIUS * VALLEY[0];
  return [
    { p: [0, 0], edge: 'point' },
    { p: [RADIUS, 0], edge: 'trim' },
    { p: [inner * VALLEY[0], inner * VALLEY[1]], edge: 'valley' },
  ];
}

export const area = (pts) =>
  pts.reduce((sum, p, i) => sum + cross(p, pts[(i + 1) % pts.length]), 0) / 2;

// Most of the time in judging a line goes on finding what is nearest, so what follows is written to be quick: it makes no
// lists, and as Math.hypot is slow, it compares squares. Only two that differ by no more than rounding are measured.
const ROUNDING = 1 + 1e-12;
/** Whether [x, y] is shorter than [u, v], whose square is `least`. */
export function isShorter(x, y, u, v, least) {
  const square = x * x + y * y;
  return square * ROUNDING < least || (square <= least * ROUNDING && Math.hypot(x, y) < Math.hypot(u, v));
}

/** How far along a segment the place nearest to p is. */
function nearestAlong(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  return len2 ? Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2)) : 0;
}

function nearestOnSegment(p, a, b) {
  const t = nearestAlong(p, a, b);
  const point = lerp(a, b, t);
  return { point, t, dist: dist(p, point) };
}

/** Nearest place on the outline: { point, dist, index, t }. */
export function nearestOnOutline(p, outline) {
  let [u, v, least] = [Infinity, Infinity, Infinity];
  let best = null;
  for (let index = 0; index < outline.length; index++) {
    const a = outline[index].p;
    const b = outline[index + 1 === outline.length ? 0 : index + 1].p;
    const t = nearestAlong(p, a, b);
    const x = p[0] - (a[0] + (b[0] - a[0]) * t);
    const y = p[1] - (a[1] + (b[1] - a[1]) * t);
    if (!isShorter(x, y, u, v, least)) continue;
    u = x;
    v = y;
    least = x * x + y * y;
    best = { a, b, t, index };
  }
  const { a, b, t, index } = best;
  return { point: lerp(a, b, t), t, dist: Math.hypot(u, v), index };
}

/** Where a cut that ends near `p` joins the outline: { p, index, t, dist }, with any corner within MERGE taking it. */
export function joinAt(p, outline) {
  const near = nearestOnOutline(p, outline);
  const next = (near.index + 1) % outline.length;
  for (const index of [near.index, next]) {
    if (dist(near.point, outline[index].p) < MERGE) return { index, t: 0, p: outline[index].p, dist: near.dist };
  }
  return { index: near.index, t: near.t, p: near.point, dist: near.dist };
}

/** How far a line can go on straight, from its first point away from its second, before an edge: that place, or null. */
export function straightToEdge([from, next], outline) {
  const away = sub(from, next);
  const far = lerp(from, [from[0] + away[0], from[1] + away[1]], 300 / Math.hypot(...away));
  const stops = outline.map(({ p }, i) => meet(from, far, p, outline[(i + 1) % outline.length].p)).filter((t) => t !== null);
  return stops.length ? lerp(from, far, Math.min(...stops)) : null;
}

export function distToLine(p, line) {
  let [u, v, least] = [Infinity, Infinity, Infinity];
  for (let i = 0; i + 1 < line.length; i++) {
    const a = line[i];
    const b = line[i + 1];
    const t = nearestAlong(p, a, b);
    const x = p[0] - (a[0] + (b[0] - a[0]) * t);
    const y = p[1] - (a[1] + (b[1] - a[1]) * t);
    if (!isShorter(x, y, u, v, least)) continue;
    u = x;
    v = y;
    least = x * x + y * y;
  }
  return Math.hypot(u, v);
}

export function inPolygon(p, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [a, b] = [pts[i], pts[j]];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) {
      inside = !inside;
    }
  }
  return inside;
}

/** Where segment ab meets segment cd, as a fraction along ab, or null. */
function meet(a, b, c, d) {
  const rx = b[0] - a[0];
  const ry = b[1] - a[1];
  const sx = d[0] - c[0];
  const sy = d[1] - c[1];
  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < 1e-12) return null;
  const x = c[0] - a[0];
  const y = c[1] - a[1];
  const slack = 1e-9;
  const t = (x * sy - y * sx) / denom;
  if (!(t >= -slack && t <= 1 + slack)) return null;
  const u = (x * ry - y * rx) / denom;
  return u >= -slack && u <= 1 + slack ? Math.min(1, Math.max(0, t)) : null;
}

/** Whether a line from a to b goes back along itself to c, which would cut nothing but a slit with no width. */
function turnsBack(a, b, c) {
  const back = (a[0] - b[0]) * (c[0] - b[0]) + (a[1] - b[1]) * (c[1] - b[1]) > 0;
  if (!back || Math.min(dist(a, b), dist(b, c)) < MERGE) return false;
  return Math.min(nearestOnSegment(c, a, b).dist, nearestOnSegment(a, b, c).dist) < MERGE;
}

/** Where a line first crosses itself or turns back along itself, or null. */
export function selfCrossing(line) {
  for (let i = 0; i + 1 < line.length; i++) {
    if (i + 2 < line.length && turnsBack(line[i], line[i + 1], line[i + 2])) return line[i + 1];
    for (let j = i + 2; j + 1 < line.length; j++) {
      const t = meet(line[i], line[i + 1], line[j], line[j + 1]);
      if (t !== null) return lerp(line[i], line[i + 1], t);
    }
  }
  return null;
}

export const mergeClose = (line) => {
  const out = line.filter((p, i) => i === 0 || dist(p, line[i - 1]) >= 1e-9);
  const kept = [];
  for (const p of out) if (!kept.length || dist(p, kept[kept.length - 1]) >= MERGE) kept.push(p);
  // Never let merging move the last point.
  if (kept.length > 1) kept[kept.length - 1] = out[out.length - 1];
  return kept;
};

/**
 * The stretches of a line that lie on the paper, split wherever the line meets an edge.
 * Each is { line, from, to, start, end }: `from` and `to` say whether that end lies on an edge, and
 * `start` and `end` where it is on the line, counted in corners, such as 2.5.
 */
export function stretchesOnPaper(line, outline) {
  const poly = outline.map((v) => v.p);
  const runs = [];
  let run = null;
  const close = (to) => {
    if (run && run.line.length > 1) runs.push({ ...run, to });
    run = null;
  };
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]];
    const stops = [];
    for (let k = 0; k < poly.length; k++) {
      const t = meet(a, b, poly[k], poly[(k + 1) % poly.length]);
      if (t !== null) stops.push(t);
    }
    stops.sort((x, y) => x - y);
    const len = dist(a, b);
    let at = 0;
    for (const t of [...stops, null]) {
      const end = t ?? 1;
      if ((end - at) * len > ON_EDGE) {
        const inside = inPolygon(lerp(a, b, (at + end) / 2), poly);
        if (inside) {
          run ??= { line: [lerp(a, b, at)], from: at > 0 || stops[0] === 0, start: i + at };
          run.line.push(lerp(a, b, end));
          run.end = i + end;
        } else close(true);
      }
      if (t !== null) {
        close(true);
        at = t;
      }
    }
  }
  close(false);
  return runs;
}

/** Douglas-Peucker: drop corners that matter less than `tolerance`. */
export function simplify(line, tolerance) {
  if (line.length < 3) return line;
  let far = 0;
  let index = 0;
  const ends = [line[0], line[line.length - 1]];
  for (let i = 1; i < line.length - 1; i++) {
    const d = distToLine(line[i], ends);
    if (d > far) [far, index] = [d, i];
  }
  if (far <= tolerance) return ends;
  return [...simplify(line.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(line.slice(index), tolerance)];
}

/** Whether a piece has some of both folds, so that it opens into one that goes all the way round. */
export const goesRound = (outline) => ['point', 'valley'].every((side) => outline.some(({ edge }) => edge === side));

/** Whether the centre has been cut away. */
export const hasHole = (outline) => outline.at(-1).edge !== 'valley';

/** Turn an outline that goes round so that it starts in the middle: the one place where the point fold follows the valley. */
export function fromMiddle(outline) {
  const foldBefore = (i) => {
    let k = i;
    do k = (k + outline.length - 1) % outline.length; while (!isFold(outline[k].edge));
    return outline[k].edge;
  };
  const start = outline.findIndex(({ edge }, i) => edge === 'point' && foldBefore(i) === 'valley');
  return [...outline.slice(start), ...outline.slice(0, start)];
}

/**
 * Cut the outline along a line whose two ends lie on it. Returns the two pieces, each { p, whole }:
 * `p` has its corners, and `whole` is it as an outline, or null if it does not go round and so cannot
 * be a flake. If both go round, the first is the middle one.
 */
export function split(outline, line) {
  let a = joinAt(line[0], outline);
  let b = joinAt(line[line.length - 1], outline);
  let middle = line.slice(1, -1);
  if (a.index > b.index || (a.index === b.index && a.t > b.t)) {
    [a, b] = [b, a];
    middle = middle.reverse();
  }
  const corner = (p, edge) => ({ p, edge });
  const cutForward = [a.p, ...middle].map((p) => corner(p, 'cut'));
  const cutBack = [b.p, ...[...middle].reverse()].map((p) => corner(p, 'cut'));
  // One piece goes from the start of the outline to a, along the cut to b, and on round. The other is the rest.
  return [
    [...outline.slice(0, a.index + 1), ...cutForward, corner(b.p, outline[b.index].edge), ...outline.slice(b.index + 1)],
    [corner(a.p, outline[a.index].edge), ...outline.slice(a.index + 1, b.index + 1), ...cutBack],
  ].map(dropEmptySides).map((piece) => ({ p: piece.map((v) => v.p), whole: goesRound(piece) ? fromMiddle(piece) : null }));
}

const dropEmptySides = (outline) =>
  outline.filter((v, i) => dist(v.p, outline[(i + 1) % outline.length].p) > 1e-9);

/** Runs of cut and trim sides, each from fold to fold. */
export function openEdges(outline) {
  const chains = [];
  let chain = null;
  outline.forEach((v, i) => {
    const next = outline[(i + 1) % outline.length];
    if (isFold(v.edge)) {
      chain = null;
      return;
    }
    if (!chain) chains.push((chain = { line: [v.p] }));
    chain.line.push(next.p);
  });
  return chains.map(({ line }) => line);
}

export const offFold = (p, side) => Math.abs(side === 'point' ? p[1] : cross(p, VALLEY));
export const sideOf = (p) => (offFold(p, 'point') < offFold(p, 'valley') ? 'point' : 'valley');

const INSIDE = 1e-10; // mm. So near a fold that a line there still meets it
/** A place between the two folds: where it is, or the nearest place just inside them. */
export function betweenFolds(p) {
  // The valley is the point fold mirrored, so both sides are measured as if along x.
  const swap = ([x, y]) => [x * VALLEY[0] + y * VALLEY[1], x * VALLEY[1] - y * VALLEY[0]];
  const mirrored = swap(p);
  if (Math.min(p[1], mirrored[1]) >= INSIDE) return p;
  const inside = ([x]) => [Math.max(x, 4 * INSIDE), INSIDE]; // at the center too, it has to be between them
  const [point, valley] = [inside(p), swap(inside(mirrored))];
  return dist(p, point) <= dist(p, valley) ? point : valley;
}

/** A place where the paper touches a fold at a single point, which would hold by nothing. */
export function pinch(outline) {
  for (const line of openEdges(outline)) {
    for (const p of line.slice(1, -1)) {
      if (Math.min(offFold(p, 'point'), offFold(p, 'valley')) < 0.001) return p;
    }
  }
  return null;
}

export const turn = ([x, y], sixths, flip) => {
  const c = Math.cos(sixths * 60 * DEG);
  const s = Math.sin(sixths * 60 * DEG);
  const yy = flip ? -y : y;
  return [x * c - yy * s, x * s + yy * c];
};

/** The open flake's 12 panels are counted anticlockwise from the point crease. Odd ones are mirrored. */
const sixthOf = (panel) => Math.ceil(panel / 2);

/** Where a place on the folded wedge lies in one panel of the open flake. */
export const toPanel = (p, panel) => turn(p, sixthOf(panel), panel % 2 === 1);

/** The way back, for a place on that panel. A place beside the panel lands beside the wedge. */
export function fromPanel(p, panel) {
  const [x, y] = turn(p, -sixthOf(panel), false);
  return [x, panel % 2 ? -y : y];
}

/**
 * Unfold: copy every open edge into the 12 sections and join them where they meet on a fold.
 * Returns closed outlines, the outside of the flake first (anticlockwise), then the holes (clockwise).
 */
export function unfold(outline) {
  // Section (k, flip) is the wedge, mirrored if flip, turned by k sixths. The two sections either
  // side of a point fold share k; at a valley fold, k unflipped meets k + 1 flipped.
  const chains = openEdges(outline).map((line) => ({ line, sides: [sideOf(line[0]), sideOf(line[line.length - 1])] }));
  const loops = [];
  for (const { line, sides } of chains) {
    const seen = new Set();
    for (let k = 0; k < 6; k++) {
      for (const flip of [false, true]) {
        if (seen.has(`${k}${flip}`)) continue;
        const loop = [];
        let [at, mirrored, forward] = [k, flip, true];
        while (!seen.has(`${at}${mirrored}`)) {
          seen.add(`${at}${mirrored}`);
          const walk = forward ? line : [...line].reverse();
          loop.push(...walk.slice(0, -1).map((p) => turn(p, at, mirrored)));
          if (sides[forward ? 1 : 0] === 'valley') at = (at + (mirrored ? 5 : 1)) % 6;
          mirrored = !mirrored;
          forward = !forward;
        }
        loops.push(loop);
      }
    }
  }
  loops.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
  return loops.map((loop, i) => (area(loop) > 0 === (i === 0) ? loop : loop.reverse()));
}

/** Turn mm geometry into SVG path data, y down, rotated anticlockwise by `degrees`. */
export function pathData(loops, degrees = 0, closed = true) {
  const c = Math.cos(degrees * DEG);
  const s = Math.sin(degrees * DEG);
  const n = (v) => String(Math.round(v * 1000) / 1000 || 0);
  return loops
    .map((loop) => 'M' + loop.map(([x, y]) => `${n(x * c - y * s)} ${n(-(x * s + y * c))}`).join('L') + (closed ? 'Z' : ''))
    .join('');
}

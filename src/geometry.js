// The folded wedge as one closed outline, and what cutting and unfolding do to it.
// Coordinates are mm, y up, centre of the flake at the origin. The point edge lies along
// angle 0 and the valley edge along 30 degrees.
//
// An outline is an array of { p: [x, y], edge } running anticlockwise from the centre, where
// `edge` labels the side from this corner to the next: 'point', 'valley', 'trim' or 'cut'.
import { MERGE, ON_EDGE, RADIUS } from './config.js';

const DEG = Math.PI / 180;
export const VALLEY = [Math.cos(30 * DEG), Math.sin(30 * DEG)];
const isFold = (edge) => edge === 'point' || edge === 'valley';

export const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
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

function nearestOnSegment(p, a, b) {
  const d = sub(b, a);
  const len2 = d[0] * d[0] + d[1] * d[1];
  const t = len2 ? Math.min(1, Math.max(0, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]) / len2)) : 0;
  const point = lerp(a, b, t);
  return { point, t, dist: dist(p, point) };
}

/** Nearest place on the outline: { point, dist, index, t }. */
export function nearestOnOutline(p, outline) {
  let best = { dist: Infinity };
  outline.forEach(({ p: a }, index) => {
    const near = nearestOnSegment(p, a, outline[(index + 1) % outline.length].p);
    if (near.dist < best.dist) best = { ...near, index };
  });
  return best;
}

/** How far a line can go on straight, from its first point away from its second, before an edge: that place, or null. */
export function straightToEdge([from, next], outline) {
  const away = sub(from, next);
  const far = lerp(from, [from[0] + away[0], from[1] + away[1]], 300 / Math.hypot(...away));
  const stops = outline.map(({ p }, i) => meet(from, far, p, outline[(i + 1) % outline.length].p)).filter((t) => t !== null);
  return stops.length ? lerp(from, far, Math.min(...stops)) : null;
}

export const distToLine = (p, line) => {
  let best = Infinity;
  for (let i = 0; i + 1 < line.length; i++) best = Math.min(best, nearestOnSegment(p, line[i], line[i + 1]).dist);
  return best;
};

function inPolygon(p, pts) {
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
  const r = sub(b, a);
  const s = sub(d, c);
  const denom = cross(r, s);
  if (Math.abs(denom) < 1e-12) return null;
  const t = cross(sub(c, a), s) / denom;
  const u = cross(sub(c, a), r) / denom;
  const slack = 1e-9;
  return t >= -slack && t <= 1 + slack && u >= -slack && u <= 1 + slack ? Math.min(1, Math.max(0, t)) : null;
}

/** Where a line first crosses itself, or null. */
export function selfCrossing(line) {
  for (let i = 0; i + 1 < line.length; i++) {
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
 * Each is { line, from, to }: `from` and `to` say whether that end lies on an edge.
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
          run ??= { line: [lerp(a, b, at)], from: at > 0 || stops[0] === 0 };
          run.line.push(lerp(a, b, end));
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

/**
 * Simplify to at most `max` straight lines, choosing the corners that keep the line closest to the
 * one drawn. `tolerance` is how much wobble to ignore first.
 */
export function simplifyTo(line, max, tolerance) {
  const loose = tolerance ? simplify(line, tolerance) : line;
  if (loose.length - 1 <= max) return loose;

  let pts = line;
  for (let t = 0.1; pts.length > 60; t *= 1.3) pts = simplify(line, t);
  const last = pts.length - 1;
  const stray = pts.map((a, i) =>
    pts.map((b, j) => (j > i ? Math.max(0, ...pts.slice(i + 1, j).map((p) => distToLine(p, [a, b]))) : Infinity)));
  // best[j] is the least stray of any path to corner j with the lines used so far.
  let best = stray[0];
  const from = [];
  for (let lines = 2; lines <= max; lines++) {
    const step = pts.map((_, j) => {
      let choice = { stray: best[j], i: null };
      for (let i = 1; i < j; i++) {
        const s = Math.max(best[i], stray[i][j]);
        if (s < choice.stray) choice = { stray: s, i };
      }
      return choice;
    });
    from.push(step.map((c) => c.i));
    best = step.map((c) => c.stray);
  }
  const corners = [pts[last]];
  let j = last;
  for (const step of from.reverse()) {
    if (step[j] === null) continue;
    j = step[j];
    corners.unshift(pts[j]);
  }
  return [pts[0], ...corners];
}

/**
 * Cut the outline along a line whose two ends lie on it.
 * Returns { kept, removed }: `kept` is an outline that still starts at the centre.
 */
export function split(outline, line) {
  const place = (p) => {
    const near = nearestOnOutline(p, outline);
    const next = (near.index + 1) % outline.length;
    if (dist(near.point, outline[near.index].p) < MERGE) return { index: near.index, t: 0, p: outline[near.index].p };
    if (dist(near.point, outline[next].p) < MERGE) return { index: next, t: 0, p: outline[next].p };
    return { index: near.index, t: near.t, p: near.point };
  };
  let a = place(line[0]);
  let b = place(line[line.length - 1]);
  let middle = line.slice(1, -1);
  if (a.index > b.index || (a.index === b.index && a.t > b.t)) {
    [a, b] = [b, a];
    middle = middle.reverse();
  }
  const corner = (p, edge) => ({ p, edge });
  const cutForward = [a.p, ...middle].map((p) => corner(p, 'cut'));
  const cutBack = [b.p, ...[...middle].reverse()].map((p) => corner(p, 'cut'));
  // The outline from the centre to a, along the cut to b, and on round to the centre.
  const kept = [...outline.slice(0, a.index + 1), ...cutForward, corner(b.p, outline[b.index].edge), ...outline.slice(b.index + 1)];
  const removed = [corner(a.p, outline[a.index].edge), ...outline.slice(a.index + 1, b.index + 1), ...cutBack];
  return { kept: dropEmptySides(kept), removed: dropEmptySides(removed).map((v) => v.p) };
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

const offFold = (p, side) => Math.abs(side === 'point' ? p[1] : cross(p, VALLEY));
const sideOf = (p) => (offFold(p, 'point') < offFold(p, 'valley') ? 'point' : 'valley');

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

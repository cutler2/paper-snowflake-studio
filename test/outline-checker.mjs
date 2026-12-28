// A second opinion on the outlines of the shapes, from their plain points alone. It shares nothing with src/.
import { fill } from './raster.mjs';

const CELL = 0.25;
const CLOSER = 4; // widths are measured on an outline this many times as large, where the grid is finer
const SOFT = 20; // degrees. A larger turn is a corner between two parts, and a smaller one is within a bend
const LONGER = 2.5; // a piece this many times as long as the shortest beside it in a bend is a straight line

const along = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const turnAt = (a, b, c) => {
  const turn = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]);
  return (Math.atan2(Math.sin(turn), Math.cos(turn)) * 180) / Math.PI;
};

/** What scissors have to follow on half an outline: { parts, radius }, its lines and bends together and its tightest radius. */
export function followed(half) {
  const lengths = half.slice(1).map((p, i) => along(half[i], p));
  const turns = half.map((p, i) => (i && i < half.length - 1 ? turnAt(half[i - 1], p, half[i + 1]) : 0));
  let [parts, radius, way] = [1, Infinity, 0]; // `way` is which way the part we are on bends, if it does
  for (let i = 1; i < half.length - 1; i++) {
    const [before, after] = [lengths[i - 1], lengths[i]];
    const soft = Math.abs(turns[i]) <= SOFT;
    const isLine = Math.max(before, after) > LONGER * Math.min(before, after);
    const side = Math.sign(turns[i]);
    if (!soft || isLine || (way && side !== way)) {
      parts++;
      way = 0;
    }
    if (soft && !isLine) {
      way = side;
      radius = Math.min(radius, (before + after) / 2 / ((Math.abs(turns[i]) * Math.PI) / 180));
    }
  }
  return { parts, radius };
}

/** The whole outline from its half, as [out, up]. */
export const whole = (half) => [...half, ...half.slice(1, -1).map(([up, out]) => [up, -out]).reverse()].map(([up, out]) => [out, up]);

/** Every cell within `by` mm of one where `on` is true. */
function grown({ w, h }, on, by) {
  const reach = Math.ceil(by / CELL);
  const near = [];
  for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) if (Math.hypot(i, j) * CELL <= by) near.push([i, j]);
  const out = new Uint8Array(w * h);
  for (let c = 0; c < w * h; c++) {
    if (!on(c)) continue;
    out[c] = 1;
    if (on(c - 1) && on(c + 1) && on(c - w) && on(c + w)) continue; // only the outermost cells reach any further
    const [x, y] = [c % w, Math.floor(c / w)];
    for (const [i, j] of near) if (x + i >= 0 && x + i < w && y + j >= 0 && y + j < h) out[c + j * w + i] = 1;
  }
  return out;
}

/** The separate pieces of the cells where `on` is true, each as a list of cells. */
function pieces({ w, h }, on) {
  const seen = new Uint8Array(w * h);
  const found = [];
  for (let c = 0; c < w * h; c++) {
    if (seen[c] || !on(c)) continue;
    const piece = [c];
    seen[c] = 1;
    for (const at of piece) {
      for (const next of [at - 1, at + 1, at - w, at + w]) {
        if (next < 0 || next >= w * h || seen[next] || !on(next)) continue;
        seen[next] = 1;
        piece.push(next);
      }
    }
    found.push(piece);
  }
  return found;
}

/**
 * Where a shape is narrower than `width` mm, other than at a tip: a list of reasons. A circle that wide, less the
 * error of the grid, is rolled about inside it. It has to get everywhere without a gap, but for tips, which are places
 * it leaves out that narrow towards their end.
 */
export function narrowPlaces(half, width) {
  const least = width * CLOSER;
  const shape = whole(half).map((p) => p.map((v) => v * CLOSER));
  const [xs, ys] = [0, 1].map((k) => shape.map((p) => p[k]));
  const grid = fill([shape], [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1]);
  const { cells, w } = grid;
  const radius = least / 2 - CELL / 2;
  const edge = grown(grid, (c) => !cells[c], radius);
  const middle = (c) => cells[c] && !edge[c];
  // Beyond a neck too narrow for it there is another piece, which it never reaches.
  const main = new Set(pieces(grid, middle).sort((a, b) => b.length - a.length)[0]);
  const faults = [];
  const reached = grown(grid, (c) => main.has(c), radius);
  for (const part of pieces(grid, (c) => cells[c] && !reached[c])) {
    // How far each cell lies into this part, in steps from where the circle still gets.
    const depth = new Map(part.map((c) => [c, 0]));
    const next = (c) => [c - 1, c + 1, c - w, c + w];
    const queue = part.filter((c) => next(c).some((n) => reached[n]));
    for (const c of queue) depth.set(c, 1);
    for (const c of queue) for (const n of next(c)) if (depth.get(n) === 0) queue.push(n) && depth.set(n, depth.get(c) + 1);
    const deepest = depth.get(queue.at(-1));
    const outer = [...depth.values()].filter((d) => d > deepest / 2).length;
    const long = deepest * CELL;
    // The outer half of a triangle is a third of its inner half. A strip has two halves alike.
    if (long > least / 2 && outer > 0.6 * (part.length - outer)) faults.push(`a narrow part ${(long / CLOSER).toFixed(1)} mm long`);
  }
  return faults;
}

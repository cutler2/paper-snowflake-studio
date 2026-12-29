// Smooth bends. A line is a list of pieces { a, b, via }: straight from a to b if `via` is null, or
// else a quadratic Bezier that passes through `via` half way. Such a curve bends one way only and
// always turns less than half a circle.
import { FLAT, ON_EDGE } from './config.js';
import { dist, distToLine, isShorter, lerp, simplify } from './geometry.js';

export const toPieces = (points, via = []) => points.slice(1).map((b, i) => ({ a: points[i], b, via: via[i] ?? null }));

/** The points and, only if there is a bend, the middle points: a cut as the design format holds it. */
export function toCut(pieces) {
  const cut = { type: 'free', points: [pieces[0].a, ...pieces.map((p) => p.b)] };
  return pieces.some((p) => p.via) ? { ...cut, via: pieces.map((p) => p.via) } : cut;
}

const control = ({ a, b, via }) => [0, 1].map((k) => 2 * via[k] - (a[k] + b[k]) / 2);

/** A piece as the place it has reached a fraction t along. */
function path(piece) {
  const { a, b, via } = piece;
  if (!via) return (t) => lerp(a, b, t);
  const c = control(piece);
  const at = (k, t) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * b[k];
  return (t) => (t === 0 ? a : t === 1 ? b : [at(0, t), at(1, t)]);
}
export const along = (piece, t) => path(piece)(t);

/** How many equal steps keep the straight chords of a piece within FLAT of it. */
function chords({ a, b, via }) {
  if (!via) return 1;
  // Twice the control polygon's height. A chord over 1 / n of the curve strays by this / 4n^2.
  const bow = 4 * Math.hypot(...[0, 1].map((k) => via[k] - (a[k] + b[k]) / 2));
  return Math.max(1, Math.ceil(Math.sqrt(bow / (4 * FLAT))));
}

/** The one place where bends become short straight lines, so that the same design is always the same flake. */
export const flatten = (pieces) => [pieces[0].a, ...pieces.flatMap((piece) => {
  const n = chords(piece);
  if (n === 1) return [piece.b];
  const at = path(piece);
  return Array.from({ length: n }, (_, i) => at((i + 1) / n));
})];

/** The tightest radius along a piece: at the end of a bend, or where it is nearest its own axis. */
export function tightest(piece) {
  if (!piece.via) return Infinity;
  const c = control(piece);
  const [u, v] = [0, 1].map((i) => [0, 1].map((k) => (i ? piece.b[k] - c[k] : c[k] - piece.a[k])));
  const cross = Math.abs(u[0] * v[1] - u[1] * v[0]);
  if (cross < 1e-9) return u[0] * v[0] + u[1] * v[1] < 0 ? 0 : Infinity;
  const w = [v[0] - u[0], v[1] - u[1]];
  const t = Math.min(1, Math.max(0, -(u[0] * w[0] + u[1] * w[1]) / (w[0] ** 2 + w[1] ** 2 || 1)));
  return (2 * Math.hypot(u[0] + t * w[0], u[1] + t * w[1]) ** 3) / cross;
}

export const tooTight = (piece, radius) => tightest(piece) < radius - ON_EDGE;

/** Bring the middle point back towards the straight line, only as far as the radius needs. */
export function loosen(piece, radius) {
  if (!piece.via || tightest(piece) >= radius) return piece;
  const middle = lerp(piece.a, piece.b, 0.5);
  const pulled = (s) => ({ ...piece, via: lerp(middle, piece.via, s) });
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 40; i++) {
    const s = (lo + hi) / 2;
    if (tightest(pulled(s)) >= radius) lo = s;
    else hi = s;
  }
  return pulled(lo);
}

/** Move the ends of a piece. The middle point keeps its place in proportion. */
export function moveEnds({ a, b, via }, from, to) {
  if (!via) return { a: from, b: to, via };
  const [d, e] = [[b[0] - a[0], b[1] - a[1]], [to[0] - from[0], to[1] - from[1]]];
  const size = d[0] ** 2 + d[1] ** 2;
  const turn = [(e[0] * d[0] + e[1] * d[1]) / size, (e[1] * d[0] - e[0] * d[1]) / size];
  const v = [via[0] - a[0], via[1] - a[1]];
  return { a: from, b: to, via: [from[0] + turn[0] * v[0] - turn[1] * v[1], from[1] + turn[1] * v[0] + turn[0] * v[1]] };
}

/** The part of a line between two places on `flatten(pieces)`, each counted in corners from its start, such as 2.5. */
export function between(pieces, from, to) {
  const kept = [];
  let first = 0;
  for (const piece of pieces) {
    const n = chords(piece);
    const [t0, t1] = [from, to].map((at) => Math.min(1, Math.max(0, (at - first) / n)));
    first += n;
    if (t1 <= t0) continue;
    if (t0 === 0 && t1 === 1) kept.push(piece);
    else kept.push({ a: along(piece, t0), b: along(piece, t1), via: piece.via && along(piece, (t0 + t1) / 2) });
  }
  return kept;
}

// ---- Fitting a drawn line ----

const MOST_JOINS = 22; // places where pieces may meet, which sets how long the search takes
const SAMPLES = 32; // places on a stretch where its distance is measured
const ROUNDS = 3; // times a bend is fitted, each with a better guess of where on it the drawn places belong

/** Of a few places on a bend about a fraction `from` along, the one nearest p. This runs more often than anything else, so it makes no lists. */
function nearestBy(p, piece, from) {
  const { a, b } = piece;
  const c = control(piece);
  let [u, v, least, at] = [Infinity, Infinity, Infinity, from];
  for (let j = -4; j <= 4; j++) {
    const t = Math.min(1, Math.max(0, from + j * 0.03));
    const s = 1 - t;
    const x = p[0] - (s ** 2 * a[0] + 2 * t * s * c[0] + t * t * b[0]);
    const y = p[1] - (s ** 2 * a[1] + 2 * t * s * c[1] + t * t * b[1]);
    if (!isShorter(x, y, u, v, least)) continue;
    u = x;
    v = y;
    least = x * x + y * y;
    at = t;
  }
  return at;
}

/** The bend from the first point to the last that is closest to those between: { via, stray }. */
function fitBend(points, radius) {
  const [a, b] = [points[0], points.at(-1)];
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + dist(points[i], points[i - 1]));
  let at = lengths.map((l) => l / lengths.at(-1));
  let best = { via: null, stray: Infinity };
  for (let round = 0; round < ROUNDS; round++) {
    // Least squares for the control point, with each drawn point held to its own place on the curve.
    let weight = 0;
    const sum = [0, 0];
    points.forEach((p, i) => {
      const [t, w] = [at[i], 2 * at[i] * (1 - at[i])];
      weight += w * w;
      for (const k of [0, 1]) sum[k] += w * (p[k] - (1 - t) ** 2 * a[k] - t * t * b[k]);
    });
    if (weight < 1e-9) return best;
    const via = [0, 1].map((k) => sum[k] / weight / 2 + (a[k] + b[k]) / 4);
    const piece = loosen({ a, b, via }, radius);
    const line = flatten([piece]);
    let stray = 0;
    for (let i = 0; i < points.length && stray < best.stray; i++) stray = Math.max(stray, distToLine(points[i], line));
    if (stray < best.stray) best = { via: piece.via, stray };
    if (round < ROUNDS - 1) at = points.map((p, i) => (i === 0 || i === points.length - 1 ? at[i] : nearestBy(p, piece, at[i])));
  }
  return best;
}

/** The straight line or bend for one stretch of the drawn line: { via, stray }. */
function fitPiece(drawn, from, to, wobble, radius, memo) {
  const n = Math.min(SAMPLES, to - from);
  const points = Array.from({ length: n + 1 }, (_, k) => drawn[Math.round(from + ((to - from) * k) / n)]);
  const key = `${points[0]} ${points[n]}`;
  const old = memo.get(key);
  if (old?.points.length === n + 1 && old.points.every(([x, y], i) => x === points[i][0] && y === points[i][1])) return old.piece;
  const piece = fitPoints(points, wobble, radius);
  memo.set(key, { points, piece });
  return piece;
}

function fitPoints(points, wobble, radius) {
  const n = points.length - 1;
  const straight = { via: null, stray: Math.max(...points.map((p) => distToLine(p, [points[0], points[n]]))) };
  if (straight.stray <= wobble || n < 2) return straight;
  const bend = fitBend(points, radius);
  return bend.stray < straight.stray ? bend : straight;
}

/**
 * The fewest straight lines and bends that stay within `wobble` of a drawn line, or the closest
 * `max` of them if that is not enough. A straight line is used wherever it is within `wobble`.
 * `memo` is a Map that keeps what was fitted, for lines that are the same but for their ends, with the same `wobble` and `radius`.
 */
export function fit(line, max, wobble, radius, memo = new Map()) {
  if (line.length - 1 <= max && !wobble) return toPieces(line);
  // A quick finger leaves its points far apart, so measure between them too.
  const drawn = [line[0], ...line.slice(1).flatMap((b, i) => {
    const n = Math.ceil(dist(line[i], b));
    return Array.from({ length: n }, (_, k) => (k + 1 === n ? b : lerp(line[i], b, (k + 1) / n)));
  })];
  let joins = drawn;
  for (let t = 0.05; joins.length > MOST_JOINS; t *= 1.3) joins = simplify(drawn, t);
  const place = joins.map((p) => drawn.indexOf(p));
  const last = joins.length - 1;

  const known = new Map();
  /** The best single piece from join i to join j. Fitting a bend is the slow part, so only when asked. */
  const piece = (i, j) => {
    const key = i * joins.length + j;
    if (!known.has(key)) known.set(key, fitPiece(drawn, place[i], place[j], wobble, radius, memo));
    return known.get(key);
  };
  // best[j] is the closest path to join j with the pieces used so far.
  let best = joins.map((_, j) => (j ? null : { stray: 0 }));
  let found = null;
  const longer = (j) => {
    let choice = null;
    for (let i = 0; i < j; i++) {
      if (!best[i] || best[i].stray >= (choice?.stray ?? Infinity)) continue;
      const stray = Math.max(best[i].stray, piece(i, j).stray);
      if (!choice || stray < choice.stray) choice = { stray, before: best[i], i, j };
    }
    return choice;
  };
  for (let used = 1; used <= max; used++) {
    const end = longer(last);
    if (end && (!found || end.stray < found.stray)) found = end;
    if (found?.stray <= wobble || used === max) break;
    best = joins.map((_, j) => (j && j < last ? longer(j) : null));
  }
  const pieces = [];
  for (let step = found; step.before; step = step.before) {
    pieces.unshift({ a: joins[step.i], b: joins[step.j], via: piece(step.i, step.j).via });
  }
  return pieces;
}

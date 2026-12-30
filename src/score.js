// How hard a finished flake is to cut. It reads only the outline of the folded wedge, never the list of
// cuts, so how a flake was drawn, and in how many steps, makes no difference.
import { tightest } from './bends.js';
import { LIMIT_SLACK, SCORE } from './config.js';
import { dist, mergeClose } from './geometry.js';
import { holds } from './rules.js';

const DEG = Math.PI / 180;
const heading = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
/** The turn from one heading to another, from half a turn right to half a turn left. */
const turnTo = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * { points, label, fill, cuts }: `label` is null for an uncut flake, `fill` is how much of the scale is
 * full, from 0 to 1, and `cuts` counts separate cut lines. `before` is the points before tightness, and
 * `lines` and `corners` are two of the things they are made of, which the tests look at.
 */
export function score(outline) {
  const cutLines = cutLinesOf(outline);
  const cuts = cutLines.length;
  if (!cuts) return { points: 0, label: null, fill: 0, cuts, before: 0, lines: 0, corners: 0 };

  const all = cutLines.map(({ line }) => read(line));
  const [before, lines, corners] = ['points', 'lines', 'corners'].map((key) => all.reduce((sum, one) => sum + one[key], 0));

  const opening = Math.min(...cutLines.map((one) => one.opening));
  const radius = Math.min(...all.map((one) => one.radius));
  /** Which step of tightness these reach. The strip is slow to measure, so it is asked for last. */
  const stepOf = (bend) => SCORE.tightness.find((step) =>
    opening >= step.opening - LIMIT_SLACK && bend >= step.radius - LIMIT_SLACK && (!step.strip || holds(outline, step.strip)));
  const tightness = stepOf(radius);
  // A tight bend alone adds its points, but does not rule out Easy.
  let points = before + tightness.points;
  if (tightness.least > points) points = Math.max(points, stepOf(Infinity).least ?? 0);

  return { points, ...placeOf(points), cuts, before, lines, corners };
}

/** The least points a flake can have: those before tightness, which is slow to measure. */
export const leastPoints = (outline) => cutLinesOf(outline).reduce((sum, { line }) => sum + pointsOf(line), 0);
/** The same of one line. */
export const pointsOf = (line) => read(line).points;

/**
 * One cut line: { points, lines, corners, radius }. A line has no direction, but where one part ends and the
 * next begins can depend on it, so it is read both ways and the simpler reading counts.
 */
function read(line) {
  const [a, b] = [line, [...line].reverse()].map((way) => {
    const parts = tidy(partsOf(mergeClose(way)));
    const curves = parts.filter((part) => part.curve);
    const lines = parts.length - curves.length;
    const halfTurns = curves.reduce((sum, { turn }) => sum + Math.ceil(Math.abs(turn) / Math.PI - 0.01), 0);
    const corners = parts.slice(1).filter((part, i) => Math.abs(turnTo(parts[i].out, part.in)) > SCORE.cornerFrom * DEG).length;
    const points = SCORE.cut + SCORE.line * lines + SCORE.curve * halfTurns + SCORE.corner * corners;
    return { points, lines, corners, radius: Math.min(...curves.map((part) => part.radius)) };
  });
  return (a.points - b.points || b.radius - a.radius) > 0 ? b : a;
}

/** Where a number of points comes on the scale. Each label has an equal part of it. */
export function placeOf(points) {
  const { labels } = SCORE;
  const over = labels.findIndex(({ most }) => points <= most);
  const at = over < 0 ? labels.length - 1 : over;
  const from = labels[at - 1]?.most ?? 0;
  return { label: labels[at].name, fill: Math.min(1, (at + (points - from) / (labels[at].most - from)) / labels.length) };
}

/** Each unbroken run of cut edge: { line, opening }. A line right across, from one fold to the other, has no opening to get into. */
function cutLinesOf(outline) {
  const n = outline.length;
  const isCut = (i) => outline[i % n].edge === 'cut';
  const found = [];
  for (let i = 0; i < n; i++) {
    const before = outline[(i + n - 1) % n].edge;
    if (!isCut(i) || before === 'cut') continue;
    const line = [outline[i].p];
    let k = i;
    for (; isCut(k); k++) line.push(outline[(k + 1) % n].p);
    const across = [before, outline[k % n].edge].sort().join() === 'point,valley';
    found.push({ line, opening: across ? Infinity : dist(line[0], line.at(-1)) });
  }
  return found;
}

// ---- Straight lines and curves ----
//
// The outline is short straight lines throughout, with no mark of which were once a bend. A part is
// { a, b, in, out, turn, length, curve, radius }: where it starts and ends, which way it is going there,
// and how far it turns in between.

const STRAY = 0.2; // mm a curve may lie from the short lines that stand for it. The Heart is drawn in coarse steps...
const FINE = 0.03; // ...but a bend in finer ones
const COARSE = 4; // how many places in a row have to look smooth before coarse steps are taken for a curve
const KINK = 2; // mm. No curve is this tight, so it is a corner beside a very short line
const SWAY = 8 * DEG; // a curve may turn back this much and still be one
const FLATTER = 3; // a line this many times as long as those beside it, and this many mm, is straight

function partsOf(line) {
  const n = line.length - 1;
  const length = Array.from({ length: n }, (_, i) => dist(line[i], line[i + 1]));
  const way = Array.from({ length: n }, (_, i) => heading(line[i], line[i + 1]));
  /** How far the line turns at each place, with nothing at its two ends. */
  const turns = Array.from({ length: n + 1 }, (_, i) => (i && i < n ? turnTo(way[i - 1], way[i]) : 0));
  const strays = (i) => (Math.min(length[i - 1], length[i]) * Math.abs(turns[i])) / 8;
  const soft = turns.map((turn, i) => i > 0 && i < n && Math.abs(turn) <= SCORE.cornerFrom * DEG && strays(i) <= STRAY
    && (length[i - 1] + length[i]) / 2 >= KINK * Math.abs(turn));
  const smooth = soft.map((yes, i) => {
    let [from, to] = [i, i];
    while (soft[from - 1]) from--;
    while (soft[to + 1]) to++;
    return yes && (strays(i) <= FINE || to - from + 1 >= COARSE);
  });
  const straight = length.map((size, i) => {
    const beside = [i, i + 1].filter((k) => smooth[k]);
    if ((size * beside.reduce((sum, k) => sum + Math.abs(turns[k]), 0)) / 16 > STRAY) return true;
    return size > FLATTER && beside.length > 0 && beside.every((k) => size > FLATTER * length[k === i ? i - 1 : i + 1]);
  });

  /** How far the line goes on turning the way it does at place i. */
  const ahead = (i) => {
    let sum = 0;
    for (let k = i; smooth[k] && turns[k] * turns[i] > 0; k++) sum += turns[k];
    return Math.abs(sum);
  };
  const runs = []; // { from, to, turn }, counted in places along the line
  for (let i = 0; i < n; i++) {
    const run = runs.at(-1);
    const goesOn = run && smooth[i] && !straight[i] && !straight[i - 1]
      && (turns[i] * run.turn >= 0 || Math.abs(run.turn) < SWAY || ahead(i) < SWAY);
    if (goesOn) Object.assign(run, { to: i + 1, turn: run.turn + turns[i] });
    else runs.push({ from: i, to: i + 1, turn: 0 });
  }

  return runs.flatMap(({ from, to, turn }) => {
    // Two short lines are only that. Any two could be part of some curve.
    if (to - from === 2) return [straightPart(line[from], line[from + 1]), straightPart(line[from + 1], line[to])];
    // Its true heading at each end is half a step's turn beyond that of its first and last short line.
    const [first, last] = to - from > 1 ? [turns[from + 1] / 2, turns[to - 1] / 2] : [0, 0];
    const size = length.slice(from, to).reduce((sum, v) => sum + v, 0);
    const whole = turn + first + last;
    const curve = Math.abs(whole) > SCORE.straightOn.degrees * DEG && (size * Math.abs(whole)) / 8 > 0.02;
    const [a, b] = [line[from], line[to]];
    if (!curve) return straightPart(a, b);
    return { a, b, in: way[from] - first, out: way[to - 1] + last, turn: whole, length: size, curve, radius: tightestAlong(line.slice(from, to + 1)) };
  });
}

const straightPart = (a, b) => ({ a, b, in: heading(a, b), out: heading(a, b), turn: 0, length: dist(a, b), curve: false });

/** Leave out what is too small to see, and join what carries on from the part before it. */
function tidy(parts) {
  let kept = parts;
  while (kept.length > 1) {
    const least = kept.reduce((a, b) => (b.length < a.length ? b : a));
    if (least.length >= SCORE.small) break;
    kept = kept.filter((part) => part !== least);
  }
  const out = [];
  for (const part of kept) {
    const both = out.length && joined(out.at(-1), part);
    if (both) out[out.length - 1] = both;
    else out.push(part);
  }
  return out;
}

/** Two parts as one, or null if they are two. */
function joined(a, b) {
  const turn = turnTo(a.out, b.in);
  const { degrees, beside } = SCORE.straightOn;
  if (!a.curve && !b.curve) {
    const off = Math.abs(Math.cos(a.in) * (b.a[1] - a.a[1]) - Math.sin(a.in) * (b.a[0] - a.a[0]));
    return Math.abs(turn) < degrees * DEG && off <= beside + LIMIT_SLACK ? straightPart(a.a, b.b) : null;
  }
  const same = a.curve && b.curve && a.turn * b.turn > 0 && turn * a.turn > -0.01 && Math.abs(turn) <= SCORE.cornerFrom * DEG;
  return same ? { ...a, b: b.b, out: b.out, turn: a.turn + turn + b.turn, length: a.length + b.length, radius: Math.min(a.radius, b.radius) } : null;
}

/**
 * The tightest radius along a curve. `flatten` takes equal steps along each bend, so a run of places
 * whose third differences are nothing is one bend, and gives its radius exactly. Anywhere else, as in
 * the Heart, the radius is the length of a step over its turn.
 */
function tightestAlong(line) {
  const last = line.length - 1;
  const mix = (...terms) => [0, 1].map((k) => terms.reduce((sum, [by, p]) => sum + by * p[k], 0));
  const even = (i) => i + 3 <= last && Math.hypot(...mix([1, line[i]], [-3, line[i + 1]], [3, line[i + 2]], [-1, line[i + 3]])) < 1e-6;
  let radius = Infinity;
  const known = new Set();
  for (let i = 0; i < last; i++) {
    if (!even(i)) continue;
    let end = i + 3;
    while (even(end - 2)) end++;
    const [p, q, r] = line.slice(i);
    /** The bend's place after u steps from line[i]. */
    const at = (u) => mix([((u - 1) * (u - 2)) / 2, p], [u * (2 - u), q], [(u * (u - 1)) / 2, r]);
    // A later cut may have shortened its first or last step.
    const more = (next, from, way) => {
      if (!next) return 0;
      const part = dist(next, at(from)) / dist(at(from + way), at(from));
      return part < 1 && dist(next, at(from + way * part)) < 0.03 ? way * part : 0;
    };
    const steps = end - i;
    const [u, v] = [more(line[i - 1], 0, -1), steps + more(line[end + 1], steps, 1)];
    radius = Math.min(radius, tightest({ a: at(u), via: at((u + v) / 2), b: at(v) }));
    for (let k = i; k <= end; k++) known.add(k);
    i = end - 1;
  }
  for (let i = 1; i < last; i++) {
    if (known.has(i)) continue;
    const turn = Math.abs(turnTo(heading(line[i - 1], line[i]), heading(line[i], line[i + 1])));
    if (turn > 1e-3) radius = Math.min(radius, (dist(line[i - 1], line[i]) + dist(line[i], line[i + 1])) / 2 / turn);
  }
  return radius;
}

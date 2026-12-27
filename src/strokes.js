// Drawing on the open flake: folds a stroke back onto the wedge and makes it one real cut.
import { flatten, toPieces } from './bends.js';
import { DIFFICULTIES, LOOP, ON_SCREEN } from './config.js';
import { VALLEY, area, dist, distToLine, inPolygon, lerp, nearestOnOutline, split, stretchesOnPaper } from './geometry.js';
import { isDeep, message, tryCut } from './rules.js';

const DEG = Math.PI / 180;
const lengthOf = (line) => line.slice(1).reduce((sum, p, i) => sum + dist(p, line[i]), 0);

/** What a finger's size means on paper, in mm, when the flake is drawn at `scale` points for each mm. */
export const onPaper = (scale) => Object.fromEntries(Object.entries(ON_SCREEN)
  .map(([name, { points, least, most = Infinity }]) => [name, Math.min(most, Math.max(least, points / scale))]));

/** Which of the 12 panels a place is in, counted anticlockwise from the point edge. */
export const panelOf = ([x, y]) => Math.floor((((Math.atan2(y, x) / DEG) + 360) % 360) / 30) % 12;

/** Where a place on the open flake lies once the paper is folded. */
export function foldPoint(p) {
  const a = Math.atan2(p[1], p[0]) / DEG;
  const off = Math.abs(a - 60 * Math.round(a / 60)) * DEG;
  const r = Math.hypot(...p);
  return [r * Math.cos(off), r * Math.sin(off)];
}

/** A stroke as it lies on the folded wedge, touching a fold wherever it crossed one: { p, panel } for each place. */
function foldStroke(stroke) {
  const out = [{ p: foldPoint(stroke[0]), panel: panelOf(stroke[0]) }];
  stroke.slice(1).forEach((b, i) => {
    const a = stroke[i];
    const crossings = [];
    for (let line = 0; line < 6; line++) {
      const d = [Math.cos(30 * line * DEG), Math.sin(30 * line * DEG)];
      const [from, to] = [a, b].map((p) => d[0] * p[1] - d[1] * p[0]);
      if (from * to < 0) crossings.push({ t: from / (from - to), line });
    }
    crossings.sort((m, n) => m.t - n.t).forEach(({ t, line }) => {
      const at = lerp(a, b, t);
      const r = Math.hypot(...at);
      out.push({ p: line % 2 ? [r * VALLEY[0], r * VALLEY[1]] : [r, 0], panel: panelOf(lerp(a, b, Math.max(0, t - 1e-6))) });
    });
    out.push({ p: foldPoint(b), panel: panelOf(b) });
  });
  return out;
}

const places = (folded) => folded.map(({ p }) => p);

/**
 * A closed loop without the overlap or gap where its ends meet, or null if the stroke is not one.
 * Its last place is its first again, so it has no start.
 */
function closeLoop(stroke, outline, { minOpening }, reach) {
  const length = lengthOf(stroke);
  const gap = dist(stroke[0], stroke.at(-1));
  if (length < LOOP.length || gap > length * LOOP.gap) return null;
  // A narrow U whose two ends both reach an edge is an ordinary cut, not a loop.
  const open = [stroke[0], stroke.at(-1)].every((p) => {
    const folded = foldPoint(p);
    return !inPolygon(folded, outline.map((v) => v.p)) || nearestOnOutline(folded, outline).dist <= reach;
  });
  if (open && gap >= minOpening) return null;

  // Where the end passes nearest the start, looking no further than a quarter of the way in.
  let best = { apart: gap, i: 0, j: stroke.length - 1 };
  let walked = 0;
  for (let i = 0; i < stroke.length && walked <= length / 4; i++) {
    let back = 0;
    for (let j = stroke.length - 1; j > i && back <= length / 4; j--) {
      const apart = dist(stroke[i], stroke[j]);
      // Going in costs a little, so that a loop with a gap is not trimmed for nothing.
      if (apart + (walked + back) / 20 < best.apart) best = { apart: apart + (walked + back) / 20, i, j };
      back += dist(stroke[j], stroke[j - 1]);
    }
    if (i + 1 < stroke.length) walked += dist(stroke[i], stroke[i + 1]);
  }
  const ring = stroke.slice(best.i, best.j + 1);
  return [...ring, ring[0]];
}

/** The stretches of a folded line on the paper. In a closed loop, the one its start falls in is whole. */
function stretches(line, outline, closed) {
  const runs = stretchesOnPaper(line, outline);
  const [first, last] = [runs[0], runs.at(-1)];
  if (!closed || runs.length < 2 || first.from || last.to) return runs;
  return [...runs.slice(1, -1), { ...last, line: [...last.line, ...first.line.slice(1)], to: first.to }];
}

const removedBy = (outline, line) => Math.abs(area(split(outline, line).removed));
const longestOf = (runs) => runs.reduce((a, b) => (lengthOf(b.line) > lengthOf(a.line) ? b : a));

/**
 * One stroke on the open flake is one cut, which the folds repeat. `scale` is how many screen points
 * the flake has for each mm. Returns what tryCut returns, with `notice`, the code of a message about
 * a cut that was made, or null, or with `panel`, where the refused part of the stroke was drawn.
 */
export function cutStroke(design, stroke, scale) {
  const { outline, difficulty, cuts } = design;
  const limits = DIFFICULTIES[difficulty];
  const { other, ...sizes } = onPaper(scale);
  const attempt = (line, quick) => tryCut(design, { type: 'free', points: line }, { ...sizes, quick });
  if (cuts.length >= limits.maxCuts) return { ...attempt(stroke, true), panel: panelOf(stroke[0]) };

  const loop = closeLoop(stroke, outline, limits, sizes.reach);
  const folded = foldStroke(loop ?? stroke);
  const all = stretches(places(folded), outline, Boolean(loop));
  if (!all.length) return { ...attempt(places(folded)), panel: folded[0].panel };
  // A hand that only wanders along an edge has not made a cut there.
  const deep = all.filter((run) => isDeep(run, outline));
  const runs = deep.length ? deep : all;
  const longest = longestOf(runs);
  const joins = (p, onEdge) => onEdge || nearestOnOutline(p, outline).dist <= sizes.reach;

  if (loop && !runs.some((run) => run.from || run.to)) {
    const slid = slideToFold(design, longest.line, attempt);
    if (slid) return { ...slid, notice: 'moved' };
  }

  const tried = runs
    .filter((run) => lengthOf(run.line) >= lengthOf(longest.line) / 2)
    .filter((run) => joins(run.line[0], run.from) && joins(run.line.at(-1), run.to))
    .map((run) => ({ run, removed: removedBy(outline, run.line) }))
    .sort((a, b) => b.removed - a.removed);
  let refused = null;
  for (const { run } of tried) {
    // Only the longest stretch needs its problem spot, which is slow to find.
    const result = attempt(run.line, run !== longest);
    if (result.ok) {
      const { points, via } = result.design.cuts.at(-1);
      const made = flatten(toPieces(points, via));
      const elsewhere = runs.some((r) => r !== run && r.line.some((p) => distToLine(p, made) > other));
      return { ...result, notice: elsewhere ? 'folded' : result.adjusted ? 'tidied' : null };
    }
    if (run === longest) refused = result;
  }
  return { ...(refused ?? attempt(longest.line)), panel: folded[Math.round((longest.start + longest.end) / 2)].panel };
}

/** Slide a loop that no scissors could reach straight to a fold, until its middle lies there, or as near as is allowed. */
function slideToFold(design, ring, attempt) {
  const folds = [
    { out: [0, -1], far: ring.map(([, y]) => y) },
    { out: [-VALLEY[1], VALLEY[0]], far: ring.map(([x, y]) => x * VALLEY[1] - y * VALLEY[0]) },
  ].map(({ out, far }) => {
    const [from, to] = [Math.min(...far), Math.max(...far)];
    return { out, width: to - from, middle: (from + to) / 2 };
  });
  if (folds[1].middle < folds[0].middle - 1e-6) folds.reverse();
  const steps = [0, 0.05, -0.05, 0.1, -0.1, 0.15, -0.15, 0.2, -0.2].filter((s) => Math.abs(s) <= LOOP.shift);
  for (const { out, width, middle } of folds) {
    for (const step of steps) {
      const by = middle + step * width;
      const moved = ring.map(([x, y]) => [x + out[0] * by, y + out[1] * by]);
      const runs = stretches(moved, design.outline, true);
      const result = runs.length && attempt(longestOf(runs).line, true);
      if (result?.ok) return result;
    }
  }
  return null;
}

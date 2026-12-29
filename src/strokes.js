// Drawing on the open flake or the folded paper: brings a stroke onto the wedge and makes it one real cut.
import { flatten, toPieces } from './bends.js';
import { JOIN, LIMITS, LOOP, MERGE, ON_SCREEN } from './config.js';
import { VALLEY, dist, distToLine, inPolygon, lerp, nearestOnOutline, stretchesOnPaper } from './geometry.js';
import { isAcross, isShort, joinEnds, takesMost } from './joining.js';
import { isDeep, message, removedBy, tryCut } from './rules.js';

const DEG = Math.PI / 180;
export const lengthOf = (line) => line.slice(1).reduce((sum, p, i) => sum + dist(p, line[i]), 0);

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

const isClosed = (stroke) => lengthOf(stroke) >= LOOP.length && dist(stroke[0], stroke.at(-1)) <= lengthOf(stroke) * LOOP.gap;

const places = (folded) => folded.map(({ p }) => p);

/**
 * A closed loop without the overlap or gap where its ends meet, or null if the stroke is not one.
 * Its last place is its first again, so it has no start.
 */
function closeLoop(stroke, outline, { reach, flat }) {
  const length = lengthOf(stroke);
  const gap = dist(stroke[0], stroke.at(-1));
  if (!isClosed(stroke)) return null;
  // A narrow U whose two ends both reach an edge is an ordinary cut, not a loop.
  const open = [stroke[0], stroke.at(-1)].every((p) => {
    const folded = flat ? p : foldPoint(p);
    return !inPolygon(folded, outline.map((v) => v.p)) || nearestOnOutline(folded, outline).dist <= reach;
  });
  if (open && gap >= LIMITS.minOpening) return null;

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

const longestOf = (runs) => runs.reduce((a, b) => (lengthOf(b.line) > lengthOf(a.line) ? b : a));

/** Whether a stroke left a line from edge to edge, so that it can wait for Cut or for its dots to put it right. */
export const canWait = ({ cut, code }) => Boolean(cut) && code !== 'crosses';

/**
 * One stroke on the open flake is one cut, which the folds repeat. `scale` is how many screen points
 * the flake has for each mm. `flat` is for a stroke on the folded paper, where nothing beside the wedge
 * is folded onto it, and all is in panel 0. Returns what tryCut returns, with `panel`, where that part of the stroke
 * was drawn, `notice`, the code of a message about how the cut differs from the stroke, or null, and
 * `asked`, if there is one, the piece that falls away first however large it is.
 */
export function cutStroke(design, stroke, scale, { flat = false } = {}) {
  const { outline } = design;
  const sizes = { ...onPaper(scale), flat };
  const loop = closeLoop(stroke, outline, sizes);
  // A loop round the centre is a line right across every panel. Whoever draws one means what is inside it.
  const asked = isClosed(stroke) && inPolygon([0, 0], loop ?? stroke) ? 'center' : null;
  const asDrawn = () => ({ ...cutFolded(design, loop ?? stroke, Boolean(loop), sizes, asked ?? undefined), asked });
  const crease = loop && !asked && !flat && nearestCrossed(loop);
  if (!crease) return asDrawn();

  // A whole shape a little off a crease would lose its shape to the fold, so its middle goes there first.
  const centered = () => {
    const moved = loop.map(([x, y]) => [x + crease.by[0], y + crease.by[1]]);
    const result = cutFolded(design, moved, true, sizes);
    return result.ok && Math.hypot(...crease.by) > sizes.other ? { ...result, notice: 'moved' } : result;
  };
  const [first, second] = crease.near ? [centered, asDrawn] : [asDrawn, centered];
  const result = first();
  if (result.ok) return result;
  const other = second();
  // If neither can be cut, the reason is about the stroke where it was drawn.
  return other.ok || crease.near ? other : result;
}

/**
 * Of the creases a loop crosses, the one nearest its middle: { by, near }, or null if it crosses none.
 * `by` takes its middle straight across to that crease. `near` is whether it already lies within a
 * part of the loop's half width, LOOP.near, of it.
 */
function nearestCrossed(ring) {
  let best = null;
  for (let k = 0; k < 12; k++) {
    const [c, s] = [Math.cos(30 * k * DEG), Math.sin(30 * k * DEG)];
    const across = ring.map(([x, y]) => c * y - s * x);
    const crosses = ring.some(([x, y], i) => i && across[i - 1] * across[i] <= 0 && c * x + s * y > 0);
    const [from, to] = [Math.min(...across), Math.max(...across)];
    const middle = (from + to) / 2;
    if (!crosses || from >= 0 || to <= 0 || (best && Math.abs(middle) >= Math.abs(best.middle))) continue;
    best = { middle, by: [s * middle, -c * middle], near: Math.abs(middle) <= ((to - from) / 2) * LOOP.near };
  }
  return best;
}

/** Fold a stroke, or a closed loop, where it lies, unless it is `flat` already, and cut the best part of it. */
function cutFolded(design, line, closed, { other, flat, ...sizes }, falls) {
  const { outline } = design;
  // Quick, because a line that waits is judged again, with the place where it fails. That is slow to find.
  const memo = new Map();
  const attempt = (points) => tryCut(design, { type: 'free', points }, { ...sizes, quick: true, falls, memo });
  const folded = flat ? line.map((p) => ({ p, panel: 0 })) : foldStroke(line);
  const all = stretches(places(folded), outline, closed);
  if (!all.length) {
    const result = attempt(places(folded));
    return { ...(result.code === 'no-edge' ? refusal('off-paper', result) : result), panel: folded[0].panel };
  }
  // A hand that only wanders along an edge has not made a cut there.
  const deep = all.filter((run) => isDeep(run, outline));
  const runs = deep.length ? deep : all;
  const longest = longestOf(runs);
  const panelAt = ({ start, end }) => folded[Math.round((start + end) / 2)].panel;
  let nowhere = null; // why a loop could not be cut at a fold
  const joins = (p, onEdge) => onEdge || nearestOnOutline(p, outline).dist <= sizes.reach;

  if (closed && !runs.some((run) => run.from || run.to)) {
    const slid = slideToFold(design, longest.line, attempt);
    if (slid.result?.ok) return { ...slid.result, panel: panelAt(longest), notice: slid.by > other ? 'moved' : null };
    nowhere = slid.result;
  }

  const joined = (run, reach) => joinEnds(run.line, outline, reach, (start, end) => attempt([start, ...run.line, end].filter(Boolean))).result;
  /**
   * What a stretch becomes, once more if taking its ends on made it run from fold to fold, or take most of the paper, and one of
   * them can be seen to have stopped short. Then it only runs across if that is much the shorter way, or for a line that spans
   * little, the only one. A line on a small flake is near every fold.
   */
  const asMeant = (run, result) => {
    if (closed || falls || !result.cut) return result;
    const [across, most, little] = [isAcross(result.cut.points, outline), takesMost(result, outline), isShort(run.line)];
    const drawnSo = [run.line[0], run.line.at(-1)].every((p) => nearestOnOutline(p, outline).dist <= sizes.short);
    if (!(across && little) && (!result.ok || drawnSo || !(across || most))) return result;
    const other = joined(run, MERGE);
    return other.ok && !takesMost(other, outline) && (most || !isAcross(other.cut.points, outline)) ? other : result;
  };

  /** A cut that can be made of one stretch, with how it differs from the stroke. */
  const made = (run, result) => {
    const { points, via } = result.design.cuts.at(-1);
    const line = flatten(toPieces(points, via));
    const elsewhere = runs.some((r) => r !== run && r.line.some((p) => distToLine(p, line) > other));
    return { ...result, panel: panelAt(run), notice: elsewhere ? (flat ? 'left-paper' : 'folded') : result.adjusted ? 'tidied' : null };
  };

  let tried = runs
    .filter((run) => lengthOf(run.line) >= lengthOf(longest.line) / 2)
    .filter((run) => joins(run.line[0], run.from) && joins(run.line.at(-1), run.to))
    .map((run) => ({ run, ...removedBy(outline, run.line, falls) }))
    .sort((a, b) => b.removed - a.removed);
  if (!closed && !falls) {
    // A line drawn on past the far fold comes back as another line across the paper, further out. Of
    // several that split it, the one nearest the center was meant.
    const out = ({ run }) => distToLine([0, 0], run.line);
    const across = tried.filter((t) => t.splits).sort((a, b) => out(a) - out(b));
    tried = tried.map((t) => (t.splits ? across.shift() : t));
  }
  let refused = null;
  for (const { run } of tried) {
    const result = asMeant(run, attempt(run.line));
    if (result.ok) return made(run, result);
    if (run === longest) refused = result;
  }
  refused = { ...(refused ?? attempt(longest.line)), panel: panelAt(longest) };
  if (refused.code !== 'no-edge') return refused;

  // Nothing it reaches an edge with can be cut. A loop is never joined, because it was meant as a whole shape.
  if (closed) return { ...refusal(nowhere?.code ?? 'small', nowhere ?? refused), panel: panelAt(longest) };
  if (runs.reduce((sum, run) => sum + lengthOf(run.line), 0) < JOIN.mark) return { ...refusal('small', refused), panel: refused.panel };
  let shortest = null;
  for (const run of [longest, ...runs.filter((r) => r !== longest && lengthOf(r.line) >= lengthOf(longest.line) / 2)]) {
    const result = asMeant(run, joined(run, sizes.reach));
    if (result.ok) return made(run, result);
    shortest ??= { ...result, panel: panelAt(run) };
  }
  return shortest;
}

/** A refusal that leaves no line waiting, only the stroke where it was drawn. */
const refusal = (code, { spot }) => ({ ok: false, code, message: message(code), spot, cut: null, removed: null, splits: false, falls: null });

/**
 * Slide a loop that no scissors could reach straight to a fold, until its middle lies there, or as near
 * as is allowed: { result, by }, where `by` is how far it moved. If it fits on neither fold, `result` is why not at the nearest.
 */
function slideToFold(design, ring, attempt) {
  const folds = [
    { out: [0, -1], far: ring.map(([, y]) => y) },
    { out: [-VALLEY[1], VALLEY[0]], far: ring.map(([x, y]) => x * VALLEY[1] - y * VALLEY[0]) },
  ].map(({ out, far }) => {
    const [from, to] = [Math.min(...far), Math.max(...far)];
    return { out, width: to - from, middle: (from + to) / 2 };
  });
  if (folds[1].middle < folds[0].middle - 1e-6) folds.reverse();
  let reason = null;
  const steps = [0, 1, -1, 2, -2, 3, -3, 4, -4].map((n) => (n / 4) * LOOP.shift);
  for (const { out, width, middle } of folds) {
    for (const step of steps) {
      const by = middle + step * width;
      const moved = ring.map(([x, y]) => [x + out[0] * by, y + out[1] * by]);
      const runs = stretches(moved, design.outline, true);
      if (!runs.length) continue;
      const { line } = longestOf(runs);
      const result = attempt(line);
      if (result.ok) return { result, by: Math.abs(by) };
      if (result.code !== 'no-edge') reason ??= line;
    }
  }
  return { result: reason && attempt(reason), by: 0 };
}

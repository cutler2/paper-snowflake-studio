// The waiting Line or Curve, as plain data. No page code, so it is tested without a browser.
//
// A line is { tool: 'line' | 'curve', points, via, bent, finished }, in mm on the folded wedge. `via` is a
// Curve's middle dot, or null while nobody has moved it. `finished` is whether a Line has ever met an edge
// with its end. A draft keeps every version of one line, so that its dots have their own undo steps.
import { along, loosen, moveEnds } from './bends.js';
import { DIFFICULTIES, MERGE } from './config.js';
import { VALLEY, dist, fromPanel, inPolygon, joinAt, lerp, nearestOnOutline } from './geometry.js';
import { message, tryCut } from './rules.js';
import { panelOf } from './strokes.js';

const APART = 1; // mm between two dots placed one after the other

export const NONE = { past: [], line: null, future: [] };
export const step = ({ past, line }, next) => ({ past: [...past, line], line: next, future: [] });
/** Change the newest version without adding a step, as when one arrow key follows another. */
export const amend = (draft, line) => ({ ...draft, line, future: [] });
export const back = ({ past, line, future }) =>
  (past.length ? { past: past.slice(0, -1), line: past.at(-1), future: [line, ...future] } : { past, line, future });
export const forward = ({ past, line, future }) =>
  (future.length ? { past: [...past, line], line: future[0], future: future.slice(1) } : { past, line, future });

/** Whether two versions of a line are the same, so that moving a dot nowhere is not a step. */
export const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// ---- Places ----

const swap = (points, index, p) => points.map((q, i) => (i === index ? p : q));
const onEdge = (p, outline) => nearestOnOutline(p, outline).dist < MERGE;

/** A place on the paper: where it is, or the nearest place if that is past a crease or an edge. */
export const hold = (p, { outline }) => (inPolygon(p, outline.map((v) => v.p)) ? p : joinAt(p, outline).p);

/** Where an end goes: onto an edge within reach, or where it is. */
export function join(p, { outline, reach }) {
  const near = joinAt(p, outline);
  return near.dist <= reach ? near.p : hold(p, { outline });
}

/** The end of a straight piece. It does not join an edge it would only lie along, or no line could leave a crease gently. */
function joinFrom(from, p, on) {
  const end = join(p, on);
  const flat = onEdge(from, on.outline) && onEdge(end, on.outline) && onEdge(lerp(from, end, 0.5), on.outline);
  return flat ? hold(p, on) : end;
}

/**
 * Which panel of the open flake a new line belongs to. It is the one the line goes into, if it was
 * begun within reach of that panel, or else the one it was begun in.
 */
export function panelFor(start, now, reach) {
  const panel = panelOf(now);
  const [x, y] = fromPanel(start, panel);
  return Math.max(-y, y * VALLEY[0] - x * VALLEY[1]) <= reach ? panel : panelOf(start);
}

// ---- Making and moving a line. `on` is { outline, reach, limits } ----

export const begin = (tool, p, on) => ({ tool, points: [join(p, on)], via: null, bent: false, finished: false });

export const isFull = (line, { limits }) => line.tool === 'curve' || line.points.length > limits.maxLines;
/** Whether another dot can follow. */
export const isOpen = (line, on) => line.points.length < 2 || (!line.finished && !isFull(line, on));

/** Add the next dot, or return null if it would lie on the last one. */
export function extend(line, p, on) {
  const last = line.points.at(-1);
  const end = line.tool === 'curve' ? join(p, on) : joinFrom(last, p, on);
  if (dist(last, end) < APART) return null;
  return { ...line, points: [...line.points, end], finished: line.tool === 'curve' || onEdge(end, on.outline) };
}

/** Every dot, in order along the line: { p, kind, index }, where `index` is a place in `points`. */
export function dotsOf(line) {
  const last = line.points.length - 1;
  const ends = line.points.map((p, index) => ({ p, index, kind: index === 0 ? 'start' : index === last ? 'end' : 'corner' }));
  if (line.tool !== 'curve' || last < 1) return ends;
  return [ends[0], { p: line.via ?? lerp(...line.points, 0.5), index: null, kind: 'middle' }, ends[1]];
}

/** Move one dot: { line, atLimit }, where `atLimit` says that a bend stopped it. */
export function move(line, { kind, index }, p, on) {
  const still = { line, atLimit: false };
  if (kind === 'middle') {
    const [a, b] = line.points;
    const wanted = { a, b, via: hold(p, on) };
    const { via } = loosen(wanted, on.limits.minRadius);
    return { line: { ...line, via, bent: true }, atLimit: dist(via, wanted.via) > 1e-6 };
  }
  const { points } = line;
  if (kind === 'corner') return { ...still, line: { ...line, points: swap(points, index, hold(p, on)) } };

  const other = points[kind === 'start' ? 1 : points.length - 2];
  const end = line.tool === 'curve' || !other ? join(p, on) : joinFrom(other, p, on);
  if (other && dist(end, other) < APART) return still;
  const moved = { ...line, points: swap(points, index, end) };
  if (line.tool === 'curve') {
    if (!line.via) return { ...still, line: moved };
    const bend = moveEnds({ a: points[0], b: points[1], via: line.via }, ...moved.points);
    const { via } = loosen(bend, on.limits.minRadius);
    return { line: { ...moved, via }, atLimit: dist(via, bend.via) > 1e-6 };
  }
  return { ...still, line: { ...moved, finished: line.finished || (kind === 'end' && points.length > 1 && onEdge(end, on.outline)) } };
}

/**
 * A Curve that stands on one crease can bend to either side of it, and the folds make both the same. If
 * its middle dot is pulled to `p` past that crease, this is the panel on the other side, or else `panel`.
 */
export function bendSide(line, panel, p) {
  const { points: [a, b] } = line;
  const [point, side] = [([, y]) => y, ([x, y]) => x * VALLEY[1] - y * VALLEY[0]];
  for (const [inside, next] of [[point, panel % 2 ? 1 : -1], [side, panel % 2 ? -1 : 1]]) {
    if (Math.abs(inside(a)) < MERGE && Math.abs(inside(b)) < MERGE && inside(p) < 0) return (panel + next + 12) % 12;
  }
  return panel;
}

/** The line as a cut in the design format. */
export const cutOf = ({ points, via }) => ({ type: 'free', points, ...(via && { via: [via] }) });

/** The line for drawing: its corners, or places along a bend. */
export const shapeOf = ({ points, via }) =>
  (via ? Array.from({ length: 49 }, (_, i) => along({ a: points[0], b: points[1], via }, i / 48)) : points);

/**
 * Whether a line can be cut: what tryCut returns, or { ok: false, code, message, waiting: true } if it
 * is only not finished yet, so a hint is better than a reason.
 */
export function judge(design, line, options) {
  const no = (code, rest) => ({ ok: false, code, message: message(code, design.difficulty), spot: null, removed: null, ...rest });
  if (line.points.length < 2) return no('no-edge', { waiting: true });
  if (!line.finished) {
    return isFull(line, { limits: DIFFICULTIES[design.difficulty] }) ? no('most-lines') : no('no-edge', { waiting: true });
  }
  const result = tryCut(design, cutOf(line), { ...options, exact: true });
  // A corner dragged back to the crease its line stands on leaves nothing to cut, but the corner is what to move.
  if (result.code === 'small' && line.points.slice(1, -1).some((p) => onEdge(p, design.outline))) return no('meets');
  // Both ends on one crease is how every petal starts.
  if (line.tool === 'curve' && !line.bent && result.code === 'small') return { ...result, waiting: true };
  return result;
}

const EDGES = { point: 'on a fold line', valley: 'on a fold line', trim: 'on the edge of the paper', cut: 'on the edge of a cut' };

/** A dot in words, such as "Start dot, on a fold line". */
export function nameOf({ p, kind, index }, outline) {
  if (kind === 'middle') return 'Middle dot';
  const near = joinAt(p, outline);
  const where = near.dist < MERGE ? EDGES[outline[near.index].edge] : 'not on an edge';
  if (kind === 'corner') return `Corner dot ${index}${near.dist < MERGE ? `, ${where}` : ''}`;
  return `${kind === 'start' ? 'Start' : 'End'} dot, ${where}`;
}

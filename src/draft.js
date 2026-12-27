// The waiting line, as plain data: what Freehand, Line and Curve all end in. No page code, so it is
// tested without a browser.
//
// A line is { tool: 'free' | 'line' | 'curve', points, via, bent, finished, falls }, in mm on the folded
// wedge. `via` is as in the design format, with null for a Curve while nobody has moved its middle dot.
// `finished` is whether a Line has ever met an edge with its end. `falls` is the piece the person chose
// with Flip cut, or null. A draft keeps every version, also of lines drawn again, so that dots, flips
// and new lines have their own undo steps.
import { along, loosen, moveEnds } from './bends.js';
import { DIFFICULTIES, MERGE, ON_EDGE } from './config.js';
import { VALLEY, dist, distToLine, fromPanel, inPolygon, joinAt, lerp, nearestOnOutline, openEdges, toPanel } from './geometry.js';
import { message, tryCut } from './rules.js';
import { foldPoint, panelOf } from './strokes.js';

const APART = 1; // mm between two dots placed one after the other

export const NONE = { past: [], line: null, future: [] };
export const step = ({ past, line }, next) => ({ past: [...past, line], line: next, future: [] });
/** Change the newest version without adding a step, as when one arrow key follows another. */
export const amend = (draft, line) => ({ ...draft, line, future: [] });
export const back = ({ past, line, future }) =>
  (past.length ? { past: past.slice(0, -1), line: past.at(-1), future: [line, ...future] } : { past, line, future });
export const forward = ({ past, line, future }) =>
  (future.length ? { past: [...past, line], line: future[0], future: future.slice(1) } : { past, line, future });

/** Whether two versions of a line are the same, but for rounding, so that moving a dot nowhere is not a step. */
export const same = (a, b) => {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < ON_EDGE;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return a === b;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => same(a[key], b[key]));
};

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

export const begin = (tool, p, on) => ({ tool, points: [join(p, on)], via: [], bent: false, finished: false, falls: null });

/** The line that a Freehand stroke was tidied into. `cut` is in the design format, and `falls` the piece to begin with, if the stroke says. */
export const propose = ({ points, via }, falls = null) => ({ tool: 'free', points, via: via ?? points.slice(1).map(() => null), bent: true, finished: true, falls });

export const isFull = (line, { limits }) => line.tool === 'curve' || line.points.length > limits.maxLines;
/** Whether another dot can follow. */
export const isOpen = (line, on) => line.points.length < 2 || (!line.finished && !isFull(line, on));

/** Add the next dot, or return null if it would lie on the last one. */
export function extend(line, p, on) {
  const last = line.points.at(-1);
  const end = line.tool === 'curve' ? join(p, on) : joinFrom(last, p, on);
  if (dist(last, end) < APART) return null;
  return { ...line, points: [...line.points, end], via: [...line.via, null], finished: line.tool === 'curve' || onEdge(end, on.outline) };
}

/** Every dot, in order along the line: { id, p, kind, index }, where `index` is a place in `points`, or in `via` for a middle dot. */
export function dotsOf({ tool, points, via }) {
  const last = points.length - 1;
  const several = via.filter(Boolean).length > 1;
  let bend = 0;
  return points.flatMap((p, index) => {
    const kind = index === 0 ? 'start' : index === last ? 'end' : 'corner';
    const dots = [{ id: kind + (kind === 'corner' ? index : ''), p, kind, index }];
    if (index < last && (via[index] || tool === 'curve')) {
      bend++;
      dots.push({ id: `middle${index}`, p: via[index] ?? lerp(p, points[index + 1], 0.5), kind: 'middle', index, ...(several && { bend }) });
    }
    return dots;
  });
}

/**
 * Leave out dots that are less than `least` mm from another, so that a finger can always tell them apart.
 * Ends stay before corners, and corners before middles. The dot with the id `held` stays before any.
 */
export function thin(dots, least, held) {
  const rank = ({ id, kind }) => (id === held ? -1 : ['start', 'end', 'corner', 'middle'].indexOf(kind));
  const kept = [];
  for (const dot of [...dots].sort((a, b) => rank(a) - rank(b))) if (kept.every(({ p }) => dist(p, dot.p) >= least)) kept.push(dot);
  return dots.filter((dot) => kept.includes(dot));
}

/** Move the point `index`. The bends beside it come along in proportion, no tighter than is allowed. */
function carry({ points, via }, index, p, { limits }) {
  const moved = swap(points, index, p);
  let atLimit = false;
  const bends = via.map((middle, i) => {
    if (!middle || (i !== index && i + 1 !== index)) return middle;
    const bend = moveEnds({ a: points[i], b: points[i + 1], via: middle }, moved[i], moved[i + 1]);
    const held = loosen(bend, limits.minRadius).via;
    atLimit ||= dist(held, bend.via) > 1e-6;
    return held;
  });
  return { points: moved, via: bends, atLimit };
}

/** Move one dot: { line, atLimit }, where `atLimit` says that a bend stopped it. */
export function move(line, { kind, index = 0 }, p, on) {
  const { points, via } = line;
  if (kind === 'middle') {
    const wanted = { a: points[index], b: points[index + 1], via: hold(p, on) };
    const held = loosen(wanted, on.limits.minRadius).via;
    return { line: { ...line, via: swap(via, index, held), bent: true }, atLimit: dist(held, wanted.via) > 1e-6 };
  }
  // Its neighbors, each with the bend between.
  const beside = [[points[index - 1], via[index - 1]], [points[index + 1], via[index]]].filter(([q]) => q);
  const straight = line.tool !== 'curve' && beside.length === 1 && !beside[0][1];
  const place = kind === 'corner' ? hold(p, on) : straight ? joinFrom(beside[0][0], p, on) : join(p, on);
  // A corner between straight lines may be anywhere, but an end or a bend needs some length.
  if (beside.some(([q, bend]) => (bend || kind !== 'corner') && dist(place, q) < APART)) return { line, atLimit: false };
  const { atLimit, ...moved } = carry(line, index, place, on);
  const finished = line.finished || (kind === 'end' && onEdge(place, on.outline));
  return { line: { ...line, ...moved, finished }, atLimit };
}

/**
 * A single bend that stands on one crease can go to either side of it, and the folds make both the same. If
 * its middle dot is pulled to `p` past that crease, this is the panel on the other side, or else `panel`.
 */
export function bendSide(line, panel, p) {
  const { points: [a, b, more] } = line;
  if (more) return panel;
  const [point, side] = [([, y]) => y, ([x, y]) => x * VALLEY[1] - y * VALLEY[0]];
  for (const [inside, next] of [[point, panel % 2 ? 1 : -1], [side, panel % 2 ? -1 : 1]]) {
    if (Math.abs(inside(a)) < MERGE && Math.abs(inside(b)) < MERGE && inside(p) < 0) return (panel + next + 12) % 12;
  }
  return panel;
}

/**
 * How far into the paper an end dot at `p` in a panel has been taken, in mm, at `place` on the open flake.
 * Every edge counts, so that a dot can slide round a corner. Only a dot on a crease does not count the
 * crease across from it, because near the center no place in a panel is far from both.
 */
export function inland(p, panel, place, outline) {
  const folded = foldPoint(place);
  if (!inPolygon(folded, outline.map((v) => v.p))) return 0;
  const { edge } = outline[joinAt(p, outline).index];
  if (edge !== 'point' && edge !== 'valley') return nearestOnOutline(folded, outline).dist;
  const crease = [[0, 0], toPanel(edge === 'point' ? [200, 0] : VALLEY.map((v) => 200 * v), panel)];
  return Math.min(distToLine(place, crease), ...openEdges(outline).map((line) => distToLine(folded, line)));
}

/** The line as a cut in the design format. */
export const cutOf = ({ points, via }) => ({ type: 'free', points, ...(via.some(Boolean) && { via }) });

/** The line for drawing: its corners, or places along a bend. */
export const shapeOf = ({ points, via }) => [points[0], ...points.slice(1).flatMap((b, i) =>
  (via[i] ? Array.from({ length: 48 }, (_, k) => along({ a: points[i], b, via: via[i] }, (k + 1) / 48)) : [b]))];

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
  const result = tryCut(design, cutOf(line), { ...options, exact: true, falls: line.falls });
  // A corner dragged back to the crease its line stands on leaves nothing to cut, but the corner is what to move.
  if (result.code === 'small' && line.points.slice(1, -1).some((p) => onEdge(p, design.outline))) return no('meets');
  // Both ends on one crease is how every petal starts.
  if (line.tool === 'curve' && !line.bent && !result.splits && result.code === 'small') return { ...result, waiting: true };
  return result;
}

const EDGES = { point: 'on a fold line', valley: 'on a fold line', trim: 'on the edge of the paper', cut: 'on the edge of a cut' };

/** A dot in words, such as "Start dot, on a fold line". */
export function nameOf({ p, kind, index, bend }, outline) {
  if (kind === 'middle') return `Middle dot${bend ? ` of bend ${bend}` : ''}`;
  const near = joinAt(p, outline);
  const where = near.dist < MERGE ? EDGES[outline[near.index].edge] : 'not on an edge';
  if (kind === 'corner') return `Corner dot ${index}${near.dist < MERGE ? `, ${where}` : ''}`;
  return `${kind === 'start' ? 'Start' : 'End'} dot, ${where}`;
}

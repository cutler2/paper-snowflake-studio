// The waiting line, as plain data: what Freehand, Line and Curve all end in. No page code, so it is
// tested without a browser.
//
// A line is { tool: 'free' | 'line' | 'curve', points, via, bent, finished, falls }, in mm on the folded
// wedge. `via` is as in the design format, with null for a Curve while nobody has moved its middle dot.
// `finished` is whether a Line has ever met an edge with its end. `falls` is the piece the person chose
// with Swap sides, or null. A draft keeps every version, also of lines drawn again, so that dots, flips
// and new lines have their own undo steps.
import { along, loosen, moveEnds } from './bends.js';
import { JOIN, LIMITS, MERGE, ON_EDGE } from './config.js';
import { VALLEY, dist, distToLine, fromPanel, inPolygon, joinAt, lerp, nearestOnOutline, openEdges, toPanel } from './geometry.js';
import { isAcross, isShort, joinEnds } from './joining.js';
import { message, tryCut } from './rules.js';
import { foldPoint, lengthOf, panelOf } from './strokes.js';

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
 * Which panel of the open flake a new line belongs to. Of the panels it runs through, it is the last one that it was
 * begun within reach of, or else the one it was begun in.
 */
export function panelFor(start, now, reach) {
  const own = panelOf(start);
  const way = start[0] * now[1] - start[1] * now[0] > 0 ? 1 : -1;
  for (let panel = panelOf(now); panel !== own; panel = (panel - way + 12) % 12) {
    const [x, y] = fromPanel(start, panel);
    if (Math.max(-y, y * VALLEY[0] - x * VALLEY[1]) <= reach) return panel;
  }
  return own;
}

/**
 * Where a straight drag to `p` ends on its panel, if it has gone on past a fold. Just past, that is beside the finger.
 * A whole panel further, it is where the drag crossed the fold, because by then nothing else of the panel is near.
 */
function leaving(from, p) {
  const swap = ([x, y]) => [x * VALLEY[0] + y * VALLEY[1], x * VALLEY[1] - y * VALLEY[0]]; // the other fold, as if along x
  const passed = [[from, p], [swap(from), swap(p)]].filter(([, [, y]]) => y < 0)
    .map(([a, [x, y]]) => ({ t: a[1] / (a[1] - y), past: Math.atan2(-y, x) / (Math.PI / 6) }))
    .sort((a, b) => a.t - b.t)[0];
  return passed ? lerp(p, lerp(from, p, Math.max(0, passed.t)), Math.min(1, passed.past)) : p;
}

// ---- Making and moving a line. `on` is { outline, reach } ----

export const begin = (tool, p, on) => ({ tool, points: [join(p, on)], via: [], bent: false, finished: false, falls: null });

/** The line that a Freehand stroke was tidied into. `cut` is in the design format, and `falls` the piece to begin with, if the stroke says. */
export const propose = ({ points, via }, falls = null) => ({ tool: 'free', points, via: via ?? points.slice(1).map(() => null), bent: true, finished: true, falls });

const isFull = (line) => line.tool === 'curve' || line.points.length > LIMITS.maxLines;
/** Whether another dot can follow. */
export const isOpen = (line) => line.points.length < 2 || (!line.finished && !isFull(line));

/**
 * Add the next dot, or return null if it would lie on the last one. `from` is where the finger went down, if this drag began the
 * line. If it spans too little to be meant as a line right across, but would be one with its ends on the edges within reach,
 * they stay where they were drawn.
 */
export function extend(line, to, on, from = null) {
  const last = line.points.at(-1);
  const p = leaving(last, to);
  const end = line.tool === 'curve' ? join(p, on) : joinFrom(last, p, on);
  const ending = (points) => ({ ...line, points, via: [...line.via, null], finished: line.tool === 'curve' || onEdge(points.at(-1), on.outline) });
  if (dist(last, end) < APART) return null;
  const next = ending([...line.points, end]);
  const drawn = from && [hold(from, on), hold(p, on)];
  if (!drawn || !isShort(drawn) || dist(...drawn) < APART) return next;
  const { joined = next } = judge({ cuts: [], outline: on.outline }, next, { quick: true });
  return isAcross(joined.points, on.outline) ? ending(drawn) : next;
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
function carry({ points, via }, index, p) {
  const moved = swap(points, index, p);
  let atLimit = false;
  const bends = via.map((middle, i) => {
    if (!middle || (i !== index && i + 1 !== index)) return middle;
    const bend = moveEnds({ a: points[i], b: points[i + 1], via: middle }, moved[i], moved[i + 1]);
    const held = loosen(bend, LIMITS.minRadius).via;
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
    const held = loosen(wanted, LIMITS.minRadius).via;
    return { line: { ...line, via: swap(via, index, held), bent: true }, atLimit: dist(held, wanted.via) > 1e-6 };
  }
  // Its neighbors, each with the bend between.
  const beside = [[points[index - 1], via[index - 1]], [points[index + 1], via[index]]].filter(([q]) => q);
  const straight = line.tool !== 'curve' && beside.length === 1 && !beside[0][1];
  const place = kind === 'corner' ? hold(p, on) : straight ? joinFrom(beside[0][0], p, on) : join(p, on);
  // A corner between straight lines may be anywhere, but an end or a bend needs some length.
  if (beside.some(([q, bend]) => (bend || kind !== 'corner') && dist(place, q) < APART)) return { line, atLimit: false };
  const { atLimit, ...moved } = carry(line, index, place);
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

const no = (code, rest) => ({ ok: false, code, message: message(code), spot: null, removed: null, ...rest });

/** What tryCut returns for a line whose loose ends go on to an edge, with `joined`, the line as it then is. Its dots stay where they are. */
function tryJoined(design, line, options) {
  const { outline } = design;
  const { points, via, falls } = line;
  const loose = [points[0], points.at(-1)].filter((p) => !onEdge(p, outline)).length;
  if (points.length - 1 + loose > LIMITS.maxLines) return no('most-lines');
  if (lengthOf(shapeOf(line)) < JOIN.mark) return no('small');
  const taken = (start, end) => ({
    points: [start, ...points, end].filter(Boolean), via: [...(start ? [null] : []), ...via, ...(end ? [null] : [])],
  });
  // Which way it goes on has nothing to do with the part that was asked for, or Swap sides would move the line.
  const found = joinEnds(shapeOf(line), outline, MERGE, (start, end) => tryCut(design, cutOf(taken(start, end)), { ...options, falls: null, quick: true }));
  if (!found) return no('off-paper'); // a cut brought back by Redo can take the paper from under an end
  const joined = taken(found.start, found.end);
  // Only one line needs the place where it fails, which is slow to find.
  const isDone = !falls && (found.result.ok || options.quick);
  return { ...(isDone ? found.result : tryCut(design, cutOf(joined), options)), joined };
}

/**
 * Whether a line can be cut: what tryCut returns, with `joined` if it had to be taken on to an edge. With `waiting: true`
 * more is still to come, so a hint is better than a reason.
 */
export function judge(design, line, options) {
  if (line.points.length < 2) return no('no-line', { waiting: true });
  const exactly = { ...options, exact: true, falls: line.falls };
  let result = tryCut(design, cutOf(line), exactly);
  if (result.code === 'no-edge') result = tryJoined(design, line, exactly);
  if (!result.ok && isOpen(line) && result.code !== 'most-lines') return { ...result, waiting: true };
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

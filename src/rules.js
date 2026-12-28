// The one gate every cut passes through, whether drawn, placed or loaded.
import ClipperLib from 'clipper-lib';
import {
  AS_WRITTEN, LIMITS, LIMIT_SLACK, MAX_SLIVER, MERGE, ON_EDGE, RADIUS, SCORE, SHAPES, SLIT_LENGTH, SLIT_WIDTH, SNAP,
} from './config.js';
import { between, fit, flatten, loosen, moveEnds, toCut, toPieces, tooTight } from './bends.js';
import {
  VALLEY, area, dist, distToLine, freshOutline, fromMiddle, goesRound, hasHole, joinAt, lerp, mergeClose, nearestOnOutline, offFold, openEdges, pinch, selfCrossing,
  sideOf, simplify, split, straightToEdge, stretchesOnPaper,
} from './geometry.js';

/** A design is { cuts, outline }. It is never changed in place. */
export const newDesign = () => ({ cuts: [], outline: freshOutline() });

const MESSAGES = {
  'off-paper': 'Draw on the paper.',
  centre: 'The center holds the flake together. Cut right across it to make a hole, or stay further out.',
  'tiny-middle': 'That would leave only a tiny middle. Flip the cut to make a hole.',
  'near-tip': 'That is too close to the center. Move the line further out.',
  joins: 'That would cut the flake into pieces. Stop before the center hole.',
  bridge: 'That leaves a strip too thin to survive. Leave more paper here.',
  small: 'That is too small to cut through 12 layers. Make it bigger.',
  crosses: 'The line crosses itself. Try a simpler one.',
  'shape-off': 'A shape needs uncut fold behind it. Slide it along.',
  'shape-centre': 'The center holds the flake together. Slide the shape away from it.',
  'shape-none': 'There is no room left for this shape. Undo a cut to make room.',
  'no-line': 'Draw a line first.',
  'not-saved': 'The picture could not be saved. Try again.',
  'not-printed': 'The print window did not open. Try Print in your browser\u2019s own menu.',
  meets: 'The line meets an edge part way. Move a dot.',
  'most-lines': `One line can have up to ${LIMITS.maxLines} parts. Drag the last dot to an edge.`,
  'as-tight': 'That is as tight as scissors can turn through 12 layers.',
  smallest: 'That is as small as scissors can manage.',
  largest: 'That is as large as this shape goes.',
  tidied: 'Tidied your cut so scissors can follow it. Move the dots or draw it again if it is not what you wanted.',
  folded: 'Your line crossed a fold, so only one part of it is used.',
  'left-paper': 'Your line left the paper, so one part was cut. Move the dots or draw it again if it is not what you wanted.',
  moved: 'Scissors can only cut out a whole shape at a fold, so yours moved there.',
  // Only a loaded design can meet these. By hand, lines are joined and tidied, and shapes stay within their sizes.
  'no-edge': 'That cut stops short of an edge. Each cut runs from one edge to the next.',
  leaves: 'That line leaves the paper, or touches an edge, part way. Each cut runs from one edge to the next.',
  slit: 'That cut runs so close to an edge that it leaves a thin slit scissors cannot follow. Start or finish it where it turns away from the edge.',
  'too-many-lines': `That cut has too many corners. One cut can have up to ${LIMITS.maxLines} lines or bends.`,
  'too-tight': `That bend is too tight for scissors. A bend needs a radius of ${LIMITS.minRadius} mm or more.`,
  'not-across': 'That cut does not run from one fold to the other, so the center cannot fall away.',
  'wrong-height': 'That shape is smaller or larger than scissors and paper allow.',
};
export const message = (code) => MESSAGES[code];

// ---- Shrinking and growing outlines, in Clipper's integers ----

const SCALE = 10000;
const ON_FOLD = 0.001; // whole numbers cannot lie exactly on the valley fold
const toInts = (loops) => loops.map((loop) => loop.map(([x, y]) => ({ X: Math.round(x * SCALE), Y: Math.round(y * SCALE) })));
const toMm = (path) => path.map(({ X, Y }) => [X / SCALE, Y / SCALE]);

function offset(paths, by, ends = ClipperLib.EndType.etClosedPolygon) {
  const tool = new ClipperLib.ClipperOffset(2, 0.01 * SCALE);
  tool.AddPaths(paths, ClipperLib.JoinType.jtRound, ends);
  const out = [];
  tool.Execute(out, by * SCALE);
  return out;
}

function without(subject, clip) {
  const tool = new ClipperLib.Clipper();
  tool.AddPaths(subject, ClipperLib.PolyType.ptSubject, true);
  tool.AddPaths(clip, ClipperLib.PolyType.ptClip, true);
  const out = [];
  const fill = ClipperLib.PolyFillType.pftNonZero;
  tool.Execute(ClipperLib.ClipType.ctDifference, out, fill, fill);
  return out;
}

const areaMm = (path) => ClipperLib.Clipper.Area(path) / SCALE ** 2;
const real = (paths) => paths.filter((p) => Math.abs(areaMm(p)) > 0.01);

const fitsCircle = (piece, diameter) =>
  offset(toInts([area(piece) > 0 ? piece : [...piece].reverse()]), -(diameter - LIMIT_SLACK) / 2).length > 0;

// The bridge test shrinks the flake by half a bridge and asks what is left. It works on one section
// alone, because the flake is that section mirrored 12 times: from any place in it, nothing on
// another section is nearer than the same thing on its own. That is far quicker than the whole flake.

/** How many closed outlines the flake has: one round the outside, one round a centre hole, and six for each cut-out on a fold. */
const countLoops = (outline) => openEdges(outline).reduce((sum, line) => sum + (sideOf(line[0]) === sideOf(line.at(-1)) ? 6 : 1), 0);

/** What is left of the section, as an outline like any other, or null if it is not one piece that reaches both folds. */
function asOutline(shrunk) {
  if (shrunk.length !== 1) return null;
  const line = toMm(shrunk[0]);
  const edge = (a, b) => ['point', 'valley'].find((side) => Math.max(offFold(a, side), offFold(b, side)) < ON_FOLD) ?? 'cut';
  const outline = line.map((p, i) => ({ p, edge: edge(p, line[(i + 1) % line.length]) }));
  return goesRound(outline) ? fromMiddle(outline) : null;
}

/**
 * A quick way to be sure that nothing sticks out too far, which spares most cuts the slow one. All
 * paper is within half a bridge of an edge or of the shrunken flake. So if every edge is that much
 * nearer than the limit to the shrunken flake, all the paper is within the limit.
 */
function plainlyNoTip(edges, shrunk, half) {
  const STEP = 0.5;
  const within = MAX_SLIVER - half - STEP;
  const sides = shrunk.map(({ p }, i) => [p, shrunk[(i + 1) % shrunk.length].p]);
  let hit = 0; // the next place along an edge is usually near the same side, or one soon after it
  return edges.every((line) => line.slice(1).every((b, i) => {
    const a = line[i];
    const long = dist(a, b);
    for (let at = 0; ;) {
      const p = lerp(a, b, long && at / long);
      let far = distToLine(p, sides[hit]);
      for (let tried = 1; far > within; tried++) {
        if (tried === sides.length) return false;
        hit = (hit + 1) % sides.length;
        far = distToLine(p, sides[hit]);
      }
      if (at === long) return true;
      at = Math.min(long, at + STEP + within - far); // no place on the way there is further than STEP past `within`
    }
  }));
}

/** A quick way to be sure that a new cut leaves too thin a strip, which spares many the slow one: another edge is nearer than a bridge. */
const plainlyThin = (edges, line, bridge) => line.length > 1 && edges.some((edge) =>
  distToLine(line[0], edge) > MERGE && distToLine(line.at(-1), edge) > MERGE
    && [[line, edge], [edge, line]].some(([from, to]) => from.some((p) => distToLine(p, to) < bridge - 2 * LIMIT_SLACK)));

/**
 * The bridge test. Returns null if the flake is strong enough, or the weak area on the wedge.
 * `quick` returns the new cut's own line instead of looking for that area.
 */
function weakSpot(outline, bridge, near, quick) {
  const edges = openEdges(outline);
  if (quick && plainlyThin(edges, near, bridge)) return near;
  const paper = toInts([outline.map((v) => v.p)]);
  const shrunk = real(without(paper, offset(toInts(edges), (bridge - LIMIT_SLACK) / 2, ClipperLib.EndType.etOpenRound)));
  const left = asOutline(shrunk);
  const strong = left && countLoops(left) === countLoops(outline) &&
    (plainlyNoTip(edges, left, bridge / 2) ||
      // Twice the slack, because Clipper draws the round growth as short straight lines.
      without(paper, offset(shrunk, MAX_SLIVER + 2 * LIMIT_SLACK)).every((p) => Math.abs(areaMm(p)) < 1e-4));
  if (strong) return null;
  if (quick) return near;

  // What does not come back when the shrunken flake is grown again was too thin.
  const lost = without(paper, shrunk.length ? offset(shrunk, bridge / 2 + 0.05) : [])
    .filter((p) => areaMm(p) > 0.3)
    .map((p) => ({ line: toMm(p), size: areaMm(p) }));
  const touching = lost.filter(({ line }) => line.some((p) => distToLine(p, near) < 0.5));
  const worst = (touching.length ? touching : lost).sort((a, b) => b.size - a.size)[0];
  return worst ? worst.line : near;
}

/** Whether every strip of a flake is at least `mm` wide, by the same test as the limit. */
export const holds = (outline, mm) => !weakSpot(outline, mm, [], true);

// ---- Cuts ----

export function shapeLine({ shape, edge, at, height }) {
  const along = edge === 'point' ? [1, 0] : VALLEY;
  const out = edge === 'point' ? [0, 1] : [VALLEY[1], -VALLEY[0]];
  return SHAPES[shape].half.map(([u, v]) =>
    [0, 1].map((k) => (at + u * height) * along[k] + v * height * out[k]));
}

/** The size nearest to `height` that a shape can have. */
export function hold(shape, height) {
  const [smallest, largest] = SHAPES[shape].sizes;
  return Math.max(smallest, Math.min(largest, height));
}

/** Whether a shape is off its fold, or touches the other, only because it is too near a center that is still there. */
function offCentre(outline, cut) {
  const inside = cut.edge === 'point' ? ([x, y]) => x * VALLEY[1] - y * VALLEY[0] : ([, y]) => y;
  const behind = { ...cut, at: Math.max(0, cut.at), height: cut.height + Math.min(0, cut.at) };
  return !hasHole(outline) && onUncutFold(outline, behind) && (cut.at < LIMITS.centre || shapeLine(cut).some((p) => inside(p) < ON_EDGE));
}

/** Whether the fold is whole all the way behind a shape. */
function onUncutFold(outline, { shape, edge, at, height }) {
  const { half } = SHAPES[shape];
  const [from, to] = [half[0], half.at(-1)].map(([u]) => at + u * height);
  const outAt = ({ p }) => Math.hypot(...p);
  return outline.some((v, i) => {
    const [a, b] = [outAt(v), outAt(outline[(i + 1) % outline.length])];
    return v.edge === edge && Math.min(a, b) <= from + ON_EDGE && to <= Math.max(a, b) + ON_EDGE;
  });
}

const lengthOf = (line) => line.slice(1).reduce((sum, p, i) => sum + dist(p, line[i]), 0);
const circle = ([x, y], r = 4) =>
  Array.from({ length: 24 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 12), y + r * Math.sin((i * Math.PI) / 12)]);

/** Whether a piece lies along an edge, where it cuts nothing, or stays within `by` of one. */
const alongEdge = (piece, outline, by = MERGE) =>
  (piece.via ? flatten([piece]) : [0, 0.25, 0.5, 0.75, 1].map((t) => [0, 1].map((k) => piece.a[k] + (piece.b[k] - piece.a[k]) * t)))
    .every((p) => nearestOnOutline(p, outline).dist < by);

/** Whether a stretch goes further than `by` from every edge. */
const leavesEdge = (by, outline) => ({ line }) => toPieces(line).some((piece) => !alongEdge(piece, outline, by));

/** Whether a stretch goes deep enough into the paper to be a cut, not a hand wandering along an edge. */
export const isDeep = (stretch, outline) => leavesEdge(SLIT_WIDTH, outline)(stretch);

const backwards = (pieces) => pieces.map(({ a, b, via }) => ({ a: b, b: a, via })).reverse();
const bothEnds = (pieces, change) => backwards(change(backwards(change(pieces))));

/** Drop what only runs along an edge at either end of a line. */
const dropAlongEdge = (pieces, outline) => bothEnds(pieces, (way) => {
  let from = 0;
  while (from + 1 < way.length && alongEdge(way[from], outline)) from++;
  return way.slice(from);
});

/**
 * How much of the start of a line would leave a slit: { count, length }, or null if it is fine. It
 * looks at whole pieces, because the first short part of any good bend lies close to the edge.
 */
function slitAt(pieces, outline) {
  let count = 0;
  let length = 0;
  while (count < pieces.length && alongEdge(pieces[count], outline, SLIT_WIDTH)) {
    length += lengthOf(flatten([pieces[count]]));
    count++;
  }
  // A line that never leaves the edge is not a cut with a slit. It is too small, and refused as that.
  return length > SLIT_LENGTH && count < pieces.length ? { count, length } : null;
}

/**
 * Bring the start of a line to the edge. Its first stretch goes on straight to the edge, so that
 * this adds no corner. Where that would go too far, it hops to the nearest place instead. A stretch
 * that would leave a slit is dropped first.
 */
function startAtEdge(pieces, outline, wobble) {
  const slit = slitAt(pieces, outline);
  const [first, ...rest] = slit ? pieces.slice(slit.count) : pieces;
  const near = nearestOnOutline(first.a, outline);
  const from = (place) => [moveEnds(first, place, first.b), ...rest];
  if (near.dist < MERGE || first.via) return from(near.point);
  const next = simplify(flatten([first, ...rest]), wobble)[1];
  const straight = straightToEdge([first.a, next], outline);
  return from(straight && dist(straight, first.a) <= Math.max(5 * near.dist, slit ? slit.length + 1 : 0) ? straight : near.point);
}

const dropSlits = (pieces, outline, wobble) =>
  bothEnds(pieces, (way) => (slitAt(way, outline) ? startAtEdge(way, outline, wobble) : way));

const strays = (from, to, by) => from.some((p) => distToLine(p, to) > by) || to.some((p) => distToLine(p, from) > by);

/** The pieces of one stretch of `flatten(pieces)`, ending exactly where the stretch does. */
function piecesOf(pieces, { line, start, end }) {
  const flat = flatten(pieces);
  const ends = [line[0], line.at(-1)];
  const whole = [flat[0], flat.at(-1)].map((p, i) => dist(p, ends[i]) < ON_EDGE);
  const part = between(pieces, whole[0] ? 0 : start, whole[1] ? flat.length - 1 : end);
  if (!whole[0]) part[0] = moveEnds(part[0], ends[0], part[0].b);
  const last = part.length - 1;
  if (!whole[1]) part[last] = moveEnds(part[last], part[last].a, ends[1]);
  return part;
}

/** Put the start of a line exactly where the outline takes it, so that a cut is stored as it is made. */
const joinStart = (outline) => ([first, ...rest]) => {
  const { p } = joinAt(first.a, outline);
  return [dist(p, first.a) < ON_EDGE ? first : moveEnds(first, p, first.b), ...rest];
};

/**
 * Take a cut as it is written: { line, cut }, or { code, spot } if it would have to change. `line`
 * is the cut in short straight lines. `exact` allows no slip at all.
 */
function asWritten(cut, outline, exact) {
  const { maxLines, minRadius } = LIMITS;
  if (cut.points.length - 1 > maxLines) return { code: 'too-many-lines', spot: cut.points };
  const given = toPieces(cut.via ? cut.points : mergeClose(cut.points), cut.via);
  if (!given.length) return { code: 'small', spot: circle(cut.points[0]) };
  const tight = given.find((piece) => tooTight(piece, minRadius));
  if (tight) return { code: 'too-tight', spot: flatten([tight]) };

  const drawn = flatten(given);
  const all = stretchesOnPaper(drawn, outline);
  // Running along an edge cuts nothing, so it does not count as the cut unless there is no other.
  const run = all.find(leavesEdge(MERGE, outline)) ?? all[0];
  const offEdge = (p) => nearestOnOutline(p, outline).dist > (exact ? MERGE : AS_WRITTEN);
  if (exact) {
    const loose = [drawn[0], drawn.at(-1)].find(offEdge);
    if (loose) return { code: 'no-edge', spot: circle(loose) };
    if (!run) return { code: 'small', spot: circle(drawn[0]) };
    if (lengthOf(run.line) < lengthOf(drawn) - MERGE) return { code: 'meets', spot: circle(run.to ? run.line.at(-1) : run.line[0]) };
  }
  if (!run) return { code: 'no-edge', spot: circle(nearestOnOutline(drawn[0], outline).point) };

  let pieces = piecesOf(given, run);
  const loose = [[pieces[0].a, run.from], [pieces.at(-1).b, run.to]].find(([p, onEdge]) => !onEdge && offEdge(p));
  if (loose) return { code: 'no-edge', spot: circle(loose[0]) };
  pieces = bothEnds(pieces, joinStart(outline));
  // Moving an end this little can still tighten a bend that was at its limit.
  const tightened = pieces.find((piece) => tooTight(piece, minRadius));
  if (tightened) return { code: 'too-tight', spot: flatten([tightened]) };
  pieces = dropAlongEdge(pieces, outline);
  const line = flatten(pieces);
  // A corner on a line that goes straight on, however shallow, makes no more of a slit than the line itself.
  if (strays(line, flatten(dropSlits(pieces, outline, 0)), AS_WRITTEN)) return { code: exact ? 'meets' : 'slit', spot: line };
  const crossing = selfCrossing(line);
  if (crossing) return { code: 'crosses', spot: circle(crossing) };
  if (strays(flatten(dropAlongEdge(given, outline)), line, AS_WRITTEN)) return { code: 'leaves', spot: drawn };
  return { line, cut: toCut(pieces) };
}

/**
 * Make a line drawn by hand into a cut that runs from edge to edge in few enough lines and bends:
 * { cut, adjusted }, or { code, spot }.
 */
function tidy(points, outline, { wobble, reach, tidied }) {
  const { maxLines, minRadius, minOpening } = LIMITS;
  const drawn = mergeClose(points);
  if (drawn.length < 2) return { code: 'small', spot: drawn.length ? circle(drawn[0]) : null };

  // What is drawn before the line enters the paper, or after it leaves, does not count, and nor does
  // a hand that wobbles over the edge before setting off.
  const all = stretchesOnPaper(drawn, outline);
  const run = all.find((r) => isDeep(r, outline)) ?? all.find(leavesEdge(MERGE, outline)) ?? all[0];
  if (!run) return { code: 'no-edge', spot: circle(nearestOnOutline(drawn[0], outline).point) };
  const crossesAt = selfCrossing(wobble ? simplify(run.line, 1) : run.line);
  for (const [p, onEdge] of [[run.line[0], run.from], [run.line.at(-1), run.to]]) {
    if (!onEdge && nearestOnOutline(p, outline).dist > reach) return { code: 'no-edge', spot: circle(p) };
  }
  const entered = toPieces(mergeClose(run.line));
  if (!entered.length) return { code: 'small', spot: circle(run.line[0]) };
  const joined = bothEnds(dropAlongEdge(entered, outline), (way) => startAtEdge(way, outline, wobble));
  const line = flatten(joined);

  let pieces = fit(line, maxLines, wobble, minRadius);
  // A fitted piece can bulge over an edge, so it ends there instead.
  const onPaper = stretchesOnPaper(flatten(pieces), outline).sort((a, b) => lengthOf(b.line) - lengthOf(a.line))[0];
  if (!onPaper) return { code: 'small', spot: circle(line[0]) };
  pieces = piecesOf(pieces, onPaper);
  // Fitting can also bring a corner back beside the edge.
  pieces = bothEnds(dropSlits(pieces, outline, wobble), joinStart(outline)).map((piece) => loosen(piece, minRadius));
  const fitted = flatten(pieces);
  const crossing = crossesAt ?? selfCrossing(fitted);
  // Where the ends all but meet, fitting can make them cross. The reason for that is the narrow opening.
  const narrow = !crossesAt && dist(fitted[0], fitted.at(-1)) < minOpening - LIMIT_SLACK;
  if (crossing) return { code: narrow ? 'small' : 'crosses', spot: circle(crossing) };
  // Joining an end to the edge is expected, so only what happens after it counts as a change.
  return { cut: toCut(pieces), adjusted: strays(line, fitted, tidied) };
}

/**
 * Try one cut. Returns { ok: true, design, adjusted, ... } or { ok: false, code, message, spot, ... }.
 * Both also have what is known of the cut by then: `cut` is it in the design format, once it has been
 * tidied, `removed` the piece of the wedge that falls away, `splits` whether the line runs from fold
 * to fold so that either piece could go, and `falls` which of them does: 'center' or 'outside'.
 *
 * A cut is { type: 'free', points, via, falls } or { type: 'shape', shape, edge, at, height }. A line drawn
 * by hand has only `points`, and is tidied: `wobble` is how far it may stray before that counts,
 * `reach` how far its ends may be from an edge, and `tidied` how much change is worth a message.
 * `strict` takes a cut as it is written, as when loading, and refuses what a hand could never send.
 * `exact` does the same for a waiting line, whose ends are already on an edge.
 * `falls` is which piece of a splitting line was asked for by hand. Without it, the line decides. A
 * loaded cut says so itself, and keeps the centre if it says nothing.
 * `quick` is for asking whether a cut fits, not where it fails.
 */
export function tryCut(design, cut, { wobble = 0, reach = SNAP, tidied = 1, strict = false, exact = false, falls, quick = false } = {}) {
  const { outline, cuts } = design;
  let result = { cut: null, removed: null, splits: false, falls: null };
  const refuse = (code, spot = null) => ({ ok: false, code, message: message(code), spot, ...result });

  let line;
  let adjusted = false;
  let made = cut;
  if (cut.type === 'shape') {
    if (cut.height !== hold(cut.shape, cut.height)) return refuse('wrong-height');
    line = shapeLine(cut);
    const [run] = stretchesOnPaper(line, outline);
    if (!onUncutFold(outline, cut) || !run || lengthOf(run.line) < lengthOf(line) - 1e-4) return refuse(offCentre(outline, cut) ? 'shape-centre' : 'shape-off', line);
  } else {
    if (!strict && !exact) {
      const drawn = tidy(cut.points, outline, { wobble, reach, tidied });
      if (drawn.code) return refuse(drawn.code, drawn.spot);
      made = drawn.cut;
      ({ adjusted } = drawn);
      result = { ...result, cut: made };
    }
    // A cut made by hand passes the same rules as a loaded one, so it can always be loaded again.
    const read = asWritten(made, outline, exact);
    if (read.code) return refuse(read.code, read.spot);
    ({ line, cut: made } = read);
  }

  const parts = divide(outline, line, strict ? cut.falls ?? 'outside' : falls);
  if (cut.falls && strict && !parts.splits) return refuse('not-across', line);
  const { kept } = parts;
  result = { ...result, removed: parts.removed, splits: parts.splits, falls: parts.falls };
  const snips = parts.falls === 'center';
  if (snips) made = { ...made, falls: 'center' };

  if (!kept && hasHole(outline)) {
    const ends = [line[0], line.at(-1)].sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
    return refuse('joins', circle(ends[0]));
  }
  const near = distToLine([0, 0], line) + LIMIT_SLACK;
  // Once the centre is gone there is nothing left to nibble at, but a middle that stays has to be worth keeping.
  if (!snips && near < LIMITS.centre && (parts.splits || !hasHole(outline))) {
    const nearest = line.slice(1).map((p, i) => closestToCentre(line[i], p)).sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0];
    if (cut.type === 'shape') return refuse('shape-centre', circle(nearest));
    // A loaded design has nothing to flip.
    return refuse(parts.splits && !strict ? 'tiny-middle' : 'centre', circle(nearest));
  }
  const { removed } = parts;
  // Scissors that cut the middle off cross the whole cone, so there is no narrow opening to get into. The
  // first tip can be any shape. After that a ring falls away, and has to be wide enough to cut off.
  if (snips && near < LIMITS.tip) return refuse('near-tip', removed.length > 2 ? removed : circle(line[0]));
  const narrow = !snips && dist(line[0], line.at(-1)) < LIMITS.minOpening - LIMIT_SLACK;
  const small = narrow || ((!snips || hasHole(outline)) && !fitsCircle(removed, LIMITS.minCircle));
  if (small || removed.length < 3 || Math.abs(area(removed)) < 0.01) return refuse('small', removed.length > 2 ? removed : circle(line[0]));

  const pinched = pinch(kept);
  if (pinched) return refuse('bridge', circle(pinched));
  const weak = weakSpot(kept, LIMITS.bridge, line, quick);
  if (weak) return refuse('bridge', weak);

  return { ok: true, adjusted, ...result, cut: made, design: { cuts: [...cuts, made], outline: kept } };
}

/**
 * What a line does to the paper: { kept, removed, splits, falls }. If only one piece can make a flake,
 * that one stays. If both can, `splits` is true, and `falls` is the one that comes away: 'center' or
 * 'outside', as asked for, or else whichever the line lies nearer to. `kept` is null if neither can.
 */
function divide(outline, line, asked) {
  const [middle, rest] = split(outline, line);
  if (!middle.whole || !rest.whole) {
    const [stays, goes] = middle.whole ? [middle, rest] : [rest, middle];
    return { kept: stays.whole, removed: stays.whole && goes.p, splits: false, falls: null };
  }
  const falls = asked ?? (nearerMiddle(line, outline) ? 'center' : 'outside');
  const [stays, goes] = falls === 'center' ? [rest, middle] : [middle, rest];
  return { kept: stays.whole, removed: goes.p, splits: true, falls };
}

/** Whether a line lies, on average, nearer to the centre or the hole's edge than to the outside. */
function nearerMiddle(line, outline) {
  const edges = openEdges(outline);
  const from = (side) => edges.find((edge) => sideOf(edge[0]) === side && sideOf(edge.at(-1)) !== side);
  const [outside, middle] = [from('point'), from('valley') ?? [[0, 0], [0, 0]]];
  let sum = 0;
  line.slice(1).forEach((b, i) => {
    // Its middle, for each short part, weighed by how long that is.
    const n = Math.ceil(dist(line[i], b));
    for (let k = 0; k < n; k++) {
      const p = lerp(line[i], b, (k + 0.5) / n);
      sum += (dist(line[i], b) / n) * (distToLine(p, outside) - distToLine(p, middle));
    }
  });
  return sum > 0;
}

/** How much paper a line would take, or 0 if it cannot be a cut, and whether it splits the flake in two. */
export function removedBy(outline, line, falls) {
  const { removed, splits } = divide(outline, line, falls);
  return { removed: Math.abs(area(removed || [])), splits };
}

function closestToCentre(a, b) {
  const d = [b[0] - a[0], b[1] - a[1]];
  const t = Math.min(1, Math.max(0, -(a[0] * d[0] + a[1] * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1)));
  return [a[0] + t * d[0], a[1] + t * d[1]];
}

/** Whether a shape has at least `strip` mm of paper on every side, to each edge and to its own mirror image. It may still not be a cut. */
function hasRoom(outline, cut, strip) {
  const line = shapeLine(cut);
  const far = (from, to) => from.every((p) => distToLine(p, to) >= strip - LIMIT_SLACK);
  // Across the other fold it meets its own mirror image.
  return line.every((p) => 2 * offFold(p, cut.edge === 'point' ? 'valley' : 'point') >= strip - LIMIT_SLACK)
    && openEdges(outline).every((edge) => far(line, edge) && far(edge, line));
}

/** Whether a shape has so much paper on every side that it adds no tightness to the scale. */
export const isRoomy = (outline, cut) => hasRoom(outline, cut, SCORE.tightness[0].strip);

/** The first of these cuts that fits and is roomy, or else the first that fits, or null. */
function bestOf(design, cuts) {
  let tight = null;
  for (const cut of cuts) {
    // Whether it is roomy is quick to see, and whether it fits is not.
    if (tight && !isRoomy(design.outline, cut)) continue;
    if (!tryCut(design, cut, { quick: true }).ok) continue;
    if (tight || isRoomy(design.outline, cut)) return cut;
    tight = cut;
  }
  return tight;
}

const SMALLER = 2; // mm between the sizes tried

/**
 * Where a shape first goes, or null: at the size wanted, or else at the largest smaller size that fits anywhere. At
 * that size it is the first roomy place, or else the first where it fits, trying the fold `first` before the other.
 * Working inwards from the outside leaves the most room for further shapes.
 */
export function firstFit(design, shape, wanted, first = 'point') {
  const { outline } = design;
  const [smallest] = SHAPES[shape].sizes;
  const folds = first === 'point' ? ['point', 'valley'] : ['valley', 'point'];
  for (let height = hold(shape, wanted); ; height = Math.max(smallest, height - SMALLER)) {
    const places = [];
    for (const edge of folds) {
      for (let at = RADIUS - Math.ceil(height * 0.7); at >= LIMITS.centre; at -= 0.5) places.push({ type: 'shape', shape, edge, at, height });
    }
    // Whether a cut fits is slow to see, so what plainly cannot is left out first: a strip under the limit never holds.
    const best = bestOf(design, places.filter((cut) => onUncutFold(outline, cut) && hasRoom(outline, cut, LIMITS.bridge - LIMIT_SLACK)));
    if (best || height === smallest) return best;
  }
}

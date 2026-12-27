// The one gate every cut passes through, whether drawn, placed or loaded.
import ClipperLib from 'clipper-lib';
import {
  AS_WRITTEN, DIFFICULTIES, LIMIT_SLACK, MAX_SLIVER, MERGE, ON_EDGE, RADIUS, SHAPES, SLIT_LENGTH, SLIT_WIDTH, SNAP,
} from './config.js';
import {
  VALLEY, area, dist, distToLine, freshOutline, mergeClose, nearestOnOutline, pinch, selfCrossing,
  simplify, simplifyTo, split, straightToEdge, stretchesOnPaper, unfold,
} from './geometry.js';

/** A design is { difficulty, cuts, outline }. It is never changed in place. */
export const newDesign = (difficulty) => ({ difficulty, cuts: [], outline: freshOutline() });

export function message(code, difficulty) {
  const { name, maxCuts, maxLines } = DIFFICULTIES[difficulty];
  return {
    'no-edge': 'Scissors have to start and finish at an edge. Take the line to an edge.',
    centre: 'That would cut into the centre, which holds the flake together. Stay outside the marked area.',
    bridge: 'That leaves a strip too thin to survive. Leave more paper here.',
    small: 'That is too small to cut through 12 layers. Make it bigger.',
    crosses: 'The line crosses itself. Try a simpler one.',
    'shape-off': 'A shape needs uncut fold behind it. Slide it along.',
    'shape-none': 'There is no room left for this shape. Try a smaller one, or undo a cut.',
    'no-cuts-left': `All ${maxCuts} cuts are used. Undo one to change it.`,
    tidied: 'Tidied your cut so scissors can follow it. Undo if it is not what you wanted.',
    // Only a loaded design can meet these. By hand, lines are tidied and heights are offered.
    leaves: 'That line leaves the paper, or touches an edge, part way. Each cut runs from one edge to the next.',
    slit: 'That cut runs so close to an edge that it leaves a thin slit scissors cannot follow. Start or finish it where it turns away from the edge.',
    'too-many-lines': `That cut has too many corners. ${name} allows ${maxLines} straight lines in one cut.`,
    'wrong-height': `That shape is not a size ${name} offers.`,
  }[code];
}

// ---- Shrinking and growing outlines, in Clipper's integers ----

const SCALE = 10000;
const toInts = (loops) => loops.map((loop) => loop.map(([x, y]) => ({ X: Math.round(x * SCALE), Y: Math.round(y * SCALE) })));
const toMm = (path) => path.map(({ X, Y }) => [X / SCALE, Y / SCALE]);

function offset(paths, by) {
  const tool = new ClipperLib.ClipperOffset(2, 0.01 * SCALE);
  tool.AddPaths(paths, ClipperLib.JoinType.jtRound, ClipperLib.EndType.etClosedPolygon);
  const out = [];
  tool.Execute(out, by * SCALE);
  return out;
}

function combine(type, subject, clip) {
  const tool = new ClipperLib.Clipper();
  tool.AddPaths(subject, ClipperLib.PolyType.ptSubject, true);
  tool.AddPaths(clip, ClipperLib.PolyType.ptClip, true);
  const out = [];
  const fill = ClipperLib.PolyFillType.pftNonZero;
  tool.Execute(type, out, fill, fill);
  return out;
}
const { ctDifference, ctIntersection } = ClipperLib.ClipType;

const areaMm = (path) => ClipperLib.Clipper.Area(path) / SCALE ** 2;
const real = (paths) => paths.filter((p) => Math.abs(areaMm(p)) > 0.01);

const fitsCircle = (piece, diameter) =>
  offset(toInts([area(piece) > 0 ? piece : [...piece].reverse()]), -(diameter - LIMIT_SLACK) / 2).length > 0;

/**
 * The bridge test. Returns null if the flake is strong enough, or the weak area on the wedge.
 * Finding that area is the slow part, so `quick` returns the new cut's own line instead.
 */
function weakSpot(outline, bridge, near, quick) {
  const loops = unfold(outline);
  const flake = toInts(loops);
  const shrunk = real(offset(flake, -(bridge - LIMIT_SLACK) / 2));
  const outers = shrunk.filter((p) => areaMm(p) > 0);
  const strong =
    outers.length === 1 &&
    shrunk.length === loops.length &&
    ClipperLib.Clipper.PointInPolygon({ X: 0, Y: 0 }, outers[0]) !== 0 &&
    // Twice the slack, because Clipper draws the round growth as short straight lines.
    combine(ctDifference, flake, offset(shrunk, MAX_SLIVER + 2 * LIMIT_SLACK)).every((p) => Math.abs(areaMm(p)) < 1e-4);
  if (strong) return null;
  if (quick) return near;

  // What does not come back when the shrunken flake is grown again was too thin.
  const wedge = toInts([[[0, 0], [200, 0], [200 * VALLEY[0], 200 * VALLEY[1]]]]);
  const regrown = shrunk.length ? offset(shrunk, bridge / 2 + 0.05) : [];
  const lost = combine(ctIntersection, combine(ctDifference, flake, regrown), wedge)
    .filter((p) => areaMm(p) > 0.3)
    .map((p) => ({ line: toMm(p), size: areaMm(p) }));
  const touching = lost.filter(({ line }) => line.some((p) => distToLine(p, near) < 0.5));
  const worst = (touching.length ? touching : lost).sort((a, b) => b.size - a.size)[0];
  return worst ? worst.line : near;
}

// ---- Cuts ----

export function shapeLine({ shape, edge, at, height }) {
  const along = edge === 'point' ? [1, 0] : VALLEY;
  const out = edge === 'point' ? [0, 1] : [VALLEY[1], -VALLEY[0]];
  return SHAPES[shape].half.map(([u, v]) =>
    [0, 1].map((k) => (at + u * height) * along[k] + v * height * out[k]));
}

const lengthOf = (line) => line.slice(1).reduce((sum, p, i) => sum + dist(p, line[i]), 0);
const circle = ([x, y], r = 4) =>
  Array.from({ length: 24 }, (_, i) => [x + r * Math.cos((i * Math.PI) / 12), y + r * Math.sin((i * Math.PI) / 12)]);

/** Whether a straight line lies along an edge, where it cuts nothing, or stays within `by` of one. */
const alongEdge = (a, b, outline, by = MERGE) =>
  [0, 0.25, 0.5, 0.75, 1].every((t) => nearestOnOutline([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], outline).dist < by);

/** Drop what only runs along an edge at either end of a line. */
function dropAlongEdge(line, outline) {
  let [from, to] = [0, line.length - 1];
  while (from + 1 < to && alongEdge(line[from], line[from + 1], outline)) from++;
  while (to - 1 > from && alongEdge(line[to - 1], line[to], outline)) to--;
  return line.slice(from, to + 1);
}

/** How much of the start of a line would leave a slit: { corners, length }, or null if it is fine. */
function slitAt(line, outline) {
  let corners = 0;
  let length = 0;
  while (corners + 1 < line.length && alongEdge(line[corners], line[corners + 1], outline, SLIT_WIDTH)) {
    length += dist(line[corners], line[corners + 1]);
    corners++;
  }
  // A line that never leaves the edge is not a cut with a slit. It is too small, and refused as that.
  return length > SLIT_LENGTH && corners + 1 < line.length ? { corners, length } : null;
}

/**
 * Bring the start of a hand-drawn line to the edge. Its first stretch goes on straight to the edge,
 * so that this adds no corner. Where that would go too far, it hops to the nearest place instead.
 * A stretch that would leave a slit is dropped first.
 */
function startAtEdge(line, outline, maxLines, wobble) {
  const slit = slitAt(line, outline);
  const rest = slit ? line.slice(slit.corners) : line;
  const near = nearestOnOutline(rest[0], outline);
  if (near.dist < MERGE) return [near.point, ...rest.slice(1)];
  const turn = simplify(rest, wobble)[1];
  const straight = straightToEdge([rest[0], turn], outline);
  if (straight && dist(straight, rest[0]) <= Math.max(5 * near.dist, slit ? slit.length + 1 : 0)) return [straight, ...rest.slice(1)];
  const hop = [near.point, ...rest.slice(1)];
  // The hop is not the person's own corner, so it may not cost them one.
  return simplify(hop, wobble).length - 1 > maxLines ? [near.point, ...rest.slice(rest.indexOf(turn))] : hop;
}

const bothEnds = (line, change) => [...change([...change(line)].reverse())].reverse();

const strays = (from, to, by) => from.some((p) => distToLine(p, to) > by) || to.some((p) => distToLine(p, from) > by);

/**
 * Make a drawn line into one that runs from edge to edge in few enough straight lines.
 * `wobble` is how far a hand-drawn line may stray from straight before a corner counts.
 * `strict` refuses a line that would not be cut as it is written.
 */
function tidy(drawn, outline, maxLines, wobble, strict) {
  let line = mergeClose(drawn);
  if (line.length < 2) return { code: 'small', spot: line.length ? circle(line[0]) : null };

  const all = stretchesOnPaper(line, outline);
  // Running along an edge cuts nothing, so it does not count as the cut unless there is no other.
  const cutting = all.filter((r) => r.line.slice(1).some((p, i) => !alongEdge(r.line[i], p, outline)));
  const runs = cutting.length ? cutting : all;
  // A hand that wobbles over the edge before setting off has not made a cut yet.
  const deep = (r) => r.line.slice(1).some((p, i) => !alongEdge(r.line[i], p, outline, SLIT_WIDTH));
  const run = (!strict && runs.find(deep)) || runs[0];
  if (!run) return { code: 'no-edge', spot: circle(nearestOnOutline(line[0], outline).point) };

  // What is drawn before the line enters the paper, or after it leaves, does not count.
  const drawnOnPaper = run.line;
  const crossesAt = selfCrossing(wobble ? simplify(drawnOnPaper, 1) : drawnOnPaper);
  line = [...drawnOnPaper];
  for (const [i, onEdge] of [[0, run.from], [line.length - 1, run.to]]) {
    if (onEdge) continue;
    const near = nearestOnOutline(line[i], outline);
    if (near.dist > (strict ? AS_WRITTEN : SNAP)) return { code: 'no-edge', spot: circle(line[i]) };
    if (strict) line[i] = near.point;
  }
  line = dropAlongEdge(mergeClose(line), outline);
  const start = (way) => startAtEdge(way, outline, maxLines, wobble);
  const dropSlits = (whole) => bothEnds(whole, (way) => (slitAt(way, outline) ? start(way) : way));
  if (!strict) line = bothEnds(line, start);
  // A corner on a line that goes straight on, however shallow, makes no more of a slit than the line itself.
  else if (strays(line, dropSlits(line), AS_WRITTEN)) return { code: 'slit', spot: drawn };
  const snapped = line;
  line = simplifyTo(line, maxLines, wobble);
  // Straightening can carry the line over a notch, so it again ends where it first leaves.
  const [again] = stretchesOnPaper(line, outline);
  if (!again) return { code: 'small', spot: circle(line[0]) };
  if (lengthOf(again.line) < lengthOf(line) - ON_EDGE) line = mergeClose(again.line);
  // Straightening can also bring a corner back beside the edge.
  if (!strict) line = dropSlits(line);

  const crossing = crossesAt ?? selfCrossing(line);
  if (crossing) return { code: 'crosses', spot: circle(crossing) };
  if (strict && strays(dropAlongEdge(mergeClose(drawn), outline), line, AS_WRITTEN)) return { code: 'leaves', spot: drawn };
  // Snapping an end to the edge is expected, so only what happens after it counts as a change.
  return { line, adjusted: strays(snapped, line, 1) };
}

/**
 * Try one cut. Returns { ok: true, design, adjusted } or { ok: false, code, message, spot }.
 *
 * A cut is { type: 'free', points } or { type: 'shape', shape, edge, at, height }.
 * `wobble` is only given for lines dragged by hand; `strict` refuses what a hand could never send.
 * `quick` is for asking whether a cut fits, not where it fails.
 */
export function tryCut(design, cut, { wobble = 0, strict = false, quick = false } = {}) {
  const { difficulty, outline, cuts } = design;
  const limits = DIFFICULTIES[difficulty];
  const refuse = (code, spot = null) => ({ ok: false, code, message: message(code, difficulty), spot });

  if (cuts.length >= limits.maxCuts) return refuse('no-cuts-left');

  let line;
  let adjusted = false;
  let made = cut;
  if (cut.type === 'shape') {
    if (!limits.heights.includes(cut.height)) return refuse('wrong-height');
    line = shapeLine(cut);
    const far = cut.at + cut.height * SHAPES[cut.shape].half.at(-1)[0];
    const reach = ({ p }) => Math.hypot(...p);
    const onFold = outline.some((v, i) => {
      const [a, b] = [reach(v), reach(outline[(i + 1) % outline.length])];
      return v.edge === cut.edge && Math.min(a, b) <= cut.at + ON_EDGE && far <= Math.max(a, b) + ON_EDGE;
    });
    const [run] = stretchesOnPaper(line, outline);
    if (!onFold || !run || lengthOf(run.line) < lengthOf(line) - 1e-4) return refuse('shape-off', line);
  } else {
    if (strict && cut.points.length - 1 > limits.maxLines) return refuse('too-many-lines', cut.points);
    const tidied = tidy(cut.points, outline, limits.maxLines, wobble, strict);
    if (tidied.code) return refuse(tidied.code, tidied.spot);
    ({ line, adjusted } = tidied);
    made = { type: 'free', points: line };
  }

  if (distToLine([0, 0], line) < limits.centre - LIMIT_SLACK) {
    const nearest = line.slice(1).map((p, i) => closestToCentre(line[i], p)).sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0];
    return refuse('centre', circle(nearest));
  }

  const { kept, removed } = split(outline, line);
  if (
    dist(line[0], line.at(-1)) < limits.minOpening - LIMIT_SLACK ||
    removed.length < 3 || Math.abs(area(removed)) < 0.01 || !fitsCircle(removed, limits.minCircle)
  ) return refuse('small', removed.length > 2 ? removed : circle(line[0]));

  const pinched = pinch(kept);
  if (pinched) return refuse('bridge', circle(pinched));
  const weak = weakSpot(kept, limits.bridge, line, quick);
  if (weak) return refuse('bridge', weak);

  return { ok: true, adjusted, design: { difficulty, cuts: [...cuts, made], outline: kept } };
}

function closestToCentre(a, b) {
  const d = [b[0] - a[0], b[1] - a[1]];
  const t = Math.min(1, Math.max(0, -(a[0] * d[0] + a[1] * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1)));
  return [a[0] + t * d[0], a[1] + t * d[1]];
}

/**
 * The first place a shape fits, or null. Working inwards from the outside of the flake, along the
 * point edge first, leaves the most room for further shapes.
 */
export function firstFit(design, shape, height) {
  if (design.cuts.length >= DIFFICULTIES[design.difficulty].maxCuts) return null;
  for (const edge of ['point', 'valley']) {
    for (let at = RADIUS - Math.ceil(height * 0.7); at >= DIFFICULTIES[design.difficulty].centre; at -= 0.5) {
      const cut = { type: 'shape', shape, edge, at, height };
      if (tryCut(design, cut, { quick: true }).ok) return cut;
    }
  }
  return null;
}

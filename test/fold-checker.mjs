// Folds and cuts a printed sheet the way a person would, using only what is printed on it.
//
// This is deliberately independent: it imports nothing from src/ and no geometry library, and was
// written from the fold sequence in spec.md. It works in mm, y up, with the centre dot at (0, 0).
//
// A sheet is { paper: [pt x 4], folds: [[a, b], ...], letters: [{ n, p }], cuts: [polyline], outer: loop, waste: [loop] }.
// `paper` is the real sheet, edge to edge. `outer` is the outermost cut line, where the top is chopped off.

const TOLERANCE = 0.5;
const STEP = 0.25;
const FAR = 100; // where an angle is measured as a distance

/** A sheet of paper, edge to edge, with the centre dot in the middle. */
const whole = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
export const LETTER = whole(215.9, 279.4);
export const A4 = whole(210, 297);

const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const minus = (a, b) => [a[0] - b[0], a[1] - b[1]];
const times = (a, s) => [a[0] * s, a[1] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const det = (a, b) => a[0] * b[1] - a[1] * b[0];
const size = (a) => Math.hypot(a[0], a[1]);
const unit = (a) => times(a, 1 / size(a));
const angle = (a) => (Math.atan2(a[1], a[0]) * 180) / Math.PI;

// ---- 2 x 2 matrices: every fold goes through the centre, so nothing ever shifts ----
const apply = (m, p) => [m[0] * p[0] + m[1] * p[1], m[2] * p[0] + m[3] * p[1]];
const compose = (m, n) => [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3]];
const undo = (m) => [m[0], m[2], m[1], m[3]]; // reflections and turns only
const reflection = (d) => {
  const [x, y] = unit(d);
  return [x * x - y * y, 2 * x * y, 2 * x * y, y * y - x * x];
};
const turnTo = (d) => {
  const [x, y] = unit(d); // takes d to the +x axis
  return [x, y, -y, x];
};

export function gap(p, segments) {
  // Most of the proof's time goes here, so it is written out in plain numbers.
  const x = p[0];
  const y = p[1];
  let best = Infinity;
  for (let i = 0; i < segments.length; i++) {
    const a = segments[i][0];
    const b = segments[i][1];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    const ex = x - a[0] - t * dx;
    const ey = y - a[1] - t * dy;
    best = Math.min(best, ex * ex + ey * ey);
  }
  return Math.sqrt(best);
}

const CELL = 4;
/**
 * The same answer as `gap` for many points against one set of segments. Each segment is filed under
 * every square its box touches, and squares are searched outwards until nothing nearer can be left. If all that matters
 * is whether something is as near as `enough`, the search ends there, and the answer may be too large but is no more than that.
 */
function searcher(segments) {
  const filed = new Map();
  const at = (v) => Math.floor(v / CELL);
  const key = (i, j) => `${i},${j}`;
  let reach = 0;
  for (const s of segments) {
    const [xs, ys] = [0, 1].map((k) => [at(Math.min(s[0][k], s[1][k])), at(Math.max(s[0][k], s[1][k]))]);
    reach = Math.max(reach, ...[...xs, ...ys].map(Math.abs));
    for (let i = xs[0]; i <= xs[1]; i++) {
      for (let j = ys[0]; j <= ys[1]; j++) {
        if (!filed.has(key(i, j))) filed.set(key(i, j), []);
        filed.get(key(i, j)).push(s);
      }
    }
  }
  return (p, enough) => {
    const [x, y] = [at(p[0]), at(p[1])];
    const last = reach + Math.max(Math.abs(x), Math.abs(y));
    let best = Infinity;
    // What is not filed within `ring` squares is more than `ring` squares away.
    for (let ring = 0; ring <= last; ring++) {
      for (let i = x - ring; i <= x + ring; i++) {
        const step = Math.abs(i - x) === ring ? 1 : 2 * ring;
        for (let j = y - ring; j <= y + ring; j += step) {
          const here = filed.get(key(i, j));
          if (here) best = Math.min(best, gap(p, here));
        }
      }
      if (best <= ring * CELL || best <= enough) break;
    }
    return best;
  };
}

/** The distance from any point to the nearest of these segments. */
export function nearest(segments) {
  const near = searcher(segments);
  return (p) => near(p, 0); // and nothing else, so that it can be given to `map`
}

export const sidesOf = (loop, closed = true) =>
  loop.slice(0, closed ? undefined : -1).map((p, i) => [p, loop[(i + 1) % loop.length]]);

export const walk = (segments) =>
  segments.flatMap(([a, b]) => {
    const n = Math.max(1, Math.ceil(size(minus(b, a)) / STEP));
    return Array.from({ length: n + 1 }, (_, i) => add(a, times(minus(b, a), i / n)));
  });

export function inside(p, loops) {
  let odd = false;
  for (const loop of loops) {
    for (let i = 0; i < loop.length; i++) {
      const [a, b] = [loop[i], loop[(i + 1) % loop.length]];
      if (a[1] > p[1] !== b[1] > p[1] && p[0] < a[0] + ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1])) odd = !odd;
    }
  }
  return odd;
}

/** Largest distance from any point of one set of lines to the other set. */
export function worstGap(from, to) {
  const near = searcher(to);
  let worst = 0;
  for (const p of walk(from)) worst = Math.max(worst, near(p, worst));
  return worst;
}

const clipSide = (poly, d, keepLeft) => {
  const side = (p) => (keepLeft ? 1 : -1) * det(d, p);
  const out = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length];
    const [sa, sb] = [side(a), side(b)];
    if (sa >= -1e-9) out.push(a);
    if ((sa > 1e-9 && sb < -1e-9) || (sa < -1e-9 && sb > 1e-9)) out.push(add(a, times(minus(b, a), sa / (sa - sb))));
  });
  return out;
};
const areaOf = (poly) => Math.abs(poly.reduce((s, p, i) => s + det(p, poly[(i + 1) % poly.length]), 0) / 2);

/** The part of a segment within a convex polygon, or null. */
function clipSegment([a, b], poly) {
  const wind = Math.sign(poly.reduce((s, p, i) => s + det(p, poly[(i + 1) % poly.length]), 0));
  let [lo, hi] = [0, 1];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i];
    const e = minus(poly[(i + 1) % poly.length], p);
    const sa = wind * det(e, minus(a, p));
    const sb = wind * det(e, minus(b, p));
    if (sa < 0 && sb < 0) return null;
    if (sa < 0) lo = Math.max(lo, sa / (sa - sb));
    if (sb < 0) hi = Math.min(hi, sa / (sa - sb));
  }
  const at = (t) => add(a, times(minus(b, a), t));
  return hi - lo > 1e-9 ? [at(lo), at(hi)] : null;
}

const fail = (why) => {
  throw new Error(`Sheet cannot be folded as printed: ${why}`);
};

/** Read which letter is printed beside each fold line. Every end of every line must carry one. */
function readFoldLetters({ folds, letters }) {
  const rays = folds.flatMap(([a, b]) => {
    if (gap([0, 0], [[a, b]]) > TOLERANCE) fail('a fold line misses the centre dot');
    if (Math.min(size(a), size(b)) < 1) fail('a fold line stops at the centre');
    return [{ d: unit(a), found: [] }, { d: unit(b), found: [] }];
  });
  for (const { n, p } of letters) {
    const offBy = (r) => Math.acos(Math.min(1, dot(r.d, unit(p))));
    rays.reduce((best, r) => (offBy(r) < offBy(best) ? r : best)).found.push(n);
  }
  for (const r of rays) {
    if (r.found.length !== 1) fail(`a fold line carries ${r.found.length} letters at one end`);
    [r.n] = r.found;
  }
  return rays;
}

/**
 * Follow the printed steps. Returns 12 faces, bottom first: { poly, map, printedUp }.
 * `stages`, if given, is filled with what the paper looks like on the way: its layers, the fold
 * lines it shows by letter, the cut lines in sight, and which part of the page faces each way.
 */
export function fold(sheet, stages = {}) {
  const rays = readFoldLetters(sheet);
  // The page lies on the table as it was printed, facing up.
  let faces = [{ poly: sheet.paper, map: [1, 0, 0, 1], printedUp: true }];

  const shown = (n, face) =>
    rays.filter((r) => r.n === n).map((r) => apply(face.map, r.d)).filter((d) => {
      // Is the ray on this face, and not merely along its side?
      const probe = times(d, 20);
      return inside(probe, [face.poly]) || sidesOf(face.poly).some((s) => gap(probe, [s]) < 1e-6);
    });
  /** Fold what lies left (or right) of direction d, over the front or behind. */
  const foldAlong = (d, left, n, behind) => {
    const mirror = reflection(d);
    const [stay, move] = [[], []];
    for (const face of faces) {
      const still = clipSide(face.poly, d, !left);
      const moved = clipSide(face.poly, d, left);
      const creased = areaOf(still) > 1 && areaOf(moved) > 1;
      if (creased && !shown(n, face).some((r) => Math.min(size(minus(r, d)), size(add(r, d))) * FAR < TOLERANCE)) {
        fail(`a layer has no line ${n} where that fold creases it`);
      }
      if (areaOf(still) > 1) stay.push({ ...face, poly: still });
      if (areaOf(moved) > 1) move.push({ poly: moved.map((p) => apply(mirror, p)), map: compose(mirror, face.map), printedUp: !face.printedUp });
    }
    move.reverse(); // what was nearest the fold's inside stays nearest it
    faces = behind ? [...move, ...stay] : [...stay, ...move];
  };
  const record = (name) => {
    const [front, back] = [faces.at(-1), faces[0]];
    const onPage = (f) => ({ part: f.poly.map((p) => apply(undo(f.map), p)), map: f.map });
    stages[name] = {
      layers: faces.map((f) => f.poly),
      rays: Object.fromEntries(['A', 'B', 'C'].map((n) => [n, faces.flatMap((f) => shown(n, f))])),
      printed: faces.filter((f) => f.printedUp).flatMap((f) => printedOn(f, sheet)),
      front: front.printedUp ? onPage(front) : null,
      back: back.printedUp ? null : onPage(back),
    };
  };
  const isLevel = (d) => Math.abs(d[1]) * FAR < TOLERANCE;

  // Fold A: in half the short way across, the top half behind.
  const ones = shown('A', faces[0]);
  if (ones.length !== 2 || size(add(ones[0], ones[1])) * FAR > TOLERANCE) fail('line A is not one straight line');
  if (!isLevel(ones[0])) fail('line A does not run the short way across');
  foldAlong(ones.find((d) => d[0] > 0), true, 'A', true);
  if (faces.length !== 2) fail('fold A does not make a half');
  record('half');

  // Fold B: in half again, the right half behind.
  const twos = shown('B', faces.at(-1));
  if (twos.length !== 1) fail(`the half shows ${twos.length} lines lettered B, not 1`);
  if (Math.abs(twos[0][0]) * FAR > TOLERANCE) fail('line B is not square to line A');
  foldAlong(twos[0], true, 'B', true);
  if (faces.length !== 4) fail('fold B does not make quarters');
  record('quarter');

  // Fold C: the top third over the front, then the right third on top of it.
  const thirds = shown('C', faces.at(-1)).sort((a, b) => a[0] - b[0]); // shallow line first
  if (thirds.length !== 2) fail(`the quarter shows ${thirds.length} lines lettered C, not 2`);
  foldAlong(thirds[0], false, 'C', false);
  record('top third over');
  foldAlong(thirds[1], true, 'C', false);
  record('cone');

  if (faces.length !== 12) fail(`it has ${faces.length} layers, not 12`);
  const spans = faces.map((f) => {
    const arms = f.poly.filter((p) => size(p) > 1).map((p) => (angle(p) + 360) % 360);
    return [Math.min(...arms), Math.max(...arms)];
  });
  for (const span of spans) {
    for (const i of [0, 1]) {
      if (Math.abs(span[i] - spans[11][i]) * (Math.PI / 180) * FAR > TOLERANCE) fail('the layers do not line up');
    }
  }

  // Chop: every layer ends at the outer cut line on the top face.
  const top = faces[11];
  const [low, high] = spans[11].map((deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)]);
  const chopped = clipSide(clipSide(sheet.outer.map((p) => apply(top.map, p)), low, true), high, false);
  const turnOver = (points) => points.map(([x, y]) => [-x, y]);
  stages['chopped, from the back'] = {
    layers: [turnOver(chopped)], printed: printedOn(faces[0], sheet).map(turnOver), rays: { A: [], B: [], C: [] },
  };
  return faces;
}

/** Cut lines printed on one face, in the folded position. */
const printedOn = (face, sheet) => {
  const back = face.poly.map((p) => apply(undo(face.map), p));
  return sheet.cuts
    .flatMap((line) => sidesOf(line, false))
    .map((s) => clipSegment(s, back))
    .filter(Boolean)
    .map((s) => s.map((p) => apply(face.map, p)));
};

/** Compare two sets of lines both ways, ignoring what lies along the sides of the wedge. */
const apart = (a, b) => (a.length && b.length ? Math.max(worstGap(a, b), worstGap(b, a)) : Infinity);

/**
 * Fold the sheet, cut away what is hatched on the top face through all 12 layers, and unfold.
 * Throws if the sheet cannot be followed. Returns the outline of the real flake as short pieces,
 * in sheet position, and `keeps(p)`, which says whether a point of the sheet survives.
 */
export function foldAndCut(sheet) {
  const faces = fold(sheet);
  const top = faces[11];
  const bottom = faces[0];
  if (!top.printedUp || bottom.printedUp) fail('the print is not on the outside');

  const guide = printedOn(top, sheet);
  if (!guide.length || !printedOn(bottom, sheet).length) fail('an outer face shows no cut lines');
  faces.forEach((face, i) => {
    const g = apart(printedOn(face, sheet), guide);
    if (g > TOLERANCE) fail(`cut lines on layer ${i + 1} are ${g.toFixed(2)} mm from those on top`);
  });

  // What falls away is read from the top face only.
  const toTop = undo(top.map);
  // Whatever is outside the chop comes away too, on every layer, however far it sticks out.
  const goes = (p) => inside(p, sheet.waste) || !inside(p, [sheet.outer]);
  const hatched = (folded) => goes(apply(toTop, folded));
  const back = top.poly.map((p) => apply(toTop, p));
  const edges = [];
  // Two loops can share part of a side, so each side is judged piece by piece between their corners.
  const loops = [...sheet.waste, sheet.outer];
  const pieces = loops.flatMap((loop) => sidesOf(loop)).flatMap(([a, b]) => {
    const d = minus(b, a);
    const stops = loops.flat().filter((p) => gap(p, [[a, b]]) < 0.01).map((p) => dot(minus(p, a), d) / (dot(d, d) || 1));
    const at = [0, ...stops.filter((t) => t > 0 && t < 1).sort((x, y) => x - y), 1].map((t) => add(a, times(d, t)));
    return sidesOf(at, false);
  });
  for (const piece of pieces) {
    const s = clipSegment(piece, back);
    if (!s || size(minus(s[1], s[0])) < 0.01) continue;
    // An edge of the flake has something that falls away on one side and paper that stays on the other.
    const m = times(add(s[0], s[1]), 0.5);
    const n = times(unit([-(s[1][1] - s[0][1]), s[1][0] - s[0][0]]), 0.01);
    const [p, q] = [add(m, n), minus(m, n)];
    if (goes(p) !== goes(q)) edges.push(s.map((x) => apply(top.map, x)));
  }
  const drift = apart(edges, guide);
  if (drift > TOLERANCE) fail(`the hatching stops ${drift.toFixed(2)} mm from the cut lines`);
  // Unfolded, what stays is one flake only if some of it lies along each side of the cone. A hole in the
  // middle is cut on a line right across the cone, so hatching there with no such line fails above.
  const sides = top.poly.filter((p) => size(p) > 1).map(unit);
  const middle = unit(sides.reduce(add));
  for (const d of sides) {
    const along = Array.from({ length: 199 }, (_, i) => add(times(d, (i + 1) / 2), times(minus(middle, d), 0.05)));
    if (along.every(hatched)) fail('nothing is left along one side of the cone');
  }

  return {
    top: { cuts: guide, span: top.poly.filter((p) => size(p) > 1).map((p) => unit(p)), b: rayOnTop(sheet, top) },
    outline: faces.flatMap((f) => edges.map((s) => s.map((p) => apply(undo(f.map), p)))),
    keeps: (p) => {
      const face = faces.find((f) => inside(p, [f.poly.map((q) => apply(undo(f.map), q))]));
      return Boolean(face) && !hatched(apply(face.map, p));
    },
  };
}

/** Where line B lies on the top of the cone. */
const rayOnTop = (sheet, top) => {
  const rays = readFoldLetters(sheet).filter((r) => r.n === 'B').map((r) => apply(top.map, r.d));
  return rays.find((d) => top.poly.some((p) => size(p) > 1 && size(minus(unit(p), d)) * FAR < TOLERANCE)) ?? fail('no line B along the cone');
};

/**
 * How far the lines on the folded cone are from the wedge the person designed, in mm. `cuts` are the
 * wedge's own cut lines, with the centre at (0, 0), the point edge along x and the valley edge at 30
 * degrees. Uses nothing that unfolding made, so a mistake there cannot hide in both.
 */
export function compareWedge(paper, cuts) {
  // On this sheet line B runs through two of the flake's points, so it is the cone's point edge.
  const { b, span } = paper.top;
  const side = Math.sign(span.map((d) => det(b, d)).reduce((x, y) => (Math.abs(y) > Math.abs(x) ? y : x), 0));
  const lay = ([x, y]) => [x * b[0] - side * y * b[1], x * b[1] + side * y * b[0]];
  return apart(paper.top.cuts, cuts.flatMap((line) => sidesOf(line, false)).map((s) => s.map(lay)));
}

/** How far the paper flake is from the loops shown on screen (already in sheet position), in mm. */
export function compare(paper, loops) {
  const screen = loops.flatMap((loop) => sidesOf(loop));
  const g = apart(paper.outline, screen);
  if (g > TOLERANCE) return g;
  const near = nearest(screen);
  // The outlines agree. Check that the same side of them is paper, at points off the fold lines.
  for (let x = -99; x <= 99; x += 5.3) {
    for (let y = -99.37; y <= 99; y += 5.17) {
      if (near([x, y]) > TOLERANCE && inside([x, y], loops) !== paper.keeps([x, y])) return Infinity;
    }
  }
  return g;
}

/**
 * Check a step drawing against the paper at that stage. Returns the turn, in degrees, that lays the
 * paper on the drawing, or null if no turn does. Never tries a mirror image, which paper cannot do.
 * `drawn` is { paper: [loop], creases: [{ n, line }], printed: [polyline] }. `edge` is how far the
 * paper's own edges may be out, for a drawing of Letter held against A4.
 */
export function matchDrawing(drawn, stage, edge = TOLERANCE) {
  const near = (points, segments, within = TOLERANCE) => points.every((p) => gap(p, segments) <= within);
  const paper = drawn.paper.flatMap((loop) => sidesOf(loop));
  const printed = drawn.printed.flatMap((line) => sidesOf(line, false));
  for (let degrees = 0; degrees < 360; degrees += 15) {
    const d = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
    const lay = (p) => apply([d[0], -d[1], d[1], d[0]], p);
    const layers = stage.layers.map((poly) => poly.map(lay));
    const paperFits = !paper.length || (near(walk(paper), layers.flatMap((l) => sidesOf(l)), edge)
      && layers.flat().every((p) => gap(p, paper) <= edge || drawn.paper.some((loop) => inside(p, [loop]))));
    // What is drawn last lies on top, as it does in the hand.
    const topFits = !paper.length || near(walk(sidesOf(drawn.paper.at(-1))), sidesOf(layers.at(-1)), edge);
    const creasesFit = drawn.creases.every(({ n, line }) =>
      near(line, stage.rays[n].map((ray) => [[0, 0], times(lay(ray), 190)])));
    if (paperFits && topFits && creasesFit && (!printed.length || apart(printed, stage.printed.map((s) => s.map(lay))) <= TOLERANCE)) return degrees;
  }
  return null;
}

/** The sheet before any fold, as a stage. */
export const flatStage = (sheet) => ({
  layers: [sheet.paper],
  rays: Object.fromEntries(['A', 'B', 'C'].map((n) => [n, readFoldLetters(sheet).filter((r) => r.n === n).map((r) => r.d)])),
  printed: sheet.cuts.flatMap((line) => sidesOf(line, false)),
});

/** The step drawings in the page's SVG, by the stage each one shows. */
export function readDrawings(svg) {
  const get = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
  return svg.split(/(?=<g data-stage=)/).slice(1).map((part) => {
    const tags = [...part.matchAll(/<path[^>]*>/g)].map(([tag]) => tag);
    const lines = (role) => tags.filter((t) => get(t, 'data-art') === role).map((t) => ({ n: get(t, 'data-letter'), loops: parsePath(get(t, 'd')), closed: /Z/.test(get(t, 'd')) }));
    return {
      stage: get(part, 'data-stage'),
      paper: lines('paper').flatMap((l) => l.loops),
      creases: lines('crease').flatMap(({ n, loops }) => loops.map((line) => ({ n, line }))),
      printed: lines('printed').flatMap(({ loops, closed }) => loops.map((l) => (closed ? [...l, l[0]] : l))),
    };
  });
}

// ---- Reading sheets ----

export const parsePath = (d) =>
  d.split('M').filter((s) => s.trim()).map((s) => {
    const nums = s.match(/-?\d*\.?\d+(?:e-?\d+)?/gi).map(Number);
    const pts = [];
    for (let i = 0; i < nums.length; i += 2) pts.push([nums[i], -nums[i + 1]]);
    return pts;
  });

const largest = (loops) => loops.reduce((a, b) => (areaOf(b) > areaOf(a) ? b : a));

/** Read a sheet from the page's SVG. Only the marks a person can see are used, found by role. */
export function readSvg(svg, paper = LETTER) {
  const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
  const tags = (role) => [...svg.matchAll(/<(\w+)[^>]*>/g)].map((m) => ({ tag: m[0], at: m.index })).filter(({ tag }) => attr(tag, 'data-role') === role);
  const paths = (role) => tags(role).flatMap(({ tag }) => parsePath(attr(tag, 'd')));
  return {
    paper,
    outer: largest(paths('cut')),
    folds: paths('fold'),
    cuts: paths('cut').map((loop) => [...loop, loop[0]]),
    waste: paths('waste'),
    letters: tags('fold-letter').map(({ tag, at }) => ({
      n: svg.slice(at + tag.length).match(/^[^<]*/)[0],
      p: [Number(attr(tag, 'x')), -Number(attr(tag, 'y'))],
    })),
  };
}

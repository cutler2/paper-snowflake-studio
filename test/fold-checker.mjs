// Folds and cuts a printed sheet the way a person would, using only what is printed on it.
//
// This is deliberately independent: it imports nothing from src/ and no geometry library, and was
// written from the fold sequence in spec.md. It works in mm, y up, with the centre dot at (0, 0).
//
// A sheet is { square: [pt x 4], folds: [[a, b], ...], letters: [{ n, p }], cuts: [polyline], waste: [loop] }.

const TOLERANCE = 0.5;
const STEP = 0.25;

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
  let best = Infinity;
  for (const [a, b] of segments) {
    const d = minus(b, a);
    const t = Math.max(0, Math.min(1, dot(minus(p, a), d) / (dot(d, d) || 1)));
    const g = size(minus(p, add(a, times(d, t))));
    if (g < best) best = g;
  }
  return best;
}
const sidesOf = (loop, closed = true) =>
  loop.slice(0, closed ? undefined : -1).map((p, i) => [p, loop[(i + 1) % loop.length]]);

const walk = (segments) =>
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
function worstGap(from, to) {
  let worst = 0;
  for (const p of walk(from)) worst = Math.max(worst, gap(p, to));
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
 * lines it shows by letter, and the cut lines on its top face.
 */
export function fold(sheet, stages = {}) {
  const rays = readFoldLetters(sheet);
  // Start with the printed side face down, so that folding it over leaves the print outside.
  const over = [-1, 0, 0, 1];
  let faces = [{ poly: sheet.square.map((p) => apply(over, p)), map: over, printedUp: false }];

  const shown = (n, face) =>
    rays.filter((r) => r.n === n).map((r) => apply(face.map, r.d)).filter((d) => {
      // Is the ray on this face, and not merely along its side?
      const probe = times(d, 20);
      return inside(probe, [face.poly]) || sidesOf(face.poly).some((s) => gap(probe, [s]) < 1e-6);
    });
  const foldAlong = (d, left, n) => {
    const mirror = reflection(d);
    const [stay, move] = [[], []];
    for (const face of faces) {
      const still = clipSide(face.poly, d, !left);
      const moved = clipSide(face.poly, d, left);
      const creased = areaOf(still) > 1 && areaOf(moved) > 1;
      if (creased && !shown(n, face).some((r) => Math.min(size(minus(r, d)), size(add(r, d))) * 90 < TOLERANCE)) {
        fail(`a layer has no line ${n} where that fold creases it`);
      }
      if (areaOf(still) > 1) stay.push({ ...face, poly: still });
      if (areaOf(moved) > 1) move.push({ poly: moved.map((p) => apply(mirror, p)), map: compose(mirror, face.map), printedUp: !face.printedUp });
    }
    faces = [...stay, ...move.reverse()];
  };
  const record = (name) => {
    stages[name] = {
      layers: faces.map((f) => f.poly),
      rays: Object.fromEntries(['A', 'B', 'C'].map((n) => [n, faces.flatMap((f) => shown(n, f))])),
      printed: printedOn(faces.at(-1), sheet),
    };
  };
  const turn = (m) => {
    faces = faces.map((f) => ({ ...f, poly: f.poly.map((p) => apply(m, p)), map: compose(m, f.map) }));
  };

  // Fold 1: corner to corner into a triangle, then put the long edge at the bottom.
  const ones = shown('A', faces[0]);
  if (ones.length !== 2 || size(add(ones[0], ones[1])) * 90 > TOLERANCE) fail('line A is not one straight line');
  foldAlong(ones[0], true, 'A');
  turn(turnTo(ones[0]));
  if (faces.at(-1).poly.some((p) => p[1] < -1e-6)) turn([-1, 0, 0, -1]);
  // Two corners closer than the tolerance are one corner of real paper.
  const corners = faces.at(-1).poly.filter((p, i, all) => size(minus(p, all[(i + 1) % all.length])) > TOLERANCE);
  if (corners.length !== 3 || faces.length !== 2) fail('fold 1 does not make a triangle');
  record('triangle');

  // Fold 2: the right third over, then the left third on top.
  const twos = shown('B', faces.at(-1)).sort((a, b) => angle(a) - angle(b));
  if (twos.length !== 2) fail(`the triangle shows ${twos.length} lines lettered B, not 2`);
  foldAlong(twos[0], false, 'B');
  record('right third over');
  foldAlong(twos[1], true, 'B');
  record('both thirds over');

  // Fold 3: in half.
  const middle = shown('C', faces.at(-1));
  if (middle.length !== 1) fail(`the folded thirds show ${middle.length} lines lettered C, not 1`);
  foldAlong(middle[0], true, 'C');
  record('wedge');

  if (faces.length !== 12) fail(`it has ${faces.length} layers, not 12`);
  const spans = faces.map((f) => {
    const arms = f.poly.filter((p) => size(p) > 1).map(angle);
    return [Math.min(...arms), Math.max(...arms)];
  });
  for (const span of spans) {
    for (const i of [0, 1]) {
      if (Math.abs(span[i] - spans[11][i]) * (Math.PI / 180) * 90 > TOLERANCE) fail('the layers do not line up');
    }
  }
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
  // Corners of lower layers that stick out past the top one come away with the hatched part.
  const hatched = (folded) => {
    const p = apply(toTop, folded);
    return inside(p, sheet.waste) || !inside(p, [sheet.square]);
  };
  const back = top.poly.map((p) => apply(toTop, p));
  const edges = [];
  for (const side of sheet.waste.flatMap((loop) => sidesOf(loop))) {
    const s = clipSegment(side, back);
    if (!s || size(minus(s[1], s[0])) < 1e-6) continue;
    // An edge of the flake has hatching on one side and paper that stays on the other.
    const m = times(add(s[0], s[1]), 0.5);
    const n = times(unit([-(s[1][1] - s[0][1]), s[1][0] - s[0][0]]), 0.01);
    const [p, q] = [add(m, n), minus(m, n)];
    const [pOn, qOn] = [p, q].map((x) => inside(x, [sheet.square]));
    if (pOn && qOn && inside(p, sheet.waste) !== inside(q, sheet.waste)) edges.push(s.map((x) => apply(top.map, x)));
  }
  const drift = apart(edges, guide);
  if (drift > TOLERANCE) fail(`the hatching stops ${drift.toFixed(2)} mm from the cut lines`);
  if (hatched(apply(top.map, times(add(back[0], add(back[1], back[2])), 0.001)))) fail('the centre is hatched');

  return {
    outline: faces.flatMap((f) => edges.map((s) => s.map((p) => apply(undo(f.map), p)))),
    keeps: (p) => {
      const face = faces.find((f) => inside(p, [f.poly.map((q) => apply(undo(f.map), q))]));
      return Boolean(face) && !hatched(apply(face.map, p));
    },
  };
}

/** How far the paper flake is from the loops shown on screen (already in sheet position), in mm. */
export function compare(paper, loops) {
  const screen = loops.flatMap((loop) => sidesOf(loop));
  const g = apart(paper.outline, screen);
  if (g > TOLERANCE) return g;
  // The outlines agree. Check that the same side of them is paper, at points off the fold lines.
  for (let x = -88; x <= 88; x += 5.3) {
    for (let y = -87.37; y <= 88; y += 5.17) {
      if (gap([x, y], screen) > TOLERANCE && inside([x, y], loops) !== paper.keeps([x, y])) return Infinity;
    }
  }
  return g;
}

/**
 * Check a step drawing against the paper at that stage. Returns the turn, in degrees, that lays the
 * paper on the drawing, or null if no turn does. Never tries a mirror image, which paper cannot do.
 * `drawn` is { paper: [loop], creases: [{ n, line }], printed: [polyline] }.
 */
export function matchDrawing(drawn, stage) {
  const near = (points, segments) => points.every((p) => gap(p, segments) <= TOLERANCE);
  const paper = drawn.paper.flatMap((loop) => sidesOf(loop));
  const printed = drawn.printed.flatMap((line) => sidesOf(line, false));
  for (let degrees = 0; degrees < 360; degrees += 15) {
    const d = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
    const lay = (p) => apply([d[0], -d[1], d[1], d[0]], p);
    const layers = stage.layers.map((poly) => poly.map(lay));
    const paperFits = !paper.length || (near(walk(paper), layers.flatMap((l) => sidesOf(l)))
      && layers.flat().every((p) => gap(p, paper) <= TOLERANCE || drawn.paper.some((loop) => inside(p, [loop]))));
    // What is drawn last lies on top, as it does in the hand.
    const topFits = !paper.length || near(walk(sidesOf(drawn.paper.at(-1))), sidesOf(layers.at(-1)));
    const creasesFit = drawn.creases.every(({ n, line }) =>
      near(line, stage.rays[n].map((ray) => [[0, 0], times(lay(ray), 130)])));
    if (paperFits && topFits && creasesFit && (!printed.length || apart(printed, stage.printed.map((s) => s.map(lay))) <= TOLERANCE)) return degrees;
  }
  return null;
}

/** The sheet before any fold, as a stage. */
export const flatStage = (sheet) => ({
  layers: [sheet.square],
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

/** Read a sheet from the page's SVG. Only the marks a person can see are used, found by role. */
export function readSvg(svg) {
  const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
  const tags = (role) => [...svg.matchAll(/<(\w+)[^>]*>/g)].map((m) => ({ tag: m[0], at: m.index })).filter(({ tag }) => attr(tag, 'data-role') === role);
  const paths = (role) => tags(role).flatMap(({ tag }) => parsePath(attr(tag, 'd')));
  return {
    square: paths('square')[0],
    folds: paths('fold'),
    cuts: paths('cut').map((loop) => [...loop, loop[0]]),
    waste: paths('waste'),
    letters: tags('fold-letter').map(({ tag, at }) => ({
      n: svg.slice(at + tag.length).match(/^[^<]*/)[0],
      p: [Number(attr(tag, 'x')), -Number(attr(tag, 'y'))],
    })),
  };
}

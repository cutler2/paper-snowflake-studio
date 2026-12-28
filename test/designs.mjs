// The heart of the proof: every design below is printed, folded, cut and unfolded by the fold
// checker, compared with the flake on screen, and measured against the LIMITS.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITS, MAX_SLIVER, SCORE, SHAPES } from '../src/config.js';
import { fromData, toData } from '../src/design.js';
import { unfold } from '../src/geometry.js';
import { newDesign, shapeLine, tryCut } from '../src/rules.js';
import { score } from '../src/score.js';
import { sheetSvg } from '../src/sheet.js';
import { bendFaults, bendAt, drawCut, followFaults, measure } from './bend-checker.mjs';
import { compare, compareWedge, foldAndCut, inside, readSvg } from './fold-checker.mjs';
import { GRID_ERROR, bridgeFaults, largestCircle } from './raster.mjs';
import { flakeOnSheet, randomDesign, randomDrawing, randomFrill, randomHole, sizesOf, wedgeCuts } from './support.mjs';

// Each kind of proof is split into three parts, each with seeds of its own, so that they can run side by side.
const PARTS = 3;
const mostly = (all) => Math.ceil(all / PARTS);
/** The seeds of one part: every third one. */
function* seeds(part) { for (let seed = part; ; seed += PARTS) yield seed; }

export function provePaperMatches(design, name) {
  const sheet = readSvg(sheetSvg(design.outline));
  // Without the steps every mark to fold or cut is the same, so what follows is true of that version too.
  assert.deepEqual(readSvg(sheetSvg(design.outline, { steps: false })), sheet, `${name}: pattern only`);
  const paper = foldAndCut(sheet);
  const gap = compare(paper, flakeOnSheet(design));
  assert.ok(gap <= 0.5, `${name}: paper and screen are ${gap} mm apart`);
  // The sheet and the flake on screen are both unfolded by the app, so hold the paper to the wedge too.
  const off = compareWedge(paper, wedgeCuts(design));
  assert.ok(off <= 0.05, `${name}: the folded paper is ${off} mm from the wedge`);
  return Math.max(gap, off);
}

/** The proof itself must notice a sheet whose cuts were unfolded wrongly, on every design. */
function proveMistakesShow(design, name) {
  const wedge = wedgeCuts(design);
  /** A sheet that the checker will not even fold has been noticed too. */
  const noticed = (spoiled) => {
    try {
      return compareWedge(foldAndCut(spoiled), wedge) > 0.5;
    } catch (error) {
      if (!/^Sheet cannot be folded/.test(error.message)) throw error;
      return true;
    }
  };
  const sheet = readSvg(sheetSvg(design.outline));
  const small = (loops) => loops.map((loop) => loop.map(([x, y]) => [x * 0.95, y * 0.95]));
  const shrunk = { ...sheet, cuts: small(sheet.cuts), outer: small([sheet.outer])[0], waste: [sheet.waste[0], ...small(sheet.waste.slice(1))] };
  assert.ok(noticed(shrunk), `${name}: cuts 5% too small went unnoticed`);

  // Holes on a valley fold have their middles at 0, 60, 120... degrees on the sheet.
  const middle = (loop) => {
    const corners = loop.filter((p, i) => i === 0 || p.join() !== loop[0].join()); // a cut line ends where it began
    return corners.reduce((sum, p) => [sum[0] + p[0] / corners.length, sum[1] + p[1] / corners.length], [0, 0]);
  };
  const isOuter = (loop) => Math.hypot(...middle(loop)) < 0.5;
  const onValley = (loop) => {
    const [x, y] = middle(loop);
    return Math.abs((((Math.atan2(y, x) * 180) / Math.PI + 390) % 60) - 30) < 0.5;
  };
  const dropped = (loops) => loops.filter((loop) => isOuter(loop) || !onValley(loop));
  if (dropped(sheet.cuts).length === sheet.cuts.length) return false;
  const without = { ...sheet, cuts: dropped(sheet.cuts), waste: [sheet.waste[0], ...dropped(sheet.waste.slice(1))] };
  assert.ok(noticed(without), `${name}: a missing cut on the valley edge went unnoticed`);
  return true;
}

/** Whether there is a hole in the middle, by looking at the flake. There may only ever be one. */
export function hole(design) {
  const round = unfold(design.outline).filter((loop) => inside([0, 0], [loop])).length;
  assert.ok(round === 1 || round === 2, `${round} lines go round the middle`);
  return round === 2;
}

/** Whether a line ends on both folds. */
const runsAcross = (line) => {
  const [a, b] = [line[0], line.at(-1)].map(([x, y]) => (Math.atan2(y, x) * 180) / Math.PI);
  return Math.abs(Math.abs(a - b) - 30) < 0.01;
};

export function proveWithinLimits(design, name) {
  let folded = newDesign();
  for (const cut of design.cuts) {
    const line = cut.type === 'shape' ? shapeLine(cut) : [cut.points[0], ...drawCut(cut).map(([, b]) => b)];
    const [a, b] = [line[0], line.at(-1)];
    if (cut.type === 'free') {
      assert.ok(cut.points.length - 1 <= LIMITS.maxLines, `${name}: too many lines`);
      assert.deepEqual(bendFaults(cut, LIMITS.minRadius), [], name);
    } else assert.ok(cut.height >= SHAPES[cut.shape].sizes[0] && cut.height <= SHAPES[cut.shape].sizes[1], `${name}: height`);
    const next = tryCut(folded, cut, { strict: true });
    assert.ok(next.ok, `${name}: ${next.message}`);
    // Snipping the middle off crosses the whole cone, so it only has to keep clear of the very tip.
    const snips = cut.falls === 'center';
    const least = snips ? LIMITS.tip : hole(folded) && !runsAcross(line) ? 0 : LIMITS.centre;
    if (!snips) assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) >= LIMITS.minOpening - 0.02, `${name}: opening`);
    for (let i = 1; i < line.length; i++) {
      for (let t = 0; t <= 1; t += cut.via ? 0.5 : 0.02) {
        const r = Math.hypot(...[0, 1].map((k) => line[i - 1][k] + (line[i][k] - line[i - 1][k]) * t));
        assert.ok(r >= least - 0.02, `${name}: comes within ${r} of the centre`);
      }
    }
    if (!snips) assert.ok(largestCircle(next.removed) >= LIMITS.minCircle - 2 * GRID_ERROR, `${name}: small piece`);
    // Once there is a hole it stays, and only a snip makes one.
    assert.equal(hole(next.design), hole(folded) || snips, `${name}: hole`);
    // The paper has to follow the bends themselves, not only its own short lines.
    if (cut.type === 'free') assert.deepEqual(followFaults(cut, wedgeCuts(next.design), wedgeCuts(folded)), [], name);
    folded = next.design;
  }
  assert.deepEqual(bridgeFaults(unfold(design.outline), LIMITS.bridge, MAX_SLIVER), [], name);
}

export function proveReloads(design, name) {
  const again = fromData(JSON.parse(JSON.stringify(toData(design))));
  assert.ok(again.ok, `${name}: refused on loading, ${again.message}`);
  const [a, b] = [design, again.design].map((d) => unfold(d.outline).flat());
  assert.equal(a.length, b.length, name);
  // Equal-sized holes may come in another order, so match corners by place.
  const same = a.every((p) => b.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6));
  assert.ok(same, `${name}: a different flake after loading`);
}

const SHAPED = mostly(120);

export function proveDesigns(part) {
  const own = Object.keys(SHAPES).filter((_, i) => i % PARTS === part - 1);
  test(`11: ${own.join(', ')}: at the smallest size, 24 mm and the largest, on both edges, match paper, within limits`, () => {
    for (const shape of own) {
      for (const height of sizesOf(shape)) {
        for (const edge of ['point', 'valley']) {
          const fits = [];
          for (let at = 0; at < 90; at += 1) {
            const made = tryCut(newDesign(), { type: 'shape', shape, edge, at, height });
            if (made.ok) fits.push(made.design);
          }
          assert.ok(fits.length, `${shape} ${height} fits nowhere on the ${edge} edge`);
          // Nearest the centre and nearest the outside.
          for (const design of [fits[0], fits.at(-1)]) {
            const name = JSON.stringify(design.cuts);
            assert.equal(unfold(design.outline).length, 7, `${name}: not six whole shapes`);
            provePaperMatches(design, name);
            proveWithinLimits(design, name);
            assert.equal(proveMistakesShow(design, name), edge === 'valley', name);
          }
        }
      }
    }
  });

  test(`${SHAPED} random designs with shapes match paper, stay within limits and reload`, (t) => {
    const counts = {};
    let [onValley, worst] = [0, 0];
    let made = 0;
    for (const seed of seeds(part)) {
      const design = randomDesign(seed);
      if (!design.cuts.length) continue;
      if (made++ === SHAPED) break;
      counts[design.cuts.length] = (counts[design.cuts.length] ?? 0) + 1;
      const name = `seed ${seed}`;
      worst = Math.max(worst, provePaperMatches(design, name));
      proveWithinLimits(design, name);
      proveReloads(design, name);
      if (proveMistakesShow(design, name)) onValley++;
    }
    assert.ok(counts[8] >= 2, `only ${counts[8] ?? 0} designs have eight cuts`);
    assert.ok(onValley > 7, `only ${onValley} designs have a hole on the valley edge`);
    t.diagnostic(`designs by number of cuts: ${JSON.stringify(counts)}, worst gap ${worst.toFixed(4)} mm`);
  });
}

/** The proof must also notice a hole that is printed wrongly, whatever else is on the sheet. */
function proveHoleMistakesShow(design, name) {
  const sheet = readSvg(sheetSvg(design.outline));
  const wedge = wedgeCuts(design);
  const wide = (loop) => Math.max(...loop.map((p) => p[0])) - Math.min(...loop.map((p) => p[0]));
  const isHole = (loop) => inside([0, 0], [loop]) && wide(loop) < wide(sheet.outer) - 1;
  const ring = sheet.waste.find(isHole);
  assert.ok(ring && sheet.cuts.filter(isHole).length === 1, `${name}: no single hole on the sheet`);
  const near = Math.min(...ring.map((p) => Math.hypot(...p)));
  const change = (f) => (loops) => loops.flatMap((loop) => (isHole(loop) ? f(loop) : [loop]));
  const scaled = change((loop) => [loop.map(([x, y]) => [x * (1 + 1 / near), y * (1 + 1 / near)])]);
  const lopsided = change((loop) => [loop.map(([x, y]) => [x + 1, y])]);
  const gone = change(() => []);
  const verdict = (spoiled) => {
    try {
      const paper = foldAndCut(spoiled);
      return Math.min(compareWedge(paper, wedge), compare(paper, flakeOnSheet(design))) > 0.5 ? 'does not match' : 'fine';
    } catch (error) {
      return error.message;
    }
  };
  assert.equal(verdict(sheet), 'fine', name);
  assert.equal(verdict({ ...sheet, cuts: scaled(sheet.cuts), waste: scaled(sheet.waste) }), 'does not match', `${name}: 1 mm too large`);
  assert.equal(verdict({ ...sheet, cuts: gone(sheet.cuts), waste: gone(sheet.waste) }), 'does not match', `${name}: hole missing`);
  assert.match(verdict({ ...sheet, cuts: lopsided(sheet.cuts), waste: lopsided(sheet.waste) }), /cut lines on layer/, `${name}: off the middle`);
  assert.match(verdict({ ...sheet, waste: gone(sheet.waste) }), /hatching/, `${name}: not hatched`);
  assert.match(verdict({ ...sheet, cuts: gone(sheet.cuts) }), /hatching/, `${name}: hatched with no line to cut`);
}

const HOLED = mostly(120);

/** C8: designs with a center hole, made by the first cut or a later one, and often reshaped by the next. */
export function proveHoles(part) {
  test(`C8: ${HOLED} designs with a center hole match paper, stay within limits and reload`, (t) => {
    const counts = {};
    let [later, enlarged, reshaped, trimmed, worst] = [0, 0, 0, 0, 0];
    let made = 0;
    for (const seed of seeds(part)) {
      const design = randomHole(seed);
      if (!design.cuts.some((cut) => cut.falls)) continue;
      if (made++ === HOLED) break;
      counts[design.cuts.length] = (counts[design.cuts.length] ?? 0) + 1;
      const name = `hole ${seed}`;
      assert.ok(hole(design), name);
      worst = Math.max(worst, provePaperMatches(design, name));
      proveWithinLimits(design, name);
      proveReloads(design, name);
      proveMistakesShow(design, name);
      proveHoleMistakesShow(design, name);
      const first = design.cuts.findIndex((cut) => cut.falls);
      if (first) later++;
      const before = holeOf({ ...design, cuts: design.cuts.slice(0, first + 1) });
      if (design.cuts.slice(first + 1).some((cut) => cut.falls)) enlarged++;
      else if (holeOf(design) !== before) reshaped++;
      if (design.cuts.some((cut) => !cut.falls && runsAcross([cut.points[0], cut.points.at(-1)]))) trimmed++;
    }
    t.diagnostic(`designs by number of cuts: ${JSON.stringify(counts)}; hole made after another cut ${later}, enlarged ${enlarged}, bitten ${reshaped}, outside trimmed ${trimmed}; worst gap ${worst.toFixed(4)} mm`);
    assert.ok(later >= 7 && enlarged >= 4 && reshaped >= 4 && trimmed >= 4, `${later} later, ${enlarged} enlarged, ${reshaped} bitten, ${trimmed} trimmed`);
  });
}

/** The edge of the hole, as text to compare. */
const holeOf = (design) => JSON.stringify(unfold(fromData(toData(design)).design.outline).find((loop, i) => i && inside([0, 0], [loop])));

const DRAWN = mostly(420);

/** 20: designs drawn by hand on the open flake, with freehand strokes, exact lines and exact bends, and enough of every label. */
export function proveDrawings(part) {
  test(`20: ${DRAWN} designs drawn on the open flake match paper, stay within limits and reload`, (t) => {
    const counts = Object.fromEntries(SCORE.labels.map(({ name }) => [name, 0]));
    let [many, lines, bends, tight, worst] = [0, 0, 0, 0, 0];
    let made = 0;
    for (const seed of seeds(part)) {
      const [kind, design] = made % 7 < 4 ? ['drawing', randomDrawing(seed)] : ['frill', randomFrill(seed)];
      if (!design.cuts.length) continue;
      if (made++ === DRAWN) break;
      const { label, cuts } = score(design.outline);
      counts[label]++;
      if (cuts > 8) many++;
      const name = `${kind} ${seed}`;
      worst = Math.max(worst, provePaperMatches(design, name));
      proveWithinLimits(design, name);
      proveReloads(design, name);
      proveMistakesShow(design, name);
      for (const { points, via = [] } of design.cuts) {
        points.slice(1).forEach((b, i) => {
          if (!via[i]) lines++;
          else {
            bends++;
            if (measure(bendAt(points[i], via[i], b)).radius < LIMITS.minRadius + 0.02) tight++;
          }
        });
      }
    }
    t.diagnostic(`${JSON.stringify(counts)}, ${many} with more than eight separate cuts, ${lines} lines, ${bends} bends, ${tight} of them as tight as allowed, worst gap ${worst.toFixed(4)} mm`);
    for (const [label, number] of Object.entries(counts)) assert.ok(number >= mostly(40), `only ${number} are ${label}`);
    assert.ok(many >= 5, `only ${many} have more than eight cuts`);
    assert.ok(bends > 150 && lines > 50 && tight >= 15, `${lines} lines, ${bends} bends, ${tight} tight`);
  });
}

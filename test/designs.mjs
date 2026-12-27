// The heart of the proof: every design below is printed, folded, cut and unfolded by the fold
// checker, compared with the flake on screen, and measured against its difficulty.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIFFICULTIES, MAX_SLIVER, SHAPES } from '../src/config.js';
import { fromData, toData } from '../src/design.js';
import { split, unfold } from '../src/geometry.js';
import { newDesign, shapeLine, tryCut } from '../src/rules.js';
import { sheetSvg } from '../src/sheet.js';
import { bendFaults, bendAt, drawCut, followFaults, measure } from './bend-checker.mjs';
import { compare, compareWedge, foldAndCut, readSvg } from './fold-checker.mjs';
import { GRID_ERROR, bridgeFaults, largestCircle } from './raster.mjs';
import { flakeOnSheet, randomDesign, randomDrawing, wedgeCuts } from './support.mjs';

const RANDOM_DESIGNS = 200;

function provePaperMatches(design, name) {
  const paper = foldAndCut(readSvg(sheetSvg(design.outline)));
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

function proveWithinLimits(design, name) {
  const limits = DIFFICULTIES[design.difficulty];
  assert.ok(design.cuts.length <= limits.maxCuts, name);
  let folded = newDesign(design.difficulty);
  for (const cut of design.cuts) {
    const line = cut.type === 'shape' ? shapeLine(cut) : [cut.points[0], ...drawCut(cut).map(([, b]) => b)];
    const [a, b] = [line[0], line.at(-1)];
    if (cut.type === 'free') {
      assert.ok(cut.points.length - 1 <= limits.maxLines, `${name}: too many lines`);
      assert.deepEqual(bendFaults(cut, limits.minRadius), [], name);
    } else assert.ok(limits.heights.includes(cut.height), `${name}: height`);
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) >= limits.minOpening - 0.02, `${name}: opening`);
    for (let i = 1; i < line.length; i++) {
      for (let t = 0; t <= 1; t += cut.via ? 0.5 : 0.02) {
        const r = Math.hypot(...[0, 1].map((k) => line[i - 1][k] + (line[i][k] - line[i - 1][k]) * t));
        assert.ok(r >= limits.centre - 0.02, `${name}: enters the centre`);
      }
    }
    const { removed } = split(folded.outline, line);
    assert.ok(largestCircle(removed) >= limits.minCircle - 2 * GRID_ERROR, `${name}: small piece`);
    const next = tryCut(folded, cut, { strict: true });
    assert.ok(next.ok, `${name}: ${next.message}`);
    // The paper has to follow the bends themselves, not only its own short lines.
    if (cut.type === 'free') assert.deepEqual(followFaults(cut, wedgeCuts(next.design), wedgeCuts(folded)), [], name);
    folded = next.design;
  }
  assert.deepEqual(bridgeFaults(unfold(design.outline), limits.bridge, MAX_SLIVER), [], name);
}

function proveReloads(design, name) {
  const again = fromData(JSON.parse(JSON.stringify(toData(design))));
  assert.ok(again.ok, `${name}: refused on loading, ${again.message}`);
  const [a, b] = [design, again.design].map((d) => unfold(d.outline).flat());
  assert.equal(a.length, b.length, name);
  // Equal-sized holes may come in another order, so match corners by place.
  const same = a.every((p) => b.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-6));
  assert.ok(same, `${name}: a different flake after loading`);
}

export function proveDesigns(difficulty) {
  const limits = DIFFICULTIES[difficulty];
  test(`${difficulty}: every shape, height and edge matches paper, within limits`, () => {
    for (const shape of Object.keys(SHAPES)) {
      for (const height of limits.heights) {
        for (const edge of ['point', 'valley']) {
          const fits = [];
          for (let at = limits.centre; at < 80; at += 2) {
            const made = tryCut(newDesign(difficulty), { type: 'shape', shape, edge, at, height });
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

  test(`${difficulty}: ${RANDOM_DESIGNS} random designs match paper, stay within limits and reload`, (t) => {
    const counts = {};
    let [onValley, worst] = [0, 0];
    for (let seed = 1, made = 0; made < RANDOM_DESIGNS; seed++) {
      const design = randomDesign(difficulty, seed);
      if (!design.cuts.length) continue;
      made++;
      counts[design.cuts.length] = (counts[design.cuts.length] ?? 0) + 1;
      const name = `${difficulty} seed ${seed}`;
      worst = Math.max(worst, provePaperMatches(design, name));
      proveWithinLimits(design, name);
      proveReloads(design, name);
      if (proveMistakesShow(design, name)) onValley++;
    }
    assert.ok(counts[limits.maxCuts] >= 5, `too few designs use all ${limits.maxCuts} cuts`);
    assert.ok(onValley > 20, `only ${onValley} designs have a hole on the valley edge`);
    t.diagnostic(`designs by number of cuts: ${JSON.stringify(counts)}, worst gap ${worst.toFixed(4)} mm`);
  });
}

/** Designs drawn by hand on the open flake, with freehand strokes, exact lines and exact bends. */
export function proveDrawings(difficulty) {
  const limits = DIFFICULTIES[difficulty];
  test(`${difficulty}: ${RANDOM_DESIGNS} designs drawn on the open flake match paper, stay within limits and reload`, (t) => {
    const counts = {};
    let [lines, bends, tight, worst] = [0, 0, 0, 0];
    for (let seed = 1, made = 0; made < RANDOM_DESIGNS; seed++) {
      const design = randomDrawing(difficulty, seed);
      if (!design.cuts.length) continue;
      made++;
      counts[design.cuts.length] = (counts[design.cuts.length] ?? 0) + 1;
      const name = `${difficulty} drawing ${seed}`;
      worst = Math.max(worst, provePaperMatches(design, name));
      proveWithinLimits(design, name);
      proveReloads(design, name);
      proveMistakesShow(design, name);
      for (const { points, via = [] } of design.cuts) {
        points.slice(1).forEach((b, i) => {
          if (!via[i]) lines++;
          else {
            bends++;
            if (measure(bendAt(points[i], via[i], b)).radius < limits.minRadius + 0.02) tight++;
          }
        });
      }
    }
    t.diagnostic(`designs by number of cuts: ${JSON.stringify(counts)}, ${lines} lines, ${bends} bends, ${tight} of them as tight as allowed, worst gap ${worst.toFixed(4)} mm`);
    assert.ok(counts[limits.maxCuts] >= 5, `too few designs use all ${limits.maxCuts} cuts`);
    assert.ok(bends > 200 && lines > 50 && tight >= 20, `${lines} lines, ${bends} bends, ${tight} tight`);
  });
}

// Lines that stop short of an edge are taken on to one. Sizes are mm on the flake.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JOIN } from '../src/config.js';
import * as draft from '../src/draft.js';
import { VALLEY, area, dist, inPolygon, nearestOnOutline, selfCrossing, toPanel } from '../src/geometry.js';
import { isAcross, isShort, takesMost } from '../src/joining.js';
import { newDesign, tryCut } from '../src/rules.js';
import { canWait, cutStroke, foldPoint, lengthOf, onPaper } from '../src/strokes.js';
import { provePaperMatches, proveReloads, proveWithinLimits } from './designs.mjs';
import { circle, polar, randomStroke, through, trace, turn, wobbly } from './drawing.mjs';
import { outcome, recorded, strokes } from './old-strokes.mjs';
import { randomDesign, randomFrill, seeded } from './support.mjs';

const CLOSE = 3.4;
const fresh = newDesign();
const prove = (design, name) => [provePaperMatches, proveWithinLimits, proveReloads].forEach((proof) => proof(design, name));
/** A line as its dots leave it, with nothing joined. */
const line = (tool, points, via = points.slice(1).map(() => null)) => ({ tool, points, via, bent: via.some(Boolean), finished: tool !== 'line', falls: null });
const flakes = (count) => Array.from({ length: count }, (_, i) => randomDesign(i, 25)).filter((design) => design.cuts.length);

/** The four drawings that were refused, as `layout.html` has them: right of the middle and up, on the close-up's upright crease. */
const DRAWINGS = {
  'a short line': [[14, 70], [36, 66]],
  'a V': [[14, 82], [24, 62], [34, 82]],
  'a curve': trace((t) => [24 + 11 * Math.cos((20 + 180 * t) * (Math.PI / 180)), 68 - 11 * Math.sin((20 + 180 * t) * (Math.PI / 180))], 20),
  'a zigzag': [[-24, 62], [-12, 74], [0, 62], [12, 74], [24, 62]],
};

test('9: each of the four refused drawings waits as a cut, in every panel and at every size, and none runs from fold to fold', () => {
  for (const [name, drawn] of Object.entries(DRAWINGS)) {
    const stroke = through(...drawn.map(([right, up]) => [up, -right])); // with that crease along x
    for (const scale of [1.4, 1.64, 2.5, 3.4, 3.8, 4.5]) {
      for (let panel = 0; panel < 12; panel++) {
        const result = cutStroke(fresh, stroke.map((p) => toPanel(p, panel)), scale);
        assert.deepEqual([result.ok, result.splits, canWait(result)], [true, false, true], `${name}, panel ${panel}, ${scale}: ${result.message}`);
        if (!panel) prove(result.design, name);
      }
    }
  }
});

/** The strokes, counted from 1, that ran from fold to fold before only because their loose ends lie near folds on a small flake. */
const ONCE_ACROSS = [184, 304, 520, 532, 998, 1768, 2224, 2308, 2380, 2548];

/** Those that C3 of the spec changes in more than which part falls away: they span little, took most of the paper, or were refused for the larger part. */
const SMALLER = [2, 194, 360, 492, 578, 682, 712, 720, 840, 852, 928, 1044, 1140, 1188, 1382, 1538, 1584, 1732, 1872, 2040, 2282, 2594];

test('10: what the version before cut, or refused for another reason, comes out the same, but for what C3 changes and a few that no longer run across', (t) => {
  const before = recorded();
  let [cuts, others, joined, swapped] = [0, 0, 0, 0];
  const changed = [];
  let i = 0;
  for (const { design, stroke, scale, how } of strokes()) {
    const was = before[i++];
    const result = cutStroke(design, stroke, scale, how);
    if (!was) {
      joined += result.ok;
      assert.notEqual(result.code, 'no-edge', `stroke ${i}`);
      continue;
    }
    if (ONCE_ACROSS.includes(i)) {
      assert.deepEqual([was[0], result.ok, result.splits, isAcross(result.cut.points, design.outline)], ['+', true, false, false], `stroke ${i}`);
      assert.notEqual(outcome(result), was, `stroke ${i}`);
      continue;
    }
    if (outcome(result) !== was) {
      assert.ok(!takesMost(result, design.outline), `stroke ${i}`);
      // The same line, of which the other part went before.
      const other = () => {
        const swap = tryCut(design, { type: 'free', points: result.cut.points, via: result.cut.via }, { exact: true, quick: true, falls: 'outside' });
        return [result.notice, null, 'tidied', 'folded', 'left-paper', undefined].map((notice) => outcome({ ...swap, panel: result.panel, notice }));
      };
      if (result.splits && result.falls === 'center' && other().includes(was)) swapped++;
      else changed.push(i);
      continue;
    }
    if (result.ok) cuts++;
    else others++;
  }
  assert.equal(i, before.length);
  assert.deepEqual(changed, SMALLER);
  assert.ok(cuts >= 1000 && swapped < 60, `${cuts} cuts, ${swapped} of the other side`);
  t.diagnostic(`${cuts} cuts and ${others} refusals as before, and ${joined} new cuts of ${before.filter((one) => !one).length} strokes that reached no edge`);
});

const SCALES = [1.5, 1.77, 2.5, 3.4]; // points for each mm: the whole flake on two phones, and the close-up on two

test('a small hook on the whole flake, short of both folds, is a notch, and not a line right across', () => {
  const hook = through(...[[15, -90], [35, -75], [20, -55]].map(([right, down]) => [-down / 1.77, -right / 1.77]));
  for (const scale of SCALES) {
    for (let panel = 0; panel < 12; panel++) {
      const result = cutStroke(fresh, hook.map((p) => toPanel(p, panel)), scale);
      assert.deepEqual([result.ok, result.splits], [true, false], `panel ${panel}, ${scale}`);
      if (!panel) prove(result.design, 'a hook');
    }
  }
});

test('small lines, arcs and hooks inside a panel seldom run across it, and a line from fold to fold always does', (t) => {
  const kinds = {
    line: (random) => through([0, 0], [7 + random() * 10, 0]),
    arc: (random) => { const [r, wide] = [4 + random() * 7, 115 + random() * 90]; return trace((f) => polar(r, wide * f), 30); },
    hook: (random) => { const half = 30 + random() * 50; return through(polar(7 + random() * 9, half), [0, 0], polar(7 + random() * 9, -half)); },
  };
  const paper = fresh.outline.map((v) => v.p);
  for (const scale of SCALES) {
    const random = seeded(17);
    let across = 0;
    for (let tried = 0; tried < 300;) {
      const [middle, heading] = [polar(22 + random() * 55, random() * 30), random() * 360];
      const small = turn(Object.values(kinds)[tried % 3](random), heading).map((p) => [0, 1].map((k) => p[k] + middle[k]));
      if (!small.every((p) => inPolygon(p, paper))) continue;
      tried++;
      across += cutStroke(fresh, small, scale).splits;
    }
    t.diagnostic(`${across} of 300 across at ${scale}`);
    assert.ok(across <= 36, `${across} of 300 at ${scale}`);
    for (let i = 0; i < 200; i++) {
      // Past the folds, on them, or a few points short of them.
      const off = () => [-1.5, 0, (3 * random()) / scale][i % 3];
      const r = 15 + random() * 60;
      const [a, b] = [r, Math.min(75, Math.max(15, r + (random() - 0.5) * 40))];
      const from = [Math.sqrt(a * a - 4), 0].map((v, k) => (k ? off() : v));
      const to = polar(b, 30 - (Math.asin(off() / b) * 180) / Math.PI);
      const result = cutStroke(fresh, turn(wobbly(through(from, to), random, 0.15), 30 * (i % 12)), scale);
      assert.deepEqual([canWait(result), result.splits], [true, true], `${from} to ${to} at ${scale}`);
    }
  }
});

/** The ways a line could be cut without running from fold to fold, or taking most of the paper: each end on the nearest place of each side. */
function hasOtherWay(points, how) {
  const { outline } = fresh;
  const near = (p) => outline.map((corner, i) => ({ side: corner.edge, to: nearestOnOutline(p, [corner, outline[(i + 1) % outline.length]]).point }));
  return near(points[0]).some((a) => near(points.at(-1)).some((b) => {
    if ([a.side, b.side].sort().join() === 'point,valley') return false;
    const result = tryCut(fresh, { type: 'free', points: [a.to, ...points, b.to] }, { ...how, quick: true });
    return result.ok && !takesMost(result, outline);
  }));
}

const KINDS = {
  hook: (random) => { const half = 30 + random() * 50; return through(polar(7 + random() * 9, half), [0, 0], polar(7 + random() * 9, -half)); },
  arc: (random) => { const [r, wide] = [4 + random() * 7, 115 + random() * 90]; return trace((f) => polar(r, wide * f), 30); },
  line: (random) => through([0, 0], [7 + random() * 10, 0]),
};
test('C3a: no small hook, arc or line, by any tool, starts by taking more than half of the paper, or runs across though it spans little and could be another cut', (t) => {
  const paper = fresh.outline.map((v) => v.p);
  const whole = Math.abs(area(paper));
  for (const scale of [1.77, 3.4]) {
    for (const [kind, make] of Object.entries(KINDS)) {
      const random = seeded(31);
      const on = { outline: fresh.outline, reach: onPaper(scale).reach };
      let [tried, across, little, most] = [0, 0, 0, 0];
      while (tried < 400) {
        const [middle, heading] = [polar(15 + random() * 70, random() * 30), random() * 360];
        const stroke = turn(make(random), heading).map((p) => [0, 1].map((k) => p[k] + middle[k]));
        if (!stroke.every((p) => inPolygon(p, paper))) continue;
        tried++;
        const what = `${kind} ${tried} at ${scale}: ${stroke[0]} to ${stroke.at(-1)}`;
        const results = [];
        const { cut, asked } = cutStroke(fresh, stroke, scale);
        if (cut) results.push([draft.judge(fresh, draft.propose(cut, asked)), cut.points]);
        if (kind === 'line') for (const tool of ['line', 'curve']) {
          const drawn = draft.extend(draft.begin(tool, stroke[0], on), stroke.at(-1), on, stroke[0]);
          const result = draft.judge(fresh, drawn);
          results.push([result, (result.joined ?? drawn).points]);
        }
        results.forEach(([result, points], i) => {
          if (!result.ok) return;
          const share = Math.abs(area(result.removed)) / whole;
          assert.ok(share <= 0.5, `${what} takes ${share}`);
          const crosses = isAcross(points, fresh.outline);
          if (crosses && isShort(stroke)) assert.ok(!hasOtherWay(i ? [stroke[0], stroke.at(-1)] : stroke, i ? { exact: true } : { ...onPaper(scale), reach: 0.05 }), `${what} runs across`);
          if (i) return;
          most = Math.max(most, share);
          across += crosses;
          little += crosses && isShort(stroke);
        });
      }
      t.diagnostic(`${kind}, ${scale}: ${across} of 400 across, ${little} of them short with no other way, at most ${(100 * most).toFixed(0)}% of the paper`);
    }
  }
});

test('C3: what falls away is the smaller part, Swap sides gives the other, a loop round the center means the center, and a stored cut is read as before', () => {
  for (const [r, falls] of [[20, 'center'], [50, 'center'], [60, 'center'], [75, 'outside'], [85, 'outside']]) {
    const arc = trace((f) => polar(r, -3 + 36 * f), 40);
    const { cut, falls: first } = cutStroke(fresh, arc, CLOSE);
    assert.equal(first, falls, String(r));
    const proposed = draft.propose(cut);
    const other = falls === 'center' ? 'outside' : 'center';
    assert.deepEqual([draft.judge(fresh, proposed).falls, draft.judge(fresh, { ...proposed, falls: other }).falls], [falls, other]);
    assert.equal(tryCut(fresh, { type: 'free', points: cut.points, via: cut.via }, { strict: true }).falls, 'outside', 'a stored cut keeps the center if it says nothing');
  }
  assert.equal(cutStroke(fresh, circle([0, 0], 82, 0.1), CLOSE).asked, 'center');
});

test('C3: Swap sides on a line that was taken on to the edges keeps the line where it is, and twice gives the first part back', (t) => {
  const paper = fresh.outline.map((v) => v.p);
  const whole = Math.abs(area(paper));
    const proveSwap = (drawn, what) => {
    const first = draft.judge(fresh, drawn);
    assert.ok(first.splits, what);
    const swap = (result) => draft.judge(fresh, { ...drawn, falls: result.falls === 'center' ? 'outside' : 'center' });
    const other = swap(first);
    assert.deepEqual(other.joined, first.joined, `${what}: the same line`);
    assert.deepEqual([other.splits, other.falls], [true, first.falls === 'center' ? 'outside' : 'center'], what);
    const parts = [first, other].map(({ removed }) => Math.abs(area(removed)));
    assert.ok(Math.abs(parts[0] + parts[1] - whole) < 1e-6, `${what}: ${parts} of ${whole}`);
    assert.deepEqual(swap(other), draft.judge(fresh, { ...drawn, falls: first.falls }), what);
    assert.deepEqual(swap(other).design, first.design, `${what}: back again`);
    return Boolean(first.joined);
  };
  assert.ok(proveSwap(line('line', [[47.6, 20.3], [69.1, 0]]), 'the one that was found'));
  for (const tool of ['line', 'curve', 'free']) {
    const random = seeded(47);
    let [made, tried, joined] = [0, 0, 0];
    while (made < 200) {
      assert.ok(tried++ < 20000, `${tool}: ${made} in ${tried}`);
      // Some ends are on a fold, and some inside the paper.
      const [a, b] = [random() < 0.3 ? 0 : random() * 30, random() < 0.3 ? 30 : random() * 30];
      const ends = [polar(12 + random() * 78, a), polar(12 + random() * 78, b)];
      if (!ends.every((p) => inPolygon(p, paper) || nearestOnOutline(p, fresh.outline).dist < 1e-6) || dist(...ends) < JOIN.mark) continue;
      let drawn = line(tool, ends);
      if (tool === 'curve') drawn = draft.move(drawn, { kind: 'middle' }, [0, 1].map((k) => (ends[0][k] + ends[1][k]) / 2 + (random() - 0.5) * 12), { outline: fresh.outline, reach: 1 }).line;
      if (tool === 'free') {
        const { cut, ok, asked } = cutStroke(fresh, wobbly(through(...ends), random, 0.2), CLOSE);
        if (!ok) continue;
        drawn = draft.propose(cut, asked);
        // Most of them with an end taken off its edge since, which is then joined again.
        if (made % 4) drawn = draft.move(drawn, { kind: 'end', index: drawn.points.length - 1 }, ends[1], { outline: fresh.outline, reach: 0 }).line;
      }
      const first = draft.judge(fresh, drawn);
      if (!first.ok || !first.splits || (tool !== 'free' && !first.joined)) continue;
      joined += proveSwap(drawn, `${tool} ${JSON.stringify(drawn)}`);
      made++;
    }
    t.diagnostic(`${made} of ${tried} times a ${tool}, ${joined} of them joined`);
    assert.ok(joined >= 50, `${joined} joined`);
  }
});

/** A stroke that stays on the paper, does not cross itself and is no loop. */
function openStroke(random, { outline }, flat) {
  const paper = outline.map((corner) => corner.p);
  for (;;) {
    const corners = [polar(12 + random() * 75, random() * (flat ? 30 : 360))];
    let heading = random() * 6.28;
    for (let i = 0; i < 1 + random() * 4; i++) {
      const [x, y] = corners.at(-1);
      const step = flat ? 3 + random() * 12 : 6 + random() * 22;
      corners.push([x + step * Math.cos(heading), y + step * Math.sin(heading)]);
      heading += (random() - 0.5) * 3;
    }
    const stroke = wobbly(through(...corners), random, random() * 0.4);
    const length = lengthOf(stroke);
    if (length >= JOIN.mark && dist(stroke[0], stroke.at(-1)) > length / 4 && !selfCrossing(stroke)
      && stroke.every((p) => inPolygon(flat ? p : foldPoint(p), paper))) return stroke;
  }
}

for (const [what, designs, wanted, most] of [['an uncut flake', [fresh], 1000, 0.97], ['cut flakes', flakes(24), 400, 0.85]]) {
  test(`11, 16: random open strokes on ${what} that reach no edge are never refused for that, and what they become is a real cut`, (t) => {
    const random = seeded(11);
    const [reasons, times] = [{}, []];
    let [tried, made] = [0, 0];
    for (let i = 0; tried < wanted; i++) {
      const design = designs[i % designs.length];
      const how = { flat: i % 2 === 1 };
      const stroke = openStroke(random, design, how.flat);
      const scale = [1.64, 2.5, 3.4, 3.8][i % 4];
      // Within reach at both ends of any part, the version before would have cut it, or given another reason.
      const near = (p) => nearestOnOutline(p, design.outline).dist <= 6;
      if ([stroke[0], stroke.at(-1)].map((p) => (how.flat ? p : foldPoint(p))).every(near)) continue;
      tried++;
      const began = performance.now();
      const result = cutStroke(design, stroke, scale, how);
      times.push(performance.now() - began);
      assert.notEqual(result.code, 'no-edge');
      if (!result.ok) {
        reasons[result.code] = (reasons[result.code] ?? 0) + 1;
        continue;
      }
      if (made++ % 8 === 0) prove(result.design, `stroke ${i}`);
      for (const p of [result.cut.points[0], result.cut.points.at(-1)]) assert.ok(nearestOnOutline(p, design.outline).dist < 1e-5, 'its ends lie on an edge');
    }
    times.sort((a, b) => a - b);
    t.diagnostic(`${made} of ${tried} became cuts, others ${JSON.stringify(reasons)}; 95% within ${times[Math.floor(tried * 0.95)].toFixed(0)} ms, worst ${times.at(-1).toFixed(0)}`);
    assert.ok(made >= most * tried);
    // 'leaves' is for a stroke that itself brushes a fold. The page judges it again as a waiting line, and says that it 'meets' an edge.
    assert.deepEqual(Object.keys(reasons).filter((code) => !['bridge', 'centre', 'near-tip', 'small', 'joins', 'tiny-middle', 'crosses', 'leaves'].includes(code)), []);
  });
}

test('12: straight across and 8 mm short of the far fold, a line makes a center hole, and beside an earlier cut it joins that', () => {
  const short = polar(30, 30 - (Math.asin(8 / 30) * 180) / Math.PI); // 8 mm from the fold between points
  assert.ok(Math.abs(short[0] * VALLEY[1] - short[1] * VALLEY[0] - 8) < 1e-9);
  for (const result of [cutStroke(fresh, through([30, 0], short), CLOSE), draft.judge(fresh, line('line', [[30, 0], short]))]) {
    assert.deepEqual([result.ok, result.falls], [true, 'center']);
    prove(result.design, 'a center hole');
  }

  const { design } = tryCut(fresh, { type: 'free', points: [[40, 0], [55, 17], [70, 0]] }, { exact: true });
  // Square to the cut's outer side, which runs from the tip at [55, 17] to [70, 0].
  const side = [62.5, 8.5];
  const away = [17, 15].map((v) => v / Math.hypot(17, 15));
  const end = side.map((v, k) => v + 8 * away[k]);
  const start = polar(86, 14);
  const result = draft.judge(design, line('line', [start, end]));
  assert.ok(result.ok, result.message);
  assert.ok(dist(result.joined.points.at(-1), side) < 1e-6, JSON.stringify(result.joined));
});

test('13, 16: a Line and a Curve with both ends well inside the paper can be cut, their dots stay, and what is drawn is what is cut', () => {
  const random = seeded(13);
  for (const tool of ['line', 'curve']) {
    for (let made = 0; made < 150;) {
      const points = [0, 1].map(() => polar(15 + random() * 70, random() * 30));
      if (dist(...points) < JOIN.mark || points.some((p) => !inPolygon(p, fresh.outline.map((v) => v.p)) || nearestOnOutline(p, fresh.outline).dist < 8)) continue;
      made++;
      const drawn = line(tool, points);
      const before = JSON.stringify(drawn);
      const result = draft.judge(fresh, drawn);
      assert.ok(result.ok, `${before}: ${result.message}`);
      assert.equal(JSON.stringify(drawn), before);
      assert.deepEqual(result.joined.points.slice(1, -1), points);
      assert.deepEqual(result.design.cuts[0].points.length, 4);
      result.design.cuts[0].points.forEach((p, i) => assert.ok(dist(p, result.joined.points[i]) < 1e-6));
      assert.equal(draft.isOpen(drawn), tool === 'line', 'a corner can still be added to a Line');
      if (made % 5 === 0) prove(result.design, before);
    }
  }
});

test('13: joins count toward the parts of a line, and with no room for one the message is the same as for too many', () => {
  const zigzag = (parts, from) => Array.from({ length: parts + 1 }, (_, i) => (i || from === 'inside' ? [40 + i * 5, i % 2 ? 14 : 9] : [40, 0]));
  for (const [parts, from, code] of [[7, 'edge', undefined], [6, 'inside', undefined], [8, 'edge', 'most-lines'], [7, 'inside', 'most-lines']]) {
    const result = draft.judge(fresh, line('line', zigzag(parts, from)));
    assert.deepEqual([result.code, result.waiting], [code, undefined], `${parts} parts from the ${from}`);
  }
});

test('15: a line that cannot be cut however it is joined waits, joined the shortest way, with that reason', () => {
  const near = [[3.1, 1.7], [37, 12.8]]; // it begins too near the center
  const stroke = cutStroke(fresh, through(...near), CLOSE);
  assert.deepEqual([stroke.ok, canWait(stroke)], [false, true]);
  const curve = draft.judge(fresh, line('curve', near));
  assert.ok(!curve.ok && !curve.waiting && curve.joined && curve.message);
  assert.ok(draft.judge(fresh, line('line', near)).waiting, 'a Line can still go on');
});

test('15: a mark under 6 mm is not joined, and a stroke off the paper is told to draw on it', () => {
  const mark = (length) => through(polar(60, 15), polar(60 + length, 15));
  assert.deepEqual([cutStroke(fresh, mark(5.9), CLOSE).code, cutStroke(fresh, mark(6.1), CLOSE).ok], ['small', true]);
  assert.ok(!canWait(cutStroke(fresh, mark(5.9), CLOSE)));
  assert.equal(draft.judge(fresh, line('curve', [polar(60, 15), polar(65.9, 15)])).code, 'small');
  const off = cutStroke(fresh, through([120, 0], [120, 30]), CLOSE);
  assert.deepEqual([off.code, off.message, canWait(off)], ['off-paper', 'Draw on the paper.', false]);
});

test('15: a loop is never joined, and one that fits on neither fold is refused with the reason there', () => {
  const small = cutStroke(fresh, circle(polar(60, 14), 2), CLOSE);
  assert.deepEqual([small.ok, small.code, canWait(small)], [false, 'small', false]);
  const large = cutStroke(fresh, circle(polar(50, 15), 12, 0.3), 1.64);
  assert.ok(large.ok, 'one that fits moves there');
  // On flakes with little room, whatever the reason.
  const random = seeded(15);
  const reasons = {};
  for (const design of [...flakes(12), randomFrill(1), randomFrill(5)]) {
    const paper = design.outline.map((v) => v.p);
    for (let i = 0; i < 60; i++) {
      const ring = circle(polar(15 + random() * 75, 5 + random() * 20), 2 + random() * 5, random());
      if (!ring.every((p) => inPolygon(p, paper))) continue;
      const { ok, code, notice, cut } = cutStroke(design, ring, CLOSE);
      if (!ok) reasons[code] = (reasons[code] ?? 0) + 1;
      if (ok) assert.ok([null, 'moved'].includes(notice) && Math.abs(lengthOf(cut.points)) > 0);
    }
  }
  assert.ok(Object.keys(reasons).length >= 2 && !reasons['no-edge'], JSON.stringify(reasons));
});

test('15: with the paper gone from under an end, a line has nowhere to go and says to draw on it', () => {
  const { design } = tryCut(fresh, { type: 'free', points: [[40, 0], [55, 17], [70, 0]] }, { exact: true });
  assert.equal(draft.judge(design, line('curve', [[55, 6], polar(90, 15)])).code, 'off-paper');
});

test('16: on hard flakes too, random strokes and lines never end as a cut short of an edge', () => {
  const random = seeded(16);
  for (const design of [1, 5, 9, 13].map(randomFrill)) {
    for (let i = 0; i < 60; i++) {
      assert.notEqual(cutStroke(design, randomStroke(random), CLOSE).code, 'no-edge');
      const points = [0, 1].map(() => polar(10 + random() * 80, random() * 30));
      assert.notEqual(draft.judge(design, line('curve', points)).code, 'no-edge');
    }
  }
});

test('16: the quick answer to whether a line can be cut is the same as the slow one', () => {
  const random = seeded(17);
  const codes = {};
  for (const design of [2, 6, 9, 13].map(randomFrill)) {
    for (let i = 0; i < 160; i++) {
      const points = [0, 1].map(() => polar(10 + random() * 80, random() * 30));
      const cut = { type: 'free', points: points.map((p) => nearestOnOutline(p, design.outline).point) };
      const [quick, slow] = [true, false].map((yes) => tryCut(design, cut, { exact: true, quick: yes }).code ?? 'ok');
      assert.equal(quick, slow);
      codes[slow] = (codes[slow] ?? 0) + 1;
    }
  }
  assert.ok(codes.bridge > 20 && codes.ok > 20, JSON.stringify(codes));
});

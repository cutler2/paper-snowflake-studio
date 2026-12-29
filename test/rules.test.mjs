import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIMITS } from '../src/config.js';
import { fromData, toData } from '../src/design.js';
import { area, unfold } from '../src/geometry.js';
import { firstFit, message, newDesign, tryCut } from '../src/rules.js';
import { bridgeFaults } from './raster.mjs';

const free = (...points) => ({ type: 'free', points });
const shape = (name, edge, at, height) => ({ type: 'shape', shape: name, edge, at, height });
/** A box cut into the point edge. */
const box = (from, to, depth) => free([from, 0], [from, depth], [to, depth], [to, 0]);

const accepts = (cut, design = newDesign()) => {
  const result = tryCut(design, cut);
  assert.ok(result.ok, `expected to be accepted, got ${result.code}`);
  return result;
};
const refuses = (cut, code, design = newDesign()) => {
  const before = JSON.stringify(design);
  const result = tryCut(design, cut);
  assert.equal(result.ok, false, 'expected to be refused');
  assert.equal(result.code, code);
  assert.equal(result.message, message(code));
  assert.equal(JSON.stringify(design), before, 'a refusal must not change the design');
  return result;
};

test('bridge just over the limit is accepted, just under is refused', () => {
  // The corner nearest the valley edge is half the bridge from that fold.
  const depthFor = (bridge) => (20 - bridge / 2) / Math.cos(Math.PI / 6);
  const good = accepts(box(40, 55, depthFor(LIMITS.bridge + 0.05)));
  assert.deepEqual(bridgeFaults(unfold(good.design.outline), LIMITS.bridge, 10), []);
  assert.ok(refuses(box(40, 55, depthFor(LIMITS.bridge - 0.05)), 'bridge').spot.length > 2);
});
test('opening just over and just under', () => {
  accepts(box(45, 45.05 + LIMITS.minOpening, 12));
  refuses(box(45, 44.95 + LIMITS.minOpening, 12), 'small');
});
test('largest circle just over and just under', () => {
  accepts(box(45, 62, LIMITS.minCircle + 0.05));
  refuses(box(45, 62, LIMITS.minCircle - 0.05), 'small');
});
test('centre zone just outside and just inside', () => {
  const notch = (from) => free([from, 0], [from + 14, 7], [from + 21, 0]);
  accepts(notch(LIMITS.centre + 0.05));
  refuses(notch(LIMITS.centre - 0.05), 'centre');
});
test('S11: the number of cuts has no limit', () => {
  let design = newDesign();
  // Triangles on either fold, small enough to leave room for each other.
  for (let at = 13; at < 90; at += 9.2) {
    for (const [x, y] of [[1, 0], [Math.cos(Math.PI / 6), 0.5]]) {
      const points = [[at, 0], [at + 1, 4.5], [at + 4, 4.5], [at + 5.1, 0]].map(([u, v]) => [u * x + v * y, y ? u * y - v * x : v]);
      design = tryCut(design, free(...points)).design ?? design;
    }
  }
  assert.ok(design.cuts.length >= 12, `${design.cuts.length} cuts`);
  assert.ok(fromData(toData(design)).ok);
});

test('a thin tip may stick out by 10 but no more', () => {
  const half = 1.5;
  // The shrunken flake reaches furthest into the root of the tongue on its middle line, where it
  // is half a bridge from both root corners. The tongue's own corners are the furthest points.
  const root = Math.sqrt((LIMITS.bridge / 2) ** 2 - half ** 2);
  const longest = Math.sqrt(10 ** 2 - half ** 2) - root;
  const tongue = (length) =>
    free([30 + length, 0], [30 + length, half], [30, half], [30, 10], [60, 10], [60, 0]);
  accepts(tongue(longest - 0.05));
  refuses(tongue(longest + 0.05), 'bridge');
});

test('a cut-out may not nearly break through to the outside, even if the flake stays in one piece', () => {
  // The roof tip of a house 0.4 from the point of the flake.
  refuses(shape('house', 'point', 75.6, 24), 'bridge');
});

test('a line may run along an edge before or after it cuts, on either fold and in either direction', () => {
  const plain = [[45, 0], [52, 12], [60, 0]];
  const onValley = ([x, y]) => [x * Math.cos(Math.PI / 6) + y * 0.5, x * 0.5 - y * Math.cos(Math.PI / 6)];
  const lines = {
    before: [[30, 0], ...plain], after: [...plain, [75, 0]], both: [[30, 0], ...plain, [75, 0]],
    'in two steps': [[25, 0], [32, 0], ...plain], 'a hair inside': [[30, 0.001], [38, -0.001], ...plain],
  };
  for (const [name, line] of Object.entries(lines)) {
    for (const [fold, lay] of [['point', (p) => p], ['valley', onValley]]) {
      for (const way of ['forward', 'backward']) {
        const turn = (l) => (way === 'forward' ? l : [...l].reverse()).map(lay);
        const wanted = accepts(free(...turn(plain))).design.outline;
        const { design, adjusted } = accepts(free(...turn(line)));
        design.outline.forEach(({ p }, i) => assert.ok(Math.hypot(p[0] - wanted[i].p[0], p[1] - wanted[i].p[1]) < 0.01, `${name} ${fold} ${way}`));
        assert.equal(adjusted, false, `${name} ${fold} ${way}`);
        assert.ok(fromData({ version: 1, cuts: [free(...turn(line))] }).ok, `${name} ${fold} ${way}: loading`);
      }
    }
  }
});

test('two cuts that meet at one point of a fold are refused', () => {
  const { design } = accepts(free([30, 0], [40, 10], [50, 0]));
  refuses(free([50, 0], [60, 10], [70, 0]), 'bridge', design);
});

test('a loaded cut right across that says nothing keeps the centre side, as in version 1', () => {
  const { ok, design } = fromData({ version: 1, cuts: [free([30, 0], [26, 15.01])] });
  assert.ok(ok);
  assert.equal(unfold(design.outline).length, 1);
  assert.ok(area(design.outline.map((v) => v.p)) < 300);
  assert.deepEqual(design.outline[0].p, [0, 0]);
});

test('lines that miss an edge, cross themselves, or nibble at the centre are refused', () => {
  refuses(free([50, 0], [50, 12]), 'no-edge');
  refuses(free([50, 10], [60, 10]), 'no-edge');
  refuses(free([-40, 0], [-40, 20]), 'no-edge');
  refuses(free([40, 0], [60, 20], [60, 5], [40, 15], [30, 0]), 'crosses');
  refuses(free([8, 0], [15, 5], [25, 0]), 'centre');
  refuses(free([50, 0], [50, 0.01]), 'small');
  refuses(free([50, 0], [60, 0]), 'small');
});

test('a line that turns straight back along itself crosses itself, and one with a sharp corner does not', () => {
  const back = [[46, 0], [52, 8], [49, 4], [55, 12], [60, 0]];
  refuses(free(...back), 'crosses');
  assert.equal(tryCut(newDesign(), free(...back), { exact: true }).code, 'crosses');
  assert.equal(fromData({ version: 1, cuts: [free(...back)] }).code, 'crosses');
  accepts(free([46, 0], [52, 8], [51, 4], [58, 12], [62, 0]));
});

test('shapes off the paper, off the fold, or on a used stretch are refused', () => {
  refuses(shape('house', 'point', 80, 24), 'shape-off');
  // Too near a center that is not cut, that is the reason, also where the shape would reach across the other fold.
  for (const edge of ['point', 'valley']) {
    for (const at of [-5, 0, 5, 9]) refuses(shape('house', edge, at, 24), 'shape-centre');
    refuses(shape('bird', edge, 13, 24), 'shape-centre');
    // These just touch the other fold.
    for (const size of [21, 24]) refuses(shape('circle', edge, size / 2, size), 'shape-centre');
  }
  const { design } = accepts(shape('house', 'point', 40, 24));
  refuses(shape('house', 'point', 45, 24), 'shape-off', design);
});

test('ends within 4 snap to the edge, and snapping is not reported as tidied', () => {
  const far = accepts(free([45, 3.5], [45, 12], [60, 12], [60, 3.5]));
  assert.equal(far.adjusted, false, 'snapping an end does not count');
  assert.deepEqual(far.design.cuts[0].points[0], [45, 0]);
  assert.equal(accepts(free([45, 0.5], [45, 12], [60, 12], [60, 0.5])).adjusted, false);
  refuses(free([45, 4.5], [45, 12], [60, 12], [60, 0]), 'no-edge');
});

test('a line begins where it enters the paper and ends where it first leaves', () => {
  const { design, adjusted } = accepts(free([45, -10], [50, 14], [62, -8], [75, 14]));
  assert.equal(adjusted, false, 'what is drawn off the paper is ignored without a message');
  const [first, last] = [design.cuts[0].points[0], design.cuts[0].points.at(-1)];
  assert.ok(Math.abs(first[1]) < 1e-9 && first[0] > 45 && first[0] < 50);
  assert.ok(Math.abs(last[1]) < 1e-9 && last[0] > 50 && last[0] < 62);
});

test('a loop drawn after the line has left the paper is ignored', () => {
  const { adjusted } = accepts(free([45, -2], [50, 14], [62, -8], [70, -8], [64, -2], [64, -12]));
  assert.equal(adjusted, false);
});

test('an ordinary drag that ends just past the edge is not reported as tidied', () => {
  // Hand-drawn strokes: a point every 0.8 mm, drifting smoothly up to 0.5 off the line meant.
  const along = (corners) => corners.slice(1).flatMap((b, i) => {
    const a = corners[i];
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.8);
    return Array.from({ length: n }, (_, k) => [0, 1].map((x) => a[x] + ((b[x] - a[x]) * (k + 1)) / n));
  });
  const strokes = [
    [[45, -2], [52, 13], [60, -2]], [[45, -3], [45, 12], [60, 12], [60, -2]], [[62, -2], [54, 33.5]],
    [[40, -2], [42, 10], [50, 14], [57, 9], [59, -2]], [[40, -2], [42, 10], [48, 7], [52, 14], [57, 9], [59, -2]],
  ];
  for (const [i, corners] of strokes.entries()) {
    for (let seed = 0; seed < 25; seed++) {
      const drag = along(corners).map(([x, y], k) => [
        x + 0.3 * Math.sin(k / 3 + seed) + 0.2 * Math.sin(k / 1.3 + 2 * seed),
        y + 0.3 * Math.cos(k / 3.7 + 3 * seed) + 0.2 * Math.sin(k / 1.1 + seed),
      ]);
      const result = tryCut(newDesign(), { type: 'free', points: drag }, { wobble: 0.7 });
      assert.ok(result.ok, `stroke ${i} seed ${seed}: ${result.code}`);
      assert.equal(result.adjusted, false, `stroke ${i} seed ${seed}`);
    }
  }
});

/** Points every 0.8 mm along straight lines, as a drag sends them. */
const dragged = (...corners) => [corners[0], ...corners.slice(1).flatMap((b, i) => {
  const a = corners[i];
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.8);
  return Array.from({ length: n }, (_, k) => [0, 1].map((x) => a[x] + ((b[x] - a[x]) * (k + 1)) / n));
})];
const byHand = (points) => tryCut(newDesign(), { type: 'free', points }, { wobble: 0.7 });
const reversed = (points) => [...points].reverse();

test('a stretch close beside an edge is dropped from a hand-drawn line, so it leaves no slit', () => {
  const lines = {
    'the reported one': [[28, 0.4], [48, 0.4], [55, 14], [66, 0]],
    'from the edge itself': [[28, 0], [48, 0.8], [55, 14], [66, 0]],
    'from outside the paper': [[28, -0.6], [31, 0.6], [48, 0.6], [55, 14], [66, 0]],
    'wandering over the edge': [[28, -0.3], [34, 0.5], [40, -0.3], [48, 0.5], [55, 14], [66, 0]],
  };
  for (const [name, corners] of Object.entries(lines)) {
    for (const way of [corners, reversed(corners)]) {
      for (const result of [byHand(dragged(...way)), tryCut(newDesign(), free(...way))]) {
        assert.ok(result.ok, `${name}: ${result.code}`);
        assert.equal(result.adjusted, false, name);
        const { points } = result.design.cuts[0];
        assert.equal(points.length, 3, `${name}: ${JSON.stringify(points)}`);
        const low = Math.min(points[0][0], points.at(-1)[0]);
        assert.ok(low > 46 && low < 49, `${name}: starts at ${low}`);
        assert.ok(Math.hypot(points[1][0] - 55, points[1][1] - 14) < 0.8, name);
        assert.ok(fromData(toData(result.design)).ok, `${name}: loading`);
      }
    }
  }
  const { design } = accepts(free([28, 0.4], [48, 0.4], [55, 14], [55.01, 14], [66, 0.4], [80, 0.4]));
  assert.ok(design.cuts[0].points[0][0] > 46 && design.cuts[0].points.at(-1)[0] < 67, 'both ends');
});

test('a loaded cut that would leave a slit is refused with its reason', () => {
  for (const line of [[[28, 0.4], [48, 0.4], [55, 14], [66, 0]], [[28, 0], [48, 0.8], [55, 14], [66, 0]]]) {
    for (const way of [line, reversed(line)]) {
      const result = fromData({ version: 1, cuts: [free(...way)] });
      assert.deepEqual([result.ok, result.cut, result.code], [false, 1, 'slit']);
      assert.match(result.message, /thin slit/);
    }
  }
});

test('a shallow cut is left as it was drawn', () => {
  const lines = [[[30, 0], [52, 5], [60, 14], [66, 0]], [[25, 0], [60, 7], [66, 0]], [[45, 0], [45.6, 0.9], [52, 13], [60, 0]], [[60, 0], [52, 30.02]]];
  for (const line of lines) {
    for (const way of [line, reversed(line)]) {
      const { design } = accepts(free(...way));
      design.cuts[0].points.forEach((p, i) => assert.ok(Math.hypot(p[0] - way[i][0], p[1] - way[i][1]) < 0.01, JSON.stringify(design.cuts[0].points)));
      assert.ok(fromData({ version: 1, cuts: [free(...way)] }).ok);
      const hand = byHand(dragged(...way));
      assert.ok(hand.ok && !hand.adjusted);
      const { points } = hand.design.cuts[0];
      for (const [k, at] of [[0, 0], [points.length - 1, way.length - 1]]) {
        assert.ok(Math.hypot(points[k][0] - way[at][0], points[k][1] - way[at][1]) < 1.5, `${JSON.stringify(way)} became ${JSON.stringify(points)}`);
      }
    }
  }
});

test('a V that stops short of the edge keeps its tip', () => {
  const vees = [[[45, 0], [53, 14], [62, 0]], [[42, 0], [53, 14], [54, 0]], [[35, 0], [55, 12], [75, 0]], [[28, 0], [55, 8], [82, 0]]];
  for (const [a, tip, b] of vees) {
    for (const short of [1.5, 2, 2.5, 3, 3.8]) {
      const stop = (end) => [0, 1].map((k) => end[k] + ((tip[k] - end[k]) * short) / tip[1]);
      const drawn = [stop(a), tip, stop(b)];
      for (const result of [byHand(dragged(...drawn)), tryCut(newDesign(), free(...drawn))]) {
        const name = `${JSON.stringify(drawn)}: ${result.code ?? JSON.stringify(result.design.cuts[0].points)}`;
        assert.ok(result.ok, name);
        assert.equal(result.adjusted, false, name);
        const nearest = Math.min(...result.design.cuts[0].points.map((p) => Math.hypot(p[0] - tip[0], p[1] - tip[1])));
        assert.ok(nearest < 0.8, name);
      }
    }
  }
});

test('a wobbly arch stays a curve within the limit', () => {
  const drag = Array.from({ length: 60 }, (_, i) => {
    const t = (i / 59) * Math.PI;
    return [55 - 11 * Math.cos(t) + 0.2 * Math.sin(i * 2), 13 * Math.sin(t) + 0.2 * Math.cos(i * 3)];
  });
  const result = tryCut(newDesign(), { type: 'free', points: drag }, { wobble: 0.7 });
  assert.ok(result.ok, result.code);
  assert.ok(result.design.cuts[0].points.length <= 4);
  assert.ok(result.design.cuts[0].via.some(Boolean));
  assert.equal(result.adjusted, false);
});

test('a shape is offered at the first place it fits, or nowhere', () => {
  let design = newDesign();
  for (let cut = firstFit(design, 'house', 24); cut; cut = firstFit(design, 'house', 24)) ({ design } = accepts(cut, design));
  assert.ok(design.cuts.length >= 3, `only ${design.cuts.length} houses fit`);
});

test('a loaded design that breaks a limit is refused, naming the cut and the reason', () => {
  const data = (...cuts) => ({ version: 4, cuts });
  const good = shape('house', 'point', 50, 24);
  const cases = [
    [data(good, box(25, 29, 12)), 2, 'small'],
    [data(shape('tree', 'point', 40, 10.9)), 1, 'wrong-height'],
    [data(good, shape('heart', 'valley', 30, 40.1)), 2, 'wrong-height'],
    [data(good, shape('tree', 'point', 26, 24)), 2, 'bridge'],
    [data(shape('heart', 'point', 9, 18)), 1, 'shape-centre'],
    [data(shape('tree', 'point', 80, 24)), 1, 'shape-off'],
    [data(free([40, 0], ...Array.from({ length: 8 }, (_, i) => [42 + 2 * i, i % 2 ? 9 : 12]), [60, 0])), 1, 'too-many-lines'],
    [data(free([50, 0], [50, 12])), 1, 'no-edge'],
    [data(...Array.from({ length: 4 }, () => good)), 2, 'shape-off'],
  ];
  for (const [written, cut, code] of cases) {
    const result = fromData(written);
    assert.equal(result.ok, false);
    assert.deepEqual([result.cut, result.code], [cut, code]);
    assert.ok(result.message.length > 20);
  }
});

test('loading never makes a cut other than the one written', () => {
  const load = (points) => fromData({ version: 1, cuts: [shape('house', 'valley', 50, 24), free(...points)] });
  const refused = [
    ['a second notch after the line leaves the paper', [[40, 0], [47, 12], [55, 0], [62, -4], [66, 0], [72, 12], [80, 0]], 'leaves'],
    ['a start outside the paper', [[45, -2], [52, 13], [60, 0]], 'leaves'],
    ['an end outside the paper', [[45, 0], [52, 13], [60, -2]], 'leaves'],
    ['an edge touched on the way', [[40, 0], [47, 12], [55, 0], [62, 12]], 'leaves'],
    ['an end 3.9 from the edge', [[45, 0], [45, 12], [60, 12], [60, 3.9]], 'no-edge'],
    ['an end 0.6 from the edge', [[45, 0.6], [45, 12], [60, 12], [60, 0]], 'no-edge'],
  ];
  for (const [name, points, code] of refused) {
    const result = load(points);
    assert.deepEqual([result.ok, result.cut, result.code], [false, 2, code], name);
    assert.ok(result.message.length > 20);
  }
  // A small slip at an edge is still allowed, on either side of it.
  const { ok, code, design } = load([[45, 0.4], [45, 8], [60, 8], [60, -0.4]]);
  assert.ok(ok, code);
  assert.deepEqual(design.cuts[1].points, [[45, 0], [45, 8], [60, 8], [60, 0]]);
});

test('loading checks types strictly, keeps only known fields and never throws', () => {
  const good = shape('house', 'point', 40, 24);
  const data = (...cuts) => ({ version: 4, cuts });
  const line = [[45, 0], [45, 12], [60, 12], [60, 0]];
  const holed = [...line];
  delete holed[1];
  const revoked = () => {
    const { proxy, revoke } = Proxy.revocable([], {});
    revoke();
    return proxy;
  };
  const trap = { type: 'free', get points() { throw new Error('trap'); } };
  const bad = {
    'version as text': { ...data(good), version: '4' },
    'a list with a hole': data({ type: 'free', points: holed }),
    'a point with holes': data({ type: 'free', points: [new Array(2), ...line] }),
    'an empty slot for a cut': data(...new Array(1)),
    'a huge number': data({ type: 'free', points: [[1e300, 1e300], ...line.slice(1)] }),
    'only huge numbers': data({ type: 'free', points: [[1e300, 0], [0, 1e300]] }),
    'shape in a list': data({ ...good, shape: ['house'] }),
    'edge in a list': data({ ...good, edge: ['point'] }),
    'a huge place': data({ ...good, at: 1e300 }),
    'a function for a line': data({ type: 'free', points: () => line }),
    'a field that throws': data(trap),
    'a list of cuts that is gone': { version: 1, cuts: revoked() },
    'a cut that is gone': data(revoked()),
    'points that are gone': data({ type: 'free', points: revoked() }),
    'cuts that throw': { version: 1, get cuts() { throw new Error('trap'); } },
  };
  for (const [name, data] of Object.entries(bad)) {
    let result;
    assert.doesNotThrow(() => { result = fromData(data); }, name);
    assert.deepEqual([result.ok, result.code], [false, 'unreadable'], name);
  }
  const kept = fromData(data({ ...good, note: 'hello', act: () => 1 }));
  assert.ok(kept.ok);
  assert.deepEqual(kept.design.cuts, [good]);
});

test('unreadable designs are refused without throwing', () => {
  const bad = [
    null, 7, {}, { version: 2 }, { version: 0, cuts: [] }, { version: 6, cuts: [] }, { version: 5 },
    ...[null, {}, { type: 'free', points: [[1, 2]] }, { type: 'free', points: [[1, NaN], [2, 3]] },
      shape('boat', 'point', 40, 24), shape('constructor', 'point', 40, 24), shape('house', 'trim', 40, 24), shape('house', 'point', '40', 24),
    ].map((cut) => ({ version: 1, cuts: [cut] })),
  ];
  for (const data of bad) assert.equal(fromData(data).code, 'unreadable', JSON.stringify(data));
});

test('plain data keeps the order and kind of every cut, and names no difficulty', () => {
  const { design } = accepts(shape('heart', 'valley', 40, 18));
  assert.deepEqual(toData(design), { version: 5, cuts: [shape('heart', 'valley', 40, 18)] });
});

test('18, 27: designs of version 1 to 4 load whatever difficulty they name, and can then be cut up to the one set of limits', () => {
  const cuts = [shape('house', 'point', 40, 24), free([80, 0], [90, 17])];
  const { design } = fromData({ version: 5, cuts });
  assert.equal(design.cuts.length, 2);
  for (const version of [1, 2, 3, 4]) {
    for (const difficulty of ['easy', 'medium', 'hard', 'unheard of', undefined]) {
      const old = fromData({ version, difficulty, cuts });
      assert.deepEqual(old, { ok: true, design }, `${version} ${difficulty}`);
    }
    // An opening of 5.5, which Easy refused.
    const { design: more } = accepts(box(20, 25.5, 6), fromData({ version, difficulty: 'easy', cuts }).design);
    assert.deepEqual(toData(more), { version: 5, cuts: more.cuts });
  }
});

/** A line from the point edge back to it with this many parts, along a half circle, so that every part turns a little. */
const arch = (type, parts) => ({
  type,
  points: Array.from({ length: parts + 1 }, (_, i) => [55 - 20 * Math.cos((i * Math.PI) / parts), i % parts ? 20 * Math.sin((i * Math.PI) / parts) : 0]),
});

test('a composed cut may have 200 parts, keeps its kind when loaded again, and passes every other rule', () => {
  const load = (...cuts) => fromData({ version: 5, cuts });
  const { ok, design } = load(arch('composed', LIMITS.composedLines));
  assert.ok(ok);
  assert.deepEqual(design.cuts, [arch('composed', 200)]);
  assert.deepEqual(fromData(toData(design)).design, design);
  assert.equal(load(arch('composed', 201)).code, 'too-many-lines');
  assert.equal(load(arch('free', 9)).code, 'too-many-lines');
  // The rest is as for a free cut, which the same points as one show.
  const refused = [
    [[45, 0], [52, 29], [60, 0]], [[9, 0], [16, 6], [30, 0]], [[45, 0], [47, 6], [49, 0]], [[45, 0], [60, 12], [45, 12], [60, 0]], [[50, 0], [50, 12]],
    [[40, 0], [47, 12], [55, 0], [62, 12], [70, 0]],
  ];
  for (const points of refused) {
    const [composed, plain] = ['composed', 'free'].map((type) => load({ type, points }));
    assert.equal(composed.ok, false, JSON.stringify(points));
    assert.equal(composed.code, plain.code);
  }
});

test('a composed cut has points and nothing else, and older versions do not know it', () => {
  const cut = arch('composed', 12);
  assert.deepEqual(fromData({ version: 5, cuts: [{ ...cut, via: [], falls: 'center', note: 1 }] }).design.cuts, [cut]);
  for (const version of [1, 2, 3, 4]) assert.equal(fromData({ version, cuts: [cut] }).code, 'unreadable');
});

test('nothing a hand sends is a composed cut, so none of its lines is longer than before', () => {
  const byHand = tryCut(newDesign(), arch('composed', 40));
  assert.ok(byHand.ok);
  assert.equal(byHand.cut.type, 'free');
  assert.ok(byHand.cut.points.length - 1 <= LIMITS.maxLines);
  assert.equal(tryCut(newDesign(), arch('composed', 40), { exact: true }).code, 'too-many-lines');
  assert.equal(tryCut(newDesign(), arch('composed', 8), { exact: true }).cut.type, 'free');
});

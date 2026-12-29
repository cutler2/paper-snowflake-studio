// Puts pictures together into whole flakes that can be cut, one for each level. It makes many by chance, with every
// picture as large as fits, checks each by the app's own rules and scale, and keeps the best.
import { LIMITS, RADIUS, SCORE } from './config.js';
import { VALLEY, area, dist, distToLine, freshOutline, inPolygon, lerp, offFold, openEdges } from './geometry.js';
import { FOLDS, STYLES } from './lines.js';
import { holds, newDesign, tryCut } from './rules.js';
import { score } from './score.js';

export const LEVELS = ['Easy', 'Medium', 'Hard', 'Expert'];

// What a flake of each level is like, so that the four differ. Easy is one bold picture, six times. Hard has paper pictures
// at its points, and Expert paper pictures standing in holes, or a ring of twelve. `most` is the points it may have,
// `strip` the narrowest paper between two cuts, in mm, `plain` how many mm of detail a picture may lose, `round` whether a
// style may round its corners, `ornaments` the most of them, and `layouts` how often each is tried.
const [easy, medium, hard] = SCORE.labels.map(({ most }) => most);
const RULES = {
  Easy: { most: easy, strip: 8, plain: [0.8, 1.4, 2], ornaments: 1, layouts: { holes: 4, arms: 1 } },
  Medium: { most: medium, strip: 6.2, plain: [0.6, 1], ornaments: 2, layouts: { holes: 3, arms: 2, windows: 1 } },
  Hard: { most: hard, strip: 5.4, round: true, plain: [0.5, 0.8], ornaments: 3, layouts: { arms: 5, windows: 1 } },
  Expert: { most: 90, strip: 4.6, round: true, plain: [0], ornaments: 6, layouts: { windows: 5, crown: 2 } },
};
const TRIES = 260; // whole flakes tried at most
const ENOUGH = 30; // good ones, after which no more are tried
const PATIENCE = 3000; // ms, after which a few good ones are enough
const FEW = 4;
const FINISHED = 3; // of the good ones that get ornaments, or more, up to the last, while none of them is of the level
const LAST = 8;
const OVER = 4; // ornaments that could be cut but are too much for the level, after which none is looked for any more
const SLICE = 12; // ms of work between two rests
const TOP = 97; // how far out a paper picture reaches
const MARGIN = 1.5; // the least between a paper picture and the edge of the sheet
const LEAST = 18; // mm. A picture smaller than this across is hard to make out
const STEM = 2.4; // the least a paper picture may be out from its fold near its foot
const GAP = 4; // the least air beside a paper picture
const SPIKE = 25; // degrees. A tip of paper sharper than this looks torn and bends
const WHOLE = area(freshOutline().map(({ p }) => p));

const other = { point: 'valley', valley: 'point' };
const sizeOf = (line) => Math.sqrt(Math.abs(area(line)) * 2);
const paperOf = (outline) => area(outline.map(({ p }) => p)) / WHOLE;
const from = (random, low, high) => low + (high - low) * random();
const pick = (random, list) => list[Math.floor(random() * list.length)];

/** Pick a key by its weight. */
function pickBy(random, weights) {
  let at = random() * Object.values(weights).reduce((a, b) => a + b, 0);
  return Object.keys(weights).find((key) => (at -= weights[key]) < 0);
}

/**
 * How a picture stands as paper: { outer, door }, or null if it can't. `outer` is its outline from the outside of its foot
 * to its top. `door` is the gap between two feet from the top of the gap down, or null if there is none.
 */
export function standing(half) {
  const low = ([up]) => up < 0.02;
  const foot = half.findLastIndex(low);
  const [inner, outer] = [half.slice(0, foot + 1), half.slice(foot)];
  if (inner.every(low)) return outer.length > 1 ? { outer, door: null } : null;
  const down = half.findIndex(low);
  const door = half.slice(0, down + 1);
  const thick = half[foot][1] - half[down][1];
  return half[0][0] > 0.1 && inner.slice(down).every(low) && thick > 0.08 ? { outer, door } : null;
}

/** The same picture on a short stem, for one that can't stand by itself, or null if it is nowhere wider than the stem. */
export function onStem(half) {
  const [lift, wide] = [0.15, 0.07];
  const next = half.findIndex(([, out]) => out > wide);
  if (next < 0) return null;
  const [a, b] = [half[next - 1], half[next]];
  const meets = lerp(a, b, (wide - a[1]) / (b[1] - a[1]));
  return [[0, 0], [0, wide], ...[meets, ...half.slice(next)].map(([up, out]) => [up + lift, out])].map((p) => p.map((v) => v / (1 + lift)));
}

/** How many sharp tips a picture has away from the fold. */
const spikesOf = (line) => line.slice(1, -2).filter((p, i) => {
  const [a, b] = [line[i], line[i + 2]].map((q) => Math.atan2(q[1] - p[1], q[0] - p[0]));
  const [near, far] = [dist(line[i], p), dist(p, line[i + 2])];
  return Math.min(near, far) > 0.1 && Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < (SPIKE * Math.PI) / 180;
}).length;

/** Whether a line from a fold back to it, or to the other, keeps this far from all other edges and from its own mirror image. */
function isClear(line, fold, outline, strip) {
  if (line.some((p) => 2 * offFold(p, other[fold]) < strip)) return false;
  const middle = [0, 1].map((k) => (line[0][k] + line.at(-1)[k]) / 2);
  const nearly = FOLDS[fold](Math.hypot(...middle), 0.01);
  if (!inPolygon(nearly, outline.map(({ p }) => p))) return false;
  return openEdges(outline).every((edge) => line.every((p) => distToLine(p, edge) >= strip) && edge.every((p) => distToLine(p, line) >= strip));
}

/** How far out there is paper on a fold. */
const reachOf = (outline, fold) => Math.max(0, ...outline.flatMap(({ p, edge }, i) =>
  (edge === fold ? [p, outline[(i + 1) % outline.length].p] : []).map((q) => Math.hypot(...q))));

/** The place deepest inside a closed line, out of those on a grid. */
function deepest(line) {
  const [xs, ys] = [0, 1].map((k) => line.map((p) => p[k]));
  const closed = [...line, line[0]];
  let best = null;
  let depth = 0;
  for (let x = Math.min(...xs) + 0.5; x < Math.max(...xs); x += 1) {
    for (let y = Math.min(...ys) + 0.5; y < Math.max(...ys); y += 1) {
      if (!inPolygon([x, y], line)) continue;
      const far = distToLine([x, y], closed);
      if (far > depth) [depth, best] = [far, [x, y]];
    }
  }
  return best;
}

/** How far the barest place in the paper is from any edge. */
function barest(outline) {
  const edges = openEdges(outline);
  const paper = outline.map(({ p }) => p);
  let most = 0;
  for (let x = 6; x < 100; x += 4) {
    for (let y = 0.1; y < x * 0.577; y += 4) {
      const far = Math.min(...edges.map((edge) => distToLine([x, y], edge)));
      if (far > most && inPolygon([x, y], paper)) most = far;
    }
  }
  return most;
}

/** Makes flakes of one style and level out of these pictures. */
function maker({ pictures, style, level, random, used, rest }) {
  const rules = RULES[level];
  const { outline: draw, edges, lobe, base: plinth, frame, ornaments } = STYLES[style];
  const able = pictures.map((picture) => ({ ...picture, stands: standing(picture.half), spikes: spikesOf(picture.half) }));
  // As paper, sharp tips look torn, so pictures with any stand only if there are too few without. With fewer than two that
  // stand, the others get a stem.
  let all = able.filter(({ stands }) => stands);
  if (all.length < 2) {
    all = able.map((picture) => (picture.stands ? picture : { ...picture, half: onStem(picture.half) }))
      .flatMap((picture) => {
        const stands = picture.half && standing(picture.half);
        return stands ? [{ ...picture, stands }] : [];
      });
  }
  const neat = all.filter(({ spikes }) => !spikes);
  const standers = neat.length > 1 ? neat : all;

  /** Make a cut, or return null if the app's rules refuse it. */
  const cut = (design, points) => {
    const clean = points.filter((p, i) => !i || dist(p, points[i - 1]) > 0.06);
    const result = tryCut(design, { type: 'composed', points: clean }, { strict: true, quick: true });
    return result.ok ? result.design : null;
  };
  /** One seldom used before, more often than not. */
  const choose = (list) => {
    const [a, b] = [pick(random, list), pick(random, list)];
    return used.filter((name) => name === a.name).length <= used.filter((name) => name === b.name).length ? a : b;
  };
  /** Another than the first, and of another idea if there is one, more often than not. */
  const another = (first, list = able) => {
    const others = list.filter(({ name }) => name !== first.name);
    const elsewhere = others.filter(({ idea }) => idea !== first.idea);
    return others.length ? choose(elsewhere.length && random() < 0.85 ? elsewhere : others) : null;
  };

  /** Cut a picture out as a hole on this fold, as large as fits up to `most` mm tall, either way up. */
  async function hole(flake, picture, fold, most, least = 16) {
    const { outline } = flake.design;
    const reach = Math.min(reachOf(outline, fold), flake.room[fold]) - rules.strip / 2;
    const plain = pick(random, rules.plain);
    const ways = random() < 0.65 ? [false, true] : [true, false];
    for (let height = most; height >= least; height -= 1.5) {
      await rest();
      const drawn = draw(picture.half.map((p) => p.map((v) => v * height)), plain, rules.round);
      for (const flipped of ways) {
        const placed = drawn.map(([up, out]) => [flipped ? height - up : up, out]);
        // Nearest the center it can be and still be clear of the other fold.
        const start = Math.max(LIMITS.centre + 1.5, ...placed.map(([up, out]) => rules.strip + out * Math.sqrt(3) - up));
        const slack = reach - height - start;
        if (slack < 0) continue;
        for (const part of [0.5, 0.8, 0.2, 1, 0]) {
          const line = placed.map(([up, out]) => FOLDS[fold](start + slack * part + up, out));
          if (!isClear(line, fold, outline, rules.strip)) continue;
          const design = cut(flake.design, line);
          if (design) return { ...flake, design, parts: [...flake.parts, { picture, paper: false, line }] };
        }
      }
    }
    return null;
  }

  /** A paper picture's outline in mm, from its foot to its top, with a stem that holds: { outer, door }. */
  function figure({ half, stands }, height) {
    const plain = pick(random, rules.plain);
    const drawn = draw(half.map((p) => p.map((v) => v * height)), plain, rules.round).map((p) => p.map((v) => v / height));
    const now = standing(drawn) ?? stands;
    const size = (line) => line.map((p) => p.map((v) => v * height));
    const outer = size(now.outer).map(([up, out], i, all) => [up, i < all.length - 1 && up < height * 0.6 ? Math.max(out, STEM) : out]);
    outer[0][0] = 0;
    return { outer, door: now.door && size(now.door) };
  }

  /** A paper picture as a part of a flake. */
  const standingPart = (picture, { outer, door }, place) => ({
    picture, paper: true, line: [...outer, ...(door ?? [[0, 0]])].map(([up, out]) => place(up, out)),
  });

  /** Cut out the gap between a paper picture's feet, if it has one. `place` puts it on the flake. */
  function doorway(design, door, place) {
    if (!door) return design;
    if (door[0][0] < LIMITS.minOpening || Math.max(...door.map(([, out]) => out)) < 2) return null;
    return cut(design, [place(0, 0), ...[...door].reverse().map(([up, out], i) => place(i ? up : 0, out))]);
  }

  const start = { design: newDesign(), parts: [], room: { point: 101, valley: 101 } };

  /** An outer edge with pictures as holes on one or both folds. */
  async function holes() {
    const edge = level === 'Easy' && random() < 0.33 ? null : edges(random, level);
    const design = edge ? cut(start.design, edge) : start.design;
    if (!design) return null;
    const first = choose(able);
    const fold = random() < 0.6 ? 'point' : 'valley';
    const flake = await hole({ ...start, design }, first, fold, level === 'Easy' ? 52 : 50, 26);
    if (!flake || level === 'Easy') return flake;
    const second = another(first);
    return (second && await hole(flake, second, other[fold], 44, 20)) ?? flake;
  }

  /** Pictures of paper at the six points, and holes between them. With `crown`, others stand between those. */
  async function arms(crown = false) {
    if (!standers.length) return null;
    const first = choose(standers);
    const second = crown ? another(first, standers) : null;
    if (crown && !second) return null;
    const height = crown ? from(random, 28, 38) : from(random, 32, 48);
    const shape = figure(first, height);
    const { outer, door } = shape;
    // The sheet slopes away from its points, so a picture that is wide at its top stands further in.
    const base = Math.min(TOP - height, ...outer.map(([up, out]) => RADIUS - (MARGIN + out / 2) / VALLEY[0] - up));
    const place = (up, out) => FOLDS.point(base + up, out);
    const line = outer.map(([up, out]) => place(up, out));
    if (line.some((p) => offFold(p, 'valley') < GAP * 0.75)) return null;
    const foot = outer[0][1];
    const flat = base / Math.cos(Math.PI / 6); // where a straight line across from the foot meets the valley fold
    const upper = line.filter((p) => p[0] > base + GAP);
    const isOpen = (edge) => upper.every((p) => distToLine(p, edge) >= (crown ? 1.5 * GAP : GAP));
    let side = null; // the edge from the foot to the valley fold
    let top = null;
    if (crown) {
      const tall = from(random, 26, 36);
      const low = Math.min(flat - 1, 86 - tall);
      top = { ...figure(second, tall), low, place: (up, out) => FOLDS.valley(low + up, out) };
      side = top.outer.map(([up, out]) => top.place(up, out));
      if (low < 40 || !isOpen(side)) return null;
    } else {
      const open = place(0, foot + GAP + 1);
      const farthest = from(random, 74, 85);
      const hasLobe = random() < 0.75 && offFold(open, 'valley') >= 6; // without one there are fewer lines to cut
      for (let far = farthest; hasLobe && !side && far > flat + 7; far -= 3) {
        const edge = [open, ...lobe(open, far)];
        if (isOpen(edge)) side = edge;
      }
      side ??= plinth(place(0, foot), flat);
    }
    await rest();
    let design = cut(start.design, [...[...line].reverse(), ...side]);
    design &&= doorway(design, door, place);
    if (design && top) design = doorway(design, top.door, top.place);
    if (!design) return null;
    const parts = [standingPart(first, shape, place)];
    if (top) parts.push(standingPart(second, top, top.place));
    const flake = { design, parts, room: { point: base + rules.strip / 2, valley: top ? top.low + rules.strip / 2 : 101 } };
    const inside = another(first, able.filter(({ name }) => name !== second?.name));
    if (!inside || level === 'Easy') return flake;
    const fold = random() < 0.7 ? 'valley' : 'point';
    const both = await hole(flake, inside, fold, 44, 19) ?? await hole(flake, inside, other[fold], 44, 19);
    // In a Hard flake with too many lines, the paper picture goes on alone, and an ornament becomes the hole.
    return both && (level !== 'Hard' || score(both.design.outline).points <= rules.most) ? both : flake;
  }

  /** A picture of paper standing in a hole. */
  async function windows() {
    if (!standers.length) return null;
    const first = choose(standers);
    const edge = edges(random, level);
    const design = edge ? cut(start.design, edge) : start.design;
    if (!design) return null;
    const fold = random() < 0.75 ? 'point' : 'valley';
    const reach = reachOf(design.outline, fold) - rules.strip / 2;
    const flipped = random() < 0.6;
    for (let height = 46; height >= 26; height -= 2) {
      await rest();
      const shape = figure(first, height);
      const { outer, door } = shape;
      const tall = height + 8;
      const wide = Math.max(...outer.map(([, out]) => out)) + from(random, 5, 9);
      const low = flipped ? reach : Math.max(26, from(random, 0.5, 1) * (reach - tall));
      if (low + (flipped ? -tall : tall) > reach || low - tall * flipped < LIMITS.centre + 2) continue;
      const along = (up) => (flipped ? low - up : low + up);
      const place = (up, out) => FOLDS[fold](along(up), out);
      const room = (up) => Math.min(wide, along(up) * Math.tan(Math.PI / 6) - rules.strip / 2 / Math.cos(Math.PI / 6));
      const line = outer.map(([up, out]) => place(up, out));
      const isAiry = (edge) => outer.every(([up], i) => up <= GAP || distToLine(line[i], edge) >= 1.2 * GAP);
      // The frame narrows towards its top, or is wide there if the picture is.
      const round = [0.45, 1].map((part) => [[0, room(0)], [height * 0.6, room(height * 0.6)], [tall, Math.max(2, room(tall) * part)], [tall, 0]])
        .map((corners) => frame([[0, outer[0][1]], ...corners]).map(([up, out]) => place(up, out))).find(isAiry);
      if (!round) continue;
      if (!isClear(round.slice(1), fold, design.outline, rules.strip)) continue;
      let made = cut(design, [...[...round].reverse(), ...line.slice(1)]);
      made &&= doorway(made, door, place);
      if (!made) continue;
      const flake = {
        framed: true,
        design: made,
        parts: [standingPart(first, shape, place)],
        room: { point: 101, valley: 101, [fold]: Math.min(along(0), along(tall)) },
      };
      const second = another(first);
      return (second && await hole(flake, second, other[fold], 44, 18)) ?? flake;
    }
    return null;
  }

  /** Add the largest ornament that fits, or return null. */
  async function adorn(flake, motifs) {
    const { outline } = flake.design;
    let best = null;
    let over = 0;
    for (let i = 0; i < 400 && over < OVER; i++) {
      await rest();
      const fold = random() < 0.5 ? 'point' : 'valley';
      const motif = pick(random, motifs);
      const tall = from(random, 7, 34);
      const wide = tall * motif.wide;
      if (wide < 3.4 || (best && tall * wide <= best.size)) continue;
      const end = Math.min(reachOf(outline, fold), flake.room[fold]) - rules.strip / 2 - tall;
      if (end < LIMITS.centre + 1) continue;
      const at = from(random, LIMITS.centre + 1, end);
      const line = motif.line.map(([up, out]) => FOLDS[fold](at + (motif.turned ? 1 - up : up) * tall, out * wide));
      if (!isClear(line, fold, outline, rules.strip)) continue;
      const design = cut(flake.design, line);
      if (!design) continue;
      if (score(design.outline).points <= rules.most) best = { design, line, size: tall * wide };
      else over++;
    }
    return best && { ...flake, design: best.design, parts: [...flake.parts, { picture: null, paper: false, line: best.line }] };
  }

  return {
    attempt: () => ({ holes, arms, windows, crown: () => arms(true) })[pickBy(random, rules.layouts)](),
    async finish(flake) {
      let done = flake;
      // One or two kinds of ornament, so that they belong together.
      const motifs = [0, 1].map(() => ({ line: pick(random, ornaments), wide: from(random, 0.22, 0.42), turned: random() < 0.5 }));
      for (let i = 0; i < rules.ornaments; i++) {
        const more = await adorn(done, motifs);
        if (!more) break;
        done = more;
      }
      return done;
    },
    /** How good a flake is, or null if it is not one of this level. Larger is better. */
    rate({ design, parts, framed }, finished) {
      const { points, label } = score(design.outline);
      if (points > rules.most || (finished && label !== level)) return null;
      const shown = parts.filter(({ picture }) => picture);
      const mixes = shown.some(({ paper }) => paper) && (!finished || parts.some(({ paper }) => !paper));
      if ((level === 'Hard' || level === 'Expert') && !mixes) return null;
      const sizes = shown.map(({ line }) => sizeOf(line)).sort((a, b) => b - a);
      const again = shown.map(({ picture }) => used.filter((name) => name === picture.name).length);
      const later = again.slice(1).reduce((a, b) => a + b, 0);
      return [
        1.6 * Math.min(sizes[0], 34) + 0.6 * Math.min(sizes[1] ?? 0, 30), // large pictures
        -4 * Math.max(0, LEAST - sizes.at(-1)),
        sizes.length > 1 ? 12 : 0,
        framed ? 16 : 0,
        -22 * again[0] - 9 * later, // others than the other levels show
        label === level ? 15 : 0,
        design.outline.some(({ edge }) => edge === 'trim') ? 0 : 10, // the outer edge is cut
        -2.2 * Math.max(0, barest(design.outline) - (level === 'Easy' ? 16 : 11)), // no large bare place
        -60 * Math.abs(paperOf(design.outline) - 0.58), // about half paper, and a little more to hold it
        6 * random(), // so that the best few take turns
      ].reduce((sum, one) => sum + one);
    },
  };
}

/**
 * The best flake found for one level: { design, level, parts }, or null if there is none. `pictures` are as `readAnswer`
 * gives them. `used` names the pictures in the flakes of other levels, which are then less likely. `random` gives numbers
 * from 0 to 1, and `rest` is waited for now and then, so that a page stays quick. If it throws, so does this.
 * Each part is { name, paper, at, picture }: whether it is paper left standing or a hole, a place inside it on the folded
 * wedge, and whether it is a picture or an ornament.
 */
export async function compose({ pictures, style, level, random = Math.random, rest = () => {}, used = [] }) {
  if (!pictures.length) return null;
  const began = performance.now();
  let since = began;
  const breathe = async () => {
    if (performance.now() - since < SLICE) return;
    await rest();
    since = performance.now();
  };
  const make = maker({ pictures, style, level, random, used, rest: breathe });
  const good = [];
  for (let i = 0; i < TRIES && good.length < ENOUGH && !(good.length >= FEW && performance.now() - began > PATIENCE); i++) {
    const flake = await make.attempt();
    await breathe();
    if (!flake || !holds(flake.design.outline, 4.3)) continue;
    await breathe();
    const value = make.rate(flake, false);
    if (value !== null) good.push({ flake, value });
  }
  good.sort((a, b) => b.value - a.value);
  let best = null;
  for (const [i, { flake }] of good.slice(0, LAST).entries()) {
    if (i >= FINISHED && best) break;
    const done = await make.finish(flake);
    await breathe();
    const value = make.rate(done, true);
    if (value !== null && (!best || value > best.value)) best = { ...done, value };
  }
  if (!best) return null;
  const parts = best.parts.map(({ picture, paper, line }) => ({
    name: picture?.name ?? 'ornament', paper, at: deepest(line), picture: Boolean(picture),
  }));
  return { design: best.design, level, parts };
}

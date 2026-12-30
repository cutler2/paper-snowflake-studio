// Puts pictures together into a whole flake of a level that can be cut. It makes many by chance, in one of the arrangements
// of the style, checks each by the app's own rules and scale, and keeps the best.
import { lookOf, placeOf, tooAlike } from './alike.js';
import { ARRANGE, LAST, OFTEN, RARE, SECOND } from './arrange.js';
import { LIMITS, RADIUS, SCORE } from './config.js';
import { VALLEY, area, dist, distToLine, freshOutline, inPolygon, lerp, offFold, openEdges, unfold } from './geometry.js';
import { FOLDS, STYLES } from './lines.js';
import { holds, newDesign, tryCut } from './rules.js';
import { leastPoints, pointsOf, score } from './score.js';

export const LEVELS = ['Easy', 'Medium', 'Hard', 'Expert'];

// `most` is the points a flake may have, `strip` the narrowest paper between two cuts, in mm, `plain` how many mm of detail a
// picture may lose, `round` whether a style may round its corners, and `ornaments` the most of them.
const [easy, medium, hard] = SCORE.labels.map(({ most }) => most);
const RULES = {
  Easy: { most: easy, strip: 8, plain: [0.8, 1.4, 2], ornaments: 1 },
  Medium: { most: medium, strip: 6.2, plain: [0.6, 1, 1.5, 2, 2.4], ornaments: 2 },
  Hard: { most: hard, strip: 5.4, round: true, plain: [0.5, 0.8, 1.2, 1.8], ornaments: 3 },
  Expert: { most: 75, strip: 4.6, round: true, plain: [0, 0.6, 1.2], ornaments: 6 },
};
const TRIES = 3000; // whole flakes tried at most...
const CUTS = [120, 300, 700]; // ...and cuts, which are most of the work, for each effort
const ENOUGH = [4, 7, 10]; // good ones, after which no more are tried
const WAITS = 0.5; // the share of the cuts for a style's first arrangements alone
const FINISHED = 10; // of the good ones that get ornaments at most, until one is of the level
const OVER = 4; // ornaments that could be cut but are too much for the level, after which none is looked for any more
const SLICE = 12; // ms of work between two rests
const TOP = 97; // how far out a paper picture reaches
const MARGIN = 1.5; // the least between a paper picture and the edge of the sheet
const LEAST = 18; // mm. No picture is less tall
const STEM = 2.6; // the least a paper picture may be out from its fold near its foot
const AIR = 4; // the least air beside a paper picture
const WHOLE = 12 * area(freshOutline().map(({ p }) => p));
const FOOT = 4.5; // mm. The least breadth of each of two feet...
const ROUNDED = 1.25; // ...and how much more if its corners are round...
const TALLEST = 34; // ...which they are unless the picture would have to be taller than this
const LIFT = 0.15; // how long a stem is, for a picture of height 1

// What a flake of each style is like by its outer edge: the share of the sheet inside it, how near the center it comes beside how
// far it goes, and how much of it is curved.
const LOOKS = {
  geometric: ({ fill, notch, curved }) => fill >= 0.58 && notch >= 0.55 && curved <= 0.1,
  natural: ({ fill, curved }) => fill >= 0.5 && curved >= 0.33,
  crystal: ({ fill, notch, curved }) => fill <= 0.52 && notch <= 0.4 && curved <= 0.12,
};
const SHORT = 8; // mm. A curve is made of lines shorter than this...
const BEND = 30; // ...that turn less than this many degrees

const other = { point: 'valley', valley: 'point' };
const pick = (random, list) => list[Math.floor(random() * list.length)];

/** Pick one of a list by its weight. */
function pickBy(random, list, weightOf) {
  const weights = list.map(weightOf);
  let at = random() * weights.reduce((a, b) => a + b, 0);
  return list[weights.findIndex((weight) => (at -= weight) < 0)] ?? list.at(-1);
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
  const wide = 0.07;
  const next = half.findIndex(([, out]) => out > wide);
  if (next < 0) return null;
  const [a, b] = [half[next - 1], half[next]];
  const meets = lerp(a, b, (wide - a[1]) / (b[1] - a[1]));
  return [[0, 0], [0, wide], ...[meets, ...half.slice(next)].map(([up, out]) => [up + LIFT, out])].map((p) => p.map((v) => v / (1 + LIFT)));
}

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

const sizeOf = (loop) => Math.abs(area(loop));
/** How many degrees a closed line turns at place i. */
function turnAt(loop, i) {
  const [p, q, r] = [loop.at(i - 1), loop[i], loop[(i + 1) % loop.length]];
  const by = Math.atan2(r[1] - q[1], r[0] - q[0]) - Math.atan2(q[1] - p[1], q[0] - p[0]);
  return (Math.abs(Math.atan2(Math.sin(by), Math.cos(by))) * 180) / Math.PI;
}
/** The outer edge of the open flake, measured: { fill, notch, curved }, as in `LOOKS`. */
function edgeOf(outline) {
  const whole = unfold(outline).reduce((a, b) => (sizeOf(b) > sizeOf(a) ? b : a));
  const line = whole.filter((p, i) => dist(p, whole.at(i - 1)) > 0.01).filter((_, i, all) => turnAt(all, i) > 1);
  const lengths = line.map((p, i) => dist(p, line[(i + 1) % line.length]));
  const bends = line.map((_, i) => turnAt(line, i) < BEND);
  const curved = lengths.filter((long, i) => long < SHORT && bends[i] && bends[(i + 1) % line.length]);
  const sum = (all) => all.reduce((a, b) => a + b, 0);
  return {
    fill: sizeOf(line) / WHOLE,
    notch: distToLine([0, 0], [...line, line[0]]) / Math.max(...line.map((p) => Math.hypot(...p))),
    curved: sum(curved) / sum(lengths),
  };
}

/** Whether a line from a fold back to it, or to the other, keeps this far from all other edges and from its own mirror image. */
function isClear(line, fold, outline, strip) {
  if (line.some((p) => 2 * offFold(p, other[fold]) < strip)) return false;
  const nearly = FOLDS[fold]((Math.hypot(...line[0]) + Math.hypot(...line.at(-1))) / 2, 0.01);
  if (!inPolygon(nearly, outline.map(({ p }) => p))) return false;
  return openEdges(outline).every((edge) => line.every((p) => distToLine(p, edge) >= strip) && edge.every((p) => distToLine(p, line) >= strip));
}

/** Whether every place of a line is this far from another line. */
const isAiry = (line, from, gap = AIR) => line.every((p) => distToLine(p, from) >= gap);

/** Makes flakes of one style and level out of these pictures. */
function maker({ pictures, style, level, effort, isLast, random, used, shown, rest }) {
  const rules = RULES[level];
  const { outline: draw, ornaments } = STYLES[style];
  const from = (low, high) => low + (high - low) * random();
  const timesUsed = ({ name }) => used.filter((one) => one === name).length;

  // ---- Which arrangement and which pictures ----

  // `tries` counts for each place how often a picture was tried there, `all`, and how often that was `good`.
  const able = pictures.map((picture) => ({ ...picture, tries: {} }));
  const standers = able.flatMap((picture) => {
    const own = standing(picture.half);
    const half = own ? picture.half : onStem(picture.half);
    const stands = own ?? (half && standing(half));
    if (!stands) return [];
    // Two feet have to be broad enough to hold, and round corners take some off them.
    const least = stands.door ? FOOT / (stands.outer[0][1] - stands.door.at(-1)[1]) : 0;
    const isRound = Boolean(rules.round) && least * ROUNDED <= TALLEST;
    return [{ ...picture, half, stands, least: isRound ? least * ROUNDED : least, isRound, lift: own ? 0 : LIFT }];
  });
  const shownAs = new Set(shown.flatMap(({ shows }) => shows));
  /** The pictures that can stand as paper, and don't in this place in another flake. */
  const free = (place) => standers.filter(({ name }) => !shownAs.has(`${name} ${place}`));

  const often = isLast ? Object.fromEntries(LAST[style].map((name) => [name, 1])) : OFTEN[style][level];
  const names = Object.keys(often).filter((name) => effort > 1 || !RARE.includes(name));
  const known = Object.fromEntries(names.map((name) => [name, { all: 0, good: 0, isOver: false }]));
  let trying = null; // the name of the arrangement
  let tried = []; // the picture and place of each choice in the flake under way

  /** Choose a picture for a place, or null if there is none: one seldom used before, and one that fitted when it was tried. */
  function choose(list, place) {
    if (!list.length) return null;
    const picture = pickBy(random, list, (one) => {
      const { all, good } = one.tries[place] ?? { all: 0, good: 0 };
      return ((good + 1) / (all + 2)) / (1 + 2 * timesUsed(one));
    });
    tried.push([picture, place]);
    return picture;
  }
  /** Another picture than the first, of another idea if there is one, more often than not. */
  function another(first, place, list = place === 'hole' ? able : free(place)) {
    const others = list.filter(({ name }) => name !== first.name);
    const elsewhere = others.filter(({ idea }) => idea !== first.idea);
    return choose(elsewhere.length && random() < 0.85 ? elsewhere : others, place);
  }
  function note(picture, place, isGood) {
    const tries = picture.tries[place] ??= { all: 0, good: 0 };
    tries.all++;
    if (isGood) tries.good++;
  }

  // ---- Cutting ----

  const isWithin = (outline) => leastPoints(outline) <= rules.most && score(outline).points <= rules.most;

  /** Make a cut, or return null if the app's rules refuse it. */
  let cuts = 0;
  function cut(design, points) {
    const clean = points.filter((p, i) => !i || dist(p, points[i - 1]) > 0.06);
    // Counting its points is far quicker than trying it.
    cuts += 0.1;
    if (pointsOf(clean) + leastPoints(design.outline) > rules.most) return null;
    cuts++;
    const result = tryCut(design, { type: 'composed', points: clean }, { strict: true, quick: true });
    return result.ok ? result.design : null;
  }

  /**
   * Cut a picture out as a hole on this fold, between two places on it, as large as fits from `most` mm tall down to `least`, either
   * way up. `strip` is the paper left round it.
   */
  async function hole(flake, picture, { fold, low, high, most, least = LEAST, strip = rules.strip }) {
    const { outline } = flake.design;
    const end = Math.min(high, flake.room[fold] - strip / 2);
    const plain = pick(random, rules.plain);
    const ways = random() < 0.65 ? [false, true] : [true, false];
    let refused = 0;
    for (let height = Math.min(most, end - low); height >= least; height -= 2) {
      await rest();
      const drawn = draw(picture.half.map((p) => p.map((v) => v * height)), plain, rules.round);
      for (const flipped of ways) {
        const placed = drawn.map(([up, out]) => [flipped ? height - up : up, out]);
        // Nearest the center it can be and still be clear of the other fold.
        const start = Math.max(low, ...placed.map(([up, out]) => strip + out * Math.sqrt(3) - up));
        const slack = end - height - start;
        if (slack < 0) continue;
        for (const part of [0.5, 0.8, 0.2, 1, 0]) {
          const line = placed.map(([up, out]) => FOLDS[fold](start + slack * part + up, out));
          if (!isClear(line, fold, outline, strip)) continue;
          const design = cut(flake.design, line);
          if (design) return { ...flake, design, parts: [...flake.parts, { picture, paper: false, line, tall: height }] };
          // With room all round it, it is the picture itself that has too thin a part, and smaller it is thinner.
          if (++refused > 1) return null;
        }
      }
    }
    return null;
  }

  /** The flake with another picture as a hole, or as it is if none fits and leaves it of its level. */
  async function second(flake, first, where) {
    for (let i = 0; i < 2; i++) {
      const picture = another(first, 'hole');
      const both = picture && await hole(flake, picture, where);
      if (both && isWithin(both.design.outline)) return both;
      if (!picture) break;
      tried.pop();
      note(picture, 'hole', false);
    }
    return flake;
  }

  /**
   * A picture as paper, with a stem that holds: { picture, outer, door, tall, height }. `outer` and `door` are as in `standing`, but in
   * mm. It is `tall` with its stem, and the picture itself is `height`.
   */
  function figure(picture, wanted, stem = STEM) {
    const height = Math.max(wanted, picture.least);
    const tall = height * (1 + picture.lift);
    const size = (line, by) => line.map((p) => p.map((v) => v * by));
    const drawn = size(draw(size(picture.half, tall), pick(random, rules.plain), picture.isRound), 1 / tall);
    const { outer: side, door } = standing(drawn) ?? picture.stands;
    const outer = size(side, tall).map(([up, out], i, all) => [up, i < all.length - 1 && up < tall * 0.6 ? Math.max(out, stem) : out]);
    outer[0][0] = 0;
    return { picture, outer, door: door && size(door, tall), tall, height };
  }
  /** Put it on a fold with its foot at `base`: that and `place`, which gives any place [up, out] from there, and `line`, its outer edge. */
  function stand(shape, fold, base) {
    const place = (up, out) => FOLDS[fold](base + up, out);
    return { ...shape, base, place, line: shape.outer.map((p) => place(...p)) };
  }
  /** Cut out the gap between its feet, if it has one. */
  function doorway(design, { door, place }) {
    if (!design || !door) return design;
    if (door[0][0] < LIMITS.minOpening || Math.max(...door.map(([, out]) => out)) < 2) return null;
    return cut(design, [place(0, 0), ...[...door].reverse().map(([up, out], i) => place(i ? up : 0, out))]);
  }

  // What the arrangements work with. A flake under way is { design, parts, room }: each part is { picture, paper, line, tall },
  // `room` is how far out holes may be on each fold, and `isSpiked` whether its arms have side spikes, which look most like a crystal.
  const arrange = ARRANGE[style]({
    level, strip: rules.strip, from, pick: (list) => pick(random, list),
    start: { design: newDesign(), parts: [], room: { point: 101, valley: 101 } },
    cut, hole, second, figure, stand, doorway, isAiry,
    isClear: (line, fold, outline) => isClear(line, fold, outline, rules.strip),
    choose: (place) => choose(able, place),
    /** A picture that stands as paper, or null if none is left. Then this arrangement gives nothing more. */
    stander(place) {
      const list = free(place);
      if (!list.length) known[trying].isOver = true;
      return choose(list, place);
    },
    another: (first, place) => another(first, place),
    /** How far out the foot of a paper picture can be on the point fold. The sheet slopes away there. */
    tip: ({ outer, tall }) => Math.min(TOP - tall, ...outer.map(([up, out]) => RADIUS - (MARGIN + out / 2) / VALLEY[0] - up)),
    part: ({ picture, outer, door, height, place }) => ({
      picture, paper: true, tall: height, line: [...outer, ...(door ?? [[0, 0]])].map((p) => place(...p)),
    }),
  });

  /** Add the largest ornament that fits, or return null. */
  async function adorn(flake, motifs) {
    const { outline } = flake.design;
    let best = null;
    let over = 0;
    for (let i = 0; i < 260 && over < OVER; i++) {
      await rest();
      const fold = random() < 0.5 ? 'point' : 'valley';
      const { line: shape, wide: [thin, broad] } = pick(random, motifs);
      const tall = from(8, 28);
      const wide = tall * from(thin, broad);
      const end = Math.min(94, flake.room[fold]) - rules.strip / 2 - tall;
      if (wide < 2.7 || (best && tall * wide <= best.size) || end < 11) continue;
      const at = from(11, end);
      const isTurned = style === 'geometric' && random() < 0.5;
      const line = shape.map(([up, out]) => FOLDS[fold](at + (isTurned ? 1 - up : up) * tall, out * wide));
      if (!isClear(line, fold, outline, rules.strip)) continue;
      const design = cut(flake.design, line);
      if (!design) continue;
      if (isWithin(design.outline)) best = { design, line, size: tall * wide };
      else over++;
    }
    return best && { ...flake, design: best.design, parts: [...flake.parts, { picture: null, paper: false, line: best.line }] };
  }

  // ---- Judging ----

  /** Whether it is not like any flake that is shown already. */
  function isNew({ design: { outline }, parts }) {
    const shows = parts.filter(({ picture }) => picture).map((part) => {
      part.at ??= deepest(part.line);
      return `${part.picture.name} ${placeOf(part, outline)}`;
    }).sort();
    const now = { look: lookOf(outline), shows };
    return !shown.some((one) => tooAlike(one, now));
  }
  /** Whether a flake can go on to get its ornaments. What is quick to see comes first. */
  function isGoodStart(flake) {
    const { outline } = flake.design;
    return leastPoints(outline) <= rules.most && LOOKS[style](edgeOf(outline)) && holds(outline, 4.3)
      && score(outline).points <= rules.most && isNew(flake);
  }

  return {
    /** Whether there is nothing left to try. */
    isOver: () => cuts >= CUTS[effort] || names.every((name) => known[name].isOver),
    /** Try one arrangement. Returns the flake, or null if it is no good. */
    async attempt() {
      tried = [];
      const left = names.filter((name) => !known[name].isOver);
      const firsts = left.filter((name) => !SECOND[style].includes(name));
      const open = firsts.length && cuts < WAITS * CUTS[effort] ? firsts : left;
      trying = pickBy(random, open, (name) => (often[name] * (known[name].good + 2)) / (known[name].all + 4));
      const flake = await arrange[trying]();
      await rest();
      const isGood = Boolean(flake) && isGoodStart(flake);
      for (const [picture, place] of tried) note(picture, place, isGood);
      known[trying].all++;
      if (isGood) known[trying].good++;
      return isGood ? { ...flake, isSecond: SECOND[style].includes(trying) } : null;
    },
    /** The flake with its ornaments. */
    async finish(flake) {
      let done = flake;
      const motifs = [0, 1].map(() => pick(random, ornaments)); // one or two kinds, so that they belong together
      for (let i = 0; i < rules.ornaments; i++) {
        const more = await adorn(done, motifs);
        if (!more) break;
        done = more;
      }
      return done;
    },
    /** How good a flake is. Larger is better. */
    value({ parts, isSecond, isSpiked }) {
      const [largest, next = 0] = parts.map(({ tall }) => tall).sort((a, b) => b - a);
      const [first, ...others] = parts.map(({ picture }) => timesUsed(picture)); // others than the other flakes show
      return largest + 0.5 * next + (next ? 14 : 0) + (isSpiked ? 14 : 0) - (isSecond ? 30 : 0)
        - 22 * first - 9 * others.reduce((a, b) => a + b, 0) + 6 * random(); // so that the best few take turns
    },
    /** Whether a finished flake is one of this level, unlike the others. */
    isRight(flake) {
      if (score(flake.design.outline).label !== level) return false;
      const { parts } = flake;
      const mixes = parts.some(({ picture, paper }) => picture && paper) && parts.some(({ paper }) => !paper);
      return (level === 'Easy' || level === 'Medium' || mixes) && isNew(flake);
    },
  };
}

/**
 * The best flake found for one level: { design, level, parts }, or null if there is none. `pictures` are as `readAnswer`
 * gives them. `effort` is how much work it may be, from 0 to 2, and `isLast` tries the last resort of the style alone. `used`
 * names the pictures in other flakes, which are then less likely, and `shown` holds { look, shows } of each flake that this one
 * must not be like, as in `alike.js`. `random` gives numbers from 0 to 1, and `rest` is waited for now and then, so that a page
 * stays quick. If it throws, so does this.
 * Each part is { name, paper, at, picture, tall }: whether it is paper left standing or a hole, a place inside it on the folded
 * wedge, whether it is a picture or an ornament, and how many mm tall a picture is.
 */
export async function compose({
  pictures, style, level, effort = 2, isLast = false, random = Math.random, rest = () => {}, used = [], shown = [],
}) {
  if (!pictures.length) return null;
  let since = performance.now();
  const breathe = async () => {
    if (performance.now() - since < SLICE) return;
    await rest();
    since = performance.now();
  };
  const make = maker({ pictures, style, level, effort, isLast, random, used, shown, rest: breathe });
  const good = [];
  for (let i = 0; i < TRIES && good.length < ENOUGH[effort] && !make.isOver(); i++) {
    const flake = await make.attempt();
    await breathe();
    if (flake) good.push({ flake, value: make.value(flake) });
  }
  good.sort((a, b) => b.value - a.value);
  for (const { flake } of good.slice(0, FINISHED)) {
    const done = await make.finish(flake);
    await breathe();
    if (!make.isRight(done)) continue;
    return {
      design: done.design, level, parts: done.parts.map(({ picture, paper, line, tall }) => ({
        name: picture?.name ?? 'ornament', paper, at: deepest(line), picture: Boolean(picture), ...(picture && { tall }),
      })),
    };
  }
  return null;
}

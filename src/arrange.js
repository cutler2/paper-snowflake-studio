// The arrangements of each style: where its pictures go, and the edge round them. Each makes one flake by chance, or gives null
// if its lines come too close to each other. `compose.js` hands them their tools, and checks what they make.
import { offFold } from './geometry.js';
import { FOLDS, curve } from './lines.js';

const { point: P, valley: V } = FOLDS;
const AIR = 4; // mm beside a paper picture...
const NARROW = 3.6; // ...and where paper stands closest
const LEAST = 18; // mm. The least height of a picture...
const LARGE = 24; // ...and of the largest in a flake
const TOP = 97; // mm. How far out paper reaches on the point fold...
const FLAT = 84; // ...and on the valley fold
const BAR = 5; // mm of paper under two feet
const other = { point: 'valley', valley: 'point' };

const farthest = (line) => Math.max(...line.map(([, out]) => out));

/** How far a stem goes under a paper picture's foot. Two feet stand on a bar. */
const under = ({ door }) => (door ? BAR : 0);
/** Where a paper picture meets a thinner stem, so that its foot shows. */
function ankle({ outer, door, place }, stem) {
  const foot = outer[0][1];
  if (door) return [place(-BAR, foot), place(-BAR, stem)];
  return foot > stem + 1.5 ? [place(0, stem)] : [];
}
/** The edge of a paper picture above its foot, which is what has to have air beside it. */
const above = ({ outer, line }) => line.filter((_, i) => outer[i][0] > AIR);

/**
 * A paper picture in an opening of a flake that has its edge already. `opening` is the line round it, from the picture's foot to
 * the fold beyond its top, as places [up, out] from the foot.
 */
function framed({ cut, stand, isClear, isAiry, doorway, part, start }, { design, shape, fold, base, opening }) {
  if (base < 13) return null;
  const figure = stand(shape, fold, base);
  const round = opening.map((p) => figure.place(...p));
  if (!isAiry(above(figure), round) || !isClear(round.slice(1), fold, design.outline)) return null;
  const made = doorway(cut(design, [...round.reverse(), ...figure.line.slice(1)]), figure);
  return made && { design: made, parts: [part(figure)], room: { ...start.room, [fold]: base } };
}

/** A solid star with straight edges. */
function geometric(kit) {
  const { level, strip, start, from, pick, cut, figure, stand, hole, second, isAiry, doorway, choose, stander, part } = kit;

  /** A star, and how far out there is paper on each of its folds. */
  function star() {
    const edge = pick([
      [P(98), V(from(57, 63))], // of two triangles
      [P(98), V(from(70, 76))],
      [P(86), P(86, from(12, 18)), V(from(66, 73))], // with flat ends
      ...(level === 'Easy' ? [] : [[P(98), P(80, 10.4), V(62)], [P(98), V(66, 16), V(80)]]),
    ]);
    const [point, valley] = [edge[0], edge.at(-1)].map((p) => Math.hypot(...p) - strip / 2);
    return { design: cut(start.design, edge), reach: { point, valley } };
  }

  return {
    /** Pictures as holes in the star. */
    async holes() {
      const { design, reach } = star();
      if (!design) return null;
      const fold = from(0, 1) < 0.6 ? 'point' : 'valley';
      const first = choose('holes');
      const flake = await hole({ ...start, design }, first, { fold, low: 14, high: reach[fold], most: 52, least: LARGE });
      if (!flake || level === 'Easy') return flake;
      return second(flake, first, { fold: other[fold], low: 14, high: reach[other[fold]], most: 40 });
    },

    /** A paper picture in a triangle or a diamond, and holes between. */
    async window() {
      const first = stander('window');
      const { design, reach } = star();
      if (!first || !design) return null;
      const fold = from(0, 1) < 0.65 ? 'point' : 'valley';
      const shape = figure(first, from(LARGE, 38));
      const wide = farthest(shape.outer) + from(4.5, from(4.6, 9));
      const tall = shape.tall + from(5, from(6, 16));
      const frame = pick([
        [[0, wide]], [[0, wide * 1.35]], [[tall * 0.4, wide * 1.2]],
        [[0, wide * 0.8], [tall * 0.55, wide * 1.15]], [[0, wide], [tall * 0.55, wide]],
      ]);
      const opening = [[0, shape.outer[0][1]], ...frame, [tall, 0]];
      const flake = framed(kit, { design, shape, fold, opening, base: reach[fold] - tall - from(0, from(0, 18)) });
      return flake && second(flake, first, { fold: other[fold], low: 13, high: reach[other[fold]], most: 40 });
    },

    /** The second arrangement: a paper picture in each notch of the star. */
    async notches() {
      const first = stander('edge');
      if (!first) return null;
      const shape = figure(first, from(LARGE, 30));
      const base = Math.min(from(56, 62), FLAT - shape.tall);
      if (base < 50) return null;
      const one = stand(shape, 'valley', base);
      const ends = pick([[P(98)], [P(98), P(86, 7)], [P(90), P(90, from(6, 14))]]);
      const edge = [...ends, one.place(0, shape.outer[0][1] + from(4, 9))];
      if (!isAiry(above(one), edge)) return null;
      const design = doorway(cut(start.design, [...edge, ...one.line]), one);
      if (!design) return null;
      const flake = { design, parts: [part(one)], room: { ...start.room, valley: base } };
      return second(flake, first, { fold: 'point', low: 13, high: 98 - strip, most: 44 });
    },
  };
}

/** A flower with round petals. */
function natural(kit) {
  const { level, strip, start, from, cut, figure, stand, hole, second, isAiry, doorway, choose, stander, tip, part } = kit;
  const STEPS = 12; // short lines for each curve

  /** Six petals on one of the folds. Broad ones have room for an opening. */
  function six(fold, isBroad = false) {
    const cusp = from(42, 58);
    const wide = isBroad ? from(24, 32) : from(16, 24);
    const [low, side] = [cusp + from(10, 18), from(4.5, 8)]; // where a petal leaves the next one
    if (fold === 'point') {
      const far = isBroad ? 107 - 0.65 * wide : 96; // the sheet slopes away from its points
      const edge = [P(far), ...curve(P(far), P(far + (isBroad ? -2 : 1), wide), V(low, side), V(cusp), STEPS)];
      return { edge, reach: { point: far, valley: cusp } };
    }
    const far = isBroad ? 83 : 85;
    return { edge: [P(cusp), ...curve(P(cusp), P(low, side), V(far + 1, wide + 2), V(far), STEPS)], reach: { point: cusp, valley: far } };
  }
  /** Twelve petals, large and small by turns. */
  function twelve() {
    const [cusp, small] = [from(58, 66), from(74, 82)];
    const [x, y] = [cusp * Math.cos(0.3), cusp * Math.sin(0.3)];
    const large = curve(P(96), P(97, 15), [x + 16, y + 1], [x, y], STEPS);
    return { edge: [P(96), ...large, ...curve([x, y], [x + 9, y + 8], V(small, 13), V(small), STEPS)], reach: { point: 96, valley: small } };
  }
  /** Another picture as a hole on the other fold. */
  const opposite = (flake, first, fold, reach) => second(flake, first, { fold: other[fold], low: 12, high: reach[other[fold]] - strip / 2, most: 36 });

  /** A leaf on each side of a stem, between two places on it. */
  function leaf(low, long, stem) {
    const [inner, outer] = [P(low + 6, stem), P(low + long, stem + long * 0.7)];
    return [
      inner, ...curve(inner, P(low + 9, stem + 4), P(low + long * 0.7, stem + long * 0.62), outer),
      ...curve(outer, P(low + long * 0.55, stem + long * 0.85), P(low + 1, stem + long * 0.5), P(low, stem)),
    ];
  }

  return {
    /** Pictures as holes in the petals. */
    async holes() {
      const fold = from(0, 1) < 0.55 ? 'point' : 'valley';
      const { edge, reach } = level !== 'Easy' && from(0, 1) < 0.25 ? twelve() : six(fold);
      const design = cut(start.design, edge);
      if (!design) return null;
      const first = choose('holes');
      const flake = await hole({ ...start, design }, first, { fold, low: 13, high: reach[fold] - strip / 2, most: 52, least: LARGE });
      return !flake || level === 'Easy' ? flake : opposite(flake, first, fold, reach);
    },

    /** Paper pictures between the petals, and holes in these. */
    async between() {
      const first = stander('edge');
      if (!first) return null;
      const shape = figure(first, from(26, 40));
      const isLarge = shape.tall > 34 && farthest(shape.outer) > 13; // then the petals are smaller
      const foot = isLarge ? from(22, 34) : from(28, 44); // where the petals begin
      const one = stand(shape, 'point', tip(shape));
      const top = one.base - under(shape); // of the stem
      if (top < foot + 6) return null;

      const stem = Math.max(2.6, Math.min(shape.outer[0][1], 4));
      const side = [...[...one.line].reverse(), ...ankle(one, 4)];
      const long = Math.min(from(10, 16), top - foot - 8);
      const leaves = level === 'Expert' && long > 9 ? leaf(top - 3 - long * 0.8, long, stem) : [];
      const [far, wide] = isLarge ? [from(48, 74), from(6, 14)] : [from(68, 85), from(12, 22)];
      const low = P(foot, stem);
      const petal = [low, ...curve(low, V(foot + (isLarge ? from(3, 9) : 12), wide * 0.55), V(far + 1, wide), V(far), STEPS)];
      if (!isAiry(petal.slice(4), side)) return null;
      if (leaves.length && !(isAiry(leaves.slice(1, -1), side.slice(0, -1), NARROW) && isAiry(petal.slice(3), leaves, 3.4))) return null;

      const design = doorway(cut(start.design, [...side, ...leaves, ...petal]), one);
      if (!design) return null;
      const flake = { design, parts: [part(one)], room: { ...start.room, point: foot + 6 } };
      return second(flake, first, { fold: 'valley', low: 13, high: far - strip / 2, most: 42 });
    },

    /** The second arrangement: a paper picture in a round opening in each petal. */
    async window() {
      const first = stander('window');
      if (!first) return null;
      const fold = from(0, 1) < 0.7 ? 'point' : 'valley';
      const { edge, reach } = six(fold, true);
      const design = cut(start.design, edge);
      if (!design) return null;
      const shape = figure(first, from(LARGE, 34));
      const wide = farthest(shape.outer) + from(4.5, from(4.6, 8));
      const tall = shape.tall + from(5, from(5.1, 10));
      const [foot, broadest] = [[0, shape.outer[0][1]], [tall * 0.5, wide]];
      const opening = [
        foot, ...curve(foot, [-1, wide * 0.8], [tall * 0.12, wide], broadest, 8),
        ...curve(broadest, [tall * 0.88, wide], [tall, wide * 0.6], [tall, 0], 8),
      ];
      const flake = framed(kit, { design, shape, fold, opening, base: reach[fold] - strip / 2 - tall - from(0, from(0, 10)) });
      return flake && opposite(flake, first, fold, reach);
    },
  };
}

/** Six thin arms from a small middle, with side spikes, and mostly air. */
function crystal(kit) {
  const { level, start, from, pick, cut, figure, stand, hole, isAiry, doorway, choose, stander, another, tip, part } = kit;
  const isTop = level === 'Hard' || level === 'Expert';
  // How far an arm is out from its fold, and how thick its spikes are along it.
  const [stem, thick] = { Easy: [4.1, 9], Medium: [3.2, 7.6], Hard: [2.8, 5.6], Expert: [2.8, 5.6] }[level];
  const SHORT = 2.6; // how far out the shorter arms between are

  /** Whether a line would come too close to its own mirror image across the valley fold. */
  const isCrowded = (line, least) => line.some((p) => offFold(p, 'valley') < least);

  /** Spikes on an arm between two places, the outer first and the inner longer, or null if there is no room for them. */
  function spikes(low, high, wanted) {
    const longest = from(12, 20);
    const isSharp = level !== 'Expert' && from(0, 1) < 0.6;
    const count = Math.min(wanted, Math.floor((high - low) / (thick + 6)));
    const line = Array.from({ length: count }, (_, i) => {
      const at = low + ((high - low - thick - 2) * (count - i - 0.5)) / count;
      const long = Math.min(longest, (at - 2) * 0.42);
      const [end, out] = [at + long * 0.5, stem + long * 0.866];
      return isSharp ? [P(at + thick + 1, stem), P(at + 3 + long * 0.5, stem + long * 0.7), P(at, stem)]
        : [P(at + thick, stem), P(end + thick, out), P(end, out + long * 0.1), P(at, stem)];
    }).flat();
    return isCrowded(line, 2.2) ? null : line;
  }
  /** The end of an arm without a picture. */
  const spear = (out) => pick([
    [P(TOP), P(TOP - from(14, 22), from(7, 10)), P(TOP - 20, out)], [P(TOP), P(TOP - 12, out)], [P(TOP), P(TOP - 5, out)],
    [P(TOP), P(TOP - 14, 10), P(TOP - 28, out)],
  ]);
  /** The end of an arm with a paper picture, from its top down. */
  const headed = (figure, out) => [...[...figure.line].reverse(), ...ankle(figure, out)];
  /** A shorter arm between two, from the middle out, with a paper picture at its end. `thin` is how far out it is. */
  const shorter = (hub, figure, thin) => [P(hub, stem), V(hub + 1, 3), ...ankle(figure, thin).reverse(), ...figure.line];

  /** Cut out all but these arms. `edge` goes from the arm to the valley fold, and `figures` are the paper pictures on them. */
  function starOf(arm, edge, figures, hub, isSpiked = false) {
    const design = figures.reduce(doorway, cut(start.design, [...arm, ...edge]));
    return design && { design, parts: figures.map(part), room: { point: hub + 1, valley: hub + 1 }, isSpiked };
  }

  return {
    /** A paper picture at the tip of each arm. Between the arms is air, a bare needle, or a shorter arm with another picture. */
    async tips() {
      const first = stander('edge');
      if (!first) return null;
      const shape = figure(first, level === 'Easy' ? from(28, 46) : from(LARGE, 42), stem);
      const one = stand(shape, 'point', tip(shape));
      const hub = from(isTop ? 25 : 18, 38);
      const top = one.base - under(shape);
      if (top < hub + 6 || isCrowded(one.line, 3)) return null;
      const spiked = spikes(hub + 4, top, pick({ Easy: [0], Medium: [0, 1, 1, 1], Hard: [0, 1, 2], Expert: [1, 2, 2] }[level]));
      if (!spiked) return null;
      const arm = [...headed(one, stem), ...spiked];
      const isSpiked = spiked.length > 0;

      const between = pick({ Easy: ['air'], Medium: ['air', 'needle'], Hard: ['air', 'needle', 'picture'], Expert: ['needle', 'picture', 'picture', 'picture'] }[level]);
      if (between === 'air') return starOf(arm, [P(hub * 0.92 + 4, stem), V(hub)], [one], hub, isSpiked);
      const next = between === 'picture' ? another(first, 'edge') : null;
      if (!next) {
        const far = from(56, FLAT);
        const needle = [P(hub, stem), V(hub + 1, 3), V(far - 9, SHORT), V(far)];
        return isAiry(needle.slice(2), arm, NARROW) ? starOf(arm, needle, [one], hub, isSpiked) : null;
      }
      const small = figure(next, from(LEAST, 30), SHORT);
      const two = stand(small, 'valley', Math.min(from(hub + 4 + under(small), 62), FLAT - small.tall));
      const edge = shorter(hub, two, SHORT);
      return isAiry(edge.slice(2), arm, NARROW) ? starOf(arm, edge, [one, two], hub, isSpiked) : null;
    },

    /** A hole in a plate at the tip of each arm. */
    async plates() {
      const first = choose('plates');
      const isRoomy = from(0, 1) < 0.5; // wide strips take fewer points, which leaves more for the picture
      const strip = isRoomy ? 8.2 : level === 'Easy' ? 6.4 : pick([4.8, 6.3]);
      const tall = isRoomy ? from(30, 38) : from(LARGE, 34);
      const wide = tall * farthest(first.half) + strip * from(1, 1.9);
      const [at, neck] = [from(60, 86), from(36, 48)];
      const plate = [P(at, wide), ...pick([[], [P(at - from(10, 24), wide)]])];
      if (plate.at(-1)[0] < neck + 4 || isCrowded(plate, 3)) return null;
      const top = pick([[P(TOP)], [P(94), P(94, from(5, 9))]]);
      const design = cut(start.design, [...top, ...plate, P(neck, isRoomy ? from(4.2, 6) : stem + from(0, 2)), V(from(18, 36))]);
      return design && hole({ ...start, design }, first, { fold: 'point', low: neck, high: TOP - strip / 2, most: tall + 2, least: LARGE, strip });
    },

    /** The same for a picture that takes nearly all the points: a plate that is all there is of the arm. */
    async kites() {
      const first = choose('kites');
      const strip = level === 'Easy' ? 6.4 : pick([4.8, 6.3]);
      const tall = from(LARGE, 26);
      const wide = tall * farthest(first.half) + strip * from(1.4, 2);
      const design = cut(start.design, [P(TOP), P(from(55, 70), wide), V(from(13, 22))]);
      return design && hole({ ...start, design }, first, { fold: 'point', low: 20, high: TOP - strip / 2, most: tall + 2, least: LARGE, strip });
    },

    /** Holes in a middle that is a small star. The arms are bare, or at the top levels have a paper picture at the tip. */
    async middle() {
      const first = isTop ? stander('edge') : choose('holes');
      const inside = isTop && first ? another(first, 'hole') : first;
      if (!inside) return null;
      const out = level === 'Medium' ? pick([stem, 4.1]) : stem; // a broader arm is easier to cut
      const strip = pick({ Easy: [6.4, 8.2], Medium: [4.8, 6.3, 8.2], Hard: [4.8, 6.3], Expert: [4.8, 6.3] }[level]); // round a hole
      const tall = from(LARGE, 32);
      const wide = tall * farthest(inside.half) + strip * from(1, 1.7);
      const low = from(33, 38);
      const across = 2 * (out + AIR + wide * 0.866) + from(0.5, 8); // how far out the arms leave room for that
      const far = Math.max(from(48, 72), across + from(4, tall + 8));
      if (far > FLAT) return null;

      const shape = isTop && figure(first, from(LARGE, 34), out);
      const one = shape && stand(shape, 'point', tip(shape));
      const ends = one ? headed(one, out) : spear(out);
      const spiked = spikes(low + 8, Math.hypot(...ends.at(-1)), level === 'Easy' || out !== stem ? 0 : pick([0, 1]));
      if (!spiked) return null;
      const arm = [...ends, ...spiked];
      const kite = [V(across, wide), ...(from(0, 1) < 0.6 ? [V(far, wide * from(0.25, 1))] : []), V(far)];
      if (kite.some((p) => offFold(p, 'point') < out + AIR) || !isAiry(kite, [...arm, P(low, out)])) return null;
      const design = cut(start.design, [...arm, P(low, out), ...kite]);
      const flake = { design: one ? doorway(design, one) : design, parts: one ? [part(one)] : [], room: { point: low, valley: 101 }, isSpiked: spiked.length > 0 };
      return flake.design && hole(flake, inside, { fold: 'valley', low: 11, high: far - strip / 2, most: tall + 8, least: one ? LEAST : LARGE, strip });
    },

    /** The last resort: paper pictures between the arms, with a branch of each arm reaching over them, like a ring round the flake. */
    async ring() {
      const first = stander('window');
      if (!first) return null;
      const short = Math.max(SHORT, stem - 0.4);
      const shape = figure(first, from(LARGE, 35), short);
      const hub = from(23.5, 34);
      const inner = stand(shape, 'valley', Math.max(hub + 3 + under(shape), from(28, 72 - shape.tall)));
      const bar = inner.base + shape.tall + from(4, 7); // how far out the branches end on the valley fold
      const at = bar * from(0.86, 1.12); // where they leave the arm
      const branch = [P(at + thick, stem), V(bar + thick, 2.4), V(bar, 2.4), P(at, stem)];
      if (Math.hypot(...branch[1]) > FLAT || at + thick > 88) return null;

      const next = level !== 'Easy' && from(0, 1) < 0.5 ? another(first, 'edge') : null; // at the tip as well
      const small = next && figure(next, from(LEAST, 26), stem);
      const outer = small && stand(small, 'point', tip(small));
      if (outer && outer.base - under(small) < at + thick + 2) return null;
      const arm = [...(outer ? headed(outer, stem) : at + thick < 74 ? spear(stem) : [P(TOP), P(TOP - 5, stem)]), ...branch];
      const edge = shorter(hub, inner, short);
      return isAiry(edge.slice(2), arm, NARROW) ? starOf(arm, edge, outer ? [inner, outer] : [inner], hub) : null;
    },
  };
}

export const ARRANGE = { geometric, natural, crystal };

/** How often each arrangement is tried at each level. */
export const OFTEN = {
  geometric: {
    Easy: { holes: 1 }, Medium: { holes: 6, window: 1 },
    Hard: { window: 4, notches: 1 }, Expert: { window: 4, notches: 1 },
  },
  natural: {
    Easy: { holes: 1 }, Medium: { holes: 6, window: 1 },
    Hard: { between: 4, window: 1 }, Expert: { between: 4, window: 1 },
  },
  crystal: {
    Easy: { tips: 4, plates: 1, middle: 1 }, Medium: { tips: 4, plates: 2, middle: 1, kites: 1 },
    Hard: { tips: 4, middle: 2 }, Expert: { tips: 4, middle: 1 },
  },
};
/** Those that are only taken if the others give nothing better... */
export const SECOND = { geometric: ['notches'], natural: ['window'], crystal: ['plates', 'kites'] };
/** ...those only tried with the most work... */
export const RARE = ['kites'];
/** ...and those for a mix that has too few flakes when all is tried, of which it gets one at most. */
export const LAST = { geometric: [], natural: [], crystal: ['ring'] };

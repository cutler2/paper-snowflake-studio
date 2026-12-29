// What each style looks like: the outer edge, the edge between two paper pictures, the frames, the ornaments, and how a
// picture's outline is drawn. Places are mm on the folded wedge, as in `geometry.js`.
import { VALLEY, dist, lerp, simplify } from './geometry.js';

const [COS, SIN] = VALLEY;

/** The two folds, each as the place so far along it and so far out from it, into the wedge. */
export const FOLDS = {
  point: (along, out = 0) => [along, out],
  valley: (along, out = 0) => [along * COS + out * SIN, along * SIN - out * COS],
};
const { point, valley } = FOLDS;
/** A place on the line half way between the folds. */
const middle = (along) => [along * Math.cos(Math.PI / 12), along * Math.sin(Math.PI / 12)];

const STEPS = 10;
/** A smooth curve from a to d without a itself, leaving towards b and arriving from c. */
const curve = (a, b, c, d) => Array.from({ length: STEPS }, (_, i) => {
  const t = (i + 1) / STEPS;
  const s = 1 - t;
  return [0, 1].map((k) => s ** 3 * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t ** 3 * d[k]);
});

/** Round every corner of a line that is sharper than a curve would be, by at most `by` along each side. */
function soften(line, by) {
  return line.flatMap((p, i) => {
    if (!i || i === line.length - 1) return [p];
    const [before, after] = [line[i - 1], line[i + 1]];
    const turn = Math.abs(Math.atan2(
      (p[0] - before[0]) * (after[1] - p[1]) - (p[1] - before[1]) * (after[0] - p[0]),
      (p[0] - before[0]) * (after[0] - p[0]) + (p[1] - before[1]) * (after[1] - p[1]),
    ));
    if (turn < 0.4) return [p];
    const [a, b] = [before, after].map((q) => lerp(p, q, Math.min(by / dist(p, q), 0.45)));
    return [0, 0.25, 0.5, 0.75, 1].map((t) => lerp(lerp(a, p, t), lerp(p, b, t), t));
  });
}

/**
 * Each style has
 * - `outline(line, plain, round)`: a picture's outline in mm, drawn its way. `plain` leaves out what is smaller than that
 *   many mm, and corners are rounded only if `round`, as it makes them harder to cut.
 * - `edges(random, level)`: an outer edge, from the point fold to the valley fold, and a plain one if the level is Easy.
 * - `lobe(start, far)`: the edge of what sticks out between two paper pictures, from a place beside a foot to `far` on the valley fold.
 * - `base(start, far)`: the same without that, so that the pictures stand on a plain edge.
 * - `frame(corners)`: a hole's edge round a paper picture, from its foot to the fold beyond its top.
 * - `ornaments`: holes on a fold, each as places [up, out] for a height of 1 and a width of 1.
 */
export const STYLES = {
  geometric: {
    outline: (line, plain) => simplify(line, Math.max(plain, 0.7)),
    edges: (random, level) => {
      const star = [point(98), valley(66 + 12 * random())];
      const twelve = [point(98), middle(74 + 6 * random()), valley(84)];
      const crown = [point(98), point(89, 9), valley(80, 10), valley(72 + 4 * random())];
      return level === 'Easy' ? star : [star, twelve, crown][Math.floor(random() * 3)];
    },
    lobe: (start, far) => [valley(far)],
    base: (start, far) => [valley(far)],
    frame: (corners) => corners,
    ornaments: [
      [[0, 0], [0.5, 1], [1, 0]],
      [[0, 0], [0.66, 1], [1, 0]],
      [[0, 0], [0.3, 1], [0.7, 1], [1, 0]],
      [[0, 0], [1, 1], [1, 0]],
    ],
  },
  natural: {
    outline: (line, plain, round) => (round ? soften(simplify(line, 0.12), 2.4) : simplify(line, plain / 3)),
    edges: (random, level) => {
      const cusp = 66 + 10 * random();
      const petals = [point(94), ...curve(point(94), point(94, 13), valley(cusp + 13, 11), valley(cusp))];
      const dip = middle(76 + 4 * random());
      const scallops = [point(94), ...curve(point(94), point(94, 9), [dip[0] + 9, dip[1] - 2], dip), ...curve(dip, [dip[0] + 7, dip[1] + 3], valley(83, 9), valley(83))];
      const waves = [point(98), ...curve(point(98), point(98, 14), valley(cusp, 16), valley(cusp))];
      return level === 'Easy' ? [petals, waves][Math.floor(random() * 2)] : [petals, scallops, waves][Math.floor(random() * 3)];
    },
    lobe: (start, far) => {
      const reach = dist(start, valley(far));
      return curve(start, [start[0] + reach * 0.6, start[1]], valley(far, reach * 0.55), valley(far));
    },
    base: (start, far) => {
      const wide = far * SIN - start[1];
      return wide < 12 ? [valley(far)] : curve(start, [start[0], start[1] + wide * 0.6], valley(far - 1, wide * 0.6), valley(far - 1));
    },
    frame: (corners) => soften(corners, 9),
    ornaments: [
      [[0, 0], ...curve([0, 0], [0.2, 0.75], [0.42, 1], [0.62, 1]), ...curve([0.62, 1], [0.85, 1], [1, 0.6], [1, 0])],
      [[0, 0], ...curve([0, 0], [0.25, 1.33], [0.75, 1.33], [1, 0])],
      [[0, 0], ...curve([0, 0], [0, 0.6], [0.2, 1], [0.5, 1]), ...curve([0.5, 1], [0.8, 1], [1, 0.6], [1, 0])],
    ],
  },
  crystal: {
    outline: (line, plain) => simplify(line, Math.max(plain, 0.7)),
    edges: (random, level) => {
      const star = [point(98), valley(64 + 8 * random())];
      const needles = [point(98), point(74, 8), valley(70, 7), valley(85)];
      const spikes = [point(98), middle(70 + 5 * random()), valley(85)];
      return level === 'Easy' ? star : [star, needles, spikes][Math.floor(random() * 3)];
    },
    lobe: (start, far) => {
      const near = Math.hypot(...start) + 2;
      return far - near < 14 ? [valley(far)] : [valley(near + (far - near) * 0.35, 2.6), valley(near + (far - near) * 0.55, 7), valley(far)];
    },
    base: (start, far) => [valley(far)],
    frame: (corners) => corners,
    ornaments: [
      [[0, 0], [0.25, 1], [0.75, 1], [1, 0]],
      [[0, 0], [0.78, 1], [1, 0]],
      [[0, 0], [0.7, 1], [1, 1], [0.45, 0]],
    ],
  },
};

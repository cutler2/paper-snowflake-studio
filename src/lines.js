// What each style draws with: how it draws a picture's outline, and its small cutouts. Places are mm on the folded wedge, as in `geometry.js`.
import { VALLEY, dist, lerp, simplify } from './geometry.js';

const [COS, SIN] = VALLEY;

/** The two folds, each as the place so far along it and so far out from it, into the wedge. */
export const FOLDS = {
  point: (along, out = 0) => [along, out],
  valley: (along, out = 0) => [along * COS + out * SIN, along * SIN - out * COS],
};

/** A smooth curve from a to d without a itself, leaving towards b and arriving from c. */
export const curve = (a, b, c, d, steps = 10) => Array.from({ length: steps }, (_, i) => {
  const t = (i + 1) / steps;
  const s = 1 - t;
  return [0, 1].map((k) => s ** 3 * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t ** 3 * d[k]);
});

/** Round every corner of a line that is sharper than a curve would be, by at most `by` along each side. */
export function soften(line, by) {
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

const straight = (line, plain) => simplify(line, Math.max(plain, 0.7));

/**
 * Each style has
 * - `outline(line, plain, round)`: a picture's outline in mm, drawn its way. `plain` leaves out what is smaller than that
 *   many mm, and corners are rounded only if `round`, as it makes them harder to cut.
 * - `ornaments`: small holes on a fold, each { line, wide }: places [up, out] for a height of 1 and a width of 1, and the
 *   least and most width for a height of 1.
 */
export const STYLES = {
  geometric: {
    outline: straight,
    ornaments: [
      { line: [[0, 0], [0.5, 1], [1, 0]], wide: [0.29, 0.5] }, // a diamond
      { line: [[0, 0], [0, 1], [1, 0]], wide: [0.5, 0.58] }, // a triangle
    ],
  },
  natural: {
    outline: (line, plain, round) => (round ? soften(simplify(line, Math.max(0.12, plain / 3)), 2.4) : simplify(line, plain / 3)),
    ornaments: [ // petals
      { line: [[0, 0], ...curve([0, 0], [0.2, 0.5], [0.4, 1], [0.65, 1]), ...curve([0.65, 1], [0.88, 1], [1, 0.5], [1, 0])], wide: [0.22, 0.34] },
    ],
  },
  crystal: {
    outline: straight,
    ornaments: [{ line: [[0, 0], [0.7, 1], [1, 0]], wide: [0.2, 0.32] }], // a slim shard
  },
};

// Strokes on the open flake, as a finger would draw them. Seeded, so every run draws the same.
const RAD = Math.PI / 180;
export const polar = (r, degrees) => [r * Math.cos(degrees * RAD), r * Math.sin(degrees * RAD)];
export const turn = (line, degrees) => line.map(([x, y]) => polar(Math.hypot(x, y), Math.atan2(y, x) / RAD + degrees));
export const mirror = (line) => line.map(([x, y]) => [x, -y]);
/** f from 0 to 1, as `n` places. */
export const trace = (f, n = 80) => Array.from({ length: n }, (_, i) => f(i / (n - 1)));
/** Straight lines through the corners, with a place every mm or so. */
export const through = (...corners) => [corners[0], ...corners.slice(1).flatMap((b, i) => {
  const a = corners[i];
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
  return Array.from({ length: n }, (_, k) => [0, 1].map((x) => a[x] + ((b[x] - a[x]) * (k + 1)) / n));
})];

/** A smooth drift of up to `size` mm, as a hand has. */
export function wobbly(line, random, size) {
  const [a, b, c, d] = Array.from({ length: 4 }, () => random() * 6.28);
  return line.map(([x, y], i) => [
    x + size * (0.6 * Math.sin(i / 3 + a) + 0.4 * Math.sin(i / 1.3 + b)),
    y + size * (0.6 * Math.sin(i / 3.7 + c) + 0.4 * Math.sin(i / 1.1 + d)),
  ]);
}

/** A heart `size` tall with its point towards the centre of the flake, its middle at [at, 0]. `start` is where on it, from 0 to 1. */
export const heart = (at, size, start = 0) => trace((t) => {
  const a = (t + start) * 2 * Math.PI;
  const across = 16 * Math.sin(a) ** 3;
  const up = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
  return [at + ((up + 2.5) * size) / 29, (across * size) / 29];
});
export const circle = ([x, y], radius, start = 0) => trace((t) => [x + radius * Math.cos((t + start) * 2 * Math.PI), y + radius * Math.sin((t + start) * 2 * Math.PI)]);

const KINDS = {
  /** A closed shape anywhere, sometimes across a crease. */
  loop(random) {
    const [x, y] = polar(25 + random() * 65, random() * 360);
    const [size, tall, start] = [5 + random() * 11, 0.6 + random() * 0.8, random()];
    return circle([0, 0], size, start).map((p) => [x + p[0], y + tall * p[1]]);
  },
  /** A bend that begins and ends off the paper. */
  chord(random) {
    const from = random() * 360;
    const [a, b] = [polar(88 + random() * 22, from), polar(88 + random() * 22, from + 12 + random() * 60)];
    const c = polar(40 + random() * 50, from + 10 + random() * 40);
    return trace((t) => [0, 1].map((k) => (1 - t) ** 2 * a[k] + 2 * t * (1 - t) * c[k] + t * t * b[k]));
  },
  /** An arch or a peak that stands on a crease, starting and ending a little off it. */
  notch(random) {
    const [from, wide, deep] = [20 + random() * 60, 6 + random() * 18, (5 + random() * 11) * (random() < 0.5 ? -1 : 1)];
    const peak = 0.2 + random() * 0.6;
    const line = random() < 0.5
      ? trace((t) => [from + wide * t, deep * Math.sin(Math.PI * t)])
      : through([from, 0], [from + wide * peak, deep], [from + wide, 0]);
    return turn(line.map(([x, y]) => [x, y + (random() - 0.5) * 0.1 + 1.5 * Math.sign(deep)]), 30 * Math.floor(random() * 12));
  },
  /** Straight lines from corner to corner. */
  zigzag(random) {
    const start = polar(25 + random() * 75, random() * 360);
    let heading = random() * 6.28;
    const corners = [start];
    for (let i = 0; i < 2 + random() * 3; i++) {
      const [x, y] = corners.at(-1);
      const step = 8 + random() * 25;
      corners.push([x + step * Math.cos(heading), y + step * Math.sin(heading)]);
      heading += (random() - 0.5) * 4;
    }
    return through(...corners);
  },
  /** A curving line across several panels. */
  wander(random) {
    let p = polar(random() * 100, random() * 360);
    let [heading, bend] = [random() * 6.28, 0];
    return Array.from({ length: 60 }, () => {
      bend += (random() - 0.5) * 0.25;
      heading += bend;
      p = [p[0] + 2 * Math.cos(heading), p[1] + 2 * Math.sin(heading)];
      return p;
    });
  },
};

/** A stroke that has to do with the middle: across one panel or more, all the way round, or a bite out from the center. */
export function acrossMiddle(random) {
  const [r, from, bow, waves] = [5 + random() ** 1.5 * 70, random() * 360, random() * 0.5, 1 + random() * 3];
  const wide = random() < 0.3 ? 360 : 34 + random() * 60;
  if (random() < 0.35) {
    const [deep, half] = [r * 0.5 + 8 + random() * 14, 10 + random() * 20];
    return wobbly(trace((t) => polar(r * 0.5 + deep * Math.sin(Math.PI * t), from + half * (t - 0.5))), random, 0.2);
  }
  return wobbly(trace((t) => polar(r * (1 + bow * Math.sin(t * waves * 6.28)), from + wide * t)), random, random() * 0.4);
}

/** A stroke that stands on a crease and is small enough to leave room for many: an arch, or one to three corners. */
export function smallStroke(random) {
  const [from, wide, deep] = [12 + random() * 82, 5.5 + random() * 6, 4 + random() * 6];
  const corners = 1 + Math.floor(random() * 3);
  const line = random() < 0.4
    ? trace((t) => [from + wide * t, deep * 4 * t * (1 - t)], 21)
    : [[from, 0], ...Array.from({ length: corners }, (_, i) => [
      from + (wide * (i + 1)) / (corners + 1) + (random() - 0.5) * 2, deep * (0.6 + 0.4 * random()),
    ]), [from + wide, 0]];
  return turn(random() < 0.5 ? line : mirror(line), 30 * Math.floor(random() * 12));
}

export function randomStroke(random) {
  const kinds = Object.values(KINDS);
  return wobbly(kinds[Math.floor(random() * kinds.length)](random), random, random() * 0.4);
}

// Every number a paper trial might change lives here. All sizes are mm on the printed paper.

export const DESCRIBE_FOR_ALL = false; // whether everyone has Describe, or only who opens the page with `?beta`. Turning it on needs the CEO's yes
// The AI apps that Describe leads to, and all of their addresses. `app` opens the app on an iPhone or iPad, where there is one.
export const AI_APPS = [
  { name: 'ChatGPT', website: 'https://chatgpt.com/', app: 'chatgpt://' },
  { name: 'Claude', website: 'https://claude.ai/new', app: 'claude://' },
  { name: 'Gemini', website: 'https://gemini.google.com/app' },
];

export const RADIUS = 100; // centre to point of the flake
export const SNAP = 4; // a cut's end jumps to an edge this near, unless the screen says otherwise
export const SLIT_WIDTH = 1; // a line this near an edge leaves a slit too thin for scissors...
export const SLIT_LENGTH = 2; // ...if it goes on for longer than this
export const AS_WRITTEN = 0.5; // a loaded cut may differ this much from how it is written, and no more

// What paper and scissors allow, the same for every flake. `bridge` is the narrowest strip in the unfolded flake, and
// `minCircle` the largest circle that fits in the piece that falls away. `centre` is how near the centre a cut may
// come if the centre stays, and `tip` if it is snipped off. `maxLines` is for one cut, and there may be any number.
// `composedLines` is the same for a cut the app composes itself.
export const LIMITS = {
  maxLines: 8, composedLines: 200, minOpening: 5, minCircle: 3, minRadius: 3, bridge: 4, centre: 10, tip: 5,
};

// How hard a finished flake is to cut, in points. `curve` is for each half turn begun.
export const SCORE = {
  cut: 2, line: 1, curve: 2, corner: 1,
  // Added once, for the first of these that the thinnest strip, the smallest opening and the tightest bend all reach.
  tightness: [
    { strip: 8, opening: 10, radius: 5, points: 0 },
    { strip: 6, opening: 7, radius: 4, points: 3 },
    { strip: 0, opening: 0, radius: 0, points: 6, least: 16 }, // `least` is the fewest points a flake has if its strip or opening is this tight
  ],
  // Each fills a quarter of the scale, up to this many points.
  labels: [{ name: 'Easy', most: 15 }, { name: 'Medium', most: 25 }, { name: 'Hard', most: 40 }, { name: 'Expert', most: 60 }],
  small: 1, // a line or curve shorter than this does not count
  cornerFrom: 25, // degrees a corner has to turn to count
  straightOn: { degrees: 5, beside: 0.5 }, // two lines within this of each other are one
};

export const MAX_SLIVER = 10; // a thin tip may stick out this far

/** A smooth curve from a to d, without a itself. It leaves a towards b and reaches d from c. */
const curve = (a, b, c, d, steps = 6) =>
  Array.from({ length: steps }, (_, i) => {
    const t = (i + 1) / steps;
    const s = 1 - t;
    return [0, 1].map((k) => s ** 3 * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t ** 3 * d[k]);
  });
/** Part of a circle, in degrees: 0 is its top, 90 its side away from the fold and 180 its bottom. */
const arc = ([up, out], radius, from, to) => {
  const steps = Math.ceil(Math.abs(to - from) / 10);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [up + radius * Math.cos(angle), out + radius * Math.sin(angle)];
  });
};
/** Half an outline drawn in mm at a height of 24. */
const at24 = (points) => points.map((p) => p.map((v) => v / 24));

// `half` is half a silhouette for a height of 1: [distance along the fold, distance out from the fold]. It runs from
// 0 to 1 along the fold, and its first and last points lie on it. `sizes` are the smallest and largest height in mm
// at which it can be cut from an uncut flake, on either kind of crease. So can every height between them.
export const SHAPES = {
  circle: { name: 'Circle', sizes: [10, 40], half: at24(arc([12, 0], 12, 180, 0)) },
  diamond: { name: 'Diamond', sizes: [10, 40], half: at24([[0, 0], [12, 8.5], [24, 0]]) },
  triangle: { name: 'Triangle', sizes: [10, 39], half: at24([[0, 0], [0, 13.86], [24, 0]]) },
  star: { name: 'Star', sizes: [11, 40], half: at24([[5.13, 0], [0, 7.8], [9, 5.33], [14.83, 12.62], [15.26, 3.29], [24, 0]]) },
  hexagon: { name: 'Hexagon', sizes: [10, 40], half: at24([[0, 0], [6, 10.39], [18, 10.39], [24, 0]]) },
  snowman: {
    name: 'Snowman',
    sizes: [18, 40],
    half: at24([[0, 0], ...arc([6.2, 0], 7.4, 146.9, 27), ...arc([15, 0], 4.4, 140, 50), [17.8, 6.6], [20.4, 6.6], [20.4, 3.6], [24, 3.6], [24, 0]]),
  },
  // A pair, side by side with the thumbs out. A slit of paper sets off each cuff.
  mittens: {
    name: 'Mittens',
    sizes: [24, 33],
    half: at24([
      [3.2, 0], [0, 2], [0, 10.4], [4.4, 10.4], [4.4, 4.4], [6.2, 4.4], [6.2, 10.6], [11, 15.6], ...arc([13.4, 13.6], 3.1, 130, -40),
      [10.6, 11], [19, 11.4], ...arc([19.6, 7.2], 4.4, 80, -80), [10, 0],
    ]),
  },
  // A pair, toes out, joined only at their tops. Each blade hangs from its boot by one post, so that no paper is cut loose between them.
  skates: {
    name: 'Skates',
    sizes: [23, 36],
    half: at24([
      [16, 0], [7, 3.6], [7, 6], [2.2, 6], [2.2, 3], [0, 3], [0, 15.5], [3.6, 17.8], [2.2, 13.6], [2.2, 10.8], [7, 10.8], ...arc([10.2, 13.4], 3.2, 180, 0),
      ...curve([13.4, 13.4], [13.4, 10.4], [15.6, 9.2], [18, 9.2]), [24, 10.4], [24, 4], [21.4, 0],
    ]),
  },
  tree: {
    name: 'Tree',
    sizes: [11, 40],
    half: [[0, 0], [0, 0.1], [0.15, 0.1], [0.15, 0.4], [0.55, 0.18], [0.55, 0.3], [1, 0]],
  },
  bell: {
    name: 'Bell',
    sizes: [22, 40],
    half: at24([
      ...arc([3.4, 0], 3.4, 180, 90), [4, 10.5], [6, 10.5], ...curve([6, 10.5], [9, 7], [12, 7.6], [16, 6.6]),
      ...curve([16, 6.6], [19.5, 5.8], [21, 4], [21.4, 1.8]), [24, 1.8], [24, 0],
    ]),
  },
  // A pair, heel to heel, leaning apart. Each cuff is wider than its leg on both sides.
  stockings: {
    name: 'Stockings',
    sizes: [22, 35],
    half: at24([
      [9, 0], ...curve([9, 0], [5, 1.4], [3.2, 3], [2.4, 7]), ...arc([3.4, 14.4], 3.4, 190, 20), ...curve([6.6, 15.6], [9, 12], [10.6, 10], [14, 9.6]),
      [17, 10], [16.4, 12.8], [23, 14.4], [24, 4], [17.4, 2.5], [17, 4.4], [14.8, 0],
    ]),
  },
  // A stable under a star. The child in the manger is paper left standing in it.
  nativity: {
    name: 'Nativity',
    sizes: [23, 40],
    half: at24([
      ...arc([8.2, 0], 3.2, 0, 115), [6.8, 6.6], [2, 2.4], [0, 4.4], [0, 10.6], [8.6, 10.6], [8.6, 15.6], [14.4, 5], [18.4, 3.2],
      [19.4, 7], [20.6, 1.8], [24, 0],
    ]),
  },
  angel: {
    name: 'Angel',
    sizes: [18, 40],
    half: at24([[0, 0], [0, 8], [10, 3.4], [7, 10], [12, 14], [19, 14.5], [15.6, 6], [14.6, 2.2], ...arc([19.8, 0], 4.2, 150, 0)]),
  },
  bethlehem: {
    name: 'Star of Bethlehem',
    sizes: [16, 40],
    half: at24([[0, 0], [13.6, 2.3], [11.6, 5.4], [15, 4], [17, 10], [19, 2.6], [22, 4], [20.6, 1.6], [24, 0]]),
  },
  cross: { name: 'Cross', sizes: [14, 40], half: at24([[0, 0], [0, 2.7], [13.4, 2.7], [13.4, 8], [18.8, 8], [18.8, 2.7], [24, 2.7], [24, 0]]) },
  house: { name: 'House', sizes: [10, 40], half: [[0, 0], [0, 0.4], [0.55, 0.4], [1, 0]] },
  heart: {
    name: 'Heart',
    sizes: [14, 40],
    half: [
      [0, 0],
      ...curve([0, 0], [0.25, 0.22], [0.5, 0.5], [0.74, 0.5]),
      ...curve([0.74, 0.5], [0.92, 0.5], [1, 0.38], [1, 0.25]),
      ...curve([1, 0.25], [1, 0.1], [0.88, 0.02], [0.78, 0]),
    ],
  },
  // Two grown-ups holding a child's hands.
  family: {
    name: 'Family',
    sizes: [23, 39],
    half: at24([
      [0, 0], [0, 2.6], [6.2, 2.5], [8.4, 5.8], [0, 6], [0, 13.6], [13, 11.4], ...arc([20.4, 9.6], 3.6, 150, -150), [15.6, 7.4], [9.6, 2.3],
      ...arc([12.4, 0], 3.2, 135, 0),
    ]),
  },
  // A face with whiskers.
  cat: {
    name: 'Cat',
    sizes: [16, 40],
    half: at24([
      [0, 0], ...curve([0, 0], [0, 5], [3, 9], [7, 10]), [5.6, 15], [9.4, 10.8], [10.6, 16], [12.4, 10.6], [24, 11], [18.4, 4], [18.4, 0],
    ]),
  },
  // A hound's face. Paper left between its ears and its cheeks sets them off.
  dog: {
    name: 'Dog',
    sizes: [15, 40],
    half: at24([
      [0, 0], ...curve([0, 0], [0, 4.4], [2, 5], [6, 5]), [11, 7.4], [17, 7.4], [8.6, 10], [7, 13], ...curve([7, 13], [8, 16.6], [17, 16], [20.4, 8]),
      ...curve([20.4, 8], [23, 6.4], [24, 4], [24, 0]),
    ]),
  },
  flower: {
    name: 'Flower',
    sizes: [20, 40],
    half: at24([[0, 0], [0, 1.2], [3, 1.2], [8.6, 7.6], [9, 1.2], [11, 1.2], [13.4, 6.6], [22.4, 7.6], [18.6, 3.2], [24, 0]]),
  },
  leaf: {
    name: 'Leaf',
    sizes: [20, 40],
    half: at24([[0, 0], [0, 1.2], [5.6, 1.2], [4.6, 7.6], [7.6, 7], [11.4, 12], [12.6, 9.8], [17.6, 11], [15.4, 4.6], [19.6, 5.6], [24, 0]]),
  },
  bird: {
    name: 'Bird',
    sizes: [22, 40],
    half: at24([
      [0, 0], [0, 5], [7, 1.8], ...curve([7, 1.8], [8, 7], [9, 11], [13, 17], 10), ...curve([13, 17], [19, 13], [19, 8], [16.6, 2.6], 10),
      ...arc([18.6, 0], 3.3, 127, 35), [24, 0],
    ]),
  },
  deer: {
    name: 'Deer',
    sizes: [20, 40],
    half: at24([
      [0, 0], [1, 2.4], [8, 3.8], [10, 9.6], [12.8, 9.2], [12.1, 3.6], [15, 7.2], [16.8, 12], [24, 12.4], [19, 9.6], [22.4, 6], [17.4, 5.4],
      [13.8, 1.8], [13.8, 0],
    ]),
  },
};
// How the page offers them.
export const SETS = {
  Basics: ['circle', 'diamond', 'triangle', 'star', 'hexagon'],
  Winter: ['snowman', 'mittens', 'skates'],
  Holiday: ['tree', 'bell', 'stockings'],
  Faith: ['nativity', 'angel', 'bethlehem', 'cross'],
  Home: ['house', 'heart', 'family', 'cat', 'dog'],
  Nature: ['flower', 'leaf', 'bird', 'deer'],
};

// Sizes that matter to a finger: points on the screen, held between two sizes on paper.
export const ON_SCREEN = {
  reach: { points: 16, least: 4, most: 6 }, // how near an end must be to an edge to join it
  short: { points: 5, least: 1.5, most: 3 }, // an end this far from every edge can be seen to have stopped before one
  leave: { points: 20, least: 5, most: 8 }, // an end dot taken this far inland is a new stroke instead
  wobble: { points: 3, least: 0.7, most: 1.5 }, // how far a line may stray before that counts
  tidied: { points: 5, least: 1 }, // a cut this far from what was drawn says so
  other: { points: 8, least: 3 }, // another part of the stroke this far from the cut says so
};
// A stroke this long is a closed loop if the gap between its ends is at most this part of its length.
// `shift` is how far from its middle it may lie on the fold it moves to, as a part of its width.
// If it crosses a crease, and its middle is within `near` of its half width of it, it is centered there.
export const LOOP = { length: 12, gap: 0.25, shift: 0.2, near: 0.5 };

// A line that stops short of an edge is taken on to one. `across` is how many times longer a way from fold to fold counts, and
// `mark` the shortest line, in mm, that is taken on at all. A line that spans less than `spans` of the way between the folds
// only runs across if it cannot be cut any other way.
export const JOIN = { across: 3, mark: 6, spans: 0.5 };

export const DOTS_APART = 28; // points between two dots on a Freehand line, or a finger cannot tell which it has

// Tolerances
export const ON_EDGE = 1e-6;
export const MERGE = 0.05;
export const LIMIT_SLACK = 0.01;
export const FLAT = 0.02; // how far the short straight lines that stand for a bend may stray from it

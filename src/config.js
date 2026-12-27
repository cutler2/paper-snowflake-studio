// Every number a paper trial might change lives here. All sizes are mm on the printed paper.

export const RADIUS = 100; // centre to point of the flake
export const SNAP = 4; // a cut's end jumps to an edge this near, unless the screen says otherwise
export const SLIT_WIDTH = 1; // a line this near an edge leaves a slit too thin for scissors...
export const SLIT_LENGTH = 2; // ...if it goes on for longer than this
export const AS_WRITTEN = 0.5; // a loaded cut may differ this much from how it is written, and no more

// `centre` is how near the centre a cut may come if the centre stays, and `tip` if it is snipped off.
export const DIFFICULTIES = {
  easy: {
    name: 'Easy', maxCuts: 3, maxLines: 3, minOpening: 10, minCircle: 6, minRadius: 5,
    bridge: 8, centre: 20, tip: 8, heights: [24, 30],
  },
  medium: {
    name: 'Medium', maxCuts: 5, maxLines: 5, minOpening: 7, minCircle: 4, minRadius: 4,
    bridge: 6, centre: 15, tip: 6, heights: [18, 24, 30],
  },
  hard: {
    name: 'Hard', maxCuts: 8, maxLines: 8, minOpening: 5, minCircle: 3, minRadius: 3,
    bridge: 4, centre: 10, tip: 5, heights: [18, 24, 30],
  },
};

export const MAX_SLIVER = 10; // a thin tip may stick out this far

const curve = (a, b, c, d, steps = 6) =>
  Array.from({ length: steps }, (_, i) => {
    const t = (i + 1) / steps;
    const s = 1 - t;
    return [0, 1].map((k) => s ** 3 * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t ** 3 * d[k]);
  });

// Half silhouettes for a height of 1: [distance along the fold, distance out from the fold].
// The first and last points lie on the fold.
export const SHAPES = {
  house: { name: 'House', half: [[0, 0], [0, 0.4], [0.55, 0.4], [1, 0]] },
  tree: {
    name: 'Tree',
    half: [[0, 0], [0, 0.1], [0.15, 0.1], [0.15, 0.4], [0.55, 0.18], [0.55, 0.3], [1, 0]],
  },
  heart: {
    name: 'Heart',
    half: [
      [0, 0],
      ...curve([0, 0], [0.25, 0.22], [0.5, 0.5], [0.74, 0.5]),
      ...curve([0.74, 0.5], [0.92, 0.5], [1, 0.38], [1, 0.25]),
      ...curve([1, 0.25], [1, 0.1], [0.88, 0.02], [0.78, 0]),
    ],
  },
};

// Sizes that matter to a finger: points on the screen, held between two sizes on paper.
export const ON_SCREEN = {
  reach: { points: 16, least: 4, most: 6 }, // how near an end must be to an edge to join it
  leave: { points: 20, least: 5, most: 8 }, // an end dot taken this far inland is a new stroke instead
  wobble: { points: 3, least: 0.7, most: 1.5 }, // how far a line may stray before that counts
  tidied: { points: 5, least: 1 }, // a cut this far from what was drawn says so
  other: { points: 8, least: 3 }, // another part of the stroke this far from the cut says so
};
// A stroke this long is a closed loop if the gap between its ends is at most this part of its length.
// `shift` is how far from its middle it may lie on the fold it moves to, as a part of its width.
// If it crosses a crease, and its middle is within `near` of its half width of it, it is centered there.
export const LOOP = { length: 12, gap: 0.25, shift: 0.2, near: 0.5 };

export const DOTS_APART = 28; // points between two dots on a Freehand line, or a finger cannot tell which it has

// Tolerances
export const ON_EDGE = 1e-6;
export const MERGE = 0.05;
export const LIMIT_SLACK = 0.01;
export const FLAT = 0.02; // how far the short straight lines that stand for a bend may stray from it

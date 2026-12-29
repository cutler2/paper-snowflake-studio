// The opening of the folded paper, as an animation.
import { pathData, turn } from './geometry.js';

const FLAKE_TURN = 90; // a point of the flake at the top
const UNFOLD_MS = 1500;
/** How far the folded paper is turned from the wedge, where the opening starts. */
export const CONE_TURN = 210;
/** Where the folded paper comes to rest: mm from there to the middle of the picture, and how much nearer it is than the open flake. */
export const RESTS = { from: [43.3, -37.5], near: 1.7 };

/** The folded paper at rest, as a path. */
export const folded = (outline) => `<path class="cone" transform="translate(${RESTS.from.join(' ')})" d="${pathData([outline.map(({ p }) => p)], CONE_TURN)}"/>`;

/** Squash across a fold line through the centre: 1 is flat, -1 is folded right over. */
function across(degrees, open) {
  const [c, s] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  return [c * c + open * s * s, (1 - open) * c * s, (1 - open) * c * s, s * s + open * c * c];
}
const times = (m, n) => [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3]];

/**
 * Open the wedge the way the real paper opens: fold C first, then fold B, then fold A. The flake
 * lies here as it lies on the printed sheet, so the cone starts at the bottom left. The layers are drawn
 * in `stage`, an SVG group. `from` is how far the cone starts from there, and it slides into place as it opens. With
 * `back` it all runs backwards, so that the paper folds up. `near` is how much larger the cone is drawn than the open flake,
 * and `at` how far open it is to begin with, from 0 to 3. Returns a function that stops the animation and returns how far it was.
 */
export function openPaper(outline, stage, done, { from = [0, 0], back = false, near = 1, at: start = back ? 3 : 0 } = {}) {
  let frame = 0;
  const own = outline.map((v) => v.p);
  const layers = [];
  for (let k = 0; k < 6; k++) {
    for (const flip of [false, true]) {
      let at = (FLAKE_TURN + 60 * k + (flip ? -15 : 15) + 360) % 360; // the middle of this section
      const folds = []; // [direction, which of the three folds], as the sheet was folded
      if (at < 180) [at] = [360 - at, folds.push([0, 2])];
      if (at > 270) [at] = [540 - at, folds.push([90, 1])];
      if (at < 210) folds.push([30, 0]);
      if (at > 240) folds.push([60, 0]);
      layers.push({
        d: pathData([own.map((p) => turn(p, k, flip))], FLAKE_TURN),
        folds: (open) => folds.reduce((m, [degrees, i]) => times(across(degrees, open[i]), m), [1, 0, 0, 1]),
      });
    }
  }
  stage.innerHTML = layers.map(({ d }) => `<path d="${d}"/>`).join('');
  const paths = [...stage.children];
  const began = performance.now();
  const ease = (t) => (t <= 0 ? -1 : t >= 1 ? 1 : -Math.cos(Math.PI * t));
  let t = start;
  const step = (now) => {
    const passed = Math.max(0, (now - began) / UNFOLD_MS) * 3;
    t = back ? start - passed : start + passed;
    if (back ? t <= 0 : t >= 3) {
      done();
      return;
    }
    const open = [ease(t), ease(t - 1), ease(t - 2)];
    layers.forEach(({ folds }, i) => {
      const [a, b, c, d] = folds(open);
      paths[i].setAttribute('transform', `matrix(${a} ${-c} ${-b} ${d} 0 0)`);
    });
    const left = (1 + Math.cos((Math.PI * t) / 3)) / 2; // of the way to slide
    stage.setAttribute('transform', `scale(${1 + (near - 1) * left}) translate(${from.map((v) => v * left).join(' ')})`);
    frame = requestAnimationFrame(step);
  };
  step(began);
  return () => {
    cancelAnimationFrame(frame);
    return t;
  };
}

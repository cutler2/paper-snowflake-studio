// A second opinion on bends, from the design format alone. Like the fold checker, it imports nothing
// from src/. A cut is { points, via }: piece i runs from points[i] to points[i + 1], and if via[i] is
// a place rather than null, it is a parabola that passes through that place half way.
import { sidesOf, worstGap } from './fold-checker.mjs';

const STEPS = 10000;
export const TIGHT_ERROR = 0.005; // mm that measuring from three points may be out
const FOLLOW = 0.03; // the most the paper's short straight lines may be off the bend

/** The place a fraction t along a piece. */
export const bendAt = (a, via, b) => (t) => [0, 1].map((k) => (via
  ? a[k] * (1 - t) * (1 - 2 * t) + via[k] * 4 * t * (1 - t) + b[k] * t * (2 * t - 1)
  : a[k] + (b[k] - a[k]) * t));

/** Walk any curve and return { radius, turn, oneWay }: its tightest radius, its turn in degrees, and whether it only curves one way. */
export function measure(curve) {
  const p = Array.from({ length: STEPS + 1 }, (_, i) => curve(i / STEPS));
  let [radius, left, right] = [Infinity, 0, 0];
  for (let i = 1; i < STEPS; i++) {
    const [u, v] = [[0, 1].map((k) => p[i][k] - p[i - 1][k]), [0, 1].map((k) => p[i + 1][k] - p[i][k])];
    const cross = u[0] * v[1] - u[1] * v[0];
    const turn = Math.atan2(cross, u[0] * v[0] + u[1] * v[1]);
    if (turn > 0) left += turn;
    else right -= turn;
    // The circle through three points.
    const sides = Math.hypot(...u) * Math.hypot(...v) * Math.hypot(u[0] + v[0], u[1] + v[1]);
    if (Math.abs(cross) > 1e-12) radius = Math.min(radius, sides / (2 * Math.abs(cross)));
  }
  const degrees = 180 / Math.PI;
  return { radius, turn: Math.max(left, right) * degrees, oneWay: Math.min(left, right) * degrees < 0.01 };
}

export function curveFaults(curve, tightest) {
  const { radius, turn, oneWay } = measure(curve);
  return [
    ...(radius < tightest - TIGHT_ERROR ? [`radius ${radius.toFixed(3)} is tighter than ${tightest}`] : []),
    ...(turn >= 180 ? [`turns ${turn.toFixed(1)} degrees`] : []),
    ...(oneWay ? [] : ['curves both ways']),
  ];
}

const pieces = ({ points, via = [] }) => points.slice(1).map((b, i) => bendAt(points[i], via[i], b));

/** Every bend of a cut that scissors could not follow. */
export const bendFaults = (cut, tightest) =>
  pieces(cut).flatMap((curve, i) => (cut.via?.[i] ? curveFaults(curve, tightest) : []));

/** A cut as very short lines. */
export const drawCut = (cut) => pieces(cut).flatMap((curve) => sidesOf(Array.from({ length: 201 }, (_, i) => curve(i / 200)), false));

/**
 * Whether the folded paper follows the cut just made. `sides` are the cut sides it has now. `before`
 * are lines they may also follow: what was there already.
 */
export function followFaults(cut, sides, before = []) {
  const drawn = drawCut(cut);
  const [missing, extra] = [worstGap(drawn, sides), worstGap(sides, [...drawn, ...before])];
  return [
    ...(missing > FOLLOW ? [`the paper is ${missing.toFixed(3)} mm off the cut`] : []),
    ...(extra > FOLLOW ? [`the paper has an edge ${extra.toFixed(3)} mm from any cut`] : []),
  ];
}

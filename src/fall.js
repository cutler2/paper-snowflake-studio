// How the finished flake falls and melts: when each thing happens, the way down, and the puns. `scene.js` draws it.
//
// Places are points with x to the right, y up and z toward the person, from the middle of the window. The eye is `far` away.

const DEG = Math.PI / 180;
const TILT = 32 * DEG; // how far the ground is tipped toward the person
export const UP = [0, Math.cos(TILT), Math.sin(TILT)]; // straight up from the ground
export const AWAY = [0, Math.sin(TILT), -Math.cos(TILT)]; // along the ground, away from the person

// Seconds. Change these to change the pace.
const FALL = 5.6;
const REST = 0.5;
const MELT = 2.6;
const HOLD = 0.25;
const DRY = 1.9;
const AFTER = 0.25;
const melts = FALL + REST;
const dries = melts + MELT + HOLD;
const ends = dries + DRY + AFTER;
/** When things happen, in seconds from the tap. `pun` is from when until when it shows. */
export const TIMES = { lands: FALL, melts, melted: melts + MELT, dries, dried: dries + DRY, ends, pun: [melts + 0.7, ends - 0.45] };

export const clamp = (v, least = 0, most = 1) => Math.min(most, Math.max(least, v));
/** From 0 at `from` to 1 at `to`, slow at both ends. */
export const smooth = (from, to, v) => {
  const t = clamp((v - from) / (to - from));
  return t * t * (3 - 2 * t);
};

// ---- The way down ----

const SWINGS = 2.6;
const STEPS = 400;
/** How much it sways, from 0 to 1. It starts and ends still. */
const swaying = (v) => smooth(0, 0.16, v) * (1 - smooth(0.78, 1, v));
// Quick through the middle of each swing and slow at its ends, as paper falls. It glides in at the end.
const fallen = [0];
for (let i = 1; i <= STEPS; i++) {
  const v = i / STEPS;
  const speed = (0.05 + smooth(0, 0.14, v)) * (1 + 0.62 * swaying(v) * Math.cos(4 * Math.PI * SWINGS * v)) * (1 - 0.82 * smooth(0.8, 1, v));
  fallen.push(fallen[i - 1] + speed);
}
/** The part of the way that lies behind it. */
function fallenAt(v) {
  const at = v * STEPS;
  const i = Math.min(STEPS - 1, Math.floor(at));
  return (fallen[i] + (fallen[i + 1] - fallen[i]) * (at - i)) / fallen[STEPS];
}

/**
 * Where it all happens in a window of `width` by `height`, for a flake with its middle at `x`, `y` from the top left, and
 * `radius` to its points. `room` is how much of the window is free above the flake when it lies on the ground.
 */
export function layOut({ x, y, radius, width, height }) {
  const far = 1.7 * Math.max(width, height);
  const start = [x - width / 2, height / 2 - y, 0];
  const low = -height / 2 + Math.max(radius * 0.72, height * 0.23); // where in the window it lands
  const high = (far * (start[1] - low)) / (UP[1] * far + low * UP[2]);
  const land = [0, start[1] - UP[1] * high, -UP[2] * high];
  const [, top, deep] = land.map((v, i) => v + AWAY[i] * radius);
  return { width, height, radius, far, start, land, high, room: height / 2 - (top * far) / (far - deep) };
}

/**
 * How the flake lies at a time: where its middle is, the directions across it (`right` and `top`) and out of it (`out`), how
 * far it has turned, how it bends, and how much the ground stops it.
 */
export function pose(time, { width, radius, start, land }) {
  const v = clamp(time / FALL);
  const a = 2 * Math.PI * SWINGS * v;
  const sway = swaying(v);
  const down = fallenAt(v);
  const lag = Math.sin(a - 0.45) * sway;
  const side = Math.min(Math.max(width / 2 - radius * 0.9, 24), radius * 0.62) * Math.sin(a) * sway;
  const deep = radius * 0.28 * Math.sin(a * 0.62) * sway;
  // From facing the person to lying on the ground, with some nod on the way.
  const tip = (Math.PI / 2 - TILT) * smooth(0.02, 0.5, v) + 0.2 * Math.sin(a * 0.8 + 0.6) * sway;
  const [c, s] = [Math.cos(0.62 * lag), Math.sin(0.62 * lag)];
  const speed = sway * (0.6 + 0.4 * Math.cos(2 * a));
  return {
    at: start.map((from, i) => from + (land[i] - from) * down + AWAY[i] * deep + (i ? 0 : side)),
    right: [c, Math.sin(tip) * s, Math.cos(tip) * s],
    top: [0, Math.cos(tip), -Math.sin(tip)],
    out: [-s, Math.sin(tip) * c, Math.cos(tip) * c],
    turn: 1.15 * smooth(0, 1, v),
    bend: [0.13 * speed, 0.05 * speed, 0.12 * lag, 0.018 * sway * Math.sin(time * 5)],
    // Whether the ground holds it up. Not at first: where there is little height, the flake on the page reaches lower than that.
    held: smooth(0.4, 2.4, time),
  };
}

// ---- The puns ----

export const PUNS = ['Easy come, easy thaw.', 'You’ll be mist.', 'No two melt alike.', 'Ice work.', 'That was pretty cool.', 'Snow long, for now.'];

/** Gives one pun after another, in order, from any one of them. */
export function punsFrom(first) {
  let next = first;
  return () => PUNS[next++ % PUNS.length];
}

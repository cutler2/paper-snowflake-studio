// A paper flake to play with. It turns in space under a finger, a mouse or the arrow keys, goes on turning when it is let go,
// and comes to rest on its front or its back. How it lies is a matrix, `m`, by rows: across, down, and towards the person.
// A turn is a line [x, y, z] to turn round, as long as the angle in radians. The flake is 1 from its middle to its edge.

const FIRM = 1.25; // radians for a finger that goes as far as the flake is from middle to edge
const RIM = [0.62, 0.9]; // from the middle. Further out than the second, a stroke along the edge turns the flake flat, like a wheel
const PULL = 5; // how hard a tilted flake is drawn to its nearer face
const DRAG = [0.5, 3.4]; // how fast it slows down: while it spins freely, and once it can no longer turn over
const FASTEST = 14; // radians a second
const STEP = 1 / 120; // seconds
const STILL = 0.02; // radians, and radians a second
const PUSH = 5.4; // radians a second, from an arrow key. That is one turn to the other side
const NUDGE = Math.PI / 5; // the same with reduced motion. Five of them are half a turn, and none of them ends edge-on
const LEAST = 0.3; // how much of a face shows at rest with reduced motion, where 1 is all of it
const LAST = 80; // ms of a stroke that count for how fast it was let go
const LIGHT = [-0.35, -0.54, 0.765]; // where it comes from
const ARROWS = { ArrowLeft: [0, -1, 0], ArrowRight: [0, 1, 0], ArrowUp: [1, 0, 0], ArrowDown: [-1, 0, 0] };

const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const plus = (a, b, times = 1) => a.map((v, i) => v + times * b[i]);
const times = (a, by) => a.map((v) => v * by);
const unit = (a) => times(a, 1 / Math.hypot(...a));
const between = (low, high, v) => Math.min(high, Math.max(low, v));

/** Lying flat, with its front to the person. */
export const FLAT = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
/** Which way the front looks. Its last number is 1 for the front, -1 for the back, and 0 edge-on. */
export const frontOf = (m) => m.map((row) => row[2]);

/** Turn a flake that lies like `m`. */
export function turned(m, turn) {
  const angle = Math.hypot(...turn);
  if (!angle) return m;
  const axis = times(turn, 1 / angle);
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const column = (k) => m.map((row) => row[k]);
  const move = (v) => plus(plus(times(v, c), cross(axis, v), s), axis, dot(axis, v) * (1 - c));
  // Made square again, or it would lose its shape little by little.
  const x = unit(move(column(0)));
  const z = unit(cross(x, move(column(1))));
  const y = cross(z, x);
  return [0, 1, 2].map((i) => [x[i], y[i], z[i]]);
}

/** The turn for a finger that is at `at`, counted from the middle, and has moved by `by`. */
export function turnFor(at, by) {
  const far = Math.hypot(...at);
  const t = between(0, 1, (far - RIM[0]) / (RIM[1] - RIM[0]));
  const flat = t * t * (3 - 2 * t);
  const along = far ? [-at[1] / far, at[0] / far] : [0, 0];
  const wheel = flat * (along[0] * by[0] + along[1] * by[1]);
  const [x, y] = [by[0] - wheel * along[0], by[1] - wheel * along[1]];
  return [-y * FIRM, x * FIRM, wheel / Math.max(far, RIM[0])];
}

/** Let a flake go on by itself for so many seconds. `speed` is its turn in one second. */
export function glide({ m, speed }, seconds) {
  const count = Math.ceil(seconds / STEP);
  const dt = seconds / count;
  for (let i = 0; i < count; i++) {
    const front = frontOf(m);
    const face = front[2] < 0 ? -1 : 1;
    // What the flat spin of a wheel has is not used up in turning over.
    const over = plus(speed, front, -dot(speed, front));
    const free = dot(over, over) / (2 * PULL * Math.abs(front[2]) + 0.01); // over 1, it gets past its edge
    const slow = DRAG[0] + (DRAG[1] - DRAG[0]) / (1 + free ** 2);
    speed = plus(speed, cross(front, [0, 0, face]), PULL * dt);
    speed = plus(speed, over, -(slow - DRAG[0]) * dt);
    speed = times(speed, Math.exp(-DRAG[0] * dt));
    m = turned(m, times(speed, dt));
  }
  return { m, speed };
}
const isStill = ({ m, speed }) => Math.hypot(...speed) < STILL && 1 - Math.abs(frontOf(m)[2]) < STILL ** 2;

/** With reduced motion: how it lies when it is let go. It stays as it is, but never so near edge-on that it is hard to see. */
export function shown(m) {
  const front = frontOf(m);
  const missing = Math.acos(LEAST) - Math.acos(Math.min(1, Math.abs(front[2])));
  if (missing >= 0) return m;
  return turned(m, times(unit(cross(front, [0, 0, front[2] < 0 ? -1 : 1])), -missing));
}

/**
 * `toy` takes the finger and the keys, and `card` in it is what turns, with a face on either side. `shade` is its shadow, and
 * `across` how much of the toy the flake takes. Returns `start`, `stop`, and `free`, which waits for the finger to lift.
 */
export function createSpin({ toy, card, shade, across }) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let state = { m: FLAT, speed: [0, 0, 0] };
  let touched = false; // until then it turns by itself
  let held = null; // { id, at, moves } of the finger on it
  let frame = 0;
  let last = 0; // when the last frame was
  let lifted = () => {};

  function draw() {
    const { m } = state;
    const n = (v) => v.toFixed(5);
    card.style.transform = `matrix3d(${[0, 1, 2].map((k) => `${n(m[0][k])},${n(m[1][k])},${n(m[2][k])},0`).join()},0,0,0,1)`;
    shade.style.transform = `matrix(${[m[0][0], m[1][0], m[0][1], m[1][1], 0, 0].map(n).join()})`;
    // Paper that turns away from the light lets a little of the blue through.
    const front = frontOf(m);
    const lit = dot(front, LIGHT) * Math.sign(front[2]);
    for (const face of card.children) face.style.opacity = n(between(0.62, 1, 0.5 + 0.66 * lit)); // not the card's own, which would make it flat
  }

  /** It turns like a door, a little faster past its edge, and slowly like a wheel as well. */
  function wander(seconds) {
    const front = frontOf(state.m);
    state.m = turned(state.m, times(plus([0, 0.75 - 0.4 * Math.abs(front[2]), 0], front, 0.12), seconds));
  }

  function step(now) {
    frame = 0;
    const seconds = between(0, 0.1, (now - last) / 1000); // after a while in the background it goes on from where it was
    last = now;
    if (!held && !calm.matches && seconds) {
      if (touched) state = glide(state, seconds);
      else wander(seconds);
    }
    draw();
    if (!held && !calm.matches && !(touched && isStill(state))) wake();
  }
  /** Draw the next frame, and those after it for as long as something moves. */
  function wake() {
    if (!frame) frame = requestAnimationFrame(step);
  }
  function move() {
    if (!frame) last = performance.now();
    wake();
  }

  const placeOf = ({ clientX, clientY }) => {
    const { left, top, width, height } = toy.getBoundingClientRect();
    const size = (width * across) / 2;
    return [(clientX - left - width / 2) / size, (clientY - top - height / 2) / size];
  };
  toy.addEventListener('pointerdown', (event) => {
    if (held || event.button) return;
    held = { id: event.pointerId, at: placeOf(event), moves: [] };
    touched = true;
    state.speed = [0, 0, 0];
    toy.setPointerCapture(event.pointerId);
  });
  toy.addEventListener('pointermove', (event) => {
    if (held?.id !== event.pointerId) return;
    const at = placeOf(event);
    const turn = turnFor(held.at, [at[0] - held.at[0], at[1] - held.at[1]]);
    held.at = at;
    held.moves = [...held.moves.filter(({ when }) => event.timeStamp - when < LAST), { when: event.timeStamp, turn }];
    state.m = turned(state.m, turn);
    move();
  });
  /** The finger is gone. `when`: it was lifted then, and not taken away by the browser. */
  function letGo(when) {
    const recent = held.moves.filter((one) => when - one.when < LAST);
    held = null;
    if (calm.matches) state.m = shown(state.m);
    else if (recent.length > 1) {
      const seconds = Math.max(when - recent[0].when, 8) / 1000;
      const speed = times(recent.slice(1).reduce((sum, { turn }) => plus(sum, turn), [0, 0, 0]), 1 / seconds);
      state.speed = times(speed, Math.min(1, FASTEST / (Math.hypot(...speed) || 1)));
    }
    move();
    lifted();
  }
  toy.addEventListener('pointerup', (event) => { if (held?.id === event.pointerId) letGo(event.timeStamp); });
  for (const type of ['pointercancel', 'lostpointercapture']) {
    toy.addEventListener(type, (event) => { if (held?.id === event.pointerId) letGo(Infinity); });
  }
  // Else an iPhone takes a swipe from the side for Back, or a long press for choosing text, and presses what is there when the finger lifts.
  toy.addEventListener('touchstart', (event) => event.preventDefault(), { passive: false });

  toy.addEventListener('keydown', (event) => {
    const way = ARROWS[event.key];
    if (!way || event.altKey || event.ctrlKey || event.metaKey) return; // with one of these it is a shortcut of the browser
    event.preventDefault();
    if (held) return;
    if (calm.matches) state.m = turned(state.m, times(way, NUDGE));
    else {
      const speed = plus(touched ? state.speed : [0, 0, 0], way, PUSH);
      state.speed = times(speed, Math.min(1, FASTEST / (Math.hypot(...speed) || 1)));
    }
    touched = true;
    move();
  });

  return {
    /** It lies flat, and begins to turn. */
    start() {
      state = { m: FLAT, speed: [0, 0, 0] };
      touched = false;
      held = null;
      draw();
      move();
    },
    /** Nothing moves any more, and nothing is worked out. */
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      held = null;
      lifted();
    },
    /** Wait until no finger holds it, but no longer than `most` ms. */
    free: (most) => new Promise((done) => {
      if (!held) {
        done();
        return;
      }
      const timer = setTimeout(done, most);
      lifted = () => {
        clearTimeout(timer);
        lifted = () => {};
        done();
      };
    }),
  };
}

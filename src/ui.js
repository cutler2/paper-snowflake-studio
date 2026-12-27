// The page: turns pointer, touch and key input into cuts, and draws the wedge and the flake.
import { DIFFICULTIES, RADIUS, SHAPES, SNAP } from './config.js';
import { VALLEY, dist, nearestOnOutline, pathData, turn, unfold } from './geometry.js';
import { savePicture } from './picture.js';
import { firstFit, message, newDesign, shapeLine, tryCut } from './rules.js';
import { sheetSvg } from './sheet.js';
import * as history from './state.js';

const $ = (id) => document.getElementById(id);
const WEDGE_TURN = 75; // the wedge stands on the flake's centre, leaning evenly both ways
const FLAKE_TURN = 90; // a point of the flake at the top
const TAP = 6; // pixels a finger may move and still be tapping
const DEFAULT_HEIGHT = 24;

let state = history.start('easy');
let tool = 'free';
let placing = null; // { shape, height, cut }: cut is null when the shape fits nowhere
let line = []; // corners tapped so far
let drag = null; // { from, points, moved }
let point = onScreen([60, 0]); // the scissors point moved by the arrow keys, y up as on screen
let saving = false;
let spot = null; // outline of what a refusal is about

const limits = () => DIFFICULTIES[state.design.difficulty];
const hasCuts = () => state.design.cuts.length > 0;

function spin([x, y], degrees) {
  const [c, s] = [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];
  return [x * c - y * s, x * s + y * c];
}
function onScreen(p) {
  return spin(p, WEDGE_TURN);
}
const onPaper = (p) => spin(p, -WEDGE_TURN);

// ---- Messages ----

let speaking;
function say(text, { fine = false, outline = null } = {}) {
  spot = outline;
  clearTimeout(speaking);
  $('message').classList.toggle('fine', fine);
  $('message').textContent = '';
  // A gap makes screen readers read the same message again.
  if (text) speaking = setTimeout(() => { $('message').textContent = text; }, 40);
}
const sayCode = (code, options) => say(message(code, state.design.difficulty), options);

// ---- Drawing ----

const wedgePath = (lines, attrs, closed = true) => `<path d="${pathData(lines, WEDGE_TURN, closed)}" ${attrs}/>`;

/** "fold" beside the longest uncut stretch of a fold, or nothing where too little is left. */
function foldLabel(edge) {
  const { outline } = state.design;
  const [from, to] = outline
    .map((v, i) => (v.edge === edge ? [v, outline[(i + 1) % outline.length]].map(({ p }) => Math.hypot(...p)).sort((a, b) => a - b) : [0, 0]))
    .map(([a, b]) => [Math.max(a, 8), b]) // clear of the centre's own label
    .sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]))[0];
  if (to - from < 8) return ''; // the word is 7 long
  const at = (from + to) / 2;
  const [lean, along] = edge === 'point' ? [-WEDGE_TURN, at] : [WEDGE_TURN, -at];
  return `<text class="fold-label" text-anchor="middle" transform="rotate(${lean}) translate(${along} 5)">fold</text>`;
}

function drawPaper() {
  const { outline } = state.design;
  const own = [outline.map((v) => v.p)];
  const r = limits().centre;
  const zone = [[0, 0], ...Array.from({ length: 11 }, (_, i) => spin([r, 0], i * 3))];
  $('wedge-paper').innerHTML = `<g class="paper-shadow">${wedgePath(own, 'id="wedge-path" class="paper"')}</g>${wedgePath(own, 'class="grain"')}`
    + wedgePath([zone], 'class="keep"')
    + `<text class="keep-label" x="${r * 0.27 + 4}" y="-3">Centre: no cuts</text>`
    + foldLabel('point') + foldLabel('valley');

  const loops = unfold(outline);
  const flake = pathData(loops, FLAKE_TURN);
  $('flake-path').setAttribute('d', flake);
  $('flake-clip-path').setAttribute('d', flake);
  $('paper').innerHTML = sheetSvg(outline);

  const count = `Cuts used: ${state.design.cuts.length} of ${limits().maxCuts}`;
  if ($('count').textContent !== count) $('count').textContent = count; // or a screen reader repeats it
  for (const id of ['unfold', 'print', 'save']) $(id).setAttribute('aria-disabled', String(!hasCuts() || (id === 'save' && saving)));
  $('first').hidden = hasCuts();
  for (const id of ['undo', 'over']) {
    $(id).setAttribute('aria-disabled', String(!(id === 'undo' ? state.past.length : hasCuts())));
  }
  for (const input of document.querySelectorAll('#levels input')) input.checked = input.value === state.design.difficulty;
}

function drawMarks() {
  let marks = '';
  let copies = '';
  if (placing?.cut) {
    const half = shapeLine(placing.cut);
    const bad = tryCut(state.design, placing.cut, { quick: true }).ok ? '' : ' bad';
    marks += wedgePath([half], `id="preview" class="preview${bad}"`);
    const side = placing.cut.edge === 'point' ? half : half.map((p) => spin([p[0], -p[1]], 60));
    const mirrored = placing.cut.edge === 'point' ? half.map(([x, y]) => [x, -y]) : half;
    const whole = [...side, ...[...mirrored].reverse()];
    copies = pathData(Array.from({ length: 6 }, (_, k) => whole.map((p) => turn(p, k, false))), FLAKE_TURN);
    $('flake-preview').setAttribute('class', `preview${bad}`);
  }
  $('flake-preview').setAttribute('d', copies);
  if (spot) marks += wedgePath([spot], 'id="spot" class="spot"');
  const drawn = drag?.moved ? drag.points : line;
  if (drawn.length) {
    marks += wedgePath([drawn], 'id="drawn" class="drawn"', false);
    if (!drag?.moved) marks += drawn.map((p) => onScreen(p)).map(([x, y]) => `<circle class="drawn-dot" cx="${x}" cy="${-y}" r="1.3"/>`).join('');
  }
  if (tool === 'free') {
    const [x, y] = point;
    const snapped = nearestOnOutline(onPaper(point), state.design.outline).dist <= SNAP;
    marks += `<g id="point" class="point"><circle cx="${x}" cy="${-y}" r="${snapped ? 2.6 : 1.4}"/><path d="M${x - 4} ${-y}h2.4m3.2 0h2.4M${x} ${-y - 4}v2.4m0 3.2v2.4"/></g>`;
  }
  $('wedge-marks').innerHTML = marks;
}

function drawControls() {
  for (const button of document.querySelectorAll('#tools button')) button.setAttribute('aria-pressed', String(button.value === tool));
  $('shape-controls').hidden = !placing;
  $('cancel-line').hidden = !line.length;
  $('wedge').classList.toggle('placing', Boolean(placing));
  if (placing) {
    const { heights } = limits();
    $('smaller').setAttribute('aria-disabled', String(placing.height === heights[0]));
    $('bigger').setAttribute('aria-disabled', String(placing.height === heights.at(-1)));
    $('cut').setAttribute('aria-disabled', String(!placing.cut));
  }
  $('hint').textContent = placing
    ? 'Drag the shape along either fold, then cut it out.'
    : line.length
      ? 'Tap each corner, then tap an edge to finish.'
      : 'Drag a line across the paper, or tap an edge, each corner, then an edge.';
  $('keys').textContent = placing
    ? 'Keys: Up and Down slide, Left and Right change edge, + and - resize, Enter cuts, Escape cancels.'
    : 'Keys: arrows move the scissors (Shift for 5), Enter adds a point, Escape cancels, Ctrl+Z undoes.';
}

function draw() {
  drawPaper();
  drawMarks();
  drawControls();
}

// ---- Actions ----

/** Move to another design. A shape being placed stays if it can, so undoing can make room for it. */
function change(next) {
  if (next === state) return;
  state = next;
  line = [];
  drag = null;
  say('');
  if (placing) {
    const height = limits().heights.includes(placing.height) ? placing.height : DEFAULT_HEIGHT;
    placeShape(placing.shape, height, placing.cut);
  }
  draw();
}

function make(cut, options) {
  const result = tryCut(state.design, cut, options);
  line = [];
  if (!result.ok) {
    say(result.message, { outline: result.spot });
    return false;
  }
  state = history.go(state, result.design);
  if (result.adjusted) sayCode('tidied', { fine: true });
  else say('');
  return true;
}

function chooseTool(name) {
  line = [];
  say('');
  tool = name;
  placing = null;
  if (name !== 'free') {
    if (state.design.cuts.length >= limits().maxCuts) {
      sayCode('no-cuts-left');
      tool = 'free';
    } else placeShape(name, DEFAULT_HEIGHT);
  }
  draw();
}

/** Show a shape where it was, if it still fits there, or else at the first place it fits. */
function placeShape(shape, height, near = null) {
  let cut = near && { ...near, shape, height };
  if (!cut || !tryCut(state.design, cut, { quick: true }).ok) cut = firstFit(state.design, shape, height);
  placing = { shape, height, cut };
  if (!cut) sayCode(state.design.cuts.length >= limits().maxCuts ? 'no-cuts-left' : 'shape-none');
}

function slide(edge, at) {
  if (!placing?.cut) return;
  const length = edge === 'point' ? RADIUS : RADIUS * VALLEY[0];
  const top = SHAPES[placing.shape].half.at(-1)[0] * placing.height;
  placing.cut = { ...placing.cut, edge, at: Math.min(length - top, Math.max(0, Math.round(at * 2) / 2)) };
  say('');
  drawMarks();
}

function resize(step) {
  const { heights } = limits();
  const height = heights[heights.indexOf(placing.height) + step];
  if (!height) return;
  say('');
  placeShape(placing.shape, height, placing.cut);
  draw();
}

function cutShape() {
  if (!placing?.cut) return;
  if (make(placing.cut)) {
    placing = null;
    tool = 'free';
    $('wedge').focus({ preventScroll: true });
  }
  draw();
}

function cancel() {
  if (placing) $('tools').querySelector(`[value=${tool}]`).focus({ preventScroll: true });
  else if (document.activeElement === $('cancel-line')) $('wedge').focus({ preventScroll: true });
  line = [];
  drag = null;
  placing = null;
  tool = 'free';
  say('');
  draw();
}

/** One tap, or one press of Enter, with free cut. */
function addPoint(p) {
  const near = nearestOnOutline(p, state.design.outline);
  const atEdge = near.dist <= SNAP;
  if (line.length && dist(line.at(-1), p) < 1.5) return;
  if (!line.length) {
    if (state.design.cuts.length >= limits().maxCuts) sayCode('no-cuts-left');
    else if (atEdge) {
      say('');
      line = [near.point];
    } else {
      sayCode('no-edge', { outline: Array.from({ length: 24 }, (_, i) => spin([4, 0], i * 15).map((v, k) => v + p[k])) });
    }
  } else if (atEdge || !insideWedge(p)) make({ type: 'free', points: [...line, p] });
  else {
    say('');
    line = [...line, p];
  }
  draw();
}

function insideWedge(p) {
  const path = $('wedge-path');
  const [x, y] = onScreen(p);
  return path.isPointInFill(new DOMPoint(x, -y));
}

// ---- Pointer and touch ----

function pointerPlace(event) {
  const p = new DOMPoint(event.clientX, event.clientY).matrixTransform($('wedge').getScreenCTM().inverse());
  return onPaper([p.x, -p.y]);
}

function slideTo([x, y]) {
  const alongValley = x * VALLEY[0] + y * VALLEY[1];
  const fromValley = Math.abs(x * VALLEY[1] - y * VALLEY[0]);
  const edge = Math.abs(y) <= fromValley ? 'point' : 'valley';
  slide(edge, (edge === 'point' ? x : alongValley) - placing.height / 2);
}

$('wedge').addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button) return;
  $('wedge').setPointerCapture(event.pointerId);
  $('wedge').classList.remove('keyed');
  const p = pointerPlace(event);
  drag = { from: [event.clientX, event.clientY], points: [p], moved: false };
  if (placing) slideTo(p);
});
$('wedge').addEventListener('pointermove', (event) => {
  if (!drag || !event.isPrimary) return;
  const p = pointerPlace(event);
  if (placing) {
    slideTo(p);
    return;
  }
  if (!drag.moved && dist(drag.from, [event.clientX, event.clientY]) > TAP) {
    drag.moved = true;
    line = [];
    say('');
    drawControls();
  }
  drag.points.push(p);
  drawMarks();
});
$('wedge').addEventListener('pointerup', (event) => {
  if (!drag || !event.isPrimary) return;
  const { points, moved } = drag;
  drag = null;
  if (placing) return;
  if (moved) make({ type: 'free', points: [...points, pointerPlace(event)] }, { wobble: 0.7 });
  else addPoint(points[0]);
  draw();
});
$('wedge').addEventListener('pointercancel', () => {
  drag = null;
  draw();
});

// ---- Keys ----

const ARROWS = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

$('wedge').addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  $('wedge').classList.add('keyed');
  const step = event.shiftKey ? 5 : 1;
  const arrow = ARROWS[event.key];
  if (arrow && placing) {
    if (placing.cut) {
      const { edge, at } = placing.cut;
      slide(arrow[0] ? (arrow[0] > 0 ? 'point' : 'valley') : edge, at + arrow[1] * step);
    }
  } else if (arrow) {
    point = [Math.min(41, Math.max(-41, point[0] + arrow[0] * step)), Math.min(104, Math.max(-4, point[1] + arrow[1] * step))];
    say('');
    drawMarks();
  } else if (event.key === 'Enter') {
    if (placing) cutShape();
    else addPoint(onPaper(point));
  } else if (placing && (event.key === '+' || event.key === '=')) resize(1);
  else if (placing && (event.key === '-' || event.key === '_')) resize(-1);
  else return;
  event.preventDefault();
});
$('wedge').addEventListener('focus', () => {
  // The scissors point is for keys, so it stays away while someone uses a mouse or a finger.
  if ($('wedge').matches(':focus-visible')) $('wedge').classList.add('keyed');
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (unfolded) showFlake(false);
    else if (placing || line.length || drag) cancel();
  } else if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'z') {
    event.preventDefault();
    if (!unfolded) change(history.undo(state));
  }
});

// ---- Unfold view ----

let unfolded = false;
let frame = 0;
const UNFOLD_MS = 1500;

/** Squash across a fold line through the centre: 1 is flat, -1 is folded right over. */
function across(degrees, open) {
  const [c, s] = spin([1, 0], degrees);
  return [c * c + open * s * s, (1 - open) * c * s, (1 - open) * c * s, s * s + open * c * c];
}
const times = (m, n) => [m[0] * n[0] + m[1] * n[2], m[0] * n[1] + m[1] * n[3], m[2] * n[0] + m[3] * n[2], m[2] * n[1] + m[3] * n[3]];

/**
 * Open the wedge the way the real paper opens: fold C first, then fold B, then fold A. The flake
 * lies here as it lies on the printed sheet, so the cone starts at the bottom left.
 */
function openPaper(done) {
  const own = state.design.outline.map((v) => v.p);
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
  $('opening').innerHTML = layers.map(({ d }) => `<path d="${d}"/>`).join('');
  const paths = [...$('opening').children];
  const began = performance.now();
  const ease = (t) => (t <= 0 ? -1 : t >= 1 ? 1 : -Math.cos(Math.PI * t));
  const step = (now) => {
    const t = Math.max(0, (now - began) / UNFOLD_MS) * 3;
    if (t >= 3) {
      done();
      return;
    }
    const open = [ease(t), ease(t - 1), ease(t - 2)];
    layers.forEach(({ folds }, i) => {
      const [a, b, c, d] = folds(open);
      paths[i].setAttribute('transform', `matrix(${a} ${-c} ${-b} ${d} 0 0)`);
    });
    frame = requestAnimationFrame(step);
  };
  step(began);
}

function showFlake(on) {
  cancelAnimationFrame(frame);
  unfolded = on;
  document.body.classList.toggle('unfolded', on);
  $('unfold').textContent = on ? 'Back to cutting' : 'Unfold';
  const finish = () => {
    $('opening').innerHTML = '';
    $('open').removeAttribute('display');
  };
  finish();
  $('flake-preview').toggleAttribute('hidden', on);
  if (!on) return;
  scrollTo(0, 0);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  $('open').setAttribute('display', 'none');
  openPaper(finish);
}

// ---- Saving ----

async function save() {
  const button = $('save');
  const { outline } = state.design;
  const show = (on) => {
    saving = on;
    button.style.minWidth = on ? `${button.offsetWidth}px` : ''; // or its neighbours would move
    button.textContent = on ? 'Saving…' : 'Save picture';
    button.setAttribute('aria-disabled', String(on || !hasCuts()));
  };
  show(true);
  // Drawing the picture holds up the page, so first let it show that it is working.
  await new Promise((done) => setTimeout(done, 50));
  const saved = await savePicture(outline).catch(() => false);
  show(false);
  if (!saved) say('The picture could not be saved. Try again.');
}

// ---- Setting up ----

/** Buttons that cannot be used now stay focusable, so the keyboard never loses its place. */
const onPress = (id, action) => $(id).addEventListener('click', () => {
  if ($(id).getAttribute('aria-disabled') !== 'true') action();
});

$('levels').insertAdjacentHTML('beforeend', Object.entries(DIFFICULTIES)
  .map(([key, { name }]) => `<label><input type="radio" name="level" value="${key}">${name}</label>`).join(''));
$('levels').addEventListener('change', (event) => change(history.relevel(state, newDesign(event.target.value))));

const icon = (half) => {
  const right = half.map(([u, v]) => [v * 18, u * 18 - 9]);
  return `<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="${pathData([[...right, ...right.map(([x, y]) => [-x, y]).reverse()]])}"/></svg>`;
};
$('tools').innerHTML = '<button type="button" value="free"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 8L20 19M8 16L20 5"/><circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/></svg>Free cut</button>'
  + Object.entries(SHAPES).map(([key, { name, half }]) => `<button type="button" value="${key}">${icon(half)}${name}</button>`).join('');
$('tools').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (button) chooseTool(button.value);
});

onPress('undo', () => change(history.undo(state)));
onPress('over', () => change(history.relevel(state, newDesign(state.design.difficulty))));
onPress('smaller', () => resize(-1));
onPress('bigger', () => resize(1));
onPress('cut', cutShape);
onPress('cancel', cancel);
onPress('cancel-line', cancel);
onPress('unfold', () => showFlake(!unfolded));
onPress('print', () => print());
onPress('save', save);

addEventListener('beforeunload', (event) => {
  if (!hasCuts()) return;
  event.preventDefault();
  event.returnValue = true; // what older browsers look for
});

// Faint fibres, drawn once, so the paper needs no picture file.
function paperGrain() {
  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    pixels.data.set([70, 95, 115, Math.random() * 20], i * 4);
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.strokeStyle = 'rgb(70 95 115 / .07)';
  for (let i = 0; i < 90; i++) {
    const [x, y, a] = [Math.random() * size, Math.random() * size, Math.random() * Math.PI];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 9 * Math.cos(a), y + 9 * Math.sin(a), x + 16 * Math.cos(a + 0.5), y + 16 * Math.sin(a + 0.5));
    ctx.stroke();
  }
  $('grain').setAttribute('href', canvas.toDataURL());
}
paperGrain();

// Every other section slightly darker, like paper that has been folded.
$('facets').innerHTML = '<rect class="grain" x="-106" y="-106" width="212" height="212"/>'
  + Array.from({ length: 6 }, (_, k) => `<path fill="#1b5a87" fill-opacity=".045" d="${pathData([[[0, 0], ...[60 * k, 60 * k + 30].map((a) => spin([120, 0], a))]], FLAKE_TURN)}"/>`).join('');

draw();

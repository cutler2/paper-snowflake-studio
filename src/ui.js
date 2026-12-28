// The page: turns touch, mouse and keys into cuts, waiting lines and waiting shapes, and says what is going on.
import { DOTS_APART, SETS, SHAPES } from './config.js';
import { DEMO_CUT, isFirstTime } from './demo.js';
import * as draft from './draft.js';
import { createFinish } from './finish.js';
import { dist, fromPanel, joinAt, lerp, pathData, toPanel } from './geometry.js';
import { chooseHandle, handleOf, isOnHandle, sizeFor } from './handle.js';
import { openMenu } from './menu.js';
import { dragTo, grip, otherCrease, resize, slide } from './placing.js';
import { firstFit, hold, message, newDesign, shapeLine, tryCut } from './rules.js';
import { drawScale } from './scale.js';
import { score } from './score.js';
import { SECOND_TAP, appeared, closeScreen, inDesigner, isArrow, isCovered, isOpen as screenOpen, onPress as onNewPress, openScreen } from './screens.js';
import * as history from './state.js';
import { canWait, cutStroke, foldPoint, onPaper, panelOf } from './strokes.js';
import { createTitle } from './title.js';
import { createView } from './view.js';

const $ = (id) => document.getElementById(id);
const TAP = 6; // points a finger may move and still be tapping
const CLOSE = 1.5; // points between two places on a stroke that are worth telling apart
const COMPUTER = matchMedia('(min-width: 1000px) and (min-height: 600px)'); // room for the whole flake with the tools beside it
const PRINTING = matchMedia('print');
const CALM = matchMedia('(prefers-reduced-motion: reduce)');
const TOUCH = { free: 16, line: 22, curve: 22 }; // how near a dot a finger has to be to take it

const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const TOOLS = {
  free: { label: 'Freehand', button: 'Draw', icon: icon('M3 15c3-9 6-9 9-3s6 6 9-3') },
  line: { label: 'Line', button: 'Line', icon: icon('M4 19L20 5') },
  curve: { label: 'Curve', button: 'Curve', icon: icon('M4 18C6 3 18 3 20 18') },
};

let state = history.start();
let tool = 'free';
let quiet = false; // whether only the few things that the first cut needs are shown
let kept = null; // the person's own flake, as `take` gives it, while the demo is played again on other paper
let tracing = false; // whether a dot runs along the demo cut. Until that ends, the cut has no dots to take
let waiting = draft.NONE; // the line that is not cut yet, with its own steps. Each version keeps its `panel`
let panel = 0; // which panel the waiting line's dots are in
// While the Shapes sheet is open: { shape, cut, near }, the name chosen, the shape waiting, if it fits anywhere, and the
// panel it was last dragged in. A computer has the shapes in view all the time, so there it is only set while one is chosen.
let sheet = null;
let set = 'Basics'; // the shapes in view
let wanted = 24; // mm, the size last set by hand, which the next shape starts at if it fits
let verdict = null; // whether what is waiting can be cut, and what that would do
let unfolded = null; // the design that Unfold was last pressed on, which the title shows open
let scored = score(state.design.outline); // how hard the flake is to cut as it is
let atLimit = null; // the message about a bend or a size that has just been stopped at its limit
let handle = null; // which copy of the waiting shape has the handle, and at which corner. It stays while a finger is down
let active = null; // the finger or mouse button that is down
let note = null; // { text, fine, stroke, spot }: what was just said, and a refused stroke, until the next touch or key
let point = [0, 60]; // the scissors point: mm right of the flake's center and up, as seen
let fell = null; // which piece a screen reader was last told would fall away
// { id, p, stored }: which dot the arrow keys are moving, where they have taken it before it joins an edge, and
// whether that is an undo step yet.
let nudged = null;
let byMouse = matchMedia('(hover: hover) and (pointer: fine)').matches; // whether a mouse was last used, or at first, is there
let done = {}; // { key, at }: the key that would do more than was meant if pressed again so soon after a cut, or after closing a sheet

const view = createView($('area'), $('folded').querySelector('svg'));
const START = take(); // an uncut flake in the close-up, as the page begins

const on = () => ({ outline: state.design.outline, reach: onPaper(view.scale).reach });
const line = () => active?.line ?? waiting.line;
/** Whether a line is the demo cut, as it was put there. A dot moved makes it the person's own. */
const isDemo = (now) => quiet && Boolean(now) && draft.same(now.points, DEMO_CUT);
/** The place on the paper at a place in the drawing area. */
const paperAt = (at) => view.hold(view.toFlake(at));

// ---- Words ----

let speaking;
/** Put words in the message line. Saying the same again needs a gap, or a screen reader stays quiet. */
function showMessage(text, again) {
  clearTimeout(speaking);
  if (text === $('message').textContent && !again) return;
  $('message').textContent = again ? '' : text;
  if (again) speaking = setTimeout(() => { $('message').textContent = text; }, 40);
}
const say = (code, rest) => { note = { text: message(code), ...rest }; };

let toSay = [];
/** For screen readers only. What one press has to say is said together. */
function announce(text) {
  $('said').textContent = '';
  if (toSay.push(text) > 1) return;
  setTimeout(() => {
    $('said').textContent = toSay.join(' ');
    toSay = [];
  }, 40);
}

const KEYS = {
  line: 'Arrows move, Shift for 5 mm. Enter places a dot, or cuts. Tab goes to a dot. Escape drops the line.',
  shape: 'Up and Down slide it, Shift for 5 mm. Left and Right change fold line. +\u00a0and\u00a0- resize. Enter cuts. Escape closes.',
};
KEYS.size = 'Up and Down resize. Enter cuts. Escape closes.';
const placed = (keys) => keys.replace('closes', 'drops it'); // on a computer there is no sheet to close
const CHOOSE = 'Choose a shape';

/** Words for a finger, or for a mouse if that is what is used. */
const forHand = (text) => (byMouse ? text.replace(/\btap\b/, 'click').replace(/^Tap\b/, 'Click').replace('Lift your finger', 'Let go') : text);

function hint() {
  if (active?.held) return 'Bigger or smaller, to any size that fits';
  if (sheet) return sheet.shape ? 'Drag it to move, or the corner to resize' : CHOOSE;
  const now = line();
  if (active?.stroke) return 'Lift your finger to see the cut';
  if (now && isAway(now)) return 'Tap Back to see your line';
  if (isDemo(now)) return 'Tap Cut, or draw your own';
  if (now && verdict?.ok && verdict.splits && !active) return 'The blue part falls away. Flip it, or tap Cut';
  if (!now && state.design.cuts.length) {
    if (view.shows === 'triangle') return 'Dotted lines show the paper you cut away';
    return kept ? 'Every cut repeats all the way around' : 'Cut again, or unfold it';
  }
  if (!now || (tool === 'curve' && now.points.length < 2)) return 'Draw a line anywhere';
  if (tool === 'free') return 'Move the dots, draw it again, or tap Cut';
  if (tool === 'curve') return 'Pull the middle dot to bend it';
  if (now.finished) return 'Move the dots, then tap Cut';
  return verdict?.ok ? 'Drag on to add a corner, or tap Cut' : 'Drag on to add a corner';
}

/** Why the waiting line or shape cannot be cut, if it is not simply unfinished or still being made. */
const reason = () => (verdict && !verdict.ok && !verdict.waiting && !active?.making && !active?.stroke ? verdict.message : null);

function drawWords(again = false) {
  // Until a shape is chosen, nothing can be done about a waiting line.
  const why = sheet && !sheet.shape ? null : reason();
  const text = note?.text ?? why ?? (atLimit ? message(atLimit) : '');
  $('notes').classList.toggle('fine', note ? Boolean(note.fine) : !why);
  showMessage(text, again);
  const words = forHand(hint());
  if ($('hint').textContent !== words) $('hint').textContent = words;
  const keyed = $('stage').matches('.keyed:focus-within') && !(sheet && !sheet.cut);
  const keys = KEYS[!sheet ? 'line' : document.activeElement === $('size') ? 'size' : 'shape'];
  $('keys').textContent = view.wide ? placed(keys) : keys;
  $('keys').hidden = Boolean(text) || !keyed;
  $('hint').hidden = Boolean(text) || keyed;
}

// ---- Drawing ----

const dots = new Map(); // the dots on the page, by their ids
/** The dots of the waiting line that a finger or a key can take now. */
function dotsNow() {
  const now = line();
  if (!now || active?.stroke || sheet || tracing) return [];
  const all = draft.dotsOf(now);
  const apart = now.tool === 'free' ? draft.thin(all, DOTS_APART / view.scale, active?.dot?.id ?? nudged?.id) : all;
  // Center shows only a part of the paper.
  return view.shows === 'center' ? apart.filter((dot) => dot.id === active?.dot?.id || inArea(view.toArea(toPanel(dot.p, panel)))) : apart;
}
/** Whether a place is in view, or so near the edge that it only looks to be on it. */
const inArea = (at) => within(at).every((v, k) => Math.abs(v - at[k]) <= 1);
/** The nearest place in the drawing area. */
const within = ([x, y]) => [Math.min($('area').clientWidth, Math.max(0, x)), Math.min($('area').clientHeight, Math.max(0, y))];

/** Whether every copy of a line is out of view, as in Center for one that is far out. */
function isAway(now) {
  if (view.shows !== 'center') return false;
  const shape = draft.shapeOf(now);
  const places = [shape[0], ...shape.slice(1).flatMap((b, i) => {
    const parts = Math.ceil(dist(shape[i], b)); // no longer than 1 mm
    return Array.from({ length: parts }, (_, k) => lerp(shape[i], b, (k + 1) / parts));
  })];
  return !Array.from({ length: 12 }, (_, copy) => copy).some((copy) => places.some((p) => inArea(view.toArea(toPanel(p, copy)))));
}

/** The dots are real elements, so that Tab reaches them and a screen reader can name them. */
function drawDots() {
  const places = dotsNow();
  for (const [id, dot] of dots) {
    if (places.some((place) => place.id === id)) continue;
    dots.delete(id);
    if (dot === document.activeElement) $('stage').focus({ preventScroll: true });
    dot.remove();
  }
  let before = null;
  for (const place of [...places].reverse()) {
    let dot = dots.get(place.id);
    if (!dot) {
      dot = document.createElement('div');
      dot.tabIndex = 0;
      dot.setAttribute('role', 'button');
      dot.addEventListener('blur', () => { nudged = null; });
      dots.set(place.id, dot);
      // In order along the line. Those already there are in order, and moving one would lose its focus.
      $('stage').insertBefore(dot, before);
    }
    before = dot;
    dot.className = `dot ${line().tool}`;
    const [x, y] = view.toArea(toPanel(place.p, panel));
    dot.style.transform = `translate(${x}px, ${y}px)`;
    const name = draft.nameOf(place, state.design.outline);
    if (dot.getAttribute('aria-label') !== name) dot.setAttribute('aria-label', name);
  }
}

function drawInk() {
  const now = line();
  const shown = sheet?.cut ? shapeLine(sheet.cut) : now && draft.shapeOf(verdict?.joined ?? now); // a loose end goes on to an edge
  const wrong = note?.stroke;
  if (active?.stroke) view.drawInk({ line: active.moved ? active.stroke : null, kind: 'live' });
  else if (shown) {
    const side = sheet?.cut ? view.middlePanel(shown, 0) : panel;
    view.drawInk({
      line: shown,
      fall: verdict?.removed,
      spot: note?.spot ?? (verdict?.spot && !verdict.waiting && !active ? verdict.spot.map((p) => toPanel(p, side)) : null),
      wrong,
      traced: tracing ? shown.map((p) => toPanel(p, side)) : null,
      kind: verdict?.ok ? 'live' : reason() ? 'waiting' : 'unfinished',
    });
  } else if (wrong) view.drawInk({ wrong, spot: note.spot, kind: 'refused' });
  else view.drawInk({});
  drawDots();
  const p = scissors();
  view.drawPoint($('stage').matches('.keyed:focus') && !sheet ? view.toArea(p) : null, joinAt(foldPoint(p), state.design.outline).dist <= on().reach);
}

/** How the flake lies in the drawing area, for the handle. */
const lie = () => ({ toArea: view.toArea, size: [$('area').clientWidth, $('area').clientHeight], whole: view.shows === 'whole', half: view.shows === 'triangle' });

/** The round buttons over the drawing area. */
function covers() {
  const { left, top } = $('area').getBoundingClientRect();
  return ['small', 'center', 'turn'].map((id) => $(id).getBoundingClientRect()).filter(({ width }) => width)
    .map((box) => ({ place: [box.left + box.width / 2 - left, box.top + box.height / 2 - top], r: box.width / 2 }));
}

/** The frame round the waiting shape, and the handle. That is a real slider, so that a screen reader can change the size too. */
function drawHandle() {
  const cut = sheet?.cut;
  const slider = $('size');
  if (!cut && slider === document.activeElement) $('stage').focus({ preventScroll: true });
  slider.hidden = !cut;
  if (!cut) {
    view.drawFrame(null);
    return;
  }
  if (!active) handle = chooseHandle(cut, lie(), covers(), sheet.near);
  const now = handleOf(cut, handle, lie());
  view.drawFrame(now);
  const [x, y] = now.place;
  slider.style.transform = `translate(${x}px, ${y}px)`;
  const { name, sizes } = SHAPES[cut.shape];
  [slider.min, slider.max] = sizes;
  slider.value = Math.round(cut.height);
  slider.setAttribute('aria-valuetext', `${name}, ${slider.value} mm`);
}

const enable = (id, yes) => $(id).setAttribute('aria-disabled', String(!yes));

/** The scale shows what the waiting line or shape would do, but not while another is being drawn in its place. */
const showScale = () => drawScale(scored, verdict?.ok && !active?.stroke ? score(verdict.design.outline) : null);
const announceScale = () => announce($('scale-words').textContent);

function drawControls() {
  const { wide, shows } = view;
  $('app').classList.toggle('quiet', quiet);
  $('skip').hidden = !quiet;
  $('tools').hidden = wide || Boolean(sheet);
  $('actions').hidden = !wide && Boolean(sheet);
  $('all-tools').hidden = !wide;
  $('folded').hidden = !wide;
  drawShapes();
  drawChoice('all-tools', sheet ? null : tool, tool);
  $('tool').textContent = TOOLS[tool].button;
  $('tool').setAttribute('aria-label', `${TOOLS[tool].button}. Drawing tool: ${TOOLS[tool].label}`);
  enable('undo', waiting.past.length || state.past.length);
  enable('redo', waiting.future.length || state.future.length);
  enable('cut', verdict?.ok);
  $('cut').textContent = sheet ? 'Cut it out' : 'Cut';
  // A button that goes away gives its focus back to the flake.
  const splits = Boolean(waiting.line && verdict?.splits);
  const waits = Boolean(waiting.line || (wide && sheet));
  const cuts = state.design.cuts.length > 0; // until there is one, Cut keeps the place of Unfold
  const back = Boolean(kept) && !quiet && !waits; // a flake cut in a replay is not unfolded
  const finished = !kept && !waits && cuts;
  const showing = { unfold: finished, 'show-print': finished && wide, 'to-flake': back, cancel: waits && !isDemo(waiting.line), flip: splits, cut: waits || !(finished || back) };
  if (['unfold', 'to-flake'].some((id) => showing[id] && $(id).hidden) && !sheet) appeared();
  for (const [id, yes] of Object.entries(showing)) {
    if (!yes && document.activeElement === $(id)) $('stage').focus({ preventScroll: true });
    $(id).hidden = !yes;
  }
  const falls = splits ? verdict.falls : null;
  if (falls && falls !== fell) announce(falls === 'center' ? 'The middle falls away.' : 'The outside falls away.');
  fell = falls;
  $('small').hidden = wide || shows === 'triangle';
  $('small').setAttribute('aria-label', shows === 'whole' ? 'Show close-up' : 'Show whole flake');
  const near = ['close', 'center'].includes(shows);
  $('turn').hidden = !near;
  $('center').hidden = !near || Boolean(sheet);
  $('center').classList.toggle('on', shows === 'center');
  $('center').firstChild.textContent = shows === 'center' ? 'Back' : 'Center';
  $('center').setAttribute('aria-label', shows === 'center' ? 'Back to the close-up' : 'Center, closer view');
  $('fold').hidden = wide || Boolean(sheet);
  $('fold').setAttribute('aria-pressed', String(shows === 'triangle'));
  $('stage').setAttribute('aria-label', shows === 'triangle' ? 'Folded triangle' : 'Your snowflake');
  $('turn').setAttribute('aria-label', `Turn. ${centered()}`);
}
function drawShapes() {
  const own = SETS[set];
  drawChoice('sets', set, set);
  drawChoice('shape', sheet?.shape, own.includes(sheet?.shape) ? sheet.shape : own[0]); // with none, Tab goes to the first
  enable('cut-out', sheet?.shape && verdict.ok);
}
/** One choice of several buttons: which is chosen, and which Tab goes to. */
function drawChoice(id, chosen, stop) {
  for (const button of $(id).children) {
    button.setAttribute('aria-checked', String(button.value === chosen));
    button.tabIndex = button.value === stop ? 0 : -1;
  }
}

const centered = () => `The fold line ${view.turned ? 'between two points' : 'to a point'} is in the center`;

/** Everything but the paper, which only changes with a cut, Undo or New flake. */
function draw(again) {
  drawInk();
  showScale();
  drawWords(again);
  drawControls();
  drawHandle();
}

let frame = 0;
/** While a finger moves, draw once for each frame of the screen, however many touches arrive. */
function drawSoon() {
  frame ||= requestAnimationFrame(() => {
    frame = 0;
    if (active?.line || active?.shape) judge({ quick: true });
    drawInk();
    drawHandle();
    showScale();
    drawWords();
  });
}

// ---- Changing the design ----

function judge(options) {
  const now = line();
  if (sheet?.cut) verdict = tryCut(state.design, sheet.cut, options);
  else if (sheet?.shape) verdict = { ok: false, message: message('shape-none') };
  else verdict = now ? draft.judge(state.design, now, options) : null;
}

/** Move to another design. A waiting line or shape stays, and is checked again. */
function change(next) {
  const { design } = state;
  state = next;
  if (state.design !== design) {
    view.drawPaper(state.design);
    finish.outdated();
    scored = score(state.design.outline);
  }
  if (sheet?.shape && !sheet.cut) findRoom();
  judge();
}

/** Make a cut that can be made, and say how the scale stands. */
function commit({ design }) {
  const isFirst = quiet;
  quiet = false;
  change(history.go(state, design));
  $('stage').focus({ preventScroll: true });
  draw();
  if (isFirst && !CALM.matches) view.stepBack();
  appeared({ byPress: true }); // Unfold is where Cut was
  announceScale();
  done = { key: 'Enter', at: performance.now() };
}

/** Show the waiting line in another panel. That is no change to the line, so it is no step either. */
function moveTo(next) {
  panel = next;
  waiting = { ...waiting, line: { ...waiting.line, panel } };
}

/** The waiting line has not changed if it is only the same again in the same panel. */
const isNew = (next) => !draft.same({ ...next, panel }, waiting.line);

/** Put a change to the waiting line in place, or another line, as a step of its own unless it follows on from the last. */
function keep(next, followsOn = false) {
  const line = { ...next, panel };
  waiting = followsOn ? draft.amend(waiting, line) : draft.step(waiting, line);
  judge();
}

function dropLine() {
  waiting = draft.NONE;
  verdict = null;
  atLimit = null;
  nudged = null;
}

function cutLine() {
  stop();
  if (!waiting.line) {
    say('no-line');
    draw(true);
    return;
  }
  judge();
  if (verdict.ok) {
    const made = verdict;
    dropLine();
    commit(made);
    return;
  }
  // An unfinished line has only a hint until someone tries to cut it.
  note = { text: verdict.message };
  draw(true);
}

function cancel() {
  stop();
  dropLine();
  sheet = null;
  if ($('stage').contains(document.activeElement) || document.activeElement === $('cancel')) $('stage').focus({ preventScroll: true });
  draw();
  appeared({ byPress: true });
}

/** Blank paper, with everything else that the first cut would bring. Or in a replay, the person's own flake. */
function skip() {
  if (!view.wide && sheet) closeScreen();
  if (kept) {
    backToFlake();
    return;
  }
  cancel();
  quiet = false;
  draw();
  $('stage').focus({ preventScroll: true });
  appeared({ byPress: true }); // Undo and Redo are where Skip was
  announce('Blank paper.');
}

/** Take the other piece away instead. */
function flip() {
  stop();
  nudged = null;
  keep({ ...waiting.line, falls: verdict.falls === 'center' ? 'outside' : 'center' });
  draw();
}

function stepTo(own, whole) {
  stop();
  nudged = null;
  atLimit = null;
  const [next, design] = [own(waiting), whole(state)];
  const hadShape = sheet?.cut;
  const lineSteps = next.past.length !== waiting.past.length;
  const cutSteps = !lineSteps && design.past.length !== state.past.length;
  if (lineSteps) {
    // Back to where this version was, or if the view has turned since, to the copy nearest the middle.
    waiting = next;
    if (next.line) moveTo(view.middlePanel(draft.shapeOf(next.line), next.line.panel));
    judge();
  } else if (cutSteps) {
    if (!waiting.line) waiting = draft.NONE;
    change(design);
  }
  draw();
  if (lineSteps || cutSteps) announceScale();
  if (sheet?.cut && !hadShape) announceShape(); // there is room for it now
}
const undo = () => stepTo(draft.back, history.undo);
const redo = () => stepTo(draft.forward, history.redo);

function chooseTool(name) {
  if (name === tool && !sheet) return;
  stop();
  dropLine();
  sheet = null;
  tool = name;
  draw();
}

// ---- Shapes ----

function openSheet() {
  stop();
  if (view.shows === 'center') lookAgain(view.center);
  sheet = { shape: null, cut: null };
  showSheet();
}
function showSheet() {
  openScreen('shape-sheet', $('shapes'), dropShape, { beside: true });
  showTab();
  draw();
}
function dropShape() {
  stop();
  sheet = null;
  judge();
  draw();
}
/** Drop the waiting shape and close the sheet, where there is one. */
const closeSheet = () => (view.wide ? dropShape() : closeScreen());

/** Look at the shapes of another set. What waits stays as it is. */
function chooseSet(name) {
  set = name;
  showSet();
  drawShapes();
  showTab();
  appeared({ byPress: true }); // other tabs and shapes are now where these were
}
function showSet() {
  $('shape').innerHTML = SETS[set].map((value) => {
    const { name } = SHAPES[value];
    return `<button type="button" role="radio" value="${value}" aria-label="${name}" title="${name}">${pictureOf(value)}</button>`;
  }).join('');
}
/** Slide the tabs so that the one before the chosen one comes first. They end half way through a tab, to show that there are more. */
function showTab() {
  const tabs = [...$('sets').children];
  const before = tabs[Math.max(0, tabs.findIndex((tab) => tab.value === set) - 1)];
  $('sets').scrollLeft = before.offsetLeft - tabs[0].offsetLeft;
}
/** A shape as a picture 34 points high. */
function pictureOf(shape) {
  const half = shapeLine({ shape, edge: 'point', at: 0, height: 32 }).map(([up, out]) => [out, 33 - up]);
  const whole = [...half, ...half.map(([out, y]) => [-out, y]).reverse()];
  const wide = Math.max(...half.map(([out]) => out)) + 1;
  return `<svg viewBox="${-wide} 0 ${2 * wide} 34" width="${2 * wide}" aria-hidden="true"><path d="${pathData([whole.map(([x, y]) => [x, -y])])}"/></svg>`;
}

/** Put the chosen shape at the first place it fits. */
function findRoom() {
  sheet.cut = firstFit(state.design, sheet.shape, wanted, view.turned ? 'valley' : 'point');
}

/** Change the waiting shape, or put one there, and say which it is now. */
function place(change) {
  stop();
  change();
  judge();
  draw();
  announceShape();
}
const announceShape = () => {
  const { shape, cut } = sheet;
  if (!cut) return;
  const isPoint = cut.edge === 'point';
  const where = view.shows === 'triangle' ? `the ${isPoint ? 'right' : 'left'} fold line` : `a fold line ${isPoint ? 'to a point' : 'between two points'}`;
  announce(`${SHAPES[shape].name}, ${Math.round(cut.height)} mm, on ${where}`);
};

function chooseShape(name) {
  if (name === sheet?.shape) return;
  place(() => {
    dropLine();
    sheet = { shape: name, cut: null };
    findRoom();
  });
}

const STEP = 2; // mm that a key changes the size by

/** Give a shape the size asked for, or the nearest it can have. */
function sized(cut, size) {
  const held = hold(cut.shape, size);
  atLimit = size < held ? 'smallest' : size > held ? 'largest' : null;
  return resize(cut, held);
}

function changeSize(steps) {
  if (!sheet.cut) return;
  stop();
  const { height } = sheet.cut;
  sheet.cut = sized(sheet.cut, height + steps * STEP);
  wanted = sheet.cut.height;
  judge();
  draw(wanted === height); // stopped again, it says so again
  // A slider with the focus says its own value.
  if (wanted !== height && document.activeElement !== $('size')) announceShape();
}

function cutOut() {
  stop();
  if (sheet.shape && verdict.ok) {
    const made = verdict;
    closeSheet();
    commit(made);
    return;
  }
  note = sheet.shape ? { text: verdict.message } : { text: CHOOSE, fine: true };
  draw(true);
}

// ---- Finger and mouse ----

const placeOf = (event) => {
  const box = $('area').getBoundingClientRect();
  return [event.clientX - box.left, event.clientY - box.top];
};

function dotAt(at) {
  if (!waiting.line) return null;
  const near = dotsNow()
    .map((dot) => ({ ...dot, at: view.toArea(toPanel(dot.p, panel)) }))
    .sort((a, b) => dist(a.at, at) - dist(b.at, at))[0];
  return near && dist(near.at, at) <= TOUCH[waiting.line.tool] ? near : null;
}

/** Whether a dot is in view, with no button over it. */
function isClear({ p }) {
  const [x, y] = view.toArea(toPanel(p, panel));
  const { left, top } = $('area').getBoundingClientRect();
  return document.elementFromPoint(left + x, top + y)?.closest('#stage');
}

/** Drop whatever the finger was doing, as if it had not begun. */
function stop() {
  if (!active) return;
  ({ panel } = active);
  if (active.shape) sheet.cut = active.shape;
  active = null;
  judge();
}

/** Bring the waiting shape to the finger, or keep the finger's place on it. */
function dragShape(at) {
  const p = paperAt(at);
  sheet.cut = dragTo(sheet.cut, view.hold([0, 1].map((k) => p[k] + active.grip[k])));
}

/** Resize the waiting shape, as it was when the finger took the handle. */
function dragSize(at) {
  const { shape, held, grip: by } = active;
  sheet.cut = sized(shape, sizeFor(shape, held, lie(), at.map((v, k) => v - by[k])));
}

function follow(at) {
  const { from, dot, again } = active;
  const p = paperAt(at);
  const old = again ? null : waiting.line;
  let next = old;
  atLimit = null;
  if (!old) {
    const start = paperAt(from);
    panel = draft.panelFor(start, p, on().reach);
    active.making = true;
    const first = draft.begin(tool, fromPanel(start, panel), on());
    next = draft.extend(first, fromPanel(p, panel), on()) ?? first;
  } else {
    // A dot keeps its distance from the finger, so that it can be held from beside and seen.
    const target = dot ? paperAt([0, 1].map((k) => dot.at[k] + at[k] - from[k])) : p;
    if (dot?.kind === 'middle') panel = draft.bendSide(old, panel, fromPanel(target, panel));
    const held = fromPanel(target, panel);
    if (draft.isOpen(old) && (!dot || dot.kind === 'end' || old.points.length < 2)) {
      active.making = true;
      next = draft.extend(old, held, on()) ?? old;
    } else if (dot) {
      const moved = draft.move(old, dot, held, on());
      next = moved.line;
      if (moved.atLimit) atLimit = 'as-tight';
    }
  }
  active.line = next;
}

/**
 * An end dot belongs on an edge, so a finger that takes one of Freehand's inland is drawing the line again,
 * from where it went down.
 */
function redraw(at) {
  const { dot, from, path } = active;
  if (!path) return;
  const target = paperAt([0, 1].map((k) => dot.at[k] + at[k] - from[k]));
  if (draft.inland(dot.p, active.panel, target, state.design.outline) <= onPaper(view.scale).leave) return;
  ({ panel } = active);
  atLimit = null;
  Object.assign(active, { stroke: path, path: null, dot: null, line: null });
}

$('stage').addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button || active) return;
  $('stage').classList.remove('keyed');
  nudged = null;
  atLimit = null;
  const from = placeOf(event);
  if (sheet) {
    if (!sheet.cut) return;
    $('stage').setPointerCapture(event.pointerId);
    const now = handleOf(sheet.cut, handle, lie());
    active = { id: event.pointerId, from, last: from, moved: false, panel, shape: sheet.cut };
    if (isOnHandle(from, now)) Object.assign(active, { held: handle, grip: from.map((v, k) => v - now.place[k]) });
    else active.grip = grip(sheet.cut, paperAt(from), on().reach);
    draw();
    return;
  }
  const dot = dotAt(from);
  // A finished line can be drawn again, in place of the old one.
  const again = Boolean(waiting.line?.finished && !dot);
  $('stage').setPointerCapture(event.pointerId);
  active = { id: event.pointerId, from, last: from, dot, again, moved: false, panel };
  if (tool === 'free' && !dot) active.stroke = [view.toFlake(from)];
  if (tool === 'free' && ['start', 'end'].includes(dot?.kind)) active.path = [view.toFlake(from)];
  draw();
});

$('stage').addEventListener('pointermove', (event) => {
  if (event.pointerId !== active?.id) return;
  const seen = event.getCoalescedEvents?.() ?? [];
  for (const one of seen.length ? seen : [event]) {
    const at = placeOf(one);
    active.moved ||= dist(at, active.from) >= TAP;
    if (dist(at, active.last) < CLOSE) continue;
    active.last = at;
    (active.stroke ?? active.path)?.push(view.toFlake(at));
    redraw(at);
  }
  if (active.shape && active.moved) (active.held ? dragSize : dragShape)(placeOf(event));
  else if (!active.stroke && active.moved) follow(placeOf(event));
  if (active.moved || active.stroke) drawSoon();
});

$('stage').addEventListener('pointerup', (event) => {
  if (event.pointerId !== active?.id) return;
  const at = placeOf(event);
  if (active.shape) {
    const { shape, held, moved, from } = active;
    if (!held) {
      dragShape(moved ? at : from);
      sheet.near = panelOf(paperAt(at));
    } else if (moved) {
      dragSize(at);
      wanted = sheet.cut.height;
    }
    active = null;
    judge();
    draw();
    if (held ? moved : sheet.cut.edge !== shape.edge) announceShape();
    return;
  }
  redraw(at);
  const { moved, stroke, dot, from } = active;
  if (stroke) {
    active = null;
    if (moved) {
      stroke.push(view.toFlake(at));
      const result = cutStroke(state.design, stroke, view.scale, { flat: view.shows === 'triangle' });
      if (canWait(result)) {
        const next = draft.propose(result.cut, result.asked);
        ({ panel } = result);
        // A finger can wander off the drawing area, or under its buttons, where no dot could be taken.
        if (!draft.dotsOf(next).every(isClear)) panel = view.middlePanel(draft.shapeOf(next), panel);
        keep(next);
        // Which piece goes matters more than how the line was tidied.
        if (verdict.ok && result.notice && !verdict.splits) say(result.notice, { fine: true });
      } else {
        note = { text: result.message, stroke, spot: result.spot?.map((p) => toPanel(p, result.panel)) };
        judge(); // the waiting line is back, and may last have been judged with a dot elsewhere
      }
    }
  } else {
    // Off the dots, a tap adds the next line too.
    const open = waiting.line && !dot && draft.isOpen(waiting.line);
    if (moved || open) follow(moved ? at : from);
    const { line: next, panel: before } = active;
    active = null;
    if (next && isNew(next) && next.points.length > 1) keep(next);
    else {
      panel = before;
      judge();
    }
  }
  draw();
});

const interrupted = () => {
  if (!active) return;
  stop();
  note = null;
  atLimit = null;
  draw();
};
$('stage').addEventListener('pointercancel', interrupted);
// Any touch or key ends the last message. A second finger ends the stroke as well.
document.addEventListener('pointerdown', (event) => {
  if (byMouse !== (event.pointerType === 'mouse')) {
    byMouse = !byMouse;
    drawWords();
  }
  if (active && event.pointerId !== active.id) interrupted();
  forget();
}, true);
// A screen reader may press a button with neither. A click on the flake is only the end of a stroke, whose message stays.
document.addEventListener('click', (event) => {
  if (event.target.closest('button')) forget();
}, true);

function forget() {
  if (!note && !atLimit) return;
  note = null;
  atLimit = null;
  drawInk();
  drawWords();
}

// Safari does not always honor touch-action, so scrolling and zooming are refused here as well.
for (const type of ['touchstart', 'touchmove', 'gesturestart', 'contextmenu']) {
  $('stage').addEventListener(type, (event) => event.preventDefault(), { passive: false });
}

// ---- Keys ----

const ARROWS = { ArrowUp: [0, 1], ArrowDown: [0, -1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

/** Where the scissors point is on the flake. It stays put on the screen when the view turns. */
function scissors() {
  const [x, y] = view.toArea([0, 0]);
  return paperAt([x + point[0] * view.scale, y - point[1] * view.scale]);
}

function moveScissors(by) {
  const [x, y] = view.toArea([0, 0]);
  const { clientWidth, clientHeight } = $('area');
  const hold = (v, low, high) => Math.min(high, Math.max(low, v));
  point = [
    hold(point[0] + by[0], -x / view.scale, (clientWidth - x) / view.scale),
    hold(point[1] + by[1], (y - clientHeight) / view.scale, y / view.scale),
  ];
  point = asSeen(scissors()); // which the folds may have stopped
}

/** Where a place on the flake is, in mm right of its center and up. */
function asSeen(p) {
  const [[x, y], [cx, cy]] = [view.toArea(p), view.toArea([0, 0])];
  return [(x - cx) / view.scale, (cy - y) / view.scale];
}

/** Move the dot that has focus. It is moved from where the keys last took it, so that small steps can leave an edge. */
function moveDot(id, by) {
  const dot = dotsNow().find((one) => one.id === id);
  const followsOn = nudged?.id === id;
  const [x, y] = view.toArea(toPanel(followsOn ? nudged.p : dot.p, panel));
  const next = [x + by[0] * view.scale, y - by[1] * view.scale];
  const inCenter = view.shows === 'center';
  const target = paperAt(inCenter ? within(next) : next);
  const before = panel;
  if (dot.kind === 'middle') panel = draft.bendSide(waiting.line, panel, fromPanel(target, panel));
  const wanted = draft.hold(fromPanel(target, panel), on());
  const result = draft.move(waiting.line, dot, wanted, on());
  // A dot out of view would lose the focus, and an edge or a bend can take it there, so it stays where it was.
  if (inCenter && !inArea(view.toArea(toPanel(draft.dotsOf(result.line).find((one) => one.id === id).p, panel)))) {
    panel = before;
    return;
  }
  const changed = isNew(result.line);
  if (changed) keep(result.line, followsOn && nudged.stored);
  const { past } = waiting;
  // Back where the keys began, there is nothing to undo.
  const stored = (changed || Boolean(followsOn && nudged.stored)) && !draft.same(past.at(-1), waiting.line);
  if (changed && !stored) waiting = { ...waiting, past: past.slice(0, -1) };
  atLimit = result.atLimit ? 'as-tight' : null;
  nudged = { id, p: atLimit && dot.kind === 'middle' ? result.line.via[dot.index] : wanted, stored };
  draw();
}

/** Enter on the flake or a dot: place the next dot, or cut a line that is ready, as it is where its last dot was placed. */
function enter() {
  const old = waiting.line;
  if (old && !draft.isOpen(old)) {
    cutLine();
    return;
  }
  const switched = tool === 'free';
  if (switched) chooseTool('line');
  const p = scissors();
  if (!old) {
    panel = panelOf(p);
    keep(draft.begin(tool, fromPanel(p, panel), on()));
  } else {
    if (old.points.length < 2) {
      // The first line decides which side of a crease the whole line is on.
      const start = toPanel(old.points[0], panel);
      const side = draft.panelFor(start, p, on().reach);
      if (side !== panel) waiting = draft.amend(waiting, { ...draft.begin(tool, fromPanel(start, side), on()), panel: side });
      panel = side;
    }
    const next = draft.extend(waiting.line, fromPanel(p, panel), on());
    if (next) keep(next);
    else if (old.points.length > 1) {
      cutLine();
      return;
    }
    if (draft.isOpen(waiting.line)) done = { key: 'Enter', at: performance.now() }; // again at once, it is one press
  }
  if (switched) note = { text: 'Freehand needs a finger or a mouse, so this is now a Line.', fine: true };
  draw();
  if (tool === 'curve' && waiting.line.points.length > 1) dots.get('middle0')?.focus({ preventScroll: true });
}

/** Whether a key is only held down, or pressed twice like a double tap. Another key in between shows that it is meant. */
const isEcho = ({ key, repeat, timeStamp }) => repeat || (key === done.key && timeStamp - done.at < SECOND_TAP);

/** Keys for the waiting shape, or for its handle. Returns whether this was one. */
function shapeKey(key, by, onHandle) {
  const size = { '+': 1, '=': 1, '-': -1, ...(onHandle && { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }) }[key];
  if (key === 'Enter') cutOut();
  else if (size) changeSize(size);
  else if (!by) return false;
  else if (sheet.cut && by[0]) place(() => { sheet.cut = otherCrease(sheet.cut); });
  else if (sheet.cut) {
    sheet.cut = slide(sheet.cut, by[1]);
    judge();
    draw();
  }
  return true;
}

$('stage').addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || active) return;
  if (event.key === 'Enter' && isEcho(event)) {
    event.preventDefault();
    return;
  }
  const by = ARROWS[event.key]?.map((v) => v * (event.shiftKey ? 5 : 1));
  const [id] = [...dots].find(([, dot]) => dot === event.target) ?? [];
  $('stage').classList.add('keyed');
  if (sheet) {
    if (shapeKey(event.key, by, event.target === $('size'))) event.preventDefault();
    return;
  }
  if (by && id) moveDot(id, by);
  else if (by) {
    moveScissors(by);
    drawInk();
    drawWords();
  } else if (event.key === 'Enter') enter();
  else return;
  event.preventDefault();
});
// A screen reader moves the slider by steps of its own. Any counts as one of ours.
$('size').addEventListener('input', () => changeSize(Math.sign($('size').value - Math.round(sheet.cut.height))));
$('stage').addEventListener('focusin', (event) => {
  endTrace();
  // The scissors point and the key guide are for keys, so they stay away while someone uses a finger.
  if (event.target.matches(':focus-visible')) $('stage').classList.add('keyed');
  drawInk();
  drawWords();
});
$('stage').addEventListener('focusout', () => {
  drawInk();
  drawWords();
});

document.addEventListener('keydown', (event) => {
  if (event.key !== done.key) done = {};
  if (event.key !== 'Enter' || !event.repeat) forget();
}, true);
document.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (key === 'escape' && event.repeat) return;
  if (key === 'escape' && screenOpen()) {
    closeScreen();
    done = { key: event.key, at: performance.now() };
  } else if (isCovered()) return;
  else if (key === 'escape') {
    interrupted();
    if ((waiting.line || sheet) && !isEcho(event)) cancel();
  } else if ((event.ctrlKey || event.metaKey) && !event.altKey && (key === 'z' || (key === 'y' && !event.shiftKey))) {
    event.preventDefault();
    if (key === 'y' || event.shiftKey) redo();
    else undo();
  }
});

// ---- Controls ----

/** Buttons that cannot be used now stay focusable, so the keyboard never loses its place. */
const onPress = (id, action) => $(id).addEventListener('click', (event) => {
  if ($(id).getAttribute('aria-disabled') !== 'true') action(event);
});

/** Choose one of several buttons, by a press or with the arrow keys. */
function onChoice(id, choose, press = onPress) {
  press(id, (event) => {
    const button = event.target.closest('button');
    if (button) choose(button.value);
  });
  $(id).addEventListener('keydown', (event) => {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!by || !isArrow(event)) return;
    event.preventDefault();
    const all = [...$(id).children];
    const next = all.at((all.indexOf(event.target) + by) % all.length);
    choose(next.value);
    next.focus({ preventScroll: true });
  });
}

/** After the view changes, the dots go to the copy of the line nearest its middle. */
function lookAgain(change, words) {
  stop();
  change();
  if (waiting.line) moveTo(view.middlePanel(draft.shapeOf(waiting.line), panel));
  moveScissors([0, 0]);
  nudged = null;
  judge();
  draw();
  if (words) announce(words());
}

onPress('undo', undo);
onPress('redo', redo);
onPress('turn', () => lookAgain(view.turn, () => `${centered()}.`));
onPress('center', () => lookAgain(view.center, () => (view.shows === 'center' ? 'Center, closer view.' : 'Close-up.')));
onPress('small', () => lookAgain(view.swap, () => (view.shows === 'whole' ? 'Whole flake.' : 'Close-up.')));
onPress('fold', () => lookAgain(view.fold, () => (view.shows === 'triangle' ? 'Folded triangle.' : 'Open flake.')));
onNewPress('skip', skip);
onPress('cancel', cancel);
onPress('flip', flip);
$('cut').addEventListener('click', () => (sheet ? cutOut() : cutLine())); // even when it cannot cut, to repeat why
$('all-tools').innerHTML = Object.entries(TOOLS).map(([value, { label }]) => `<button type="button" role="radio" value="${value}">${label}</button>`).join('');
onChoice('all-tools', chooseTool);
$('tool').addEventListener('click', () => openMenu(
  $('tool'), 'Drawing tool', Object.entries(TOOLS).map(([value, { label, icon: picture }]) => ({ value, label, icon: picture })), tool, chooseTool,
));

$('sets').innerHTML = Object.keys(SETS).map((name) => `<button type="button" role="radio" value="${name}">${name}</button>`).join('');
showSet();
onNewPress('shapes', openSheet);
onNewPress('close-shapes', closeScreen);
onChoice('sets', chooseSet, onNewPress);
onChoice('shape', chooseShape, onNewPress);
onNewPress('cut-out', cutOut); // even when it cannot cut, to repeat why

/** Put an uncut flake in place of this one. */
function restart() {
  dropLine(); // a line taken back may still be waiting in Redo
  sheet = null;
  change(history.go(state, newDesign()));
  draw();
  $('stage').focus({ preventScroll: true });
  announce('New flake.');
  announceScale();
}
const finish = createFinish({ design: () => state.design, restart });
function unfold() {
  unfolded = state.design;
  finish.unfold();
}
onNewPress('unfold', unfold);
onNewPress('show-print', () => finish.print($('show-print')));

// ---- The title ----

/** Everything about the flake on the screen that `put` needs to bring it back. None of it is ever changed in place. */
function take() {
  return { state, waiting, panel, tool, sheet, set, wanted, point, quiet, fell, wide: view.wide, view: view.take() };
}

/** Put a flake on the screen just as it was taken. */
function put(saved) {
  stop();
  note = null;
  atLimit = null;
  nudged = null;
  tracing = false;
  ({ state, waiting, panel, tool, sheet, set, wanted, point, quiet, fell } = saved);
  view.put(saved.view);
  view.drawPaper(state.design);
  finish.outdated();
  scored = score(state.design.outline);
  showSet();
  if (saved.wide !== view.wide) lookAgain(() => {}); // the window has changed size since
  judge();
  draw();
}

/** Whether there is anything on the paper that the person would miss. */
const underWay = () => state.design.cuts.length > 0 || Boolean(sheet || (waiting.line && !isDemo(waiting.line)))
  || [state, waiting].some(({ past, future }) => past.length + future.length > 0);

/** Put the demo cut on fresh paper, as a line like any other, and show only what it needs. A flake that is under way is kept. */
function startDemo() {
  kept = underWay() ? take() : null;
  put({ ...START, waiting: { ...draft.NONE, line: { ...draft.propose({ points: DEMO_CUT }), panel: START.panel } }, quiet: true, wide: view.wide });
  announce('A first cut is ready.');
}

/** End a replay. Its paper is gone. */
function endReplay() {
  const flake = kept;
  kept = null;
  put(flake);
}
/** On a phone a waiting shape needs its sheet, also if it was left waiting on a computer. */
const showWaitingShape = () => { if (sheet && !view.wide && !screenOpen()) showSheet(); };

function backToFlake() {
  endReplay();
  $('stage').focus({ preventScroll: true });
  appeared({ byPress: true }); // Unfold, or Undo and Redo, are where the button was
  showWaitingShape();
  announce('Your flake is back.');
}
onNewPress('to-flake', backToFlake);

/** Open the designer as it was left, or the first time, with the demo. */
function openDesigner() {
  if (isFirstTime()) startDemo();
  showDesigner();
}
function playDemo() {
  isFirstTime(); // from now on it is not
  startDemo();
  showDesigner();
}

function showDesigner() {
  openScreen('app', $('name'), () => {
    interrupted();
    endTrace();
    if (kept) endReplay();
    const { cuts, outline } = state.design;
    title.show(cuts.length ? { outline, folded: view.shows === 'triangle' && state.design !== unfolded } : null);
  });
  title.leave();
  fitWindow();
  tracing = isDemo(waiting.line) && !CALM.matches;
  draw();
  showWaitingShape();
}

function endTrace() {
  if (!tracing) return;
  tracing = false;
  draw();
}
// After the drawing area has looked for a dot, so that the touch that shows the dots cannot take one.
for (const type of ['pointerdown', 'click']) $('app').addEventListener(type, endTrace);
document.addEventListener('keydown', () => { if (inDesigner()) endTrace(); });
CALM.addEventListener('change', () => {
  endTrace();
  view.stopStepping();
});
// Before anything else, so that what is pressed finds the close-up. A key that is still down from the cut is no new one.
for (const type of ['pointerdown', 'click', 'keydown']) {
  document.addEventListener(type, (event) => { if (type !== 'keydown' || !isEcho(event)) view.stopStepping(); }, true);
}

const title = createTitle(announce, openDesigner, playDemo);
onNewPress('play-design', openDesigner);
onNewPress('keep-going', openDesigner);
onNewPress('start-over', () => {
  restart();
  title.next();
  $('name').focus({ preventScroll: true });
});
onNewPress('home', () => {
  if (screenOpen()) closeScreen(); // the Shapes sheet
  closeScreen();
});

// ---- A phone or a computer ----

/** Take the shape that fits the window. What waits stays, with or without a sheet. */
function fitWindow() {
  // A page being printed has the size of the paper, not of the window. When that ends, this is called again. So it is when
  // the designer opens, because on the title a waiting shape could not open its sheet.
  if (COMPUTER.matches === view.wide || PRINTING.matches || !inDesigner()) return;
  stop();
  const focused = document.activeElement;
  const kept = sheet?.shape ? sheet : null;
  if (!view.wide && (sheet || !$('over').hidden)) closeScreen(); // the sheet or the tool menu
  $('app').classList.toggle('computer', COMPUTER.matches);
  $('shape-sheet').setAttribute('role', COMPUTER.matches ? 'group' : 'dialog');
  $('shape-sheet').hidden = !COMPUTER.matches;
  for (const id of ['close-shapes', 'cut-out']) $(id).hidden = COMPUTER.matches;
  sheet = kept;
  lookAgain(() => view.widen(COMPUTER.matches));
  if (kept && !view.wide) showSheet();
  // A button that is gone gives its focus to the flake.
  if (focused !== document.body && !focused.getClientRects().length) $('stage').focus({ preventScroll: true });
  else focused.focus({ preventScroll: true });
}
for (const query of [COMPUTER, PRINTING]) query.addEventListener('change', fitWindow);

addEventListener('beforeunload', (event) => {
  if (!(kept?.state ?? state).design.cuts.length) return;
  event.preventDefault();
  event.returnValue = true; // what older browsers look for
});

new ResizeObserver(() => {
  stop();
  view.place();
  draw();
}).observe($('area'));

// Faint fibres, drawn once, so the paper needs no picture file.
function paperGrain() {
  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) pixels.data.set([70, 95, 115, Math.random() * 20], i * 4);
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
view.drawPaper(state.design);
draw();
title.play();

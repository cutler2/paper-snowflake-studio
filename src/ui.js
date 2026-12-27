// The page: turns touch, mouse and keys into cuts and waiting lines, and says what is going on.
import { DIFFICULTIES, DOTS_APART } from './config.js';
import { atDifficulty } from './design.js';
import * as draft from './draft.js';
import { createFinish } from './finish.js';
import { VALLEY, dist, fromPanel, joinAt, toPanel } from './geometry.js';
import { ask, isOpen as somethingOpen, openMenu } from './menu.js';
import { message, newDesign } from './rules.js';
import { appeared, closeScreen, isOpen as screenOpen, onPress as onNewPress } from './screens.js';
import * as history from './state.js';
import { canWait, cutStroke, foldPoint, onPaper, panelOf } from './strokes.js';
import { createView } from './view.js';

const $ = (id) => document.getElementById(id);
const TAP = 6; // points a finger may move and still be tapping
const CLOSE = 1.5; // points between two places on a stroke that are worth telling apart
const TOUCH = { free: 16, line: 22, curve: 22 }; // how near a dot a finger has to be to take it
const PAUSE = 120; // ms a dot rests before the slow test for thin strips

const icon = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const TOOLS = {
  free: { label: 'Freehand', button: 'Draw', icon: icon('M3 15c3-9 6-9 9-3s6 6 9-3') },
  line: { label: 'Line', button: 'Line', icon: icon('M4 19L20 5') },
  curve: { label: 'Curve', button: 'Curve', icon: icon('M4 18C6 3 18 3 20 18') },
};
// One easy cut on the centered crease, and the same on the other one, to show how to start.
const START = [[44, 0], [58, 13], [74, 0]];
const START_TURNED = START.map(([x, y]) => [x * VALLEY[0] + y * VALLEY[1], x * VALLEY[1] - y * VALLEY[0]]);

let state = history.start('easy');
let tool = 'free';
let waiting = draft.NONE; // the line that is not cut yet, with its own steps. Each version keeps its `panel`
let panel = 0; // which panel the waiting line's dots are in
let verdict = null; // what `draft.judge` said about it
let atLimit = false; // a bend has just been stopped at its tightest
let active = null; // the finger or mouse button that is down
let note = null; // { text, fine, stroke, spot }: what was just said, and a refused stroke, until the next touch or key
let point = [0, 60]; // the scissors point: mm right of the flake's center and up, as seen
let fell = null; // which piece a screen reader was last told would fall away
// { id, p, stored }: which dot the arrow keys are moving, where they have taken it before it joins an edge, and
// whether that is an undo step yet.
let nudged = null;

const view = createView($('area'));

const limits = () => DIFFICULTIES[state.design.difficulty];
const on = () => ({ outline: state.design.outline, reach: onPaper(view.scale).reach, limits: limits() });
const line = () => active?.line ?? waiting.line;
const full = () => state.design.cuts.length >= limits().maxCuts;

// ---- Words ----

let speaking;
/** Put words in the message line. Saying the same again needs a gap, or a screen reader stays quiet. */
function showMessage(text, again) {
  clearTimeout(speaking);
  if (text === $('message').textContent && !again) return;
  $('message').textContent = again ? '' : text;
  if (again) speaking = setTimeout(() => { $('message').textContent = text; }, 40);
}
const say = (code, rest) => { note = { text: message(code, state.design.difficulty), ...rest }; };

let announcing;
/** For screen readers only. */
function announce(text) {
  clearTimeout(announcing);
  $('said').textContent = '';
  announcing = setTimeout(() => { $('said').textContent = text; }, 40);
}

function hint() {
  const now = line();
  if (active?.stroke) return 'Lift your finger to see the cut';
  if (!now && full()) return message('no-cuts-left', state.design.difficulty);
  if (now && verdict?.ok && verdict.splits && !active) return 'The blue part falls away. Flip it, or tap Cut';
  if (tool === 'free') return now ? 'Move the dots, draw it again, or tap Cut' : 'Draw from one fold line to the next';
  if (!now || (tool === 'curve' && now.points.length < 2)) return 'Drag from a fold line to start';
  if (tool === 'curve') return 'Pull the middle dot to bend it';
  return now.finished ? 'Move the dots, then tap Cut' : 'Drag on to add a corner, or to an edge to finish';
}

/** Why the waiting line cannot be cut, if it is not simply unfinished or still being made. */
const reason = () => (verdict && !verdict.ok && !verdict.waiting && !active?.making && !active?.stroke ? verdict.message : null);

function drawWords(again = false) {
  const text = note?.text ?? reason() ?? (atLimit ? message('as-tight', state.design.difficulty) : '');
  $('notes').classList.toggle('fine', note ? Boolean(note.fine) : !reason());
  showMessage(text, again);
  if ($('hint').textContent !== hint()) $('hint').textContent = hint();
  $('hint').hidden = Boolean(text);
}

// ---- Drawing ----

const dots = new Map(); // the dots on the page, by their ids
/** The dots of the waiting line that a finger or a key can take now. */
function dotsNow() {
  const now = line();
  if (!now || active?.stroke) return [];
  const all = draft.dotsOf(now);
  return now.tool === 'free' ? draft.thin(all, DOTS_APART / view.scale, active?.dot?.id ?? nudged?.id) : all;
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
  const wrong = note?.stroke;
  if (active?.stroke) view.drawInk({ line: active.moved ? active.stroke : null, kind: 'live' });
  else if (now) {
    view.drawInk({
      line: draft.shapeOf(now),
      fall: verdict?.removed,
      spot: note?.spot ?? (verdict?.spot && !verdict.waiting && !active ? verdict.spot.map((p) => toPanel(p, panel)) : null),
      wrong,
      kind: verdict?.ok ? 'live' : reason() ? 'waiting' : 'unfinished',
    });
  } else if (wrong) view.drawInk({ wrong, spot: note.spot, kind: 'refused' });
  else if (!state.design.cuts.length && !active) view.drawInk({ line: view.turned ? START_TURNED : START, kind: 'start' });
  else view.drawInk({});
  drawDots();
  const p = scissors();
  view.drawPoint($('stage').matches('.keyed:focus') ? view.toArea(p) : null, joinAt(foldPoint(p), state.design.outline).dist <= on().reach);
}

const enable = (id, yes) => $(id).setAttribute('aria-disabled', String(!yes));

function drawControls() {
  const count = `Cuts: ${state.design.cuts.length} of ${limits().maxCuts}`;
  if ($('count').textContent !== count) $('count').textContent = count; // or a screen reader repeats it
  $('level').textContent = limits().name;
  $('level').setAttribute('aria-label', `Difficulty: ${limits().name}`);
  $('tool').textContent = TOOLS[tool].button;
  $('tool').setAttribute('aria-label', `${TOOLS[tool].button}. Drawing tool: ${TOOLS[tool].label}`);
  enable('undo', waiting.past.length || state.past.length);
  enable('redo', waiting.future.length || state.future.length);
  enable('cut', verdict?.ok);
  // A button that goes away gives its focus back to the flake.
  const splits = Boolean(waiting.line && verdict?.splits);
  const showing = { unfold: !waiting.line, cancel: waiting.line, flip: splits, cut: waiting.line };
  if (showing.unfold && $('unfold').hidden) appeared();
  for (const [id, yes] of Object.entries(showing)) {
    if (!yes && document.activeElement === $(id)) $('stage').focus({ preventScroll: true });
    $(id).hidden = !yes;
  }
  enable('unfold', state.design.cuts.length);
  const falls = splits ? verdict.falls : null;
  if (falls && falls !== fell) announce(falls === 'center' ? 'The middle falls away.' : 'The outside falls away.');
  fell = falls;
  $('small').setAttribute('aria-label', view.whole ? 'Show close-up' : 'Show whole flake');
  $('turn').hidden = view.whole;
  $('turn').setAttribute('aria-label', `Turn. ${centered()}`);
}
const centered = () => `The fold line ${view.turned ? 'between two points' : 'to a point'} is in the center`;

/** Everything but the paper, which only changes with a cut, Undo or difficulty. */
function draw(again) {
  drawInk();
  drawWords(again);
  drawControls();
}

let frame = 0;
/** While a finger moves, draw once for each frame of the screen, however many touches arrive. */
function drawSoon() {
  frame ||= requestAnimationFrame(() => {
    frame = 0;
    if (active?.line) judge({ strength: false });
    drawInk();
    drawWords();
  });
}

// ---- Changing the design ----

function judge(options) {
  const now = line();
  verdict = now ? draft.judge(state.design, now, options) : null;
}

/** Move to another design. A waiting line stays, and is checked again. */
function change(next) {
  const { design } = state;
  state = next;
  if (state.design !== design) view.drawPaper(state.design);
  judge();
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
  atLimit = false;
  nudged = null;
}

function cutLine() {
  if (!waiting.line) return;
  judge();
  if (verdict.ok) {
    const { design } = verdict;
    dropLine();
    change(history.go(state, design));
    $('stage').focus({ preventScroll: true });
    draw();
    return;
  }
  // An unfinished line has only a hint until someone tries to cut it.
  note = { text: verdict.message };
  draw(true);
}

function cancel() {
  dropLine();
  if ($('stage').contains(document.activeElement) || document.activeElement === $('cancel')) $('stage').focus({ preventScroll: true });
  draw();
}

/** Take the other piece away instead. */
function flip() {
  nudged = null;
  keep({ ...waiting.line, falls: verdict.falls === 'center' ? 'outside' : 'center' });
  draw();
}

function stepTo(own, whole) {
  stop();
  nudged = null;
  atLimit = false;
  const [next, design] = [own(waiting), whole(state)];
  if (next.past.length !== waiting.past.length) {
    // Back to where this version was, or if the view has turned since, to the copy nearest the middle.
    waiting = next;
    if (next.line) moveTo(view.middlePanel(draft.shapeOf(next.line), next.line.panel));
    judge();
  } else if (design.past.length !== state.past.length) {
    if (!waiting.line) waiting = draft.NONE;
    change(design);
  }
  draw();
}
const undo = () => stepTo(draft.back, history.undo);
const redo = () => stepTo(draft.forward, history.redo);

function chooseTool(name) {
  if (name === tool) return;
  dropLine();
  tool = name;
  draw();
}

function chooseLevel(level) {
  const { design } = state;
  if (level === design.difficulty) return;
  const next = atDifficulty(design, level);
  const go = (to) => {
    change(history.relevel(state, to));
    draw();
  };
  if (next) {
    go(next);
    return;
  }
  const [from, to] = [design.difficulty, level].map((key) => DIFFICULTIES[key].name);
  ask({
    title: `This flake is too detailed for ${to}.`,
    no: `Keep ${from}`,
    yes: `Start a new ${to} flake`,
    note: `Undo brings your ${from} flake back.`,
  }, $('level'), () => go(newDesign(level)));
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
  return dist(near.at, at) <= TOUCH[waiting.line.tool] ? near : null;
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
  active = null;
  clearTimeout(resting);
  judge();
}

let resting;
function follow(at) {
  const { from, dot, again } = active;
  const p = view.toFlake(at);
  const old = again ? null : waiting.line;
  let next = old;
  atLimit = false;
  if (!old) {
    const start = view.toFlake(from);
    panel = draft.panelFor(start, p, on().reach);
    active.making = true;
    const first = draft.begin(tool, fromPanel(start, panel), on());
    next = draft.extend(first, fromPanel(p, panel), on()) ?? first;
  } else {
    // A dot keeps its distance from the finger, so that it can be held from beside and seen.
    const target = dot ? view.toFlake([0, 1].map((k) => dot.at[k] + at[k] - from[k])) : p;
    if (dot?.kind === 'middle') panel = draft.bendSide(old, panel, fromPanel(target, panel));
    const held = fromPanel(target, panel);
    if (draft.isOpen(old, on()) && (!dot || dot.kind === 'end' || old.points.length < 2)) {
      active.making = true;
      next = draft.extend(old, held, on()) ?? old;
    } else if (dot) ({ line: next, atLimit } = draft.move(old, dot, held, on()));
  }
  active.line = next;
  clearTimeout(resting);
  resting = setTimeout(() => {
    if (!active) return;
    judge({ quick: true });
    drawInk();
    drawWords();
  }, PAUSE);
}

/**
 * An end dot belongs on an edge, so a finger that takes one of Freehand's inland is drawing the line again,
 * from where it went down.
 */
function redraw(at) {
  const { dot, from, path } = active;
  if (!path || full()) return;
  const target = view.toFlake([0, 1].map((k) => dot.at[k] + at[k] - from[k]));
  if (draft.inland(dot.p, active.panel, target, state.design.outline) <= onPaper(view.scale).leave) return;
  clearTimeout(resting);
  ({ panel } = active);
  atLimit = false;
  Object.assign(active, { stroke: path, path: null, dot: null, line: null });
}

$('stage').addEventListener('pointerdown', (event) => {
  if (!event.isPrimary || event.button || active) return;
  $('stage').classList.remove('keyed');
  nudged = null;
  atLimit = false;
  const from = placeOf(event);
  const dot = dotAt(from);
  // A finished line can be drawn again, in place of the old one.
  const again = Boolean(waiting.line?.finished && !dot);
  if (full() && (again || !waiting.line)) {
    say('no-cuts-left');
    draw(true);
    return;
  }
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
  if (!active.stroke && active.moved) follow(placeOf(event));
  if (active.moved || active.stroke) drawSoon();
});

$('stage').addEventListener('pointerup', (event) => {
  if (event.pointerId !== active?.id) return;
  const at = placeOf(event);
  redraw(at);
  const { moved, stroke, dot, from } = active;
  if (stroke) {
    active = null;
    if (moved) {
      stroke.push(view.toFlake(at));
      const result = cutStroke(state.design, stroke, view.scale);
      if (canWait(result)) {
        const next = draft.propose(result.cut, result.asked);
        ({ panel } = result);
        // A finger can wander off the drawing area, or under its buttons, where no dot could be taken.
        if (!draft.dotsOf(next).every(isClear)) panel = view.middlePanel(draft.shapeOf(next), panel);
        keep(next);
        // Which piece goes matters more than how the line was tidied.
        if (verdict.ok && result.notice && !verdict.splits) say(result.notice, { fine: true });
      } else note = { text: result.message, stroke, spot: result.spot?.map((p) => toPanel(p, result.panel)) };
    }
  } else {
    // Off the dots, a tap adds the next line too.
    const open = waiting.line && !dot && draft.isOpen(waiting.line, on());
    if (moved || open) follow(moved ? at : from);
    clearTimeout(resting);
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
  atLimit = false;
  draw();
};
$('stage').addEventListener('pointercancel', interrupted);
// Any touch or key ends the last message. A second finger ends the stroke as well.
document.addEventListener('pointerdown', (event) => {
  if (active && event.pointerId !== active.id) interrupted();
  forget();
}, true);

function forget() {
  if (!note && !atLimit) return;
  note = null;
  atLimit = false;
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
  return view.toFlake([x + point[0] * view.scale, y - point[1] * view.scale]);
}

function moveScissors(by) {
  const [x, y] = view.toArea([0, 0]);
  const { clientWidth, clientHeight } = $('area');
  const hold = (v, low, high) => Math.min(high, Math.max(low, v));
  point = [
    hold(point[0] + by[0], -x / view.scale, (clientWidth - x) / view.scale),
    hold(point[1] + by[1], (y - clientHeight) / view.scale, y / view.scale),
  ];
}

/** Move the dot that has focus. It is moved from where the keys last took it, so that small steps can leave an edge. */
function moveDot(id, by) {
  const dot = dotsNow().find((one) => one.id === id);
  const followsOn = nudged?.id === id;
  const [x, y] = view.toArea(toPanel(followsOn ? nudged.p : dot.p, panel));
  const target = view.toFlake([x + by[0] * view.scale, y - by[1] * view.scale]);
  if (dot.kind === 'middle') panel = draft.bendSide(waiting.line, panel, fromPanel(target, panel));
  const wanted = draft.hold(fromPanel(target, panel), on());
  const result = draft.move(waiting.line, dot, wanted, on());
  const changed = isNew(result.line);
  if (changed) keep(result.line, followsOn && nudged.stored);
  const { past } = waiting;
  // Back where the keys began, there is nothing to undo.
  const stored = (changed || Boolean(followsOn && nudged.stored)) && !draft.same(past.at(-1), waiting.line);
  if (changed && !stored) waiting = { ...waiting, past: past.slice(0, -1) };
  ({ atLimit } = result);
  nudged = { id, p: atLimit && dot.kind === 'middle' ? result.line.via[dot.index] : wanted, stored };
  draw();
}

/** Enter on the flake or a dot: place the next dot, or cut a line that is ready. */
function enter() {
  const old = waiting.line;
  if (old && !draft.isOpen(old, on())) {
    cutLine();
    return;
  }
  if (full() && !old) {
    say('no-cuts-left');
    draw(true);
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
  }
  if (switched) note = { text: 'Freehand needs a finger or a mouse, so this is now a Line.', fine: true };
  draw();
  if (tool === 'curve' && waiting.line.points.length > 1) dots.get('middle0').focus({ preventScroll: true });
}

$('stage').addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.metaKey || event.altKey || active) return;
  const by = ARROWS[event.key]?.map((v) => v * (event.shiftKey ? 5 : 1));
  const [id] = [...dots].find(([, dot]) => dot === event.target) ?? [];
  $('stage').classList.add('keyed');
  if (by && id) moveDot(id, by);
  else if (by) {
    moveScissors(by);
    drawInk();
  } else if (event.key === 'Enter') enter();
  else return;
  event.preventDefault();
});
$('stage').addEventListener('focusin', (event) => {
  // The scissors point and the key guide are for keys, so they stay away while someone uses a finger.
  if (event.target.matches(':focus-visible')) $('stage').classList.add('keyed');
  drawInk();
});
$('stage').addEventListener('focusout', () => drawInk());

document.addEventListener('keydown', forget, true);
document.addEventListener('keydown', (event) => {
  if (somethingOpen()) return;
  const key = event.key.toLowerCase();
  if (screenOpen()) {
    if (key === 'escape') closeScreen();
    return;
  }
  if (key === 'escape') {
    interrupted();
    if (waiting.line) cancel();
  } else if ((event.ctrlKey || event.metaKey) && !event.altKey && (key === 'z' || (key === 'y' && !event.shiftKey))) {
    event.preventDefault();
    if (key === 'y' || event.shiftKey) redo();
    else undo();
  }
});

// ---- Controls ----

/** Buttons that cannot be used now stay focusable, so the keyboard never loses its place. */
const onPress = (id, action) => $(id).addEventListener('click', () => {
  if ($(id).getAttribute('aria-disabled') !== 'true') action();
});

/** After the view changes, the dots go to the copy of the line nearest its middle. */
function lookAgain(change, words) {
  stop();
  change();
  if (waiting.line) moveTo(view.middlePanel(draft.shapeOf(waiting.line), panel));
  moveScissors([0, 0]);
  nudged = null;
  judge();
  draw();
  announce(words());
}

onPress('undo', undo);
onPress('redo', redo);
onPress('turn', () => lookAgain(view.turn, () => `${centered()}.`));
onPress('small', () => lookAgain(view.toggleWhole, () => (view.whole ? 'Whole flake.' : 'Close-up.')));
onPress('cancel', cancel);
onPress('flip', flip);
$('cut').addEventListener('click', cutLine); // even when it cannot cut, to repeat why
$('tool').addEventListener('click', () => openMenu(
  $('tool'), 'Drawing tool', Object.entries(TOOLS).map(([value, { label, icon: picture }]) => ({ value, label, icon: picture })), tool, chooseTool,
));
$('level').addEventListener('click', () => openMenu(
  $('level'), 'Difficulty', Object.entries(DIFFICULTIES).map(([value, { name }]) => ({ value, label: name })), state.design.difficulty, chooseLevel,
));

const unfold = createFinish({
  design: () => state.design,
  restart() {
    dropLine(); // a line taken back may still be waiting in Redo
    change(history.go(state, newDesign(state.design.difficulty)));
    draw();
    $('stage').focus({ preventScroll: true });
    announce('New flake.');
  },
});
onNewPress('unfold', () => {
  if (state.design.cuts.length) {
    unfold();
    return;
  }
  say('no-cuts');
  draw(true);
});

addEventListener('beforeunload', (event) => {
  if (!state.design.cuts.length) return;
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

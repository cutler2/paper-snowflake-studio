// Where the flake is on the screen, and how it is drawn. Lengths on the flake are mm with y up; on the
// screen they are points with y down, measured in the drawing area.
//
// Two pictures show the same flake: the large one to draw on, and the small one in the corner. One shows
// the close-up while the other shows the whole. Each has two layers: the paper, redrawn only when it
// changes, and the ink over it, which follows the finger.
//
// Folded, the large picture is the triangle that is really cut, and the small one is empty, so that nothing on the
// page gives the flake away. The triangle lies in panel 0, where places on the flake and on the wedge are the same.
//
// On a computer there is room for the whole flake, upright, and the small picture is not shown.
import { LIMITS } from './config.js';
import { betweenFolds, freshOutline, hasHole, openEdges, pathData, toPanel, unfold } from './geometry.js';

const PANELS = 12;
const UPRIGHT = 75; // degrees the folded triangle is turned, so that its middle points up
const SMALL = 92; // the small picture is a circle this wide, 6 from the corner
const GAP = 6;
const CLEAR = 16; // points kept clear at the sides of the flake
const EDGE = 12; // and above and below it
const TURN_MS = 220;
const DEG = Math.PI / 180;

const spin = ([x, y], by) => {
  const [c, s] = [Math.cos(by * DEG), Math.sin(by * DEG)];
  return [x * c - y * s, x * s + y * c];
};

/** The small picture must not cover the whole flake, whichever way that is turned. */
function wholeFlake(width, height) {
  const r = SMALL / 2;
  const half = Math.cos(30 * DEG);
  for (let reach = Math.min(width - 2 * CLEAR, height - 2 * EDGE) / 2; ; reach--) {
    const y = EDGE + reach;
    const down = height - GAP - r - y;
    // How far left of the flake's middle the small picture has to be. Two sides of the flake face it.
    const across = [[0.5, half], [half, 0.5]].map(([along, by]) => (half * reach + r - by * down) / along);
    const x = Math.max(width / 2, GAP + r + Math.max(...across));
    if (x + reach + EDGE <= width || reach < 40) return { x, y, scale: reach / 100 };
  }
}

/** Where both pictures go in a drawing area of this size: the flake's centre, and points for each mm. */
export function arrange(width, height, whole) {
  const near = { x: width / 2, y: height - EDGE, scale: Math.min(width - 2 * CLEAR, height - 2 * EDGE) / 100 };
  return whole
    ? { main: wholeFlake(width, height), small: { x: SMALL / 2, y: SMALL - 11, scale: 0.7 } }
    : { main: near, small: { x: SMALL / 2, y: SMALL / 2, scale: 0.42 } };
}

/** The same for the whole flake alone, on a computer. */
export function arrangeWide(width, height) {
  const across = 2 * Math.cos(30 * DEG); // for each mm from the center to a point, which is up
  return { x: width / 2, y: height / 2, scale: Math.min((width - 2 * CLEAR) / across, (height - 2 * EDGE) / 2) / 100 };
}

/** The same for the folded triangle alone. It keeps its place and size when parts are cut off. */
export function arrangeFolded(width, height) {
  const [xs, ys] = [0, 1].map((k) => freshOutline().map(({ p }) => spin(p, UPRIGHT)[k]));
  const [left, right, top] = [Math.min(...xs), Math.max(...xs), Math.max(...ys)];
  const scale = Math.min((width - 2 * CLEAR) / (right - left), (height - 2 * EDGE) / top);
  return { x: width / 2 - (scale * (left + right)) / 2, y: height - EDGE, scale };
}

/** The place of one panel, as an SVG transform. */
const panelTransform = (panel) => `rotate(${-60 * Math.ceil(panel / 2)})${panel % 2 ? ' scale(1 -1)' : ''}`;
const creases = Array.from({ length: PANELS }, (_, i) => `M0 0L${100 * Math.cos(30 * i * DEG)} ${-100 * Math.sin(30 * i * DEG)}`).join('');
const facets = Array.from({ length: PANELS / 2 }, (_, k) => {
  const at = (a) => `${120 * Math.cos(a * DEG)} ${-120 * Math.sin(a * DEG)}`;
  return `M0 0L${at(60 * k)}L${at(60 * k + 30)}Z`;
}).join('');
const copies = (name) => Array.from({ length: PANELS }, (_, n) => `<path class="${name}" transform="${panelTransform(n)}"/>`).join('');

/** The open flake: `paper`, `clip` and `outline` get its path. Each needs an `id` of its own for the clip. */
export const flakeLayers = (id) => `<clipPath id="${id}"><path class="clip" clip-rule="evenodd"/></clipPath>
      <path class="paper" fill-rule="evenodd"/>
      <g clip-path="url(#${id})">
        <rect class="grain" x="-101" y="-101" width="202" height="202"/>
        <path class="facets" d="${facets}"/><circle class="keep"/><path class="creases" d="${creases}"/>
      </g>
      <path class="outline"/>`;

const layers = (id) => `
  <svg class="paper-layer" aria-hidden="true">
    <g class="low"><g class="spin"><path class="shade" fill-rule="evenodd"/></g></g>
    <g class="spin">${flakeLayers(`${id}-clip`)}</g>
    <path class="veil" fill-rule="evenodd"/>
  </svg>
  <svg class="ink-layer" aria-hidden="true">
    <g class="spin"><g>${copies('fall')}</g><g>${copies('line')}</g><path class="spot"/><path class="wrong"/></g>
    <path class="frame"/><path class="point"/>
  </svg>`;

function makePicture(root) {
  root.insertAdjacentHTML('afterbegin', layers(root.id));
  const one = (name) => root.querySelector(`.${name}`);
  const all = (name) => [...root.querySelectorAll(`.${name}`)];
  const [spins, falls, lines] = [all('spin'), all('fall'), all('line')];
  let [fallNow, lineNow] = ['', ''];
  return {
    place({ x, y, scale }, degrees, close) {
      for (const spin of spins) spin.style.transform = `translate(${x}px, ${y}px) rotate(${-degrees}deg) scale(${scale})`;
      const side = 3000;
      const out = side * Math.tan(30 * DEG);
      // Everything but the two panels in the middle is fainter.
      one('veil').setAttribute('d', close
        ? `M${x - side} ${y - side}h${2 * side}v${2 * side}h${-2 * side}ZM${x} ${y}L${x - out} ${y - side}H${x + out}Z` : '');
    },
    paper(d, centre, outline = d) {
      for (const name of ['shade', 'paper', 'clip']) one(name).setAttribute('d', d);
      one('outline').setAttribute('d', outline);
      one('keep').setAttribute('r', centre);
    },
    /** `line` and `fall` are repeated in the first `panels` panels. The others are drawn once, where they are. */
    ink({ line, fall, spot, wrong }, panels) {
      if (line !== lineNow) lines.slice(0, panels).forEach((path) => path.setAttribute('d', line));
      if (fall !== fallNow) falls.slice(0, panels).forEach((path) => path.setAttribute('d', fall));
      [fallNow, lineNow] = [fall, line];
      one('spot').setAttribute('d', spot);
      one('wrong').setAttribute('d', wrong);
    },
    over: (name, d) => one(name).setAttribute('d', d),
  };
}

/** The view of the flake in `area`, which holds #main and #small. `triangle` is the picture of it folded, for a computer. */
export function createView(area, triangle) {
  const main = makePicture(area.querySelector('#main'));
  const small = makePicture(area.querySelector('#small'));
  triangle.innerHTML = `<g transform="rotate(${-UPRIGHT})">${flakeLayers('triangle-clip')}</g>`;
  // `turned` and `whole` are the phone's, and are kept for it while the window is wide or the flake folded.
  let [turned, whole, folded, wide, at] = [false, false, false, false, null];
  let still;
  const isTurned = () => turned && !folded && !wide;
  const isWhole = () => (whole || wide) && !folded;

  /** How far the flake is turned anticlockwise from its point crease lying to the right. */
  const degrees = () => (folded ? UPRIGHT : isTurned() ? 60 : 90);

  function place() {
    const { clientWidth, clientHeight } = area;
    if (folded) {
      at = { main: arrangeFolded(clientWidth, clientHeight) };
      main.place(at.main, degrees(), false);
      return;
    }
    if (wide) {
      at = { main: arrangeWide(clientWidth, clientHeight) };
      main.place(at.main, degrees(), false);
      return;
    }
    at = arrange(clientWidth, clientHeight, whole);
    main.place(at.main, degrees(), !whole);
    small.place(at.small, degrees(), whole);
  }

  const view = {
    place,
    get folded() { return folded; },
    get wide() { return wide; },
    get turned() { return isTurned(); },
    get whole() { return isWhole(); },
    /** Points on the screen for each mm. */
    get scale() { return at.main.scale; },
    turn() {
      turned = !turned;
      area.classList.add('turning');
      clearTimeout(still);
      still = setTimeout(() => area.classList.remove('turning'), TURN_MS + 30);
      place();
    },
    toggleWhole() {
      whole = !whole;
      place();
    },
    /** Take the shape for a computer, or for a phone. */
    widen(yes) {
      wide = yes;
      area.classList.remove('turning');
      place();
    },
    /** Show the folded triangle instead of the flake, or the flake again as it was left. */
    fold(yes, design) {
      view.drawInk({}); // in every panel, before most of them are left alone
      folded = yes;
      area.classList.toggle('folded', folded);
      area.classList.remove('turning');
      place();
      view.drawPaper(design);
    },
    /** The nearest place where a dot can be. Beside the folded triangle there is no paper to fold onto it. */
    hold: (p) => (folded ? betweenFolds(p) : p),
    /** From the drawing area to the flake, and back. */
    toFlake: ([x, y]) => spin([(x - at.main.x) / at.main.scale, (at.main.y - y) / at.main.scale], -degrees()),
    toArea(p) {
      const [x, y] = spin(p, degrees());
      return [at.main.x + x * at.main.scale, at.main.y - y * at.main.scale];
    },
    /** The panel whose copy of these wedge places is nearest the middle of the view. `now` wins a tie. */
    middlePanel(places, now) {
      if (folded) return 0;
      if (isWhole()) return now; // all are equally near
      const off = (panel) => {
        const [x, y] = places.reduce((sum, p) => toPanel(p, panel).map((v, k) => sum[k] + v / places.length), [0, 0]);
        const [across, up] = spin([x, y], degrees());
        return Math.hypot(across, up - 50);
      };
      return Array.from({ length: PANELS }, (_, n) => n).reduce((best, n) => (off(n) < off(best) - 1e-6 ? n : best), now);
    },
    drawPaper({ outline }) {
      const wedge = pathData([outline.map((v) => v.p)]);
      const d = folded ? wedge : pathData(unfold(outline));
      const cutEdges = pathData(openEdges(outline), 0, false); // folds are dashed, so they have no outline
      const centre = hasHole(outline) ? 0 : LIMITS.centre;
      main.paper(d, centre, folded ? cutEdges : d);
      small.paper(folded ? '' : d, centre);
      for (const [name, path] of [['paper', wedge], ['clip', wedge], ['outline', cutEdges]]) {
        triangle.querySelector(`.${name}`).setAttribute('d', folded ? '' : path);
      }
    },
    /**
     * Draw what is not cut yet. `line` is on the wedge or the flake, `fall` is the paper that would fall
     * away, on the wedge. `spot` is an outline on the flake, and `wrong` a stroke on it that was refused.
     */
    drawInk({ line = null, fall = null, spot = null, wrong = null, kind = '' }) {
      const ink = {
        line: line ? pathData([line], 0, false) : '',
        fall: fall ? pathData([fall]) : '',
        spot: spot ? pathData([spot]) : '',
        wrong: wrong ? pathData([wrong], 0, false) : '',
      };
      main.ink(ink, folded ? 1 : PANELS);
      if (!folded) small.ink(ink, PANELS);
      area.dataset.ink = kind;
    },
    /** The frame round a waiting shape, tied to its handle by a short line, or null. */
    drawFrame(handle) {
      const { frame: [left, top, right, bottom], from, place } = handle ?? { frame: [] };
      main.over('frame', handle ? `M${left} ${top}H${right}V${bottom}H${left}ZM${from}L${place}` : '');
    },
    /** The scissors point, moved by the arrow keys, or null. `joined` is whether it is on an edge. */
    drawPoint(p, joined) {
      const [x, y] = p ?? [];
      const r = joined ? 7 : 4;
      main.over('point', p ? `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0M${x - 15} ${y}h7m16 0h7M${x} ${y - 15}v7m0 16v7` : '');
    },
  };
  place();
  return view;
}

// Where the flake is on the screen, and how it is drawn. Lengths on the flake are mm with y up; on the
// screen they are points with y down, measured in the drawing area.
//
// Two pictures show the same flake: the large one to draw on, and the small one in the corner. One shows
// the close-up while the other shows the whole. Each has two layers: the paper, redrawn only when it
// changes, and the ink over it, which follows the finger.
import { DIFFICULTIES } from './config.js';
import { hasHole, pathData, toPanel, unfold } from './geometry.js';

const PANELS = 12;
const SMALL = 92; // the small picture is a circle this wide, 6 from the corner
const GAP = 6;
const CLEAR = 16; // points kept clear at the sides of the flake
const EDGE = 12; // and above and below it
const TURN_MS = 220;
const DEG = Math.PI / 180;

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

/** The place of one panel, as an SVG transform. */
const panelTransform = (panel) => `rotate(${-60 * Math.ceil(panel / 2)})${panel % 2 ? ' scale(1 -1)' : ''}`;
const creases = Array.from({ length: PANELS }, (_, i) => `M0 0L${100 * Math.cos(30 * i * DEG)} ${-100 * Math.sin(30 * i * DEG)}`).join('');
const facets = Array.from({ length: PANELS / 2 }, (_, k) => {
  const at = (a) => `${120 * Math.cos(a * DEG)} ${-120 * Math.sin(a * DEG)}`;
  return `M0 0L${at(60 * k)}L${at(60 * k + 30)}Z`;
}).join('');
const copies = (name) => Array.from({ length: PANELS }, (_, n) => `<path class="${name}" transform="${panelTransform(n)}"/>`).join('');

/** The open flake: `paper` and `outline` get its path. */
export const FLAKE = `<path class="paper" fill-rule="evenodd"/>
      <g clip-path="url(#flake-clip)">
        <rect class="grain" x="-101" y="-101" width="202" height="202"/>
        <path class="facets" d="${facets}"/><circle class="keep"/><path class="creases" d="${creases}"/>
      </g>
      <path class="outline"/>`;

const PICTURE = `
  <svg class="paper-layer" aria-hidden="true">
    <g class="low"><g class="spin"><path class="shade" fill-rule="evenodd"/></g></g>
    <g class="spin">${FLAKE}</g>
    <path class="veil" fill-rule="evenodd"/>
  </svg>
  <svg class="ink-layer" aria-hidden="true">
    <g class="spin"><g>${copies('fall')}</g><g>${copies('line')}</g><path class="spot"/><path class="wrong"/></g>
    <path class="point"/>
  </svg>`;

function makePicture(root) {
  root.insertAdjacentHTML('afterbegin', PICTURE);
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
    paper(d, centre) {
      for (const name of ['shade', 'paper', 'outline']) one(name).setAttribute('d', d);
      one('keep').setAttribute('r', centre);
    },
    /** `line` and `fall` are repeated in every panel. The others are drawn once, where they are. */
    ink({ line, fall, spot, wrong }) {
      if (line !== lineNow) lines.forEach((path) => path.setAttribute('d', line));
      if (fall !== fallNow) falls.forEach((path) => path.setAttribute('d', fall));
      [fallNow, lineNow] = [fall, line];
      one('spot').setAttribute('d', spot);
      one('wrong').setAttribute('d', wrong);
    },
    point: (d) => one('point').setAttribute('d', d),
  };
}

/** The view of the flake in `area`, which holds #main and #small. */
export function createView(area) {
  const main = makePicture(area.querySelector('#main'));
  const small = makePicture(area.querySelector('#small'));
  let [turned, whole, at] = [false, false, null];
  let still;

  /** How far the flake is turned anticlockwise from its point crease lying to the right. */
  const degrees = () => (turned ? 60 : 90);
  const spin = ([x, y], by) => {
    const [c, s] = [Math.cos(by * DEG), Math.sin(by * DEG)];
    return [x * c - y * s, x * s + y * c];
  };

  function place() {
    const { clientWidth, clientHeight } = area;
    at = arrange(clientWidth, clientHeight, whole);
    main.place(at.main, degrees(), !whole);
    small.place(at.small, degrees(), whole);
  }

  const view = {
    place,
    get turned() { return turned; },
    get whole() { return whole; },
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
    /** From the drawing area to the flake, and back. */
    toFlake: ([x, y]) => spin([(x - at.main.x) / at.main.scale, (at.main.y - y) / at.main.scale], -degrees()),
    toArea(p) {
      const [x, y] = spin(p, degrees());
      return [at.main.x + x * at.main.scale, at.main.y - y * at.main.scale];
    },
    /** The panel whose copy of these wedge places is nearest the middle of the view. `now` wins a tie. */
    middlePanel(places, now) {
      if (whole) return now; // all are equally near
      const off = (panel) => {
        const [x, y] = places.reduce((sum, p) => toPanel(p, panel).map((v, k) => sum[k] + v / places.length), [0, 0]);
        const [across, up] = spin([x, y], degrees());
        return Math.hypot(across, up - 50);
      };
      return Array.from({ length: PANELS }, (_, n) => n).reduce((best, n) => (off(n) < off(best) - 1e-6 ? n : best), now);
    },
    drawPaper({ outline, difficulty }) {
      const d = pathData(unfold(outline));
      document.getElementById('flake-clip-path').setAttribute('d', d);
      for (const picture of [main, small]) picture.paper(d, hasHole(outline) ? 0 : DIFFICULTIES[difficulty].centre);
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
      for (const picture of [main, small]) picture.ink(ink);
      area.dataset.ink = kind;
    },
    /** The scissors point, moved by the arrow keys, or null. `joined` is whether it is on an edge. */
    drawPoint(p, joined) {
      const [x, y] = p ?? [];
      const r = joined ? 7 : 4;
      main.point(p ? `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0M${x - 15} ${y}h7m16 0h7M${x} ${y - 15}v7m0 16v7` : '');
    },
  };
  place();
  return view;
}

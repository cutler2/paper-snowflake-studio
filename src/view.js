// Where the flake is on the screen, and how it is drawn. Lengths on the flake are mm with y up; on the
// screen they are points with y down, measured in the drawing area.
//
// On a phone the picture is the whole flake, its close-up, which is the two panels at the top, or Center. That is the
// close-up at twice the size, with the middle of the flake raised off the bottom. Folded, it is the triangle that is really
// cut. The triangle lies in panel 0, where places on the flake and on the wedge are the same. On a computer it is always
// the whole flake. In the close-up and Center a small whole flake stands in a corner. Each has two layers: the paper, redrawn only when it changes, and the ink over it, which follows the finger.
import { LIMITS } from './config.js';
import { betweenFolds, freshOutline, hasHole, pathData, toPanel, unfold } from './geometry.js';

const PANELS = 12;
const UPRIGHT = 75; // degrees the folded triangle is turned, so that its middle points up
const CLEAR = 16; // points kept clear at the sides of the flake
const EDGE = 12; // and above and below it
const LOW = 4; // and below the close-up, where only the middle of the flake is
const CORNER = { most: 72, least: 48, in: 2, clear: 7 }; // points across the round buttons in the corners, from the sides, and to the paper, for half a dot
const LESS = 0.97; // how much smaller the close-up may be to make room for them
const FINGER = 2.5; // points for each mm, below which it is not made smaller for that
const CENTER = 17; // mm round the center that all show in Center, 2 points clear of the bottom
const TURN_MS = 220;
const DEG = Math.PI / 180;

const spin = ([x, y], by) => {
  const [c, s] = [Math.cos(by * DEG), Math.sin(by * DEG)];
  return [x * c - y * s, x * s + y * c];
};

/** How large the round buttons in the corners can be beside the two panels of a close-up, which reach furthest out when it is rotated. */
function cornerBeside({ x, y, scale }) {
  const [px, py] = [x - 50 * scale, y - 100 * scale * Math.cos(30 * DEG)]; // the outer end of the panel on the left
  for (let size = CORNER.most; size > CORNER.least; size--) {
    const c = CORNER.in + size / 2;
    if (Math.hypot(Math.max(0, px - c), py - c) >= size / 2 + CORNER.clear) return size;
  }
  return CORNER.least;
}
/** Where the picture goes in a drawing area of this size: the flake's centre, and points for each mm. This is the close-up. */
export function arrangeClose(width, height) {
  const at = { x: width / 2, y: height - LOW, scale: Math.min(width - 2 * CLEAR, height - 2 * EDGE) / 100 };
  return cornerBeside(at) < CORNER.most ? { ...at, scale: Math.max(LESS * at.scale, Math.min(at.scale, FINGER)) } : at;
}
/** The round buttons in the corners, in the close-up and Center: how far across they are, and where, as { place, r }. */
export function cornersOf(width, height) {
  const size = cornerBeside(arrangeClose(width, height));
  const c = CORNER.in + size / 2;
  return { size, covers: [c, width - c].map((x) => ({ place: [x, c], r: size / 2 })) };
}

/** The close-up at twice the size. */
export function arrangeCenter(width, height) {
  const scale = 2 * arrangeClose(width, height).scale;
  return { x: width / 2, y: height - 2 - CENTER * scale, scale };
}

/** The same for the whole flake, as large as fits. */
export function arrangeWhole(width, height) {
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
/** The fold lines of the open flake, and every other panel of it, as paths. */
export const creases = Array.from({ length: PANELS }, (_, i) => `M0 0L${100 * Math.cos(30 * i * DEG)} ${-100 * Math.sin(30 * i * DEG)}`).join('');
export const facets = Array.from({ length: PANELS / 2 }, (_, k) => {
  const at = (a) => `${120 * Math.cos(a * DEG)} ${-120 * Math.sin(a * DEG)}`;
  return `M0 0L${at(60 * k)}L${at(60 * k + 30)}Z`;
}).join('');
const copies = (name) => Array.from({ length: PANELS }, (_, n) => `<path class="${name}" transform="${panelTransform(n)}"/>`).join('');

const UNCUT = pathData([freshOutline().map(({ p }) => p)]);
/** Draw the folded triangle in an SVG, pointing up. Dots along the uncut triangle lie under what is left. */
export function drawTriangle(svg, outline) {
  const wedge = pathData([outline.map(({ p }) => p)]);
  svg.innerHTML = `<g class="wedge" transform="rotate(${-UPRIGHT})"><path class="uncut" d="${UNCUT}"/><path class="paper" d="${wedge}"/><path class="outline" d="${wedge}"/></g>`;
}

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
    <g class="spin"><path class="uncut"/>${flakeLayers(`${id}-clip`)}</g>
    <path class="veil" fill-rule="evenodd"/><path class="here"/>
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
    paper(d, centre, uncut = '') {
      for (const name of ['shade', 'paper', 'clip', 'outline']) one(name).setAttribute('d', d);
      one('uncut').setAttribute('d', uncut);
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
  let wide = false; // a computer
  let phone = 'whole'; // what a phone shows: 'whole', 'close', 'center' or 'triangle'
  let turned = false; // which counts only in the close-up and Center
  let [design, at, still] = [];
  const shows = () => (wide ? 'whole' : phone);
  const isNear = () => ['close', 'center'].includes(shows());
  const isTurned = () => turned && isNear();

  /** How far the flake is turned anticlockwise from its point crease lying to the right. */
  const degrees = () => (shows() === 'triangle' ? UPRIGHT : isTurned() ? 60 : 90);

  function place() {
    const size = [area.clientWidth, area.clientHeight];
    const now = shows();
    at = { whole: arrangeWhole, close: arrangeClose, center: arrangeCenter, triangle: arrangeFolded }[now](...size);
    main.place(at, degrees(), now === 'close');
    if (isNear()) placeSmall(...size);
    area.classList.toggle('triangle', now === 'triangle');
  }

  /** The whole flake in the corner, turned as the large one is, with the part that is in view marked. */
  function placeSmall(width, height) {
    const { size } = cornersOf(width, height);
    area.style.setProperty('--corner', `${size}px`);
    const [c, scale] = [size / 2, (size / 2 - 4) / 100];
    const close = shows() === 'close';
    small.place({ x: c, y: c, scale }, degrees(), close);
    const seen = [[0, 0], ...(turned ? [[100, 60], [100, 120]] : [[100 * Math.cos(30 * DEG), 60], [100, 90], [100 * Math.cos(30 * DEG), 120]])
      .map(([r, a]) => [r * Math.cos(a * DEG), r * Math.sin(a * DEG)])].map(([x, y]) => `${c + x * scale} ${c - y * scale}`);
    const r = (Math.min(width / 2, at.y) / at.scale) * scale;
    small.over('here', close ? `M${seen.join('L')}Z` : `M${c - r} ${c}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`);
  }

  /** Change what is shown. The paper is drawn anew, because it may be folded now, or open. */
  function show(change) {
    view.drawInk({}); // in every panel, before most of them may be left alone
    change();
    area.classList.remove('turning');
    place();
    view.drawPaper(design);
  }
  /** The same flake is about to be seen turned, or nearer. */
  function move() {
    area.classList.add('turning');
    clearTimeout(still);
    still = setTimeout(() => area.classList.remove('turning'), TURN_MS + 30);
  }
  const view = {
    place,
    /** What the large picture shows: the 'close' up of two panels, the 'center', the 'whole' flake, or the folded 'triangle'. */
    get shows() { return shows(); },
    get wide() { return wide; },
    /** Whether that is the close-up or Center. */
    get near() { return isNear(); },
    get turned() { return isTurned(); },
    /** Points on the screen for each mm. */
    get scale() { return at.scale; },
    /** What lies over the paper, as { place, r }. */
    get covers() { return isNear() ? cornersOf(area.clientWidth, area.clientHeight).covers : []; },
    rotate() {
      turned = !turned;
      move();
      place();
    },
    /** Go to the close-up, to Center or to the whole flake. */
    look(to) {
      if (phone === 'triangle') {
        show(() => { phone = to; });
        return;
      }
      phone = to;
      move();
      place();
    },
    /** A new flake begins whole. */
    reset() {
      show(() => { [phone, turned] = ['whole', false]; });
    },
    /** Fold the paper, or open it again. */
    fold() {
      show(() => { phone = phone === 'triangle' ? 'whole' : 'triangle'; });
    },
    /** Take the shape for a computer, or for a phone. */
    widen(yes) {
      show(() => {
        wide = yes;
        if (yes) phone = { center: 'close', triangle: 'whole' }[phone] ?? phone;
      });
    },
    /** The nearest place where a dot can be. Beside the folded triangle there is no paper to fold onto it. */
    hold: (p) => (shows() === 'triangle' ? betweenFolds(p) : p),
    /** From the drawing area to the flake, and back. */
    toFlake: ([x, y]) => spin([(x - at.x) / at.scale, (at.y - y) / at.scale], -degrees()),
    toArea(p) {
      const [x, y] = spin(p, degrees());
      return [at.x + x * at.scale, at.y - y * at.scale];
    },
    /**
     * The panel whose copy of these wedge places is nearest the middle of the view. `now` wins a tie. With `fits`, only
     * panels that pass it count when zoomed, and it is null if none does.
     */
    middlePanel(places, now, fits = () => true) {
      if (shows() === 'triangle') return 0;
      if (shows() === 'whole') return now; // all are equally near
      const off = (panel) => {
        const [x, y] = places.reduce((sum, p) => toPanel(p, panel).map((v, k) => sum[k] + v / places.length), [0, 0]);
        const [across, up] = spin([x, y], degrees());
        return Math.hypot(at.x + across * at.scale - area.clientWidth / 2, at.y - up * at.scale - area.clientHeight / 2);
      };
      return [now, ...Array.from({ length: PANELS }, (_, n) => n)].filter(fits).reduce((best, n) => (best === null || off(n) < off(best) - 1e-6 ? n : best), null);
    },
    drawPaper(now) {
      design = now;
      const { outline } = design;
      const folded = shows() === 'triangle';
      const wedge = pathData([outline.map((v) => v.p)]);
      const open = pathData(unfold(outline));
      const centre = hasHole(outline) ? 0 : LIMITS.centre;
      // A tint on the folded paper looked like a part cut away.
      if (folded) main.paper(wedge, 0, UNCUT);
      else main.paper(open, centre);
      small.paper(open, centre);
      drawTriangle(triangle, outline);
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
      main.ink(ink, shows() === 'triangle' ? 1 : PANELS);
      small.ink(ink, PANELS);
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

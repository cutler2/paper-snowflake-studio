// The printed page as one SVG in mm, with the centre of the flake at (0, 0). Greys only.
import { SQUARE } from './config.js';
import { openEdges, pathData, unfold } from './geometry.js';

// The flake's points lie towards two corners of the square, so line A runs corner to corner.
export const SHEET_TURN = 45;
const HALF = SQUARE / 2;
const FULL = { width: 184, height: 247, top: -156 };

const polar = (r, degrees) => [r * Math.cos((degrees * Math.PI) / 180), r * Math.sin((degrees * Math.PI) / 180)];
const n = (v) => String(Math.round(v * 100) / 100 || 0);
const path = (points, closed = true) => pathData([points], 0, closed);
const square = [[-HALF, -HALF], [HALF, -HALF], [HALF, HALF], [-HALF, HALF]];

const rotate = ([x, y], degrees) => {
  const [c, s] = polar(1, degrees);
  return [x * c - y * s, x * s + y * c];
};

/** Evenly spaced slanting lines across everything between `loops` (even-odd), as path data. */
function hatch(loops, gap, slant = 45) {
  const sides = loops.flatMap((loop) => {
    const turned = loop.map((p) => rotate(p, -slant));
    return turned.map((p, i) => [p, turned[(i + 1) % turned.length]]);
  });
  const ys = sides.map(([p]) => p[1]);
  let d = '';
  for (let y = Math.min(...ys) + gap / 2; y < Math.max(...ys); y += gap) {
    const xs = sides
      .filter(([a, b]) => a[1] > y !== b[1] > y)
      .map(([a, b]) => a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]))
      .sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) d += path([rotate([xs[i], y], slant), rotate([xs[i + 1], y], slant)], false);
  }
  return d;
}

const text = (x, y, lines, attrs = '') =>
  `<text x="${n(x)}" y="${n(y)}" ${attrs}>${lines.map((l, i) => `<tspan x="${n(x)}" dy="${i ? 4 : 0}">${l}</tspan>`).join('')}</text>`;

// ---- The square ----

function foldLines() {
  let out = '';
  let labels = '';
  for (let i = 0; i < 6; i++) {
    const letter = 'ACBCBC'[i];
    const degrees = SHEET_TURN + 30 * i;
    const [c, s] = polar(1, degrees);
    const reach = HALF / Math.max(Math.abs(c), Math.abs(s));
    const end = polar(reach - 0.8, degrees);
    out += `<path data-role="fold" d="${path([end, end.map((v) => -v)], false)}"/>`;
    for (const flip of [1, -1]) {
      let at;
      if (letter !== 'B') {
        at = polar(flip * (i === 0 ? 108 : i === 3 ? 100 : 85.6), degrees);
      } else {
        // The flake's point nearly touches the edge here, so the letter sits beside its line.
        const e = polar(flip * reach, degrees);
        const onTop = Math.abs(e[1]) > Math.abs(e[0]);
        const inward = onTop ? [0, -Math.sign(e[1])] : [-Math.sign(e[0]), 0];
        const along = onTop ? [Math.sign(e[0]), 0] : [0, Math.sign(e[1])];
        at = [0, 1].map((k) => e[k] + along[k] * 8.8 + inward[k] * 4.8);
        const tip = [0, 1].map((k) => e[k] + inward[k] * 1.7);
        labels += `<path d="${path([at, tip], false)}" stroke="#333" stroke-width=".3"/>`;
      }
      labels += `<circle cx="${n(at[0])}" cy="${n(-at[1])}" r="2.9" fill="#fff" stroke="#333" stroke-width=".3"/>`
        + `<text data-role="fold-letter" x="${n(at[0])}" y="${n(-at[1] + 1.35)}" text-anchor="middle" font-size="3.9" font-weight="700">${letter}</text>`;
    }
  }
  return `<g fill="none" stroke="#444" stroke-width=".3" stroke-dasharray="2.4 1.6">${out}</g><g>${labels}</g>`;
}

function pattern(loops) {
  const cuts = pathData(loops);
  return `<path data-role="waste" fill="#eee" fill-rule="evenodd" d="${path(square)}${cuts}"/>`
    + `<path data-role="hatch" fill="none" stroke="#bbb" stroke-width=".2" d="${hatch([square, ...loops], 2.6)}"/>`
    + foldLines()
    + `<path data-role="cut" fill="none" stroke="#000" stroke-width=".5" stroke-linejoin="round" d="${cuts}"/>`
    + `<path data-role="square" fill="none" stroke="#000" stroke-width=".9" d="${path(square)}"/>`
    + '<circle r="1.1"/>';
}

// ---- The six drawings. Each uses the paper's true folded shape, in mm, then scaled down. ----
// Grey hatching means "falls away", as on the square. An arrow shows what a fold moves.

const corner = SQUARE / Math.SQRT2; // centre to corner
const third = HALF / Math.cos((15 * Math.PI) / 180); // centre to the edge along a line B
const [C, R, A, L] = [[0, 0], [corner, 0], [0, corner], [-corner, 0]];
const [r60, l120] = [polar(third, 60), polar(third, 120)];
const [far120, far60] = [polar(corner, 120), polar(corner, 60)];
// Where the two uneven ends of the folded packet cross, on its middle line once it leans.
const notch = [0, corner / Math.SQRT2 / Math.cos(Math.PI / 6)];

// `data-stage` and `data-art` say what each drawing claims to show, so that tests can hold it to real paper.
const stage = (name, x, art) => `<g data-stage="${name}" transform="translate(${x} 0)">${art}</g>`;
const paper = (points) => `<path data-art="paper" d="${path(points)}" fill="#fff" class="line"/>`;
const crease = (points, letter) => `<path data-art="crease" data-letter="${letter}" d="${path(points, false)}" class="line crease"/>`;
const ghost = (points) => `<path d="${path(points, false)}" class="line ghost"/>`;
const dot = '<circle r="3.4"/>';
const label = ([x, y], letter, k) =>
  `<circle cx="${n(x)}" cy="${n(-y)}" r="${n(2.1 / k)}" fill="#fff" class="line"/><text x="${n(x)}" y="${n(-y + 1.12 / k)}" text-anchor="middle" font-size="${n(3.2 / k)}" font-weight="700">${letter}</text>`;

/** A curved arrow from a to b. `bend` pushes the middle sideways; `behind` draws it dashed. */
function arrow(a, b, bend, k, behind = false) {
  const m = [(a[0] + b[0]) / 2 - (b[1] - a[1]) * bend, (a[1] + b[1]) / 2 + (b[0] - a[0]) * bend];
  const [dx, dy] = [b[0] - m[0], b[1] - m[1]];
  const len = Math.hypot(dx, dy);
  const [ux, uy] = [dx / len, dy / len];
  const head = 2.6 / k;
  const base = [b[0] - ux * head, b[1] - uy * head];
  const wing = (s) => [base[0] - s * uy * head * 0.45, base[1] + s * ux * head * 0.45];
  return `<path d="M${n(a[0])} ${n(-a[1])}Q${n(m[0])} ${n(-m[1])} ${n(base[0])} ${n(-base[1])}" class="arrow${behind ? ' behind' : ''}"/>`
    + `<path d="${path([b, wing(1), wing(-1)])}"/>`;
}

const scissors = (x, y, turn, k) =>
  `<g transform="translate(${n(x)} ${n(-y)}) rotate(${turn}) scale(${n(1 / k)})" fill="none" stroke="#000" stroke-width=".45" stroke-linecap="round">`
  + '<path d="M0 0L-5.4 2.6M0 1.4L-5.4 -1.6"/><circle cx="-6.8" cy="3.2" r="1.45"/><circle cx="-6.8" cy="-2.2" r="1.45"/></g>';

function drawings(outline, loops) {
  const wedge = outline.map((v) => v.p);
  // The folded packet, top layer last, turned so that it leans the same way as the wedge on screen.
  const lean = (points, by = 75) => points.map((p) => rotate(p, by));
  const packet = [[C, r60, [0, third]], [C, [0, third], far60], [C, r60, A]].map((f) => lean(f, 15));
  // Its outline: the two uneven ends' far corners, and the notch between them.
  const packetOutline = [C, packet[1][2], notch, packet[2][2]];
  const printed = (degrees) => `<path data-art="printed" d="${pathData(loops, degrees)}" class="line faint"/>`;
  return [
    { // Cut out the square
      width: 25, k: 0.13, y: 0, lines: ['Cut out the', 'square.'],
      art: (k) => stage('flat', 0, paper(square) + printed(0) + dot + scissors(20, HALF, 0, k)),
    },
    { // Fold 1. The square is turned to put line A level, and its pattern turns with it.
      width: 29, k: 0.106, y: 0, lines: ['Printed side out,', 'fold corner to', 'corner on line A.'],
      art: (k) => stage('flat', 0, paper([L, A, R, [0, -corner]]) + printed(-SHEET_TURN) + crease([L, R], 'A') + dot
        + label([-108, 0], 'A', k) + arrow([20, -88], [20, 88], -0.45, k, true)),
    },
    { // Fold 2, in two moves
      width: 54, k: 0.1, y: 62, lines: ['Long edge at the bottom.', 'Fold the right third over on line B,', 'then the left third on top.'],
      art: (k) => stage('triangle', -136, paper([L, R, A]) + crease([C, r60], 'B') + crease([C, l120], 'B')
        + dot + label(polar(third + 24, 60), 'B', k) + arrow([84, 16], [-16, 72], 0.3, k))
        + stage('right third over', 136, ghost([C, R, r60]) + paper([L, C, r60, A]) + paper([C, r60, far120]) + crease([C, l120], 'B')
        + dot + label(polar(third - 8, 137), 'B', k) + arrow([-84, 16], [16, 72], -0.3, k)),
    },
    { // Fold 3
      width: 25, k: 0.19, y: 63, lines: ['Fold in half', 'along line C.'],
      art: (k) => stage('both thirds over', 0, paper([C, r60, A, l120]) + paper([C, r60, far120]) + paper([C, l120, far60])
        + crease([C, [0, third]], 'C') + dot + label([0, 46], 'C', k) + arrow([-26, 66], [28, 66], 0.3, k)),
    },
    { // Cut
      width: 28, k: 0.2, y: 63, lines: ['Cut solid lines in', 'any order, through', 'all layers. Shaded', 'parts fall away.'],
      art: (k) => stage('wedge', -13, packet.map(paper).join('')
        + `<path d="${path(packetOutline)}${path(lean(wedge))}" fill="#e4e4e4" fill-rule="evenodd"/><path d="${hatch([packetOutline, lean(wedge)], 6)}" class="line hatch"/>`
        + `<path d="${path(packetOutline)}${path(packet[2])}" fill="none" class="line"/>`
        + openEdges(outline).map((l) => `<path data-art="printed" d="${path(lean(l), false)}" class="line heavy"/>`).join('')
        + dot + scissors(...rotate([86, -4], 75), 195, k)),
    },
    { // Unfold
      width: 23, k: 0.125, y: 0, lines: ['Unfold gently.', 'The blank', 'side is the', 'good side.'],
      art: () => stage('flat', 0, `<path data-art="printed" d="${pathData(loops, SHEET_TURN)}" fill="#fff" fill-rule="evenodd" class="line"/>`),
    },
  ];
}

function steps(outline, loops) {
  let x = -FULL.width / 2;
  return drawings(outline, loops).map(({ width, k, lines, art, y }, i) => {
    const centre = x + width / 2;
    x += width;
    return `<g data-role="step">${text(centre, -145.5, [`Step ${i + 1}`], 'text-anchor="middle" font-weight="700"')}`
      + `<g transform="translate(${n(centre)} ${n(-128 + y * k)}) scale(${k})" class="art" style="--w:${n(0.3 / k)}px">${art(k)}</g>`
      + `${text(centre, -107.5, lines, 'text-anchor="middle" data-role="caption"')}</g>`;
  }).join('');
}

const STYLE = '#sheet .art .line{stroke:#000;stroke-width:var(--w);stroke-linejoin:round}'
  + '#sheet .art .ghost{fill:none;stroke:#777;stroke-dasharray:calc(var(--w)*4) calc(var(--w)*3)}'
  + '#sheet .art .crease{fill:none;stroke-dasharray:calc(var(--w)*5) calc(var(--w)*3)}'
  + '#sheet .art .faint{fill:none;stroke:#999;stroke-width:calc(var(--w)*.6)}'
  + '#sheet .art .hatch{fill:none;stroke:#888;stroke-width:calc(var(--w)*.6)}'
  + '#sheet .art .heavy{fill:none;stroke-width:calc(var(--w)*1.7)}'
  + '#sheet .art .arrow{fill:none;stroke:#000;stroke-width:calc(var(--w)*1.8)}'
  + '#sheet .art .behind{stroke-dasharray:calc(var(--w)*6) calc(var(--w)*3)}';

export function sheetSvg(outline) {
  const loops = unfold(outline).map((loop) => loop.map((p) => rotate(p, SHEET_TURN)));
  const { width, height, top } = FULL;
  return `<svg id="sheet" xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="${-width / 2} ${top} ${width} ${height}"`
    + ' font-family="Helvetica, Arial, sans-serif" font-size="3.3" fill="#000">'
    + `<style>${STYLE}</style>`
    + text(-HALF, -152.4, ['Print at 100%'], 'font-weight="700" font-size="3.9"')
    + text(-HALF + 32, -152.4, ['Fold first, cut last.'], 'font-weight="700" font-size="3.9"')
    + text(HALF, -152.4, ['12 layers are thick: a grown-up may need to help cut.'], 'text-anchor="end"')
    + steps(outline, loops) + pattern(loops) + '</svg>';
}

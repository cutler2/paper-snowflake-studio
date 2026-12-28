// The printed page as one SVG in mm, with the centre of the flake at (0, 0). Greys only.
//
// The whole sheet is folded, so the steps are printed around the flake, on what gets chopped off.
// Each one sits where it still faces the person when it is needed: see "The new fold" in plan.md.
import { RADIUS } from './config.js';
import { openEdges, pathData, turn, unfold } from './geometry.js';

export const SHEET_TURN = 90; // two of the flake's points lie on the sheet's long centre line
// Fits inside a 13 margin on both Letter and A4, and stays centred on either.
const PAGE = { width: 184, height: 253 };
const LINES_END = 121; // fold lines stop short of the notes along the top

const polar = (r, degrees) => [r * Math.cos((degrees * Math.PI) / 180), r * Math.sin((degrees * Math.PI) / 180)];
const n = (v) => String(Math.round(v * 100) / 100 || 0);
const path = (points, closed = true) => pathData([points], 0, closed);
const HEXAGON = Array.from({ length: 6 }, (_, k) => polar(RADIUS, SHEET_TURN + 60 * k));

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
    for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > 0.05) d += path([rotate([xs[i], y], slant), rotate([xs[i + 1], y], slant)], false);
  }
  return d;
}

/** Lines of type 9.4 pt high. `y` is up, like every other position here. */
const text = (x, y, lines, attrs = '') =>
  `<text x="${n(x)}" y="${n(-y)}" ${attrs}>${lines.map((l, i) => `<tspan x="${n(x)}" dy="${i ? 3.9 : 0}">${l}</tspan>`).join('')}</text>`;

// ---- The flake ----

function foldLines() {
  let out = '';
  let labels = '';
  for (let i = 0; i < 6; i++) {
    const letter = 'ACCBCC'[i];
    const degrees = 30 * i;
    const [c, s] = polar(1, degrees);
    const end = polar(Math.min(PAGE.width / 2 / Math.abs(c), LINES_END / Math.abs(s)), degrees);
    out += `<path data-role="fold" d="${path([end, end.map((v) => -v)], false)}"/>`;
    for (const flip of [1, -1]) {
      // Just outside the flake, so that every letter is chopped off. The flake's point nearly touches
      // the margin on the shallow lines C, so the letter sits beside those.
      const shallow = i === 1 || i === 5;
      const [x, y] = shallow ? [flip * Math.sign(c) * 88.9, flip * 57.2] : polar(flip * [89.5, 0, 91.5, 104.5, 91.5][i], degrees);
      const r = i ? 2.8 : 2.4;
      if (shallow) labels += `<path d="${path([[x, y], [x, Math.sign(y) * 52]], false)}" stroke="#333" stroke-width=".3"/>`;
      labels += `<circle cx="${n(x)}" cy="${n(-y)}" r="${r}" fill="#fff" stroke="#333" stroke-width=".3"/>`
        + `<text data-role="fold-letter" x="${n(x)}" y="${n(-y + 1.35)}" text-anchor="middle" font-size="3.8" font-weight="700">${letter}</text>`;
    }
  }
  return `<g fill="none" stroke="#444" stroke-width=".3" stroke-dasharray="2.4 1.6">${out}</g><g>${labels}</g>`;
}

function pattern(loops) {
  const cuts = pathData(loops);
  return `<path data-role="waste" fill="#e6e6e6" fill-rule="evenodd" d="${path(HEXAGON)}${cuts}"/>`
    + `<path data-role="hatch" fill="none" stroke="#bbb" stroke-width=".2" d="${hatch([HEXAGON, ...loops], 2.6)}"/>`
    + foldLines()
    + `<path data-role="cut" fill="none" stroke="#000" stroke-width=".5" stroke-linejoin="round" d="${cuts}"/>`
    + '<circle r="1.1"/>';
}

// ---- The step drawings. Each uses a Letter sheet's true folded shape, in mm, then scaled down. ----
// They are drawn the way the paper lies in the hand, right after the step before. Grey hatching
// means "falls away", as on the flake. A part that moves has no fill, only its fold line and arrow.

export const [W, H] = [215.9 / 2, 279.4 / 2];
const C = [0, 0];
const mirror = (p, degrees) => rotate([rotate(p, -degrees)[0], -rotate(p, -degrees)[1]], degrees);
// In the bottom left quarter, line A is at 180 degrees, the lines C at 210 and 240, and line B at 270.
export const shallow = [-W, -W * Math.tan(Math.PI / 6)]; // where the lines C meet the paper's edge
export const steep = [-H * Math.tan(Math.PI / 6), -H];
const topThird = [C, shallow, mirror([-W, 0], 210)]; // as it lies after folding over
const rightThird = [C, steep, mirror([0, -H], 240)];
const middleThird = [C, shallow, [-W, -H], steep];
const UP = 45; // turns the cone's point to the top
/** The three layers of the cone with its point at the top, the lowest first. */
export const CONE = [middleThird, topThird, rightThird].map((points) => points.map((p) => rotate(p, UP)));
/** How far the folded flake is turned to lie in that cone. */
export const IN_CONE = -105;
// The cone's outline. The right third's edge, on top, crosses the sheet's side at `notch`.
const side = rightThird[2];
const notch = [-W, side[1] + ((-W - side[0]) * (steep[1] - side[1])) / (steep[0] - side[0])];
const coneOutline = [C, side, notch, [-W, -H], steep].map((p) => rotate(p, UP));

// `data-stage` and `data-art` say what each drawing claims to show, so that tests can hold it to real paper.
const stage = (name, x, art) => `<g data-stage="${name}" transform="translate(${x} 0)">${art}</g>`;
const paper = (points) => `<path data-art="paper" d="${path(points)}" fill="#fff" class="line"/>`;
const crease = (points, letter) => `<path data-art="crease" data-letter="${letter}" d="${path(points, false)}" class="line crease"/>`;
const ghost = (points) => `<path d="${path(points, false)}" class="line ghost"/>`;
const printed = (lines, look, closed = false) => `<path data-art="printed" d="${pathData(lines, 0, closed)}" class="line ${look}"/>`;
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

/** The cut lines printed between two directions on the sheet, section by section. */
function linesBetween(outline, from, to) {
  const lines = [];
  for (let k = 0; k < 6; k++) {
    for (const flip of [false, true]) {
      const middle = (SHEET_TURN + 60 * k + (flip ? -15 : 15) + 360) % 360;
      if (middle > from && middle < to) lines.push(...openEdges(outline).map((l) => l.map((p) => rotate(turn(p, k, flip), SHEET_TURN))));
    }
  }
  return lines;
}

/** The six steps. `at` places the drawing's dot on the page and `k` scales it. */
function steps(outline, loops) {
  // The cone as the person holds it: the wedge between the lines C, with its point at the top.
  // In front lies the part of the page beside line B, so the point edge is on the left.
  const cone = (points) => points.map((p) => rotate(p, IN_CONE));
  const lines = openEdges(outline).map(cone);
  const chop = lines.find((l) => l[0][0] < 0 && l.at(-1)[0] > 0); // the one line right across
  const chopped = [C, ...chop];
  const toCut = lines.length > 1 ? ['Cut the other solid lines.', 'Shaded parts fall away.', 'Then unfold gently. The'] : ['No more lines to cut.', 'Unfold gently. The'];
  const kept = cone(outline.map((v) => v.p));
  // Step 5 is read on the back of the cone, where left and right change places.
  const back = (shapes) => shapes.map((points) => points.map(([x, y]) => [-x, y]));
  const waste = (ks, gap) => `<path d="${pathData(ks)}" fill="#ddd" fill-rule="evenodd"/><path d="${hatch(ks, gap)}" class="line hatch"/>`;
  const art = (at, k, body) => `<g transform="translate(${n(at[0])} ${n(-at[1])}) scale(${k})" class="art" style="--w:${n(0.3 / k)}px">${body}</g>`;
  const title = (x, y, i, words) => `<text x="${n(x)}" y="${n(-y)}" font-weight="700" font-size="4"><tspan font-size="5.6">${i}</tspan> ${words}</text>`;
  const step = (i, stands, body) => `<g data-role="step" data-step="${i}" data-stands="${stands}">${body}</g>`;
  const caption = (x, y, lines, attrs = '') => text(x, y, lines, `data-role="caption" ${attrs}`);

  return step(1, 'flat', title(-50, 112, 1, 'Fold in half')
      + caption(-50, 106, ['Keep the printing on the', 'outside. Fold the top half', 'behind, on line A.', 'Step 2 stays in front.'])
      + art([-75, 89], 0.14, stage('flat', 0, paper([[-W, -H], [W, -H], [W, H], [-W, H]]) + printed(loops, 'faint', true) + crease([[-W, 0], [W, 0]], 'A')
        + dot + label([-W + 18, 0], 'A', 0.14) + arrow([30, 118], [30, -118], 0.4, 0.14, true))))
    + step(2, 'half front', title(-91, -68, 2, 'Fold again')
      + caption(-91, -99, ['Fold the right half', 'behind, on line B.', 'Step 3 stays', 'in front.'])
      + art([-75, -72.5], 0.145, stage('half', 0, paper([[-W, 0], [-W, -H], [W, -H], [W, 0]]) + printed(linesBetween(outline, 180, 360), 'faint') + crease([C, [0, -H]], 'B')
        + dot + label([0, -120], 'B', 0.145) + arrow([88, -60], [-88, -60], -0.3, 0.145, true))))
    + step(3, 'quarter front', title(-62, -112.9, 3, 'Fold in thirds')
      + caption(-62, -117.7, ['Fold the top third down,', 'then the right third over it,', 'both on lines C. Step 4 ends up on top.'])
      + art([-28, -86], 0.155, stage('quarter', 0, paper([C, [-W, 0], [-W, -H], [0, -H]]) + printed(linesBetween(outline, 180, 270), 'faint') + crease([C, shallow], 'C') + crease([C, steep], 'C')
        + dot + label([-W - 16, shallow[1] - 5], 'C', 0.155) + arrow([-88, -12], [-62, -98], 0.3, 0.155)))
      + art([-6.5, -97.6], 0.15, stage('top third over', 0, ghost([C, [-W, 0], shallow]) + paper([...middleThird, [0, -H]]) + paper(topThird) + printed(linesBetween(outline, 210, 270), 'faint') + crease([C, steep], 'C')
        + dot + label([steep[0] - 3, -H - 15], 'C', 0.15) + arrow([-12, -112], [-88, -88], -0.3, 0.15))))
    + step(4, 'cone front', title(5, -107, 4, 'Chop')
      + caption(5, -113, ['First read step 5, on', 'the back. Then cut off', 'the wide end along the', 'outer solid line.'])
      + art([45, -86], 0.18, stage('cone', 0, CONE.map(paper).join('')
        + waste([coneOutline, chopped], 6) + `<path d="${path(coneOutline)}" fill="none" class="line"/>`
        + printed(lines, 'dark') + `<path d="${path(chop, false)}" class="line heavy"/>` + dot + scissors(-22, -95.5, -15, 0.18))))
    + step(5, 'cone back', title(58, -72, 5, 'Cut')
      + caption(91, -78, [...toCut, 'blank side is the', 'good side.'], 'text-anchor="end"')
      + art([82, -100], 0.245, stage('chopped, from the back', 0, paper(...back([chopped])) + (lines.length > 1 ? waste(back([chopped, kept]), 5) : '') + printed(back(lines), 'dark') + dot)))
    + step(6, 'flat', title(8, 112, 6, 'Unfold gently')
      + caption(8, 106, ['The blank side is', 'the good side.'])
      + art([74, 88], 0.16, stage('flat', 0, `<path data-art="printed" d="${pathData(loops)}" fill="#fff" fill-rule="evenodd" class="line"/>`)));
}

const STYLE = '#sheet .art .line{stroke:#000;stroke-width:var(--w);stroke-linejoin:round}'
  + '#sheet .art .ghost{fill:none;stroke:#777;stroke-dasharray:calc(var(--w)*4) calc(var(--w)*3)}'
  + '#sheet .art .crease{fill:none;stroke-dasharray:calc(var(--w)*5) calc(var(--w)*3)}'
  + '#sheet .art .faint{fill:none;stroke:#999;stroke-width:calc(var(--w)*.6)}'
  + '#sheet .art .hatch{fill:none;stroke:#888;stroke-width:calc(var(--w)*.6)}'
  + '#sheet .art .heavy{fill:none;stroke-width:calc(var(--w)*2.2)}'
  + '#sheet .art .dark{fill:none}'
  + '#sheet .art .arrow{fill:none;stroke:#000;stroke-width:calc(var(--w)*1.8)}'
  + '#sheet .art .behind{stroke-dasharray:calc(var(--w)*6) calc(var(--w)*3)}';

/** The page as SVG text. Without `steps` it is the pattern alone, with everything else where it was. */
export function sheetSvg(outline, { steps: withSteps = true } = {}) {
  const loops = unfold(outline).map((loop) => loop.map((p) => rotate(p, SHEET_TURN)));
  const { width, height } = PAGE;
  return `<svg id="sheet" xmlns="http://www.w3.org/2000/svg" width="${width}mm" height="${height}mm" viewBox="${-width / 2} ${-height / 2} ${width} ${height}"`
    + ' font-family="Helvetica, Arial, sans-serif" font-size="3.3" fill="#000">'
    + `<style>${STYLE}</style>`
    + text(-width / 2, 123, ['Print at 100%, on one side. Fold on the lines, then cut.'], 'font-weight="700"')
    + text(width / 2, 123, ['12 layers are thick: a grown-up may need to help cut.'], 'text-anchor="end"')
    + pattern(loops) + (withSteps ? steps(outline, loops) : '') + '</svg>';
}

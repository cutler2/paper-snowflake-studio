// The pictures on the title and on How it works. The paper in them has the true shape of a Letter sheet as it is folded.
import { freshOutline, pathData, turn, unfold } from './geometry.js';
import { CONE, H, IN_CONE, W, shallow, steep } from './sheet.js';
import { flakeLayers } from './view.js';

/** One blade with its handle, pointing left from the pivot. The other is its mirror image. */
export const BLADE = `<path class="steel" d="M-47 .4C-33 -4.6 -14 -6.4 3 -4.2L6 1.5C-12 1.5 -30 1.2 -47 .4Z"/>
  <path class="grip" d="M-3 -3.6C6 -4 13 1.5 20 5.5"/><ellipse class="grip" cx="31" cy="10.5" rx="12.5" ry="7.5" transform="rotate(14 31 10.5)"/>`;

/** An open flake, a point at the top. `id` is for its clip. */
const openFlake = (id) => `<g transform="rotate(-90)">${flakeLayers(id)}</g>`;
function fill(svg, outline) {
  const d = pathData(unfold(outline));
  for (const name of ['paper', 'clip', 'outline']) for (const path of svg.querySelectorAll(`.${name}`)) path.setAttribute('d', d);
}
/** Draw an open flake in an SVG. */
export function drawOpen(svg, outline, id) {
  svg.innerHTML = openFlake(id);
  fill(svg, outline);
}

const at = (x, y, scale, body) => `<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;
const piece = (points, look = '') => `<path class="piece ${look}" d="${pathData([points])}"/>`;
const fold = (...lines) => `<path class="fold" d="${pathData(lines, 0, false)}"/>`;
const next = (x) => `<path class="next" d="M${x} 50h7m-3.5 -3.5l3.5 3.5l-3.5 3.5"/>`;
const blade = (turn, flip) => `<g transform="translate(88 42) rotate(${turn}) scale(.85 ${0.85 * flip})">${BLADE}</g>`;

/** Draw the five steps in these SVGs, for the folded flake with this outline. Each is 150 by 100. */
export function drawSteps(svgs, outline) {
  const C = [0, 0];
  const wedge = pathData([outline.map(({ p }) => p)], IN_CONE);
  const whole = pathData([freshOutline().map(({ p }) => p)], IN_CONE);
  const pattern = `<path class="pattern" transform="rotate(-90)" d="${pathData(unfold(outline))}"/>`;
  const sheet = piece([[-W, -H], [W, -H], [W, H], [-W, H]]);
  const cone = CONE.map((points, i) => piece(points, i % 2 ? 'tint' : '')).join('');
  const half = [[84.5, 26.8], [61, 9], [34.6, 20]]; // of a notch, from the edge to the fold line in its middle
  const notch = [...half, ...half.slice(0, 2).reverse().map((p) => turn(p, 1, true))];
  const notches = [0, 1, 2, 3, 4, 5].map((k) => notch.map((p) => turn(p, k)));
  const last = notches.pop();
  const notched = [0, 1, 2, 3, 4, 5].flatMap((k) => [turn([100, 0], k), ...(notches[k] ?? [])]);
  const drawings = [
    // Paper with five of its six notches cut, and the last being drawn. What will fall away is tinted, as in the designer.
    `<rect class="dark" x="40" y="1" width="70" height="98" rx="9"/><rect class="glass" x="45" y="7" width="60" height="86" rx="4"/>
      ${at(75, 50, 0.31, `<path class="piece" d="${pathData([notched], 90)}"/><path class="gone" d="${pathData([last], 90)}"/>`)}
      <path class="drawn" transform="translate(75 50) scale(.31)" d="${pathData([last], 90, false)}"/>
      <g transform="translate(93.500 29.700) rotate(-24)"><path class="wood" d="M0 0L11 -5.500V5.500Z"/><path class="pencil" d="M11 -5.500H50V5.500H11Z"/><path class="dark" d="M0 0L4 -2V2Z"/></g>`,
    // The sheet comes out of the printer.
    `${at(75, 32, 0.22, sheet)}<rect class="printer" x="24" y="14" width="102" height="34" rx="7"/><rect class="dark" x="44" y="35" width="62" height="5" rx="2.5"/>
      <svg x="0" y="37.5" width="150" height="64" viewBox="0 37.5 150 64">${at(75, 67, 0.22, sheet + pattern)}</svg>`,
    // In half, in half again, and then the corner in thirds.
    at(33, 50, 0.29, sheet + pattern + fold([[-W, 0], [W, 0]], [[0, -H], [0, H]])) + next(69)
      + at(111, 30, 0.29, piece([C, [-W, 0], [-W, -H], [0, -H]]) + fold([C, shallow], [C, steep])) + next(114)
      + at(137, 25, 0.29, cone),
    // The wide end falls off.
    `<clipPath id="wide-end"><path d="M-99 116.200L99 63.100V200H-99Z"/></clipPath>
      ${at(65, 9, 0.5, `<g clip-path="url(#wide-end)">${cone}</g>`)}${blade(-26, -1)}
      ${at(62, 1, 0.5, `<path class="piece" d="${whole}"/><path class="pattern" d="${wedge}"/>`)}${blade(-4, 1)}<circle class="pivot" cx="88" cy="42" r="1.5"/>`,
    at(17, 27, 0.46, `<path class="piece" d="${wedge}"/>`) + next(39) + at(101, 50, 0.48, openFlake('open-clip')),
  ];
  svgs.forEach((svg, i) => {
    svg.innerHTML = drawings[i];
    fill(svg, outline);
  });
}

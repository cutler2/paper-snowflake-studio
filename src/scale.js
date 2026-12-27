// How hard the flake is to cut, as a bar with four labels and the number of cuts. It only shows. It is no control.
import { SCORE } from './config.js';

const $ = (id) => document.getElementById(id);
const countOf = (cuts) => `${cuts} ${cuts === 1 ? 'cut' : 'cuts'}`;

/** A score in words, such as "Medium, 3 cuts". */
export const inWords = ({ label, cuts }) => (cuts ? `${label}, ${countOf(cuts)}` : 'No cuts yet');

$('labels').innerHTML = SCORE.labels.map(({ name }) => `<span>${name}</span>`).join('');

/** Show the score now and, if a cut is waiting that can be made, the score it would give. */
export function drawScale(now, after) {
  const { label, fill } = after ?? now;
  const change = fill - now.fill;
  $('full').style.width = `${100 * Math.min(fill, now.fill)}%`;
  $('change').style.left = $('full').style.width;
  $('change').style.width = `${100 * Math.abs(change)}%`;
  $('change').className = change > 0 ? 'adds' : 'goes';
  $('change').hidden = !change;
  for (const one of $('labels').children) one.classList.toggle('now', one.textContent === label);
  $('count').textContent = countOf(now.cuts);
  const words = inWords(now) + (after ? `. This cut would ${label === now.label ? 'keep' : 'make'} it ${label}.` : '');
  if ($('scale-words').textContent !== words) $('scale-words').textContent = words;
}

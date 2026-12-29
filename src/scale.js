// How hard the flake is to cut, as a bar with four labels and the number of cuts. It only shows. It is no control.
import { SCORE } from './config.js';

const $ = (id) => document.getElementById(id);
const countOf = (cuts) => `${cuts} ${cuts === 1 ? 'cut' : 'cuts'}`;

/** A score in words, such as "Medium, 3 cuts". */
export const inWords = ({ label, cuts }) => (cuts ? `${label}, ${countOf(cuts)}` : 'No cuts yet');

$('labels').innerHTML = SCORE.labels.map(({ name }) => `<span>${name}</span>`).join('');

/** Show a score. */
export function drawScale(score) {
  $('full').style.width = `${100 * score.fill}%`;
  for (const one of $('labels').children) one.classList.toggle('now', one.textContent === score.label);
  $('count').textContent = countOf(score.cuts);
  $('scale-words').textContent = inWords(score);
}

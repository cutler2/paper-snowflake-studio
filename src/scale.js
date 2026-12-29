// How hard the flake is to cut, as a bar with four labels. The designer has a slim one and the finish screen a full one. It only shows. It is no control.
import { SCORE } from './config.js';

/** A number of cuts in words, such as "3 cuts". */
export const countOf = (cuts) => `${cuts} ${cuts === 1 ? 'cut' : 'cuts'}`;

/** A score in words, such as "Medium, 3 cuts". */
export const inWords = ({ label, cuts }) => (cuts ? `${label}, ${countOf(cuts)}` : 'No cuts yet');

/**
 * Draw the scale in an element that is there for it. Returns what shows the score as it is and, if a cut is waiting that can
 * be made, the score it would give.
 */
export function createScale(place) {
  place.innerHTML = `<div class="meter" aria-hidden="true"><div class="bar"><i class="full"></i><i class="change" hidden></i></div>
    <div class="labels">${SCORE.labels.map(({ name }) => `<span>${name}</span>`).join('')}</div></div><p class="words unseen"></p>`;
  const [full, change, labels, words] = ['.full', '.change', '.labels', '.words'].map((name) => place.querySelector(name));
  return (now, after = null) => {
    const { label, fill } = after ?? now;
    const more = fill - now.fill;
    full.style.width = `${100 * Math.min(fill, now.fill)}%`;
    change.style.left = full.style.width;
    change.style.width = `${100 * Math.abs(more)}%`;
    change.className = `change ${more > 0 ? 'adds' : 'goes'}`;
    change.hidden = !more;
    for (const one of labels.children) one.classList.toggle('now', one.textContent === label);
    const text = inWords(now) + (after ? `. This cut would ${label === now.label ? 'keep' : 'make'} it ${label}.` : '');
    if (words.textContent !== text) words.textContent = text;
  };
}

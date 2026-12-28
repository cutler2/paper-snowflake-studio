// The menu that opens over the page, beside its button. The page behind cannot be used meanwhile.
import { closeScreen, isArrow, openScreen } from './screens.js';

const $ = (id) => document.getElementById(id);

/** `items` are { value, label, icon }. `choose` gets the value picked. */
export function openMenu(button, name, items, current, choose) {
  const over = $('over');
  const box = button.getBoundingClientRect();
  const below = box.top < innerHeight / 2;
  over.innerHTML = `<div class="menu" role="menu" aria-label="${name}" style="left:${box.left}px;${below ? `top:${box.bottom + 4}px` : `bottom:${innerHeight - box.top + 4}px`}">`
    + items.map(({ value, label, icon }) =>
      `<button type="button" role="menuitemradio" tabindex="-1" aria-checked="${value === current}" value="${value}">${icon}${label}</button>`).join('')
    + '</div>';
  // On a phone on its side there may not be room for all of it below the button.
  const menu = over.firstChild;
  over.hidden = false;
  menu.style.translate = `0 ${Math.min(0, innerHeight - 4 - menu.getBoundingClientRect().bottom)}px`;
  button.setAttribute('aria-expanded', 'true');
  openScreen('over', button, () => {
    over.innerHTML = '';
    button.setAttribute('aria-expanded', 'false');
  });
  const choices = [...over.querySelectorAll('button')];
  // On the click, not the touch before it, so that the rest of the tap lands on nothing.
  over.onclick = (event) => {
    const choice = event.target.closest('button');
    if (!choice && event.target !== over) return;
    closeScreen();
    if (choice) choose(choice.value);
  };
  over.onkeydown = (event) => {
    if (event.key.startsWith('Arrow') && !isArrow(event)) return;
    const at = choices.indexOf(document.activeElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: -1 }[event.key];
    if (to !== undefined) choices.at(to % choices.length).focus();
    else if (event.key === 'Tab') closeScreen();
    else return;
    event.preventDefault();
  };
}

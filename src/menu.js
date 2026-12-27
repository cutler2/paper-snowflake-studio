// The menu that opens over the page, beside its button. The page behind cannot be used meanwhile.
const $ = (id) => document.getElementById(id);

export const isOpen = () => !$('over').hidden;

/** `items` are { value, label, icon }. `choose` gets the value picked. */
export function openMenu(button, name, items, current, choose) {
  const over = $('over');
  const box = button.getBoundingClientRect();
  const below = box.top < innerHeight / 2;
  over.innerHTML = `<div class="menu" role="menu" aria-label="${name}" style="left:${box.left}px;${below ? `top:${box.bottom + 4}px` : `bottom:${innerHeight - box.top + 4}px`}">`
    + items.map(({ value, label, icon }) =>
      `<button type="button" role="menuitemradio" tabindex="-1" aria-checked="${value === current}" value="${value}">${icon}${label}</button>`).join('')
    + '</div>';
  over.hidden = false;
  $('app').inert = true;
  button.setAttribute('aria-expanded', 'true');
  const choices = [...over.querySelectorAll('button')];
  const done = () => {
    over.hidden = true;
    over.innerHTML = '';
    $('app').inert = false;
    button.setAttribute('aria-expanded', 'false');
    button.focus({ preventScroll: true });
  };
  // On the click, not the touch before it, so that the rest of the tap lands on nothing.
  over.onclick = (event) => {
    const choice = event.target.closest('button');
    if (!choice && event.target !== over) return;
    done();
    if (choice) choose(choice.value);
  };
  over.onkeydown = (event) => {
    const at = choices.indexOf(document.activeElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: -1 }[event.key];
    if (to !== undefined) choices.at(to % choices.length).focus();
    else if (event.key === 'Tab' || event.key === 'Escape') done();
    else return;
    event.preventDefault();
    event.stopPropagation(); // Escape here only closes the menu
  };
  choices.find((c) => c.value === current).focus({ preventScroll: true });
}

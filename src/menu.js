// What opens over the page: a menu beside its button, or a question. The page behind cannot be used meanwhile.
const $ = (id) => document.getElementById(id);
let close = null;

export const isOpen = () => Boolean(close);

/** Show `html`, and return the function that takes it away. `escape` is what Escape does. */
function show(html, back, escape) {
  const over = $('over');
  over.innerHTML = html;
  over.hidden = false;
  $('app').inert = true;
  close = () => {
    close = null;
    over.hidden = true;
    over.innerHTML = '';
    $('app').inert = false;
    back.focus({ preventScroll: true });
  };
  over.onkeydown = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      escape();
    }
  };
  return close;
}

/** `items` are { value, label, icon }. `choose` gets the value picked. */
export function openMenu(button, name, items, current, choose) {
  const box = button.getBoundingClientRect();
  const below = box.top < innerHeight / 2;
  const shut = show(
    `<div class="menu" role="menu" aria-label="${name}" style="left:${box.left}px;${below ? `top:${box.bottom + 4}px` : `bottom:${innerHeight - box.top + 4}px`}">`
      + items.map(({ value, label, icon = '' }) =>
        `<button type="button" role="menuitemradio" tabindex="-1" aria-checked="${value === current}" value="${value}">${icon}${label}</button>`).join('')
      + '</div>',
    button,
    () => done(),
  );
  const over = $('over');
  const choices = [...over.querySelectorAll('button')];
  const done = () => {
    button.setAttribute('aria-expanded', 'false');
    shut();
  };
  button.setAttribute('aria-expanded', 'true');
  // On the click, not the touch before it, so that the rest of the tap lands on nothing.
  over.onclick = (event) => {
    const choice = event.target.closest('button');
    if (!choice && event.target !== over) return;
    done();
    if (choice) choose(choice.value);
  };
  over.firstChild.addEventListener('keydown', (event) => {
    const at = choices.indexOf(document.activeElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: -1 }[event.key];
    if (to !== undefined) choices.at(to % choices.length).focus();
    else if (event.key === 'Tab') done();
    else return;
    event.preventDefault();
  });
  (choices.find((c) => c.value === current) ?? choices[0]).focus({ preventScroll: true });
}

/** Ask before anything changes. The first answer changes nothing, and Escape gives it too. */
export function ask({ title, note, no, yes }, back, agree) {
  const shut = show(
    `<div class="question" role="alertdialog" aria-modal="true" aria-labelledby="question" aria-describedby="question-note">
      <h2 id="question">${title}</h2>
      <button type="button" id="keep">${no}</button><button type="button" id="agree" class="main">${yes}</button>
      <p id="question-note">${note}</p></div>`,
    back,
    () => shut(),
  );
  $('over').onclick = (event) => {
    const answer = event.target.closest('button');
    if (!answer) return;
    shut();
    if (answer.id === 'agree') agree();
  };
  $('keep').focus({ preventScroll: true });
}

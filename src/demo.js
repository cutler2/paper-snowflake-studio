// The demo: a walkthrough in three pictures, on a screen of its own. It has its own flake, and never sees the person's.
import { pathData, turn } from './geometry.js';
import { drawOpen } from './pictures.js';
import { newDesign, tryCut } from './rules.js';
import { appeared, closeScreen, onPress, openScreen } from './screens.js';
import { markSeen } from './seen.js';
import { sheetSvg } from './sheet.js';
import { CONE_TURN, openPaper } from './unfold.js';

const $ = (id) => document.getElementById(id);
const CUT = [[42, 0], [60, 15], [80, 0]]; // half of the diamond, mm on the folded paper
const MIDDLE = [43.3, -37.5]; // mm from where the opening has the folded paper to the middle of the picture
const REST = 700; // ms that the open flake lies there before it is on a page

const STEPS = [
  { note: 'One cut repeats all the way around', button: 'Cut' },
  { note: 'Folded paper keeps the surprise', button: 'Unfold' },
  { note: 'Print it, then fold and cut the real one', button: 'Make my own' },
];

/** `announce` says something to a screen reader, and `design` opens the designer. Returns `play` and `end`. */
export function createDemo(announce, design) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const [screen, picture] = [$('demo'), $('demo-picture')];
  const { outline: blank } = newDesign();
  const { outline } = tryCut(newDesign(), { type: 'free', points: CUT }, { exact: true }).design;
  const half = CUT.map((p) => turn(p, 0, true)).reverse();
  const diamonds = [0, 1, 2, 3, 4, 5].map((k) => [...CUT, ...half.slice(1)].map((p) => turn(p, k)));
  const cone = `<path class="cone" transform="translate(${MIDDLE.join(' ')})" d="${pathData([outline.map(({ p }) => p)], CONE_TURN)}"/>`;
  let page = null; // the printed page as a picture, made when it is first wanted
  let step = 0;
  let stop = () => {};

  const flake = (own) => {
    drawOpen(picture, own, 'demo-clip');
    picture.innerHTML = `<g class="flake">${picture.innerHTML}</g>`;
  };

  const draw = [
    () => {
      flake(blank);
      const shapes = diamonds.map((points) => pathData([points], 90));
      picture.innerHTML += `<g class="tracing">${shapes.map((d) => `<path class="gone" d="${d}"/><path class="drawn" pathLength="100" d="${d}"/>`).join('')}
        <path class="tip" pathLength="100" d="${shapes[0]}"/></g>`;
    },
    (still) => {
      picture.innerHTML = still ? `<g class="folded">${cone}</g>` : `<g class="folds"><g class="sections"></g></g><g class="falls">
        <path d="${pathData(diamonds, 90)}"/></g>`;
      if (still) return;
      stop = openPaper(outline, picture.querySelector('.sections'), () => {
        picture.innerHTML = `<g class="folded">${cone}</g>`;
      }, { from: MIDDLE, back: true });
    },
    (still) => {
      const print = () => {
        picture.classList.add('printed');
        flake(outline);
        picture.innerHTML += `<g class="page"><rect x="-108" y="-139.7" width="216" height="279.4"/><image x="-92" y="-126.5" width="184" height="253" href="${page}"/></g>`;
      };
      if (still) {
        print();
        return;
      }
      picture.innerHTML = '<g class="unfolds"><g class="sections"></g></g>';
      stop = openPaper(outline, picture.querySelector('.sections'), () => {
        flake(outline);
        const timer = setTimeout(print, REST);
        stop = () => clearTimeout(timer);
      }, { from: MIDDLE });
    },
  ];

  /** Draw the picture of this step from its start. */
  function show() {
    stop();
    stop = () => {};
    picture.classList.remove('printed');
    page ??= `data:image/svg+xml,${encodeURIComponent(sheetSvg(outline, { steps: true }))}`;
    draw[step](calm.matches);
  }

  function go(to) {
    step = to;
    const { note, button } = STEPS[step];
    $('demo-count').textContent = `${step + 1} of ${STEPS.length}`;
    $('demo-note').textContent = note;
    $('demo-next').textContent = button;
    show();
    announce(`${note}.`);
  }

  function clear() {
    stop();
    picture.innerHTML = '';
  }

  /** Play it from the title. `back` is the button there that gets the focus if Back ends it. */
  function play(back) {
    markSeen();
    openScreen('demo', back, clear);
    go(0);
  }
  function end() {
    closeScreen();
    design();
  }

  onPress('skip-demo', end);
  onPress('demo-next', () => {
    if (step === STEPS.length - 1) {
      end();
      return;
    }
    go(step + 1);
    appeared({ byPress: true }); // the next button is where this one was
    $('demo-next').focus({ preventScroll: true });
  });
  // A key held down is one press.
  screen.addEventListener('keydown', (event) => { if (event.repeat && event.key === 'Enter') event.preventDefault(); });
  calm.addEventListener('change', () => { if (!screen.hidden) show(); });
  // The page is as large as there is room for, which may be more than the flake takes.
  new ResizeObserver(() => {
    const [width, height] = [picture.clientWidth, picture.clientHeight];
    const unit = Math.min(width / 184, height / 208); // points for each mm
    if (unit) picture.style.setProperty('--page', Math.min(width / 220, height / 283) / unit);
  }).observe(picture);

  return { play, end };
}

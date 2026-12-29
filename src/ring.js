// The ring round the flake of the wait. Nobody can know how long an answer takes, so it is an estimate: it goes by the usual
// time, gets slower the longer it takes, and moves ahead with each picture that Claude has finished.

const MOST = 0.97; // how far it gets before the answer is there
const HALFWAY = 1.2; // the larger, the more even its pace is. With this it is at two thirds when the usual time is over
const PICTURES = 6; // that Claude is asked for
const SHORTEST = 20000; // ms. After an answer sooner than this, the ring would all but stand still in a longer wait
const CLOSING = 400; // ms, as in `style.css`
const EASE = 250; // ms for most of the way to a picture that is finished

/** How much of the ring is there, from 0 to 1, after `elapsed` ms, when `expected` ms are usual and so many `pictures` are finished. */
export function paceOf(elapsed, expected, pictures = 0) {
  const byTime = (1 + elapsed / Math.max(expected, SHORTEST) / HALFWAY) ** -2; // what the time leaves open
  const byPictures = 1 - Math.min(pictures, PICTURES) / (PICTURES + 2);
  return MOST * (1 - byTime * byPictures);
}

/** `circle` is drawn from its start, 100 long. Returns `start`, `move` for each finished picture, `close` for the answer, and `stop`. */
export function createRing(circle) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let timer = 0;
  let pictures = 0;
  const show = (part) => { circle.style.strokeDashoffset = 100 * (1 - part); };
  const stop = () => clearInterval(timer);

  return {
    start(expected) {
      stop();
      pictures = 0;
      const began = performance.now();
      let [last, now] = [began, 0];
      circle.parentNode.classList.remove('closing');
      show(0);
      // Often enough to look smooth. With reduced motion it takes a small step each second instead.
      timer = setInterval(() => {
        const time = performance.now();
        const goal = paceOf(time - began, expected, pictures);
        now += (goal - now) * (calm.matches ? 1 : 1 - Math.exp((last - time) / EASE));
        last = time;
        show(now);
      }, calm.matches ? 1000 : 50);
    },
    move(count) { pictures = Math.max(pictures, count); },
    /** Close the ring, and wait until it is seen to be closed. */
    close() {
      stop();
      circle.parentNode.classList.add('closing');
      show(1);
      return calm.matches ? null : new Promise((done) => { setTimeout(done, CLOSING); });
    },
    stop,
  };
}

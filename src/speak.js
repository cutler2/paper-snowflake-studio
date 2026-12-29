// The Speak button, which is only there if the browser itself turns speech into text. Nothing is downloaded for it, and the
// microphone starts on a press only.
import { appeared, onPress } from './screens.js';

const REFUSED = "The microphone isn't allowed. You can change this in your browser's settings.";
const NOTHING = 'Nothing was heard. Try again.';
const BROKEN = "Speak isn't working here. Type instead.";
const WHY = { 'not-allowed': REFUSED, 'no-speech': NOTHING }; // any other failure is BROKEN

/**
 * `button` starts and stops, and `note` stands beside it meanwhile. `begun` is called when listening starts, `add` with each piece
 * that was heard, which gives back whether there is room for more, `ended` with all that was added, and `fail` with what to say
 * instead. Returns `end`, which stops at once and says nothing.
 */
export function createSpeak({ button, note, begun, add, ended, fail }) {
  const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (!Recognition) {
    button.remove();
    note.remove();
    return { end() {} };
  }
  const lang = navigator.language;
  let isLocal = Recognition.available ? null : false; // whether speech in this language is recognized on the device. Null until it was asked
  let now = null; // what listens: { recognition, isStarted, taken, heard, why }

  function draw() {
    button.textContent = now ? 'Stop' : 'Speak';
    note.hidden = !now;
  }

  /** Stop at once. What comes later is ignored. */
  function end() {
    if (!now) return;
    const { recognition } = now;
    now = null;
    draw();
    try {
      recognition.abort();
    } catch { /* it had stopped */ }
  }

  function start() {
    const recognition = new Recognition();
    const mine = { recognition, isStarted: false, taken: new Set(), heard: [], why: null };
    recognition.lang = lang;
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.onresult = ({ results }) => {
      for (let i = 0; i < results.length && now === mine; i++) {
        const words = results[i].isFinal && !mine.taken.has(i) ? results[i][0].transcript.trim() : '';
        if (!words) continue;
        mine.taken.add(i);
        mine.heard.push(words);
        if (add(words)) continue;
        end();
        ended(mine.heard.join(' '));
      }
    };
    recognition.onerror = ({ error }) => { mine.why = WHY[error] ?? BROKEN; };
    recognition.onend = () => {
      if (now !== mine) return;
      now = null;
      draw();
      if (mine.heard.length) ended(mine.heard.join(' '));
      if (!mine.heard.length || (mine.why && mine.why !== NOTHING)) fail(mine.why ?? NOTHING);
    };
    now = mine;
    begun();
    draw();
    const listen = () => {
      if (now !== mine) return;
      if (isLocal) recognition.processLocally = true;
      try {
        recognition.start();
        mine.isStarted = true;
      } catch {
        now = null;
        draw();
        fail(BROKEN);
      }
    };
    if (isLocal !== null) {
      listen(); // in the press itself, which some browsers insist on
      return;
    }
    // Asked on the first press and no sooner, since only who speaks needs to know.
    const ask = async () => Recognition.available({ langs: [lang], processLocally: true });
    ask().then((state) => { isLocal = state === 'available'; }, () => { isLocal = false; }).then(listen);
  }

  onPress(button.id, () => {
    if (now?.isStarted) now.recognition.stop(); // the last words still come
    else if (now) end();
    else start();
    appeared({ byPress: true }); // the same button now does the other thing
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) end(); });
  return { end };
}

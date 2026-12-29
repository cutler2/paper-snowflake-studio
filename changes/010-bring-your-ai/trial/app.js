import { readAnswer } from '/home/user/paper-snowflake-studio/src/answer.js';
import { compose } from '/home/user/paper-snowflake-studio/src/compose.js';
import { score } from '/home/user/paper-snowflake-studio/src/score.js';
import { pathData, unfold } from '/home/user/paper-snowflake-studio/src/geometry.js';
import { lookOf, placeOf, tooAlike } from './alike.js';
import { findAnswer, isNamed, promptFor } from './chat.js';

const $ = (id) => document.getElementById(id);
const store = { get(k) { try { return localStorage.getItem(`any-ai-2-${k}`); } catch { return null; } }, set(k, v) { try { localStorage.setItem(`any-ai-2-${k}`, v); } catch { /* does without */ } } };
let style = 'natural';
let pictures = [];
let run = 0;

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* the older way */ }
  const box = Object.assign(document.createElement('textarea'), { value: text, readOnly: true });
  box.style.cssText = 'position:fixed;top:0;opacity:0;font-size:16px';
  document.body.append(box);
  box.focus();
  box.setSelectionRange(0, text.length);
  const done = document.execCommand('copy');
  box.remove();
  return done;
}

const main = document.querySelector('main');
/** 'write' the description, 'carry' it to the AI app and back, or 'pick' pictures and flakes. */
function go(stage, title) {
  main.dataset.stage = stage;
  store.set('stage', stage);
  const about = store.get('copied') ?? $('words').value;
  $('about').textContent = $('done-about').textContent = `\u201c${about.trim()}\u201d`;
  if (!title) return;
  $(title).closest('section').scrollIntoView({ block: 'start' });
  $(title).focus({ preventScroll: true });
}
$('words').addEventListener('input', () => { store.set('words', $('words').value); $('copied').textContent = ''; });
$('copy').addEventListener('click', async () => {
  if (!$('words').value.trim()) { $('copied').textContent = 'Write something first.'; $('words').focus(); return; }
  if (!await copy(promptFor($('words').value))) { $('copied').textContent = "Your browser didn't allow copying. Try another browser."; return; }
  $('copied').textContent = '';
  store.set('copied', $('words').value);
  say('');
  go('carry', 'two-title');
});
$('copy-again').addEventListener('click', async () => {
  const done = await copy(promptFor($('words').value));
  $('copy-again').textContent = done ? 'Copied' : "That didn't copy";
  setTimeout(() => { $('copy-again').textContent = 'Copy again'; }, 2000);
});
$('change').addEventListener('click', () => go('write', 'one-title'));
$('over').addEventListener('click', () => { noFlakes(); pictures = []; store.set('answer', ''); $('choose').hidden = true; say(''); go('write', 'one-title'); });
// Back from the AI app: what comes next is the paste box.
let left = false;
for (const link of document.querySelectorAll('#two a')) link.addEventListener('click', () => { left = true; });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { left = true; return; }
  if (left && main.dataset.stage === 'carry') $('three').scrollIntoView({ block: 'start' });
  left = false;
});

const PROBLEM = {
  empty: 'Paste the answer first.',
  prompt: "That's the request. Send it to your AI app, then copy the answer.",
  none: "There's no drawing in that. Copy the AI app's whole answer and paste it again.",
};
function say(text) { $('said').textContent = text; }
const text = (tag, words) => Object.assign(document.createElement(tag), { textContent: words });
function noFlakes() { run++; $('flakes').replaceChildren(); $('result').hidden = true; }

/** Take what was pasted. It is never shown. */
function take(pasted, saved) {
  const { answer, problem, partly } = findAnswer(pasted);
  if (problem) { say(PROBLEM[problem]); return; }
  const read = readAnswer(answer);
  if (read.declined) { say('The AI app turned this description down.'); return; }
  if (!read.pictures.length) { say('None of the pictures in that answer can be cut. Ask for another answer.'); return; }
  noFlakes();
  if (!saved) store.set('answer', pasted);
  say('');
  const about = store.get('copied') ?? $('words').value;
  pictures = read.pictures.map((one) => ({ ...one, named: isNamed(one.name, about) }))
    .sort((a, b) => b.named - a.named);
  const none = !pictures.some((one) => one.named); // then every one is a guess, so start from them all
  const before = saved ? JSON.parse(store.get('chosen') ?? 'null') : null;
  pictures.forEach((one, i) => { one.chosen = before ? before.includes(i) : one.named || none; });
  $('left').textContent = [partly ? 'Part of the answer was missing.' : '', read.leftOut].join(' ').trim();
  drawPictures();
  $('choose').hidden = false;
  go('pick', saved ? '' : 'choose-title');
}

function silhouette(half) {
  const line = [...half.map(([up, out]) => [out, -up]), ...half.map(([up, out]) => [-out, -up]).reverse()];
  const wide = Math.max(...half.map(([, out]) => out), 0.5) + 0.06;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `${-wide} ${-0.5 - wide} ${2 * wide} ${2 * wide}`);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', `M${line.map((p) => p.map((v) => v.toFixed(3)).join(' ')).join('L')}Z`);
  svg.append(path);
  return svg;
}
function drawPictures() {
  $('tiles').replaceChildren(...pictures.map((one) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.setAttribute('aria-pressed', String(one.chosen));
    button.append(silhouette(one.half), text('b', one.name));
    button.addEventListener('click', () => {
      one.chosen = !one.chosen;
      button.setAttribute('aria-pressed', String(one.chosen));
      store.set('chosen', JSON.stringify(pictures.flatMap((p, i) => (p.chosen ? [i] : []))));
      noFlakes();
      drawCount();
    });
    item.append(button);
    return item;
  }));
  store.set('chosen', JSON.stringify(pictures.flatMap((p, i) => (p.chosen ? [i] : []))));
  drawCount();
}
function drawCount() {
  const count = pictures.filter((one) => one.chosen).length;
  $('make').textContent = count ? 'Make flakes' : 'Select a picture first';
  $('make').disabled = !count;
}

function picture(outline) {
  const lines = unfold(outline);
  const far = Math.max(...lines.flat(2).map(Math.abs)) + 4;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `${-far} ${-far} ${2 * far} ${2 * far}`);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', pathData(lines));
  path.setAttribute('transform', 'rotate(-90)');
  svg.append(path);
  return svg;
}

const TRY = ['Easy', 'Medium', 'Hard', 'Expert', 'Easy', 'Medium', 'Hard', 'Expert', 'Medium', 'Hard', 'Easy', 'Expert']; // what is aimed for, in turn
const WANTED = 6; // flakes
const STALE = 6; // tries in a row that give nothing new, after which there is no more to find
const LONG = 10000; // ms, after which three or more will do. With fewer it goes on for twice as long

/** Make a mix of flakes from the selected pictures, and show them from the easiest to the hardest. */
async function makeFlakes() {
  const mine = ++run;
  const chosen = pictures.filter((one) => one.chosen);
  const began = performance.now();
  const rest = async () => { await new Promise((done) => { setTimeout(done); }); if (run !== mine) throw new Error('stopped'); };
  const flakes = [];
  let used = [];
  let stale = 0;
  const isShown = ({ name }) => flakes.some(({ names }) => names.includes(name));
  $('flakes').replaceChildren();
  $('missing').textContent = '';
  $('making').hidden = false;
  for (const level of TRY) {
    const unseen = chosen.filter((one) => !isShown(one));
    if (stale >= STALE && flakes.length) break;
    if ((flakes.length >= WANTED && !unseen.length) || (flakes.length && performance.now() - began > (flakes.length < 3 ? 2 : 1) * LONG)) break;
    // After the first few, those that are in none yet go first.
    const from = flakes.length >= 3 && unseen.length ? unseen : chosen;
    const made = await compose({ pictures: from, style, level, used, rest }).catch(() => null);
    if (run !== mine) return;
    stale++;
    if (!made) continue;
    const { points, label } = score(made.design.outline);
    const names = [...new Set(made.parts.filter((p) => p.picture).map((p) => p.name))];
    used = [...used, ...names];
    const flake = {
      outline: made.design.outline, points, label, names, look: lookOf(made.design.outline),
      shows: made.parts.filter((p) => p.picture).map((p) => `${p.name} ${placeOf(p, made.design.outline)}`).sort(),
    };
    if (flakes.some((one) => tooAlike(one, flake))) continue;
    flakes.push(flake);
    stale = 0;
  }
  $('making').hidden = true;
  flakes.sort((a, b) => a.points - b.points);
  $('flakes').replaceChildren(...flakes.map(({ outline, label, names }) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.append(picture(outline), text('b', label), text('span', names.join(', ')));
    button.addEventListener('click', () => {
      $('large').replaceChildren(picture(outline));
      $('large-name').textContent = `${label}: ${names.join(', ')}`;
      $('look').showModal();
    });
    item.append(button);
    return item;
  }));
  const missing = [...new Set(chosen.filter((one) => !isShown(one)).map(({ name }) => name))];
  $('missing').textContent = !flakes.length ? 'Nothing fits this style. Try another, or select more pictures.' : missing.length ? `Didn't fit this time: ${missing.join(', ')}.` : '';
}
$('close').addEventListener('click', () => $('look').close());
$('make').addEventListener('click', () => { $('result').hidden = false; makeFlakes(); $('result').scrollIntoView({ block: 'start' }); });
const box = $('answer');
box.addEventListener('paste', (event) => {
  const pasted = event.clipboardData?.getData('text/plain');
  if (!pasted) return; // `input` sees to it
  event.preventDefault();
  take(pasted);
});
box.addEventListener('input', () => {
  const value = box.value;
  box.value = '';
  if (value.trim().length > 20) take(value); // some keyboards paste without saying so
});
for (const radio of document.querySelectorAll('[name=style]')) radio.addEventListener('change', () => { style = radio.value; if (!$('result').hidden) makeFlakes(); });

$('words').value = store.get('words') ?? 'Our beach trip and our dog';
if (store.get('answer')) take(store.get('answer'), true);
else go(store.get('stage') === 'carry' ? 'carry' : 'write');

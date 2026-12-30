// What is taken from an AI app's answer, out of whatever was pasted. This knows nothing of the page, and trusts nothing in an
// answer: every value is checked, and a picture that can't be cut is left out.
import { mergeClose, selfCrossing, simplify } from './geometry.js';

const LOOKED_AT = 60_000; // characters at the end of what was pasted
const PARSED = 1_000_000; // characters read as JSON at most, counting those in a record inside another again
const MOST_PICTURES = 12;
const MOST_PARTS = 40;
const LONGEST = { name: 30, idea: 60, leftOut: 160 }; // characters
const FAR = 100; // no place in a picture is this far from its corner
const TALL = 32; // mm. Outlines are checked at about the size they are cut
const THINNEST = 0.4; // mm. How near the fold a place between the ends may come
const STEPS = 8; // straight lines for each curve
const MEND = [0, 0.2, 0.5, 1]; // mm by which a line that crosses itself may be smoothed

/** One line of plain text of at most so many characters. An emoji is one. */
const plain = (value, most) => (typeof value === 'string' ? [...value.replace(/[\p{C}\s]+/gu, ' ').trim()].slice(0, most).join('').trim() : '');

const curve = (a, b, c, d) => Array.from({ length: STEPS }, (_, i) => {
  const t = (i + 1) / STEPS;
  const s = 1 - t;
  return [0, 1].map((k) => s ** 3 * a[k] + 3 * s * s * t * b[k] + 3 * s * t * t * c[k] + t ** 3 * d[k]);
});

const isPart = (part) => Array.isArray(part) && [2, 6].includes(part.length) && part.every((v) => Number.isFinite(v) && Math.abs(v) <= FAR);

/** Half an outline as the AI wrote it, as places [up, out] for a height of 1 from its lowest to its highest, or null. */
function readHalf(parts) {
  if (!Array.isArray(parts) || parts.length < 3 || parts.length > MOST_PARTS || !parts.every(isPart)) return null;
  let line = [parts[0].slice(-2)];
  for (const part of parts.slice(1)) {
    if (part.length === 2) line.push(part);
    else line.push(...curve(line.at(-1), part.slice(0, 2), part.slice(2, 4), part.slice(4)));
  }
  if (line[0][0] > line.at(-1)[0]) line.reverse();
  const ups = line.map(([up]) => up);
  const [low, height] = [Math.min(...ups), Math.max(...ups) - Math.min(...ups)];
  if (height < 1) return null;
  // Its ends are on the fold, whatever they say, and nothing else is.
  const size = TALL / height;
  line = mergeClose(line.map(([up, out], i) => [(up - low) * size, i && i < line.length - 1 ? Math.max(out * size, THINNEST) : 0]));
  // Where two parts meet, a line can cross itself by a hair.
  const sound = MEND.map((by) => (by ? simplify(line, by) : line)).find((way) => way.length > 2 && !selfCrossing(way));
  return sound?.map((p) => p.map((v) => v / TALL)) ?? null;
}

/**
 * Read an answer, whatever it is: { declined, pictures, leftOut }. Each picture is { idea, name, half }, and only those
 * that have a name and an outline are there, so there may be none.
 */
export function readAnswer(answer) {
  const list = Array.isArray(answer?.pictures) ? answer.pictures.slice(0, MOST_PICTURES) : [];
  const declined = answer?.declined === true;
  const pictures = declined ? [] : list.flatMap((picture) => {
    const name = plain(picture?.name, LONGEST.name);
    const half = readHalf(picture?.half);
    return name && half ? [{ idea: plain(picture.idea, LONGEST.idea) || name, name, half }] : [];
  });
  return { declined, pictures, leftOut: declined ? '' : plain(answer?.left_out, LONGEST.leftOut) };
}

// ---- Finding the answer in what was pasted ----

/** The part of what was pasted that is looked at. */
export const endOf = (pasted) => pasted.slice(-LOOKED_AT);

/** Every {...} in the text that is sound JSON, the outer before the inner, until enough has been read. */
function recordsIn(text) {
  const open = [];
  const pairs = [];
  let inText = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inText) {
      if (c === '\\') i++;
      else if (c === '"' || c === '\n') inText = false; // a line that ends had a stray quote in the words round the answer
    } else if (c === '"') inText = true;
    else if (c === '{') open.push(i);
    else if (c === '}' && open.length) pairs.push({ from: open.pop(), to: i + 1, depth: open.length });
  }
  const found = [];
  let left = PARSED;
  for (const { from, to } of pairs.sort((a, b) => a.depth - b.depth || a.from - b.from)) {
    left -= to - from;
    if (left < 0) break;
    try {
      found.push(JSON.parse(text.slice(from, to).replace(/,(\s*[\]}])/g, '$1')));
    } catch { /* not this one */ }
  }
  return found;
}

/** The answer in a text, as { answer, partly }, or null. */
function answerIn(text) {
  const found = recordsIn(text);
  // The last one, since a whole chat may have been copied with an earlier try in it.
  const answer = found.findLast((one) => Array.isArray(one.pictures) || one.declined === true);
  if (answer) return { answer, partly: false };
  // Cut short, or only a list: the pictures that are all there.
  const pictures = found.filter((one) => Array.isArray(one.half));
  if (!pictures.length) return null;
  let end = text.trimEnd();
  while (end.endsWith('`')) end = end.slice(0, -1);
  return { answer: { pictures }, partly: !end.trimEnd().endsWith(']') };
}

/**
 * Read what was pasted. Either { problem }: 'empty', 'request' for our own text, 'none' for no answer, 'declined', or 'uncut'
 * if no picture can be cut. Or { pictures, leftOut, partly }, where `partly` tells that a part of the answer was missing.
 */
export function readPasted(pasted) {
  const text = endOf(pasted).replace(/[\u00a0\u200b\ufeff]/g, ' ');
  if (!text.trim()) return { problem: 'empty' };
  // Some apps turn all quotes into curly ones. A sound answer may have those inside a name, so it is read as it is first.
  const found = answerIn(text) ?? answerIn(text.replace(/[\u201c\u201d\u201e]/g, '"'));
  if (!found) return { problem: text.includes('HOW A PICTURE IS CUT') ? 'request' : 'none' };
  const { declined, pictures, leftOut } = readAnswer(found.answer);
  if (declined) return { problem: 'declined' };
  return pictures.length ? { pictures, leftOut, partly: found.partly } : { problem: 'uncut' };
}

// ---- Which pictures are of things that the person named. The AI's own word for it is not taken. ----

const ODD = new Map(Object.entries({
  men: 'man', women: 'woman', people: 'person', children: 'child', mice: 'mouse', geese: 'goose', feet: 'foot', teeth: 'tooth', leaves: 'leaf', wolves: 'wolf', scarves: 'scarf',
}));
const singular = (word) => ODD.get(word) ?? word.replace(/(sto|wo|snow)men$/, '$1man').replace(/([^aeiou])ies$/, word.length > 4 ? '$1y' : '$&')
  .replace(/(x|ch|sh|ss)es$/, '$1').replace(/([^s])s$/, '$1');
/** The words of a text, each in one form: pies is pie, and puppies is puppy. */
const wordsOf = (text) => (text.toLowerCase().replace(/[\u2019']s?\b/g, '').match(/\p{L}+/gu) ?? []).map(singular).map((word) => word.replace(/ie$/, 'y'));
const PART = new Set(['face', 'head', 'cup', 'mug', 'slice', 'building']); // a cat's face is the cat, and a cup of coffee the coffee

/** Whether what a picture shows is a thing in the description. A "dog house" is a house, not a dog. */
export function isNamed(name, description) {
  const said = new Set(wordsOf(description));
  const [first, second = ''] = name.toLowerCase().split(/\s+(?:of|with|in|on|at|and|holding|facing|wearing|nose|side|standing|sitting)\s+/);
  const words = wordsOf(first);
  const last = words.pop();
  return said.has(last) || (PART.has(last) && [...words, ...wordsOf(second)].some((word) => said.has(word)));
}

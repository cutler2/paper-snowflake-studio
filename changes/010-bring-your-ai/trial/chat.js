// Trial only: the text for any AI chat app, and finding its answer in whatever is pasted back.
import { INSTRUCTIONS as LIVE } from '/home/user/paper-snowflake-studio/src/answer.js';

// What differs from the instructions that Describe uses on the site. There, 6 pictures of 6 different things are asked for,
// whatever was said, which makes the AI invent some.
const WHAT = `WHAT TO DRAW
First find the things that the person names in their own words and that have a shape, such as "dog", "pies" or "house". These matter most.
- Draw each of them as that very thing, 2 times, or 3 times if there is only one: once "simple" or "medium" and once "detailed", and from different sides, such as its face from the front and two of them facing each other. If more than 4 things are named, draw each once.
- Do not draw things that only go with it. For "our dog", draw dogs, and no bones, dog houses, balls or paw prints.
Then, only for words that name no shape, such as a place, an event or a feeling, you may suggest a thing that stands for them, such as a palm tree for a beach. Give at most 2 suggestions in all. If the person names nothing that has a shape, give 4 suggestions and nothing else.
Give no more than 8 pictures.

A stranger should name each picture at once from the silhouette alone, and it has to look the same on the left and the right:
- Things seen from the front or from above. A house, a tree, a cup, a dress, a butterfly or a cat's face works.
- Things that are only recognizable from the side, such as a horse, a car or a duck, as two of them facing each other and touching at the fold.
Give a thing the one or two features it is known by, such as ears, a handle or a roof, and draw them larger than life. Leave out everything else. There can be no separate parts, such as the toes of a paw print, and no lines or eyes inside.

The "detail" of a picture is one of:
- "simple": 3 to 6 straight sides, only for things that still read when they are that plain.
- "medium": up to 9 parts, straight or curved.
- "detailed": up to 18 parts, straight or curved.
Where a thing allows it, let at least one of its pictures stand as paper, as explained below.

`;
const IDEA = '"idea" is copied from the description, letter for letter: the one to four words that the picture is for. "name" is what the picture shows, in 1 to 3 plain words, in the plural and without capitals. If the picture is a thing that the person named, use their own word for it. Never name a picture after something it does not show.';

function swap(text, from, to, put) {
  const [a, b] = [text.indexOf(from), text.indexOf(to)];
  if (a < 0 || b < a) throw new Error(`The instructions no longer have ${from}`);
  return text.slice(0, a) + put + text.slice(b);
}
const INSTRUCTIONS = swap(swap(LIVE, 'WHAT TO DRAW', 'HOW TO WRITE A PICTURE', WHAT), '"idea" is the part', '\n"left_out" is for', IDEA);

const FORM = `HOW TO REPLY
Reply with one code block and nothing before or after it, because your reply is copied into an app. Write it yourself: do not make an image, a file or a document, do not search the web, and do not run any code. Inside the code block is JSON in exactly this form, with every picture written out in full, straight quotes and no comments:
{"declined": false, "pictures": [{"idea": "...", "name": "...", "detail": "simple", "half": [[0, 0], [0, 6.5], ...]}, ...], "left_out": ""}`;

export const promptFor = (words) => `Please draw the pictures for my paper snowflake. These are the instructions from Paper Snowflake Studio, and my description is at the end.

${INSTRUCTIONS}

${FORM}

MY DESCRIPTION
${words.replace(/\s+/g, ' ').trim()}`;

const MOST = 60000; // characters that are looked at

/** Every {...} in the text that is sound JSON, the outer before the inner. */
function* records(text) {
  const open = [];
  const pairs = [];
  let inText = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inText) {
      if (c === '\\') i++;
      else if (c === '"') inText = false;
      else if (c === '\n') inText = false; // a stray quote in the words round the answer
    } else if (c === '"') inText = true;
    else if (c === '{') open.push(i);
    else if (c === '}' && open.length) pairs.push([open.pop(), i + 1]);
  }
  for (const [from, to] of pairs.sort((a, b) => a[0] - b[0])) {
    try { yield JSON.parse(text.slice(from, to).replace(/,(\s*[\]}])/g, '$1')); } catch { /* not this one */ }
  }
}

/** The answer in what was pasted, for `readAnswer`, or { problem }: 'empty', 'prompt' for our own text, or 'none'. */
export function findAnswer(pasted) {
  const text = pasted.slice(-MOST).replace(/[\u201c\u201d\u201e]/g, '"').replace(/[\u00a0\u200b\ufeff]/g, ' ');
  if (!text.trim()) return { problem: 'empty' };
  const found = [...records(text)];
  // The last one, since a whole chat may have been copied with an earlier try in it.
  const whole = found.filter((one) => Array.isArray(one.pictures) || one.declined === true).at(-1);
  if (whole) return { answer: whole };
  // Cut short, or only a list: take the pictures that are all there.
  const pictures = found.filter((one) => Array.isArray(one.half));
  if (pictures.length) return { answer: { declined: false, pictures, left_out: "" }, partly: !/\]\s*`*\s*$/.test(text) };
  return { problem: /HOW A PICTURE IS CUT/.test(text) ? 'prompt' : 'none' };
}

// ---- Which pictures are of things that the person named. The AI's own word for it is not taken. ----

const ODD = { men: 'man', women: 'woman', people: 'person', children: 'child', mice: 'mouse', geese: 'goose', feet: 'foot', teeth: 'tooth', leaves: 'leaf', wolves: 'wolf', scarves: 'scarf' };
const one = (word) => ODD[word] ?? word.replace(/(sto|wo|snow)men$/, '$1man').replace(/([^aeiou])ies$/, word.length > 4 ? '$1y' : '$&').replace(/(x|ch|sh|ss)es$/, '$1').replace(/([^s])s$/, '$1');
const wordsOf = (text) => (text.toLowerCase().replace(/[\u2019']s?\b/g, '').match(/\p{L}+/gu) ?? []);
const same = (word) => { const w = one(word); return w.endsWith('ie') ? `${w.slice(0, -2)}y` : w; }; // pies and pie, puppies and puppy
const PART = new Set(['face', 'head', 'cup', 'mug', 'slice', 'building'].map(same)); // a cat's face is the cat, and a cup of coffee the coffee

/** Whether what a picture shows is a thing in the description. A "dog house" is a house, not a dog. */
export function isNamed(name, description) {
  const said = new Set(wordsOf(description).map(same));
  const [first, ...rest] = name.toLowerCase().split(/\s+(?:of|with|in|on|at|and|holding|facing|wearing|nose|side|standing|sitting)\s+/);
  const words = wordsOf(first).map(same);
  const head = words.at(-1);
  if (said.has(head)) return true;
  return PART.has(head) && [...words.slice(0, -1), ...wordsOf(rest[0] ?? '').map(same)].some((word) => said.has(word));
}

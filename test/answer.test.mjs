// What is asked of an AI app, and what is made of an answer, however wrong it is.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { isNamed, readAnswer, readPasted } from '../src/answer.js';
import { standing } from '../src/compose.js';
import { selfCrossing } from '../src/geometry.js';
import { requestFor } from '../src/request.js';

const saved = JSON.parse(await readFile(new URL('answers.json', import.meta.url), 'utf8'));
const HOUSE = [[0, 0], [0, 9], [13, 9], [24, 0]];
const withHalf = (half) => readAnswer({ declined: false, pictures: [{ idea: 'home', name: 'houses', detail: 'simple', half }], left_out: '' }).pictures;

test('saved answers are read whole: every picture has its name, its idea and an outline that can be cut', () => {
  for (const { words, answer } of saved) {
    const { declined, pictures, leftOut } = readAnswer(answer);
    assert.equal(declined, false);
    assert.equal(leftOut, answer.left_out);
    assert.deepEqual(pictures.map(({ idea, name }) => [idea, name]), answer.pictures.map(({ idea, name }) => [idea, name]), words);
    for (const { name, half } of pictures) {
      const ups = half.map(([up]) => up);
      assert.deepEqual([Math.min(...ups), Math.max(...ups)].map((v) => Math.round(v * 1e6) / 1e6), [0, 1], name);
      assert.ok(half[0][1] === 0 && half.at(-1)[1] === 0 && half.slice(1, -1).every(([, out]) => out > 0), name);
      assert.equal(selfCrossing(half.map((p) => p.map((v) => v * 32))), null, name);
    }
  }
});

test('the examples in the request keep the request\'s own rules', () => {
  const lines = requestFor('Our dog').split('\n').filter((line) => /^[A-Z].*: \[\[/.test(line));
  assert.equal(lines.length, 4);
  for (const line of lines) {
    const parts = JSON.parse(line.slice(line.indexOf('[[')));
    const [picture] = withHalf(parts);
    assert.ok(picture, line);
    const ends = parts.map((part) => part.slice(-2));
    assert.ok(ends[0][1] === 0 && ends.at(-1)[1] === 0 && ends.slice(1, -1).every(([, out]) => out >= 1.7), line);
    assert.ok(parts.flat().every((v) => v >= 0 && v <= 24), line);
    assert.ok(ends.every(([, out]) => out <= (line.includes('nose') ? 20 : 13)), line);
    const stands = standing(picture.half);
    assert.equal(Boolean(stands), !line.includes("can't stand"), line);
    assert.equal(Boolean(stands?.door), line.includes('two feet'), line);
  }
});

test('the request is the text that was tried, asks for each field that is read, and ends in the description on one line', () => {
  // Any change to the request needs trying in the AI apps again, and then a new sum here.
  assert.equal(createHash('sha256').update(requestFor('Our dog')).digest('hex'), 'ed9139230849756a70db1d1cba45d2e93d0b773421b37adf232091145f8d3aa0');
  for (const name of ['declined', 'pictures', 'idea', 'name', 'half', 'left_out']) assert.ok(requestFor('').includes(`"${name}"`), name);
  assert.ok(requestFor('  Our dog\n\nand  $& `our` ${cat} ').endsWith('\nMY DESCRIPTION\nOur dog and $& `our` ${cat}'));
});

test('a declined answer has no pictures, whatever else it says', () => {
  const nothing = { declined: true, pictures: [], leftOut: '' };
  assert.deepEqual(readAnswer({ declined: true }), nothing);
  assert.deepEqual(readAnswer({ ...saved[0].answer, declined: true, left_out: 'words' }), nothing);
});

test('24: names and the sentence are plain text on one line, cut to 30 and 160 characters', () => {
  const html = '<img src=x onerror=alert(1)>';
  const { pictures, leftOut } = readAnswer({
    declined: false,
    pictures: [{ idea: 'x'.repeat(500), name: `${html}${'y'.repeat(500)}`, half: HOUSE }, { name: ' two\n\u0000 words ', half: HOUSE }, { name: '\u{1F436}'.repeat(40), half: HOUSE }],
    left_out: `<script>1</script>${'z'.repeat(500)}`,
  });
  assert.deepEqual(pictures.map(({ name }) => name), [`${html}yy`, 'two words', '\u{1F436}'.repeat(30)]);
  assert.deepEqual([pictures[0].idea.length, pictures[1].idea], [60, 'two words']);
  assert.equal(leftOut.length, 160);
});

test('a picture that is no outline is left out, and the rest stay', () => {
  const bad = {
    'nothing': undefined,
    'text': 'half',
    'too few places': [[0, 0], [24, 0]],
    'too many': Array.from({ length: 41 }, (_, i) => [i / 2, i % 40 ? 5 : 0]),
    'a place of three numbers': [[0, 0], [0, 9, 1], [24, 0]],
    'text for a number': [[0, 0], ['0', 9], [24, 0]],
    'no number': [[0, 0], [0, NaN], [24, 0]],
    'far away': [[0, 0], [0, 1e9], [24, 0]],
    'no height': [[5, 0], [5, 9], [5.5, 0]],
    'a line that crosses itself': [[0, 0], [20, 9], [4, 9], [16, 2], [24, 0], [12, 12], [24, 0]],
  };
  const good = { name: 'houses', half: HOUSE };
  for (const [name, half] of Object.entries(bad)) {
    assert.deepEqual(readAnswer({ pictures: [{ idea: 'x', name, half }, good] }).pictures.map((picture) => picture.name), ['houses'], name);
  }
  assert.equal(readAnswer({ pictures: [null, 7, { half: HOUSE }, { name: '', half: HOUSE }, good] }).pictures.length, 1);
  assert.equal(readAnswer({ pictures: Array(1000).fill(good) }).pictures.length, 12);
  for (const answer of [null, undefined, 7, 'text', [], {}, { pictures: 'many' }, { pictures: {} }]) {
    assert.deepEqual(readAnswer(answer), { declined: false, pictures: [], leftOut: '' });
  }
});

test('an outline is turned the right way up, brought to the fold at its ends and to a height of 1', () => {
  const [{ half }] = withHalf(HOUSE);
  assert.deepEqual(withHalf([...HOUSE].reverse())[0].half, half);
  assert.deepEqual(withHalf([[0, 0.3], ...HOUSE.slice(1, 3), [24, 0.2]])[0].half, half);
  assert.deepEqual(withHalf(HOUSE.map(([up, out]) => [3 + up / 2, out / 2]))[0].half, half);
});

// ---- What is pasted ----

const text = (answer) => JSON.stringify(answer, null, 1);
const { answer: beach } = saved[0];
const namesOf = ({ pictures }) => pictures?.map(({ name }) => name);
const all = beach.pictures.map(({ name }) => name);

test('7: an answer is found with text round it, without a code block, with curly quotes, with commas too many, and after our own request in a copied chat', () => {
  const whole = text(beach);
  const ways = {
    'alone': whole,
    'in a code block': `\`\`\`json\n${whole}\n\`\`\``,
    'with words round it': `Here's your "snowflake {art}:\n\n${whole}\n\nEnjoy! Tell me if you'd like {more}.`,
    'with curly quotes': whole.replace(/"/g, (_, i) => (i % 2 ? '\u201c' : '\u201d')),
    'with a comma too many': whole.replace(/\]\s*\}/g, ('],}')),
    'with odd spaces': `\ufeff${whole.replace(/\n /g, '\n\u00a0')}`,
    'after the request': `You said:\n${requestFor('Our dog')}\nChatGPT said:\njson\nCopy code\n${whole}\n`,
    'after an earlier try': `${text(saved[1].answer)}\n${requestFor('Our dog')}\n${whole}`,
    'at the end of a long chat': `${'So it goes. '.repeat(20_000)}\n${whole}`,
  };
  for (const [way, pasted] of Object.entries(ways)) {
    const read = readPasted(pasted);
    assert.deepEqual([namesOf(read), read.leftOut, read.partly], [all, beach.left_out, false], way);
  }
  const quoted = structuredClone(beach);
  quoted.pictures[0].name = '\u201cbig\u201d dogs';
  assert.equal(namesOf(readPasted(text(quoted)))[0], '\u201cbig\u201d dogs', 'curly quotes inside a name stay');
});

test('7: each thing that can be wrong with what is pasted is told apart', () => {
  const thin = { name: 'needles', half: [[0, 0], [1, 0]] };
  const cases = {
    empty: ['', ' \n\u00a0\u200b '],
    request: [requestFor('Our dog'), `  ${requestFor('')} `],
    none: ['Our dog', '{"a": 1}', '{', '[1, 2]', "I can't help with that.", text(beach).slice(0, 60)],
    declined: [text({ declined: true, pictures: [], left_out: '' }), text({ ...beach, declined: true }), '```\n{"declined": true}\n```'],
    uncut: [text({ pictures: [thin] }), text({ declined: false, pictures: [] }), text([thin])],
  };
  for (const [problem, pastes] of Object.entries(cases)) for (const pasted of pastes) assert.deepEqual(readPasted(pasted), { problem }, pasted.slice(0, 50));
});

test('7: of an answer cut short the whole pictures are used, and it is told that a part is missing', () => {
  const whole = text(beach);
  const third = whole.indexOf('"idea"', whole.indexOf('"idea"', whole.indexOf('"idea"') + 1) + 1);
  const read = readPasted(`\`\`\`json\n${whole.slice(0, third + 40)}`);
  assert.deepEqual([namesOf(read), read.leftOut, read.partly], [all.slice(0, 2), '', true]);
  // Only the list, which is all there.
  const list = readPasted(`\`\`\`\n${text(beach.pictures)}\n\`\`\`\n`);
  assert.deepEqual([namesOf(list), list.partly], [all, false]);
});

test('8: no text, however long or nested, takes more than a second', () => {
  const texts = {
    'long': 'x'.repeat(5_000_000), 'long and all records': '{}'.repeat(2_500_000), 'nested records': `${'{"a":'.repeat(8571)}1${'}'.repeat(8571)}`,
    'brackets': '['.repeat(60_000), 'braces': '{'.repeat(30_000) + '}'.repeat(30_000), 'nested lists': `{"pictures":${'['.repeat(29_000)}${']'.repeat(29_000)}}`,
    'spaces after a bracket': `{"half": []}]${' '.repeat(59_000)}`, 'the same, and more': `{"half": []}]${' '.repeat(59_000)}x`,
    'commas': `{${', '.repeat(29_000)}}`, 'quotes': '"'.repeat(60_000), 'curly quotes': '\u201c'.repeat(60_000), 'backticks': '`'.repeat(60_000),
  };
  for (const [name, pasted] of Object.entries(texts)) {
    const began = performance.now();
    readPasted(pasted);
    const took = performance.now() - began;
    assert.ok(took < 1000, `${name}: ${Math.round(took)} ms`);
  }
});

test('11: pictures of things that the person named are told from the others', () => {
  const beachTrip = 'Our beach trip and our dog';
  for (const [name, words, yes] of [
    ['dogs', beachTrip, true], ['palm trees', beachTrip, false], ['dog houses', beachTrip, false], ['dog faces', beachTrip, true], ['two dogs nose to nose', beachTrip, true],
    ['pies', "Grandma's apple pie", true], ['puppies', 'A Puppy!', true], ['snowmen', 'the snowman', true], ['cups of coffee', 'coffee with Ann', true], ['coffee cups', 'coffee with Ann', true],
    ['cats', 'the cat\u2019s birthday', true], ['mice', 'one mouse', true], ['churches', 'our church', true], ['glasses', 'my glass', true], ['cats', 'a catalogue', false],
    ['stars', '', false], ['', 'dogs', false], ['\u{1F436}', 'dogs', false],
  ]) assert.equal(isNamed(name, words), yes, `${name} in ${words}`);
});

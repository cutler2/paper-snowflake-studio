// What is asked of Claude, and what is made of an answer, however wrong it is.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { INSTRUCTIONS, SCHEMA, readAnswer } from '../src/answer.js';
import { standing } from '../src/compose.js';
import { selfCrossing } from '../src/geometry.js';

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

test('the examples in the instructions keep the instructions\' own rules', () => {
  const lines = INSTRUCTIONS.split('\n').filter((line) => /: \[\[/.test(line));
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

test('the instructions and the schema ask for the same fields, and the schema uses nothing the API refuses', () => {
  const { pictures } = SCHEMA.properties;
  for (const name of [...Object.keys(SCHEMA.properties), ...Object.keys(pictures.items.properties)]) {
    assert.ok(INSTRUCTIONS.includes(name === 'pictures' || name === 'detail' ? { pictures: '6 pictures', detail: '"detailed"' }[name] : `"${name}"`), name);
  }
  assert.doesNotMatch(JSON.stringify(SCHEMA), /minItems|maxItems|minimum|maximum|minLength|maxLength|nullable/);
  const objects = [SCHEMA, pictures.items];
  for (const { properties, required, additionalProperties } of objects) {
    assert.deepEqual(required, Object.keys(properties));
    assert.equal(additionalProperties, false);
  }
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

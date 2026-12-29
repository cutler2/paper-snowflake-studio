// Change 006, F7 and F11 as far as they need no page: when things happen, the way down, and the puns.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AWAY, PUNS, TIMES, UP, layOut, pose, punsFrom } from '../src/fall.js';

const near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, not ${b}`);
const dot = (a, b) => a.reduce((sum, v, i) => sum + v * b[i], 0);

test('F7: the times are those of the spec', () => {
  const { lands, melts, melted, dries, dried, ends, pun } = TIMES;
  Object.entries({ lands: [lands, 5.6], melts: [melts, 6.1], melted: [melted, 8.7], pun: [pun[0], 6.8], dries: [dries, 8.95], dried: [dried, 10.85], gone: [pun[1], 10.65], ends: [ends, 11.1] })
    .forEach(([what, [is, wanted]]) => near(is, wanted, 0.001, what));
});

// A phone upright, one on its side with the flake at the left, and a computer.
for (const [name, where] of Object.entries({
  'a phone': { x: 195, y: 226, radius: 171, width: 390, height: 664 },
  'a phone on its side': { x: 180, y: 190, radius: 130, width: 844, height: 340 },
  'a computer': { x: 640, y: 270, radius: 215, width: 1280, height: 720 },
})) test(`the way down on ${name}: it starts as it lies on the page, moves without a jump, and lands flat in the middle of the width`, () => {
  const place = layOut(where);
  const { far, width, height, radius } = place;
  const onPage = ([x, y, z]) => [width / 2 + (x * far) / (far - z), height / 2 - (y * far) / (far - z)];
  const first = pose(0, place);
  onPage(first.at).forEach((v, i) => near(v, [where.x, where.y][i], 0.01, 'its middle'));
  near(first.turn, 0, 0, 'how far it has turned');
  [[first.right, [1, 0, 0]], [first.top, [0, 1, 0]], [first.out, [0, 0, 1]]].forEach(([is, wanted]) => is.forEach((v, i) => near(v, wanted[i], 1e-9, 'it faces the person')));
  first.bend.forEach((v) => near(v, 0, 1e-9, 'it is flat'));

  assert.deepEqual([first.held, pose(2.4, place).held], [0, 1], 'the ground holds it only later');

  let before = first;
  for (let t = 1 / 60; t <= TIMES.ends; t += 1 / 60) {
    const now = pose(t, place);
    assert.ok(Math.hypot(...now.at.map((v, i) => v - before.at[i])) < 0.045 * radius, `it jumps at ${t.toFixed(2)}`);
    assert.ok(Math.hypot(...now.out.map((v, i) => v - before.out[i])) < 0.06, `it flips at ${t.toFixed(2)}`);
    for (const v of [now.right, now.top, now.out]) near(Math.hypot(...v), 1, 1e-9, 'a direction');
    near(dot(now.right, now.top), 0, 1e-9, 'across');
    near(dot(now.right, now.out), 0, 1e-9, 'across');
    before = now;
  }
  const lying = pose(TIMES.lands, place);
  assert.equal(JSON.stringify(pose(TIMES.melts, place)), JSON.stringify(lying), 'it lies still');
  near(onPage(lying.at)[0], width / 2, 0.01, 'the middle of the width');
  lying.at.forEach((v, i) => near(v, place.land[i], 0.01, 'on the ground'));
  lying.out.forEach((v, i) => near(v, UP[i], 1e-9, 'flat on the ground'));
  near(dot(UP, AWAY), 0, 1e-9, 'the ground');
  const [, bottom] = onPage(lying.at.map((v, i) => v - AWAY[i] * radius));
  assert.ok(bottom <= height && place.room > 0.25 * height, `${bottom} of ${height}, ${place.room} free above it`);
});

test('F11: the puns are word for word those of the spec, in its order, from any of them, and round again', () => {
  const wanted = ['Easy come, easy thaw.', 'You’ll be mist.', 'No two melt alike.', 'Ice work.', 'That was pretty cool.', 'Snow long, for now.'];
  assert.deepEqual(PUNS, wanted);
  for (let first = 0; first < 6; first++) {
    const next = punsFrom(first);
    assert.deepEqual(Array.from({ length: 7 }, next), [...wanted.slice(first), ...wanted.slice(0, first), wanted[first]]);
  }
});

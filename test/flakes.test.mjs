// 7: the flakes of ours that the title shows, held to the same proof as any other design.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromData } from '../src/design.js';
import { FLAKES } from '../src/flakes.js';
import { unfold } from '../src/geometry.js';
import { hole, provePaperMatches, proveReloads, proveWithinLimits } from './designs.mjs';

const designs = FLAKES.map((cuts, i) => {
  const { ok, design, message } = fromData({ version: 4, cuts });
  assert.ok(ok, `flake ${i + 1}: ${message}`);
  return design;
});

test('7: all five flakes pass every paper limit, load as saved designs, and match the paper', () => {
  designs.forEach((design, i) => {
    provePaperMatches(design, `flake ${i + 1}`);
    proveWithinLimits(design, `flake ${i + 1}`);
    proveReloads(design, `flake ${i + 1}`);
  });
});

test('there are five different flakes, one with hearts and one with an open center, each cut in two halves', () => {
  assert.equal(new Set(designs.map(({ outline }) => JSON.stringify(unfold(outline)))).size, 5);
  assert.equal(designs.filter(hole).length, 1);
  assert.ok(FLAKES.some((cuts) => cuts.some(({ shape }) => shape === 'heart')));
  for (const cuts of FLAKES) assert.equal(cuts.length % 2, 0);
});

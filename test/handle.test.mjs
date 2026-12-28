// Criterion 15: the handle, for every shape: where it is, what takes it, and that it resizes in every view.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SHAPES } from '../src/config.js';
import { VALLEY, dist, toPanel, unfold } from '../src/geometry.js';
import { chooseHandle, handleOf, isOnHandle, sizeFor } from '../src/handle.js';
import { middleOf, resize } from '../src/placing.js';
import { newDesign, tryCut } from '../src/rules.js';
import { arrange, arrangeFolded, arrangeWide } from '../src/view.js';
import { open } from './browser.mjs';
import { polar, turn } from './drawing.mjs';
import { apart, computer } from './screen.mjs';
import { sizesOf } from './support.mjs';

const EDGES = ['point', 'valley'];
const PHONE_AREAS = [[390, 344], [375, 230], [360, 242], [360, 322], [412, 430], [544, 340]]; // with the sheet open
const COMPUTER_AREAS = [[688, 536], [712, 704], [968, 656]];

/** Every view of a drawing area, as the handle sees it, with the round buttons there. */
function views() {
  const lie = ({ x, y, scale }, degrees, size, more) => ({
    toArea: (p) => { const [a, b] = turn([p], degrees)[0]; return [x + a * scale, y - b * scale]; }, size, whole: false, half: false, ...more,
  });
  const small = ([, h]) => ({ place: [52, h - 52], r: 46 });
  const turnButton = ([w, h]) => ({ place: [w - 38, h - 38], r: 30 });
  return [
    ...PHONE_AREAS.flatMap((size) => [
      ...[90, 60].map((degrees) => [`the close-up at ${size}, ${degrees}`, lie(arrange(...size, false).main, degrees, size), [small(size), turnButton(size)]]),
      ...[90, 60].map((degrees) => [`the whole flake at ${size}, ${degrees}`, lie(arrange(...size, true).main, degrees, size, { whole: true }), [small(size)]]),
      [`folded at ${size}`, lie(arrangeFolded(...size), 75, size, { half: true }), [small(size)]],
    ]),
    ...COMPUTER_AREAS.flatMap((size) => [
      [`a computer at ${size}`, lie(arrangeWide(...size), 90, size, { whole: true }), []],
      [`folded on a computer at ${size}`, lie(arrangeFolded(...size), 75, size, { half: true }), [small(size)]],
    ]),
  ];
}

test('15: every shape at three sizes, anywhere on both creases, in 36 views: the handle is whole, under no button, apart from the middle, and follows the size', (t) => {
  let seen = 0;
  const corners = new Set();
  const all = views();
  const uncut = newDesign();
  for (const [shape] of Object.entries(SHAPES)) {
    for (const height of sizesOf(shape)) {
      for (const edge of EDGES) {
        const length = edge === 'point' ? 100 : 100 * VALLEY[0];
        for (let at = 10; at < length - height; at += 7) {
          const cut = { type: 'shape', shape, edge, at, height };
          if (!tryCut(uncut, cut, { quick: true }).ok) continue;
          for (const [name, lie, covers] of all) {
            const what = () => `${name}: ${JSON.stringify(cut)}`;
            const handle = chooseHandle(cut, lie, covers);
            const now = handleOf(cut, handle, lie);
            const { place, frame: [left, top, right, bottom] } = now;
            assert.ok(place.every((v, k) => v >= 22 && v <= lie.size[k] - 22), `${what()} is cut off`);
            for (const one of covers) assert.ok(dist(place, one.place) >= 22 + one.r, `${what()} is under a button`);
            assert.ok(Math.abs(Math.min(...[left, right].map((x) => Math.abs(place[0] - x))) - 14) < 1e-6 && Math.abs(Math.min(...[top, bottom].map((y) => Math.abs(place[1] - y))) - 14) < 1e-6, what());
            if (lie.half) assert.equal(handle.corner[0], edge === 'point' ? -1 : 1, `${what()} is on the paper side`);
            corners.add(String(handle.corner));
            // The middle of the shape moves it, and the handle does not.
            assert.ok(isOnHandle(place, now) && !isOnHandle(lie.toArea(toPanel(middleOf(cut), handle.copy)), now) && !isOnHandle([left + 1, top + 1].map((v, k) => (v + [right, bottom][k] - 1) / 2), now), what());
            const size = height > 24 ? height - 7.3 : height + 7.3;
            const other = resize(cut, size);
            const there = handleOf(other, handle, lie).place;
            assert.ok(Math.abs(sizeFor(cut, handle, lie, there) - size) < 1e-6, what());
            seen++;
          }
        }
      }
    }
  }
  t.diagnostic(`${seen} places, corners used: ${[...corners].join(' and ')}`);
  assert.ok(seen > 20000 && corners.size > 1, `${seen}, ${[...corners]}`);
});

test('a near miss takes the handle outside the frame only', () => {
  const now = { frame: [100, 100, 150, 160], place: [164, 174] };
  for (const [touch, takes] of [[[164, 174], true], [[190, 190], true], [[199, 174], true], [[201, 174], false], [[164, 138], true], [[148, 160], true], [[145, 155], false], [[125, 130], false]]) {
    assert.equal(isOnHandle(touch, now), takes, String(touch));
  }
});

const WAYS = {
  'the close-up by touch': [{}],
  'the whole flake by touch': [{}, (app) => app.press('#small')],
  'Folded by touch': [{}, (app) => app.press('#fold')],
  'Surprise by touch': [{}, (app) => app.mode('surprise')],
  'a computer by mouse': [computer()],
};
Object.entries(WAYS).forEach(([where, [options, prepare]], way, { length }) => {
  test(`15: in ${where}, one handle shows, a drag from it resizes, one from the middle of the shape moves it, and it is cut as the engine cuts it`, async () => {
    const app = await open(options);
    const { page } = app;
    await prepare?.(app);
    const folded = /^(Folded|Surprise)/.test(where);
    const own = Object.keys(SHAPES).filter((_, i) => i % length === way);
    for (const [i, shape] of own.entries()) {
      const wanted = sizesOf(shape)[(i + way) % 3];
      if (wanted === 24) { // as on a page that has set no size yet
        await page.reload();
        await prepare?.(app);
      }
      await app.shapes(shape);
      const crease = i % 2 ? 30 : 0;
      assert.equal(await app.size(wanted), wanted);
      if (i % 2) await page.keyboard.press('ArrowRight');
      const what = `${where}: ${shape} ${wanted}`;
      const middle = async () => { const { at, height } = await app.waiting(); return at + height / 2; };
      // From its middle, to where it can be cut nearest to half way out.
      const there = Array.from({ length: 80 }, (_, k) => 54 + (k % 2 ? k : -k) / 4)
        .find((r) => tryCut(newDesign(), { type: 'shape', shape, edge: EDGES[i % 2], at: r - wanted / 2, height: wanted }).ok);
      await app.drag([polar(await middle(), crease), polar(there, crease)]);
      let now = await app.waiting();
      assert.ok(Math.abs(now.height - wanted) < 0.01 && Math.abs(await middle() - there) < 0.1, `${what}: ${JSON.stringify(now)}`);
      assert.equal(await page.locator('#size:visible').count(), 1);
      const [x, y] = await app.handle();
      assert.equal(await page.evaluate(([a, b]) => document.elementFromPoint(a, b).id, [x, y]), 'stage', `${what}: a button covers it`);
      await app.pull(wanted > 24 ? -5 : 5);
      now = await app.waiting();
      assert.ok(wanted > 24 ? now.height < wanted - 1 : now.height > wanted + 1, `${what} is now ${now.height}`);
      assert.ok(Math.abs(await middle() - there) < 0.1, `${what}: the middle has moved to ${await middle()}`);
      await app.pull(wanted > 24 ? 5 : -5);
      const { height } = await app.waiting();
      assert.ok(Math.abs(height - wanted) < 0.1, `${what} comes back as ${height}`);
      const made = tryCut(newDesign(), { type: 'shape', shape, edge: EDGES[i % 2], at: there - height / 2, height });
      const id = await page.isVisible('#cut-out') ? 'cut-out' : 'cut';
      assert.deepEqual([made.ok, await app.ready(id)], [true, true], `${what}: ${await app.message()}`);
      await app.press(`#${id}`);
      if (!folded) assert.ok(apart(await app.flake(), unfold(made.design.outline)) < 0.1, what);
      await app.press('#undo');
      assert.equal(await app.count(), 0);
    }
    assert.deepEqual(app.errors, []);
  });
});

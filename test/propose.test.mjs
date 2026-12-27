// Every cut is proposed first: Freehand's dots, drawing again, and Flip cut, with real touches.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAMOND, open } from './browser.mjs';
import { circle, polar, randomStroke, trace } from './drawing.mjs';
import { inside, nearest, sidesOf } from './fold-checker.mjs';
import { PHONES, apart, phone, refused } from './screen.mjs';
import { seeded } from './support.mjs';

const MIDDLE = 'The blue part falls away. Flip it, or tap Cut';
const names = async (app) => (await app.dots()).map((d) => d.name);
const flips = (app) => app.page.isVisible('#flip');
/** Straight across both main panels, meeting the creases at their sides `r` from the center. */
const across = (r) => [-33, 33].map((a) => [r * Math.cos(Math.PI / 6), r * Math.cos(Math.PI / 6) * Math.tan((a * Math.PI) / 180)]);
/** Along a circle round the center, which stays on the paper further out than a straight line. */
const around = (r) => trace((t) => polar(r, 72 * (t - 0.5)), 40);
const round = (flake) => flake.filter((loop) => inside([0, 0], [loop])).length - 1;
const size = (loop) => Math.max(...loop.map((p) => Math.hypot(...p)));

/** The tinted paper in every panel, as loops on the flake. */
async function tinted(app) {
  const falls = await app.copies('main', 'fall');
  const m = await app.page.evaluate(() => { const { a, b, c, d, e, f } = document.querySelector('#main .paper').getScreenCTM().inverse(); return [a, b, c, d, e, f]; });
  return falls.map((loop) => loop.map(([x, y]) => [m[0] * x + m[2] * y + m[4], -(m[1] * x + m[3] * y + m[5])]));
}
const covers = (loops, p) => loops.some((loop) => inside(p, [loop]));

/** Tap Cut, and hold the paper that goes to the tint, place by place. Returns how many places went. */
async function cutTinted(app) {
  const [old, tint, count] = [await app.flake(), await tinted(app), await app.count()];
  const near = nearest(tint.flatMap((loop) => sidesOf(loop)));
  await app.page.tap('#cut');
  assert.equal(await app.count(), count + 1, await app.message());
  const flake = await app.flake();
  let gone = 0;
  for (let x = -98; x < 98; x += 1.7) {
    for (let y = -98; y < 98; y += 1.7) {
      if (near([x, y]) < 0.1 || !inside([x, y], old)) continue;
      const cut = !inside([x, y], flake);
      gone += cut;
      assert.equal(cut, covers(tint, [x, y]), `at ${x}, ${y}`);
    }
  }
  return gone;
}

for (const size1 of PHONES) {
  test(`C1: at ${size1.join(' by ')}, a line across both panels 24 mm out waits with the middle tinted, and Cut leaves one hole`, async () => {
    const app = await open(phone(size1));
    const before = await app.flake();
    await app.drag(across(24));
    assert.deepEqual([await app.count(), await app.ink(), await app.hint(), await flips(app)], [0, 'live', MIDDLE, true]);
    const tint = await tinted(app);
    assert.deepEqual([[5, 1], [60, 3]].map((p) => covers(tint, p)), [true, false]);
    assert.ok(await cutTinted(app) > 200);
    const flake = await app.flake();
    assert.deepEqual([flake.length, round(flake)], [2, 1]);
    assert.ok(apart([flake[0]], before) < 0.01, 'the outside is as it was');
    assert.equal(Number(await app.page.getAttribute('#main .keep', 'r')), 0, 'no more tint around the center');
    assert.deepEqual(app.errors, []);
  });
}

test('C2: 80 mm out the outside goes first, and Flip cut moves the tint and what Cut removes', async () => {
  for (const [r, first] of [[24, 'middle'], [70, 'outside'], [80, 'outside']]) {
    for (const flipped of [false, true]) {
      const app = await open();
      await app.drag(around(r), { steps: 1 });
      const expected = (first === 'middle') !== flipped;
      if (flipped) await app.page.tap('#flip');
      await app.settle();
      const tint = await tinted(app);
      assert.deepEqual([[5, 1], [85, 3]].map((p) => covers(tint, p)), [expected, !expected], `${r}, flipped ${flipped}`);
      assert.ok(await flips(app));
      if (r === 80 && flipped) {
        // On Easy, the ring left at 80 mm is thinner than 8 mm, so this one can be flipped but not cut.
        await refused(assert, app, 'That leaves a strip too thin to survive. Leave more paper here.', () => app.page.locator('#cut').tap({ force: true }));
        await app.page.tap('#flip');
        assert.ok(await app.ready());
        continue;
      }
      assert.ok(await cutTinted(app) > 100);
      assert.equal(round(await app.flake()), expected ? 1 : 0);
    }
  }
});

test('C3: a bite, a notch and a trimmed corner have no Flip cut', async () => {
  const app = await open();
  for (const stroke of [DIAMOND, [[60, 5], [66, 14], [104, 20]], [[104, -20], [84, 0], [104, 20]]]) {
    await app.drag(stroke);
    assert.ok(await app.ready(), await app.message());
    assert.equal(await flips(app), false);
    assert.equal((await app.copies('main', 'fall')).length, 12);
  }
});

test('C4, C5, C6: one hole is made, enlarged, bitten and undone, and never joined to the outside', async () => {
  const app = await open();
  await app.level('medium');
  const seen = [await app.drawn()];
  const cut = async () => {
    await app.page.tap('#cut');
    seen.push(await app.drawn());
    const flake = await app.flake();
    assert.equal(round(flake), 1);
    return flake.find((loop, i) => i && inside([0, 0], [loop]));
  };
  await app.drag(around(22), { steps: 1 });
  const small = await cut();
  // Nearer the outside than the old hole, but still near the center.
  await app.drag(around(32), { steps: 1 });
  assert.equal(await app.hint(), MIDDLE);
  const large = await cut();
  assert.ok(size(large) > size(small) + 8);
  // A bite out of its edge.
  await app.drag(trace((t) => polar(28 + 20 * Math.sin(Math.PI * t), 26 * (t - 0.5) + 15), 40), { steps: 1 });
  assert.equal(await flips(app), false);
  assert.ok(await app.ready(), await app.message());
  assert.ok(size(await cut()) > size(large) + 5);

  await app.drag([[24, 6], [70, 14], [108, 20]]);
  const text = 'That would cut the flake into pieces. Stop before the center hole.';
  assert.deepEqual([await app.message(), await app.ink(), await flips(app)], [text, 'waiting', false]);
  await refused(assert, app, text, () => app.page.locator('#cut').tap({ force: true }));
  await app.page.tap('#cancel');

  for (let i = 2; i >= 0; i--) {
    await app.page.tap('#undo');
    assert.equal(await app.drawn(), seen[i]);
  }
  await app.page.tap('#redo');
  assert.equal(await app.drawn(), seen[1]);
});

test('C6: Undo takes back a flip before the line, and the choice stays while dots are moved', async () => {
  const app = await open();
  await app.drag(around(30), { steps: 1 });
  const middleGoes = async () => covers(await tinted(app), [5, 1]);
  assert.ok(await middleGoes());
  await app.page.tap('#flip');
  assert.ok(!(await middleGoes()));
  await app.page.tap('#undo');
  assert.ok(await middleGoes() && (await app.dots()).length);
  await app.page.tap('#redo');
  assert.ok(!(await middleGoes()));
  const { at } = (await app.dots())[0];
  await app.drag([at, [at[0], at[1] - 12]], { onPage: true });
  assert.ok(!(await middleGoes()) && await flips(app));
  for (let i = 0; i < 3; i++) await app.page.tap('#undo');
  assert.deepEqual([(await app.dots()).length, await app.count(), await app.ready('undo')], [0, 0, false]);
});

test('C7: Line and Curve split the flake too, move their dots, flip and cut', async () => {
  for (const tool of ['line', 'curve']) {
    const app = await open();
    await app.tool(tool);
    await app.drag([[28, 0], polar(28, 28)]);
    assert.deepEqual([await app.hint(), await flips(app), await app.ready()], [MIDDLE, true, true], tool);
    const { at } = (await app.dots())[0];
    const [, y] = await app.place([36, 0]);
    await app.drag([at, [at[0], y]], { onPage: true });
    await app.page.tap('#flip');
    assert.ok(covers(await tinted(app), [70, 3]));
    await app.page.tap('#flip');
    assert.ok(await cutTinted(app) > 200);
    assert.equal(round(await app.flake()), 1);
  }
});

test('C7: by keyboard, Flip cut is a Tab away, and which piece falls away is said', async () => {
  const app = await open({ hasTouch: false, isMobile: false });
  const { page } = app;
  const said = async () => { await page.waitForTimeout(80); return page.textContent('#said'); };
  await app.page.click('#tool');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await page.focus('#stage');
  const press = async (...keys) => { for (const key of keys) await page.keyboard.press(key); };
  // The scissors point starts 60 up. Go down to 30, then right to the other crease.
  await press(...Array(6).fill('Shift+ArrowDown'), 'Enter', ...Array(3).fill('Shift+ArrowRight'), 'Enter');
  assert.deepEqual([(await names(app)).length, await flips(app)], [2, true]);
  assert.equal(await said(), 'The middle falls away.');
  for (let i = 0; i < 9 && (await page.evaluate(() => document.activeElement.id)) !== 'flip'; i++) await press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'flip');
  await press('Enter');
  assert.equal(await said(), 'The outside falls away.');
  await press('Space');
  assert.equal(await said(), 'The middle falls away.');
  await press('Tab', 'Enter');
  assert.deepEqual([await app.count(), round(await app.flake()), await page.evaluate(() => document.activeElement.id)], [1, 1, 'stage']);
  // If the line goes while Flip cut has focus, the flake takes it.
  await press('Control+z', 'Enter', ...Array(3).fill('Shift+ArrowLeft'), 'Enter');
  assert.ok(await flips(app), String(await names(app)));
  await page.focus('#flip');
  await press('Control+z');
  assert.deepEqual([await flips(app), await page.evaluate(() => document.activeElement.id)], [false, 'stage']);
});

test('C9: a circle round the center in the whole view is one centered hole', async () => {
  const app = await open();
  await app.page.tap('#small');
  await app.cut(circle([0, 0], 24, 0.1), { steps: 1 });
  const flake = await app.flake();
  assert.deepEqual([await app.count(), flake.length, round(flake)], [1, 2, 1]);
  for (const p of flake[1]) assert.ok(Math.abs(Math.hypot(...p) - 24) < 2);
});

test('C9: a large circle round the center waits with the middle tinted too, and can be flipped', async () => {
  const app = await open();
  await app.page.tap('#small');
  await app.drag(circle([0, 0], 45, 0.1), { steps: 1 });
  const middleGoes = async () => { const tint = await tinted(app); return [[5, 1], [85, 3]].map((p) => covers(tint, p)); };
  assert.deepEqual([await middleGoes(), await app.hint(), await app.ready()], [[true, false], MIDDLE, true]);
  await app.page.tap('#flip');
  assert.deepEqual(await middleGoes(), [false, true]);
  await app.page.tap('#undo');
  assert.ok(await cutTinted(app) > 500);
  assert.equal(round(await app.flake()), 1);
});

test('a splitting line says which piece falls away, not that it was tidied or crossed a fold', async () => {
  const app = await open();
  // Both of these are so on other lines: one more corner than Easy can take, and a part in the next panel.
  for (const stroke of [
    [polar(40, 30), polar(46, 25), polar(38, 20), polar(47, 14), polar(38, 8), polar(46, 4), [40, 0]],
    [polar(40, 0), polar(40, 15), polar(40, 30), polar(48, 38), polar(56, 50)],
  ]) {
    await app.drag(stroke);
    assert.deepEqual([await app.message(), await app.hint(), await flips(app)], ['', MIDDLE, true]);
  }
});

test('flipped to keep only a tiny middle, a line says to flip it back', async () => {
  const app = await open();
  await app.drag(across(18));
  assert.ok(await app.ready());
  await app.page.tap('#flip');
  await refused(assert, app, 'That would leave only a tiny middle. Flip the cut to make a hole.', () => app.page.locator('#cut').tap({ force: true }));
  await app.page.tap('#flip');
  assert.ok(await app.ready());
});

test('C11: Freehand dots are never closer than 28 points, moving any of them changes the line, and Cut makes what is shown', async (t) => {
  const random = seeded(11);
  let [tried, least, dots] = [0, Infinity, 0];
  const app = await open();
  await app.level('hard');
  while (tried < 12) {
    await app.drag(randomStroke(random), { steps: 1 });
    if (!(await app.page.isVisible('#cut'))) continue;
    tried++;
    const places = await app.dots();
    dots += places.length;
    places.forEach(({ at, width, height }, i) => {
      assert.deepEqual([width, height].map(Math.round), [32, 32]);
      for (const other of places.slice(i + 1)) least = Math.min(least, Math.hypot(at[0] - other.at[0], at[1] - other.at[1]));
    });
    for (const { name } of places) {
      const line = await app.copies('main');
      const { at } = (await app.dots()).find((dot) => dot.name === name) ?? {};
      if (!at) continue;
      const centre = await app.place([0, 0]);
      const inward = [0, 1].map((k) => at[k] + ((centre[k] - at[k]) * 22) / Math.hypot(centre[0] - at[0], centre[1] - at[1]));
      await app.drag([at, inward], { onPage: true });
      // A middle dot at its limit can only stay, and says so.
      if (await app.message() !== 'That is as tight as scissors can turn through 12 layers.') assert.notDeepEqual(await app.copies('main'), line, name);
      await app.page.tap('#undo');
    }
    if (await app.ready()) {
      await cutTinted(app);
      await app.page.tap('#undo');
    }
  }
  t.diagnostic(`${dots} dots on ${tried} lines, the nearest two ${least.toFixed(1)} points apart`);
  assert.ok(least >= 27.9 && dots > 30, `${least}, ${dots}`);
});

test('C12: with a line waiting, a new stroke takes its place in all three tools, and one Undo brings the old one back', async () => {
  for (const tool of ['free', 'line', 'curve']) {
    const app = await open();
    await app.tool(tool === 'free' ? 'line' : 'free').then(() => app.tool(tool));
    // A Line and a Curve between two creases are finished in one drag.
    const [first, second] = tool === 'free' ? [DIAMOND, [[30, 0], [38, -10], [50, 0]]] : [[[40, 0], polar(46, 28)], [[60, 0], polar(52, -28)]];
    const before = await app.drawn();
    await app.drag(first);
    const old = [await app.copies('main'), await app.dots()];
    await app.drag(second);
    assert.notDeepEqual(await app.copies('main'), old[0], tool);
    assert.ok((await app.dots()).length >= 2);
    await app.page.tap('#undo');
    assert.deepEqual([await app.copies('main'), await app.dots()], old, `${tool}: back where it was`);
    await app.page.tap('#redo');
    assert.notDeepEqual(await app.copies('main'), old[0]);
    assert.deepEqual([await app.count(), await app.drawn()], [0, before]);
    await app.page.tap('#cut');
    assert.equal(await app.count(), 1);
  }
});

test('C12: a stroke begun just outside a Freehand dot starts again, and one begun on it moves the dot', async () => {
  const app = await open();
  await app.drag(DIAMOND);
  const [, corner] = await app.dots();
  assert.equal(corner.name, 'Corner dot 1');
  await app.drag([corner.at, [corner.at[0] - 6, corner.at[1] - 8]], { onPage: true });
  assert.equal((await names(app)).length, 3);
  await app.page.tap('#undo');
  const from = [corner.at[0] - 18, corner.at[1]];
  await app.slide([from, [from[0], from[1] + 40]], { onPage: true });
  await app.settle();
  assert.equal(await app.hint(), 'Lift your finger to see the cut');
  assert.equal((await app.dots()).length, 0, 'the old line is out of the way');
  await app.lift();
});

test('a redraw that is dropped leaves the old dots in their panel', async () => {
  for (const tool of ['line', 'curve']) {
    const app = await open();
    await app.tool(tool);
    await app.drag([[40, 0], polar(46, 28)]);
    const old = await app.dots();
    for (const drop of ['touchCancel', 'a second finger', 'lifted where it began']) {
      const [a, b] = await Promise.all([[60, 0], polar(66, -26)].map(app.place));
      await app.slide([a, b, ...(drop.startsWith('lifted') ? [a] : [])], { onPage: true });
      await app.settle();
      if (drop === 'touchCancel') await app.touch(drop);
      else if (drop === 'a second finger') await app.touch('touchStart', b, [100, 300]);
      await app.lift().catch(() => {});
      await app.settle();
      assert.deepEqual(await app.dots(), old, `${tool}, ${drop}`);
    }
  }
});

test('a refused stroke leaves the waiting line as it was, and shows beside it', async () => {
  const app = await open();
  await app.drag(DIAMOND);
  const old = [await app.copies('main'), await app.dots()];
  await refused(assert, app, 'Scissors have to start and finish at an edge. Take the line to an edge.', () => app.drag([[28, 6], [38, 10]]));
  assert.deepEqual([await app.copies('main'), await app.dots()], old);
  assert.equal((await app.copies('main', 'wrong')).length, 1);
  assert.ok(await app.ready());
  await app.page.tap('#cut');
  assert.equal(await app.count(), 1);
});

test('a waiting Freehand line keeps to its place when the view changes, and gives the same cut', async () => {
  const flakes = [];
  for (const act of [[], ['turn'], ['#small'], ['turn', '#small']]) {
    const app = await open();
    await app.drag(around(26), { steps: 1 });
    for (const one of act) await (one === 'turn' ? app.turn() : app.page.tap(one));
    const least = 28 - 0.1;
    const places = (await app.dots()).map((d) => d.at);
    places.forEach((a, i) => places.slice(i + 1).forEach((b) => assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) >= least)));
    await app.page.tap('#cut');
    flakes.push(await app.flake());
  }
  for (const flake of flakes) assert.ok(apart(flakes[0], flake) < 0.01);
});

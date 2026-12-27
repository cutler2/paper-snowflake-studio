// Freehand on the phone screen, with real touches. Numbers in names are the spec's criteria.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAMOND, open } from './browser.mjs';
import { circle, heart, mirror, polar, randomStroke, through, trace, turn } from './drawing.mjs';
import { nearest, sidesOf, worstGap } from './fold-checker.mjs';
import { PHONES, apart, phone, refused, scaleOf } from './screen.mjs';
import { seeded } from './support.mjs';

test('1: it opens on Easy with an uncut close-up of the top point, a dashed start and the whole flake', async () => {
  const app = await open();
  assert.equal(await app.count(), 0);
  assert.equal(await app.page.textContent('#count'), 'Cuts: 0 of 3');
  assert.equal(await app.page.textContent('#level'), 'Easy');
  assert.equal(await app.page.textContent('#tool'), 'Draw');
  assert.equal(await app.hint(), 'Draw from one fold line to the next');
  const [tip, centre] = [await app.place([100, 0]), await app.place([0, 0])];
  const area = await app.page.locator('#area').boundingBox();
  assert.ok(Math.abs(tip[0] - 195) < 1 && Math.abs(centre[0] - 195) < 1 && tip[1] > area.y && centre[1] < area.y + area.height);
  assert.equal((await app.flake()).length, 1);
  assert.equal(await app.ink(), 'start');
  assert.notEqual(await app.page.evaluate(() => getComputedStyle(document.querySelector('#main .line')).strokeDasharray), 'none');
  const box = await app.page.locator('#small').boundingBox();
  const whole = await app.page.evaluate(() => { const b = document.querySelector('#small .paper').getBoundingClientRect(); return [b.x, b.y, b.right, b.bottom]; });
  assert.ok(whole[0] > box.x && whole[1] > box.y && whole[2] < box.x + box.width && whole[3] < box.y + box.height);
  // The start goes at the first touch, and is itself a cut that can be made.
  const [start] = await app.copies('main');
  await app.touch('touchStart', [195, 300]);
  await app.settle();
  assert.equal((await app.copies('main')).length, 0);
  await app.lift();
  await app.drag(start, { onPage: true });
  assert.equal(await app.count(), 1, await app.message());
  assert.equal((await app.copies('main')).length, 0);
  assert.deepEqual(app.errors, []);
});

test('2: while the finger moves the line is in all twelve panels, and lifting makes one cut', async () => {
  const app = await open();
  await app.slide([[46, 0], [62, 13], [70, 8]]);
  await app.settle();
  assert.equal(await app.count(), 0);
  assert.equal(await app.hint(), 'Lift your finger to cut');
  const stroke = through([46, 0], [62, 13], [70, 8]);
  for (const picture of ['small', 'main']) {
    const copies = await app.copies(picture);
    assert.equal(copies.length, 12);
    const m = await app.page.evaluate((id) => {
      const { a, b, c, d, e, f } = document.querySelector(`#${id} .paper`).getScreenCTM().inverse();
      return [a, b, c, d, e, f];
    }, picture);
    const onFlake = copies.map((line) => line.map(([x, y]) => [m[0] * x + m[2] * y + m[4], -(m[1] * x + m[3] * y + m[5])]));
    // Each copy is the stroke, turned or mirrored, and no two are in the same place.
    const meant = Array.from({ length: 6 }, (_, k) => [stroke, mirror(stroke)].map((line) => turn(line, 60 * k))).flat();
    const found = meant.map((line) => onFlake.findIndex((copy) =>
      Math.max(worstGap(sidesOf(copy, false), sidesOf(line, false)), worstGap(sidesOf(line, false), sidesOf(copy, false))) < 1));
    assert.equal(new Set(found).size, 12, `${picture}: ${found}`);
    assert.ok(!found.includes(-1));
  }
  await app.drag([[70, 8], [80, 0]]).catch(() => {}); // a new touch, which drops the first stroke
  await app.page.reload();
  await app.drag(DIAMOND);
  assert.equal(await app.count(), 1);
  assert.equal(await app.message(), '');
});

test('3, 4: the diamond is six whole diamonds, the same from either panel and in either view', async () => {
  const flakes = [];
  for (const whole of [false, true]) {
    for (const stroke of [DIAMOND, mirror(DIAMOND), ...(whole ? [turn(DIAMOND, 120), turn(mirror(DIAMOND), 240)] : [])]) {
      const app = await open();
      if (whole) await app.page.tap('#small');
      await app.drag(stroke);
      assert.equal(await app.count(), 1, await app.message());
      flakes.push(await app.flake());
    }
  }
  for (const flake of flakes) assert.ok(apart(flakes[0], flake) <= 0.5);
  assert.equal(flakes[0].length, 7);
  const meant = Array.from({ length: 6 }, (_, k) => [DIAMOND, mirror(DIAMOND)].map((l) => sidesOf(turn(l, 60 * k), false))).flat(2);
  const made = flakes[0].slice(1).flatMap((loop) => sidesOf(loop));
  assert.ok(Math.max(worstGap(made, meant), worstGap(meant, made)) <= 1.5);
});

test('5, 6: a heart across a crease, a long stroke with a tail, and a circle inside a panel', async () => {
  const app = await open();
  await app.drag(heart(62, 30, 0.2), { steps: 1 });
  assert.equal(await app.count(), 1, await app.message());
  assert.equal((await app.flake()).length, 7);
  await app.page.tap('#undo');
  await app.drag([...DIAMOND, [84, -2], [88, -5]]);
  assert.equal(await app.count(), 1);
  assert.equal(await app.message(), 'Your line crossed a fold, so one part was cut and the folds repeat it. Undo if it is not what you wanted.');
  await app.page.tap('#undo');
  await app.drag(circle(polar(60, 13), 7), { steps: 1 });
  assert.equal(await app.count(), 1);
  assert.equal(await app.message(), 'Scissors can only cut out a whole shape at a fold, so yours moved there.');
  const hole = (await app.flake()).slice(1).find((loop) => loop.every((p) => p[0] > 40 && Math.abs(p[1]) < 10));
  const ys = hole.map((p) => p[1]);
  assert.ok(Math.abs(Math.max(...ys) + Math.min(...ys)) < 0.1, 'centered on the crease');
  // A heart across the crease but off its middle goes there too, and says so only if it went far.
  for (const [off, text] of [[2, ''], [5, 'Scissors can only cut out a whole shape at a fold, so yours moved there.']]) {
    await app.page.tap('#undo');
    await app.drag(heart(62, 30, 0.2).map(([x, y]) => [x, y + off]), { steps: 1 });
    assert.deepEqual([await app.count(), await app.message()], [1, text]);
    assert.equal((await app.flake()).length, 7);
  }
});

for (const size of PHONES) {
  test(`7: at ${size.join(' by ')}, an end 14 points short of an edge joins it and one 7 mm short does not`, async () => {
    const app = await open(phone(size));
    const scale = await scaleOf(app);
    await refused(assert, app, 'Scissors have to start and finish at an edge. Take the line to an edge.', () => app.drag([[46, 7], [62, 15], [80, 0]]));
    await app.drag([[46, 14 / scale], [62, 16], [80, 0]]);
    assert.equal(await app.count(), 1, await app.message());
    assert.equal((await app.flake()).length, 7);
  });
}

test('8: an even arch on Easy stays a curve, close to the stroke, and is not called tidied', async () => {
  const app = await open();
  const arch = trace((t) => [40 + 34 * t, 13 * Math.sin(Math.PI * t)], 40);
  await app.drag(arch, { steps: 1 });
  assert.equal(await app.count(), 1);
  assert.equal(await app.message(), '');
  const flake = (await app.flake()).flatMap((loop) => sidesOf(loop));
  assert.ok(Math.max(...arch.map(nearest(flake))) <= 1.5);
  const hole = (await app.flake()).slice(1).find((loop) => loop.every((p) => p[0] > 35 && Math.abs(p[1]) < 15));
  assert.ok(hole.length > 12, 'a smooth outline, not three lines');
  assert.ok(worstGap(sidesOf(hole), [sidesOf(arch, false), sidesOf(mirror(arch), false)].flat()) <= 1.5);
});

test('9: a second finger, an interruption or a tap cuts nothing and says nothing', async () => {
  const app = await open();
  const before = await app.design();
  const quiet = async (what) => {
    await app.settle();
    assert.deepEqual([await app.design(), await app.message(), await app.copies('main').then((c) => (c.length ? 'start' : ''))], [before, '', 'start'], what);
  };
  const at = await app.slide([[46, 0], [62, 13], [80, 0]]);
  await app.touch('touchStart', at, [100, 300]);
  await app.touch('touchMove', [at[0] + 30, at[1]], [130, 300]);
  await app.lift();
  await quiet('a second finger');
  await app.slide(DIAMOND);
  await app.touch('touchCancel');
  await quiet('an interruption');
  await app.tap([60, 5]);
  await quiet('a tap');
  await app.drag(DIAMOND);
  assert.equal(await app.count(), 1, 'and the next stroke works');
});

test('a stroke may start off the paper and pass under the small flake and Turn', async () => {
  const app = await open();
  const [a, b] = [await app.page.locator('#small').boundingBox(), await app.page.locator('#turn').boundingBox()];
  const over = [[a.x + 40, a.y - 40], [a.x + 40, a.y + 40], [b.x + 30, b.y + 30]];
  await app.slide([[20, 420], ...over], { onPage: true });
  await app.settle();
  assert.equal((await app.copies('main')).length, 12);
  await app.lift();
  assert.equal(await app.page.getAttribute('#turn', 'aria-label'), 'Turn. The fold line to a point is in the center');
  await app.page.reload();
  await app.drag([[104, -20], [70, 9], [104, 30]]);
  assert.equal(await app.count(), 1, await app.message());
});

test('19: every freehand refusal has its words, a dashed stroke and an outlined spot until the next touch', async () => {
  const app = await open();
  const cases = {
    'Scissors have to start and finish at an edge. Take the line to an edge.': [[50, 9], [70, 12]],
    'That would cut into the center, which holds the flake together. Stay outside the tinted area.': [[14, -1], [11, 9]],
    'That leaves a strip too thin to survive. Leave more paper here.': [[35, 0], [35, 17], [60, 17], [60, 0]],
    'That is too small to cut through 12 layers. Make it bigger.': [[50, 0], [53, 9], [56, 0]],
    'The line crosses itself. Try a simpler one.': [[40, 0], [60, 20], [60, 5], [40, 15], [34, 0]],
  };
  for (const [text, stroke] of Object.entries(cases)) {
    await refused(assert, app, text, () => app.drag(stroke));
    assert.equal(await app.ink(), 'refused');
    assert.equal((await app.copies('main')).length, 1, 'only where it was drawn');
    assert.equal((await app.copies('main', 'spot')).length, 1, text);
    assert.notEqual(await app.page.evaluate(() => getComputedStyle(document.querySelector('#main .line')).strokeDasharray), 'none');
    await app.touch('touchStart', [195, 300]);
    await app.settle();
    assert.deepEqual([(await app.copies('main')).length, await app.message()], [0, '']);
    await app.lift();
  }
  // One more than Easy can take, tidied.
  await app.drag([[40, 0], [42, 10], [49, 5], [54, 15], [60, 5], [66, 10], [68, 0]]);
  assert.equal(await app.message(), 'Tidied your cut so scissors can follow it. Undo if it is not what you wanted.');
  assert.equal(await app.count(), 1);
});

test('19: with all cuts used, a stroke draws nothing and says so, whatever the tool', async () => {
  const app = await open();
  await app.drag([[60, 0], [70, 11], [82, 0]]);
  await app.drag([[30, 0], [38, 9], [48, 0]]);
  await app.drag([polar(55, 30), polar(63, 21), polar(72, 30)]);
  assert.equal(await app.count(), 3, await app.message());
  for (const tool of ['free', 'line', 'curve']) {
    await app.tool(tool);
    await refused(assert, app, 'All 3 cuts are used. Undo one to change it.', () => app.slide(DIAMOND));
    assert.equal((await app.copies('main')).length, 0);
    await app.lift();
  }
});

test('the live line keeps to one frame and a cut to 300 ms, on a Hard flake with seven cuts and a processor 4 times slower', async (t) => {
  const app = await open();
  await app.level('hard');
  const random = seeded(23);
  for (let i = 0; i < 400 && (await app.count()) < 7; i++) await app.drag(randomStroke(random), { steps: 1 });
  assert.equal(await app.count(), 7);
  await app.cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  // Time the page's own work: handling a move with its drawing, and lifting.
  const { drawing, lifting } = await app.page.evaluate(async () => {
    const stage = document.getElementById('stage');
    const area = document.getElementById('area').getBoundingClientRect();
    stage.setPointerCapture = () => {};
    const send = (type, x, y) => stage.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true, pointerId: 9, clientX: area.x + x, clientY: area.y + y }));
    const real = window.requestAnimationFrame;
    const times = [];
    window.requestAnimationFrame = (f) => real((now) => {
      const began = performance.now();
      f(now);
      document.querySelector('#main .line').getBoundingClientRect();
      times.push(performance.now() - began);
    });
    send('pointerdown', 195, 160);
    for (let i = 0; i < 120; i++) {
      send('pointermove', 195 + 60 * Math.sin(i / 38), 160 + i);
      await new Promise((done) => { real(done); });
    }
    const began = performance.now();
    send('pointerup', 195, 280);
    document.querySelector('#main .paper').getBoundingClientRect();
    return { drawing: times.sort((a, b) => a - b), lifting: performance.now() - began };
  });
  const usual = drawing[Math.floor(drawing.length * 0.95)];
  t.diagnostic(`${drawing.length} frames: 95% within ${usual.toFixed(1)} ms; lifting took ${lifting.toFixed(0)} ms`);
  assert.ok(drawing.length > 50 && usual <= 16, `${usual} ms`);
  assert.ok(lifting <= 300, `${lifting} ms`);
});

// Freehand on the phone screen, with real touches. Numbers in names are the spec's criteria.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIAMOND, open } from './browser.mjs';
import { circle, heart, mirror, polar, through, trace, turn } from './drawing.mjs';
import { nearest, sidesOf, worstGap } from './fold-checker.mjs';
import { OFF_PAPER, PHONES, apart, phone, refused, scaleOf } from './screen.mjs';

test('1: it opens with an uncut close-up of the top point, a dashed start and the whole flake', async () => {
  const app = await open();
  assert.equal(await app.count(), 0);
  assert.equal(await app.page.textContent('#count'), '0 cuts');
  assert.deepEqual(await app.scale(), { label: null, full: 0, change: 0, by: 0, words: 'No cuts yet' });
  assert.equal(await app.page.textContent('#tool'), 'Draw');
  assert.equal(await app.hint(), 'Draw a line anywhere');
  const [tip, centre] = [await app.place([100, 0]), await app.place([0, 0])];
  const area = await app.page.locator('#area').boundingBox();
  assert.ok(Math.abs(tip[0] - 195) < 1 && Math.abs(centre[0] - 195) < 1 && tip[1] > area.y && centre[1] < area.y + area.height);
  assert.equal((await app.flake()).length, 1);
  assert.deepEqual([await app.ink(), await app.copies('main')], ['', []], 'nothing that looks like a cut');
  const box = await app.page.locator('#small').boundingBox();
  const whole = await app.page.evaluate(() => { const b = document.querySelector('#small .paper').getBoundingClientRect(); return [b.x, b.y, b.right, b.bottom]; });
  assert.ok(whole[0] > box.x && whole[1] > box.y && whole[2] < box.x + box.width && whole[3] < box.y + box.height);
  await app.cut(DIAMOND);
  assert.equal(await app.count(), 1, await app.message());
  assert.equal((await app.copies('main')).length, 0);
  assert.deepEqual(app.errors, []);
});

test('2: while the finger moves the line is in all twelve panels, lifting proposes one cut, and Cut makes it', async () => {
  const app = await open();
  await app.slide([[46, 0], [62, 13], [70, 8]]);
  await app.settle();
  assert.equal(await app.count(), 0);
  assert.equal(await app.hint(), 'Lift your finger to see the cut');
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
  const before = await app.drawn();
  await app.drag(DIAMOND);
  assert.deepEqual([await app.count(), await app.drawn(), await app.message()], [0, before, ''], 'nothing is cut yet');
  assert.equal(await app.hint(), 'Move the dots, draw it again, or tap Cut');
  assert.equal((await app.copies('main', 'fall')).length, 12);
  await app.page.tap('#cut');
  assert.equal(await app.count(), 1);
  assert.equal(await app.message(), '');
});

test('3, 4: the diamond is six whole diamonds, the same from either panel and in either view', async () => {
  const flakes = [];
  for (const whole of [false, true]) {
    for (const stroke of [DIAMOND, mirror(DIAMOND), ...(whole ? [turn(DIAMOND, 120), turn(mirror(DIAMOND), 240)] : [])]) {
      const app = await open();
      if (whole) await app.page.tap('#small');
      await app.cut(stroke);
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
  await app.cut(heart(62, 30, 0.2), { steps: 1 });
  assert.equal(await app.count(), 1, await app.message());
  assert.equal((await app.flake()).length, 7);
  await app.page.tap('#undo');
  await app.drag([...DIAMOND, [84, -2], [88, -5]]);
  assert.equal(await app.message(), 'Your line crossed a fold, so only one part of it is used.');
  await app.page.tap('#cut');
  assert.equal(await app.count(), 1);
  await app.page.tap('#undo');
  await app.drag(circle(polar(60, 13), 7), { steps: 1 });
  assert.equal(await app.message(), 'Scissors can only cut out a whole shape at a fold, so yours moved there.');
  await app.page.tap('#cut');
  assert.equal(await app.count(), 1);
  const hole = (await app.flake()).slice(1).find((loop) => loop.every((p) => p[0] > 40 && Math.abs(p[1]) < 10));
  const ys = hole.map((p) => p[1]);
  assert.ok(Math.abs(Math.max(...ys) + Math.min(...ys)) < 0.1, 'centered on the crease');
  // A heart across the crease but off its middle goes there too, and says so only if it went far.
  for (const [off, text] of [[2, ''], [5, 'Scissors can only cut out a whole shape at a fold, so yours moved there.']]) {
    await app.page.tap('#undo');
    await app.drag(heart(62, 30, 0.2).map(([x, y]) => [x, y + off]), { steps: 1 });
    assert.equal(await app.message(), text);
    await app.page.tap('#cut');
    assert.equal(await app.count(), 1);
    assert.equal((await app.flake()).length, 7);
  }
});

for (const size of PHONES) {
  test(`7: at ${size.join(' by ')}, an end 14 points short of an edge joins it, and so does one 7 mm short`, async () => {
    const app = await open(phone(size));
    const scale = await scaleOf(app);
    for (const short of [14 / scale, 7]) {
      await app.cut([[46, short], [62, 16], [80, 0]]);
      assert.equal(await app.count(), 1, await app.message());
      assert.equal((await app.flake()).length, 7);
      await app.page.tap('#undo');
    }
  });
}

test('8: an even arch stays a curve, close to the stroke, and is not called tidied', async () => {
  const app = await open();
  const arch = trace((t) => [40 + 34 * t, 13 * Math.sin(Math.PI * t)], 40);
  await app.drag(arch, { steps: 1 });
  assert.equal(await app.message(), '');
  await app.page.tap('#cut');
  assert.equal(await app.count(), 1);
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
    assert.deepEqual([await app.design(), await app.message(), (await app.copies('main')).length], [before, '', 0], what);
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
  // The same with a line waiting: it is still there, and nothing else has changed.
  const [waiting, dots, line] = [await app.design(), await app.dots(), await app.copies('main')];
  const still = async (what) => {
    await app.settle();
    assert.deepEqual([await app.design(), await app.message(), await app.dots(), await app.copies('main')], [waiting, '', dots, line], what);
  };
  await app.slide([[40, 4], [30, 12]]);
  await app.touch('touchStart', await app.place([30, 12]), [100, 300]);
  await app.lift();
  await still('a second finger');
  await app.slide([[40, 4], [30, 12]]);
  await app.touch('touchCancel');
  await still('an interruption');
  await app.tap([40, 4]);
  await still('a tap');
  await app.page.tap('#cut');
  assert.equal(await app.count(), 1, 'and it can be cut');
});

test('a stroke may start off the paper and pass under the small flake and Turn', async () => {
  const app = await open();
  const [a, b] = [await app.page.locator('#small').boundingBox(), await app.page.locator('#turn').boundingBox()];
  const over = [[a.x + 40, a.y - 40], [a.x + 40, a.y + 40], [b.x + 30, b.y + 30]];
  await app.slide([[20, 380], ...over], { onPage: true });
  await app.settle();
  assert.equal((await app.copies('main')).length, 12);
  await app.lift();
  assert.equal(await app.page.getAttribute('#turn', 'aria-label'), 'Turn. The fold line to a point is in the center');
  await app.page.reload();
  await app.cut([[104, -20], [70, 9], [104, 30]]);
  assert.equal(await app.count(), 1, await app.message());
});

test('19: a stroke that is off the paper or crosses itself is refused in words, with a dashed stroke and an outlined spot until the next touch', async () => {
  const app = await open();
  const cases = {
    'Draw on the paper.': OFF_PAPER,
    'The line crosses itself. Try a simpler one.': [[40, 0], [60, 20], [60, 5], [40, 15], [34, 0]],
  };
  for (const [text, stroke] of Object.entries(cases)) {
    await refused(app, text, () => app.drag(stroke));
    assert.equal(await app.ink(), 'refused');
    assert.deepEqual([(await app.copies('main', 'wrong')).length, (await app.copies('main')).length], [1, 0], 'only where it was drawn');
    assert.equal((await app.dots()).length, 0);
    assert.equal((await app.copies('main', 'spot')).length, 1, text);
    assert.notEqual(await app.page.evaluate(() => getComputedStyle(document.querySelector('#main .wrong')).strokeDasharray), 'none');
    await app.touch('touchStart', [195, 300]);
    await app.settle();
    assert.deepEqual([(await app.copies('main', 'wrong')).length, await app.message()], [0, '']);
    await app.lift();
  }
  // More than 8 lines.
  await app.drag([[40, 0], ...Array.from({ length: 11 }, (_, i) => [42 + 3 * i, i % 2 ? 6 : 10]), [76, 0]]);
  assert.equal(await app.message(), 'Tidied your cut so scissors can follow it. Move the dots or draw it again if it is not what you wanted.');
  await app.page.tap('#cut');
  assert.equal(await app.count(), 1);
});

test('19, C13: a stroke from edge to edge that cannot be cut waits, dashed and with its reason, and a dot can put it right', async () => {
  const app = await open();
  const cases = {
    'The center holds the flake together. Cut right across it to make a hole, or stay further out.': [[8, -1], [14, 5], [23, -1]],
    'That is too small to cut through 12 layers. Make it bigger.': [[50, 0], [52, 5], [54, 0]],
    'That leaves a strip too thin to survive. Leave more paper here.': [[35, 0], [35, 19], [60, 19], [60, 0]],
  };
  for (const [text, stroke] of Object.entries(cases)) {
    await app.drag(stroke);
    assert.equal(await app.message(), text);
    assert.equal(await app.ink(), 'waiting');
    assert.deepEqual([(await app.copies('main')).length, (await app.copies('main', 'spot')).length], [12, 1]);
    assert.ok((await app.dots()).length >= 1 && !(await app.ready()));
    await refused(app, text, () => app.page.locator('#cut').tap({ force: true }));
  }
  // The last one is the strip. Its first corner is too near the other crease.
  const { at } = (await app.dots()).find((dot) => dot.name === 'Corner dot 1');
  await app.drag([at, await app.place([36, 12])], { onPage: true });
  assert.ok(await app.ready(), await app.message());
  await app.page.tap('#cut');
  assert.equal(await app.count(), 1);
});

test('the message about a crossed fold takes two lines at most, from 360 points wide', async () => {
  for (const [width, height] of [[360, 560], [390, 664], [844, 340]]) {
    const app = await open({ viewport: { width, height } });
    await app.drag([...DIAMOND, [84, -2], [88, -5]]);
    assert.match(await app.message(), /^Your line crossed a fold/);
    const lines = await app.page.evaluate(() => {
      const text = document.createRange();
      text.selectNodeContents(document.getElementById('message'));
      return new Set([...text.getClientRects()].map(({ top }) => Math.round(top))).size;
    });
    assert.ok(lines <= 2, `${lines} lines at ${width}`);
  }
});

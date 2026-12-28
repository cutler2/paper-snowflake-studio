// Criteria 1 to 5: Center, the closer view of the middle on a phone.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrange, arrangeCenter } from '../src/view.js';
import { DIAMOND, open } from './browser.mjs';
import { polar, turn } from './drawing.mjs';
import { PHONES, apart, computer, faults, phone, scaleOf } from './screen.mjs';

const RING = [polar(12, -17), polar(12, 17)]; // across the two panels in the middle, near the center
const still = (app) => app.page.waitForFunction(() => !document.querySelector('.turning'));
/** Press a button that changes the view, and wait until it has. */
async function to(app, id) {
  await app.press(`#${id}`);
  await still(app);
  await app.settle();
}
const visible = (app, ids) => app.page.evaluate((all) => all.filter((id) => document.getElementById(id).getClientRects().length), ids);
const round = (v) => Number(v.toFixed(6));
/** What is seen of the view: the scale, a place, and what can be pressed. */
const look = async (app) => [round(await scaleOf(app)), (await app.place([50, 0])).map(round), await app.page.getAttribute('#small', 'aria-label'), await visible(app, ['small', 'center', 'turn', 'fold'])];
const steps = async (app) => { const seen = []; while (await app.ready('undo')) { seen.push(await app.page.getAttribute('#main .line', 'd')); await app.press('#undo'); } return seen; };

test('1, 5: at every phone size and turn, Center has the scale, the paper and the clear middle it needs, and Back restores the close-up', async (t) => {
  await Promise.all([...PHONES, [844, 340]].map(async (size) => {
    const app = await open(phone(size));
    for (const turned of [false, true]) {
      if (turned) await app.turn();
      const what = `${size}${turned ? ', turned' : ''}`;
      const [before, wide] = [await look(app), await scaleOf(app)];
      await to(app, 'center');
      const scale = await scaleOf(app);
      assert.ok(scale / wide >= 1.9 && scale / wide <= 2.1, `${what}: ${scale / wide} times`);
      const area = await app.page.locator('#area').boundingBox();
      const [x, y] = await app.place([0, 0]);
      const inside = [x - area.x, area.x + area.width - x, area.y + area.height - y].map((v) => v / scale);
      assert.ok(Math.min(...inside) >= 17 && (y - area.y) / scale >= 30, `${what}: ${inside} and ${(y - area.y) / scale} above`);
      const covers = await Promise.all(['small', 'turn', 'center'].map((id) => app.page.locator(`#${id}`).boundingBox()));
      for (const box of covers) assert.ok(Math.hypot(box.x + box.width / 2 - x, box.y + box.height / 2 - y) - box.width / 2 >= 14 * scale, `${what}: a button covers the middle`);
      assert.deepEqual([await faults(app.page), await app.page.getAttribute('#main .veil', 'd'), await app.ink()], [[], '', ''], what);
      await to(app, 'center');
      assert.deepEqual(await look(app), before, what);
    }
    assert.deepEqual(app.errors, []);
  }));
  // The same by arithmetic, for every drawing area between these.
  let tightest = Infinity;
  for (let w = 360; w <= 430; w += 10) {
    for (let h = 262; h <= 520; h += 6) {
      const [{ main }, { x, y, scale }] = [arrange(w, h, false), arrangeCenter(w, h)];
      assert.ok(Math.abs(scale / main.scale - 2) < 1e-9 && y >= 30 * scale);
      tightest = Math.min(tightest, Math.hypot(x - 52, y - h + 52) - 46 - 14 * scale);
      // In the close-up, Folded, Turn and Center cover no part of the two panels: their right side leans 30 degrees, to where the
      // paper ends, 86.6 mm out.
      for (const up of [38, 106, 174]) {
        const [cx, cy] = [w - 38 - main.x, main.y - h + up];
        const along = Math.max(0, Math.min(86.6 * main.scale, cx * 0.5 + cy * Math.cos(Math.PI / 6)));
        assert.ok(Math.hypot(cx - along * 0.5, cy - along * Math.cos(Math.PI / 6)) >= 30, `${w} by ${h}: the button ${up} up covers a panel`);
      }
    }
  }
  t.diagnostic(`the small flake is ${tightest.toFixed(1)} points or more from the 14 mm circle`);
});

test('2: in Center every tool makes a hole, and Flip cut, Turn, Undo and Redo work', async () => {
  const app = await open();
  const { page } = app;
  await to(app, 'center');
  const holes = async () => (await app.flake()).length - 1;
  const made = async (what) => {
    assert.ok(await app.ready(), `${what}: ${await app.message()}`);
    await page.tap('#cut');
    assert.deepEqual([await app.count(), await holes(), await page.textContent('#center')], [1, 1, 'Back'], what);
    await page.tap('#undo');
    assert.equal(await holes(), 0);
  };
  await app.drag(RING);
  const tint = () => page.getAttribute('#main .fall', 'd');
  const first = await tint();
  await page.tap('#flip');
  assert.notEqual(await tint(), first);
  await page.tap('#flip');
  assert.equal(await tint(), first);
  await made('Freehand');
  await app.turn();
  await app.tool('line');
  await app.drag([polar(14, 0), polar(14, 30)]);
  await made('Line, turned');
  await app.tool('curve');
  await app.drag([polar(14, 30), polar(14, 60)]);
  await made('Curve');
  await page.tap('#redo');
  assert.equal(await holes(), 1);
  assert.deepEqual(app.errors, []);
});

test('2: a line that runs on 6 mm past the far fold makes the hole that was drawn, in Center and in the close-up', async () => {
  await Promise.all([true, false].map(async (near) => {
    const app = await open(phone([390, 664]));
    if (near) await to(app, 'center');
    await app.drag([[12.1, 7], [12.1, -13]], { steps: 20 });
    await app.press('#cut');
    const [, hole] = await app.flake();
    assert.ok(Math.max(...hole.map((p) => Math.hypot(...p))) < 15, `Center ${near}: ${await app.message()}`);
    assert.deepEqual(app.errors, []);
  }));
});

// The corner lies clear of both folds: nearer, a finger in the close-up would join it to one, as Center is there to avoid.
test('2: the same line gives the same flake in Center and in the close-up, and so does the same stroke', async (t) => {
  const makes = {
    'a Line': [0.1, async (app) => { await app.tool('line'); await app.drag([polar(18, 0), polar(26, 15)]); await app.drag([polar(26, 15), polar(17, 30)]); }],
    'a Freehand stroke': [1, (app) => app.drag([polar(13, -3), polar(18, 15), polar(12, 34)], { steps: 20 })],
    'a bite on a fold': [1, (app) => app.drag([[21, -1], [27, 6], [33, -1]], { steps: 20 })],
  };
  for (const [what, [most, make]] of Object.entries(makes)) {
    const flakes = await Promise.all([false, true].map(async (near) => {
      const app = await open();
      if (near) await to(app, 'center');
      await make(app);
      await app.press('#cut');
      assert.equal(await app.count(), 1, `${what}: ${await app.message()}`);
      return app.flake();
    }));
    const off = apart(...flakes);
    t.diagnostic(`${what}: ${off.toFixed(3)} mm`);
    assert.ok(off <= most, `${what} is ${off} mm off`);
  }
});

test('3: a waiting line is the same after going in and out, flipped or not, with its steps, and one far out can be cut from Center', async () => {
  const lines = {
    'a ring, flipped': async (app) => { await app.drag([[24, -15], [24, 15]]); await app.press('#flip'); },
    'a Line drawn in two steps': async (app) => { await app.tool('line'); await app.drag([polar(30, 0), polar(36, 15)]); await app.drag([polar(36, 15), polar(30, 30)]); },
    'a line 60 mm out': (app) => app.drag([[54, 0], [60, 8], [66, 0]]),
  };
  await Promise.all(Object.entries(lines).map(async ([what, make]) => {
    const kept = [];
    for (const way of [[], ['center'], ['center', 'center']]) {
      const app = await open();
      const { page } = app;
      await make(app);
      for (const id of way) await to(app, id);
      const now = [await page.getAttribute('#main .fall', 'd'), await page.getAttribute('#main .line', 'd'), await app.page.isVisible('#flip'), await app.ready('undo')];
      if (way.length === 1) {
        // The dots left are all in view, by finger and by Tab, and there may be none.
        const area = await page.locator('#area').boundingBox();
        const dots = await app.dots();
        for (const { at: [x, y] } of dots) assert.ok(x >= area.x && x <= area.x + area.width && y >= area.y && y <= area.y + area.height, `${what}: a dot is out of view`);
        if (what.startsWith('a line 60')) assert.deepEqual(dots, []);
      }
      await page.tap('#cut');
      assert.equal(await app.count(), 1, `${what}: ${await app.message()}`);
      now.push(await app.drawn());
      await page.tap('#undo');
      now.push(await steps(app));
      kept.push(now);
      assert.deepEqual(app.errors, []);
    }
    assert.deepEqual(kept[1], kept[0], what);
    assert.deepEqual(kept[2], kept[0], what);
  }));
});

test('with no dot in view, a finger in Center draws, and keys keep a dot where it can be seen', async () => {
  const app = await open({ reducedMotion: 'reduce' });
  const { page } = app;
  await app.tool('line');
  await app.drag([[62, 0], [70, 12]]);
  await page.tap('#center');
  assert.deepEqual(await app.dots(), []);
  await app.drag([[20, 6], [24, 10]]);
  await page.tap('#center');
  assert.ok((await app.dots()).length >= 2, 'the line went on, and is all there');
  await page.tap('#cancel');
  await page.tap('#center');
  await app.drag([[20, 0], [26, 8]]);
  await page.focus('.dot:last-child');
  for (let i = 0; i < 12; i++) await page.keyboard.press('Shift+ArrowUp');
  const area = await page.locator('#area').boundingBox();
  const last = (await app.dots()).at(-1);
  assert.ok(Math.abs(last.at[1] - area.y) < 1, `it stops at the edge of the view, ${last.at[1]}`);
  assert.equal(await page.evaluate(() => document.activeElement.className), 'dot line');
  assert.deepEqual(app.errors, []);
});

test('a line drawn straight across the middle, begun a little outside, makes the hole that was drawn', async (t) => {
  const straight = [polar(18, 30), polar(18, -30)]; // from one main fold to the other
  await Promise.all([true, false].flatMap((near) => ['line', 'curve'].map(async (tool) => {
    const app = await open({ reducedMotion: 'reduce' });
    const { page } = app;
    if (near) await to(app, 'center');
    await app.tool(tool);
    let worst = 0;
    for (const turned of [0, 30]) {
      if (turned) await app.turn();
      for (const out of near ? [1, 2.5, 3.8] : [1, 4]) {
        for (const side of [1, -1]) {
          const what = `${near ? 'Center' : 'close-up'}, ${tool}, turned ${turned}, ${out} mm out on side ${side}`;
          const [from, to] = straight.map((p) => [p[0], p[1] * side]);
          // The fold leans 30 degrees, and `out` is across the screen.
          await app.drag(turn([[from[0], from[1] + out * side], to], turned), { steps: 12 });
          assert.deepEqual([await app.ready(), (await app.dots()).length, await page.isVisible('#flip')], [true, tool === 'line' ? 2 : 3, true], `${what}: ${await app.message()}`);
          await app.press('#cut');
          const holed = await app.flake();
          assert.equal(holed.length, 2, what);
          // The edge of the hole lies along the drag, from one of the two main folds to the middle one, and is mirrored in the rest.
          const off = Math.max(...holed[1].map(([x, y]) => Math.abs(Math.hypot(x, y) - (Math.round((Math.atan2(y, x) * 6) / Math.PI - turned / 30) % 2 ? 18 : 15.6))));
          worst = Math.max(worst, off);
          // It begins on the fold straight across from the finger, which moves that end by half as much.
          assert.ok(off < out / 2 + 0.3, `${what}: ${off} mm off`);
          await app.press('#undo');
          assert.deepEqual([await app.count(), await app.dots()], [0, []], what);
        }
      }
    }
    assert.deepEqual(app.errors, []);
    t.diagnostic(`${near ? 'Center' : 'close-up'}, ${tool}: at most ${worst.toFixed(1)} mm from the line drawn`);
  })));
});

test('keys never take a dot out of the view of Center, nor lose the focus', async () => {
  await Promise.all([[390, 664], [375, 548], [360, 560], [844, 340]].map(async (size) => {
    const app = await open(phone(size, { reducedMotion: 'reduce' }));
    const { page } = app;
    await app.tool('line');
    await page.tap('#center');
    for (const turned of [0, 30]) {
      if (turned) await page.tap('#turn');
      for (const [key, times] of [['Shift+ArrowLeft', 12], ['Shift+ArrowUp', 12], ['Shift+ArrowRight', 12], ['Shift+ArrowDown', 12], ['ArrowLeft', 30]]) {
        const what = `${size}, turned ${turned}, ${key}`;
        await app.drag(turn([[20, 0], [26, 8]], turned));
        await page.focus('.dot:last-child');
        const name = () => page.evaluate(() => document.activeElement.className);
        for (let i = 0; i < times; i++) {
          await page.keyboard.press(key);
          assert.equal(await name(), 'dot line', `${what}, press ${i + 1}`);
        }
        const area = await page.locator('#area').boundingBox();
        for (const { at: [x, y] } of (await app.dots()).slice(-1)) {
          assert.ok(x >= area.x - 1 && x <= area.x + area.width + 1 && y >= area.y - 1 && y <= area.y + area.height + 1, `${what}: ${x}, ${y}`);
        }
        await page.tap('#cancel');
      }
    }
    assert.deepEqual(app.errors, []);
  }));
});

test('in Center, a waiting line that is all out of view says where to find it', async () => {
  const app = await open({ reducedMotion: 'reduce' });
  const { page } = app;
  const AWAY = 'Tap Back to see your line';
  await app.tool('line');
  await app.drag([[62, 0], [70, 12]]);
  assert.equal(await app.hint(), 'Drag on to add a corner, or tap Cut');
  await page.tap('#center');
  assert.equal(await app.hint(), AWAY);
  await page.tap('#center');
  await page.tap('#cancel');
  await app.drag([polar(80, 0), polar(80, 30)]); // which splits the flake
  await page.tap('#center');
  assert.equal(await app.hint(), AWAY);
  await page.tap('#cancel');
  assert.equal(await app.hint(), 'Draw a line anywhere');
  await app.drag([polar(18, 0), polar(18, 30)]);
  assert.equal(await app.hint(), 'The blue part falls away. Flip it, or tap Cut');
  await page.tap('#cancel');
  // Both ends out of view, and what lies between them in it.
  await page.tap('#center');
  await app.drag([polar(70, 1), polar(8, 15)]);
  await page.tap('#center');
  assert.notEqual(await app.hint(), AWAY);
  assert.deepEqual(app.errors, []);
  const mouse = await open({ mouse: true });
  await mouse.tool('line');
  await mouse.drag([[62, 0], [70, 12]]);
  await to(mouse, 'center');
  assert.equal(await mouse.hint(), 'Click Back to see your line');
});

test('4, 5: every way out of Center, and where its button is not', async () => {
  const app = await open({ reducedMotion: 'reduce' });
  const { page } = app;
  const button = () => page.isVisible('#center');
  await app.cut(DIAMOND);
  const close = await look(app);
  assert.deepEqual(close[3], ['small', 'center', 'turn', 'fold']);
  await page.tap('#center');
  const near = await look(app);
  assert.notDeepEqual(near, close);

  await app.shapes();
  assert.deepEqual([(await look(app))[2], await button()], ['Show whole flake', false]);
  await page.tap('#close-shapes');
  await app.settle();
  assert.deepEqual(await look(app), close, 'Shapes');

  await page.tap('#center');
  await page.tap('#small');
  assert.deepEqual([(await look(app))[2], await button()], ['Show close-up', false]);
  await page.tap('#small');
  assert.deepEqual(await look(app), close, 'the small flake');

  await page.tap('#center');
  await page.tap('#fold');
  assert.equal(await button(), false);
  await page.tap('#fold');
  assert.deepEqual(await look(app), close, 'Folded');

  await page.tap('#center');
  await app.unfold();
  await page.tap('#keep-designing');
  await page.waitForTimeout(350);
  assert.deepEqual(await look(app), near, 'Unfold');
  await app.unfold();
  await page.tap('#new-flake');
  assert.deepEqual([await app.count(), (await look(app))[0]], [0, near[0]], 'New flake');

  const wide = await open(computer());
  assert.deepEqual(await visible(wide, ['center', 'turn', 'small', 'fold']), []);
  assert.deepEqual(app.errors, []);
});

test('Center opens within 0.25 seconds, or at once with reduced motion', async () => {
  for (const [reducedMotion, most] of [['no-preference', 250], ['reduce', 0]]) {
    const app = await open({ reducedMotion });
    const took = await app.page.evaluate(() => {
      document.getElementById('center').click();
      return Math.max(0, ...document.getAnimations().map((one) => one.effect.getComputedTiming().endTime));
    });
    assert.ok(took <= most && (most === 0) === (took === 0), `${took} ms`);
  }
});

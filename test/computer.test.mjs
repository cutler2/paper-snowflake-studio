// The computer screen, criteria 29, 36, 39 and what the plan adds to them, with a real mouse unless a test says otherwise.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { message } from '../src/rules.js';
import { DIAMOND, open, pdfPages, readPdf, run } from './browser.mjs';
import { mirror, polar, turn } from './drawing.mjs';
import { compare, foldAndCut } from './fold-checker.mjs';
import { CODES, COMPUTERS, apart, computer, cutTinted, faults, hasRoom, phone, refused, scaleOf } from './screen.mjs';
import { turned } from './support.mjs';

const still = { reducedMotion: 'reduce' };
const PHONE = { width: 390, height: 664 };
const COMPUTER = { width: 1280, height: 720 };
const active = (app) => app.page.evaluate(() => document.activeElement.id);
const chosen = (app, id) => app.page.evaluate((name) => document.querySelector(`#${name} [aria-checked=true]`)?.value ?? null, id);
const shown = (app, ...ids) => Promise.all(ids.map((id) => app.page.isVisible(`#${id}`)));
const wait = (app) => app.page.waitForTimeout(350); // a press this soon after another counts as a double tap
async function resize(app, size) {
  await app.page.setViewportSize(size);
  await app.settle();
}

for (const size of COMPUTERS) {
  test(`21, 36, 39: at ${size.join(' by ')} the whole flake and every control fit, in every state`, async () => {
    const app = await open(computer(size, still));
    const { page } = app;
    const fine = async (state) => assert.deepEqual(await faults(page), [], state);
    const area = () => page.locator('#area').boundingBox();
    const start = await area();
    await fine('start');
    assert.deepEqual(await shown(app, 'turn', 'small', 'tools', 'close-shapes', 'cut-out', 'cancel'), Array(6).fill(false));
    assert.deepEqual(await shown(app, 'stage', 'undo', 'redo', 'all-tools', 'sets', 'shape', 'folded', 'unfold', 'show-print'), Array(9).fill(true));
    const scale = await scaleOf(app);
    assert.ok(scale >= { 1280: 3.1, 1024: 3.4, 1000: 2.5 }[size[0]], `${scale} points for each mm`);
    const inView = async (places, state) => {
      for (const p of places) {
        const [x, y] = await app.place(p);
        assert.ok(x >= start.x + 15.9 && x <= start.x + start.width - 15.9 && y >= start.y + 11.9 && y <= start.y + start.height - 11.9, `${state}: ${p} is at ${x}, ${y}`);
      }
    };
    await inView(Array.from({ length: 6 }, (_, i) => polar(100, 60 * i)), 'the flake');
    const [top, middle] = [await app.place([100, 0]), await app.place([0, 0])];
    assert.ok(Math.abs(top[0] - middle[0]) < 0.01 && top[1] < middle[1], 'a point is up');

    const say = async (id, code, state = code) => {
      const lines = await page.evaluate(([one, text]) => {
        document.getElementById('hint').hidden = true;
        document.getElementById(one).textContent = text;
        return ['message', 'notes'].map((name) => document.getElementById(name).getBoundingClientRect().height);
      }, [id, message(code)]);
      assert.ok(lines[0] <= lines[1], `${code} needs ${lines[0]} and has ${lines[1]}`);
      await fine(state);
    };
    await app.cut(DIAMOND);
    await app.tool('line');
    await app.drag([[30, 0], [36, 10]]);
    await fine('a waiting line');
    for (const { name, width, height } of await app.dots()) assert.deepEqual([width, height], [44, 44], name);
    await app.tool('free');
    await app.drag([[30, -18], [30, 18]]);
    assert.deepEqual(await shown(app, 'cancel', 'flip', 'cut', 'unfold', 'show-print'), [true, true, true, false, false]);
    await fine('three buttons');
    for (const code of CODES) await say('message', code);
    await page.focus('#stage');
    await page.keyboard.press('ArrowUp');
    await fine('the key guide');
    assert.ok(await page.isVisible('#keys') && await hasRoom(page), 'the key guide has room');
    await app.press('#cancel');
    for (const label of ['Easy', 'Medium', 'Hard', 'Expert']) {
      await page.evaluate((name) => {
        document.getElementById('count').textContent = '12 cuts';
        for (const one of document.getElementById('labels').children) one.classList.toggle('now', one.textContent === name);
      }, label);
      await fine(`12 cuts, ${label}`);
    }
    assert.ok((await page.locator('#folded svg').boundingBox()).height >= 90, 'the folded picture is large enough');
    for (const name of ['circle', 'skates', 'stockings', 'nativity', 'dog', 'bird']) { // one of each set
      await app.shapes(name);
      await fine(name);
      assert.deepEqual(await shown(app, 'cancel', 'flip', 'cut', 'unfold', 'show-print'), [true, false, true, false, false]);
    }
    await page.focus('#stage');
    await page.keyboard.press('ArrowDown');
    await fine('the key guide for a shape');
    assert.ok(await page.isVisible('#keys') && await hasRoom(page), 'the key guide for a shape has room');
    await app.press('#cancel');
    assert.deepEqual(await area(), start, 'the drawing area never moved');

    await app.unfold();
    await fine('your snowflake');
    await say('saved', 'not-saved');
    await app.printScreen();
    await fine('print');
    await say('printed', 'not-printed');
    assert.deepEqual(app.errors, []);
  });
}

test('36: the same stroke in any of the twelve panels gives the same flake', async () => {
  for (const size of COMPUTERS) {
    const app = await open(computer(size));
    const stroke = [[40, 1], [52, 13], [66, 9], [74, 1]];
    let first;
    for (let panel = 0; panel < 12; panel++) {
      await app.cut(turn(panel % 2 ? mirror(stroke) : stroke, 30 * (panel + (panel % 2))));
      assert.equal(await app.count(), 1, `panel ${panel}: ${await app.message()}`);
      const flake = await app.flake();
      first ??= flake;
      const gap = apart(first, flake);
      assert.ok(gap <= 0.5, `panel ${panel} is ${gap} mm off`);
      await app.press('#undo');
    }
    await app.context.close();
  }
});

test('36: every tool, Flip cut and all three shapes cut just what is tinted, and the folded triangle follows each cut', async () => {
  const app = await open(computer());
  const { page } = app;
  const triangle = () => page.getAttribute('#folded .paper', 'd');
  const seen = [await triangle()];
  /** Cut, and check that the triangle waited for it. */
  const cut = async () => {
    assert.equal(await triangle(), seen.at(-1), 'what waits is not on the triangle');
    assert.ok(await cutTinted(app) > 10, await app.message());
    assert.ok(!seen.includes(await triangle()));
    seen.push(await triangle());
  };
  assert.equal(await chosen(app, 'all-tools'), 'free');
  await app.drag([polar(18, -34), polar(18, 4)]);
  await app.press('#flip');
  await app.press('#flip');
  await cut();
  await app.tool('line');
  await app.drag([[48, 0], [57, 10]]);
  await app.drag([[57, 10], [66, 0]]);
  await cut();
  await app.tool('curve');
  assert.equal(await chosen(app, 'all-tools'), 'curve');
  await app.drag([polar(76, 30), polar(62, 30)]);
  const { at } = (await app.dots()).find(({ name }) => name === 'Middle dot');
  await app.drag([at, [at[0] - 25, at[1]]], { onPage: true });
  await cut();
  for (const name of ['house', 'tree', 'heart']) {
    const own = await open(computer());
    await own.shapes(name);
    const middle = await own.page.evaluate(() => { const b = document.querySelector('#main .line').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
    await own.drag([middle, await own.place(polar(55, 30))], { onPage: true });
    await own.pull(6);
    assert.ok(await cutTinted(own) > 100, await own.message());
    await own.context.close();
  }
  await app.press('#undo');
  assert.equal(await triangle(), seen.at(-2));
  assert.deepEqual(app.errors, []);
});

test('a shape needs no sheet: it takes the place of a line, and Cancel, Escape, a tool or a cut ends it, with no step for Back', async () => {
  const app = await open(computer());
  const { page } = app;
  const steps = () => page.evaluate(() => history.length);
  const before = await steps();
  const now = async () => [await chosen(app, 'shape'), await chosen(app, 'all-tools'), (await app.copies('main')).length, await page.textContent('#cut')];
  await app.drag(DIAMOND);
  assert.equal((await app.dots()).length, 3);
  await app.shapes('house');
  assert.deepEqual([await now(), (await app.dots()).length], [['house', null, 12, 'Cut it out'], 0]);
  assert.equal(await app.hint(), 'Drag it to move, or the corner to resize');
  await app.press('#cancel');
  assert.deepEqual([(await now()).slice(0, 2), await app.count(), await app.ink()], [[null, 'free'], 0, 'start']);
  await app.shapes('tree');
  await page.keyboard.press('Escape');
  assert.deepEqual((await now()).slice(0, 2), [null, 'free']);
  await app.shapes('tree');
  await app.tool('free'); // the one there was before
  assert.deepEqual((await now()).slice(0, 2), [null, 'free']);
  await app.shapes('heart');
  // Out where it cannot be cut, the button only says why.
  await app.drag([[60, 0], [99, 0]]);
  await refused(app, message('shape-off'), () => app.press('#cut', { force: true }));
  await app.drag([[99, 0], [55, 0]]);
  await app.press('#cut');
  assert.deepEqual([(await now()).slice(0, 3), await app.count(), await active(app)], [[null, 'free', 0], 1, 'stage']);
  assert.equal(await steps(), before);
  // By keys, choosing goes round, and a tool chosen by arrow key ends a shape as well.
  await wait(app);
  await page.focus('#shape button');
  await page.keyboard.press('ArrowLeft');
  assert.deepEqual((await now()).slice(0, 2), ['dog', null]);
  await page.focus('#all-tools [value=free]');
  await page.keyboard.press('ArrowRight');
  assert.deepEqual((await now()).slice(0, 2), [null, 'line']);
  assert.equal(await page.evaluate(() => document.activeElement.value), 'line');
});

test('Print opens from the drawing, for the flake as it is, and Close, Escape and Back return there', async () => {
  const app = await open(computer());
  const { page } = app;
  await app.press('#show-print', { force: true });
  assert.deepEqual([await app.message(), await page.isVisible('#printing')], ['Make a cut first.', false]);
  await app.cut(DIAMOND);
  const drawn = await app.drawn();
  for (const close of [() => app.press('#close'), () => page.keyboard.press('Escape'), () => page.goBack()]) {
    await wait(app);
    await app.press('#show-print');
    assert.deepEqual(await shown(app, 'printing', 'finish'), [true, false]);
    await wait(app);
    await close();
    await page.waitForSelector('#printing', { state: 'hidden' });
    assert.deepEqual([await active(app), await app.drawn()], ['show-print', drawn]);
  }
  // Both versions, folded and cut, also after another cut, and where the browser does not say that it prints.
  await app.cut([[24, -15], [24, 15]]);
  await page.evaluate(() => { addEventListener('beforeprint', (event) => event.stopImmediatePropagation(), true); });
  await wait(app);
  await app.press('#show-print');
  await wait(app);
  const flake = turned(await app.flake(), 90);
  for (const steps of [6, 0]) {
    const file = await app.pdf({ format: 'Letter' });
    assert.equal(pdfPages(file), 1);
    assert.equal(await page.locator('#paper [data-role=step]').count(), steps);
    assert.ok(compare(foldAndCut(readPdf(file)), flake) <= 0.5);
    if (steps) await app.press('#pattern-only');
  }
  assert.deepEqual(app.errors, []);
});

test('changing size keeps a waiting line, the design, and the view and Turn of the phone, and drops a stroke in progress', async () => {
  const app = await open({ mouse: false, hasTouch: true, isMobile: false });
  const { page } = app;
  await app.turn();
  await app.drag([polar(46, 30), polar(62, 42), polar(78, 30)]);
  const dots = async () => (await app.dots()).map((d) => d.name);
  const [names, fall] = [await dots(), await page.getAttribute('#main .fall', 'd')];
  for (const size of [COMPUTER, PHONE, COMPUTER]) {
    await resize(app, size);
    assert.deepEqual([await dots(), await page.getAttribute('#main .fall', 'd'), await app.ready('undo')], [names, fall, true]);
    const area = await page.locator('#area').boundingBox();
    for (const { at: [x, y] } of await app.dots()) assert.ok(x > area.x && x < area.x + area.width && y > area.y && y < area.y + area.height);
    if (size === PHONE) assert.match(await page.getAttribute('#turn', 'aria-label'), /between two points/);
  }
  await cutTinted(app);
  const drawn = await app.drawn();
  await app.slide([[60, 5], [70, 20]]);
  await resize(app, PHONE);
  assert.deepEqual([await app.drawn(), await app.count(), await app.ink(), await dots()], [drawn, 1, '', []]);
  await app.lift();
  await page.tap('#small');
  await resize(app, COMPUTER);
  await resize(app, PHONE);
  assert.equal(await page.getAttribute('#small', 'aria-label'), 'Show close-up', 'the whole view is still chosen');
  // The tool menu belongs to the phone. Focus goes to the flake when its button is gone.
  await page.tap('#tool');
  await resize(app, COMPUTER);
  assert.deepEqual([await page.isVisible('#over'), await active(app)], [false, 'stage']);
  await app.tool('curve');
  await resize(app, PHONE);
  assert.deepEqual([await page.textContent('#tool'), await active(app)], ['Curve', 'stage']);
  // With a screen open, it is the same.
  await resize(app, COMPUTER);
  assert.equal(await app.count(), 1);
  await app.unfold();
  await resize(app, PHONE);
  assert.ok(await page.isVisible('#finish'));
  await page.tap('#keep-designing');
  assert.equal(await active(app), 'unfold');
  assert.deepEqual(app.errors, []);
});

test('a window that grows ends Center and Folded, and what waits stays', async () => {
  const app = await open({ mouse: false, hasTouch: true, isMobile: false, reducedMotion: 'reduce' });
  const { page } = app;
  const now = () => page.getAttribute('#main .line', 'd');
  const press = (id) => app.press(`#${id}`);
  await app.drag([polar(24, 0), polar(32, 15), polar(38, 0)]);
  const line = await now();
  for (const [way, after] of [[['center'], 'Show whole flake'], [['fold'], 'Show whole flake'], [['small', 'fold'], 'Show close-up']]) {
    for (const id of way) await press(id);
    await page.focus(`#${way.at(-1)}`);
    await resize(app, COMPUTER);
    assert.deepEqual([await now(), await active(app), (await app.dots()).length > 1, ...await shown(app, 'center', 'fold', 'small')], [line, 'stage', true, false, false, false], String(way));
    assert.equal((await app.copies('main')).length, 12, 'the open flake');
    await resize(app, PHONE);
    assert.deepEqual([await now(), await page.getAttribute('#small', 'aria-label'), await page.getAttribute('#fold', 'aria-pressed')], [line, after, 'false'], String(way));
    if (after === 'Show close-up') await press('small');
  }
  await press('fold');
  await app.shapes('leaf');
  const shape = await now();
  await resize(app, COMPUTER);
  assert.deepEqual([await now(), await chosen(app, 'shape'), (await app.copies('main')).length], [shape, 'leaf', 12]);
  assert.deepEqual(app.errors, []);
});

test('changing size keeps a waiting shape, whose sheet opens and closes with it', async () => {
  const app = await open(computer(undefined, { mouse: false, hasTouch: true }));
  const { page } = app;
  await app.shapes('tree');
  await app.drag([[70, 0], [55, 0]]);
  const line = await page.getAttribute('#main .line', 'd');
  const same = async (sheet, close) => assert.deepEqual(
    [await page.getAttribute('#main .line', 'd'), await chosen(app, 'shape'), ...await shown(app, 'shape-sheet', 'close-shapes', 'actions'), await page.getAttribute('#shape-sheet', 'role')],
    [line, 'tree', true, close, !close, sheet],
  );
  await same('group', false);
  await resize(app, PHONE);
  await same('dialog', true);
  assert.deepEqual(await faults(page), []);
  await resize(app, COMPUTER);
  await same('group', false);
  assert.deepEqual(await faults(page), []);
  await resize(app, PHONE);
  await page.goBack();
  await page.waitForSelector('#shape-sheet', { state: 'hidden' });
  assert.equal((await app.copies('main')).length, 12, 'only the starting line');
  // A sheet with nothing chosen is only closed.
  await app.shapes();
  await resize(app, COMPUTER);
  assert.deepEqual([await chosen(app, 'shape'), await chosen(app, 'all-tools'), await app.ink()], [null, 'free', 'start']);
  await app.shapes('house');
  await app.press('#cut');
  assert.equal(await app.count(), 1);
  await resize(app, PHONE);
  assert.deepEqual(await shown(app, 'shape-sheet', 'tools', 'actions'), [false, true, true]);
  assert.deepEqual(app.errors, []);
});

test('printing, which has a size of its own, changes nothing on the screen', async () => {
  for (const [options, landscape] of [[computer(), false], [phone([390, 664]), true]]) {
    const app = await open(options);
    await app.cut(DIAMOND);
    await app.shapes('house');
    const look = () => app.page.evaluate(() => document.getElementById('app').outerHTML);
    const before = await look();
    // As wide as a computer's window, for the phone.
    const wide = landscape && await app.page.addStyleTag({ content: '@page { size: 1200px 900px !important; }' });
    await app.pdf(landscape ? { width: '1200px', height: '900px' } : { format: 'Letter' });
    if (wide) await wide.evaluate((tag) => tag.remove());
    await app.settle();
    assert.equal(await look(), before);
    await app.context.close();
  }
});

/** What outside the sheet has a place on the printed page. */
const besideSheet = (app) => app.page.evaluate(() => [...document.querySelectorAll('body, body *')]
  .filter((e) => e !== document.body && !e.closest('#paper') && e.getClientRects().length).map((e) => e.id || e.tagName));

test('nothing but the sheet is printed, on a phone, on its side and on a computer, from every screen, menu and sheet', async () => {
  for (const options of [phone([390, 664], still), phone([844, 340], still), computer(undefined, still)]) {
    const app = await open(options);
    const { page } = app;
    const wide = await page.isVisible('#all-tools');
    const check = async (where) => {
      assert.ok((await besideSheet(app)).length > 5, `${where} is on the screen`);
      await page.emulateMedia({ media: 'print' });
      const found = [await besideSheet(app), await page.isVisible('#paper')];
      await page.emulateMedia({ media: 'screen' });
      assert.deepEqual(found, [[], true], `${where} at ${options.viewport.width}`);
      await app.settle();
    };
    await check('Design');
    await app.cut(DIAMOND);
    await app.drag([[24, -15], [24, 15]]);
    await check('Design with a waiting line');
    await app.press('#cancel');
    await app.shapes('house');
    await check('Shapes');
    await app.press(wide ? '#cancel' : '#close-shapes');
    if (!wide) {
      await wait(app);
      await app.press('#tool');
      await check('the tool menu');
      await page.keyboard.press('Escape');
    }
    if (!wide) {
      await app.press('#fold');
      await check('Folded');
      await app.press('#fold');
    }
    await app.unfold();
    await check('Your snowflake');
    await app.printScreen();
    await check('Print');
    assert.deepEqual(app.errors, []);
    await app.context.close();
  }
});

test('a computer prints the same page as a phone, from the drawing and from Print, on Letter and A4', async () => {
  const files = [];
  for (const options of [phone([390, 664], still), computer(undefined, still)]) {
    const app = await open(options);
    await app.shapes('house'); // cut where it is first put, so that the design is the same whatever the size
    await app.press(await app.page.isVisible('#cut-out') ? '#cut-out' : '#cut');
    assert.equal(await app.count(), 1);
    const own = [];
    for (const format of ['Letter', 'A4']) own.push(await app.pdf({ format, printBackground: true }));
    await app.unfold();
    await app.printScreen();
    for (const format of ['Letter', 'A4']) own.push(await app.pdf({ format, printBackground: true }));
    files.push(own);
    await app.context.close();
  }
  const looks = (file) => [pdfPages(file), String(run('pdftotext', '-bbox', file, '-')).match(/<word.*/g).join('\n'), String(run('pdftocairo', '-svg', file, '-'))];
  files[0].forEach((file, i) => {
    const [[pages, words, paths], other] = [looks(file), looks(files[1][i])];
    assert.equal(pages, 1);
    assert.ok(paths.includes('<path'));
    assert.ok(run('pdftoppm', '-r', '100', file).equals(run('pdftoppm', '-r', '100', files[1][i])), `page ${i} has the same dots`);
    assert.equal(other[1], words);
    assert.ok(other[0] === pages && other[2] === paths, `page ${i} has the same lines`);
  });
});

test('Print opened from the drawing gives the focus to the flake when the window has shrunk and its button is gone', async () => {
  const app = await open(computer());
  const { page } = app;
  await app.cut(DIAMOND);
  for (const close of [() => app.press('#close'), () => page.keyboard.press('Escape'), () => page.goBack()]) {
    await resize(app, COMPUTER);
    await wait(app);
    await app.press('#show-print');
    await resize(app, PHONE);
    await wait(app);
    await close();
    await page.waitForSelector('#printing', { state: 'hidden' });
    assert.equal(await active(app), 'stage');
  }
});

test('a window that changes size while it prints is fitted when that ends', async () => {
  const app = await open(computer());
  const { page } = app;
  const look = async () => [...await shown(app, 'all-tools', 'tools', 'show-print'), await page.isVisible('#close-shapes')];
  await app.cut(DIAMOND);
  await app.shapes('house');
  const line = await page.getAttribute('#main .line', 'd');
  for (const [size, wanted] of [[PHONE, [false, false, false, true]], [COMPUTER, [true, false, false, false]]]) {
    await page.emulateMedia({ media: 'print' });
    await app.settle();
    await resize(app, size);
    await page.emulateMedia({ media: 'screen' });
    await app.settle();
    assert.deepEqual([await look(), await page.getAttribute('#main .line', 'd')], [wanted, line], `${size.width}`);
    assert.deepEqual(await faults(page), []);
  }
  assert.deepEqual(app.errors, []);
});

test('the hints speak of a mouse or a finger, whichever was used last', async () => {
  const mouse = await open(computer());
  await mouse.drag([[24, -15], [24, 15]]);
  assert.equal(await mouse.hint(), 'The blue part falls away. Flip it, or click Cut');
  await mouse.slide(DIAMOND);
  await mouse.settle();
  assert.equal(await mouse.hint(), 'Let go to see the cut');
  await mouse.lift();
  await mouse.settle();
  assert.equal(await mouse.hint(), 'Move the dots, draw it again, or click Cut');

  // A tablet on its side, with a mouse that comes and goes.
  const tablet = await open({ viewport: { width: 1024, height: 768 } });
  assert.ok(await tablet.page.isVisible('#all-tools'));
  await tablet.slide(DIAMOND);
  await tablet.settle();
  assert.equal(await tablet.hint(), 'Lift your finger to see the cut');
  await tablet.lift();
  await tablet.settle();
  assert.equal(await tablet.hint(), 'Move the dots, draw it again, or tap Cut');
  await tablet.page.mouse.click(1010, 560); // beside the triangle, where nothing is
  assert.equal(await tablet.hint(), 'Move the dots, draw it again, or click Cut');
  await tablet.page.touchscreen.tap(1010, 560);
  assert.equal(await tablet.hint(), 'Move the dots, draw it again, or tap Cut');
});

test('the second half of a double click on Cut or Cut it out does not press Unfold or Print, which have just appeared', async () => {
  for (const shape of [false, true]) {
    const app = await open(computer());
    if (shape) await app.shapes('house');
    else await app.drag(DIAMOND);
    const { x, y, width } = await app.page.locator('#cut').boundingBox();
    for (const at of [x + 5, x + width - 5]) {
      await app.page.mouse.dblclick(at, y + 20);
      assert.deepEqual([await app.count(), ...await shown(app, 'finish', 'printing')], [1, false, false]);
      await wait(app);
      if (at === x + 5) {
        await app.press('#undo');
        if (shape) await app.shapes('house');
        else await app.drag(DIAMOND);
      }
    }
    await app.context.close();
  }
});

test('a stroke begun where the last one ended counts at once after Enter or Escape, which have no second half', async () => {
  for (const [key, cuts] of [['Enter', 1], ['Escape', 0]]) {
    const app = await open(computer());
    const { page } = app;
    await app.drag(DIAMOND);
    const next = await Promise.all([[84, 6], [90, 0]].map(app.place));
    await page.keyboard.press(key);
    await page.mouse.down(); // the mouse is still where the stroke ended
    for (const at of next) await page.mouse.move(...at, { steps: 4 });
    await page.mouse.up();
    await app.settle();
    assert.deepEqual([await app.count(), await page.isVisible('#cancel')], [cuts, true], `${key}: ${await app.message()}`);
    await app.context.close();
  }
});

test('a press where the last one was counts at once after Escape or Back closed a screen', async () => {
  for (const close of [(page) => page.keyboard.press('Escape'), (page) => page.evaluate(() => new Promise((done) => { addEventListener('popstate', done, { once: true }); history.back(); }))]) {
    const app = await open(computer(undefined, still));
    const { page } = app;
    await app.cut(DIAMOND);
    await app.unfold();
    await close(page);
    assert.deepEqual(await shown(app, 'finish'), [false]);
    await page.mouse.down(); // the mouse is still on Unfold
    await page.mouse.up();
    assert.deepEqual(await shown(app, 'finish'), [true], String(close));
    await app.context.close();
  }
});

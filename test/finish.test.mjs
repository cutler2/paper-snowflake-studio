// Criteria 31, 33, 34 and 41: the opening, printing, saving, a new flake and Back, on the page itself.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import { build } from 'esbuild';
import { DIAMOND, openClose as open, pdfPages, readPdf } from './browser.mjs';
import { polar } from './drawing.mjs';
import { A4, compare, foldAndCut } from './fold-checker.mjs';
import { COMPUTERS, PHONES, back, computer, faults, isTitle, phone, startsAfresh } from './screen.mjs';
import { turned } from './support.mjs';

const ACROSS = [[24, -15], [24, 15]];
const shown = (app) => app.page.evaluate(() => [...document.querySelectorAll('.screen:not([hidden])')].map((e) => e.id).join());
const still = { reducedMotion: 'reduce' };

/** One cut with each tool, one of them the middle. */
async function drawAll(app) {
  await app.cut(ACROSS);
  await app.tool('line');
  await app.drag([[46, 0], [60, 12]]);
  await app.drag([[60, 12], [78, 0]]);
  await app.page.tap('#cut');
  await app.turn();
  await app.tool('curve');
  await app.drag([polar(48, 30), polar(70, 30)]);
  const { at } = (await app.dots()).find(({ name }) => name === 'Middle dot');
  await app.drag([at, [at[0] + 30, at[1]]], { onPage: true });
  await app.page.tap('#cut');
  assert.equal(await app.count(), 3, await app.message());
}

for (const cuts of [[ACROSS, DIAMOND], [DIAMOND]]) test(`31: the opening is the folded paper all the way, and ends on the flake designed, ${cuts.length > 1 ? 'with' : 'without'} a center hole`, async () => {
  const app = await open();
  const { page } = app;
  for (const cut of cuts) await app.cut(cut);
  const drawn = await app.drawn();
  await page.waitForTimeout(350);
  await page.clock.install();
  await page.clock.pauseAt(Date.now() + 60000);
  await page.tap('#unfold');
  assert.ok(!(await page.isVisible('#to-print')), 'the buttons wait for the paper');
  assert.ok(!(await page.isVisible('#opened')));
  /** How much of the paper lies at each place 2 mm apart, and how that compares with the flake. */
  const look = () => page.evaluate(() => {
    const layers = [...document.querySelectorAll('#opening path')];
    const flake = document.querySelector('#flake .paper');
    const place = (x, y) => Object.assign(document.getElementById('flake').createSVGPoint(), { x, y });
    let [covered, wrong, middle] = [0, 0, 0];
    for (let x = -101; x < 102; x += 2) {
      for (let y = -101; y < 102; y += 2) {
        const on = layers.some((path) => path.isPointInFill(place(x, y).matrixTransform(path.transform.baseVal.consolidate().matrix.inverse())));
        if (on) covered++;
        if (on && Math.hypot(x, y) < 20) middle++;
        // The flake lies turned by 90 degrees.
        if (on !== flake.isPointInFill(place(-y, x))) wrong++;
      }
    }
    return { layers: layers.length, covered, wrong, middle };
  });
  const views = [];
  for (const ms of [0, 500, 500, 480]) {
    await page.clock.runFor(ms);
    views.push(await look());
  }
  const parts = views.map(({ covered }) => covered / views.at(-1).covered);
  // The cone is one panel of twelve. Then come the quarter, the half and the whole.
  [1 / 12, 1 / 4, 1 / 2, 1].forEach((part, i) => assert.ok(Math.abs(parts[i] - part) < 0.04, `covers ${parts}`));
  assert.ok(views.every(({ layers }) => layers === 12));
  if (cuts.length > 1) assert.ok(views.every(({ middle }) => !middle), 'the hole is open from the first moment');
  else assert.ok(views.at(-1).middle > 300);
  assert.ok(views.at(-1).wrong < 250, `just before the end, ${views.at(-1).wrong} of 10,000 places differ`);
  await page.clock.runFor(500); // less than 2 seconds in all
  assert.equal(await page.getAttribute('#flake .paper', 'd'), drawn);
  assert.equal(await page.getAttribute('#finish-clip path', 'd'), drawn, 'with its folds and grain all over');
  assert.ok(await page.isVisible('#opened') && await page.isVisible('#to-print'));
  assert.equal(await page.locator('#opening path').count(), 0);
  assert.deepEqual(app.errors, []);
});

test('31: with reduced motion nothing moves', async () => {
  const app = await open(still);
  await app.cut(DIAMOND);
  await app.page.waitForTimeout(350);
  const layers = await app.page.evaluate(() => {
    document.getElementById('unfold').click();
    return document.querySelectorAll('#opening path').length;
  });
  assert.equal(layers, 0);
  assert.ok(await app.page.isVisible('#opened') && await app.page.isVisible('#to-print'));
});

test('31: Edit and Escape return to the same view, Rotate, tool, cuts and Undo, also while it opens', async () => {
  const app = await open();
  const { page } = app;
  await app.cut(DIAMOND);
  await app.cut([[26, 0], [32, 9], [38, 0]]);
  await app.step('undo');
  await app.tool('curve');
  await app.turn();
  const now = async () => [await app.design(), await page.textContent('#tool'), await page.getAttribute('#rotate', 'aria-label'), await page.textContent('#zoom'), await app.place([50, 0])];
  for (const whole of [false, true]) {
    if (whole) await app.view('whole');
    const before = await now();
    await app.unfold();
    await page.tap('#edit');
    assert.deepEqual([await shown(app), await now()], ['', before]);
    await page.waitForTimeout(350);
    await page.tap('#unfold');
    assert.equal(await shown(app), 'finish');
    await page.keyboard.press('Control+z'); // nothing out of sight may change
    await page.keyboard.press('Escape');
    assert.deepEqual([await shown(app), await now()], ['', before]);
    assert.equal(await page.locator('#opening path').count(), 0, 'and the opening has stopped');
  }
});

test('31: New flake is uncut, and nothing brings the design back', async () => {
  const app = await open(still);
  await app.cut(DIAMOND);
  await app.cut([[26, 0], [32, 9], [38, 0]]);
  await app.unfold();
  await app.newFlake();
  assert.deepEqual([await shown(app), await app.count(), await app.level(), (await app.flake()).length], ['', 0, null, 1]);
  await startsAfresh(app);
  assert.deepEqual(app.errors, []);
});

test('31: after New flake, the browser’s Back and Forward do not bring the old flake back either', async () => {
  const app = await open(still);
  const { page } = app;
  await app.cut(DIAMOND);
  await app.unfold();
  await app.newFlake();
  await page.waitForTimeout(350);
  const forward = async () => {
    await page.evaluate(() => history.forward());
    await page.waitForTimeout(350);
  };
  await forward();
  assert.deepEqual([await shown(app), await page.isVisible('#ask'), await app.count()], ['', false, 0]);
  await back(page);
  assert.deepEqual([await isTitle(page), await page.isVisible('#yours'), await page.isVisible('#play-design')], [true, false, true]);
  await forward();
  assert.deepEqual([await isTitle(page), await page.isVisible('#yours')], [true, false]);
  await app.press('#play-design');
  await page.waitForTimeout(350);
  await startsAfresh(app);
  assert.deepEqual(app.errors, []);
});

test('31: New flake clears Redo, also of a line that was taken back', async () => {
  const app = await open(still);
  await app.cut(DIAMOND);
  await app.drag([[26, 0], [32, 9], [38, 0]]);
  await app.step('undo');
  assert.ok(await app.can('redo'));
  await app.unfold();
  await app.newFlake();
  await startsAfresh(app);
});

test('18: with no cuts there is no next step. Done comes with the first cut, and gives way to X and Cut while a line waits', async () => {
  const app = await open();
  const { page } = app;
  const none = async (what) => {
    assert.deepEqual([await page.isVisible('#unfold'), await page.isVisible('#cut'), await page.isVisible('#cancel')], [false, false, false], what);
  };
  await none('at first');
  await app.drag(DIAMOND);
  assert.deepEqual([await page.isVisible('#unfold'), await page.isVisible('#cut'), await app.message()], [false, true, '']);
  await page.tap('#cut');
  assert.deepEqual([await page.isVisible('#unfold'), await page.isVisible('#cut'), await app.ready('unfold')], [true, false, true]);
  await app.drag([[20, 0], [26, 9], [32, 0]]);
  assert.deepEqual([await page.isVisible('#unfold'), await page.isVisible('#cut')], [false, true]);
  await page.tap('#cancel');
  await app.step('undo');
  await none('with every cut undone');
});

test('the second half of a double tap does not press what has just appeared there', async () => {
  const app = await open(still);
  const { page } = app;
  await app.drag(DIAMOND);
  const twice = (id) => page.evaluate((name) => {
    const box = document.getElementById(name).getBoundingClientRect();
    const [clientX, clientY] = [box.right - 20, box.top + 20];
    for (let i = 0; i < 2; i++) document.elementFromPoint(clientX, clientY).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
  }, id);
  await twice('cut');
  assert.deepEqual([await app.count(), await shown(app)], [1, ''], 'Cut, not Unfold');
  await page.waitForTimeout(350);
  await twice('unfold');
  assert.deepEqual([await app.count(), await shown(app)], [1, 'finish'], 'Unfold, not Share');
});

test('33: cuts drawn with all three tools print, with and without steps, as the flake on the screen', async () => {
  const app = await open(still);
  const { page } = app;
  await drawAll(app);
  const flake = await app.flake();
  await app.unfold();
  await app.printScreen();
  for (const steps of [true, false]) {
    const file = await app.pdf({ format: 'Letter' });
    assert.equal(pdfPages(file), 1);
    const gap = compare(foldAndCut(readPdf(file)), turned(flake, 90));
    assert.ok(gap <= 0.5, `${gap} mm apart`);
    assert.equal(await page.locator('#paper [data-role=step]').count(), steps ? 6 : 0);
    if (steps) await page.tap('#pattern-only');
  }
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('[id]')].map((e) => e.id).filter((id, i, all) => all.indexOf(id) < i)), [], 'the page styles nothing on the printed sheet by a name both use');
  // The browser's own Print works from the drawing screen, for the design as it is now.
  await page.tap('#close');
  await page.waitForTimeout(350);
  await page.tap('#edit');
  await app.step('undo');
  const file = await app.pdf({ format: 'A4' });
  assert.equal(pdfPages(file), 1);
  assert.ok(compare(foldAndCut(readPdf(file, A4)), turned(await app.flake(), 90)) <= 0.5);
  assert.deepEqual(app.errors, []);
});

test('29, 32: Print shows both versions, with the folding steps first and chosen, and the pictures are the only choice', async () => {
  const app = await open(still);
  const { page } = app;
  await app.cut(DIAMOND);
  await app.unfold();
  await app.printScreen();
  const state = () => page.evaluate(() => [...['with-steps', 'pattern-only'].map((id) => document.getElementById(id).getAttribute('aria-checked')),
    document.querySelectorAll('#paper [data-role=step]').length].join());
  const pictures = await page.evaluate(() => [...document.querySelectorAll('#pages image')].map((e) => (decodeURIComponent(e.getAttribute('href')).match(/data-role="step"/g) ?? []).length));
  assert.deepEqual(pictures, [6, 0]);
  const [on, off] = ['true,false,6', 'false,true,0'];
  assert.equal(await state(), on);
  assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('#printing button')].map((e) => e.textContent)), ['Close', 'With folding steps', 'Pattern only', 'Print']);
  for (const [id, after] of [['pattern-only', off], ['pattern-only', off], ['with-steps', on]]) {
    await page.tap(`#${id}`);
    assert.equal(await state(), after, id);
  }
  await page.focus('#with-steps');
  await page.keyboard.press('ArrowRight');
  assert.deepEqual([await state(), await page.evaluate(() => document.activeElement.id)], [off, 'pattern-only']);
  const outlined = await page.evaluate(() => ['with-steps', 'pattern-only'].map((id) => getComputedStyle(document.getElementById(id)).borderTopColor));
  assert.deepEqual(outlined, ['rgba(0, 0, 0, 0)', 'rgb(27, 90, 135)']);
  // The last choice is kept.
  await page.waitForTimeout(350);
  await page.tap('#close');
  await page.waitForTimeout(350);
  await app.printScreen();
  assert.equal(await state(), off);
});

test('the page kept for the browser’s own Print never holds an old flake, also where it does not say that it prints', async () => {
  const app = await open(still);
  const { page } = app;
  const paper = () => page.innerHTML('#paper');
  const changes = {
    cut: () => app.cut([[26, 0], [32, 9], [38, 0]]),
    undo: () => app.step('undo'),
    redo: () => app.step('redo'),
    'new flake': () => app.newFlake(),
  };
  await app.cut(DIAMOND);
  for (const [what, change] of Object.entries(changes)) {
    await app.unfold();
    const old = await paper();
    assert.match(old, /data-role="cut"/);
    if (what !== 'new flake') {
      await page.tap('#edit');
      await page.waitForTimeout(350);
    }
    await change();
    assert.equal(await paper(), '', what);
    if (what === 'new flake') continue;
    await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
    assert.match(await paper(), /data-role="cut"/, `${what}: it is made when the browser says that it prints`);
    assert.notEqual(await paper(), old, what);
  }
});

test('31: the page to print is not made while the paper opens, unless it is printed then', async () => {
  const app = await open();
  const { page } = app;
  await app.cut(DIAMOND);
  const sheets = () => page.evaluate(() => [document.querySelector('#finish').matches('.opening'), document.querySelectorAll('#paper svg').length]);
  for (const [what, act, then] of [
    ['it lies flat', () => page.waitForSelector('#finish:not(.opening)'), [false, 1]],
    ['it is printed', () => page.evaluate(() => dispatchEvent(new Event('beforeprint'))), [true, 1]],
    ['it is closed', () => page.keyboard.press('Escape'), [false, 1]],
  ]) {
    await page.waitForTimeout(350);
    await page.tap('#unfold');
    assert.deepEqual(await sheets(), [true, 0], what);
    await act();
    assert.deepEqual(await sheets(), then, what);
    if (await page.isVisible('#finish')) await page.keyboard.press('Escape');
    await app.step('undo');
    await app.step('redo');
  }
});

test('34: Print opens the print window, and says so if it did not, until it does', async () => {
  const app = await open(still);
  const { page } = app;
  const said = () => page.textContent('#printed');
  await app.cut(DIAMOND);
  await app.unfold();
  await app.printScreen();
  await page.evaluate(() => { window.printed = 0; addEventListener('beforeprint', () => { window.printed++; }); });
  await page.tap('#print');
  await page.waitForTimeout(1700);
  assert.deepEqual([await page.evaluate(() => window.printed), await said()], [1, '']);
  for (const blocked of [() => {}, () => { throw new Error('blocked'); }]) {
    await page.evaluate(`window.print = ${blocked}`);
    await page.tap('#print');
    await page.waitForFunction(() => document.getElementById('printed').textContent);
    assert.equal(await said(), 'The print window did not open. Try Print in your browser’s own menu.');
    await page.evaluate(() => dispatchEvent(new Event('beforeprint')));
    assert.equal(await said(), '', 'it was only late');
    await page.waitForTimeout(700); // or the next press counts as this one
  }
  assert.deepEqual(app.errors, []);
});

/** Press a button twice, this far apart, as a finger does. */
const twice = (page, id, gap) => page.evaluate(async ([name, ms]) => {
  const press = () => document.getElementById(name).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
  press();
  if (ms) await new Promise((done) => { setTimeout(done, ms); });
  press();
}, [id, gap]);

test('34: a double tap on Print or Share does it once, and a later press does it again', async () => {
  const app = await open(still);
  const { page } = app;
  await app.cut(DIAMOND);
  await app.unfold();
  await page.evaluate(() => {
    window.done = 0;
    window.print = () => { window.done++; dispatchEvent(new Event('beforeprint')); };
    HTMLAnchorElement.prototype.click = () => { window.done++; };
  });
  for (const id of ['share', 'print']) {
    if (id === 'print') await app.printScreen();
    await page.evaluate(() => { window.done = 0; });
    let times = 0;
    for (const gap of [0, 100, 280]) {
      await twice(page, id, gap);
      await page.waitForTimeout(1300);
      assert.equal(await page.evaluate(() => window.done), ++times, `${id}, ${gap} ms apart`);
    }
  }
  assert.deepEqual(app.errors, []);
});

test('34: a failure that comes late does not show on a screen opened again since, which works as new', async () => {
  const app = await open(still);
  const { page } = app;
  await app.cut(DIAMOND);
  await app.unfold();
  await page.evaluate(() => {
    window.tries = 0;
    window.print = () => { window.tries++; };
    HTMLCanvasElement.prototype.toBlob = (done) => { window.tries++; setTimeout(() => done(null), 1800); };
  });
  const text = (id) => page.textContent(`#${id}`);
  await app.printScreen();
  await page.tap('#print');
  await page.tap('#close');
  await page.waitForTimeout(350);
  await app.printScreen();
  await page.waitForTimeout(1500);
  assert.equal(await text('printed'), '');
  // A press on the new screen counts, even while the old one is still waiting.
  await page.waitForTimeout(700);
  await page.tap('#print');
  await page.tap('#close');
  await page.waitForTimeout(350);
  await app.printScreen();
  await page.tap('#print');
  assert.equal(await page.evaluate(() => window.tries), 3);
  await page.waitForFunction(() => document.getElementById('printed').textContent);

  await page.tap('#close');
  await page.waitForTimeout(350);
  await page.tap('#share');
  await page.waitForFunction(() => window.tries === 4);
  await page.tap('#edit');
  await app.unfold();
  assert.deepEqual([await text('share'), await page.getAttribute('#share', 'aria-disabled')], ['Download', 'false']);
  await page.waitForTimeout(1800);
  assert.deepEqual([await text('saved'), await text('share')], ['', 'Download']);
});

test('34: the message about printing goes at the next action', async () => {
  const app = await open(still);
  const { page } = app;
  await app.cut(DIAMOND);
  await app.unfold();
  await app.printScreen();
  await page.evaluate(() => { window.print = () => {}; });
  for (const id of ['pattern-only', 'with-steps']) {
    await page.tap('#print');
    await page.waitForFunction(() => document.getElementById('printed').textContent);
    await page.tap(`#${id}`);
    assert.equal(await page.textContent('#printed'), '', id);
    await page.waitForTimeout(700);
  }
});

test('34: Download shows that it is working, and gives the flake as a 2000 square picture in two colours and their blends', async () => {
  const app = await open(still);
  const { page } = app;
  await drawAll(app);
  await app.unfold();
  let downloads = 0;
  page.on('download', () => { downloads++; });
  const [download, [label, busy]] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => {
    const button = document.getElementById('share');
    button.click();
    button.click(); // ignored until it is done
    return [button.textContent, button.getAttribute('aria-disabled')];
  })]);
  assert.deepEqual([label, busy, download.suggestedFilename()], ['Preparing…', 'true', 'snowflake.png']);
  const png = await readFile(await download.path());
  await page.waitForFunction(() => document.getElementById('share').textContent === 'Download');
  assert.deepEqual([downloads, await page.textContent('#saved')], [1, '']);
  const found = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const ctx = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
    ctx.drawImage(image, 0, 0);
    const { data: px } = ctx.getImageData(0, 0, image.width, image.height);
    const path = new Path2D(document.querySelector('#flake .paper').getAttribute('d'));
    const scale = 9; // pixels for each mm
    const back = [px[0], px[1], px[2]];
    const white = (x, y) => (px[(y * image.width + x) * 4] - back[0]) / (255 - back[0]);
    let odd = 0;
    let wrong = 0;
    const near = Object.assign(document.createElement('canvas'), { width: 10, height: 10 }).getContext('2d');
    near.lineWidth = 1; // within 0.5 either side of the outline
    for (let y = 0; y < image.height; y++) {
      for (let x = 0; x < image.width; x++) {
        const w = white(x, y);
        for (let k = 1; k < 3; k++) {
          if (Math.abs(px[(y * image.width + x) * 4 + k] - (back[k] + w * (255 - back[k]))) > 2) odd++;
        }
        if (x % 4 || y % 4) continue;
        const [right, down] = [(x + 0.5 - image.width / 2) / scale, (y + 0.5 - image.height / 2) / scale];
        const at = [-down, right]; // the path lies turned by 90 degrees
        if (w > 0.02 && w < 0.98) wrong += !near.isPointInStroke(path, ...at);
        else if ((w > 0.5) !== near.isPointInPath(path, ...at, 'evenodd')) wrong += !near.isPointInStroke(path, ...at);
      }
    }
    return { size: [image.width, image.height], odd, wrong, back };
  }, png.toString('base64'));
  assert.deepEqual([found.size, found.odd, found.wrong], [[2000, 2000], 0, 0]);
  assert.ok(found.back[2] > found.back[0], 'the background is blue');
});

test('Download takes the flake as it is when pressed, not as it is after the wait', async () => {
  // On a page each, because a picture is made only once.
  const press = async (...ids) => {
    const app = await open(still);
    const { page } = app;
    await app.cut(DIAMOND);
    await app.unfold();
    const [file] = await Promise.all([page.waitForEvent('download'), page.evaluate((all) => {
      for (const id of all) document.getElementById(id).click();
    }, ids)]);
    return [await app.count(), await readFile(await file.path())];
  };
  const [[, wanted], [left, got]] = [await press('share'), await press('share', 'new-flake', 'start-new')];
  assert.equal(left, 0);
  assert.ok(got.equals(wanted));
});

test('a download that is refused later counts as a picture that was not saved', async () => {
  const { outputFiles } = await build({
    entryPoints: [new URL('../src/share.js', import.meta.url).pathname],
    bundle: true,
    format: 'iife',
    globalName: 'share',
    write: false,
    plugins: [{
      name: 'refuse',
      setup: ({ onLoad }) => onLoad({ filter: /download\.js$/ }, () => ({ contents: 'export const download = () => Promise.reject(new Error("refused"));' })),
    }],
  });
  const { page } = await open();
  const result = await page.evaluate(`(() => {
    ${outputFiles[0].text}
    return share.givePicture(new Blob(['a picture'])).then(() => 'saved', (error) => error.message);
  })()`);
  assert.equal(result, 'refused'); // and the next test shows what the page then says
});

test('a picture the browser cannot make is owned up to', async () => {
  const app = await open(still);
  const { page } = app;
  await app.cut(DIAMOND);
  await app.unfold();
  for (const broken of ['(done) => done(null)', '() => { throw new Error("no memory"); }']) {
    await page.evaluate(`HTMLCanvasElement.prototype.toBlob = ${broken}`);
    await page.tap('#share');
    await page.waitForFunction(() => document.getElementById('saved').textContent);
    assert.deepEqual([await page.textContent('#saved'), await page.textContent('#share')], ['The picture could not be saved. Try again.', 'Download']);
    await page.waitForTimeout(700); // or the next press counts as this one
  }
});

test('41: Back closes Print, then Unfold, and keeps the design, however they were opened and closed before', async () => {
  const app = await open(still);
  const { page } = app;
  const back = async () => {
    await page.evaluate(() => history.back());
    await page.waitForTimeout(350);
  };
  await app.cut(DIAMOND);
  const design = await app.design();
  const steps = () => page.evaluate(() => history.state?.screens ?? 0);
  // By button first, which must leave no step behind.
  await app.unfold();
  await app.printScreen();
  assert.equal(await steps(), 3);
  await page.evaluate(() => { document.getElementById('close').click(); document.getElementById('edit').click(); });
  await page.waitForTimeout(200);
  assert.deepEqual([await shown(app), await steps()], ['', 1]);
  for (let round = 0; round < 2; round++) {
    await app.unfold();
    await app.printScreen();
    await back();
    assert.equal(await shown(app), 'finish');
    await app.printScreen();
    await page.tap('#close');
    await page.waitForTimeout(150);
    assert.deepEqual([await shown(app), await steps()], ['finish', 2]);
    await back();
    assert.deepEqual([await shown(app), await steps(), await app.design()], ['', 1, design]);
  }
  // Forward opens nothing, and does not use up the next Back.
  await page.evaluate(() => history.forward());
  await page.waitForTimeout(200);
  assert.deepEqual([await shown(app), await steps()], ['', 1]);
  // Two steps at once.
  await app.unfold();
  await app.printScreen();
  await page.evaluate(() => history.go(-2));
  await page.waitForTimeout(200);
  assert.deepEqual([await shown(app), await app.design()], ['', design]);
  assert.equal(await page.evaluate(() => document.getElementById('app').inert), false);
  assert.deepEqual(app.errors, []);
});

test('41: Back closes the Shapes sheet and the tool menu, also after each was closed by button, and cuts nothing', async () => {
  const app = await open(still);
  const { page } = app;
  const steps = () => page.evaluate(() => history.state?.screens ?? 0);
  const showing = () => page.evaluate(() => ['over', 'shape-sheet', 'finish'].filter((id) => !document.getElementById(id).hidden).join());
  const back = async () => {
    await page.evaluate(() => history.back());
    await page.waitForTimeout(350);
  };
  await app.cut(DIAMOND);
  const design = await app.design();
  const focused = () => page.evaluate(() => document.activeElement.id);
  for (let round = 0; round < 2; round++) {
    await page.tap('#tool');
    assert.deepEqual([await showing(), await steps()], ['over', 2]);
    await back();
    assert.deepEqual([await showing(), await steps(), await focused(), await page.getAttribute('#tool', 'aria-expanded')], ['', 1, 'tool', 'false']);
    await app.tool(round ? 'free' : 'line');
    await page.waitForTimeout(350);
    assert.deepEqual([await showing(), await steps()], ['', 1]);
    await app.shapes('tree');
    assert.deepEqual([await showing(), await steps()], ['shape-sheet', 2]);
    await back();
    assert.deepEqual([await showing(), await steps(), await app.design(), await app.ink(), await focused()], ['', 1, design, '', 'shapes']);
    await app.shapes('tree');
    await page.tap('#close-shapes');
    await page.waitForTimeout(350);
    assert.deepEqual([await showing(), await steps()], ['', 1]);
    // The next screen still has its own step.
    await app.unfold();
    assert.deepEqual([await showing(), await steps()], ['finish', 2]);
    await back();
    assert.deepEqual([await showing(), await steps(), await app.design()], ['', 1, design]);
  }
  // Closing one and opening the next at once leaves one step.
  await page.evaluate(() => { for (const id of ['tool', 'over', 'shapes']) document.getElementById(id).click(); });
  await page.waitForTimeout(350);
  assert.deepEqual([await showing(), await steps()], ['shape-sheet', 2]);
  await app.shape('tree');
  await page.tap('#cut-out');
  await page.waitForTimeout(350);
  assert.deepEqual([await showing(), await steps(), await app.count(), app.errors], ['', 1, 2, []]);
});

test('41: where history throws or does nothing, the buttons still open and close every screen', async () => {
  for (const broken of ['() => { throw new Error("not here"); }', '() => {}']) {
    const app = await open(still);
    const { page } = app;
    await page.evaluate(`for (const name of ['pushState', 'replaceState', 'go', 'back']) history[name] = ${broken}`);
    await app.cut(DIAMOND);
    for (let round = 0; round < 2; round++) {
      await app.tool(round ? 'free' : 'line');
      await app.shapes();
      await page.tap('#close-shapes');
      await app.unfold();
      await app.printScreen();
      assert.equal(await shown(app), 'finish,printing');
      await page.tap('#close');
      await page.waitForTimeout(350);
      await page.tap('#edit');
      assert.equal(await shown(app), '');
    }
    assert.deepEqual(app.errors, []);
  }
});

test('41: where only going back does nothing, Back still closes the screens opened after that', async () => {
  const app = await open(still);
  const { page } = app;
  await page.evaluate(() => { history.go = () => {}; });
  await app.cut(DIAMOND);
  await app.unfold();
  await page.tap('#edit');
  await app.unfold();
  await app.printScreen();
  await page.waitForTimeout(1000);
  assert.equal(await page.evaluate(() => history.state.screens), 3);
  for (const left of ['finish', '']) {
    await page.evaluate(() => history.back());
    await page.waitForTimeout(350);
    assert.equal(await shown(app), left);
  }
  assert.deepEqual(app.errors, []);
});

test('41: after a reload with a screen open, the page starts at the drawing and Unfold and Back still work', async () => {
  const app = await open({ ...still, ...phone([360, 560]) });
  const { page } = app;
  page.on('dialog', (d) => d.accept());
  await app.cut(DIAMOND);
  await app.unfold();
  await page.reload();
  assert.deepEqual([await shown(app), await page.evaluate(() => history.state.screens)], ['', 1]);
  await app.cut(DIAMOND);
  await app.unfold();
  await page.evaluate(() => history.back());
  await page.waitForTimeout(200);
  assert.deepEqual([await shown(app), await app.count()], ['', 1]);
});

test('arrow keys on a choice leave the browser its shortcuts', async () => {
  const app = await open(still);
  const { page } = app;
  /** Whether the page left the key to the browser. */
  const press = (selector, more) => page.evaluate(([one, rest]) => document.querySelector(one).dispatchEvent(
    new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true, ...rest })), [selector, more]);
  const chosen = (group) => page.evaluate((one) => document.querySelector(`${one} [aria-checked=true]`)?.id || document.querySelector(`${one} [aria-checked=true]`)?.value, group);
  await app.cut(DIAMOND);
  const choices = {
    '#shape': () => app.shapes('house'),
    '#pages': async () => { await page.tap('#close-shapes'); await app.unfold(); await app.printScreen(); },
  };
  for (const [group, show] of Object.entries(choices)) {
    await show();
    const [now, was] = [`${group} [aria-checked=true]`, await chosen(group)];
    for (const key of ['altKey', 'ctrlKey', 'metaKey']) {
      assert.equal(await press(now, { [key]: true }), true, `${group}, ${key}`);
      assert.equal(await chosen(group), was, `${group}, ${key}`);
    }
    assert.equal(await press(now, {}), false, group);
    assert.notEqual(await chosen(group), was, group);
  }
  await page.tap('#close');
  await page.waitForTimeout(350);
  await page.tap('#edit');
  await page.tap('#tool');
  const focused = () => page.evaluate(() => document.activeElement.value);
  const was = await focused();
  assert.equal(await press('#over [aria-checked=true]', { key: 'ArrowDown', altKey: true }), true);
  assert.equal(await focused(), was);
  assert.equal(await press('#over [aria-checked=true]', { key: 'ArrowDown' }), false);
  assert.notEqual(await focused(), was);
});

/** How the paper lies on the finish page: what is there to see, and what the button says. */
const lies = (page) => page.evaluate(() => ({
  open: getComputedStyle(document.getElementById('opened')).display !== 'none', closed: document.querySelectorAll('#closed path').length,
  moving: document.querySelectorAll('#opening path').length, next: document.getElementById('show-folded').getAttribute('aria-label'),
}));
const OPEN = { open: true, closed: 0, moving: 0, next: 'Fold it up' };
const FOLDED = { open: false, closed: 1, moving: 0, next: 'Unfold it' };

test('C2a: at every size the round button shows the triangle and opens it again, by touch and by key, and a double tap counts once', () => Promise.all([
  ...[...PHONES, [844, 340], [667, 331]].map((size) => [size, phone(size, still)]), ...COMPUTERS.map((size) => [size, computer(size, still)]),
].map(async ([size, options]) => {
  const app = await open(options);
  const { page } = app;
  const name = size.join(' by ');
  await app.cut(DIAMOND);
  await app.unfold();
  assert.deepEqual([await lies(page), await faults(page)], [OPEN, []], name);
  const [flake, button] = await Promise.all(['#flake', '#show-folded'].map((id) => page.locator(id).boundingBox()));
  await app.press('#show-folded');
  assert.deepEqual([await lies(page), await faults(page)], [FOLDED, []], name);
  const cone = await page.locator('#closed path').boundingBox();
  assert.ok(cone.x >= flake.x && cone.y >= flake.y && cone.x + cone.width <= flake.x + flake.width && cone.y + cone.height <= flake.y + flake.height, `${name}: whole`);
  assert.deepEqual(await page.locator('#show-folded').boundingBox(), button, name);
  await page.waitForTimeout(350);
  for (const key of ['Enter', 'Space']) {
    await page.focus('#show-folded');
    await page.keyboard.press(key);
    assert.deepEqual([await lies(page), await page.evaluate(() => document.activeElement.id)], [key === 'Enter' ? OPEN : FOLDED, 'show-folded'], `${name} ${key}`);
    await page.waitForTimeout(350);
  }
  await twice(page, 'show-folded', 100);
  assert.deepEqual(await lies(page), OPEN, `${name}: a double tap`);
  await page.waitForTimeout(350);
  await app.press('#show-folded');
  await app.press('#edit');
  await app.unfold();
  assert.deepEqual(await lies(page), OPEN, `${name}: each opening starts unfolded`);
  assert.deepEqual(app.errors, []);
})));

test('C2a: with motion it folds up and unfolds, turns back from where it is if pressed on the way, and ends with the page', async () => {
  const app = await open();
  const { page } = app;
  await app.cut(DIAMOND);
  await app.unfold();
  await page.tap('#show-folded');
  assert.deepEqual(await lies(page), { open: false, closed: 0, moving: 12, next: 'Unfold it' });
  await page.waitForFunction(() => document.querySelector('#closed path'));
  assert.deepEqual(await lies(page), FOLDED);
  await page.tap('#show-folded');
  assert.deepEqual(await lies(page), { open: false, closed: 0, moving: 12, next: 'Fold it up' });
  await page.waitForTimeout(500);
  await page.tap('#show-folded');
  const began = Date.now();
  await page.waitForFunction(() => document.querySelector('#closed path'));
  assert.ok(Date.now() - began < 1300, 'it had not far to go');
  await page.tap('#show-folded');
  await page.waitForFunction(() => !document.querySelector('#opening path'));
  assert.deepEqual(await lies(page), OPEN);
  await page.tap('#show-folded');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#opening path').count(), 0, 'it has stopped');
  assert.deepEqual(app.errors, []);
});

test('C2b: with it folded up, the design, the saved picture and the printed page are the same', async () => {
  // On a page each, because a picture is made only once.
  const all = async (isFolded) => {
    const app = await open(still);
    const { page } = app;
    await app.cut(DIAMOND);
    const drawn = await app.drawn();
    await app.unfold();
    if (isFolded) await page.tap('#show-folded');
    const download = page.waitForEvent('download');
    await page.tap('#share');
    const picture = await readFile(await (await download).path());
    assert.equal(await app.drawn(), drawn);
    return [picture.toString('base64'), await page.innerHTML('#paper'), await app.drawn()];
  };
  assert.ok(isDeepStrictEqual(await all(true), await all(false)));
});

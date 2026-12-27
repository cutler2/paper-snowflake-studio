import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { DIFFICULTIES } from '../src/config.js';
import { open } from './browser.mjs';
import { compare, foldAndCut } from './fold-checker.mjs';

const TIDIED = 'Tidied your cut so scissors can follow it. Undo if it is not what you wanted.';
/** A box cut dragged into the point edge, starting and ending just outside the paper. */
const box = (from, to, depth) => [[from, -0.5], [from, depth], [to, depth], [to, -0.5]];

const loopsInFlake = (app) => app.page.evaluate(() => document.getElementById('flake-path').getAttribute('d').split('M').length - 1);
const sameSheet = async (app) => assert.ok(compare(foldAndCut(await app.sheet()), await app.flakeOnSheet()) <= 0.5);

test('each tool makes a cut that shows on the wedge, the flake and the sheet at once', async () => {
  const app = await open();
  for (const tool of ['free', 'house', 'tree', 'heart']) {
    const before = (await app.design()).split(',');
    if (tool === 'free') await app.drag(...box(40, 56, 12));
    else {
      await app.tool(tool);
      assert.ok(await app.page.isVisible('#preview') && await app.page.isVisible('#flake-preview'));
      await app.page.click('#cut');
    }
    const now = (await app.design()).split(',');
    assert.ok(now[0] !== before[0] && now[1] !== before[1], tool);
    assert.equal(await app.count(), 1);
    assert.equal(await loopsInFlake(app), 7, `${tool}: six whole cut-outs`);
    await sameSheet(app);
    await app.page.click('#undo');
  }
  assert.deepEqual(app.errors, []);
});

test('tapping an edge, corners and an edge makes a cut, and a pending line can be cancelled', async () => {
  const app = await open();
  await app.tap([45, 0], [45, 12]);
  assert.ok(await app.page.isVisible('#drawn'));
  await app.page.click('#cancel-line');
  assert.equal(await app.page.locator('#drawn').count(), 0);
  await app.tap([50, 0], [50, 12], [64, 12], [64, 0]);
  assert.equal(await app.count(), 1, await app.message());
  // Finishing with a tap off the paper ends the cut where it leaves.
  await app.tap([30, 17.3], [38, 12], [70, 60]);
  assert.equal(await app.count(), 2, await app.message());
});

test('every refusal shows its message and problem spot, and changes nothing', async () => {
  const app = await open();
  const refused = async (text, act, { outlined = true } = {}) => {
    const before = [await app.design(), await app.count()];
    await act();
    assert.equal(await app.message(), text);
    assert.deepEqual([await app.design(), await app.count()], before, text);
    if (outlined) assert.ok(await app.page.isVisible('#spot'), `${text}: no problem spot`);
  };
  const noEdge = 'Scissors have to start and finish at an edge. Take the line to an edge.';
  await refused(noEdge, () => app.drag([50, -5], [55, 14]));
  await refused(noEdge, () => app.tap([60, 14]));
  await refused('That would cut into the centre, which holds the flake together. Stay outside the marked area.', () => app.drag([15, -4], [10, 14]));
  await refused('That leaves a strip too thin to survive. Leave more paper here.', () => app.drag(...box(35, 60, 17)));
  await refused('That is too small to cut through 12 layers. Make it bigger.', () => app.drag(...box(50, 56, 9)));
  await refused('The line crosses itself. Try a simpler one.', () => app.drag([40, -1], [62, 24], [64, 6], [38, 14], [34, -2]));

  await app.tool('house');
  await app.page.click('#cut');
  await app.tool('house');
  await app.page.mouse.click(...(await app.place([68, 0])));
  assert.ok(await app.page.locator('#preview.bad').count(), 'a shape that does not fit looks different');
  await refused('A shape needs uncut fold behind it. Slide it along.', () => app.page.click('#cut'));
  await app.page.click('#cancel');

  // One big cut leaves no room for a shape.
  await app.page.click('#undo');
  await app.drag([48, -5], [38, 30]);
  assert.equal(await app.count(), 1);
  await refused('There is no room left for this shape. Try a smaller one, or undo a cut.', () => app.tool('house'), { outlined: false });
  await app.page.click('#undo');
  assert.ok(await app.page.isVisible('#preview'), 'undoing made room for the shape');
  assert.deepEqual(app.errors, []);
});

for (const [level, { name, maxCuts, minOpening, minCircle, bridge, centre }] of Object.entries(DIFFICULTIES)) {
  test(`${level}: the cut after the last is refused`, async () => {
    const app = await open();
    await app.page.click(`#levels >> text=${name}`);
    const width = minOpening + 0.8;
    for (let at = centre + 1; at < 85 && (await app.count()) < maxCuts; at += width + bridge + 0.8) {
      for (const flip of [false, true]) {
        const c = Math.cos(Math.PI / 6);
        const corners = [[at, 0], [at + width * 0.2, minCircle * 1.6], [at + width * 0.8, minCircle * 1.6], [at + width, 0]]
          .map(([x, y]) => (flip ? [x * c + y / 2, x / 2 - y * c] : [x, y]));
        const lines = [corners[0], ...corners.slice(1, 3), corners[3]];
        if ((await app.count()) < maxCuts) await app.drag(...lines);
      }
    }
    assert.equal(await app.count(), maxCuts);
    assert.equal(await app.page.textContent('#count'), `Cuts used: ${maxCuts} of ${maxCuts}`);
    await sameSheet(app);
    const before = await app.design();
    for (const act of [() => app.drag(...box(40, 56, 12)), () => app.tap([50, 0]), () => app.tool('tree')]) {
      await act();
      assert.equal(await app.message(), `All ${maxCuts} cuts are used. Undo one to change it.`);
      assert.equal(await app.design(), before);
    }
  });
}

test('a simplified cut is made and says so; a tidy or snapped one says nothing', async () => {
  const app = await open();
  await app.drag([45, 3], [45, 12], [60, 12], [60, 3]);
  assert.equal(await app.count(), 1);
  assert.equal(await app.message(), '', 'snapping an end within 4 does not count');
  await app.page.click('#undo');
  await app.drag([42, -0.5], [44, 11], [50, 14], [58, 13], [62, 7], [63, -0.5]);
  assert.equal(await app.count(), 1, await app.message());
  assert.equal(await app.message(), TIDIED);
  await app.page.click('#undo');
  // Three straight lines is all Easy allows. Neither reaching the edge nor sliding along it costs one.
  for (const [line, corners] of [[[[45, 2.5], [53, 14], [62, 2.5]], 3], [[[28, 0.4], [48, 0.4], [55, 14], [66, 0]], 3], [[[28, 0.4], [48, 0.4], [49, 13], [62, 13], [63, 0.4]], 4]]) {
    await app.drag(...line);
    assert.equal(await app.count(), 1, await app.message());
    assert.equal(await app.message(), '');
    // The fresh wedge has 3 corners, and a cut into one fold adds its own.
    assert.equal((await app.page.getAttribute('#wedge-path', 'd')).split('L').length, 3 + corners);
    await app.page.click('#undo');
  }
  // Drags that go on 2 mm past the edge, one of them wandering back over the paper.
  for (const line of [box(45, 60, 12), [[45, -2], [52, 13], [60, -2]], [[45, -2], [52, 13], [60, -2], [66, 8]]]) {
    await app.drag(...line);
    assert.equal(await app.count(), 1);
    assert.equal(await app.message(), '');
    await app.page.click('#undo');
  }
});

test('the fold labels stay beside uncut fold, and go when little is left', async () => {
  const app = await open();
  // Whether there is paper beside the whole of each label. The fold is 5 from its baseline.
  const labels = () => app.page.evaluate(() => {
    const paper = document.getElementById('wedge-path');
    return [...document.querySelectorAll('.fold-label')].map((label) => {
      const { x, width } = label.getBBox();
      const m = label.getCTM();
      const own = paper.getCTM().inverse();
      return [0, 0.25, 0.5, 0.75, 1].every((t) => paper.isPointInFill(new DOMPoint(x + t * width, -5.6).matrixTransform(m).matrixTransform(own)));
    });
  });
  assert.deepEqual(await labels(), [true, true]);
  for (const [tool, edge] of [['house', [40, 0]], ['tree', [50, 0]], ['heart', [40, 23]]]) {
    await app.tool(tool);
    await app.page.mouse.click(...(await app.place(edge)));
    await app.page.click('#cut');
    const found = await labels();
    assert.ok(found.length && found.every(Boolean), tool);
    if (tool !== 'house') await app.page.click('#undo');
  }
  await app.page.click('text=Hard');
  await app.drag([24, -2], [20, 14]);
  assert.equal(await app.count(), 1);
  assert.deepEqual(await labels(), [true, true]);
  await app.drag([12.2, -2], [11, 8.5]);
  assert.equal(await app.count(), 2, await app.message());
  assert.deepEqual(await labels(), []);
});

test('a cut from the point edge to the valley edge keeps the centre side', async () => {
  const app = await open();
  await app.drag([62, -0.5], [54, 32]);
  assert.equal(await app.count(), 1);
  const heights = await app.page.evaluate(() => ['wedge-path', 'flake-path'].map((id) => document.getElementById(id).getBBox().height));
  assert.ok(heights[0] < 66 && heights[1] < 126, String(heights));
  await sameSheet(app);
});

test('undo, start over and changing difficulty', async () => {
  const app = await open();
  const fresh = await app.design();
  for (const tool of ['house', 'tree', 'heart']) {
    await app.tool(tool);
    await app.page.click('#cut');
  }
  assert.equal(await app.count(), 3);
  const full = await app.design();

  await app.page.click('#over');
  assert.equal(await app.design(), fresh);
  await app.page.click('#undo');
  assert.equal(await app.design(), full);

  await app.page.click('text=Hard');
  assert.equal(await app.page.textContent('#count'), 'Cuts used: 0 of 8');
  await app.page.click('#undo');
  assert.equal(await app.design(), full);
  assert.ok(await app.page.isChecked('input[value=easy]'));

  for (let i = 0; i < 3; i++) await app.page.keyboard.press(i === 1 ? 'Meta+z' : 'Control+z');
  assert.equal(await app.design(), fresh);
  assert.equal(await app.page.getAttribute('#undo', 'aria-disabled'), 'true');
});

test('smaller and bigger step through the heights on offer', async () => {
  const app = await open();
  await app.page.click('text=Medium');
  await app.tool('tree');
  const height = () => app.page.evaluate(() => {
    const [a, b] = [document.getElementById('preview').getPointAtLength(0), document.getElementById('preview').getBBox()];
    return a && Math.round(b.height);
  });
  const middle = await height();
  await app.page.click('#bigger');
  assert.ok((await height()) > middle);
  assert.equal(await app.page.getAttribute('#bigger', 'aria-disabled'), 'true');
  await app.page.click('#smaller');
  await app.page.click('#smaller');
  assert.ok((await height()) < middle);
  assert.equal(await app.page.getAttribute('#smaller', 'aria-disabled'), 'true');
});

test('Unfold, Print and Save picture wait for a first cut', async () => {
  const app = await open();
  for (const id of ['unfold', 'print', 'save']) {
    assert.equal(await app.page.getAttribute(`#${id}`, 'aria-disabled'), 'true');
    await app.page.locator(`#${id}`).click({ force: true });
  }
  assert.ok(await app.page.isVisible('text=Make a cut first'));
  assert.ok(await app.page.isVisible('#wedge'));
  assert.equal(await app.page.evaluate(() => window.printed), undefined);
  await app.tool('house');
  await app.page.click('#cut');
  assert.ok(!(await app.page.isVisible('text=Make a cut first')));
});

test('Unfold opens the flake within 2 seconds and coming back changes nothing', async () => {
  const app = await open();
  for (const tool of ['house', 'heart']) {
    await app.tool(tool);
    await app.page.click('#cut');
  }
  const before = await app.design();
  await app.page.click('#unfold');
  const began = Date.now();
  assert.ok(await app.page.locator('#opening path').count(), 'the opening is animated');
  await app.page.waitForFunction(() => !document.querySelector('#opening path'));
  assert.ok(Date.now() - began <= 2000);
  assert.equal(await app.page.isVisible('#wedge'), false);
  assert.equal(await app.design(), before);
  assert.ok(await app.page.isVisible('#flake-path'));
  await app.page.click('#print');
  assert.equal(await app.page.evaluate(() => window.printed), 1);

  await app.page.keyboard.press('Escape');
  assert.ok(await app.page.isVisible('#wedge'));
  assert.deepEqual([await app.design(), await app.count()], [before, 2]);
  await app.page.click('#unfold');
  await app.page.click('text=Back to cutting');
  await app.page.click('#undo');
  assert.equal(await app.count(), 1);
});

test('the opening ends flat, on the same outline as the flake', async () => {
  const app = await open();
  await app.tool('heart');
  await app.page.click('#cut');
  await app.page.click('#unfold');
  const widest = await app.page.evaluate(() => new Promise((resolve) => {
    let last = null;
    const look = () => {
      const g = document.getElementById('opening');
      if (!g.childElementCount) return resolve(last);
      const { x, y, width, height } = g.getBBox();
      last = [x, y, width, height];
      return requestAnimationFrame(look);
    };
    look();
  }));
  const flat = await app.page.evaluate(() => (({ x, y, width, height }) => [x, y, width, height])(document.getElementById('flake-path').getBBox()));
  widest.forEach((v, i) => assert.ok(Math.abs(v - flat[i]) < 1.5, `${widest} against ${flat}`));
});

test('with reduced motion the flake appears at once', async () => {
  const app = await open({ reducedMotion: 'reduce' });
  await app.tool('house');
  await app.page.click('#cut');
  await app.page.click('#unfold');
  assert.equal(await app.page.locator('#opening path').count(), 0);
  assert.ok(await app.page.isVisible('#flake-path'));
});

test('the saved picture is 2000 square and matches the flake, in two colours and their blends', async () => {
  const app = await open();
  for (const tool of ['tree', 'heart']) {
    await app.tool(tool);
    await app.page.click('#cut');
  }
  const [download] = await Promise.all([app.page.waitForEvent('download'), app.page.click('#save')]);
  assert.equal(download.suggestedFilename(), 'snowflake.png');
  const png = await readFile(await download.path());
  const found = await app.page.evaluate(async (data) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const ctx = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }).getContext('2d');
    ctx.drawImage(image, 0, 0);
    const { data: px } = ctx.getImageData(0, 0, image.width, image.height);
    const flake = document.getElementById('flake-path');
    const path = new Path2D(flake.getAttribute('d'));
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
        const at = [(x + 0.5 - image.width / 2) / scale, (y + 0.5 - image.height / 2) / scale];
        if (w > 0.02 && w < 0.98) wrong += !near.isPointInStroke(path, ...at);
        else if ((w > 0.5) !== near.isPointInPath(path, ...at, 'evenodd')) wrong += !near.isPointInStroke(path, ...at);
      }
    }
    return { size: [image.width, image.height], odd, wrong, back };
  }, png.toString('base64'));
  assert.deepEqual([found.size, found.odd, found.wrong], [[2000, 2000], 0, 0]);
  assert.ok(found.back[2] > found.back[0], 'the background is blue');
});

test('saving shows that it is working, and a second press meanwhile saves nothing more', async () => {
  const app = await open();
  await app.tool('house');
  await app.page.click('#cut');
  let saved = 0;
  app.page.on('download', () => saved++);
  // Hold the picture back, as a slow device would.
  await app.page.evaluate(() => {
    const real = HTMLCanvasElement.prototype.toBlob;
    window.drawn = 0;
    HTMLCanvasElement.prototype.toBlob = function (...args) {
      window.drawn++;
      window.release = () => real.apply(this, args);
    };
  });
  const state = () => app.page.evaluate(() => {
    const save = document.getElementById('save');
    return [save.textContent, save.getAttribute('aria-disabled')];
  });
  await app.page.click('#save');
  assert.deepEqual(await state(), ['Saving…', 'true']);
  await app.page.locator('#save').click({ force: true });
  await app.page.waitForFunction(() => window.release);
  await app.page.click('#undo'); // drawing the page again must not free the button
  await app.page.click('#undo', { force: true });
  await app.tool('tree');
  await app.page.click('#cut');
  assert.deepEqual(await state(), ['Saving…', 'true']);
  await app.page.locator('#save').click({ force: true });
  await Promise.all([app.page.waitForEvent('download'), app.page.evaluate(() => window.release())]);
  await app.page.waitForFunction(() => document.getElementById('save').textContent === 'Save picture');
  assert.deepEqual(await state(), ['Save picture', 'false']);
  assert.deepEqual([saved, await app.page.evaluate(() => window.drawn)], [1, 1]);
  // It can be saved again, and a picture the browser cannot make is owned up to.
  await app.page.evaluate(() => { HTMLCanvasElement.prototype.toBlob = (done) => done(null); });
  await app.page.click('#save');
  await app.page.waitForFunction(() => document.getElementById('save').textContent === 'Save picture');
  assert.match(await app.message(), /could not be saved/);
  assert.deepEqual(app.errors, []);
});

test('nothing is requested after loading, and nothing is stored', async () => {
  const app = await open();
  for (const tool of ['tree', 'heart']) {
    await app.tool(tool);
    await app.page.click('#cut');
  }
  await app.page.click('#unfold');
  await app.page.click('#print');
  await Promise.all([app.page.waitForEvent('download'), app.page.click('#save')]);
  // data: and blob: addresses are the page's own memory and never reach a network.
  assert.deepEqual(app.requests.filter((url) => !/^(data|blob):/.test(url)), [app.page.url()]);
  assert.deepEqual(await app.context.cookies(), []);
  const stored = await app.page.evaluate(async () => [localStorage.length, sessionStorage.length, (await indexedDB.databases()).length]);
  assert.deepEqual(stored, [0, 0, 0]);
  const html = await readFile(new URL('../dist/paper-snowflake-studio.html', import.meta.url), 'utf8');
  assert.deepEqual(html.match(/(src|href)="https?:[^"]*"|url\(["']?https?:|fetch\(|XMLHttpRequest|sendBeacon|WebSocket/g), null);
});

test('the built file carries the licences of the code inside it, in full', async () => {
  const html = await readFile(new URL('../dist/paper-snowflake-studio.html', import.meta.url), 'utf8');
  // Browsers only look for the character set in the first 1024 bytes.
  assert.ok(Buffer.from(html).subarray(0, 1024).includes('<meta charset="utf-8">'));
  for (const file of ['boost-1.0.txt', 'jsbn.txt']) {
    const licence = await readFile(new URL(`../licenses/${file}`, import.meta.url), 'utf8');
    assert.ok(licence.length > 1000 && html.includes(licence.trimEnd()), file);
  }
  for (const holder of ['Angus Johnson 2010-2017', 'Copyright (c) 2003-2005  Tom Wu', 'Copyright (c) 2005-2009  Tom Wu']) assert.ok(html.includes(holder), holder);
});

test('it builds from a folder with spaces in its name', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'paper snowflake '));
  const home = fileURLToPath(new URL('..', import.meta.url));
  for (const item of ['src', 'licenses', 'build.mjs', 'package.json']) await cp(join(home, item), join(folder, item), { recursive: true });
  await symlink(join(home, 'node_modules'), join(folder, 'node_modules'));
  execFileSync(process.execPath, [join(folder, 'build.mjs')], { stdio: 'pipe' });
  const [made, own] = await Promise.all([folder, home].map((f) => readFile(join(f, 'dist/paper-snowflake-studio.html'), 'utf8')));
  assert.equal(made, own);
  await rm(folder, { recursive: true });
});

test('older browsers are asked to confirm leaving too', async () => {
  const app = await open();
  const answer = () => app.page.evaluate(() => {
    const event = document.createEvent('BeforeUnloadEvent');
    event.initEvent('beforeunload', false, true);
    dispatchEvent(event);
    return [event.defaultPrevented, event.returnValue];
  });
  assert.deepEqual(await answer(), [false, '']);
  await app.tool('house');
  await app.page.click('#cut');
  const [stopped, value] = await answer();
  assert.ok(stopped && value);
});

test('leaving with cuts made asks first', async () => {
  for (const cut of [true, false]) {
    const app = await open();
    await app.tool('house');
    await app.page.click(cut ? '#cut' : '#cancel');
    const asked = [];
    app.page.on('dialog', (d) => {
      asked.push(d.type());
      d.accept();
    });
    await app.page.reload();
    assert.deepEqual(asked, cut ? ['beforeunload'] : []);
  }
});

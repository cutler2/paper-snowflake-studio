// The opening and the saved picture, on the test page until Stage 2 puts them on a screen.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { openBench } from './browser.mjs';

const HOLE = { type: 'free', points: [[20, 0], [20, 11.547]], falls: 'center' };
const shape = (name, at, edge = 'point') => ({ type: 'shape', shape: name, edge, at, height: 24 });

test('the opening takes at most 2 seconds and ends flat, on the same outline as the flake', async () => {
  const app = await openBench([HOLE, shape('house', 50), shape('heart', 50, 'valley')]);
  const { took, flat, last } = await app.page.evaluate(() => new Promise((resolve) => {
    const stage = document.getElementById('opening');
    const box = (e) => (({ x, y, width, height }) => [x, y, width, height])(e.getBBox());
    const began = performance.now();
    let end = null;
    window.bench.open();
    const look = () => {
      if (!stage.childElementCount) resolve({ took: performance.now() - began, flat: box(document.getElementById('flake-path')), last: end });
      else {
        end = box(stage);
        requestAnimationFrame(look);
      }
    };
    look();
  }));
  assert.ok(last, 'the opening is animated');
  assert.ok(took <= 2000, `${took} ms`);
  last.forEach((v, i) => assert.ok(Math.abs(v - flat[i]) < 1.5, `${last} against ${flat}`));
  assert.deepEqual(app.errors, []);
});

test('the saved picture is 2000 square and matches the flake, in two colours and their blends', async () => {
  const app = await openBench([HOLE, shape('tree', 50), shape('heart', 50, 'valley')]);
  const [download] = await Promise.all([app.page.waitForEvent('download'), app.page.evaluate(() => window.bench.save())]);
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

test('a picture the browser cannot make is owned up to', async () => {
  const app = await openBench([shape('house', 50)]);
  await app.page.evaluate(() => { HTMLCanvasElement.prototype.toBlob = (done) => done(null); });
  assert.equal(await app.page.evaluate(() => window.bench.save()), false);
});

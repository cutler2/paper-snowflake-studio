// Makes the pictures of the site from the app's own flakes: `src/preview.png` for a shared link, `src/icon.png` for the
// Home Screen and `src/tab.png` for the browser tab. Run it by hand, after a build: `npm run build && node site-pictures.mjs`.
// They are drawn over the built page, for its styles. It needs Playwright with Chromium, and the font Inter, on the machine.
import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const [LACE, HEARTS] = [1, 3]; // places in FLAKES

const { outputFiles } = await build({
  stdin: {
    contents: `export { fromData } from './design.js'; export { FLAKES } from './flakes.js';
      export { pathData, unfold } from './geometry.js'; export { BLADE, drawOpen } from './pictures.js';`,
    resolveDir: fileURLToPath(new URL('src', import.meta.url)),
  },
  bundle: true,
  format: 'iife',
  globalName: 'studio',
  write: false,
});

// These run in the page. `cover` is an empty element over all of it, and `outline` the flake.
/* global studio */
const PICTURES = {
  preview: {
    width: 1200,
    height: 630,
    cuts: [HEARTS],
    draw(cover, outline) {
      cover.style.background = 'radial-gradient(circle at 69% 50%, #8fb8d6, transparent 62%), linear-gradient(#e9f2f8, #cfe0ec)';
      cover.innerHTML = `<svg class="white" viewBox="-104 -104 208 208" style="position: absolute; left: 570px; top: 22px; width: 586px; height: 586px"></svg>
        <div style="position: absolute; left: 76px; top: 118px; font: 700 84px/1.04 Inter; letter-spacing: -.03em; color: #1b3143">Paper<br>Snowflake<br>Studio</div>
        <svg class="white" viewBox="-50 -19 98 45" style="position: absolute; left: 76px; top: 418px; width: 240px; height: 110px">
          <g transform="rotate(12)">${studio.BLADE}<g transform="scale(1 -1) rotate(-24)">${studio.BLADE}</g><circle r="1.6" fill="#1b3143"/></g></svg>`;
      studio.drawOpen(cover.querySelector('svg'), outline, 'preview-clip');
    },
  },
  icon: {
    width: 180,
    height: 180,
    cuts: [LACE],
    draw(cover, outline) {
      cover.style.background = '#1b5a87';
      cover.innerHTML = '<svg class="white" viewBox="-104 -104 208 208" style="position: absolute; inset: 4%; width: 92%; height: 92%"></svg>';
      studio.drawOpen(cover.querySelector('svg'), outline, 'icon-clip');
    },
  },
  // At 16 pixels the whole flake is a grey hexagon. With half of its cuts, and wider holes, it still has six arms.
  tab: {
    width: 32,
    height: 32,
    cuts: [LACE, [0, 2, 4]],
    draw(cover, outline) {
      cover.style.background = '#1b5a87';
      cover.innerHTML = `<svg viewBox="-104 -104 208 208" style="position: absolute; inset: 0">
        <path transform="rotate(-90)" fill="#fff" fill-rule="evenodd" stroke="#1b5a87" stroke-width="14" d="${studio.pathData(studio.unfold(outline))}"/></svg>`;
    },
  },
};

const browser = await chromium.launch();
try {
  for (const [name, { width, height, cuts, draw }] of Object.entries(PICTURES)) {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    await page.goto(new URL('dist/paper-snowflake-studio.html', import.meta.url).href);
    await page.addScriptTag({ content: outputFiles[0].text });
    const hasInter = await page.evaluate(() => {
      const pen = document.createElement('canvas').getContext('2d');
      const widthIn = (font) => {
        pen.font = `700 84px ${font}`;
        return pen.measureText('Snowflake').width;
      };
      return widthIn('Inter, monospace') !== widthIn('monospace');
    });
    if (!hasInter) throw new Error('The font Inter is not installed, so the name would look different.');
    await page.evaluate(`{
      const [flake, some] = ${JSON.stringify(cuts)};
      const cuts = studio.FLAKES[flake].filter((cut, i) => !some || some.includes(i));
      const cover = document.createElement('div');
      cover.style.cssText = 'position: fixed; inset: 0; z-index: 99';
      document.body.append(cover);
      ({ ${draw} }).draw(cover, studio.fromData({ version: 4, cuts }).design.outline);
    }`);
    await page.waitForTimeout(200); // the grain of the paper is an image
    await page.screenshot({ path: fileURLToPath(new URL(`src/${name}.png`, import.meta.url)) });
    await page.close();
    console.log(`Made src/${name}.png`);
  }
} finally {
  await browser.close();
}

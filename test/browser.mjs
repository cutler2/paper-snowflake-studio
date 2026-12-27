// Opens the built file from disk in Chromium and drives it the way a person would.
// Playwright is installed on the machine, not in this project.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after } from 'node:test';
import { parsePath, readSvg } from './fold-checker.mjs';
import { turned } from './support.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const PAGE = new URL('../dist/paper-snowflake-studio.html', import.meta.url).href;

const browser = await chromium.launch();
const scratch = mkdtempSync(join(tmpdir(), 'snowflake-'));
after(async () => {
  await browser.close();
  rmSync(scratch, { recursive: true });
});

export async function open(options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...options });
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => requests.push(r.url()));
  await page.addInitScript(() => { window.print = () => { window.printed = (window.printed ?? 0) + 1; }; });
  await page.goto(PAGE);

  /** Page position of a point on the paper: mm, point edge along x, valley edge at 30 degrees. */
  const place = ([x, y]) => page.evaluate(([px, py]) => {
    const p = new DOMPoint(px, -py).matrixTransform(document.getElementById('wedge').getScreenCTM());
    return [p.x, p.y];
  }, turned([[[x, y]]], 75)[0][0]);

  const app = {
    page, context, errors, requests, place,
    async drag(...points) {
      const at = await Promise.all(points.map(place));
      await page.mouse.move(...at[0]);
      await page.mouse.down();
      for (const p of at.slice(1)) await page.mouse.move(...p, { steps: 12 });
      await page.mouse.up();
    },
    async tap(...points) {
      for (const p of points) await page.mouse.click(...(await place(p)));
    },
    tool: (name) => page.click(`#tools button[value=${name}]`),
    count: async () => Number((await page.textContent('#count')).match(/Cuts used: (\d+) of/)[1]),
    message: async () => {
      await page.waitForTimeout(80); // messages are set after a short gap
      return page.textContent('#message');
    },
    /** Everything that a refused cut must leave alone. */
    design: () => page.evaluate(() => ['wedge-path', 'flake-path'].map((id) => document.getElementById(id).getAttribute('d')).join()),
    /** The flake on screen as loops, y up, turned to lie as the sheet prints it. */
    flakeOnSheet: async () => turned(parsePath(await page.getAttribute('#flake-path', 'd')), -45),
    sheet: async () => readSvg(await page.innerHTML('#paper')),
    pdf: async (options) => {
      const file = join(scratch, `${Math.random()}.pdf`);
      writeFileSync(file, await page.pdf(options));
      return file;
    },
  };
  return app;
}

export const run = (command, ...args) => execFileSync(command, args, { maxBuffer: 1e9 });

export function pdfPages(file) {
  return Number(String(run('pdfinfo', file)).match(/Pages:\s+(\d+)/)[1]);
}

const MM = 25.4 / 72;

/** Read a sheet back from a PDF, by the look of its lines. Positions are mm from the centre dot. */
export function readPdf(file) {
  const svg = String(run('pdftocairo', '-svg', file, '-'));
  const found = [];
  for (const [tag] of svg.matchAll(/<path[^>]*>/g)) {
    const get = (name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
    const m = get('transform')?.match(/matrix\(([^)]*)\)/)?.[1].split(',').map(Number) ?? [1, 0, 0, 1, 0, 0];
    if (!get('d') || /C/.test(get('d'))) continue;
    // parsePath turns y upwards, so turn it back before applying the transform.
    const loops = parsePath(get('d')).filter((l) => l.length > 1).map((loop) => loop.map(([x, y]) => [
      (m[0] * x + m[2] * -y + m[4]) * MM, -(m[1] * x + m[3] * -y + m[5]) * MM,
    ]));
    if (loops.length) found.push({ loops, width: Number(get('stroke-width') ?? 0) * Math.abs(m[0]) * MM, fill: get('fill') });
  }
  const span = (loop) => Math.max(...loop.map((p) => p[0])) - Math.min(...loop.map((p) => p[0]));
  const isSquare = (loop) => Math.abs(span(loop) - 180) < 1 && loop.length <= 5;
  const outline = found.find((f) => f.width > 0.8 && isSquare(f.loops[0]));
  const xs = outline.loops[0].map((p) => p[0]);
  const ys = outline.loops[0].map((p) => p[1]);
  const middle = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const centred = (loops) => loops.map((loop) => loop.map((p) => [p[0] - middle[0], p[1] - middle[1]]));
  const open = (loop) => (Math.hypot(loop[0][0] - loop.at(-1)[0], loop[0][1] - loop.at(-1)[1]) < 1e-3 ? loop.slice(0, -1) : loop);
  const inSquare = (loops) => centred(loops).every((l) => l.every((p) => Math.abs(p[0]) < 91 && Math.abs(p[1]) < 91));

  const words = String(run('pdftotext', '-bbox', file, '-'));
  const numbers = [...words.matchAll(/xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([123])</g)]
    .map(([, x0, y0, x1, y1, n]) => ({ n: Number(n), p: [((+x0 + +x1) / 2) * MM - middle[0], -((+y0 + +y1) / 2) * MM - middle[1]] }))
    .filter(({ p }) => Math.abs(p[0]) < 90 && Math.abs(p[1]) < 90);
  const waste = found.find((f) => f.fill && f.fill !== 'none' && isSquare(f.loops[0]) && f.loops.length > 1);
  return {
    size: span(outline.loops[0]),
    square: centred([open(outline.loops[0])])[0],
    // Chromium prints a dashed line as many small dark grey boxes. Take the middles of the two end ones.
    folds: found.filter((f) => f.fill?.startsWith('rgb(26.6') && f.loops.length > 20).map((f) => {
      const ends = centred(f.loops).map((box) => [0, 1].map((k) => box.reduce((sum, p) => sum + p[k], 0) / box.length)).sort((p, q) => Math.hypot(...q) - Math.hypot(...p));
      return [ends[0], ends.find((p) => p[0] * ends[0][0] + p[1] * ends[0][1] < 0)];
    }),
    cuts: found.filter((f) => Math.abs(f.width - 0.5) < 0.05 && inSquare(f.loops)).flatMap((f) => centred(f.loops)).map((l) => [...open(l), l[0]]),
    waste: centred(waste.loops).map(open),
    numbers,
  };
}

/** Render a PDF page: { w, h, at(x, y) -> [r, g, b] }, at `dpi`. */
export function renderPdf(file, dpi) {
  const ppm = run('pdftoppm', '-r', String(dpi), file);
  const [, w, h] = ppm.subarray(0, 40).toString('latin1').match(/^P6\s+(\d+)\s+(\d+)\s+255\s/);
  const from = ppm.length - w * h * 3;
  return { w: +w, h: +h, at: (x, y) => ppm.subarray(from + (y * w + x) * 3, from + (y * w + x) * 3 + 3) };
}


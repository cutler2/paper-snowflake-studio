// Opens the built file from disk in Chromium and drives it the way a person would.
// Playwright is installed on the machine, not in this project.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after } from 'node:test';
import { SETS } from '../src/config.js';
import { SEEN } from '../src/seen.js';
import { fromData } from '../src/design.js';
import { sheetSvg } from '../src/sheet.js';
import { LETTER, parsePath } from './fold-checker.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const PAGE = new URL('../dist/paper-snowflake-studio.html', import.meta.url).href;

// Graphics without a graphics card, so that the flake can fall in every test that finishes one, as it does for people.
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const scratch = mkdtempSync(join(tmpdir(), 'snowflake-'));
after(async () => {
  await browser.close();
  rmSync(scratch, { recursive: true });
});

/**
 * The real page at its Print screen, holding the sheet of these cuts, which are as in the design format. The page has
 * no way to load a design, so its own sheet is swapped for this one. `finish.test.mjs` prints what the page itself makes.
 */
export async function openSheet(cuts, { steps = true, ...options } = {}) {
  const app = await open({ reducedMotion: 'reduce', ...options });
  await app.cut(DIAMOND);
  await app.unfold();
  await app.printScreen();
  const { ok, design, message } = fromData({ version: 4, cuts });
  if (!ok) throw new Error(message);
  const put = (svg) => app.page.evaluate((text) => { document.getElementById('paper').innerHTML = text; }, svg);
  await put(sheetSvg(design.outline, { steps }));
  return { ...app, design, put };
}

/** Presses Design as each page loads, frames too, and puts the focus back at the top of the designer. */
function pressDesign() {
  addEventListener('DOMContentLoaded', () => {
    const top = document.querySelector('#app h1');
    if (!top) return; // another page
    // From nowhere near what is pressed next, which would be the second half of a double tap.
    document.getElementById('play-design').dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: -100 }));
    top.tabIndex = -1;
    top.focus();
    top.blur();
    top.removeAttribute('tabindex');
  });
}

/** Whether the view has come to rest, for a page to answer. On a busy machine the turning can go on after its class has gone. */
export const AT_REST = () => !document.querySelector('.turning') && ![...document.querySelectorAll('.spin')].some((e) => e.getAnimations().length);

async function start({ url = PAGE, title, demo, before, ...options }) {
  const context = await browser.newContext(options);
  // Where there is no storage, as in a sandboxed frame, the demo plays all the same.
  if (!demo) await context.addInitScript((key) => { try { localStorage.setItem(key, 'yes'); } catch { /* none */ } }, SEEN);
  if (!title) await context.addInitScript(pressDesign);
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('request', (r) => requests.push(r.url()));
  await before?.(page);
  await page.goto(url);
  return { page, context, errors, requests };
}

/** The first cut to try, on the centered crease: criterion 3 of the spec. */
export const DIAMOND = [[46, 0], [62, 13], [80, 0]];

/**
 * The page, on a phone and by touch unless told otherwise, at the designer, or with `title` at the title. The demo has been
 * seen, unless `demo` says otherwise. `url` is the one-file app unless given. `before` is done before it loads. Places are mm on the open flake, the point crease
 * along x and y up.
 */
export async function open({ mouse = false, ...options } = {}) {
  const app = await start({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, ...options });
  const { page, context } = app;
  const cdp = await context.newCDPSession(page);
  const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });

  /** Where a place on the flake is on the page. */
  const place = ([x, y]) => page.evaluate(([px, py]) => {
    const p = new DOMPoint(px, -py).matrixTransform(document.querySelector('#main .paper').getScreenCTM());
    return [p.x, p.y];
  }, [x, y]);
  /** The finger, or the mouse. */
  const hand = mouse ? {
    down: async (at) => { await page.mouse.move(...at); await page.mouse.down(); },
    move: (at) => page.mouse.move(...at),
    up: () => page.mouse.up(),
  } : { down: (at) => touch('touchStart', at), move: (at) => touch('touchMove', at), up: () => touch('touchEnd') };
  const press = (selector, how) => (mouse ? page.click(selector, how) : page.tap(selector, how));
  /** Whether the tools and shapes stay in view, as on a computer. */
  const isWide = () => page.isVisible('#all-tools');
  /** Put a finger down and move it, in steps of a few points, without lifting it. */
  const slide = async (places, { onPage = false, steps = 8 } = {}) => {
    const at = onPage ? places : await Promise.all(places.map(place));
    await hand.down(at[0]);
    for (let i = 1; i < at.length; i++) {
      for (let t = 1; t <= steps; t++) await hand.move([0, 1].map((k) => at[i - 1][k] + ((at[i][k] - at[i - 1][k]) * t) / steps));
    }
    return at.at(-1);
  };
  const lift = () => hand.up();
  const settle = () => page.evaluate(() => new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  return {
    ...app, cdp, touch, press, place, slide, lift, settle,
    async drag(places, how) {
      await slide(places, how);
      await lift();
      await settle();
    },
    /** Draw a stroke and, if it left a line waiting, tap Cut. */
    async cut(places, how) {
      await this.drag(places, how);
      if ((await this.copies()).length) await press('#cut', { force: true });
      await settle();
    },
    async tap(p) {
      await page.touchscreen.tap(...(await place(p)));
      await settle();
    },
    /** Take another tool. While a line waits the tools step aside, so that is dropped first. */
    async tool(name) {
      if (await page.isVisible('#cancel')) await press('#cancel');
      if (await isWide()) return press(`#all-tools [value=${name}]`);
      await press('#tool');
      await page.waitForTimeout(350); // on a phone on its side the menu lies over its button
      return press(`#over button[value=${name}]`);
    },
    /** Open the Shapes sheet, where there is one, and if a shape is named, choose it. A press soon after another counts as a double tap. */
    async shapes(name) {
      if (await page.isVisible('#cancel')) await press('#cancel'); // a waiting line, as in `tool`
      await page.waitForTimeout(350);
      if (!(await isWide())) {
        await press('#shapes');
        await page.waitForTimeout(350);
      }
      if (name) await this.shape(name);
    },
    /** Choose a shape, after its set. */
    async shape(name) {
      const [set] = Object.entries(SETS).find(([, shapes]) => shapes.includes(name));
      if (await page.getAttribute(`#sets [value=${set}]`, 'aria-checked') !== 'true') await press(`#sets [value=${set}]`);
      await press(`#shape button[value=${name}]`);
      await settle();
    },
    /** Where the handle of a waiting shape is on the page. */
    handle: () => page.evaluate(() => { const { x, y, width, height } = document.getElementById('size').getBoundingClientRect(); return [x + width / 2, y + height / 2]; }),
    /** Drag the handle so many points away from the shape, or towards it, both ways. */
    async pull(by, how) {
      const [at, corner] = [await this.handle(), await page.evaluate(() => {
        const { left, top } = document.getElementById('area').getBoundingClientRect();
        return document.querySelector('#main .frame').getAttribute('d').match(/M([\d.-]+),([\d.-]+)L/).slice(1).map((v, k) => Number(v) + [left, top][k]);
      })];
      await this.drag([at, at.map((v, k) => v + by * Math.sign(v - corner[k]))], { onPage: true, ...how });
    },
    /** Set the size of a waiting shape by keys, which is a whole mm. */
    async size(mm) {
      const now = () => page.evaluate(() => Number(document.getElementById('size').getAttribute('aria-valuetext').match(/, (\d+) mm$/)[1]));
      if (!mm) return now();
      await page.focus('#stage');
      for (let k = 0; k < 20 && await now() !== mm; k++) await page.keyboard.press(await now() < mm ? '+' : '-');
      return now();
    },
    /** The waiting shape as it is drawn: how far out it starts on its fold, and its size. */
    waiting: () => page.evaluate(() => {
      const places = document.querySelector('#main .line').getAttribute('d').match(/-?[\d.]+/g).map(Number);
      const on = Math.abs(places[1]) < 0.01 ? [1, 0] : [Math.cos(Math.PI / 6), -Math.sin(Math.PI / 6)]; // its fold
      const along = places.flatMap((x, i) => (i % 2 ? [] : [x * on[0] + places[i + 1] * on[1]]));
      return { at: Math.min(...along), height: Math.round((Math.max(...along) - Math.min(...along)) * 100) / 100 };
    }),
    /** Press Done, or Unfold, and wait until the paper lies flat. A press this soon after another counts as a double tap. */
    async unfold() {
      await page.waitForTimeout(350);
      await press('#unfold');
      await page.waitForSelector('#finish:not(.opening)');
      await page.waitForTimeout(350);
    },
    /** Press New flake on the finish page, or `start-over` on the title, and say yes to the question that follows. That leads to the title, and from the finish page then on to the designer. */
    async newFlake(from = 'new-flake', design = from === 'new-flake') {
      await press(`#${from}`);
      await page.waitForTimeout(350);
      await press('#start-new');
      if (!design) return;
      await page.waitForTimeout(350);
      await press('#play-design');
    },
    async printScreen() {
      await press('#to-print');
      await page.waitForTimeout(350);
    },
    async pdf(paper) {
      const file = join(scratch, `${Math.random()}.pdf`);
      writeFileSync(file, await page.pdf(paper));
      return file;
    },
    async turn() {
      await press('#rotate');
      await page.waitForFunction(AT_REST);
    },
    /** Go to 'whole', 'close', 'center' or 'triangle', by the buttons that lead there from here. */
    async view(to) {
      for (let k = 0; k < 4; k++) {
        const now = await page.getAttribute('#app', 'data-view');
        if (now === to) return;
        if (k) await page.waitForTimeout(350); // the buttons have changed places, so a press this soon after another counts as a double tap
        const zoomed = ['close', 'center'];
        if (zoomed.includes(to)) await press(!zoomed.includes(now) ? '#zoom' : to === 'close' ? '#top' : '#center');
        else await press(zoomed.includes(now) ? '#zoom' : '#fold');
        await page.waitForFunction(AT_REST);
      }
      throw new Error(`no way to ${to}`);
    },
    /** How many separate cuts the folded paper has, as it is drawn. */
    count: async () => cutsIn(await page.getAttribute('#folded .paper', 'd')),
    /** The level marked on the meter of the designer, or null while there is none. */
    level: () => page.evaluate(() => { const e = document.getElementById('level'); return e.hidden ? null : e.querySelector('.now').textContent; }),
    /** The meter of the designer: its label, how much of it is solid, what a waiting cut would change, both as parts of the whole, the number beside it, and what is read out. */
    meter: () => page.evaluate(() => {
      const [full, change, now, count, words] = ['#full', '#change', '#labels .now', '#count', '#scale-words'].map((name) => document.querySelector(name));
      const by = change.hidden ? 0 : (parseFloat(change.style.width) / 100) * (change.matches('.adds') ? 1 : -1);
      return { label: now.textContent, full: parseFloat(full.style.width) / 100, by, count: count.textContent, words: words.textContent };
    }),
    message: async () => {
      await page.waitForTimeout(60); // the same message again comes after a short gap
      return page.textContent('#message');
    },
    hint: () => page.evaluate(() => { const e = document.getElementById('hint'); return e.hidden ? null : e.textContent; }),
    /** The level that the finish screen awards. */
    award: () => page.textContent('#achieved'),
    /** Press Undo or Redo. Before the first cut they are only there by key. */
    step: async (id) => {
      if (await page.isVisible('#steps')) await press(`#${id}`);
      else await page.keyboard.press(id === 'undo' ? 'Control+z' : 'Control+y');
      await settle();
    },
    /** Whether Undo or Redo has a step, also before the buttons are there. */
    can: async (id) => (await page.getAttribute(`#${id}`, 'aria-disabled')) !== 'true',
    /** Whether a button is there and can be pressed. */
    ready: async (id = 'cut') => await page.isVisible(`#${id}`) && (await page.getAttribute(`#${id}`, 'aria-disabled')) !== 'true',
    /** The flake on screen as loops, y up, and as text to compare. */
    flake: async () => parsePath(await page.getAttribute('#main .paper', 'd')),
    drawn: () => page.getAttribute('#main .paper', 'd'),
    /** Everything a refusal or a waiting line must leave alone. */
    design: () => page.evaluate(() => [document.querySelector('#main .paper').getAttribute('d'),
      ...['level', 'steps'].map((id) => document.getElementById(id).hidden), ...['undo', 'redo'].map((id) => document.getElementById(id).getAttribute('aria-disabled'))].join()),
    /** The middle of each dot, on the page. */
    dots: () => page.evaluate(() => [...document.querySelectorAll('.dot')].map((e) => {
      const { x, y, width, height } = e.getBoundingClientRect();
      return { name: e.getAttribute('aria-label'), at: [x + width / 2, y + height / 2], width, height };
    })),
    /** A copy of the live line in each panel, in points on the page. Or of its tint and the like, by name. */
    copies: (name = 'line') => page.evaluate((kind) => [...document.querySelectorAll(`#main .${kind}`)].flatMap((path) => {
      const d = path.getAttribute('d');
      if (!d) return [];
      const m = path.getScreenCTM();
      return [d.replace(/[MZ]/g, '').split('L').map((pair) => {
        const p = new DOMPoint(...pair.split(' ').map(Number)).matrixTransform(m);
        return [p.x, p.y];
      })];
    }), name),
    ink: () => page.getAttribute('#area', 'data-ink'),
  };
}

/** The same in the close-up, which Zoom leads to and where a finger has twice the room. A computer has none. */
export async function openClose(options) {
  const app = await open(options);
  // As a screen reader presses it, so that what is pressed next is no double tap.
  if (!options?.title && await app.page.isVisible('#zoom')) await app.page.evaluate(() => document.getElementById('zoom').click());
  await app.page.waitForFunction(AT_REST);
  return app;
}

/** How many unbroken runs of cut edge a folded triangle has: sides that lie on neither fold, nor on the outside of the paper. */
function cutsIn(d) {
  const [loop] = parsePath(d);
  const [c, s] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
  const lines = [([, y]) => y, ([x, y]) => x * s - y * c, ([x, y]) => x * c + y * s - 100 * c]; // the two folds and the outside
  const cut = loop.map((p, i) => !lines.some((off) => [p, loop[(i + 1) % loop.length]].every((q) => Math.abs(off(q)) < 0.01)));
  return cut.filter((yes, i) => yes && !cut.at(i - 1)).length;
}

export const run = (command, ...args) => execFileSync(command, args, { maxBuffer: 1e9 });

export function pdfPages(file) {
  return Number(String(run('pdfinfo', file)).match(/Pages:\s+(\d+)/)[1]);
}

const MM = 25.4 / 72;

/** Read a sheet back from a PDF, by the look of its lines. Positions are mm from the centre dot. */
export function readPdf(file, paper = LETTER) {
  const svg = String(run('pdftocairo', '-svg', file, '-'));
  const all = [];
  for (const [tag] of svg.matchAll(/<path[^>]*>/g)) {
    const get = (name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
    const m = get('transform')?.match(/matrix\(([^)]*)\)/)?.[1].split(',').map(Number) ?? [1, 0, 0, 1, 0, 0];
    if (!get('d')) continue;
    // parsePath turns y upwards, so turn it back before applying the transform.
    const loops = parsePath(get('d')).filter((l) => l.length > 1).map((loop) => loop.map(([x, y]) => [
      (m[0] * x + m[2] * -y + m[4]) * MM, -(m[1] * x + m[3] * -y + m[5]) * MM,
    ]));
    if (loops.length) all.push({ loops, width: Number(get('stroke-width') ?? 0) * Math.abs(m[0]) * MM, fill: get('fill'), round: /C/.test(get('d')) });
  }
  // The centre dot is the only round thing in the middle of the page.
  const page = [paper[2][0], -paper[2][1]];
  const middleOf = ({ loops }) => [0, 1].map((k) => (Math.min(...loops[0].map((p) => p[k])) + Math.max(...loops[0].map((p) => p[k]))) / 2);
  const centre = all.filter((f) => f.round).map(middleOf).find((p) => Math.hypot(p[0] - page[0], p[1] - page[1]) < 3);
  const shift = ([x, y]) => [x - centre[0], y - centre[1]];
  const found = all.filter((f) => !f.round).map((f) => ({ ...f, loops: f.loops.map((loop) => loop.map(shift)) }));
  const span = (loop) => Math.max(...loop.map((p) => p[1])) - Math.min(...loop.map((p) => p[1]));
  const open = (loop) => (Math.hypot(loop[0][0] - loop.at(-1)[0], loop[0][1] - loop.at(-1)[1]) < 1e-3 ? loop.slice(0, -1) : loop);
  const inFlake = (loops) => loops.flat().every((p) => Math.hypot(...p) < 101);

  // The letters on the fold lines are in larger type than anything else that is one letter long.
  const words = String(run('pdftotext', '-bbox', file, '-'));
  const letters = [...words.matchAll(/xMin="([\d.]+)" yMin="([\d.]+)" xMax="([\d.]+)" yMax="([\d.]+)">([ABC])</g)]
    .filter(([, , y0, , y1]) => (y1 - y0) * MM > 3.9)
    .map(([, x0, y0, x1, y1, n]) => ({ n, p: shift([((+x0 + +x1) / 2) * MM, -((+y0 + +y1) / 2) * MM]) }));
  const waste = found.find((f) => /^rgb\(90\.1/.test(f.fill) && f.loops.length > 1);
  const cuts = found.filter((f) => Math.abs(f.width - 0.5) < 0.02 && inFlake(f.loops)).flatMap((f) => f.loops);
  return {
    // The real sheet, which a printer never lines up perfectly with the print.
    paper: paper.map(([x, y]) => shift([x + page[0], y + page[1]])),
    outer: open(cuts.reduce((a, b) => (span(b) > span(a) ? b : a))),
    // Chromium prints a dashed line as many small dark grey boxes. Take the middles of the two end ones.
    folds: found.filter((f) => f.fill?.startsWith('rgb(26.6') && f.loops.length > 20).map((f) => {
      const ends = f.loops.map((box) => [0, 1].map((k) => box.reduce((sum, p) => sum + p[k], 0) / box.length)).sort((p, q) => Math.hypot(...q) - Math.hypot(...p));
      return [ends[0], ends.find((p) => p[0] * ends[0][0] + p[1] * ends[0][1] < 0)];
    }),
    cuts: cuts.map((l) => [...open(l), l[0]]),
    waste: (waste?.loops ?? []).map(open),
    letters,
  };
}

/** Render a PDF page: { w, h, at(x, y) -> [r, g, b] }, at `dpi`. */
export function renderPdf(file, dpi) {
  const ppm = run('pdftoppm', '-r', String(dpi), file);
  const [, w, h] = ppm.subarray(0, 40).toString('latin1').match(/^P6\s+(\d+)\s+(\d+)\s+255\s/);
  const from = ppm.length - w * h * 3;
  return { w: +w, h: +h, at: (x, y) => ppm.subarray(from + (y * w + x) * 3, from + (y * w + x) * 3 + 3) };
}


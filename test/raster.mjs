// A second opinion on the difficulty limits, by counting squares on a 0.25 mm grid. It shares no
// method with src/rules.js. The grid is good to about 0.35 mm, so exact limits are tested elsewhere.
const CELL = 0.25;
export const GRID_ERROR = 0.35;

/** Fill loops (even-odd) on a grid covering `box`: { cells, w, h, x0, y0 }. */
export function fill(loops, [x0, y0, x1, y1]) {
  const w = Math.ceil((x1 - x0) / CELL);
  const h = Math.ceil((y1 - y0) / CELL);
  const cells = new Uint8Array(w * h);
  const sides = loops.flatMap((l) => l.map((p, i) => [p, l[(i + 1) % l.length]]));
  for (let j = 0; j < h; j++) {
    const y = y0 + (j + 0.5) * CELL;
    const xs = [];
    for (const [a, b] of sides) if (a[1] > y !== b[1] > y) xs.push(a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]));
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) {
      const from = Math.max(0, Math.ceil((xs[i] - x0) / CELL - 0.5));
      const to = Math.min(w - 1, Math.floor((xs[i + 1] - x0) / CELL - 0.5));
      for (let k = from; k <= to; k++) cells[j * w + k] = 1;
    }
  }
  return { cells, w, h, x0, y0 };
}

/** Distance in mm from every cell to the nearest cell where `target` is true. */
function distances({ w, h }, target) {
  const FAR = 1e9;
  const out = new Float64Array(w * h);
  // Down the columns, then a lower envelope of parabolas along each row.
  for (let i = 0; i < w; i++) {
    let d = FAR;
    for (let j = 0; j < h; j++) out[j * w + i] = d = target(j * w + i) ? 0 : d + 1;
    d = FAR;
    for (let j = h - 1; j >= 0; j--) out[j * w + i] = d = Math.min(out[j * w + i], d + 1);
  }
  const v = new Int32Array(w);
  const z = new Float64Array(w + 1);
  const f = new Float64Array(w);
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) f[i] = Math.min(FAR, out[j * w + i]) ** 2;
    let k = 0;
    v[0] = 0;
    z[0] = -Infinity;
    z[1] = Infinity;
    for (let q = 1; q < w; q++) {
      let s;
      do {
        s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
      } while (s <= z[k] && k-- > 0);
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < w; q++) {
      while (z[k + 1] < q) k++;
      out[j * w + q] = Math.sqrt((q - v[k]) ** 2 + f[v[k]]) * CELL;
    }
  }
  return out;
}

/** Mark everything joined to `start` where `open` is true. */
function flood({ w, h }, open, start, seen) {
  const stack = [start];
  const visit = (n) => {
    if (seen[n] || !open(n)) return;
    seen[n] = 1;
    stack.push(n);
  };
  seen[start] = 1;
  while (stack.length) {
    const c = stack.pop();
    const x = c % w;
    if (x > 0) visit(c - 1);
    if (x < w - 1) visit(c + 1);
    if (c >= w) visit(c - w);
    if (c < w * (h - 1)) visit(c + w);
  }
}

/** Reasons the flake breaks the bridge test, if any. `loops[0]` is the outside. The flake may have a hole round its middle. */
export function bridgeFaults(loops, bridge, maxSliver) {
  const grid = fill(loops, [-102, -102, 102, 102]);
  const { cells, w, h } = grid;
  const depth = distances(grid, (c) => !cells[c]);
  const thin = bridge / 2 - GRID_ERROR;
  const centre = Math.floor(h / 2) * w + Math.floor(w / 2);
  // With no paper in the middle, start where the paper is widest. All that is strong has to be joined to it.
  const start = cells[centre] ? centre : depth.reduce((best, d, c) => (d > depth[best] ? c : best), 0);
  const faults = [];
  const joined = new Uint8Array(w * h);
  if (depth[start] < thin) return ['nothing left at the centre'];
  flood(grid, (c) => depth[c] >= thin, start, joined);
  if (depth.some((d, c) => d > bridge / 2 + GRID_ERROR && !joined[c])) faults.push('a strong part hangs by a thin strip');

  const gone = new Uint8Array(w * h);
  let gaps = 0;
  for (let c = 0; c < w * h; c++) {
    if (depth[c] < thin && !gone[c] && !cells[c]) {
      gaps++;
      flood(grid, (n) => depth[n] < thin, c, gone);
    }
  }
  if (gaps !== loops.length) faults.push(`${loops.length} gaps became ${gaps}`);

  const reach = distances(grid, (c) => joined[c] === 1);
  if (reach.some((d, c) => cells[c] && d > maxSliver + 2 * GRID_ERROR)) faults.push('a thin tip sticks out too far');
  return faults;
}

/** Diameter of the largest circle that fits in a piece. */
export function largestCircle(piece) {
  const xs = piece.map((p) => p[0]);
  const ys = piece.map((p) => p[1]);
  const grid = fill([piece], [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1]);
  return 2 * distances(grid, (c) => !grid.cells[c]).reduce((a, b) => Math.max(a, b), 0);
}

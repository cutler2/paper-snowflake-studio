// A design as plain data, so that something other than a hand can make one.
//
// { version: 1, difficulty: 'easy' | 'medium' | 'hard', cuts: [...] } where a cut is
//   { type: 'free', points: [[x, y], ...] }  or
//   { type: 'shape', shape: 'house' | 'tree' | 'heart', edge: 'point' | 'valley', at, height }
// in mm, with the centre at [0, 0], the point edge along x and the valley edge at 30 degrees.
import { DIFFICULTIES, SHAPES } from './config.js';
import { newDesign, tryCut } from './rules.js';

const VERSION = 1;

export const toData = ({ difficulty, cuts }) => structuredClone({ version: VERSION, difficulty, cuts });

const FAR = 1000; // nothing on a sheet of paper is this many mm away
const isLength = (v) => Number.isFinite(v) && Math.abs(v) <= FAR;
const isKey = (key, object) => typeof key === 'string' && Object.hasOwn(object, key);

/** Copy a cut using only the fields this format names, or return null if one is missing or wrong. */
function readCut(cut) {
  if (cut?.type === 'free') {
    if (!Array.isArray(cut.points) || cut.points.length < 2) return null;
    // Array.from, because an array with holes hides them from most other ways of looking.
    const points = Array.from(cut.points, (p) => (Array.isArray(p) && p.length === 2 ? [p[0], p[1]] : []));
    return points.every(([x, y]) => isLength(x) && isLength(y)) ? { type: 'free', points } : null;
  }
  if (cut?.type !== 'shape') return null;
  const { shape, edge, at, height } = cut;
  const known = isKey(shape, SHAPES) && (edge === 'point' || edge === 'valley') && isLength(at) && isLength(height);
  return known ? { type: 'shape', shape, edge, at, height } : null;
}

/** Reading a field of something that is not plain data can itself throw, which counts as unreadable. */
const attempt = (read) => {
  try {
    return read();
  } catch {
    return null;
  }
};

/**
 * Load a design by making every cut again through the same rules as a hand-made one. A cut that
 * would not be made as it is written is refused, never quietly changed. Never throws.
 * Returns { ok: true, design } or { ok: false, cut, code, message }, where `cut` counts from 1.
 */
export function fromData(data) {
  const unreadable = (cut, message) => ({ ok: false, cut, code: 'unreadable', message });
  const { version, difficulty, cuts, count } = attempt(() => {
    const own = { version: data.version, difficulty: data.difficulty, cuts: data.cuts };
    return { ...own, count: Array.isArray(own.cuts) ? own.cuts.length : null };
  }) ?? {};
  if (version !== VERSION) return unreadable(null, 'This design was made for a different version.');
  if (!isKey(difficulty, DIFFICULTIES)) return unreadable(null, 'This design has no known difficulty.');
  if (count === null) return unreadable(null, 'This design has no list of cuts.');
  let design = newDesign(difficulty);
  for (let i = 0; i < count; i++) {
    const cut = attempt(() => readCut(cuts[i]));
    if (!cut) return unreadable(i + 1, `Cut ${i + 1} is not a free line or a known shape.`);
    const result = tryCut(design, cut, { strict: true });
    if (!result.ok) return { ok: false, cut: i + 1, code: result.code, message: result.message };
    design = result.design;
  }
  return { ok: true, design };
}

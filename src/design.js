// A design as plain data, so that something other than a hand can make one.
//
// { version: 2, difficulty: 'easy' | 'medium' | 'hard', cuts: [...] } where a cut is
//   { type: 'free', points: [[x, y], ...], via: [null, [x, y], ...], falls: 'center' }  or
//   { type: 'shape', shape: 'house' | 'tree' | 'heart', edge: 'point' | 'valley', at, height }
// in mm, with the centre at [0, 0], the point edge along x and the valley edge at 30 degrees.
//
// `via` has one entry for each piece between two points. It is null for a straight line, or the place
// a smooth bend passes through half way along: a quadratic Bezier at t = 0.5. It may be left out if
// every piece is straight.
//
// `falls` is there only if a line from fold to fold takes the center away and leaves a hole. Without
// it, the center stays. Version 1 is the same without `via` and `falls`.
import { DIFFICULTIES, SHAPES } from './config.js';
import { newDesign, tryCut } from './rules.js';

const VERSION = 2;

export const toData = ({ difficulty, cuts }) => structuredClone({ version: VERSION, difficulty, cuts });

const FAR = 1000; // nothing on a sheet of paper is this many mm away
const isLength = (v) => Number.isFinite(v) && Math.abs(v) <= FAR;
const isPlace = (p) => Array.isArray(p) && p.length === 2 && isLength(p[0]) && isLength(p[1]);
const isKey = (key, object) => typeof key === 'string' && Object.hasOwn(object, key);

/** Copy a cut using only the fields this format names, or return null if one is missing or wrong. */
function readCut(cut, version) {
  if (cut?.type === 'free') {
    if (!Array.isArray(cut.points) || cut.points.length < 2) return null;
    // Array.from, because an array with holes hides them from most other ways of looking.
    const copy = (list) => Array.from(list, (p) => (isPlace(p) ? [p[0], p[1]] : p));
    const points = copy(cut.points);
    if (!points.every(isPlace)) return null;
    if (version === 1) return { type: 'free', points };
    if (cut.falls !== undefined && cut.falls !== 'center') return null;
    const falls = cut.falls && { falls: cut.falls };
    if (cut.via === undefined) return { type: 'free', points, ...falls };
    const via = Array.isArray(cut.via) ? copy(cut.via) : [];
    if (via.length !== points.length - 1 || !via.every((p) => p === null || isPlace(p))) return null;
    return { type: 'free', points, ...(via.some(Boolean) && { via }), ...falls };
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
  if (version !== 1 && version !== VERSION) return unreadable(null, 'This design was made for a different version.');
  if (!isKey(difficulty, DIFFICULTIES)) return unreadable(null, 'This design has no known difficulty.');
  if (count === null) return unreadable(null, 'This design has no list of cuts.');
  let design = newDesign(difficulty);
  for (let i = 0; i < count; i++) {
    const cut = attempt(() => readCut(cuts[i], version));
    if (!cut) return unreadable(i + 1, `Cut ${i + 1} is not a free line or a known shape.`);
    const result = tryCut(design, cut, { strict: true });
    if (!result.ok) return { ok: false, cut: i + 1, code: result.code, message: result.message };
    design = result.design;
  }
  return { ok: true, design };
}

/**
 * The same cuts at another difficulty, or null if they break its rules. Going up always keeps them.
 * Going down, the design has to load there.
 */
export function atDifficulty(design, difficulty) {
  const levels = Object.keys(DIFFICULTIES);
  if (levels.indexOf(difficulty) >= levels.indexOf(design.difficulty)) return { ...design, difficulty };
  const result = fromData({ ...toData(design), difficulty });
  return result.ok ? result.design : null;
}

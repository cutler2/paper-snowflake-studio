// A design as plain data, so that something other than a hand can make one.
//
// { version: 1, difficulty: 'easy' | 'medium' | 'hard', cuts: [...] } where a cut is
//   { type: 'free', points: [[x, y], ...] }  or
//   { type: 'shape', shape: 'house' | 'tree' | 'heart', edge: 'point' | 'valley', at, height }
// in mm, with the centre at [0, 0], the point edge along x and the valley edge at 30 degrees.
import { DIFFICULTIES, SHAPES } from './config.js';
import { newDesign, tryCut } from './rules.js';

export const VERSION = 1;

export const toData = ({ difficulty, cuts }) => structuredClone({ version: VERSION, difficulty, cuts });

const isPoint = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite);

function isCut(cut) {
  if (cut?.type === 'free') return Array.isArray(cut.points) && cut.points.length > 1 && cut.points.every(isPoint);
  return cut?.type === 'shape' && Object.hasOwn(SHAPES, cut.shape) && ['point', 'valley'].includes(cut.edge)
    && Number.isFinite(cut.at) && Number.isFinite(cut.height);
}

/**
 * Load a design by making every cut again through the same rules as a hand-made one.
 * Returns { ok: true, design } or { ok: false, cut, code, message }, where `cut` counts from 1.
 */
export function fromData(data) {
  const unreadable = (cut, message) => ({ ok: false, cut, code: 'unreadable', message });
  if (data?.version !== VERSION) return unreadable(null, 'This design was made for a different version.');
  if (!Object.hasOwn(DIFFICULTIES, data.difficulty)) return unreadable(null, 'This design has no known difficulty.');
  if (!Array.isArray(data.cuts)) return unreadable(null, 'This design has no list of cuts.');
  let design = newDesign(data.difficulty);
  for (const [i, cut] of data.cuts.entries()) {
    if (!isCut(cut)) return unreadable(i + 1, `Cut ${i + 1} is not a free line or a known shape.`);
    const result = tryCut(design, structuredClone(cut), { strict: true });
    if (!result.ok) return { ok: false, cut: i + 1, code: result.code, message: result.message };
    design = result.design;
  }
  return { ok: true, design };
}

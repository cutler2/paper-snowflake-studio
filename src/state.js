// The design with its undo and redo steps, as snapshots that are never changed in place.
import { newDesign } from './rules.js';

export const start = (difficulty) => ({ design: newDesign(difficulty), past: [], future: [] });

/** Move to a new design, which one undo reverses. It clears redo. */
export const go = ({ design, past }, next) => ({ design: next, past: [...past, design], future: [] });

/** Change difficulty. If nothing was cut there is nothing to bring back, so no undo step is added. */
export const relevel = (state, next) => (state.design.cuts.length ? go(state, next) : { ...state, design: next, future: [] });

export const undo = ({ design, past, future }) => (past.length
  ? { design: past.at(-1), past: past.slice(0, -1), future: [design, ...future] }
  : { design, past, future });

export const redo = ({ design, past, future }) => (future.length
  ? { design: future[0], past: [...past, design], future: future.slice(1) }
  : { design, past, future });

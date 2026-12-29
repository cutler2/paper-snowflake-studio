// The design with its undo and redo steps, as snapshots that are never changed in place.
import { newDesign } from './rules.js';

/** A fresh history, for an uncut flake or for one that is made already. */
export const start = (design = newDesign()) => ({ design, past: [], future: [] });

/** Move to a new design, which one undo reverses. It clears redo. */
export const go = ({ design, past }, next) => ({ design: next, past: [...past, design], future: [] });

export const undo = ({ design, past, future }) => (past.length
  ? { design: past.at(-1), past: past.slice(0, -1), future: [design, ...future] }
  : { design, past, future });

export const redo = ({ design, past, future }) => (future.length
  ? { design: future[0], past: [...past, design], future: future.slice(1) }
  : { design, past, future });

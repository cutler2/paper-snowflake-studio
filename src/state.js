// The design and its undo history, as snapshots that are never changed in place.
import { newDesign } from './rules.js';

export const start = (difficulty) => ({ design: newDesign(difficulty), past: [] });

/** Move to a new design, which one undo reverses. */
export const go = ({ design, past }, next) => ({ design: next, past: [...past, design] });

/** A fresh wedge. If nothing was cut there is nothing to bring back, so no undo step is added. */
export const fresh = (state, difficulty = state.design.difficulty) =>
  (state.design.cuts.length ? go(state, newDesign(difficulty)) : { ...state, design: newDesign(difficulty) });

export const undo = (state) =>
  (state.past.length ? { design: state.past.at(-1), past: state.past.slice(0, -1) } : state);

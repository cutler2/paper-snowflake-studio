# Plan: Make the first snowflake effortless

## Changed on 2026-12-29: part A, the calmer designer
Built from part A of `spec.md`, first for an early trial. C, D and E below came after it, and each wins over what stands before it. It wins over the rest of this plan, which describes stages 1 and 2. Part B, the demo, follows it below.

- **One table.** `layout()` in `src/ui.js` returns each control and whether it shows, for every state in the spec's table. Only `drawControls` shows and hides, and a control that goes gives its focus to the paper.
- **Fixed rows.** `#app` is a grid with one row for each kind of control, so an empty row keeps its space. A computer and a phone on its side only place the rows elsewhere.
- **The view** is one of `whole`, `close`, `center` and `triangle` in `src/view.js`, opening on `whole`. There are two pictures, the large one and the small whole flake that stands in a corner while zoomed (E2). New flake resets the view.
- **The scale** (`src/scale.js`) is drawn on the design page only, since D1 below. The finish screen names the level (D4).
- **Removed:** the demo cut in the designer, the quiet screen, its trace and Skip, the step back, the replay, and Print in the designer, with `replay.test.mjs`. `src/demo.js` and `demo.test.mjs` are now those of part B. The small flake and Rotate went too, and came back in another form with E.

**Departures from the spec**
| Spec | Built | Why |
|---|---|---|
| A3: the paper's area never moves | On an upright phone it is about 40 pt shorter while the Shapes sheet is open, and the view row moves with it | The sheet has three rows in the place of two. Keeping that space always would make the flake smaller all the time |
| Zoom goes to the piece nearest the line | It always shows the top piece, with the line and its dots on it | All pieces are the same, so the picture is too |

**A short stroke is not taken for a line right across.** On the whole flake a finger's reach is 6 mm on paper, so both ends of a small hook could be near opposite folds, or go on straight to them, before the rule of three was asked. Now, if a line came out from fold to fold and an end can be seen to have stopped short (5 points, held between 1.5 and 3 mm), the ways are compared as in `joinEnds`. It still crosses if that is much the shorter way, or the only one that can be cut.

| At 1.77 points for each mm, 400 each | Across before | Now |
|---|---|---|
| Hooks, arcs and lines inside one panel | 66, 84, 73 | 32, 54, 37, of which 49 span two thirds of it |
| Lines past the folds, on them, and 1 to 3 points short | all | all |

This changes criterion 10 of the older spec for exactly such strokes: 10 of the 2,600 recorded ones, which `joining` lists and proves to be cuts that no longer cross.

**Added after the CEO tried it: C1, C2 and C3**
- **C1.** `createScale` in `src/scale.js` draws both meters. The slim one shows from the first cut on, not while the very first line waits. On a computer it is the second row of the header.
- **C2.** `openPaper` can start part way and bring the triangle nearer, so Folded pressed on the way turns back from there. On the finish page the message about saving takes the place of the scale, as it does on Print, which makes room for the button. On phones up to 600 pt tall the rows there are also closer together, so that the flake keeps 77% of the width.
- **C3.** `divide` takes the smaller part unless one is asked for. Stored cuts always ask, so they load the same. A line with loose ends is first joined as if nothing had been asked for, and then the part that Swap sides chose is taken, so the line stays where it is. The half-way rule is `isShort` in `joining.js`, by the angle seen from the center.

**Changed after the CEO tried C1 and C2: D1 to D4** (D wins over C1 and over what is said of the scale and Undo below)
- **D1.** `src/scale.js`, the meter's markup and its styles are those of `main` again. The slim meter and `createScale` are gone. Two differences: on a phone home is in the same row, and the four parts stay equal on narrow phones, where the marker reaches a few points into the empty sides of its neighbors. On a computer it is the same picture, pixel for pixel.
- **D2.** `#steps` holds Undo and Redo in the same grid cell as the view row, and the row keeps their space free. It is there while there is any step of the design itself, so a first waiting line can be undone by key only.
- **D3.** One light control in two halves, so that it reads as a pair.
- **D4.** `#award` is under the flake, above Folded, where the scale was. It describes the dialog, so it is read out as the page opens, and it appears once the flake lies flat. "The picture could not be saved" takes its place, as before.

| Departure or choice | Why |
|---|---|
| On a phone on its side the controls are up to 340 wide, not 300 | The meter beside home, and three view buttons beside Undo and Redo, have little room otherwise. The whole flake is as large as before, and the close-up at 667 by 331 is 2% smaller |
| A join that takes more than half of the paper is a last resort, also where nothing runs across | Otherwise the "other way" was often one to the outside, taking up to 80%, with no Swap sides to undo it. So "any other way" means one that takes no more than half |
| A Line or Curve that spans little keeps its ends where they were drawn, if joining the folds within reach would send it across | The snap to a fold came before any choice of ways |
| Criterion 10 of the older spec has further exceptions: 47 of the 2,600 strokes only take the other side, and 22 are listed in `joining` | C3 asks for it. In 7 of them the smaller part cannot be cut, and Swap sides gives the larger |

Lines drawn wholly inside one panel, 400 of each. "Short" spans less than half of the way. "Other way" is one that takes no more than half.

| Points for each mm | | Across, before and now | Of those short | Short with another way | Largest share taken |
|---|---|---|---|---|---|
| 1.77 | Hooks | 41, 43 | 2, 2 | 1, 0 | 76%, 50% |
| 1.77 | Arcs | 34, 22 | 12, 0 | 12, 0 | 75%, 50% |
| 1.77 | Lines | 22, 16 | 8, 2 | 6, 0 | 75%, 48% |
| 3.4 | Hooks | 41, 43 | 2, 2 | 1, 0 | 76%, 50% |
| 3.4 | Arcs | 35, 25 | 13, 2 | 12, 0 | 75%, 50% |
| 3.4 | Lines | 19, 13 | 7, 1 | 6, 0 | 74%, 48% |

**Part B, the demo.** `src/demo.js` is a screen of its own, with its own flake, so it cannot reach the person's. `src/seen.js` keeps the one mark.
- **Three pictures** in one SVG, from `drawOpen`, `openPaper` and `sheetSvg`. `openPaper` can now run backwards, which folds the paper up.
- **It opens from the title and closes before the designer opens,** as Start designing does, so Back from either is one step to the title.
- **The trace** takes 1.5 seconds and repeats every 5. On step 3 the open flake rests for 0.7 seconds between unfolding and the page.
- **Start designing** on How it works never plays the demo, because Play the demo is beside it. Design still does the first time.
- `demo` proves B1 to B4.

**Undo and Redo** have fixed places, and one with nothing to do is greyed out there, so nothing needs to guard against a double tap. Zoom, Whole and Folded change places with one another, so the second half of a double tap on them does not count.

**Tests**
- **New:** `designer` proves A1, A3 to A6 and A8 to A10. A2 is in `draw` and `finer`, and A7 in `scale`. `rows` holds the view row with Undo and Redo (D-a), and `scale` the meter and the award (D-b, D-c).
- **Helpers:** `openClose` in `browser.mjs` opens zoomed, for tests about the close-up, and `view` goes to any view by its buttons. `count` reads the cuts off the drawn paper, because the designer showed no number until D1.
- **Deleted,** because what they prove is gone, or was until C1:
  - `computer`: Print opened from the drawing, and its focus after the window shrinks. Printing is still proven from the finish screen.
  - `draw`: passing under the small flake and Turn. `zoomed` has this again since E. A stroke that begins off the paper is kept.
  - `folded`: the small flake hides in Folded. What was cut there showing on the open flake is still in the tests for 20, 21 and 30.
  - `layout`: Folded stays in its place over the paper. `designer` has the places now.
  - `scale`: what a waiting line or shape would add, S8 and S9, and the look of that. All of it came back with C1. What waits coming back after a failed drag is kept.
  - `view`: the round buttons clear of the paper. `zoomed` has this now for the small flake and Rotate.
- **Limits that follow the new rows:** the flake on a computer is a little smaller, because the row for Swap sides is below it. Folded at 390 by 664 has 3.7 points for each mm, not 3.8. On the shortest phones the finished flake is 77% of the width, not 85%, because the level and Folded are on that screen.

**Found by the tests and fixed**
- The Shapes sheet was 168 pt tall, over the 158 of spec 003. It is 158 again.
- On the shortest phones the close-up was under the 2.5 points for each mm of spec 002, so the rows there are closer together.
- The outline of the view buttons was under 3 to 1 against the page.
- A window that grew to a computer's size and shrank again lost the close-up.

Status: approved by change lead, 2026-12-28

No new dependency. The paper rules (`tryCut`), printed sheet and design format do not change. Points marked **(tried)** come from a throwaway copy, run in Node and not in the page.

## How it fits together

### Joining (new `src/joining.js`)
One function, `joinEnds(points, outline, reach, attempt)`. An end within `reach` stays as it is. Any other has up to three ways: the nearest place on each fold and on the nearest edge, if the way there stays on the paper. The pairs, nine at most, are sorted by added length, times three if they run from fold to fold. `attempt` is today's `tryCut`, and the first that passes is used. If none does, the shortest is returned with its reason, passing over a reason that only the way on gave, such as crossing the line.

- **Freehand** calls it at the end of `cutFolded` in `strokes.js`, only for an open line that today's rules refused with `no-edge`: the longest part, then the others at least half as long.
- **Line, Curve and a Freehand end dot** call it in `draft.judge`, with `reach` at nothing and only if today's check says `no-edge`. The dots do not change. The page draws the cut that `judge` returns instead of the bare line.
- **Loops are never joined.** Today one that fits on neither fold ends as `no-edge`, so `slideToFold` will hand back its reason at the nearest fold.
- `no-edge` stays for loaded designs, with new words. A stroke off the paper gets a code of its own.

**(tried)** The factor stays at three:

| | Result |
|---|---|
| The four drawings, 12 panels, 6 scales | All become cuts, none from fold to fold. With a factor of 2 the zigzag runs across |
| 1,318 random strokes that today's rules cut, or refuse for another reason | All the same as before |
| 800 refused open strokes, uncut flake, open and folded | 793 become cuts. The rest: strip too thin 4, center 2, too near the tip 1. None for not reaching an edge |
| The same on 16 cut flakes | 765 of 800. Strip too thin 28, others 7 |
| 800 Lines and Curves with both ends 8 mm inland, uncut flake | All can be cut |
| Fold checker, limits and reload, on 146 joined Freehand cuts and over 200 Lines and Curves | All pass |
| Freehand, time per stroke | Half within 2 to 5 ms, 95% within 12 to 24, worst 167 |
| Line, time to judge it once, as each frame of a drag does, 18 flakes of 10 or more cuts | Half within 3.5 ms, 95% within 14, worst 47 |

### The demo cut is an ordinary waiting line
- It is `draft.propose` of the three points, put in `waiting` with no past. Cut, Undo, Cancel, dots, tools and Shapes then work with no code of their own. It is untouched while its points are still those three, so it needs no mark.
- **`quiet`** is one variable, shown as a class on `#app`. The class sets `visibility: hidden`, which keeps the space and hides from Tab and screen readers. The first `commit`, or Skip, ends it.
- **The trace** is a CSS animation on the line, blue part and one circle, in the large picture only. While it runs `dotsNow` is empty. It ends in the bubbling phase of `pointerdown`, after the drawing area has looked for a dot, so that touch cannot take one.
- **Seen** is one entry in `localStorage`, written when the designer first opens, with every access in one `try`.

### The step back
Only the picture moves. `view.js` places the large picture as in the whole view and back, with a CSS transition, while its own scale and place stay those of the close-up. A stroke therefore lands in the close-up with no further code. Any press or key removes the class.

### Replay swaps one object
There is one designer. `take()` returns `{ state, waiting, panel, tool, sheet, set, wanted, point, quiet, view }`, and `put(saved)` sets them and draws. Designs and lines are never changed in place, so nothing is copied.
- Play the demo: `kept = underWay() ? take() : null`, then `put` a fresh one. Skip, Back to my flake, and closing the designer: `put(kept)`.
- `view` gives what a phone shows and Turn, not whether it is a computer. If the window changed size meanwhile, `put` opens or drops the Shapes sheet as `fitWindow` does.
- The warning on reload looks at `kept ?? state`.

### Buttons
- `drawControls` stays the one place that decides which action shows. Back to my flake is one new button in that row.
- Folded moves into `#area`, with Turn and Center above it. **(tried by arithmetic)** It clears the two panels, the whole flake and the triangle at every phone size, also on its side. The tightest is 5 pt, from the whole flake at 360 by 560.

### Existing tests stay off the demo
`start` in `test/browser.mjs` writes the seen entry before each page loads. `open({ demo: true })` does not. This is one line, and covers reloads and tests that begin at the title. The sandboxed frame has no storage, so it will meet the demo, which proves that case. **(tried: the entry can be written for a page opened from disk)**

## Files that change
| File | Stage 1 | Stage 2 |
|---|---|---|
| `src/joining.js` | New | |
| `src/strokes.js`, `src/draft.js`, `src/rules.js` | Joining, new words | |
| `src/ui.js` | Demo cut, quiet screen, Skip, hints, one dark button | `take`, `put`, Back to my flake |
| `src/view.js` | Trace, step back, no dotted example | Its part of `take` and `put` |
| `src/demo.js` | New: the demo cut and the seen entry, so that tests can read both | |
| `src/title.js` | | Play the demo |
| `src/finish.js` | | No switch |
| `src/index.html`, `src/style.css` | Skip, Folded, chosen things outlined | How it works, Print |
| `README.md` | What is stored | |

**Tests**
- **New:** `joining`, `demo`, `replay`.
- **Change what they expect:**
  - a cut instead of a refusal: `strokes`, `draft`, `draw`, `lines`, `propose`, `folded`, `scale`
  - no dotted example, new hints and words: `draw`, `lines`, `finer`, `scale`, `computer`, `shape-sheet`, `title-back`, `finish`, `folded`
  - no Unfold or Print before a cut: `finish`, `folded`, `computer`, `layout`, `access`
  - Folded's place: `layout`, `finer`, `folded`
  - one stored entry instead of none: `page`, `journey`
  - no switch: `access`, `finish`, `journey` (stage 2)
- **Helpers:** the list of codes in `screen.mjs`, and the code that `speed` leaves out.
- **Stay as they are:** `rules` and `bends`, because `tryCut` does not change.

## Order of work
Each step is a commit with its own tests passing. Only the files named are run.

**Stage 1**
1. Joining. *Run:* `joining`, `strokes`, `draft`, `rules`, `draw`, `lines`, `propose`, `scale`, `speed`.
2. Folded's place, one dark button, hints and messages, no dotted example. *Run:* `layout`, `finer`, `folded`, `computer`, `access`, `finish`, `shape-sheet`.
3. Demo cut, quiet screen, Skip, seen. *Run:* `demo`, `page`, `journey`, `title`, `title-back`, `history`.
4. Trace and step back. *Run:* `demo`, `center`, `view`, `speed`.
5. Every browser test file, then the stage 1 demo.

**Stage 2**
1. Replay. *Run:* `replay`, `title-back`, `computer`.
2. Print without the switch. *Run:* `finish`, `print`, `access`, `journey`.
3. `npm run check`, once for both stages, then screenshots.

## Risks
- **A slanted line that nearly crosses the wedge joins back to the fold it came from.** From the point fold to 8 mm short of the other, 30 mm out: within about 3 mm of straight across it makes a hole, and 6 mm off it takes a small notch **(tried)**. It is shown before Cut. Look at this first in the trial.
- **Drag speed.** Today an unfinished Line costs nothing per frame, and now it is judged. 14 ms is about 55 on a processor four times slower (estimated), just over the 50 that `speed` allows. `speed` gets a case for this. If it fails, a drag tries fewer ways and lifting tries all. Three ways saves about a fifth, so judging every other frame comes next.
- **The preview can jump** between ways as a dot moves: 18 times in 305 frames **(tried)**.
- **Safari is not tested here:** the trace, the step back, and storage for a file opened from disk.
- **`ui.js` is already 1,100 lines.** A variable left out of `take` would leak between the two flakes. `replay` compares everything that can be seen, and every Undo and Redo step.

## How it is proven (tests and checks)
| Criteria | Proof |
|---|---|
| 1 to 8, 18, 22 | `demo`: every size, set times after Cut, storage that is empty, full, missing or throws, and pairs of screenshots |
| 9 to 12, 15, 16 | `joining`: the four drawings, seeded random strokes against results recorded from the version before this change, the fold checker. Lifting in `speed` |
| 13, 14 | `joining` for the rule. `lines`, `center` and `folded` for the page |
| 17, 19, 20 | `layout` and `demo`: each state's filled button by its computed color, each hint and message, Folded's box in each view |
| 21 | `access` |
| 24 to 28 | `replay` |
| 29 | `finish`, `print` |
| 31 | A search of `src/` for what is removed, then `npm run check` |
| 23, 30 | People. Not proven here |

## Decisions
1. **Criterion 12 is tested 30 mm out, straight across** (change lead). At 25 mm the line is only about 5 mm long, which the 6 mm rule refuses. The spec is corrected.
2. **A Line with no room left for a join keeps today's message** (change lead). It can still be finished by dragging its end to an edge.
3. **A slanted line that nearly crosses keeps the rule as it is** (change lead), and is looked at first in the trial.
4. **An unfinished Line that cannot be cut shows its hint, and its reason when Cut is pressed** (built so). The hint table asks for "Drag on to add a corner" there, and today's page does the same. The one exception is a Line with no room left for a join, which says so at once.
5. **A loop that fits on neither fold stays a refusal,** with the stroke shown where it was drawn. It does not wait at the fold.
6. **The strip test gets a quick first look** (built so). `rules.js` was to stay as it is. Trying several ways took a Line drag to 61 ms on the slowest flake, over the 50 allowed. A new cut nearer than a bridge to another edge is now refused before the slow test. 7,040 random lines got the same answer as before, and the drag takes 37 to 48 ms.
7. **The dot of the trace is a round dash on a copy of the line,** not a circle (built so). It then follows any line at any size with the same few styles as the line.
8. **The slanted line, tried on the page** (stage 1 demo). With its end 8 mm from the far fold, it makes a hole at 0 and 3 mm off straight across and a small notch at 6. Both are shown in blue before Cut. The rule is as decided in 3.
9. **The tip test looks onward from the last place it found** (stage 2). The dot and handle drags sit close to the 50 ms of `speed`, on `main` as well, and the quick look of 6 added up to a tenth to the slowest frames. The test now steps as far as it has room for, and searches on from the last side instead of from the first. The answers are the same, and judging takes about a quarter less time than on `main`.
10. **`take` also holds what was last said about a splitting line and whether it was a computer** (stage 2). Without the first, "The outside falls away." would be said again after a replay. The second tells `put` that the window has changed size. A shape left waiting on a computer opens the Shapes sheet when the designer opens on a phone, also after Home.

## The zoomed views, E1 to E6 (built 2026-12-29)
1. **Zoom stays beside Folded while the paper is folded.** Part A shows only Folded there, but then Center is three taps away, and E-b allows two. Folded also keeps its place now.
2. **The corners cover nothing in Top.** The close-up is 8 points lower and up to 3% smaller, though never below 2.5 points for each mm. The small flake and Rotate are the same size, 59 to 72 points on the phones tested, and grow or shrink with the drawing area.
3. **A dot under a corner button** sends the dots to the copy of the line nearest the middle of those whose dots can all be taken. If there is none, or the line has only one dot, it stays. In Center, a dot still under a button counts as out of view, as beyond the edge. The copy is also chosen again when the drawing area changes size.
4. **The switch also shows with the Shapes sheet.** Opening the sheet still leads to Top. In Center a shape out of view gives the hint "Tap Top to see your shape".
5. **The small flake turns with the large one,** so that the marked part points up in both.
*Tests:* `zoomed` is new. `handle` also checks the corners.

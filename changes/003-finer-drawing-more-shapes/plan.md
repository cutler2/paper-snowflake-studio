# Plan: Finer drawing and more shapes

Status: approved by change lead on 2026-12-28

Plain JavaScript and one built file, with no new dependency. The page still loads nothing and stores nothing, so it does not matter where it is hosted. The cutting engine, printed sheet, picture and Unfold do not change. Plan 002 still binds, above all: one design format through one gate (`tryCut`), one redraw per frame, no picture of the flake anywhere in Surprise, and Back steps only through `screens.js`.

## What the trials showed
Throwaway scripts, with the outlines from the sketch.

| Question | Result |
|---|---|
| Which sizes fit an uncut flake, on both creases? | 22 of 24 fit throughout 24 to 30. Skates stop at 21. **Family fits nowhere from 23 to 28**, although it fits at 22 and 29: the bay between the arms pinches the paper. Nativity has a gap at 16. The intent's trial used only a few sizes, so it missed these. |
| Is the search for "the largest size that fits" quick enough? | Not as the code stands: up to 1.6 s when nothing fits, against 0.5 allowed. Leaving out places too near an edge before the slow test brings it to 0.13 s, with the same answer in all 180 comparisons. |
| Does a step of a resize fit criterion 14? | Judging and scoring took at most 0.8 ms, mostly for places refused early. Dragging a shape runs the same code, and plan 002 measured 36 ms at worst in the page, slowed four times. Not yet measured there for the new outlines. |
| Is there always a corner for the handle? | Yes: 1,646 places by 26 combinations of screen size, view and Turn position. The whole 44 pt area was clear in every one. |
| Do the sheet and tabs fit? | Yes. The sheet is 157 pt at every phone size. The folded picture is 145 pt tall at 1000 by 600. |
| Does the new folded picture read in gray? | Yes, by my own look at four designs. Criterion 24 still needs a fresh checker. |
| Are the sketches recognizable at 24 mm on a flake? | Several are not, by my own look: mittens, skates, stockings, family, cat, dog and deer. This is the main risk. |

## Files that change

| File | Change |
|---|---|
| `src/config.js` | `SHAPES`: 24 entries, each `{ name, half, sizes: [smallest, largest] }`. `SETS`: names and order. `LIMITS.heights` goes |
| `src/rules.js` | Size checked against the shape's range. `firstFit` finds the largest size that fits, with the quick check first. Messages |
| `src/design.js` | Version 4 |
| `src/placing.js` | `resize` around the middle. `heightFrom` and `resizeToFit` go |
| `src/handle.js` | **New**, no page code: the frame, the handle's corner, what a touch takes, and the size for a finger's place |
| `src/view.js` | One view state, Center, Folded, the new triangle, the frame |
| `src/ui.js` | Center, Folded, sets, handle, hints, keys |
| `src/index.html`, `src/style.css` | Two buttons, tabs, handle, dotted line |
| `src/finish.js` | Only what the renaming of `view.folded` needs |
| `test/` | See "Tests". New: `finer`, `folded`, `handle`, `outlines` and `old-designs`, each `.test.mjs`, and `old-designs.json` |

**Removed:** Smaller and Bigger with `#sizes`, `LIMITS.heights`, `heightFrom`, `resizeToFit`, the message `shape-none-small`, the size list in `wrong-height`, dashed folds and grain on the triangle, and the tests that only these have.

## View states
Today `folded` means both "the triangle is drawn" and "the flake is secret". With Folded these part. `view.js` keeps three facts and nothing else:

- `secret`: Surprise is on.
- `wide`: a computer.
- `phone`: `{ shows, back }`. `shows` is one of `close`, `center`, `whole`, `folded`. `back` is where Folded returns to, `close` or `whole`.

Everyone asks **`view.shows`**, one of `close`, `center`, `whole`, `triangle`: the triangle if secret or if the phone shows Folded, `whole` if wide, or else what the phone shows. `turned` stays a fact of its own and counts only in `close` and `center`.

| Event | `phone.shows` becomes |
|---|---|
| Center or Back | `center`, or `close` |
| Small flake | `close` to `whole`. `whole` to `close`. `center` to `whole`. `folded` to `back` |
| Folded | `folded`, with `back` as `whole` from `whole`, or else `close`. On again: `back` |
| Shapes opens | `close` from `center`, or else unchanged |
| Surprise, or growing to a computer | `close` from `center`, `back` from `folded`, or else unchanged |

- **What depends on `triangle`:** strokes are taken flat, places are held between the folds, the ink is drawn once in the large picture, and a shape is on the "right" or "left" fold line.
- **What depends on `secret`:** the small flake is emptied, "?" shows, "No peeking", the browser's own Print, and hiding the computer's triangle and Print.
- **Every change of view goes through today's `lookAgain`**, so a waiting line keeps its steps and goes to the copy nearest the middle.
- **Center:** twice the close-up's scale, with the flake's center 17 mm and 2 pt above the bottom edge. By arithmetic, all of criterion 1 holds at every phone size. The tightest is 360 by 640, with 4 pt between the 14 mm circle and the small flake. It moves with Turn's transition. `middlePanel` uses the real middle of the view instead of a fixed 50 mm.
- **Dots outside the drawing area** in Center leave the Tab order and cannot be taken.

## Shapes
- **Outlines** stay lists of points, because everything after them expects that. Round parts are made by the `curve` function that already draws the Heart, and by a small `arc` beside it for parts of circles. The new ones are written in mm at a height of 24. House, Tree and Heart are not touched.
- **Every outline runs from exactly 0 to 1 along the fold**, so a size is the shape's true height and `at + height / 2` is its true middle.
- **Ranges** come from a script run on the final outlines, in whole mm. They are typed into `config.js`, and a test tries every half mm between the ends, because of the gaps found above. **No shape goes below 10 mm**, where the plainest ones (Circle, Diamond, Triangle, House) would still pass every limit but would be specks on the flake.
- **Bends of an outline have a radius of at least 3 mm** at its smallest size, since the spec asks for "every paper limit". The Heart then goes down to 14. See decision 1.

- **Two smallest sizes are larger than the limits ask.** Deer starts at 20, because its neck is 1.96 mm wide at 19. Cat starts at 16, because its whiskers are too fine for scissors below that. The limits do not count tips.

### Saved designs
- The page writes version 4. An older copy accepts only 1 to 3, so it refuses it as "made for a different version".
- Versions 1, 2, 3 and 4 load by the same path. Nothing that old designs use changes: three outlines, their sizes, and the order of the rules.
- **Proof:** before any other change, a stored set of designs is made with today's code: the 19 in `sheets.json` and about 60 more of versions 1, 2 and 3, with shapes, bends and holes. Each keeps the fingerprint of its outline, which must never change.

### Finding room
`firstFit(design, shape, wanted, first)` tries `wanted`, then 2 mm less each time, and last the smallest size. Order and preference for a roomy place stay as they are. Before `tryCut`, a place is dropped if the shape does not lie on uncut fold, or is nearer than the bridge limit to any edge or to its mirror image. The second is today's `isRoomy` with another width. The wanted size is the last one set by handle, keys or screen reader. A shape made smaller to fit does not change it.

## Resizing
- **Moving and measuring** are in `handle.js`. The corner of the frame moves away from the shape's middle in a straight line as the size grows, so the size is the finger's place, less the grip, measured along that line. The middle itself is never recalculated, so it cannot drift.
- **`resize` no longer holds the shape on its crease.** If growing takes it past an end, it is dashed with "A shape needs uncut fold behind it" or the message about the center. A later drag never takes it further off, and brings it back without a jump.
- **The frame** is upright on the screen, also round a copy that leans, and is drawn in the ink layer.
- **The handle** is a real slider, `<input type="range">`, moved to its place and see-through to touches. The stage decides with `handle.js` who gets a touch: within 22 pt of the handle inside the frame, or 36 outside it. I chose a native slider because VoiceOver and TalkBack may not pass their adjustments on to a made-up one. Any step they make counts as 2 mm in that direction.
- **Corner and copy** are chosen when nothing is held, and kept during a drag.
- **Speed (14):** a movement does what a shape drag does now: at most one `tryCut`, one score and one drawing per frame, and the paper is not redrawn. If the gate in step 5 fails, the outline follows at once and the judging waits until the finger rests for 100 ms, which the criterion allows.
- **`atLimit`** becomes the code of the limit reached: `as-tight`, `smallest` or `largest`. A reason why the shape cannot be cut comes before it, as today.

## The folded triangle
One function draws it for Folded, Surprise and the computer's panel:
1. The uncut triangle as round dots, 2.2 pt wide and 7 apart.
2. The remaining paper, plain white, with an unbroken outline of 2.6 pt over it. The outline hides the dots wherever paper is left.
3. The ink. The center has no tint here.

The dotted path is empty in every open view. The small flake, printed page and Unfold keep their own drawing.

## Layout
**Phone sheet**, three rows as measured above:

| Row | Height | Holds |
|---|---|---|
| Tabs | 44 | The strip, and Close at a fixed place on the right |
| Shapes | 46 | One row, equal widths, pictures 34 high. At 360 wide the narrowest button is 63 |
| Cut it out | 46 | Full width |

- **Each tab is as wide as a 3.5th of the strip**, and a 2.5th on a phone on its side, so part of a tab always shows. At 360 wide a tab is 69 pt and "Holiday" fits. The page scrolls the strip to stops of half a tab, so that the chosen one is whole and a neighbor is cut off.
- At 375 by 548 the drawing area is 230 pt with the sheet open and 286 without, as today.
- The word "Shapes" stays as the sheet's heading for screen readers only.

**Tool row:** Draw, Shapes, Folded. **Drawing area:** Center above Turn, both 60 round, with an 8 pt gap.

**Computer at 1000 by 600:** two rows of three tabs, one row of shapes, 146 pt in all, 20 more than now. The folded picture gives up that height.

Tabs and shapes use today's `drawChoice` and `onChoice`, so both are one stop for Tab and move by arrow keys.

## Order of work
Each step is a commit with `npm run check` passing.

1. **Safety net.** `old-designs.json`, made before anything else.
2. **Any size.** Ranges, version 4, `firstFit` with the quick check, `resize`, for the three shapes there are. Smaller and Bigger stay for now, in steps of 2 mm without sliding, so that the page works.
3. **Outlines.** Nativity, Family and Skates first, then the rest. **Changed by the change lead during the build:** all are drawn before recognition, which then judges all 24 at once. This step ends with 24 outlines that pass the paper tests and recognition. One that fails twice goes to the change lead.
   - Paper left between the parts of a shape draws details: the slit under a cuff, and the child in the manger.
   - **Five were redrawn after the first recognition**, because the checkers found them odd or confusing, though they named most of them. The dogs had sat back to back and looked like one animal with two heads. **Dog** is now a hound's face, and what keeps it from looking like a shirt is a muzzle narrower than the head and ears that swell towards their ends. **Cat** is a face too, with pointed ears and whiskers. **Skates** are joined only at their tops, with a gap up to the ankles and beyond. **Stockings** lean apart, with cuffs wider than their legs. **Nativity** has one child in a manger in place of two people and a manger.
   - They join `SHAPES` as they pass. The page lists only `SETS`, which holds today's three until step 4.
   - A small script in `/tmp` makes the unnamed, shuffled pictures from the page's own drawing. **The change lead starts the checkers**, since I cannot vouch for my own drawings.
4. **Sets.** Tabs and sheet, on a phone and a computer.
5. **Handle.** Smaller and Bigger go in this commit. **Gate:** criterion 14.
6. **View state.** Only the renaming, with every test passing unchanged. Then the new triangle.
7. **Center**, then **Folded**.
8. Words, keys and names. A search for anything left over (29). Full check, and screenshots at all sizes.

## How it is proven (tests and checks)

| Criterion | Proof |
|---|---|
| 1, 4, 5 | `finer`: measured at every phone size and Turn position, then each way in and out |
| 2, 3 | `finer`: the same dots and strokes in both views, flakes compared. Flipped lines, Undo steps, the line 60 mm out |
| 8, 10 | `shape-sheet`: names and order as written in the spec, not read from `src/` |
| 9 | `shape-sheet`, `layout`, `computer`: every set at every size. A touch drag scrolls the strip and not the page |
| 11 | `designs-1` to `-3`: a third of the shapes each, at three sizes on both creases, and 201 random designs that mix shapes with drawn cuts |
| 12 | `outlines`: its own count of bends from the plain points, width on the grid of `raster.mjs`, every half mm of every range, and the three old outlines written out |
| 13 | Checkers, as the spec says. Every answer goes into the report |
| 14 | `speed`: a resize on an Expert flake with ten cuts, slowed four times: 95% within 50 ms, worst within 100 |
| 15 | `handle`, without a browser: all shapes, sizes, creases, views and screen sizes. By touch and mouse: each shape once, spread over sizes, creases and views |
| 16, 17 | `placing` and `handle` for the numbers, `shape-sheet` by touch |
| 18 | `access`: keys, and the slider changed as a screen reader does it |
| 19 | `placing` against a plain search of every place. `speed` for the 0.5 s |
| 20, 21 | `folded`: both ways, with a line and with a shape, against the open flake |
| 22 | `surprise`: today's check of the whole document, entered from all four views with something waiting |
| 23, 24 | `folded`: dots and outline as paths and as pixels, for four designs in three places. QA has a fresh checker judge the gray screenshots |
| 25 | `layout`: messages through `CODES`, and every hint, at every phone size |
| 26 | `access`: one journey by keys, focus after each button that goes away, contrast, names, reduced motion |
| 27 | `old-designs`, plus version 4, a size out of range, and an unknown shape |
| 29 | `page`: nothing unused, and none of the removed words |
| 6, 7, 28, and the phone halves of 14, 18 and 24 | For people. Not proven here |

**Tests that change because the behavior does:** `placing` loses sliding and steps. `shape-sheet`, `computer`, `scale`, `surprise`, `access`, `finish`, `journey` and `speed` choose their set first and resize by handle or key. `page` allows the one slider.

**Run time.** Now about ten minutes on four cores.
- All shapes at all sizes take 0.24 s each. 24 shapes add 20 s to each of three files that run side by side, and 80 more random designs add about 10 s each.
- Full products of shapes, sizes and views are tested without a browser. The browser gets one of each.
- The test that presses every button (27 of spec 002) opens a page per button. It presses one tab and one shape per state, not all eleven. Otherwise it alone would grow by over a minute.
- I expect 11 to 12 minutes and will report the time at steps 3, 5 and 8. **After step 3: 11 min 58 s**, all 404 tests and the 9 of speed passing. That is after taking out 80 s of waiting in the test of a sandboxed frame, so later steps have to save time where they add any. **After step 8: 11 min 46 s**, all 430 tests and the 10 of speed passing. Redrawing five shapes and testing more brought it to about 13.5 minutes. **After the fixes that followed: 11 min 48 s**, all 437 tests and the 10 of speed passing. What saved the time is that the fold checker finds the largest gap between two sets of lines sooner. It skips only places that cannot be the worst, and tests the same designs with the same limits. Above 12, I split files or share a page between cases, and never prove less without asking.

**Changed during the build:**
- **A short line ties the handle to the corner of its frame.** Standing 14 pt away on its own, it did not read as the corner that the hint speaks of.
- **On the slider itself, a key step is not announced a second time.** A screen reader says the new value of a slider that has the focus, "House, 26 mm". With the focus on the flake, the page announces it.
- **The strip of tabs starts at the tab before the chosen one**, which gives the same stops.
- **The rule against double taps knows where the first tap was**, in the Shapes sheet. It used to ignore every press on a tab in the 0.3 seconds after the sheet opened, wherever it fell, so a quick tap on Faith was lost. It also did not cover the tabs themselves: after one tap the strip slides, so the second half of a double tap chose another set. Now only the very next press, and only within 30 pt, is ignored, and the tabs are covered. Other screens keep the plain rule.
- **The test that a flake scores the same walked either way** allows for one whose thinnest strip is right at a step of the scale. The new Cat made one: 6.006 mm one way and 5.997 the other, where the step is 6.
- **Criterion 14, measured** on ten cuts and a processor four times slower, from a movement until its frame is laid out: 95% within 30 ms, worst 41, for Deer, Bird and House. The gate passes, so judging does not wait.
- **The folded triangle has no tinted center.** A fresh checker could not tell whether the tinted tip was paper or cut away, also after it was made darker. The open flake keeps its tint.
- **Of several stretches that run from fold to fold, the one nearest the center is the cut.** A Freehand line straight across the middle that ran on past the far fold gave a star, because the overshoot, once folded, was a line across too, and took more paper. Preferring the longest stretch, or those drawn in full, was tried and gave wrong holes for more of the slanted, bowed or short lines. Stretches less than half as long as the longest are still ignored first, so an overshoot about as long as the whole line across, such as 14 mm on a line 12 mm out, can still win.
- **In Center, keys stop a dot at the edge of the view**, so that a dot with the focus cannot go where Tab may not follow. What counts is where the dot ends up, after it has joined an edge or a bend has held it. A move that would end out of view is not made.
- **A straight drag goes across any number of panels.** A line belongs to the last panel on its way that it was begun within reach of, so starting a little outside a fold no longer spoils it. Its end stays beside the finger just past the next fold. As the finger goes on, the end moves to where the drag crossed that fold, and it is there one panel later. Before, only the panel under the finger was looked at, and the end could slide back to the start or to the center.
- **A shape too near an uncut center says so**, also where it reaches across or just touches the other fold there. That was given as a lack of uncut fold.
- **In Center, a waiting line that is all out of view** has the hint "Tap Back to see your line".
- **The test that presses every button** runs three states at a time, and one button stands for each choice.

## Recognition
Every answer is in `recognition.md`.

- **Round 1:** two checkers, all 24 shapes. Every shape passed by the spec's rule. But only one of the two named Skates, and Dog, Cat, Nativity and Stockings were called odd, so those five were redrawn.
- **Round 2:** two new checkers, the five mixed with seven others. Both named all five in their own words at 24 mm, and chose the right name for all 12 at both sizes.
- **Limits:** both rounds showed the same shapes at two sizes, so the second size was not a first impression. In round 1 both checkers also had to look at some pictures twice before writing. The checkers had seen a little background text about the project.
- **Doubts that remain:** Skates take a moment, the figure in the Nativity is not clear, Mittens and Stockings are joined, and House is plain.

## Risks
- **Recognition**, above all on small silhouettes repeated at six angles. Hence the order of work. Simpler outlines, wider than high, look the most promising.
- **The rules pull against each other.** 3 mm bends, 2 mm necks, 4 mm of paper in every bay and 16 lines all favor blobs. Some smallest sizes will end up near 24.
- **Parting "triangle" from "secret"** could open a way to peek. The renaming is its own step, and today's no-peeking tests must pass unchanged before Folded exists.
- **Native slider:** a screen reader's own swipe step differs by phone. Only a real phone shows whether 2 mm a step comes out.
- **The strip in Safari** next to a page that blocks scrolling has not been tried on an iPhone.
- **Hard shapes raise the scale.** From the sketches, Mittens, Nativity, Flower and Deer alone make a flake Hard. The spec allows it.

## Decisions
Decided by the change lead on 2026-12-28: yes to all four as recommended, and up to 12 minutes for the full check.
1. **Do bends in a shape obey the 3 mm radius?** Today the code does not check it for shapes. The spec says "every paper limit". I plan for yes, tested on the outlines and not in `tryCut`.
2. **An older version number with a new shape** (version 3 with a cat) loads. No page ever wrote one, and refusing it would need an extra rule.
3. **Criterion 21, an open sheet "both ways".** With the sheet open there is no way into Folded, so only the way out can be tested. I plan for that.
4. **The live stroke in Folded** may run off the triangle. The small flake shows it as drawn until the finger lifts, and the proposal then shows the part that counts.

## Accepted at release (change lead, 2026-12-28)
- **A bite that bulges over the next fold.** Each of its sides runs from fold to fold, so the side nearer the center is now the cut. Before, it was the outer side. Neither is the bite that was drawn, and the preview shows it before Cut. Bites between two folds are as before.
- **A very long overshoot**, 8 mm or more on a line across one panel, or as long as the line itself, can still be taken for the cut. The preview shows it.
- **Slowest resize.** Tree measured 53 to 54 ms for 95 in 100 movements in QA's stricter timing, against 50. The project's own measure passes.
- **Not tested:** Safari, real phones, screen readers on phones, and real paper.

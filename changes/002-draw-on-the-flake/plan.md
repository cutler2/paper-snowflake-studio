# Plan: Draw directly on the snowflake

Status: approved by change lead on 2026-12-27. The slice "The difficulty scale" was approved the same day and is built. Where older sections report results per difficulty, that is history: the levels are gone.

## Approach
Plain JavaScript and one built HTML file, as in change 001. No new dependency.

The engine stays as it is: one kept outline, and every cut a line from edge to edge. Three things are added in front of it.

1. **Strokes** on the open flake are folded onto the wedge and become one cut.
2. **Bends** are a second kind of piece in a cut, beside the straight line.
3. **A new screen** replaces the old one.

### How a bend is represented
A cut is a list of corners, as now. Each piece between two corners is straight or has one **middle point** that it passes through half way along:

```
{ version: 3, cuts: [{ type: 'free', points: [[x, y], ...], via: [null, [x, y], ...] }] }
```

`via` has one entry per piece, `null` for a straight one, and may be left out if all are straight. A version 1 cut is therefore already a valid cut today.

The curve is a quadratic Bezier. It suits this job for four reasons:
- It can only curve one way and always turns less than half a circle, so two of the spec's rules hold by construction.
- Its middle point is the Curve tool's middle dot, so the tool, the format and the engine share one number.
- Its tightest radius has an exact formula.
- Part of one is another one, so a bend can be shortened at an edge without changing its path.

An arc was rejected because it cannot be deeper than half its width, which rules out petals. A cubic can make an S, so it would need extra rules.

**The cut keeps the exact bend. Everything after it sees short straight chords**, never more than 0.02 mm from the curve. So splitting, the strength tests, unfolding, the printed sheet and the picture need no change. Flattening happens in one function and always gives the same chords, so a reloaded design is the same flake.

**Rules that count or judge a piece use the piece, not its chords.** That covers the number of lines, and the rule against thin slits beside an edge.

### How the fold checker stays independent
- `test/fold-checker.mjs` still imports nothing from `src/`. It reads only the marks on the printed sheet, where a bend is short lines like any other, so it needs no knowledge of bends.
- Its one change is speed. Bends make outlines longer, and it compares every point with every line. It gets its own grid lookup. The new and old lookups must give the same answer on every sheet in `fold-checker.test.mjs` before the old one goes.
- A new `test/bend-checker.mjs`, also importing nothing from `src/`, works from the format described above. It walks along each bend, measures radius from three neighbouring points, and checks that it turns one way and less than half a circle. It also checks that the kept outline follows the curve, so a wrong flattening cannot pass.
- Both must **fail** spoiled input: a bend 5% too tight, an S, and a bend flattened to its chord.

## What the trial showed
A throwaway version of the bends, the freehand fit and the unchanged checker, outside the repo.

| Question | Result |
|---|---|
| 8. Do even arches stay curves on Easy? | 359 of 360 arches (sine, half ellipse, parabola, with and without hand wobble) were cut, in at most 3 pieces. Worst distance 0.97 mm against 1.5 allowed, and none reported as tidied. The other was refused as a thin strip. |
| 20. Do screen and paper agree? | Yes: within 0.001 mm for 200 Easy, 200 Medium and 60 Hard designs, mostly bends. No strength fault in the independent grid check. |
| 14. Is the radius right? | The formula matches sampling to 4 parts in a million. Pulling the middle dot out never made a bend gentler near the limit, so the dot has one clear stopping place. |
| 3, 5, 6. Diamond, heart, circle | Each made one cut and six whole shapes: the diamond on Easy, the heart on Easy and Hard, the circle on all three. The circle was placed on the crease by hand, so choosing where a loop slides is not yet tried with bends. |

It also found four problems, all handled in step A:
1. **Some accepted cuts were refused on reloading** (15 of 460 designs), because the slit rule looked at chords. It will look at pieces. A hand-made cut must also pass the loading rules before it is accepted, so this cannot return.
2. **A fitted curve can bulge over an edge** (7 strokes). The bend will be shortened at the edge, not refused.
3. **It was slow.** On Hard, 5% of strokes took over 190 ms on this machine and the worst nearly a second. Testing the largest stretch first and stopping at the first allowed one, with chords of 0.02 instead of 0.01, brought that to 61 ms, worst 184. That quicker version left out sliding loops and explaining refusals, so those still have to fit the limit in Gate A. Most of the time is the strength test.
4. **The checker is slow with bends**, hence its grid lookup.

## Files that change in Stage 1

| File | Change |
|---|---|
| `src/bends.js` | **New.** Flatten, tightest radius, stop at the limit, shorten, and fit a drawn line with as few pieces as possible |
| `src/strokes.js` | **New.** Fold a stroke, split it, choose the stretch, slide a loop to a crease. Starts from the trial's `symmetry.js`. |
| `src/draft.js` | **New.** The waiting Line or Curve as plain data: dots, moves, limits, its own steps. No page code, so it is tested without a browser. |
| `src/unfold.js`, `src/print.css` | **Moved** out of `ui.js` and `style.css` without changing what they do |
| `src/menu.js` | **New.** The menu of drawing tools |
| `src/view.js` | **New.** The two views, Turn, and drawing the paper, live line and dots |
| `src/ui.js`, `src/index.html`, `src/style.css` | **Replaced.** Same names, new contents, so no old copy exists beside the new |
| `src/rules.js` | Bends, reach as an option, the new messages, and an exact mode for waiting lines |
| `src/geometry.js` | Only what bends need. `simplifyTo` goes, because the fit replaces it |
| `src/design.js`, `src/state.js`, `src/config.js` | Version 3; Redo; bend radius, reach and wobble numbers |
| `build.mjs` | Exports its bundling step, so the test page below is built the same way. Both are gone since Stage 2 |
| `src/sheet.js`, `src/picture.js` | **Unchanged** |
| `test/` | See "Tests" |
| `CLAUDE.md` | Only if the time for `npm run check` changes |

## Replacing the old screen
The old screen is deleted in the first commit of step B. From then on the repo has one screen, and the build has one output, `dist/paper-snowflake-studio.html`. Stage 1 does not import the sheet, picture or animation, so the bundler leaves them out and the page has no hidden way to reach them.

Those three parts still need a page for their browser tests. `test/bench.html` and `test/bench.js` are a bare **test page**: it loads a design, prints it, plays the opening and saves the picture. It is built into a temporary folder during tests, never into `dist/`. Stage 2 deletes it and points the tests at the real page.

| Tests | What happens |
|---|---|
| `rules`, `shapes`, `fold-checker`, `designs-*` | Kept and extended. Expected words change where the spec changed a message. |
| `print` | Kept. In B, the ones that used the old buttons run on the test page. "The sheet the page prints matches the flake the page shows" is retired in B and comes back in Stage 2; until then `designs` proves the same thing without a browser. |
| `ui`: opening (3) and picture (2) | Kept. Moved in B to `bench.test.mjs`. |
| `ui`: no requests or storage, licences, folder with spaces, leaving asks first (2) | Kept. Moved in B to `page.test.mjs`, on the new screen. |
| `ui`: a simplified cut says so | Retired in A, because an arch is no longer simplified. Criteria 8 and 19 replace it. |
| `ui`: the other nine, about the wedge, tool row, tapping, fold labels, sizes, Start over and waiting for a first cut | Retired in B with the screen. Criteria 2, 10, 17, 18 and 19 replace them now; 28 and 31 in Stage 2. |
| `access`: all | Retired in B. Rewritten in C for criteria 21, 25 and 26. The full mouse-only and touch-only journeys return in Stage 2 (38). |

`ui.test.mjs` is then gone.

## Order of work: Stage 1
All of it stays on the change branch. Nothing merges until Stage 2 is released.

### A. Engine first, no screen
1. **Checkers.** The grid lookup and `bend-checker.mjs`, each shown to fail on spoiled input.
2. **Bends** in `bends.js`, with tests at just under and just over each radius.
3. **Rules and format.** A cut with bends goes through `tryCut`. Version 1 still loads. A bend that is too tight, a `via` of the wrong length or a wrong type is refused with a reason.
4. **Freehand fit.** Joining points are chosen by the same method as today's `simplifyTo`: the fewest pieces that stay within the wobble, or the closest fit if the most allowed are not enough. A straight line wins whenever it is within the wobble.
5. **Strokes.** Fold, split, ignore stretches under half the longest, try the largest first, slide a loop to its middle.
6. **Proof** of 8, 14 and 20: 200 random stroke designs per difficulty, with bends, straight lines and exact Line and Curve cuts, plus the existing 200 with shapes. Each run must include bends at the tightest radius and designs using every cut.

**Gate A.** Criteria 8, 14 (its engine half) and 20 pass, every accepted design reloads, and a stroke on a Hard flake with seven cuts takes at most 75 ms for 95% and 200 ms at worst here. If any fails, stop and report to the change lead before step B.

The old screen keeps working through step A, so `npm run check` stays whole.

**Built differently from the plan above, and why:**
- **The strength test already runs on one section, not the whole flake.** This was the fallback under "If the iPhone still lags". The whole-flake test took up to 250 ms on Hard, over the limit. In a mirrored flake nothing on another section is nearer than the same thing on its own, so one section gives the same answer. The two versions agreed on all of 18,000 random strokes.
- **A hand-made cut is not only checked by the loading rules, it is made by them.** Tidying writes the cut in the format, and one function then reads it, as for a loaded design. So a stored design is always the design that loads.
- **An end within 0.05 mm of a corner of the paper is stored at that corner** (`joinAt`). Before, only the paper was cut there, and the stored line was slightly off it.
- **The designs drawn by hand have their own files**, `test/drawings-*.test.mjs`, so that they run beside the others. `test/drawing.mjs` makes the strokes.
- **Only the messages the engine needs are in `rules.js` so far.** "Most lines used" and "Middle dot at its limit" come with the dots in step B.
- **Two extra refusals for loaded designs:** a bend that is too tight says so with the radius allowed, and "too many corners" now says "lines or bends".

### B. The phone screen
1. Extract the animation and print styles, add the test page, delete the old screen and its tests.
2. Page frame and the two views: paper, small flake, Turn, tinted center, starting line.
3. Freehand: live copies, cut, refusals, messages, hints.
4. Line and Curve: dots, tint, Cancel and Cut.
5. Undo and Redo.
6. Keyboard, dot names, announcements.
7. Screenshots at all three phone sizes, compared with `layout.html`.

**Layout.** The page is as tall as the visible area (`dvh`), and the drawing area takes what the fixed rows leave. Both Turn positions need 100 by 100 mm, so the scale is `min((width - 32) / 100, height / 100)`. At 375 by 548 the drawing area needs 250 pt, leaving 298 for four rows of 44, two message lines and gaps. The small flake and Turn sit in the bottom corners, where a square of about 100 pt is free beside the two panels.

**Any screen size.** Until Stage 2, a computer and an upright tablet get the phone screen, centered. A phone on its side gets the drawing area beside the controls, checked by screenshot; its criterion (37) is in Stage 2.

**One path for every tool.** Freehand calls `strokes.js`. What it proposes, and Line and Curve, send their exact pieces through the same rules in exact mode, where nothing is tidied or moved. The dots' own limits live in `draft.js`.

**Undo.** Cuts are one history with Redo, and New flake starts it afresh. A waiting line has its own steps, used first, so dropping it leaves Redo for cuts alone.

**Built differently from the plan above, and why:**
- **The old screen went in the third commit of step B, not the first**, so that every commit has a page that works.
- **`src/menu.js` is new.** It holds the menu of tools, which takes focus and gives it back.
- **The title stands where the mode switch will be** in Stage 2, so the drawing area is already its final size. The drawing area runs to the sides of the screen, which makes the flake slightly larger than an inset one.
- **The message line has room for three lines**, because the longest message needs them at 360 wide.
- **The key guide sits beside the tool button**, which is empty in Stage 1. Stage 2 has to find it a place when Shapes arrives.
- **In the whole view the flake is a little smaller, and on short screens to the right of the middle**, so the small picture never covers it.
- **A Curve that stands on one crease can be pulled to either side of it.** The folds make both the same, and otherwise the middle dot stuck to the crease when pulled the other way.
- **An unfinished line is dashed in blue with a hint.** It turns red, with a reason, only in a place that cannot be cut. Pressing Cut on an unfinished one gives the reason.
- **If a bend is at its limit and also cannot be cut**, the reason it cannot be cut shows.
- **Arrow keys pressed one after another on a dot are one Undo step**, and small steps can leave an edge although the dot joins it while near.
- **"Saving shows that it is working"** was a test of the old button. It returns with Save picture in Stage 2. The test page checks the picture itself and a picture that cannot be made.

### After QA and review of Stage 1
- **A whole shape across a crease is centered on it.** Drawn 2 mm off, a heart became a tulip, and further off a blob with two points. The change lead changed step 5 and criterion 6 of the spec. `cutStroke` slides the loop on the open flake, then folds and cuts it like any other stroke. The larger half is still the one cut: in pictures it kept hearts recognizable, except ones tilted by 14 degrees or more, whose point splits.
- **The "moved" message has new words**, because the old ones were only true in the middle of a panel. It shows only after a move of more than 3 mm and 8 pt.
- **A dot that is moved nowhere adds no Undo step.** One such step made Undo take back a cut while a line waited. Undo and Redo now go by the number of steps left, not by whether the line looks different.
- **Redo puts a returning line's dots near the middle of the view**, because the view may have turned while the line was gone.
- **Very shaky circles can still come out with a straight side or two.** With 1 mm of wobble on a 24 mm circle, that is about one in seven. Preferring bends in closed loops was tried and dropped: it left most of those as they were, and bent the straight sides of drawn diamonds and squares.
- **Left for later:** while a loop is being drawn, the live copies show it where it is, not where it will be centered. A shape whose middle is more than half its half-width from the crease still gives a double shape, as the spec says.

### Center cuts, and proposing every cut first
Added after the CEO tried Stage 1. Order: engine and proof, Freehand proposals, Flip cut and drawing again, older tests.

**Which piece stays.**
- `split` returns both pieces, and says of each whether it has some of both folds. `divide` in `rules.js` picks: if only one does, it stays. If both do, `falls` is `'center'` or `'outside'`. If neither does, the cut is refused.
- An outline still starts in the middle. With a hole, it starts where the hole meets the point fold, and the hole's sides come last. So unfolding, the sheet, the picture and the opening needed no change.
- In the format, a cut that takes the middle has `falls: 'center'`. Without it the center stays, as in version 1. It is the only value allowed. A loaded cut that says so but does not run from fold to fold is refused. It came with version 2.
- The strength test asks that what is left reaches both folds, instead of holding the center point.

**How it is proven.** The fold checker used to fail any sheet with a hatched center. Now it asks for some paper along both sides of the cone. Hatching without a line, or a line without hatching, still fails. `holes-*.test.mjs` makes 60 designs with a hole for each difficulty. Each is also spoiled five ways: hole 1 mm too large, off the middle, missing, not hatched, or hatched with no line. The grid check starts where the paper is widest if the middle is gone.

**The printed page needed no change.** The tip is hatched in the pattern and in step 5, whose words still fit: "Cut the other solid lines. Shaded parts fall away." Step 4 chops "the wide end along the outer solid line", which cannot be mistaken for the tip.

**Proposing.**
- `cutStroke` is as before. It also returns the tidied cut when that is refused, so any line from edge to edge can wait. The page judges the waiting line with the same exact rules as Line and Curve, and Cut makes that result. A test holds the two answers together over 1,500 strokes.
- `draft.js` now holds one kind of line for all three tools: points, and a middle for each bend, as in the design format. Flip cut's choice is part of the line, so Undo steps through dots, flips and lines drawn again alike.
- Each version of a line remembers its panel, so Undo brings a replaced line back where it was.
- `thin` leaves out crowded dots. The dot being moved goes first until it is let go, so it cannot vanish under the finger.

**Readings of the spec, for the change lead**
1. **C2, "the same line 80 mm out":** a straight line there meets the outside of the paper, not the side creases, so by C3 it trims points and has no Flip cut. I read C2 as a line that meets the creases 80 mm out, which has to curve.
2. **C2, flipped at 80 mm:** the ring left is wider than 4 mm, so both pieces can be cut.
3. **Too near the tip** (under 5 mm) says "That is too small to cut through 12 layers." A middle that stays has to keep outside the old center zone, also when it has a hole, and otherwise gives the center message.
4. **Making a hole larger** needs no opening test either, since scissors cross the whole cone again. (The circle test holds: see below.)
5. **C11 against two ends:** two ends can be under 28 pt apart. The end dot is then left out, as C11 says "never". It comes back when the start dot is moved away.
6. **Criterion 21's 44 pt dots** hold for Line and Curve. Freehand's are 32, as "Drawing it again" says.
7. **A refused stroke while a line waits** shows beside that line, which stays as it was and can still be cut.
8. **A dot that would be off the drawing area or under a button** takes its line to the copy in the middle.
9. Gone with the limit on cuts.

**Found on the way.** A line that turned straight back along itself was accepted, and left a slit with no width that the page showed and paper could not. It is older than this change; new random designs reached it. It now counts as crossing itself.

### After QA and review of the center cuts
- **A loop around the center always starts with the middle falling away.** `cutStroke` returns this as `asked`, and the proposed line keeps it as if chosen with Flip cut, so it also stays while dots are moved. Any stroke that counts as closed and has the center inside is such a loop, also with a gap at its ends.
- **Freehand end dots taken inland become a new stroke.** The page keeps the path from an end dot, and `inland` in `draft.js` measures how far the dot, not the finger, is from an edge. A dot on a crease does not count the crease across from it. Near the center no place in a panel is far from both, so a line across the panels would otherwise never get away. The distance is `leave` in `config.js`: 20 pt, between 5 and 8 mm, a little more than reach.
- **Measured** on 300 random redraws of bites, peaks, hearts, trimmed corners and splitting lines per row, wobbly and with a normally distributed start offset per axis. Before, at 390 by 664, 72% moved a dot at 8 pt and 43% at 14 pt. This mix is harsher than QA's, which had 54% and 25%.

| Screen | Redraws that moved a dot, 8 pt | 14 pt | Slides along an edge taken for a new line |
|---|---|---|---|
| 390 by 664 | 0% | 0.3% | 0.3% |
| 375 by 548 | 2.0% | 1.7% | 0% |
| 360 by 560 | 1.0% | 1.3% | 0% |
| Whole view, 390 by 664 | 2.7% | 3.0% | 2.3% |

  Those left are very shallow lines, and starts that fall on a corner or middle dot.
- **The ring taken by a larger hole passes the circle test.** It was exempt, so a strip of 0.06 mm was accepted. Only the first tip is exempt now.
- **"Tiny middle" has its own message.** A loaded design keeps the old one, because it has nothing to flip.
- **Showing a line in another panel is not a change to it.** Turn, a change of view and Undo now record the panel without a step. Lines are compared but for rounding. Arrow keys that bring a dot back to where they began take their step away again.
- **A dropped redraw puts the panel back**, also when the finger lifts where it began.
- **Accepted:** Redo does not bring back an uncut proposal after undoing past a cut. The proposal's own steps end when it is cut.

### C. Tests for criteria 1 to 21 and 25 to 27
Written with the code in A and B. Step C fills the gaps, runs everything together and gives QA the results.

## Protecting iPhone speed
- **The live line is separate from the paper.** Two stacked drawings: the paper is redrawn only after a cut, Turn or a change of view. While a finger moves, only the top one changes.
- **At most one redraw per screen frame**, however many touch events arrive. The page builds the line's path once and gives it to all 24 copies, 12 in each view. Points closer than 1.5 pt apart are skipped.
- **No blur or shadow filters** on anything that changes, and the paper texture is a plain image.
- **While a dot is dragged**, see "Live preview" under "The difficulty scale".
- **On lifting the finger**, the drawn line stays until the proposal replaces it.
- **Tested with the processor slowed 4 times** in Chromium: redraw within one frame (16 ms) and cut within 300 ms, on an Expert flake with ten cuts. This is a guard against getting slower, not evidence for criterion 23.
- **If the iPhone still lags:** draw the live line on a canvas, which touches one function in `view.js`. The strength test already uses the flake's symmetry, since step A.

**Safari touch.** `touch-action: none` on the drawing area, plus blocked `touchstart`, `touchmove` and `gesturestart` there, because Safari does not always honor the first. Text selection and the long-press menu are off there. The page itself does not scroll or bounce. Pinch zoom still works on the controls, for people who need it.

## Tests
`npm run check` runs all of these. Browser tests open the built file from disk with real touch or pointer events, at 390 by 664 unless stated.

| Criterion | Proof |
|---|---|
| 1, 2 | `draw.test.mjs`: the opening screen; the live copies compared by turning and mirroring, before lifting |
| 3, 4 | `strokes.test.mjs` for the shape; `draw.test.mjs` draws it in both panels and the whole view and compares flakes |
| 5, 6 | `strokes.test.mjs`, including loops started at any point on them; one of each by touch |
| 7 | By touch in the close-up, at each phone size |
| 8 | `strokes.test.mjs`: arches of three kinds with seeded hand wobble, then one by touch |
| 9 | A second touch, a cancelled touch, and a tap |
| 10, 11, 12, 13 | `draft.test.mjs` for the data, `lines.test.mjs` by touch. For 11, the tinted area is compared with the paper that went. |
| 14 | `bend-checker.mjs` on dragged Curves and on every random design |
| 15, 16 | `view.test.mjs`: positions before and after, and the same cut from a waiting line |
| 17, 18 | `state.test.mjs` for the steps, `history.test.mjs` on the page |
| 19 | One case for each Stage 1 message, comparing design, count and Undo before and after |
| 20 | `designs-*.test.mjs` with both checkers and the grid check |
| 21 | `layout.test.mjs` at three sizes, with the longest message, a waiting line and the scale at "12 cuts" |
| C1 to C7, C9, C11 to C13 | `propose.test.mjs` and `draw.test.mjs` by touch, C7 also by keyboard; `center.test.mjs`, `draft.test.mjs` and `strokes.test.mjs` for the engine |
| C8 | `holes-*.test.mjs` with both checkers and the grid check |
| C10 | `fold-checker.test.mjs`, and `print.test.mjs` on the printed file, its step words and drawings |
| 25, 26 | `access.test.mjs`: keyboard only, visible focus, names, announcements, contrast, reduced motion |
| 27 | Press every enabled control in every state and require a visible change; no words from the list of later features |
| 22, 23, 24 | **Unconfirmed** until the CEO tries it on an iPhone. Chromium is the only browser here. |

## Stage 2, first slice: Unfold, Print and Save picture
The CEO tried Stage 1 and asked to go on. This slice covers criteria 27, 31 to 33, what can be tested here of 34, and 39 and 41 for these two screens. Shapes, Surprise and the computer layout come later and do not appear.

**Screens.** Unfold and Print lie over the drawing screen, which stays laid out underneath but cannot be used. So Keep designing returns to the same view, Turn and tool with nothing to restore.

| File | Change |
|---|---|
| `src/screens.js` | **New.** Opens and closes the two screens: focus, what is out of reach, and Back |
| `src/print.js` | **New.** `openPrint()` opens the print window and says whether it seems to have opened |
| `src/download.js` | **New.** `download(blob, name)`, taken out of `picture.js`. It is the only place a file is offered |
| `src/finish.js` | **New.** What the two screens do |
| `src/sheet.js` | `sheetSvg(outline, { steps })`. Without steps, the six steps are left out and nothing else |
| `src/ui.js`, `src/index.html`, `src/style.css`, `src/view.js`, `src/rules.js`, `build.mjs` | Unfold in the action row, New flake, the two screens, the messages, the print styles |

**Unfold.** The button fills the action row while no line waits. With no cuts it is dashed, and pressing it says "Make a cut first." The four buttons come when the opening ends. A tap within 0.3 seconds of a button appearing is ignored, because it is the second half of a double tap on the button that was there before: Cut, then Unfold, then New flake.

**Print.** Both pictures are the real sheet, drawn as pictures of the page. The browser's own Print command also gives the sheet, from any screen.

**When nothing happens.** A browser announces a print with `beforeprint`, and a blocked one never does. If none comes within 1.5 seconds, the page says "The print window did not open. Try Print in your browser's own menu." If it comes late, the message goes. A browser gives no sign of a blocked download, so the page never says that a picture was saved. It only says when the picture could not be made or offered.

**Back.** Each open screen has one step in the browser's history, added by the tap that opens it, because Chrome skips steps added without one. Closing a screen by button takes its step away. If history does not work, as it may not in a frame, the buttons still do. The tool menu gets the same with the Shapes sheet.

**Tests**
- `test/sheets.json` holds 19 designs with the fingerprint of the sheet each had before this change. The sheet with steps must still match. Pattern only must be that sheet with the steps taken out.
- Every design in the proof of criterion 20, and new ones that mix shapes with hand-drawn cuts, also has its fold and cut marks compared between the versions.
- `finish.test.mjs`: 31, 34, 41 and the messages, on the real page. `print.test.mjs`, `layout.test.mjs` and `access.test.mjs` cover the new screens.
- The test page goes. Printing tests put their sheet into the real page. One test draws its cuts by touch and folds what the page itself prints, in both versions.

**Built differently, and why**
- **`#paper` always holds the sheet by the time anything prints**, because `beforeprint` fills it. So the browser's own Print works from the drawing screen too, as it did in the first version.
- **The two pictures are a choice, moved between with the arrow keys**, and the switch does the same. Pressing the one already chosen does nothing, as with any such choice.
- **The message for a blocked print is not in the spec's table.** The spec did not foresee one.
- **Undo and Redo keys do nothing while a screen is open**, although the spec says "anywhere on the page". They would change a design that is out of sight, or no longer the one shown.
- **"Letter paper, one page" in the layout** became "One page, on Letter or A4 paper", since both work.
- **`picture.js` changed in one place**: its last lines moved to `download.js`. The picture is the same.
- **The opening** needed no change for a center hole. Its test stops the clock and compares the paper with one twelfth, a quarter, half and the whole of the flake, and checks that the hole is open from the first moment.

### After QA and review of the first slice
- **One press, one print or picture.** Another press is ignored while the first is under way and for 0.6 seconds after. Opening the screen again starts afresh: a late failure from before does not show there, and a new press counts.
- **Save uses the flake as it was when pressed**, and waits for `download()`, which may return a promise. A rejected one shows "The picture could not be saved. Try again."
- **The message about a blocked print goes at the next choice**, not only at the next Print.
- **New flake drops a taken-back line**, which kept Redo enabled.
- **If the browser has not gone back within a second, the page stops waiting**, so Back still closes the screens opened after that.
- **Accepted, no change:** the browser's own Print works on an uncut flake. After a reload with a screen open, Back needs one extra press. The wording of the blocked print message stays.

## The difficulty scale
Removes the selector and adds the scale: spec sections "One set of paper limits" and "The difficulty scale", criteria 18, 20 and S1 to S13. It comes before Shapes.

**Removed, with their tests**
- `DIFFICULTIES`, `maxCuts`, level names, and the "all cuts are used" message with every check for it (`tryCut`, `cutStroke`, `firstFit`, `full()` in the page).
- `atDifficulty`, `relevel`, `chooseLevel`, the level button and its menu, and the Keep/Start question with `ask` in `menu.js`.
- `difficulty` in a design, and the level argument of `newDesign`, `start` and `message`.

**Config.** `LIMITS` is one flat object with the old Hard numbers. `SCORE` holds the points, bands, tightness steps and "too small to see" sizes.

**Format 3** is `{ version: 3, cuts }`. Versions 1 and 2 load by the same path, and `difficulty` is not read, even if it is missing or unknown. The new limits are never stricter than an old one, so every old design still loads. In a trial, 380 random Easy and Medium designs all loaded as the same flake.

**`src/score.js`** is new and pure. `score(outline)` gives `{ points, label, fill, cuts }`. It never sees the list of cuts.
1. **Cut lines** are the unbroken runs of `cut` edges.
2. **Lines and curves.** The outline holds bends as short chords, with no mark of where they came from. A joint is part of a curve if it turns at most 25 degrees and its chords lie within 0.2 mm of a smooth curve. Otherwise it is a break. A curve also ends where it starts to turn the other way by more than 8 degrees, or meets a long straight chord. The 0.2 is needed for the Heart, which is drawn in coarse steps.
3. **Tiny pieces** under 1 mm go, shortest first. Then pieces that carry on from each other are joined: lines by the 5 degree and 0.5 mm rule, curves if they turn the same way with no corner. Corners are counted last, between what is left.
4. **Tightness**
   - *Opening:* the distance between a cut line's ends, or none from crease to crease.
   - *Bend:* chords of one bend are equal steps along a quadratic, so three neighbors give its exact radius, also where a later cut shortened the last chord. Elsewhere, as in the Heart, it is chord length divided by turn.
   - *Strip:* the bridge test in `rules.js`, exported as `holds(outline, mm)` and asked at 8 mm, and at 6 only if that fails. So the scale and the limit cannot disagree about what a strip is.

A throwaway version gave: line 3, petal 4, diamond 5, House 7, Tree 13, Heart 6 at all three heights with no lines. The radius was exact on 1,057 whole bends and 819 shortened ones.

**Live preview.** On the ten longest outlines of 80 random flakes (51 to 76 points), judging a moved dot in full, with all three strip tests and the score, took 2.2 ms (median), 3.9 (95%) and 4.4 (worst) here. So the strength test now runs on every frame while a dot moves, and `strength: false` goes. A line then turns dashed at once, and the scale never shows a cut that would be refused. Nothing is scored while a Freehand stroke is being drawn. **Gate:** with the processor slowed 4 times, 95% of steps on an Expert flake with ten cuts and a frilly edge take under 50 ms. If not, the strength test and the scale wait for a pause of 100 ms, and the scale keeps its last state until then.

**Page.** `src/scale.js` draws the bar from the current score and, if the cut can be made, the score after it.
- It replaces the level button and "Cuts: 1 of 3". The bar is hidden from screen readers, and a sentence that is not a live region stands beside it. The existing `announce` speaks it after Cut, Undo, Redo and New flake.
- Solid is a plain fill, added is striped with an outline, removed is hollow with a dashed outline. The current label is bold and underlined.
- `finish.js` shows the same label and count.

**Tests**
- `score.test.mjs`: S1 to S7. S3 makes 50 outlines again in another order and in split cuts. `scale.test.mjs`: S8 to S13 by touch, with S11 making twelve cuts. Sixteen separate cuts fit in a trial.
- `support.mjs`, `designs.mjs` and `browser.mjs` lose their level argument and `LEVELS`. `rules`, `shapes`, `print`, `sheet` and `strokes` lose their loops over levels. The old Easy and Medium limit tests go; the Hard ones stay as the only ones.
- `sheets.json` stays version 2, so it also proves that old designs of all three levels load and print the same page. New cases cover version 1, version 3 and cutting on after loading.
- **Random proofs:** 420 drawn designs (criterion 20), 120 with a hole (C8), 120 with shapes and 40 mixed. The `-easy`, `-medium` and `-hard` files become numbered parts with their own seeds, so they still run side by side.
- **Expert needs its own generator.** Of 100 designs from today's stroke generator, none was Expert. Many small strokes, which overlap into frilly edges, made 56 of 60 Expert. The 420 mix both kinds, and the test fails if any label has fewer than 40, or if none has more than eight cuts.

**Run time, as planned.** Designs fall from about 1,500 to 700, but all are now of the slow kind: the 200 Hard ones with shapes took 100 seconds alone, against 59 for Easy. Frilly ones also take 0.4 seconds each to generate. I expect `npm run check` to stay near three minutes, but have not measured it. Above four, split the files further; never prove fewer. **Measured in three groups:** 144, 282 and 164 seconds, which makes about six to eight minutes for `npm run check` on four cores. Files are already split; what is left is the cost of Expert flakes and of the browser tests. Proving fewer designs is the change lead's choice, so nothing was cut.

**Order.** Config, rules and format, with the test support; `score.js` and its tests; random proofs; page and removal of the selector; full check and screenshots at all phone sizes.

### As built, and where it differs
- **The gate passed**, so there is no 100 ms pause. On a processor slowed 4 times, moving a dot on an Expert flake of 16 strokes and 11 separate cuts took 24 ms in 95% of steps and 26 at worst. With 25 strokes, which run together into 10 separate cuts, it took 29 and 32. Every one of the 115 steps was a cut that can be made, which is the slowest kind.
- **The current label is a dark pill**, as in the layout, not bold and underlined. It stands out more in gray.
- **`score` also returns** its points before tightness and its lines and corners, and `placeOf(points)` is exported, for the tests.
- **Bends are measured inside one bend only.** The kink where two bends meet is a joint, not a tight radius. A chord over 3 mm that is over 3 times as long as its neighbors is a straight line. On 4,910 freehand cuts this never gave another tightness step than the true radii.
- **Freehand over a waiting line** shows the scale of the flake as it is while the finger is down, and the new cut's when it lifts.
- **The count is no longer a live region**, or it would be spoken twice.
- **Your snowflake** has slightly less space around its title and the new line, so that the flake is still at least 85% of the screen width at 375 by 548.
- **An 18 mm Heart gets 6 points for its tight bends**, 12 in all, and stays Easy. Larger ones get none.
- **After QA and review:**
  - The minimum of 16 is asked of the strip and the opening alone. A tight bend adds its 6 and no more.
  - Each cut line is read in both directions and the simpler reading counts, so the way round the outline makes no difference. A joint tighter than 2 mm is a corner beside a very short line, not a bend.
  - Two short lines are never a curve, and coarse steps, as in the Heart, are one only if at least four joints in a row look smooth. Of 3,000 random straight-only cuts, 4 now differ from a count by hand, by 1 point. Before, 161 did, by up to 3.
  - A redraw that is refused judges the waiting line again. Cut, Cancel, Flip cut and a change of tool pressed by key during a drag first put the dot back.
- **Tests.** Each drawn part must hold at least 14 of each label, which makes 40 over the three parts. The frilly generator has two kinds, one that keeps its cuts apart. The gap measure in `fold-checker.mjs` was rewritten in plain numbers, with the same answers, because Expert flakes made it slow. The page's Expert flake is a row of twelve teeth, then random strokes.
- **Run time is longer than expected.** See the end of "Run time".

**Risks**
- **Curve or line is a judgment on short pieces.** Five or more short straight lines that follow an even curve score as a curve. In a trial of chains made to look round, 5% differed from a count by hand, by up to 5 points. Dragging a dot across that threshold makes the scale jump by as much, or by 6 where a bend becomes tight. Accepted.
- **A tiny nick in a curve** can split it in two, which adds 2 points. Accepted.
- **The last 2 mm or so of a tight bend may be missed.** If a later cut leaves only two or three short lines of a bend, its true radius cannot be told from them, so its tightness may count as less. `randomDrawing(169)` keeps 2.2 mm of a 3 mm bend and is read as 4.9 mm. Accepted.
- With no limit on cuts, a very long outline could slow every step. The gate covers ten cuts, and the tests report the time at 25.

## Shapes on the phone screen
Status: approved by change lead on 2026-12-27 and built. Covers spec "Shapes (Stage 2)", criterion 28, the Design half of 29 (its Surprise half waits for Surprise), and what Shapes touches in 27, 36 to 39 and 41. The engine, design format and printed sheet do not change.

**The sheet** takes the place of the tool row and action row, so the drawing area shrinks by itself and the scale and message line stay. It is about 170 pt tall in three rows: "Shapes" and Close; House, Tree and Heart with pictures; Smaller, Bigger and Cut it out. By arithmetic the close-up is then about 1.8 pt per mm at 375 by 548 and 3 at 390 by 664, against 2.5 and 3.4 without the sheet. Undo, Redo, Turn and the small flake keep working.

| File | Change |
|---|---|
| `src/placing.js` | **New**, no page code. A waiting shape is a cut in the design format: `place`, `dragTo`, `slide`, `otherCrease`, `resize` |
| `src/rules.js` | `firstFit(design, shape, height, first = 'point')` tries that crease first. `shapeLine` is exported |
| `src/screens.js` | A sheet may leave the page behind it usable. A menu may use it too |
| `src/menu.js` | Opens and closes through `screens.js`, so Back closes the tool menu |
| `src/ui.js`, `src/index.html`, `src/style.css` | The Shapes button beside Draw, the sheet, drag and keys |

**Behavior**
- **Opening** chooses nothing. A waiting line stays until a shape is chosen, which drops it. Until then its dots are hidden, and a drag on the flake does nothing.
- **Choosing** uses 24 mm, or the last height used, at the first fit on the centered crease, then the other. If there is none, "There is no room left…" shows. Smaller, Bigger, Undo and Redo then look again.
- **Dragging.** The shape goes to the crease nearest the finger. It keeps its distance along the crease if taken by the shape, and otherwise comes to the finger, also on a tap. It changes crease only when the other is nearer by 2 mm, so it does not flicker. An interrupted drag goes back. All twelve copies are drawn from the one line, as for any waiting line.
- **Judging.** `tryCut` runs on every frame, as for dots. So the tint, dashes, reason and scale preview come from the same `verdict`, and Cut it out makes exactly that cut.
- **Smaller and Bigger** keep the shape's middle in place, and are unavailable at 18 and 30.
- **Undo and Redo** step through cuts while a shape waits, and the shape is judged again. Moving a shape is not a step. The "no room" message tells people to undo a cut, so Undo has to work here.
- **Cut it out** cuts, closes the sheet and puts focus on the flake. When unavailable, it repeats the reason. **Close**, Escape and Back cut nothing. The drawing tool is as it was.
- **Double taps** are ignored on the sheet's buttons and on Shapes, by the rule Unfold already uses.

**Keys and screen reader.** With the flake focused: Up and Down slide 1 mm, or 5 with Shift; Left and Right change crease; + and - resize; Enter cuts. The shapes are one choice, moved between with the arrow keys, as on the Print screen. Choosing, resizing and changing crease are announced, such as "House, 24 mm, on a fold line to a point". The key guide loses its place to the Shapes button. It moves to the hint's place, in words for a line or a shape, and a message covers it.

**For the six sets later.** Buttons are made from `SHAPES`, and the row of shapes is the only part that would grow. Nothing else is prepared. At 375 by 548 there is no height left for a second row, so that change will need a row that scrolls sideways or a set picker in the title row.

**Tests**
- `placing.test.mjs`: first fit on each crease, also when only the other has room; dragging, limits, resizing, and nothing fitting.
- `shape-sheet.test.mjs`, by touch: criterion 28 at all five phone sizes, in both Turn positions and the whole view; each shape on both creases at each height gives the same flake as `tryCut`; tint equals what goes; interrupted drag; Undo with a shape waiting; Close, Escape and Back; all messages for shapes; double taps.
- `scale.test.mjs`: S8 to S10 with a shape. The speed gate also drags a shape on the Expert flake: 95% of steps under 50 ms on a processor slowed 4 times.
- `finish.test.mjs` (41): Back closes the sheet and the tool menu, also after each was closed by button. `page.test.mjs`: the same inside a frame.
- `layout` and `access`: 21, 26 and 27 on the sheet, the key guide with its longest words, and a shape by keyboard alone. The list of later features loses Shapes, not Surprise or the sets.

**Order.** `placing.js` and `firstFit`; `screens.js` and the menu; sheet, drag and keys; full check and screenshots at all phone sizes and on a phone on its side.

**Risks**
- **The close-up is small above the sheet on short phones.** An 18 mm shape is about 33 pt tall there. It can be dragged from anywhere, so no one has to hit it. Only a real phone shows whether that feels right.
- **The menu's Back step** could disturb the tested steps of Unfold and Print, so it goes in on its own, with their tests run first.
- **`firstFit` when nothing fits** was the feared delay. On five flakes filled with shapes it took 17 ms at worst here. It is not measured on a frilly Expert flake; the speed test will include one.

**For the change lead**
1. **The spec has no hints for shapes.** I propose "Choose a shape", then "Drag it along a fold line, then tap Cut it out". Pressing Cut it out with nothing chosen repeats the first.
2. **The key guide is covered while a message shows**, although the spec says it shows whenever the flake has focus. I recommend accepting this, since there is no other free place at 360 wide.

**Decided by the change lead:** both hints, and the key guide giving way to a message. Both are in the spec.

### As built, and where it differs
- **The sheet is 157 pt tall**, so the close-up is larger than planned: about 3.2 pt per mm at 390 by 664, 2.1 at 375 by 548 and 2.2 at 360 by 560.
- **`placing.js` has no `place`**, because `firstFit` does that alone. It has `grip`, which finds the way from the finger to the shape's middle, and `heightFrom`, the next height on offer.
- **A shape changes crease when its middle, not the finger, is nearer the other one.** Otherwise a shape held by its side would jump as soon as it was touched. If the finger is not on the shape, the two are the same.
- **A shape stops at the center and at the outside of the paper.** It cannot be dragged off its crease.
- **Smaller and Bigger are also unavailable until a shape is chosen.**
- **The reason for a waiting line is hidden** while the sheet is open with nothing chosen, because its dots cannot be used then.
- **Shapes ignores a tap within 0.3 seconds of a cut**, because the double tap rule counts from when Unfold comes back.
- **The sheet's id is `shape-sheet`.** As `sheet`, its styles also applied to the printed page, which has that id, and the test of criterion 33 caught it. That test now also checks that no id is used twice.
- **Tests.** The dragging speed is measured on an Expert flake with one place spared for the shape, because on the other Expert flakes none fits.
- **Speed**, on a processor slowed 4 times: 95% of steps while dragging took under 29 ms, 36 at worst. Choosing a shape took 102 ms at worst, also when nothing fits.

### After QA and review
- **A new height may slide the shape** (`resizeToFit` in `placing.js`), because growing a freshly placed one took it into the strip at the outside. It tries places 0.5 mm apart, nearest first.
- **Accepted: `firstFit` and `resizeToFit` miss gaps narrower than their 0.5 mm steps.** The page may then say there is no room, or leave the shape dashed, although it fits in one exact place. Finer steps would make choosing slower for very little.
- **Enter and Escape do not repeat.** Held down, each counts once. A second Enter within 0.3 seconds of a cut, or Escape within 0.3 seconds of closing a screen, is taken as a double tap unless another key came between.
- **A shape too near the center has a code of its own, `shape-centre`**, also for a loaded design. What can be cut has not changed.
- **When Undo makes room, the shape that appears is announced** after the scale.

### After trying the page
- **A shape prefers a roomy place** (`isRoomy` and `bestOf` in `rules.js`), because a first House went as far out as the limits allow, left a 4 mm strip, and was rated Medium. Only the paper round the shape counts, so this also works on a flake that is already tight elsewhere. What can be cut has not changed. The search is slowest when nothing fits, which takes as long as before.

## Surprise on the phone screen
Status: approved by change lead on 2026-12-28 and built. Covers spec "Surprise (Stage 2)", the mode switch in the top row, criteria 29 and 30, and what Surprise touches in 27, 28, 31 and 36 to 41. Rules, scale, design format and printed sheet do not change.

**Mode switch.** Design and Surprise are one choice of two, like the Print versions: arrow keys move it, and each half is at least 44 pt high. At 360 wide, Undo and Redo leave about 236 pt, not enough for the switch and the title. So the title is no longer shown. It stays as the page's heading for screen readers and as the tab's name. Pressing the mode already chosen does nothing.

**Switching**
- Drops a waiting line, or a waiting shape and its sheet, closed by the usual path so that Back stays right. Focus stays on the switch. Cuts, scale, count, Undo, Redo and the drawing tool stay.
- Design comes back in the view and Turn position it was left in. The change is instant, with no turning, and is announced: "Surprise. The flake stays hidden until you unfold it."

**The triangle** is a third view in `view.js`: the kept outline drawn once, upright, center at the bottom, as large as fits. It has the center tint, the starting line, dashed folds, and solid cut edges and outside. A center hole shows as a missing tip. Turn and the small flake go; the "?" is a plain drawing that touches pass through.

**Drawing on it**
- **A stroke is not folded.** Outside the triangle there is no paper, but today's `cutStroke` would fold that part back in. In a trial, a bite drawn from well outside the fold became a different, much larger cut. `cutStroke` gets `{ flat: true }`: places are taken as they are, always in panel 0, and a loop across a fold is not centered. In the same trial, 500 random bites that stay on the paper gave the same cut both ways, and a loop in the middle, a loop round the tip and a line right across all worked.
- **Dots, shapes and the scissors point are held on the triangle** by one function that brings a place just inside the two folds. Then `draft.js` and `placing.js` need no change. The path of a new stroke is not held.
- A first shape tries the right fold, then the left. When announced it is "on the right fold line" or "on the left fold line", since there are no points to name.

**Nothing gives the flake away before Unfold**

| Where | In Surprise |
|---|---|
| Copies | The page draws 12 copies of the line and tint. Only one is filled |
| Small flake | Its paper and line are emptied, not only hidden |
| Screen reader | The drawing area is "Folded triangle". Dots, messages and the scale's sentence describe only the cutting |
| Unfold and Print screens | Out of reach until Unfold. On closing, the pictures of the flake and pages are emptied, in both modes |
| The browser's own Print | `#paper` holds one line, "Unfold your snowflake first, then print it." It is put there on entering Surprise and on closing Your snowflake, not only at `beforeprint`, which may not come. While Your snowflake is open it holds the sheet |

After **Keep designing** the flake is hidden again. **New flake** stays in Surprise.

**Hints.** "No peeking until you unfold" replaces the ready hint of every tool. Once something is being drawn or waits, the usual hints show.

| File | Change |
|---|---|
| `src/view.js` | The triangle view, one copy of the ink, emptying the small flake |
| `src/strokes.js` | `flat` |
| `src/finish.js` | Empties its pictures; the line for the browser's Print |
| `src/ui.js`, `src/index.html`, `src/style.css` | Switch, "?", holding places on the triangle, hints and names |

**For the computer layout later.** The switch moves into the side panel as it is. The triangle drawing serves "Folded, it looks like this", and Surprise there is this same view in a larger area. The wording for a mouse is left to that slice.

**Tests**
- `surprise.test.mjs`, by touch. **29:** each tool and shape cuts the triangle; bites that start outside the paper; a hole, Flip cut and a bite on the hole; every message for lines and shapes that can occur; tint equals what goes. **30:** the same cuts in either mode give the same flake within 0.5 mm; switching with cuts, a waiting line, a waiting shape, an unfinished line and in the whole and turned views.
- **No peeking**, checked after each step, also after Unfold and Keep designing and after Undo: no path or picture in the document reaches beyond the triangle or holds the flake, the accessibility tree has no flake wording, and the page printed by the browser holds only the line of text. The check must fail in Design.
- `strokes.test.mjs`: `flat` against folding for strokes on the paper. `layout`, `access`, `finish` and `scale`: all phone sizes and a phone on its side, keys alone, contrast, Back, Keep designing, New flake. The list of later features loses "Surprise", and the title is no longer expected on screen.

**Order.** `flat` and its tests; the triangle view; switch and dropping; hiding and print; keys and names; full check and screenshots.

**Risks**
- **A new way to show the flake could be added later and forgotten here.** The no-peeking check reads the whole document, not a list of places.
- **Near the tip the triangle is narrower than a finger.** Reach is up to 6 mm, so both ends of a short line there may join the same fold. The same is true in Design, but there the finger can use the next panel. Only a real phone shows how it feels.
- **The dots of a small cut crowd** in one panel, as in Design. The existing thinning covers it.

**For the change lead**
1. **The title leaves the screen.** The layout shows none. I recommend this.
2. **The line for the browser's Print is not in the spec.** I recommend it over a blank page.
3. **"Your line crossed a fold, so one part was cut…" is untrue on the triangle**, where a stroke can only leave the paper and come back. I propose "Your line left the paper, so one part was cut. Move the dots or draw it again if it is not what you wanted." It needs a row in the spec's table.
4. **The hint replaces "Drag from a fold line to start"** for Line and Curve too. The starting line still shows how to begin on an uncut triangle. I read the spec this way.

**Decided by the change lead:** all four as recommended. The wording is in the spec.

### As built, and where it differs
- **The mode is kept in `view.js`** (`view.folded`) and nowhere else. `ui.js` and `finish.js` ask it.
- **Places are held by `view.hold`**, which uses `betweenFolds` in `geometry.js` and leaves them alone in Design. It holds them a hair inside the fold, not on it, so that they are always in panel 0. A line there still counts as meeting the fold.
- **Each picture of the flake has its own clip.** They shared one, so in Surprise the finished flake lost most of its folds and grain. A screenshot showed it, and `surprise.test.mjs` now checks it.
- **`#paper` never holds an old flake.** It is filled on switching mode, when Your snowflake has opened or closes, and when the browser says that it is about to print. In Design, a cut, Undo, Redo or New flake empties it, because making the page each time would hold up the next stroke. So in a browser that never says it is printing, its own Print gives a blank page after a cut, not the flake before it. The Print screen always works.
- **The page to print is made after the opening animation**, not during it, where it cost the first frames.
- **Any press of a button ends the last message**, also one from a screen reader, which sends no touch or key first.
- **Arrow keys with Alt, Ctrl or Cmd are left to the browser** on every choice, and holding one down changes the mode once.
- **A snip too near the center has a code and message of its own**, `near-tip`. What can be cut has not changed.
- **The scissors point starts on the right fold after switching**, 60 mm out, because the middle of the triangle is not on an edge. Back in Design it starts on the crease to a point.
- **Switching to Design is announced too**: "Design. The flake is in view again."
- **Folds are the sides of the triangle**, so the paper's edge hides half of each dash. They are drawn twice as wide to look the same.

## The computer screen, and closing Stage 2
Status: approved by change lead on 2026-12-28 and built. Covers spec "Computer (Stage 2)", criteria 36, 37, 38, what a computer adds to 39, and 40. Rules, scale, design format and printed sheet do not change.

**When.** From 1000 by 600 pt upward, also with a finger, so a tablet on its side gets it. One media query decides, read by both the styles and the code. Everything smaller keeps the phone screen.

**Layout.** The flake takes the left. The panel on the right is 280 pt wide, from top to bottom:

| Row | Design | Surprise |
|---|---|---|
| Mode switch | same | same |
| Scale | same | same |
| "1 cut", Undo, Redo | same | same |
| Freehand, Line, Curve, all in view | same | same |
| "Shapes": House, Tree, Heart, then Smaller and Bigger | same | same |
| "Folded, it looks like this", with the triangle, in the space left | shown | empty |
| Bottom row, nothing waiting | Unfold, Print | Unfold |
| Bottom row, a line waits | Cancel, Flip cut if it splits, Cut | same |
| Bottom row, a shape waits | Cancel, Cut it out | same |

The layout's four level names are the scale. Its set names, "+", "Center" and "Ideas" are left out, because they belong to later changes.

- **The message line stays under the flake**, as the spec says, 54 pt high. By arithmetic the flake is then about 3.2 pt per mm at 1280 by 720, 3.5 at 1024 by 768 and 2.6 at 1000 by 600, against 3.4 for the close-up at 390 by 664. The panel needs about 390 pt, so at 600 high some 200 are left for the triangle.
- **It is one page, not two.** The same elements are placed by a grid, as for a phone on its side. Only the row of three tools, the triangle and Print are new, and they are hidden on a phone.

**Behavior**
- **The flake** is the whole view, upright, with Turn and the small flake gone. The phone's view and Turn position are kept for when the window gets smaller.
- **Shapes** need no sheet. Choosing one makes it wait, and drops a waiting line. Cancel, Escape, Cut it out and choosing a drawing tool end it. None of these is a step for Back.
- **Changing size** across the limit, as when a tablet is turned, keeps a waiting line or shape. A shape's sheet opens or closes with it. A stroke in progress is dropped, as today.
- **Print** opens the Print screen straight from the drawing, and Close, Escape and Back return there. With no cuts it says "Make a cut first." It is not in the page's reach in Surprise.
- **The triangle** shows the flake as cut, without the waiting line. It is a picture only, hidden from screen readers, and is emptied in Surprise.
- **Surprise** is today's triangle in a larger area, with the "?" in its corner.

**Words for a mouse.** The last thing used decides: after a mouse, "tap" is "click" and "Lift your finger" is "Let go". Before any use, the browser says whether there is a mouse. This follows the hand, not the size of the window, so a tablet keeps "tap". One function changes the hints. No message in the table has these words.

| File | Change |
|---|---|
| `src/view.js` | Whole view without a small flake; the picture of the triangle |
| `src/ui.js` | Row of tools, shapes without a sheet, changing size, words for a mouse |
| `src/finish.js` | Print opens from either screen |
| `src/index.html`, `src/style.css` | The new elements and the grid |

**Tests**
- `computer.test.mjs`, by mouse. **36** at 1280 by 720, 1024 by 768 and 1000 by 600: everything fits in every state, with every message and the key guide; no Turn; the same stroke in all twelve panels gives the same flake within 0.5 mm. Also each tool and shape, Flip cut, Escape and Back, Print from the drawing, and changing size with a line and with a shape waiting.
- **37:** `layout.test.mjs` at 768 by 1024 and 844 by 340 in every state, with strokes that must not scroll the page. Its 1280 by 720 checks move to the new file.
- **38:** one journey, from first cut through shape, Surprise, Unfold, Print and Save, run by keys, by mouse and by touch, on a computer and on a phone.
- **39:** 21, 26 and 27 on the computer screen: sizes, contrast, names, no dead button, no later feature. No peeking (29) also runs there, since the triangle and Print are new places to give the flake away. The speed gate runs there once.

**Closing Stage 2**
1. **Criterion 40.** A first search of `src/` and `test/` found no style, export or words of the old screen. It is done again at the end, by hand and with a test that the built page has no Start over, no level control and no unused style. Then `npm run check` in full.
2. **Spec 001's criteria** in the spec's last table: go through each and name the test that proves it. Those already covered are 2, 4 to 12, 20, 21 and 25 to 27. Left are 18 and 19, which are the journey above, and 24. Only Chromium runs here, so Safari, Firefox and Edge are reported as unconfirmed.
3. **For people:** 13 to 16 of spec 001 and 35 need paper. 22 to 24, 34 and the phone half of 41 need an iPhone and an Android phone.
4. **README** gets three lines: what the product does now, how to build it, and which file to open. `docs/roadmap.md` and `docs/context.md` still speak of choosing a difficulty. They belong to the PM, so I would send the PM the lines to change.

**Order.** Words for a mouse; grid and whole view; tools and shapes in the panel; triangle and Print; changing size; journeys; the search, README, full check and screenshots.

**Risks**
- **Shapes with and without a sheet** is the one real change in `ui.js`. The waiting shape and the open sheet are one thing today and have to be parted. The tests of the phone's sheet run first and must pass unchanged.
- **A long message at 1000 by 600** has about 700 pt and two lines. By count of letters it fits. The test decides.
- **On a tablet on its side** a finger draws on the whole flake, where a panel is narrow. The spec chose this by size. Only a real tablet shows how it feels.
- **In Surprise the triangle is about twice as large** as on a phone, so wobble and reach are at their least in mm. Freehand is then followed more closely, which criterion 30 now allows for.

**For the change lead**
1. **Cut it out sits in the bottom row** with Cancel, where Cut is for a line, not beside Smaller and Bigger as on the phone. I recommend this: the button that cuts is always in one place.
2. **Tab goes to the mode switch, Undo and Redo first, then the flake, then the tools**, as on the phone, although the flake is on the left. I recommend this over moving elements when the size changes, which would lose the focus.
3. **"?" on a computer.** The spec puts it where the small flake was, and a computer has none. I recommend keeping it in the corner, so that Surprise looks the same everywhere.

**Decided by the change lead:** all three as recommended. The PM has been told about `docs/roadmap.md` and `docs/context.md`.

### As built, and where it differs
- **The media query is only in `ui.js`**, which puts the class `computer` on the page for the styles. So there is one copy of the limit, not two that must agree.
- **Printing changes the size the browser reports**, so a page printed with a shape waiting would have switched screens behind the print window. The size is ignored while printing, and looked at again when that ends.
- **`#cut` reads "Cut it out" while a shape waits.** There is no second button in the bottom row to keep in step.
- **While a shape waits no drawing tool is marked as chosen**, so pressing the one used last also goes back to drawing.
- **The key guide for a shape ends in "Escape drops it"**, because there is no sheet to close.
- **The new row of tools answers at once after a cut**, without the wait against double taps, because nothing appears there.
- **Two faults on a phone on its side**, both there before, which the new test of 37 found at 844 by 340. The longest messages ran over the tool buttons, so there the line under the flake now grows. The drawing area does not move. The tool menu ran off the bottom, so it now moves up as far as it must. Nothing else on the phone changed: 153 screenshots at nine sizes, before and after, differ only in that menu.
- **The journeys (38) are in `journey.test.mjs`.** Each also checks that nothing is requested or stored.
- **Speed on the computer screen**, at 1280 by 720 with the processor slowed 4 times and an Expert flake with ten cuts: 95% of frames within 8 ms, lifting at most 105 ms, cutting 29.
- **`toData` and `fromData` in `design.js` are only called by tests today.** The page neither saves nor loads a design. They stay because spec 001's criterion 27 asks for the format.

### After the last QA and review
- **On a computer the screen was printed over the pattern**, because the computer layout's `display` outranked the rule that hides the screen. That rule now outranks everything. `computer.test.mjs` checks every screen at three sizes, and that a computer's PDF is the same as a phone's, on Letter and A4.
- **Focus** goes to the flake when a screen closes and the button that opened it is gone, as when the window has shrunk.
- **The tests of speed** are now in `test/speed.mjs`, which `npm run check` runs last and by itself. Each closes its page, because an open page with a slowed processor stays busy and had doubled the times of the tests after it. No limit was changed.

### Criterion 40
`page.test.mjs` checks the page for words and controls of the old screen, and `src/` for styles, elements and exports that nothing uses. It found none from the old screen. A search by hand of `src/`, `test/` and `build.mjs` found "difficulty" only where old designs are loaded and tested.

### Spec 001's criteria that still apply

| | Proof |
|---|---|
| 2 | `shapes.test.mjs`, and `shape-sheet.test.mjs` on the page |
| 4 | `draw`, `lines`, `propose`, `shape-sheet`, `surprise`, `finish` |
| 5 | `center.test.mjs`, `propose.test.mjs` (C1, C2) |
| 6 | `history.test.mjs`; New flake in `finish.test.mjs` |
| 7, 8, 9 | `designs-*`, `drawings-*`, `holes-*`, with `fold-checker.test.mjs` for the checker itself |
| 10 | `finish.test.mjs` (34) |
| 11, 12 | `print.test.mjs`, `sheet.test.mjs` |
| 18, 19 | `journey.test.mjs`, on a phone and a computer |
| 20, 21 | `access.test.mjs`, `scale.test.mjs` |
| 25 | `page.test.mjs`, `journey.test.mjs` |
| 26 | `finish.test.mjs` (31) |
| 27 | `rules.test.mjs`, `bends.test.mjs`, `center.test.mjs` |
| 13 to 16 | Unconfirmed: need paper |
| 24 | Unconfirmed but for Chromium: Safari, Firefox and Edge, on phones and computers |

## Order of work: Stage 2, in outline
Items 3, 4 and 5 and the difficulty scale are detailed above, and the test page is gone. The rest is detailed when its turn comes.
1. Shapes sheet: see "Shapes on the phone screen".
2. Mode switch and Surprise: see "Surprise on the phone screen".
3. Unfold screen on `unfold.js`, then New flake.
4. Print screen. `sheet.js` gains "pattern only", which leaves out the steps and nothing else. The page with steps must be identical to today's, compared as text for saved designs.
5. Save picture, unchanged.
6. Computer layout and the wording for a mouse: see "The computer screen, and closing Stage 2", which also has the details of 7 and 8.
7. Search for anything left of the old screen (40).
8. Criteria 28 to 33 and 36 to 40, plus spec 001's that still apply. 34 and 35 need an iPhone and paper.

## Android
Added after the CEO asked about it, during Stage 1. The code has no iPhone-only parts, so Stage 1 needs only two more sizes in `test/screen.mjs`. In Stage 2, Back closing an open screen (41) is new work. Only Chromium runs here, which is close to Chrome on Android but does not show its Back gesture, print window or downloads.

## Risks
- **Drawing may not feel right under a real finger.** Nothing here can show that. Reach, wobble and dot sizes are single numbers in `config.js`, so tuning after the trial is quick.
- **Safari differs from Chromium** in touch, visible height and speed. The CEO's trial is the first real check. It runs inside a frame, so record that with the results.
- **The strength test is most of the wait.** Many bends make it slower. Gate A measured it, and it now runs on one section.
- **The bend radii are estimates** until criterion 35 is tried on paper.
- **In the whole view the wobble allowance reaches its 1.5 mm limit**, so small curves are followed more loosely than in the close-up. The trial heart was reported as tidied there. It is within the spec; watch for it.
- **The tests get slower.** See "Run time" under "The difficulty scale".
- **Deleting the old screen early** leaves no fallback on the branch. `main` still has version one.

## Decisions
- **A closed loop has no start.** Where it begins, or a small overlap at its ends, makes no difference. Otherwise a heart begun inside a panel would lose the part where the finger started. This fills a gap in spec step 2.
- **A waiting line that runs close beside an edge** says "The line meets an edge part way. Move a dot." Spec 001 refuses it as a slit, and the message table has no line for that.
- **A new Curve lying along a crease** shows its hint, "Pull the middle dot to bend it", instead of a refusal, until the middle dot is first moved. Cut stays unavailable, and pressing it says the shape is too small.
- **"Allowed stretch that removes the most paper"** is ranked by the drawn stretches, before tidying. It lets the slow test stop at the first that passes.
- **Criterion 7 is tested in the close-up.** See below.

## Spec points for the change lead
1. **Criterion 7 cannot be met in the whole view.** There, 14 pt is about 7 to 11 mm depending on the phone, more than the spec's own 6 mm limit on reach. In the close-up it is at most 5.6 mm, which joins. I read the criterion as the close-up. No change is needed if you agree.
2. **Two gaps filled above:** the slit message and the unbent Curve.
3. Nothing else in Stage 1 was found to be impossible. Criteria 22 to 24 cannot be proven here.

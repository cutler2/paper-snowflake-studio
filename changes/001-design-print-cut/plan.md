# Plan: Design, print and cut a snowflake

Status: approved by change lead on 2026-12-26

## Approach
Plain JavaScript modules, no framework. A small build inlines everything into `dist/paper-snowflake-studio.html`, which opens by double-click with no server or network.

One idea keeps the geometry small. The kept wedge is always **one simple outline**, and every cut, free or shape, is **one polyline from edge to edge**. Cutting splits the outline at two points and keeps the part with the centre. No polygon clipping is needed to cut, unfold or print.

| Dependency | Use | Why |
|---|---|---|
| `clipper-lib` 6.4.2 (Boost licence, no dependencies) | Runtime, inlined. Shrinks outlines for the bridge and circle tests only. | Offsetting with holes and rounded corners is where hand-written geometry goes wrong. Works in integers. |
| `esbuild` (pinned) | Build only | Browsers block module files loaded from disk, so they must be bundled into one script. |
| Playwright, Chromium, `pdftocairo`, `pdfinfo` | Tests only | Already installed here, so not added to `package.json`. |

## Files that change

| File | Purpose |
|---|---|
| `package.json`, `package-lock.json`, `.gitignore`, `build.mjs` | Scripts, pinned versions, single-file build. `dist/` is not committed. |
| `src/config.js` | Every difficulty number, paper size and shape outline |
| `src/geometry.js` | Split, snap, simplify, crossing tests, unfold to closed outlines |
| `src/rules.js` | `tryCut(design, line)`: returns a new design or a refusal with its message and problem spot |
| `src/design.js` | Design as plain data: write out, load through the rules |
| `src/state.js` | Design and undo history as unchanging snapshots |
| `src/sheet.js`, `src/picture.js` | Printed page as SVG in mm; PNG drawn on a canvas |
| `src/ui.js`, `src/index.html`, `src/style.css` | Wedge input (pointer and keyboard), flake, Unfold view, messages, print styles |
| `test/fold-checker.mjs` | Independent fold-and-cut checker. Imports nothing from `src/` and does not use `clipper-lib`. |
| `test/raster.mjs` | Second opinion on the difficulty limits, by counting grid squares |
| `test/designs.mjs`, `test/support.mjs`, `test/browser.mjs` | The random-design proof, its seeded designs, and helpers that drive Chromium and read PDFs back |
| `licenses/` | Full licence texts of the code built into the page, and where they came from |
| `test/shapes.test.mjs` | Criterion 2, against silhouettes written out in the test |
| `test/*.test.mjs` | Unit, random-design and browser tests, run by Node's built-in runner |
| `CLAUDE.md` | Adds `npm run check` under Commands |

## Geometry

- **Outline edges carry a label:** point edge, valley edge, trim or cut. Labels survive splitting, so the code never guesses from coordinates whether an edge is a fold.
- **Unfolding:** the non-fold stretches of the outline are copied 12 times by rotation and mirror, then joined end to end where they meet on a fold. This gives exact closed outlines with no seams. Screen, print and picture all use them.
- **Bridge test:** shrink those outlines by half the bridge width with rounded joins. Accept only if:
  1. exactly one piece is left, and it contains the centre;
  2. no opening has broken through to another opening or the outside (the number of holes is unchanged; see Spec problem 1);
  3. every point of the flake is within 10 of what is left.

  The problem spot is the lost area nearest the new cut.
- **Small pieces:** the circle test shrinks the removed piece by half the circle and checks that something is left.
- **Degenerate cuts:** points closer than 0.05 merge. Points running along an edge at the start or end of a line are dropped. A line that touches an edge ends there. Two cuts meeting at one fold point are refused as a zero-width bridge. A line that removes nothing is refused as too small.
- **Floating point:** outlines stay in double-precision mm. Cut ends are placed on the edge by calculation, never by comparison. Tolerances live in one place: 1e-6 for "on an edge", 0.001 for joining, 0.01 on limits. Clipper works on integers at 1/10,000 mm, and leftovers under 0.01 mm² are ignored. If unfolding ever fails to close, the cut is refused and the design is unchanged.

## Order of work
1. Scaffold, build, `npm run check`, config.
2. `fold-checker.mjs`, proved on hand-made sheets. It must also **fail** broken ones: a section not mirrored, a line moved by 1 mm, two fold letters swapped, one face unprinted.
3. Geometry and rules, each with its tests, including bridges just under and just over each limit.
4. Printed sheet, then the full checker run. **Stop here if the sheet and flake disagree**; the interface depends on this.
5. Interface: wedge and flake, shapes, free cut, messages, undo, difficulty.
6. Unfold view, picture, print button, leave-page prompt.
7. Keyboard, touch, screen reader, layout sizes, contrast.
8. Full check, screenshots, sample PDFs for the demo, `CLAUDE.md`.

## How it is proven (tests and checks)
`npm run check` builds, then runs everything below. Browser tests open the built file from disk (`file://`).

**The checker** reads the sheet's SVG. It takes the lettered fold lines, the cut lines and the hatched area, and is told the paper: Letter or A4. It folds that whole rectangle as flat faces in printed order, tracking position, layer order and which side is out, and expects 12 faces. It removes everything outside the outer cut line, and the hatched area seen on the top face, from all 12 layers and unfolds. It then compares outlines in both directions, at points every 0.25 mm. In a smaller sample it reads the same lines from the actual PDF through `pdftocairo -svg`.

It also compares the cut lines on the folded top face with the design's own wedge outline. The sheet and the screen flake both come from `unfold()`, so comparing only those two would miss a mistake in it.

| Criterion | Proof |
|---|---|
| 1, 3, 4, 5, 6 | Browser tests with real pointer input. One test per message, comparing design and count before and after. |
| 2 | All 48 combinations of shape, height, edge and difficulty: six copies, each mirror-symmetrical and matching a silhouette written out in the test |
| 7, 8 | Checker on every one of those, and on at least 200 seeded random designs per difficulty, mixing shapes and free cuts. The run must include designs using every allowed cut. A failure prints its seed. |
| 9 | Separate raster check: distance map on a 0.25 mm grid, then a flood fill from the centre. The grid is accurate to about 0.35, so exact limits are covered by the just-under and just-over tests in step 3. |
| 10 | Download the PNG. Check its size, compare its edge with the on-screen outline within 0.5, and allow only paper and background colours, and blends of the two. |
| 11 | PDFs on Letter and A4: page count, flake size and centre, and bounds of all ink, with browser headers both on and off |
| 12 | Six drawings and captions present, all greys. QA judges whether it is understandable. |
| 18, 19 | Full task run by keyboard only, mouse only and touch only |
| 20, 21 | Computed contrast, focus ring on every control, live-region text. No real screen reader is available here, so criterion 21 is only partly proven. |
| 22, 23 | Overlap, clipping and scrolling checks at each size, with screenshots |
| 24 | Chromium only here. Safari, Firefox and Edge are reported **unconfirmed**. |
| 25 | Network log, cookies and storage after a full run |
| 26 | Animation time, final outline, reduced motion, and state after returning |
| 13 to 17 | **Unconfirmed.** Needs real paper. |

## Arithmetic checked
*This is the first round, for a flake of radius 90 in a 180 square. See "The new fold" for the current sheet.*

From a throwaway prototype outside the repo, using draft shapes and the bridge test with rule 2 above.

- **Each shape fits at every offered height, on both edges, at every difficulty.** Tightest case, Easy at height 30: the base can sit from 25 to 50.5 along the point edge and from 25 to 39.5 along the valley edge.
- **Several fit.** A house, a tree and a heart fit together on one Easy flake at height 24, and at 18 on Medium and Hard.
- **All allowed cuts are reachable:** 3, 5 and 8 in random trials. On Hard, 4 of 60 random trials reached 8, and shapes alone never passed 6 in an earlier run, so 8 needs mostly small free cuts.
- **The print layout fits.** Six columns of 24 drawings with 9 pt captions take 60. With the 180 square that is 240, against 253 available on Letter and 271 on A4. Width is 180 against 184 on A4.
- **The square holds the hexagon** with a point on each end of the diagonal. The fold letters fit in the hatched band, but beside the second fold's line rather than on it, where only 3 is left.
- **Printed side out works.** Both faces of the first triangle are printed, so both outer faces stay printed after any later fold.

## Spec problems
All five recommendations are accepted, and `spec.md` is updated.

1. **The bridge test misses some thin strips. Accepted.** It only asks whether the flake stays in one piece. A house whose tip is 0.4 from the trim passes on Easy, where the limit is 8, because the paper either side still holds. That strip would tear. **Recommended:** add to the bridge test, "and no cut-out may break through to another or to the outside". The fit results above already include this.
2. **"Largest circle" does not say radius or diameter.** It must be diameter: a radius of 6 cannot fit in a house 9.6 wide. **Recommended:** say "diameter".
3. **A drag that starts outside the paper is not covered.** It is the natural scissors gesture. **Recommended:** the cut starts where the line first enters the paper.
4. **Browser headers can print inside the 13 margin.** Chrome adds the date and title by default. A page margin of zero with the spacing built into the layout removed them in Chromium. Safari and Firefox are untested. No spec change needed.
5. **Criterion 24 cannot be met by tests here.** Only Chromium is installed. **Recommended:** report the others as unconfirmed, like the paper criteria.

## Decisions
- **Heart replaces Boat**, because the product is about personal flakes. The boat was only a draft outline, so the heart's fit must be re-checked, with the same arithmetic, before the interface is built.
- **The design format** (criterion 27) lives in `src/design.js`: write out, load and check through `tryCut`. It has no interface in this version. Tests load every random design again and compare flakes, and load designs that break each limit.
- "Opening" is the straight distance between a cut's two ends, which also covers cuts that run from one edge to another.
- A sliver's 10 is measured from the shrunken shape, as the spec's wording says.
- The printed cut lines are the final outline only. Earlier cuts swallowed by later ones are not printed, so there is less to cut.
- The "Tidied your cut" message appears when the made cut differs from the drawn line by more than 1. Otherwise ordinary hand wobble would trigger it on nearly every drag.
- The hatched area is a drawn light grey fill with lines on top, so it prints even when a browser's "background graphics" setting is off.
- Refusals are checked in a fixed order: no cuts left, edge or shape position, crosses itself, centre, too small, bridge.

## Changes made while building
- **Shapes are offered from the outside of the flake inwards**, point edge first, not from the centre outwards. Both are "the first place it fits", but on Easy a house, a tree and a heart taken in that order only all fit this way. Other orders may need a shape to be moved. The heart passes the same fit check as the draft shapes.
- **A loaded design is not quietly simplified.** By hand, a line with too many corners is straightened. In a loaded design it is refused, as is a shape height the difficulty does not offer. These two reasons have their own messages, which cannot appear on screen in this version.
- **The straight lines nearest the drawn line are chosen**, instead of dropping corners until few enough are left, which turned a drawn arch into a triangle.
- **A thin tip's leftover is counted down to 0.0001 mm²**, not 0.01, because the larger value let a tip stick out about 0.05 too far.
- **Small additions:** a "Cancel line" button, so a tapped line can be dropped without a keyboard, and "fold" labels on the wedge.
- **The PDF sample puts random designs straight into the print area of the page**, because the interface has no way to load a design.

### After QA
- **Step 2's drawing now turns the pattern with the square.** It was 15 degrees out. The fold checker had only looked at the square, so it now also follows the paper stage by stage, and every step drawing must match its stage by turning alone: layers, top layer, fold letters and pattern.
- **The checker reads letters A, B and C** instead of fold numbers, as the spec now says.
- **"Tidied" compares the cut with the drawn line only where that was on the paper.** Snapping an end within 4 does not count, as the spec now says. A crossing drawn after the line has left the paper is ignored too. Simulated drags that wander up to 0.5 mm never trigger the message; a round arch on Easy does, because three straight lines cannot follow it.
- **Grey hatching in the drawings only means "falls away".** A part that moves has no fill, only its fold line and arrow.
- **The "fold" labels sit beside the longest uncut stretch of each fold**, and go when less than 8 mm is left outside the centre.

## The new fold
The CEO chose a different fold on 2026-12-26, so the square, and everything above that describes it, is replaced by this.

**Where the folds fall.** The flake's points lie at 90, 30, -30, -90, -150 and 150 degrees from the page's horizontal, and the valleys half way between.

| Line | Direction | Wedge edge on it |
|---|---|---|
| A | 0, the horizontal centre line | valley, both ends |
| B | 90, the vertical centre line | point, both ends |
| C, shallow pair | 30 and 150 | point |
| C, steep pair | 60 and 120 | valley |

**Which part faces out.** Fold A leaves print on both faces, and no later fold can turn both outer faces blank, so cut lines always show on both sides. *Which* quadrant faces out depends on the way fold B goes:

| Fold A | Fold B | Outer faces of the quarters |
|---|---|---|
| top half goes behind | right half goes behind | bottom left in front, bottom right at the back |
| top half goes behind | one half comes over the front | top left and top right |

So the captions name a direction, and the steps sit where that direction leaves them:

1. **Fold A, top half behind.** The bottom half stays in front, upright. Step 2 is there.
2. **Fold B, right half behind.** The bottom left quadrant stays in front, still upright. Step 3 is there.
3. **Fold C, top third over the front, then the right third over it.** The front of the cone is now the bottom right quadrant from line B to the steep line C. Step 4, the chop, is there. The back of the cone is the same quadrant beyond that line, with step 5.
4. Steps 1 and 6 and the notes are in the top half. They are hidden while folded and not needed then. The part chopped off opens into a frame, so step 6 can be read again.

This puts step 1 at the top left of the page and steps 2 to 5 in order from left to right along the bottom. The mirror of it, with the *bottom* half going behind, would put step 1 at the foot of the page.

**What is known to be weak.** Someone who folds B over the front instead of behind sees steps 1 and 6 outside, not step 3. The captions say which step should stay in front, so the mistake shows at once and is undone by turning that fold over. Step 4 says "Cut off the wide end", not "the top", because the cone is held with its point up at that moment.

The checker works all this out from its own folding: each step's box must lie on the face the person is looking at, and upright.

**Checked again at 100**, with the millimetre limits unchanged: every shape still fits at every offered height, on both edges, at every difficulty, and random designs reach 3, 5 and 8 cuts on Easy, Medium and Hard. The tests fail if either stops being true.

**It fits at 100.** Each corner outside the flake has about 4,700 mm² inside the margins that suit both papers (184 by 253), split about evenly by the steep line C. No step is printed across a fold that it has to survive.

**The page is centred by the browser**, so one layout serves both papers. The drawings are of a Letter sheet. On A4 their outline is up to 9 mm out at full size, about 1 mm as drawn. Folds, order and pattern are the same.

**The order of chop and cut.** The outer cut line is chopped along first, even where a cut has bitten into it. Cut lines are still only the final outline.

## Fixes after review
- **A line may run along an edge before or after it cuts.** That part cuts nothing and is skipped at either end.
- **Loading is strict.** By hand, a line is tidied and may snap by 4. In a loaded design, a cut that would be made more than 0.5 from how it is written is refused, naming the cut and the reason. Each cut is rebuilt from the fields the format names, types are checked, and nothing makes it throw.
- **The proof was tested by breaking `unfold()`** in a copy of the code: once with every cut 5% smaller, once without the cuts on the valley edge. Both made the design tests of all three difficulties fail. The tests also spoil every design's own sheet in those two ways and require it to be noticed.
- **The built page carries the full Boost and JSBN licences**, in a comment at the top.
- **Known limit:** keyboard cutting does not speak the position of the scissors point, so someone who cannot see the screen can place shapes but not aim a free cut.

## Fixes after the second QA and review
- **Slits.** A line that starts or ends within 1 mm of an edge for more than 2 mm loses that stretch by hand, and is refused with its own reason when loaded. The numbers are `SLIT_WIDTH` and `SLIT_LENGTH`. A line's own corners decide this, so one that leaves the edge at a shallow angle without turning is kept. A shallow start that then turns within 1 mm of the edge counts as a slit.
- **Reaching the edge.** An end that stops short goes on straight to the edge instead of hopping sideways, unless that is more than 5 times the gap. Then it hops, and if the hop would use up a line that a corner needs, the hop gives way. Loaded designs still go to the nearest place, within 0.5.
- **Landscape.** `@page { size: portrait }` turns the page and keeps the paper. The print area is now placed against the page itself, not by `vh`, and nothing is hidden. If a browser ignores `size`, the pattern shrinks to fit, still inside the margins, with type below 9 pt.
- **Steps 4 and 5.** Step 5 cannot move off the wide end, because all the clean paper is chopped off, so step 4 sends people to read it first and step 5 also says how to finish. Step 3's words moved up 0.7, because the page's bottom edge clipped the tails of the letters.
- **Licences sit after the charset line,** because browsers only look for it in the first 1024 bytes.

## Risks
- **Real paper may disagree with the numbers.** They sit in `src/config.js`, so changing one is a single edit and a re-run.
- **Twelve layers have thickness,** so real cuts drift outwards between layers. The checker assumes flat paper and cannot show this.
- **Safari and Firefox printing** may treat page margins differently and push to a second page. The layout now fills the 13 margin on Letter exactly, so there is nothing to spare and it needs a check on a real device.
- **The checker could share a mistake with the app.** It is written first, from the spec, shares no code, and must fail the broken sheets.

## Left for later
Found by QA on fa0f81d and accepted by the change lead. None breaks an acceptance criterion.
- A shaky line about 1 to 1.2 mm from an edge can still leave a thin strip. Undo recovers it. Tune `SLIT_WIDTH` after the paper trial.
- When a cut across the cone replaces the trim, step 4's scissors still point at the old place. The line and words are right.
- The message for a failed picture save is hidden in the Unfold view.
- Step 5 is printed on the part that step 4 cuts off. Watch for this in the paper trial.

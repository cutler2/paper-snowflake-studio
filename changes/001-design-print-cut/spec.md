# Spec: Design, print and cut a snowflake

Status: approved by change lead on 2026-12-26, with the answers under Concerns

All sizes are in millimetres on the printed paper at 100% scale, on screen as well as in print.

## User flow
One page, one screen, no sign-in.

1. The page opens on **Easy** with an uncut folded wedge and, beside it, the unfolded flake. A line says: "Cut the folded paper. Watch it unfold."
2. Choose Easy, Medium or Hard.
3. Make cuts with **Free cut** or a **House, Tree or Heart**. The flake updates after every cut. **Undo** steps back.
4. **Unfold** opens the finished flake large, so everyone can admire it. **Back to cutting** returns.
5. **Print** gives one page with the pattern and the folding steps.
6. **Save picture** saves the finished flake as a PNG.

## Behaviour and visual direction

### The paper
The CEO chose the folding method on 2026-12-26: start from a whole Letter sheet, fold to quarters, fold the centre corner in thirds, chop off the top. There is no square to cut out first.

- The flake is a hexagon centred on the sheet, 100 from centre to point, with two of its points on the sheet's long centre line. US Letter is the main size. The same layout also works centred on A4.
- The folded cone is a 30 degree wedge and 12 layers:
  - **Point edge**: a fold, 100 long, which becomes the flake's six points.
  - **Valley edge**: a fold, 87 long, between the points.
  - **Trim**: a straight 50 cut that chops off the top. It is always present, already made on screen, and not counted as one of the person's cuts.

### Fold sequence
Every fold runs through the centre dot, on printed dashed lines lettered A to C, so they are not confused with the step numbers. People fold on the printed lines, because a printer rarely centres a page perfectly and the paper edges may not meet.

1. **Fold A:** printed side **out**, fold the sheet in half on line A, the short way across (top edge to bottom edge).
2. **Fold B:** fold in half again on line B, printed side still out. This makes quarters, with the centre dot at a corner.
3. **Fold C:** fold that corner in thirds on the two lines C: one outer third over, then the other on top, to make a narrow cone.
4. Read step 5, which is on the back of the cone, on the part about to go. Then chop off the wide end along the outer solid line.
5. Cut along the other solid lines through all layers. The shaded parts fall away, in any order. Then unfold gently: the blank side is the good side. If the chop was the only cut, the step says there are no more lines to cut.
6. Unfold gently. The blank side is the good side. This step is hidden inside while folded, so step 5 says it too.

The cut lines are printed in all 12 sections, mirrored at each fold line. With the printed side out at fold A, both outer faces always show the cut lines, whichever way later folds go.

### Difficulty

| | Easy | Medium | Hard |
|---|---|---|---|
| Cuts, besides the trim | up to 3 | up to 5 | up to 8 |
| Straight lines in one free cut | up to 3 | up to 5 | up to 8 |
| Opening where a cut meets the edge, at least | 10 | 7 | 5 |
| Largest circle that fits in the removed piece, diameter at least | 6 | 4 | 3 |
| Narrowest bridge in the unfolded flake | 8 | 6 | 4 |
| Uncut zone around the centre (radius) | 20 | 15 | 10 |
| Shape heights offered | 24, 30 | 18, 24, 30 | 18, 24, 30 |

- **Bridge test:** shrink the unfolded flake inward on all sides by half the bridge width. What is left must be one piece containing the centre, and no cut-out may break through to another cut-out or to the outside. A thinner sliver may stick out from it by at most 10.
- The uncut zone is marked on the wedge. "Cuts used: 1 of 3" is always visible.
- Changing difficulty with cuts made starts a fresh wedge. Undo brings the old design and difficulty back.

### Design format
A design is plain data: a format version, a difficulty and an ordered list of cuts, each a free line or a named shape with its edge, position and height. Loading one runs every cut through the same rules as a cut made by hand, so a design that breaks its difficulty is refused with the same reasons. Nothing on screen loads or saves this format yet. It is there so that the AI change can use it.

### What a cut does
- A cut is a line from one edge of the remaining paper to an edge, including edges made by earlier cuts. It divides the wedge in two. **The part holding the centre stays. The other part falls away at once**, on the wedge and the flake.
- Because the kept wedge is always one part that includes the centre, the unfolded flake is always one piece.
- No interior holes. Snipping off the centre is refused.

**Free cut.** Either drag a line (one that starts outside the paper begins where it first enters), or tap an edge, tap each corner, then tap an edge to finish. The two ends snap to an edge within 4: the last stretch goes on straight to the edge, or hops to the nearest place if that is too far, and neither uses up one of the lines allowed. Where the line starts or ends by running within 1 of an edge for more than 2, that stretch counts as running along the edge and is dropped, because it would leave a slit too thin for scissors. A loaded design with such a slit is refused with that reason. A dragged line becomes straight lines, within the limit for the difficulty. If a line leaves the paper, the cut ends where it first leaves.

**Shapes.** Each is half a silhouette with its centre line on a fold edge, upright towards the outside of the flake. It unfolds into six whole shapes.
- Choosing one shows a preview on the wedge and on the flake, at the first place it fits. Drag or tap along either fold edge to move it. **Smaller** and **Bigger** step through the heights. **Cut it out** makes the cut, and **Cancel** drops it.
- Half-widths are 40% of the height for the house and tree, and 50% for the heart.
- A shape must lie wholly on remaining paper with its centre line on an uncut stretch of fold.

**Unfold** replaces the wedge and flake with the flake alone, as large as fits, opening from the folded wedge in at most 2 seconds. With reduced motion set on the device, it appears at once. Escape or **Back to cutting** returns with the design unchanged. Print and Save picture work from both views.

**Undo** goes back one step at a time to the uncut wedge. **Start over** clears the design and can itself be undone.

### Messages
Messages appear next to the wedge, stay until the next action, and are announced to screen readers. A refused cut changes nothing and uses no cut. The problem spot is outlined on the wedge.

| Case | Message |
|---|---|
| Does not reach an edge | "Scissors have to start and finish at an edge. Take the line to an edge." |
| Enters the centre zone | "That would cut into the centre, which holds the flake together. Stay outside the marked area." |
| Bridge too thin | "That leaves a strip too thin to survive. Leave more paper here." |
| Opening or piece too small | "That is too small to cut through 12 layers. Make it bigger." |
| Line crosses itself | "The line crosses itself. Try a simpler one." |
| Shape is off the paper or fold | "A shape needs uncut fold behind it. Slide it along." |
| Shape fits nowhere | "There is no room left for this shape. Try a smaller one, or undo a cut." |
| No cuts left | "All 3 cuts are used. Undo one to change it." |
| Adjusted: the cut made differs by more than 1 from the part of the line drawn on the paper. Snapping an end to an edge within 4 does not count. Anything drawn after the line leaves the paper is ignored without a message | Cut is made: "Tidied your cut so scissors can follow it. Undo if it is not what you wanted." |

### Printed page
- One page, black and grey only, with nothing closer than 13 to the paper edge on Letter or A4.
- The whole sheet is the paper, so the steps are printed on the parts that get chopped off, around the flake. There are six steps, each a small drawing with a short caption in type of at least 9 pt. It also says "Print at 100%, on one side", "Fold on the lines, then cut" and "12 layers are thick: a grown-up may need to help cut".
- The step for folding in thirds is printed where it still faces the person after the sheet is in quarters. Fold B's step faces them after fold A.
- In the middle: the flake, with centre dot, dashed fold lines across the sheet, solid cut lines, and light hatching on the pieces to cut out of the flake. The area outside the flake is not hatched, so the steps stay readable. Fold letters sit outside the flake, so they are cut off.
- The page asks for portrait on whichever paper is chosen. A browser that prints landscape all the same gets the whole pattern, smaller.
- If a printer shrinks the page, folding and cutting still work, only smaller.

### Picture
`snowflake.png`, 2000 by 2000 pixels: the flake on a plain pale blue background, with no fold lines, text or logo. The button says "Saving…" until the picture is ready, and ignores further presses until then. If it fails, a message says so.

Unfold, Print and Save picture are unavailable until there is one cut, with "Make a cut first" shown beside them.

### Privacy
After the page loads it makes no network requests. It stores nothing. Leaving or reloading with cuts made triggers the browser's own "leave page?" prompt.

### Keyboard
All controls are reachable by Tab, with a visible focus ring. With the wedge focused:

| | Free cut | Shape |
|---|---|---|
| Arrows | Move the scissors point 1, or 5 with Shift | Up and Down slide it; Left and Right change edge |
| Enter | Add a point; on an edge, start or finish | Cut it out |
| + and - | | Bigger, smaller |
| Escape | Cancel the line | Cancel the shape |

Ctrl+Z or Cmd+Z undoes anywhere on the page. A short key guide is visible when the wedge has focus.

### Look and layout
- White paper with a faint texture on a pale, cool background, and plain type. No cartoon graphics or ads. Nothing beyond this for now.
- Landscape: wedge and flake side by side. Portrait: wedge above flake. Touch targets are at least 44 by 44 pixels.
- Phone: everything is readable by scrolling down. Designing comfortably there is not a goal.

## Acceptance criteria
**[Paper]** means only a person with a printer, paper and scissors can confirm it.

**Designing**
1. A cut can be made with each of the four tools (Free cut, House, Tree, Heart), and wedge and flake both update without another action.
2. Each shape, on each fold edge, unfolds into six whole, symmetrical shapes.
3. At each difficulty, the cut after the last allowed one is refused with the "No cuts left" message.
4. Each case in the Messages table can be triggered and shows its message. For refusals, design and cut count are unchanged.
5. A free cut from the point edge to the valley edge keeps the centre side and removes the rest from both views.
6. After three cuts, three Undos return to the uncut wedge. One Undo restores the design after Start over, and after a change of difficulty.

**Matches paper**

7. For every shape at every offered height on both edges, and at least 200 random accepted designs per difficulty: take the cut and fold lines from the print output, fold them mathematically in the printed order, remove everything outside the trim and every hatched part through all 12 layers, and unfold. The result matches the on-screen flake with no outline more than 0.5 apart. The checker does not reuse the app's own unfolding code.
8. In the same designs, the 12 printed sections coincide when folded, within 0.5, and both outer faces of the folded wedge carry the cut lines.
9. Every design in 7 is one piece containing the centre and meets every limit for its difficulty.
10. The saved picture shows the same outline as the on-screen flake, is 2000 by 2000 pixels, and has no fold lines or text.

**Printing**

11. Printing to PDF on Letter and on A4 gives exactly one page each. The flake measures 200 from point to point, within 1, its centre is within 1 of the centre of the page, and nothing is within 13 of the page edge.
12. The page shows all six steps, each with drawing and caption, and is understandable in black and white.
13. **[Paper]** On a real printer at default settings, nothing is cut off and all lines and captions are readable.
14. **[Paper]** After folding a whole Letter sheet by its own steps, without needing a hidden step again, the cut lines are visible on the outside of the wedge.
15. **[Paper]** Someone who has never made one, given only the page and a printer, ends up holding an easy flake in one piece without help.
16. **[Paper]** An adult and child complete an easy flake together with ordinary scissors.
17. **[Paper]** One medium and one hard flake, each using every allowed cut, can be cut with ordinary scissors, unfold without tearing, and look like the screen.

**Access and devices**

18. With the keyboard alone, a person can choose a difficulty, make a free cut with a corner in it, place, move, resize and cut a shape, cancel, undo, start over, unfold, return, print and save.
19. The same tasks, apart from the key shortcuts, work with mouse alone and with touch alone.
20. Focus is always visible. Text contrast is at least 4.5:1. Wedge outline, cut lines, controls and focus ring are at least 3:1. No message relies on colour alone.
21. Messages and the cut count are announced by a screen reader.
22. At 1280 by 720 and 1024 by 768, wedge, flake and all controls are visible without scrolling. At 768 by 1024 nothing overlaps or scrolls sideways.
23. At 360 by 640 the page opens with no sideways scrolling, overlap or clipped text.
24. It works in current Chrome, Safari, Firefox and Edge. Any browser not tested is reported as unconfirmed.

**Privacy**

25. From page load to saved picture, the browser's network log shows only the page's own files loading, and nothing after that. Cookies and site storage stay empty.

**Unfolding**

26. Unfold plays the opening in at most 2 seconds and ends on the same outline as the live flake. With reduced motion set, there is no animation. Going back leaves the design, cut count and undo history unchanged.

**Design format**

27. Any accepted design, written out as plain data and loaded again, gives the same flake. A design that breaks its difficulty's limits is refused, naming the cut and the reason.

## Concerns
Decided by the change lead.

1. **The [Paper] criteria and difficulty numbers need real paper.** Keep the numbers in one place. Report criteria 13 to 17 as unconfirmed, not passed, and ask the CEO to cut one easy and one hard flake as part of the release.
2. **The live flake alone left out the approved "unfold it on screen" step.** The live flake stays, and an Unfold view is added (criterion 26).
3. **Three shapes are few for a personal flake.** Accepted. Add more once these cut well on paper.
4. **The centre can never be snipped.** Accepted, because it keeps the one-piece rule simple.
5. **Closing the page loses the design.** Accepted, with the leave-page prompt.
6. **Easy still means 12 layers.** Accepted. Easy relies on few, large cuts and the note about grown-up help.

# Spec: Draw directly on the snowflake

Status: approved by change lead on 2026-12-27, with the answers under Concerns

**mm** means millimeters on the printed paper at 100% scale. **pt** means points on the screen (CSS pixels), where a fingertip covers about 44. A **panel** is one of the flake's twelve triangles. A **crease** is a fold line between two panels: a *point crease* runs to a point of the flake, a *side crease* runs between two points. An **edge** is anywhere scissors can start: a crease, the outside of the flake, or the side of an earlier cut.

Phones means iPhones in Safari and Android phones in Chrome, as equal targets. Neither has its own version: one screen adapts to the size it is given.

The approved `layout.html` decides where things go. This spec decides how they behave. Where spec 001 is not mentioned, it still holds.

## Two stages
- **Stage 1: the phone close-up.** Freehand, Line, Curve, live mirroring, Turn, the small flake, Undo and Redo, cut count, difficulty. The CEO tries it on an iPhone before Stage 2 is built.
- **Stage 2: the rest.** Shapes, Surprise, the computer layout, Unfold, Print, Save picture, and removal of the old screen.

Nothing merges to `main` between the stages. The Stage 1 page shows only what works: no Shapes, Surprise, Unfold or Print buttons, and no way into the old screen. In either stage, Center, Ideas, Keep the shape, the shape sets and the "+" boxes do not appear in any form.

## User flow
1. The page opens in **Design** on Easy, close up on the top point. A dashed line shows how to start. The whole flake sits in the corner.
2. Draw. The line appears in all twelve panels as the finger moves. Lifting it proposes a cut, tinted so you see what will fall away. Adjust it, or draw it again, then tap **Cut**.
3. **Turn** centers the other crease. **Shapes** adds a house, tree or heart.
4. **Unfold** plays the opening, then offers **Print**, **Save picture**, **Keep designing** and **New flake**.
5. **Print** offers the page with or without folding steps.

**Surprise** replaces step 2: snip the folded triangle, and see the flake only on unfolding.

## Behaviour and visual direction

### Phone screen
- Top to bottom: mode switch (Stage 2) with Undo and Redo; difficulty and "Cuts: 1 of 3"; the drawing area; a message line; the tool row; the action row. Everything fits the visible part of the screen without scrolling. The message line always has room for two lines and the action row keeps its space when empty, so the flake never jumps.
- The close-up shows two whole panels, with the flake's center at the bottom and neighboring panels fainter. Its scale is the largest that fits both Turn positions with 16 pt clear at the sides, and is the same in both. That is at least 3.4 pt per mm in a visible area of 390 by 664, and at least 2.5 in 375 by 548.
- Until the center is cut, the area around it that a cut may not nibble at is lightly tinted. Once there is a hole, the tint goes.
- The dashed starting line shows only while the flake is uncut and nothing is being drawn. It goes at the first touch.
- **Small flake:** shows every cut and the line being drawn, and turns with the close-up. Tapping it shows the whole flake in the drawing area. The small picture then shows the close-up, and tapping that goes back. Drawing works the same in both. It never covers the two close-up panels, or the paper in the whole view.
- **Turn:** rotates the view exactly 30 degrees clockwise, and the next tap rotates it back. It takes at most 0.25 seconds, or none with reduced motion. It changes no cut, count or undo step. It is hidden in the whole view, where every crease is visible.
- Phone on its side: the drawing area sits beside the controls. The controls may scroll, the drawing area does not.

### Touch
- In the drawing area, one finger draws and never scrolls, zooms, selects text or opens a menu. A second finger, or an interruption by the phone, drops the unfinished stroke with no cut and no message.
- A stroke may start outside the paper, and may pass under the small flake or Turn once begun.
- A touch that moves less than 6 pt is a tap. A tap does nothing in Freehand.
- **Reach**, the distance at which an end joins an edge, is 16 pt on screen, but never less than 4 mm or more than 6 mm. It replaces the fixed 4 mm of spec 001 for anything done by hand, with finger, mouse or keys.

### How a stroke becomes one cut
All tools and both modes end in the same rules as spec 001. For Freehand:

1. **Fold it.** Each part of the stroke goes to where it would lie on the folded triangle. The stroke touches a fold wherever it crossed a crease.
2. **Split it** into stretches, each running from edge to edge. An end within reach of an edge is joined to it.
3. **Choose one.** Stretches less than half as long as the longest are ignored, so a stray tail never becomes the cut. Of the others, the allowed one that removes the most paper is the cut, and the folds repeat it in every panel.
4. **Tidy it** into straight lines and smooth bends, as few as the difficulty allows, as close to the drawn stroke as possible. Wobble up to 3 pt (at least 0.7 mm, at most 1.5 mm) is ignored.
5. **If no stretch touches an edge** but the stroke is a closed loop, slide it straight to the nearest crease until its middle lies on the crease. If that is refused, try up to 20% of its width either way, then the other crease. A tie goes to the point crease. A loop counts as closed when it is at least 12 mm long and its ends are no further apart than a quarter of its length.
   A loop that crosses a crease is **centered** on it, because one a little off would lose its shape to the fold. If its middle is within half its half-width of the crease, it is slid straight across until its middle lies there, and then cut. If that is refused, it is cut where it was drawn. If its middle is further off, it is cut where it was drawn, and centered only if that is refused. Of several creases crossed, the one nearest its middle counts.
6. **Otherwise refuse it**, giving the reason for the longest stretch.

One stroke is never more than one cut. The proposal shows within 0.3 seconds of lifting the finger, and the cut within 0.3 seconds of tapping Cut.

### Every cut is proposed first
The CEO asked for this after the first trial. Freehand, Line and Curve all end in a **waiting line**. Nothing is cut or counted until Cut.

**Freehand**
- Lifting the finger shows the tidied cut, not the raw stroke: the same line that Cut will make, with the paper that would fall away tinted in every panel.
- It has the same dots as Line and Curve: one at each end and corner, and one in the middle of each bend. Dots closer than 28 pt to another are left out, keeping ends first, then corners, then middles, so a finger can always tell them apart. A left-out dot's part of the line stays where it is.
- A line that runs from edge to edge but cannot be cut also waits, dashed and with its reason, so its dots can put it right. A stroke that reaches no edge, or crosses itself, has nothing to adjust and is refused as below.

**Drawing it again.** With any finished waiting line, a drag that does not begin on a dot starts a new one, with the tool now chosen, in place of the old. No Cancel is needed. Freehand dots have a 32 pt touch area instead of 44, so that starting again near one is easy. An end dot belongs on an edge, so with Freehand a drag that begins on one and takes it more than about 20 pt inland (at least 5 mm, at most 8 mm) is a new line too. It uses the whole path from where the finger went down, and shows live from that moment. Sliding an end dot along its edge moves it, also round a corner of the paper. Corner and middle dots, and the dots of a Line or Curve, always move. Undo brings the replaced line back.

The trial in `feasibility/symmetry.js` follows the same idea. This spec differs on purpose in three places: short stretches are ignored, a loop goes to its middle first, and bends are kept.

### Cuts that split the flake in two
In the first trial, a line across the panels near the center removed everything outside it. On an uncut Easy flake, a line 24 mm out left 7% of the paper, because the engine always kept the piece that holds the center.

**What stays.** A piece of the folded triangle makes a whole flake only if it touches both creases. So after any line:
- If one piece touches both creases, it stays and the other falls away, with no question. Every bite, notch and shape works this way, as today.
- If both do, the line runs from one crease to the other, and either piece may go. This is a **splitting line**, and the person chooses.
- If neither does, the line joins the center hole to the outside. It is refused.

**Choosing the piece.**
- While a splitting line waits, the action row shows **Cancel**, **Flip cut** and **Cut**. For any other line there is no Flip cut.
- First choice: for a closed loop drawn around the center, always the middle, whatever its size. For any other line, the middle falls away if the line, on average, lies nearer the center (or the hole's edge) than the outside. Otherwise the outside does.
- **Flip cut** changes which piece falls away, and the tint moves at once. The choice stays while dots are moved, once the person has made it.
- If the piece now chosen cannot go, the line is dashed with the reason, as for any waiting line, and Flip cut still works.
- Flip cut is one of the waiting line's own Undo steps. The count goes up only on Cut. One Undo brings the paper back.

**One hole.**
- The middle that falls away leaves one hole around the center. It counts as one cut.
- A later splitting line can enlarge the hole or trim the outside. A bite that starts and ends on the hole's edge, or runs from it to a crease, changes the hole's shape. There is never a second center hole, and cut paper never comes back except by Undo.
- The narrowest-bridge limit applies to the ring that is left.
- Snipping the first tip needs no opening or circle test, because scissors cross the whole cone. Enlarging a hole needs no opening test either, but the ring that falls away must pass the circle test. The line must be at least 8, 6 and 5 mm from the center (Easy, Medium, Hard). These are estimates for the paper trial.
- A closed loop drawn around the center is a splitting line. It is never slid to a crease.

**Elsewhere.** The design format records which piece fell away for a splitting line; a cut without it keeps the center, so version 1 designs still load as they were. The printed page hatches the tip like any other waste. The center dot and fold lines stay printed, since they are needed for folding.

### Smooth bends
**One smooth bend counts as one line.** A bend curves one way only, turns less than half a circle, and is never tighter than this radius:

| | Easy | Medium | Hard |
|---|---|---|---|
| Tightest bend, radius in mm | 5 | 4 | 3 |
| Lines or bends in one cut (unchanged) | 3 | 5 | 8 |

An S is two bends. Where two pieces meet may be a corner. Every other limit in spec 001 applies to bends too. The numbers live with the other difficulty numbers.

The design format gains a bend for a line, and its version goes up to 2. Version 1 designs still load. A loaded bend that breaks the limit is refused with a reason, never changed.

### Line and Curve
Both make a waiting line with dots. It is mirrored in all panels, and the paper that would fall away is tinted in all of them. **Cancel** and **Cut** fill the action row while a line waits. Nothing is cut or counted until Cut.

**Dots**
- Drawn 14 pt across, with a 44 pt touch area. Where areas overlap, the nearest dot wins.
- A dragged dot keeps its distance from the finger, so it can be held from beside and seen.
- A waiting line stays inside one panel. Dragging past a crease or an edge stops the dot there. An end dot within reach of an edge joins it.
- After Turn or a change of view, the dots move to the matching copy of the line nearest the middle of the view.

**Line**
- Drag to make a start dot and an end dot. While the end is not on an edge, dragging from it, or dragging or tapping anywhere off the dots, adds the next line and leaves a corner.
- When the end meets an edge the line is finished. From then on every dot can be dragged to a new place, and a drag off the dots starts a new line.
- At the most lines allowed, no more are added. Dragging the end then moves it, so it can still be taken to an edge.

**Curve**
- Drag to make the two ends. Dragging along a crease puts both on it. A middle dot appears half way. The curve always passes through the middle dot, and bends to the side it is pulled.
- The middle dot stops where the bend would become too tight. Moving an end carries the middle dot along in proportion.
- A Curve is one bend and has no corners.

**Positions that cannot be cut.** Dots may be left anywhere on the paper. The line turns dashed, the message line gives the reason, and Cut is unavailable. Pressing it repeats the reason. The line is never moved or dropped for the person.

**Dropping a waiting line.** Cancel, Escape, choosing another tool or shape, or switching mode drops it. Changing difficulty keeps it and checks it again.

**Choosing.** The first tool button opens a menu of Freehand, Line and Curve. It reads "Draw", "Line" or "Curve", with an arrow. A tap outside closes the menu and draws nothing. The choice lasts until the page closes.

### Undo, Redo and difficulty
- Undo and Redo step through cuts, difficulty changes and New flake. While a line waits, they first step through its dots. A new cut, difficulty change or New flake clears Redo. Neither changes the view, Turn or tool.
- **Going up** keeps every cut. Only the limits and the count change.
- **Going down** keeps the design if every cut passes the lower difficulty's rules. If not, the page asks before anything changes: "This flake is too detailed for Easy." with **Keep Hard** and **Start a new Easy flake**, naming the real levels. Under them: "Undo brings your Hard flake back." Escape means keep.
- Any change of difficulty with cuts made is one Undo step.

### When a stroke is refused
The design, count and Undo stay as they were. The stroke stays as a dashed line in the panel where it was drawn, with the problem spot outlined, until the next touch or key. Its mirrored copies go. The person can draw again at once.

### Messages
Hints and messages share the line under the flake. A message replaces the hint, stays until the next action, and is announced to screen readers. On-screen words use "center".

| Case | Message |
|---|---|
| Neither end, or only one, reaches an edge | "Scissors have to start and finish at an edge. Take the line to an edge." |
| Enters the tinted area without going right across | "The center holds the flake together. Cut right across it to make a hole, or stay outside the tinted area." |
| A splitting line that would keep only a tiny middle | "That would leave only a tiny middle. Flip the cut to make a hole." |
| Joins the center hole to the outside | "That would cut the flake into pieces. Stop before the center hole." |
| Strip too thin | "That leaves a strip too thin to survive. Leave more paper here." |
| Opening or piece too small | "That is too small to cut through 12 layers. Make it bigger." |
| Crosses itself | "The line crosses itself. Try a simpler one." |
| A waiting line touches an edge part way | "The line meets an edge part way. Move a dot." |
| Most lines used, end not on an edge | "Easy allows 3 lines in one cut. Drag the last dot to an edge." |
| Middle dot at its limit | "That is as tight as scissors can turn through 12 layers." |
| All cuts used. Shown when a stroke starts, and nothing is drawn | "All 3 cuts are used. Undo one to change it." |
| Proposed, but more than 1 mm and 5 pt from the stretch drawn. Joining an end to an edge does not count | "Tidied your cut so scissors can follow it. Move the dots or draw it again if it is not what you wanted." |
| Proposed, but another part of the stroke, once folded, was more than 3 mm and 8 pt from it | "Your line crossed a fold, so one part was cut and the folds repeat it. Move the dots or draw it again if it is not what you wanted." |
| Loop slid more than 3 mm and 8 pt to a crease | "Scissors can only cut out a whole shape at a fold, so yours moved there." |
| Shape is off the paper or fold | "A shape needs uncut fold behind it. Slide it along." |
| Shape fits nowhere | "There is no room left for this shape. Try a smaller one, or undo a cut." |
| Unfold or Print with no cuts | "Make a cut first." |
| Picture could not be saved | "The picture could not be saved. Try again." |

If several apply to a cut that was made, only the lowest one in the table shows. While a splitting line is ready, its hint shows instead of the "Tidied" and "crossed a fold" messages, because which piece falls away matters more.

| Hint | When |
|---|---|
| "All 3 cuts are used. Undo one to change it." | Any tool, ready, with every cut used. The number is the level's own |
| "Draw from one fold line to the next" | Freehand, ready |
| "Lift your finger to see the cut" | Freehand, drawing |
| "Drag from a fold line to start" | Line or Curve, ready |
| "Drag on to add a corner, or to an edge to finish" | Line, not finished |
| "Move the dots, then tap Cut" | Line finished |
| "Pull the middle dot to bend it" | Curve, both ends set |
| "The blue part falls away. Flip it, or tap Cut" | A splitting line, ready |
| "Move the dots, draw it again, or tap Cut" | Freehand, any other line ready |

### Shapes (Stage 2)
- One **Shapes** button opens a sheet from the bottom with House, Tree, Heart, Smaller, Bigger, **Cut it out** and Close. There are no categories or empty boxes. The close-up shrinks to stay wholly visible above it, and Turn still works.
- Choosing a shape previews it in every panel at the first place it fits, trying the centered crease first. Drag it along either kind of crease. Where it cannot be cut, it is dashed, the reason shows and Cut it out is unavailable.
- Cut it out makes the cut, closes the sheet and returns to the drawing tool. Close and Escape cut nothing. Sizes and shape rules are those of spec 001.

### Surprise (Stage 2)
- The folded triangle fills the drawing area, center at the bottom. All tools and shapes work on it. There is no Turn and no small flake: a "?" sits there, and is not a button. The hint is "No peeking until you unfold".
- Until Unfold, nothing on the page shows or describes the flake, and Print is not offered.
- Switching mode either way keeps cuts, count, difficulty and Undo. Switching to Design shows the flake.

### Unfold, Print and Save (Stage 2)
- **Unfold** opens "Your snowflake": the existing animation, at most 2 seconds, or none with reduced motion. **Keep designing** and Escape return to the mode, view and tool the person left. **New flake** returns to an uncut flake at the same difficulty and mode. One Undo brings the old one back. It replaces Start over.
- **Print** shows small pictures of both versions, the chosen one outlined, and one switch, **Include folding steps**, on at first. Tapping a picture sets the switch too. **Print** opens the device's own print window. **Close** goes back.
- **Pattern only** drops the six steps. It keeps the fold lines and letters, cut lines, hatching, center dot and the two short notes at the top, because one of them is about needing a grown-up. Nothing else on the page moves.
- **Save picture** is unchanged from spec 001.

### Computer (Stage 2)
- From 1000 by 600 pt upward, the whole flake fills the left and the tools stay open on the right, as in the layout. It is then drawn about as large as the phone's close-up. Anything smaller, including an upright tablet, uses the phone screen.
- No Turn and no small flake. The folded triangle is shown under "Folded, it looks like this", in Design only. Unfold and Print are side by side. In Surprise, only Unfold is.
- Shapes, sizes, Cut it out and Cancel sit in the side panel. Hints say "click" and "let go" rather than "tap" and "lift your finger" when a mouse is used.

### Keyboard and screen reader
All controls are reached by Tab in reading order. Menus, sheets and questions take focus when they open and return it when they close.

| With the flake or triangle focused | |
|---|---|
| Arrows | Move the scissors point 1 mm, or 5 with Shift |
| Enter | Place a dot. On an edge, start or finish. With a line ready, cut |
| Tab | Go to each dot of a waiting line. Arrows then move that dot |
| Escape | Drop the waiting line |
| Ctrl or Cmd+Z, and with Shift | Undo, Redo, anywhere on the page. Ctrl+Y also redoes |

- Freehand needs a finger or mouse. Pressing Enter on the flake with Freehand chosen switches to Line, says so, and places the first dot.
- For Curve, placing the second end moves focus to the middle dot.
- Shapes keep the keys of spec 001: Up and Down slide, Left and Right change crease, + and - resize, Enter cuts.
- A key guide shows while the flake has keyboard focus.
- Each dot has a name, such as "Start dot, on a fold line". The small flake is "Show whole flake" or "Show close-up". Turn says which crease is centered. A cut is announced with the new count.

### Look
Keep the current paper, background and type. Every control has a touch area of at least 44 by 44 pt, even where the sketch draws it smaller. Text is at least 4.5:1 against its background. Paper outline, creases in the two main panels, live line, dots, controls and focus ring are at least 3:1. Dashes, outlines or words always back up color.

## Acceptance criteria
**[Phone]** needs a real iPhone in Safari and a real Android phone in Chrome, reported separately. **[Paper]** needs real paper. Report each as unconfirmed until a person has done it. The iPhone half alone is enough to start Stage 2; the release says which halves are still unconfirmed. "Phone sizes" means visible areas of 390 by 664, 375 by 548 and 360 by 560 pt, and for larger Android phones 360 by 640 and 412 by 750.

### Stage 1: phone close-up
**Drawing**

1. The page opens on Easy with an uncut close-up of the top point, the dashed starting line, the small flake and "Cuts: 0 of 3".
2. While a Freehand stroke is still in progress, its line shows in all twelve panels of the small flake and in both main panels, each copy matching the others by turning or mirroring. Lifting proposes one cut and the count stays. Cut makes it, and the count goes up by one.
3. On an uncut Easy flake, a Freehand stroke from the centered crease 46 mm out, to 13 mm beside it at 62 mm, and back to the crease at 80 mm gives six whole diamonds, no outline more than 1.5 mm from the drawn one.
4. The same stroke drawn in each of the two main panels, and in the whole view, gives the same flake within 0.5 mm.
5. A closed heart drawn across a crease is one cut and gives six matching shapes. A long stroke with a short tail across a crease cuts the long part. If the long part is refused, nothing is cut.
6. On an uncut Easy flake, a 14 mm circle drawn around a place 60 mm from the center and 13 degrees from a point crease becomes a shape centered on that crease, with the "moved there" message. A heart drawn across either kind of crease with its middle 2, 4 or 6 mm off it gives the same flake as one drawn on it, within 0.5 mm.
7. In the close-up, an end 14 pt short of an edge joins it at each phone size. One 7 mm short does not, and the stroke is refused.
8. An even arch drawn with Freehand on Easy stays a curve: the cut is within 1.5 mm of the stroke all along, and no "Tidied" message shows.
9. A stroke interrupted by a second finger cuts nothing and shows no message. Neither does a tap in Freehand. If a line was waiting, it is still there.

**Line and Curve**

10. Line makes a cut with a corner by dragging from dot to dot. No cut is counted until Cut. Cancel leaves the design as it was.
11. Each dot of a finished Line and a Curve can be dragged. The mirrored copies and the tinted paper follow, and Cut removes exactly the tinted paper.
12. With an end off any edge, a corner on an edge, or a line into the center area, the line is dashed, the right message shows, and pressing Cut changes nothing. Moving the dot back makes Cut available.
13. A Line on Easy stops at three lines, with its message, and its last dot can still be taken to an edge.
14. A Curve passes through its middle dot within 0.5 mm. At each difficulty the dot stops at the tightest bend allowed, and no accepted bend is tighter, measured by a check that does not use the app's own code.

**Turn, view, undo, difficulty**

15. Turn rotates the close-up and the small flake exactly 30 degrees, and a second tap returns them. Cuts, count and Undo are the same before and after. A waiting line stays in view and gives the same cut.
16. Tapping the small flake shows the whole flake, and tapping again returns to the close-up in the same Turn position.
17. After three cuts, three Undos reach the uncut flake and three Redos restore all three cuts. A new cut after an Undo makes Redo unavailable. With a line waiting, Undo takes back its last dot change first.
18. Going from Easy to Medium to Hard keeps every cut. Going down keeps a design that fits. One that does not fit asks first, "Keep" changes nothing, and after "Start a new flake" one Undo restores both design and difficulty.

**Rules and messages**

19. Every message that can occur in Stage 1 can be triggered and reads as in the table. For each refusal, the design, count and Undo are unchanged, and the dashed stroke and outlined spot stay until the next touch.
20. For at least 200 random designs per difficulty, built from random strokes on the open flake and including bends, spec 001's independent fold-and-cut check finds screen and paper within 0.5 mm, and every design meets every limit.

**Comfort and access**

21. At all phone sizes everything is visible with no page scrolling, overlap or clipped text, and the scale is at least that given under "Phone screen". Every control and dot has a 44 by 44 pt touch area.
22. **[Phone]** Twenty strokes in every direction, including fast ones, double taps and ones that start outside the paper, never scroll, bounce, refresh, zoom or select anything. On Android with gesture navigation, a stroke begun on the two main panels does not trigger Back.
23. **[Phone]** The line keeps up with the finger on a Hard flake with seven cuts, and the proposal shows within 0.3 seconds of lifting.
24. **[Phone]** Someone who has not used it makes a flake they meant to make, without help. The CEO says whether drawing on the close-up feels right. Stage 2 starts after that.
25. With the keyboard alone, a person can make a Line with a corner and a Curve, move a dot, cancel, turn, change view, undo, redo and change difficulty. Focus is always visible.
26. Messages, the count, dot names and the Turn position are exposed to screen readers. The contrast figures under "Look" are met. With reduced motion set, Turn does not animate.
27. No button on the page does nothing, and none names a later feature.

**Center cuts** (numbered apart so other numbers stay)

- **C1.** On an uncut Easy flake, a Freehand line across both main panels about 24 mm from the center waits with the middle tinted. Cut leaves one hole and an unchanged outside.
- **C2.** The same line 80 mm out waits with the outside tinted. In both cases Flip cut moves the tint to the other piece, and Cut removes exactly the tinted paper.
- **C3.** Lines that bite, notch or trim a corner wait with their one piece tinted, and offer no Flip cut.
- **C4.** After a hole, a second line nearer the outside than the old hole, but still near the center, gives one larger hole. A bite on the hole's edge changes its shape. In every case the flake has exactly one hole around the center, or none.
- **C5.** A line from the hole to the outside is refused with its message, and nothing changes.
- **C6.** One Undo after a center cut restores the whole flake, and Redo cuts it again. Undo while the line waits takes back a Flip first.
- **C7.** Line and Curve can make a splitting line, move its dots, flip and cut. By keyboard, Flip cut is reached by Tab, and which piece falls away is announced.
- **C8.** Criterion 20 holds with at least 60 random designs per difficulty that have a center hole: paper matches screen, limits are met, and they reload the same.
- **C9.** A circle drawn around the center in the whole view gives a centered hole. One with a radius of 45 mm also waits with the middle tinted.
- **C11.** After a Freehand stroke, Cut makes exactly the line and tint shown. Moving any dot changes it, and dots are never closer than 28 pt.
- **C12.** With a line waiting, a new stroke replaces it without Cancel, in all three tools. One Undo brings the old line back, and no cut is made. A Freehand line drawn again from about its own start, 8 pt off on average each way, moves a dot less than 1 time in 10, and sliding an end dot along its edge moves it at least 9 times in 10.
- **C13.** A Freehand line that leaves too thin a strip waits dashed. Moving a dot can make it cuttable.
- **C10.** The printed page for a flake with a hole folds and cuts to the same flake, and its steps still make sense.

### Stage 2: the rest
**Shapes and Surprise**

28. The Shapes sheet lists House, Tree and Heart only. Each can be previewed, moved to both kinds of crease, resized, cut and cancelled, with the close-up wholly visible above the sheet at all phone sizes. In both Turn positions the first preview is on the centered crease when it fits there.
29. In Surprise, all three drawing tools and all three shapes cut the triangle. Until Unfold, no picture, screen reader text or button shows the flake.
30. Switching mode in both directions leaves cuts, count, difficulty and Undo unchanged. The same cut gives the same flake in either mode.

**Unfold, print, save**

31. Unfold plays in at most 2 seconds and ends on the flake designed. With reduced motion there is no animation. Keep designing returns to the same mode, view, tool, cuts and Undo. After New flake, one Undo restores the design.
32. With steps, the printed page is the same as before this change for the same design. Pattern only has no steps, and its fold lines, letters, cut lines and hatching are identical in place and size. Both are one page on Letter and on A4.
33. The fold-and-cut check in criterion 20 passes for both printed versions, for designs that mix shapes, Freehand, Line and Curve.
34. **[Phone]** Print opens the phone's print window with one page, and Save picture gives a picture the person can find and open.
35. **[Paper]** A flake with a bend at the tightest radius for its difficulty can be cut with ordinary scissors, one for Easy and one for Hard.

**Computer, access, clean-up**

36. At 1280 by 720 and 1024 by 768 the whole flake and all controls are visible without scrolling, with no Turn button. Drawing in any of the twelve panels gives the same flake within 0.5 mm.
37. At 768 by 1024, and on a phone on its side (844 by 340), nothing overlaps or is cut off, and drawing never scrolls the page.
38. The full journey, from first cut through shape, Surprise, Unfold, Print and Save, works by keyboard alone, by mouse alone and by touch alone.
39. Criteria 21, 26 and 27 hold for every Stage 2 screen, sheet and question.
40. The old screen is gone: no side-by-side triangle and flake, no row of four tools, no Start over, and none of its code, styles or tests remain. `npm run check` passes.
41. On a phone, the Back button or gesture closes an open sheet, question, Print or Unfold screen first, and keeps the design. Tested in Chromium, and **[Phone]** by hand.

### Spec 001's criteria
| | Criteria of spec 001 |
|---|---|
| **Still apply, unchanged** | 2, 3, 8, 9, 10, 13, 14, 15, 16, 17, 20, 21, 25. Numbers 13 to 17 still need real paper, and use the page with steps. |
| **Still apply, changed** | **9:** "one piece containing the center" is one piece around the center, which may have a hole. **4:** the messages are those above. **5:** "both views" is now the flake, or the triangle in Surprise. **6:** New flake replaces Start over, Redo is added, and difficulty follows criterion 18. **7:** designs also come from strokes on the open flake and include bends. **11:** holds for both printed versions. **12:** holds with steps on. **18, 19:** the tasks are those in 25 and 38. **24:** Safari on iPhone and Chrome on Android must be confirmed, not only reported as untested. **26:** the button is Keep designing. **27:** the format also holds bends. |
| **No longer apply** | **1**, replaced by 2, 10, 11 and 28. **22**, replaced by 36 and 37. **23**, replaced by 21. |

## Concerns
The change lead accepts every recommendation below. Two notes:
- **On 1:** Stage 1 goes to the CEO as a private page. It runs inside a frame, so printing and saving there are not evidence for criterion 34.
- **On 4:** the engineer proves bends (criteria 8, 14 and 20) before building the screen, and stops to report if they cannot be met.

1. **How does Stage 1 reach the CEO's iPhone?** An HTML file sent to an iPhone may open as a preview where drawing does not work. A link needs a host, and the intent rules out a public website. **Recommend** a private link only the CEO can open, tried on an iPhone first. If the host shows the page inside a frame, touch, printing and saving may behave differently, so note that with the results.
2. **iPhone Safari does not show the "leave page?" prompt**, so closing or reloading loses the design without warning. Spec 001 accepted losing it because of that prompt. On Android the Back gesture from the drawing screen also leaves the page, and whether Chrome asks first is unconfirmed. Keeping the design on the device would change "It stores nothing". **Recommend** accepting it here and asking the PM to put it to the CEO.
3. **Bend limits are my estimates.** No paper has tested 5, 4 and 3 mm. **Recommend** building with them and adding criterion 35 to the paper trial.
4. **The trial did not cover bends.** It only shows that straight-line strokes fold correctly. Keeping bends in Freehand is the largest unknown, and without it every arch on Easy is flattened. **Recommend** that the engineer proves criteria 8, 14 and 20 before building the screen.
5. **Sliding a loop to a crease changes what was drawn.** It avoids refusing the most natural first try, a circle in the middle of a panel, but may surprise. **Recommend** keeping it and watching for it in the iPhone trial. The fallback is to refuse it with the "start and finish at an edge" message.
6. **Dragging the end of an unfinished Line adds a corner. It does not move the end.** The layout asks for both, so I chose by whether the line is finished. **Recommend** checking this with the CEO in Stage 1.
7. **The whole view is in Stage 1.** You described Stage 1 as the close-up only, but a small flake that ignores a tap would be a dead button. **Recommend** keeping it. If it moves to Stage 2, so do criterion 16 and the whole-view part of 4.
8. **Three things differ from the sketch.** Smaller and Bigger are added to the Shapes sheet, because the first version has them. An upright tablet uses the phone screen, because its close-up is much larger for a finger. Pattern only keeps the two short notes. **Recommend** accepting all three and pointing them out in the Stage 2 demo.
9. **Drawing by screen reader alone is still not possible**, as in the first version. Shapes can be placed and cut. **Recommend** accepting it and saying so at release.

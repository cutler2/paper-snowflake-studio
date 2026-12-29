# Spec: Draw directly on the snowflake

Status: approved by change lead on 2026-12-27, with the answers under Concerns. Revised and approved again the same day for the difficulty scale (intent, item 10)

**mm** means millimeters on the printed paper at 100% scale. **pt** means points on the screen (CSS pixels), where a fingertip covers about 44. A **panel** is one of the flake's twelve triangles. A **crease** is a fold line between two panels: a *point crease* runs to a point of the flake, a *side crease* runs between two points. An **edge** is anywhere scissors can start: a crease, the outside of the flake, or the side of an earlier cut.

Phones means iPhones in Safari and Android phones in Chrome, as equal targets. Neither has its own version: one screen adapts to the size it is given.

The approved `layout.html` decides where things go. This spec decides how they behave. Where spec 001 is not mentioned, it still holds.

## Two stages
- **Stage 1: the phone close-up.** Freehand, Line, Curve, live mirroring, Turn, the small flake, Undo and Redo, the scale with its cut count. The CEO tries it on an iPhone before Stage 2 is built.
- **Stage 2: the rest.** Shapes, Surprise, the computer layout, Unfold, Print, Save picture, and removal of the old screen.

Nothing merges to `main` between the stages. The Stage 1 page shows only what works: no Shapes, Surprise, Unfold or Print buttons, and no way into the old screen. In either stage, Center, Ideas, Keep the shape, the shape sets and the "+" boxes do not appear in any form.

## User flow
1. The page opens in **Design**, close up on the top point. A dashed line shows how to start. The whole flake sits in the corner. There is no difficulty to choose: a scale fills as you design.
2. Draw. The line appears in all twelve panels as the finger moves. Lifting it proposes a cut, tinted so you see what will fall away. Adjust it, or draw it again, then tap **Cut**.
3. **Turn** centers the other crease. **Shapes** adds a house, tree or heart.
4. **Unfold** plays the opening, then offers **Print**, **Save picture**, **Keep designing** and **New flake**.
5. **Print** offers the page with or without folding steps.

**Surprise** replaces step 2: snip the folded triangle, and see the flake only on unfolding.

## Behaviour and visual direction

### Phone screen
- Top to bottom: mode switch (Stage 2) with Undo and Redo; the scale and "1 cut"; the drawing area; a message line; the tool row; the action row. Everything fits the visible part of the screen without scrolling. The message line always has room for two lines and the action row keeps its space when empty, so the flake never jumps. The page's title is not shown. It is the heading for screen readers and the name of the tab.
- The close-up shows two whole panels, with the flake's center at the bottom and neighboring panels fainter. Its scale is the largest that fits both Turn positions with 16 pt clear at the sides, and is the same in both. That is at least 3.4 pt per mm in a visible area of 390 by 664, and at least 2.5 in 375 by 548.
- Until the center is cut, the area around it that a cut may not nibble at is lightly tinted. Once there is a hole, the tint goes.
- The dashed starting line shows only while the flake is uncut and nothing is being drawn. It goes at the first touch.
- **Small flake:** shows every cut and the line being drawn, and turns with the close-up. Tapping it shows the whole flake in the drawing area. The small picture then shows the close-up, and tapping that goes back. Drawing works the same in both. It never covers the two close-up panels, or the paper in the whole view.
- **Turn:** rotates the view exactly 30 degrees clockwise, and the next tap rotates it back. It takes at most 0.25 seconds, or none with reduced motion. It changes no cut, count or undo step. It is hidden in the whole view, where every crease is visible.
- Phone on its side: the drawing area sits beside the controls. The controls may scroll, the drawing area does not.

### One set of paper limits
Every flake has the same limits: the ones Hard had in spec 001. There is no limit on the number of cuts.

| | mm |
|---|---|
| Narrowest bridge in the unfolded flake | 4 |
| Opening where a cut meets the edge, at least | 5 |
| Largest circle that fits in the removed piece, diameter at least | 3 |
| Tightest bend, radius | 3 |
| Area around an uncut center that a cut may not nibble at, radius | 10 |
| Snipping off the middle: the line stays this far from the center | 5 |
| Shape heights offered | 18, 24, 30 |

One drawn line has up to 8 lines or bends. All these numbers live in one place.

### The difficulty scale
The scale tells the person how hard the flake is to cut. It never refuses, warns or nags.

**What it shows**
- One bar in four equal parts, labeled Easy, Medium, Hard and Expert. It fills from the left. Beside it is the number of separate cut lines: "0 cuts", "1 cut", "2 cuts".
- The current label is highlighted, by more than color. An uncut flake has an empty bar and no label highlighted.
- Points are never shown to people. They set the label and the fill:

| | Easy | Medium | Hard | Expert |
|---|---|---|---|---|
| Points | up to 15 | 16 to 25 | 26 to 40 | 41 and more |
| Its part of the bar fills from | 0 to 15 | 15 to 25 | 25 to 40 | 40 to 60, then stays full |

**What it counts.** Points come only from the outline of the finished flake, read on the folded triangle. How it was drawn, in how many steps and in what order never matters.

| In the finished outline | Points |
|---|---|
| Each separate cut line: one unbroken stretch of cut edge. Creases and the outside of the paper are not cut edge | 2 |
| Each straight line in it | 1 |
| Each curve in it: a stretch that keeps turning the same way with no corner, however many bends it was drawn with | 2 for each half turn begun, so 2 up to 180 degrees and 4 up to 360 |
| Each corner in it that turns more than 25 degrees. Where the line meets a crease or the outside is not a corner | 1 |

- **Too small to see:** a line or curve shorter than 1 mm does not count. The pieces on either side are read as if they met there, so a real corner still counts once. Two lines that carry on from each other within 5 degrees and 0.5 mm are one line.
- A shape scores as what it looks like. The heart's sides are curves, not many short lines.
- **Tightness** is added once per flake, for the worst of three: the thinnest strip, the smallest opening and the tightest bend. The strip is measured on the unfolded flake as the bridge limit measures it. The opening is the distance between the two ends of a cut line; a line right across from crease to crease has none.

| | Strip at least | Opening at least | Bend radius at least | Points |
|---|---|---|---|---|
| All three within | 8 | 10 | 5 | 0 |
| Otherwise, all three within | 6 | 7 | 4 | 3 |
| Anything tighter | | | | 6. If the strip or opening is this tight, never fewer than 16 in total, so the flake is at least Medium |

**While a cut waits**
- If it can be cut, the scale shows what the flake would become. The part it adds is striped and outlined, next to the solid part, and the new label is highlighted. It follows as dots move or the cut is flipped.
- A cut can also make the flake easier, by joining two cuts or removing a tricky part. Then the part that would go is hollow with a dashed outline, and the new label is highlighted.
- If the line is unfinished or cannot be cut, the scale stays at the current flake.
- The number of cuts changes only on Cut. It may go up, stay the same or go down.

**Information, not a control.** Tapping it does nothing, and Tab skips it. A screen reader reads it as one sentence, such as "Medium, 3 cuts", or "No cuts yet". While a cut waits it adds "This cut would make it Hard." or "This cut would keep it Medium." It is announced after each Cut, Undo, Redo and New flake, never while something is dragged.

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
4. **Tidy it** into straight lines and smooth bends, as few as possible and never more than 8, as close to the drawn stroke as possible. Wobble up to 3 pt (at least 0.7 mm, at most 1.5 mm) is ignored.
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
In the first trial, a line across the panels near the center removed everything outside it. On an uncut flake, a line 24 mm out left 7% of the paper, because the engine always kept the piece that holds the center.

**What stays.** A piece of the folded triangle makes a whole flake only if it touches both creases. So after any line:
- If one piece touches both creases, it stays and the other falls away, with no question. Every bite, notch and shape works this way, as today.
- If both do, the line runs from one crease to the other, and either piece may go. This is a **splitting line**, and the person chooses.
- If neither does, the line joins the center hole to the outside. It is refused.

**Choosing the piece.**
- While a splitting line waits, the action row shows **Cancel**, **Flip cut** and **Cut**. For any other line there is no Flip cut.
- First choice: for a closed loop drawn around the center, always the middle, whatever its size. For any other line, the middle falls away if the line, on average, lies nearer the center (or the hole's edge) than the outside. Otherwise the outside does.
- **Flip cut** changes which piece falls away, and the tint moves at once. The choice stays while dots are moved, once the person has made it.
- If the piece now chosen cannot go, the line is dashed with the reason, as for any waiting line, and Flip cut still works.
- Flip cut is one of the waiting line's own Undo steps. The count changes only on Cut. One Undo brings the paper back.

**One hole.**
- The middle that falls away leaves one hole around the center. Its edge is one separate cut line.
- A later splitting line can enlarge the hole or trim the outside. A bite that starts and ends on the hole's edge, or runs from it to a crease, changes the hole's shape. There is never a second center hole, and cut paper never comes back except by Undo.
- The narrowest-bridge limit applies to the ring that is left.
- Snipping the first tip needs no opening or circle test, because scissors cross the whole cone. Enlarging a hole needs no opening test either, but the ring that falls away must pass the circle test. The line must be at least 5 mm from the center. This is an estimate for the paper trial.
- A closed loop drawn around the center is a splitting line. It is never slid to a crease.

**Elsewhere.** The design format records which piece fell away for a splitting line; a cut without it keeps the center, so version 1 designs still load as they were. The printed page hatches the tip like any other waste. The center dot and fold lines stay printed, since they are needed for folding.

### Smooth bends
**One smooth bend counts as one line.** A bend curves one way only, turns less than half a circle, and is never tighter than a radius of 3 mm. An S is two bends. Where two pieces meet may be a corner. Every other paper limit applies to bends too.

The design format gains a bend for a line and loses the difficulty, and its version goes up to 3. Versions 1 and 2 still load, and their difficulty is ignored. A loaded bend that breaks the limit is refused with a reason, never changed.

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
- After eight lines, no more are added. Dragging the end then moves it, so it can still be taken to an edge.

**Curve**
- Drag to make the two ends. Dragging along a crease puts both on it. A middle dot appears half way. The curve always passes through the middle dot, and bends to the side it is pulled.
- The middle dot stops where the bend would become too tight. Moving an end carries the middle dot along in proportion.
- A Curve is one bend and has no corners.

**Positions that cannot be cut.** Dots may be left anywhere on the paper. The line turns dashed, the message line gives the reason, and Cut is unavailable. Pressing it repeats the reason. The line is never moved or dropped for the person.

**Dropping a waiting line.** Cancel, Escape, choosing another tool or shape, or switching mode drops it.

**Choosing.** The first tool button opens a menu of Freehand, Line and Curve. It reads "Draw", "Line" or "Curve", with an arrow. A tap outside closes the menu and draws nothing. The choice lasts until the page closes.

### Undo and Redo
Undo and Redo step through cuts, and the scale follows. While a line waits, they first step through its dots. A new cut clears Redo. New flake clears both, so nothing brings the old flake back. Neither changes the view, Turn or tool.

### When a stroke is refused
The design, count and Undo stay as they were. The stroke stays as a dashed line in the panel where it was drawn, with the problem spot outlined, until the next touch or key. Its mirrored copies go. The person can draw again at once.

### Messages
Hints and messages share the line under the flake. A message replaces the hint, stays until the next action, and is announced to screen readers. On-screen words use "center".

| Case | Message |
|---|---|
| Neither end, or only one, reaches an edge | "Scissors have to start and finish at an edge. Take the line to an edge." |
| Enters the tinted area without going right across | "The center holds the flake together. Cut right across it to make a hole, or stay outside the tinted area." |
| A splitting line that would keep only a tiny middle | "That would leave only a tiny middle. Flip the cut to make a hole." |
| A splitting line less than 5 mm from the center, with the middle falling away | "That is too close to the center. Move the line further out." |
| Joins the center hole to the outside | "That would cut the flake into pieces. Stop before the center hole." |
| Strip too thin | "That leaves a strip too thin to survive. Leave more paper here." |
| Opening or piece too small | "That is too small to cut through 12 layers. Make it bigger." |
| Crosses itself | "The line crosses itself. Try a simpler one." |
| A waiting line touches an edge part way | "The line meets an edge part way. Move a dot." |
| Most lines used, end not on an edge | "One line can have up to 8 parts. Drag the last dot to an edge." |
| Middle dot at its limit | "That is as tight as scissors can turn through 12 layers." |
| Proposed, but more than 1 mm and 5 pt from the stretch drawn. Joining an end to an edge does not count | "Tidied your cut so scissors can follow it. Move the dots or draw it again if it is not what you wanted." |
| Proposed, but another part of the stroke, once folded, was more than 3 mm and 8 pt from it | "Your line crossed a fold, so one part was cut and the folds repeat it. Move the dots or draw it again if it is not what you wanted." |
| The same in Surprise, where a stroke can only leave the paper and come back | "Your line left the paper, so one part was cut. Move the dots or draw it again if it is not what you wanted." |
| Loop slid more than 3 mm and 8 pt to a crease | "Scissors can only cut out a whole shape at a fold, so yours moved there." |
| Shape is off the paper or fold | "A shape needs uncut fold behind it. Slide it along." |
| Shape is too near the center | "The center holds the flake together. Slide the shape away from it." |
| Shape fits nowhere | "There is no room left for this shape. Try a smaller one, or undo a cut." |
| The same, at the smallest size | "There is no room left for this shape. Undo a cut to make room." |
| Unfold or Print with no cuts | "Make a cut first." |
| Printed by the browser's own Print in Surprise, in place of the pattern | "Unfold your snowflake first, then print it." |
| Picture could not be saved | "The picture could not be saved. Try again." |

If several apply to a cut that was made, only the lowest one in the table shows. While a splitting line is ready, its hint shows instead of the "Tidied" and "crossed a fold" messages, because which piece falls away matters more.

| Hint | When |
|---|---|
| "No peeking until you unfold" | Surprise, ready, with any of the three tools |
| "Draw from one fold line to the next" | Freehand, ready |
| "Lift your finger to see the cut" | Freehand, drawing |
| "Drag from a fold line to start" | Line or Curve, ready |
| "Drag on to add a corner, or to an edge to finish" | Line, not finished |
| "Move the dots, then tap Cut" | Line finished |
| "Pull the middle dot to bend it" | Curve, both ends set |
| "The blue part falls away. Flip it, or tap Cut" | A splitting line, ready |
| "Move the dots, draw it again, or tap Cut" | Freehand, any other line ready |
| "Choose a shape" | Shapes sheet open, nothing chosen. Pressing Cut it out then repeats it |
| "Drag it along a fold line, then tap Cut it out" | A shape chosen |

### Shapes (Stage 2)
- One **Shapes** button opens a sheet from the bottom with House, Tree, Heart, Smaller, Bigger, **Cut it out** and Close. There are no categories or empty boxes. The close-up shrinks to stay wholly visible above it, and Turn still works.
- Choosing a shape previews it in every panel at the outermost place that leaves at least 8 mm of paper all round it, so that it adds no tightness to the scale. It tries the centered crease, then the other. If neither has one, it takes the outermost place where it fits, in the same order. Drag it along either kind of crease. Where it cannot be cut, it is dashed, the reason shows and Cut it out is unavailable.
- Smaller and Bigger keep the shape's middle in place. If a shape that could be cut no longer could be there, or would go from 8 mm of paper all round to less, it slides to the nearest place on the same crease with 8 mm, or else the nearest where it can be cut. A shape dragged to a tighter place stays there while it can be cut. If there is none, it stays and is dashed, with the reason.
- Cut it out makes the cut, closes the sheet and returns to the drawing tool. Close and Escape cut nothing. Shape rules are those of spec 001, and every flake offers all three heights. The scale shows what a previewed shape would add, as for a waiting line.

### Surprise (Stage 2)
- The folded triangle fills the drawing area, center at the bottom. All tools and shapes work on it. There is no Turn and no small flake: a "?" sits there, and is not a button. The hint is "No peeking until you unfold" while a tool is ready. Once something is being drawn or waits, the usual hints show.
- Only what is drawn on the triangle counts. Paper beside it is not folded in, dots and shapes stop at its two folds, and a loop across a fold is cut where it is, not centered.
- Until Unfold, nothing on the page shows or describes the flake, and Print is not offered. The browser's own Print gives only the line in the messages table. After Keep designing the flake is hidden again. The scale is the same as in Design, because it tells how hard the cutting is, not how the flake looks.
- Switching mode either way keeps cuts, scale and Undo. Switching to Design shows the flake, in the view and Turn position it was left in. The change is instant, focus stays on the switch, and it is announced: "Surprise. The flake stays hidden until you unfold it." or "Design. The flake is in view again."
- A screen reader calls the drawing area "Folded triangle", and says of a shape that it is "on the right fold line" or "on the left fold line".

### Unfold, Print and Save (Stage 2)
- **Unfold** opens "Your snowflake": the existing animation, at most 2 seconds, or none with reduced motion. One quiet line of text gives the label and cuts, such as "Medium, 3 cuts", with no bar. **Keep designing** and Escape return to the mode, view and tool the person left. **New flake** returns to an uncut flake in the same mode, with nothing to undo. It replaces Start over.
- **Print** shows small pictures of both versions, the chosen one outlined, and one switch, **Include folding steps**, on at first. Tapping a picture sets the switch too. **Print** opens the device's own print window. **Close** goes back.
- **Pattern only** drops the six steps. It keeps the fold lines and letters, cut lines, hatching, center dot and the two short notes at the top, because one of them is about needing a grown-up. Nothing else on the page moves.
- **Save picture** is unchanged from spec 001. Neither the printed page nor the picture mentions difficulty.

### Computer (Stage 2)
- From 1000 by 600 pt upward, the whole flake fills the left and the tools stay open on the right, as in the layout. It is then drawn about as large as the phone's close-up. Anything smaller, including an upright tablet, uses the phone screen.
- No Turn and no small flake. The folded triangle is shown under "Folded, it looks like this", in Design only. Unfold and Print are side by side. In Surprise, only Unfold is.
- Shapes, sizes, Cut it out and Cancel sit in the side panel. Hints say "click" and "let go" rather than "tap" and "lift your finger" when a mouse is used.

### Keyboard and screen reader
All controls are reached by Tab in reading order. Menus and sheets take focus when they open and return it when they close.

| With the flake or triangle focused | |
|---|---|
| Arrows | Move the scissors point 1 mm, or 5 with Shift |
| Enter | Place a dot. On an edge, start or finish. With a line ready, cut |
| Tab | Go to each dot of a waiting line. Arrows then move that dot |
| Escape | Drop the waiting line |
| Ctrl or Cmd+Z, and with Shift | Undo, Redo, anywhere on the page. Ctrl+Y also redoes |

- Freehand needs a finger or mouse. Pressing Enter on the flake with Freehand chosen switches to Line, says so, and places the first dot.
- Holding Enter counts as one press, and so does a second Enter within 0.3 seconds of a cut. Holding Escape, or pressing it twice that fast, closes the sheet but keeps a waiting line.
- For Curve, placing the second end moves focus to the middle dot.
- Shapes keep the keys of spec 001: Up and Down slide, Left and Right change crease, + and - resize, Enter cuts.
- A key guide shows while the flake has keyboard focus. It takes the place of the hint, and a message covers it. While a shape waits it gives the keys for shapes.
- Each dot has a name, such as "Start dot, on a fold line". The small flake is "Show whole flake" or "Show close-up". Turn says which crease is centered. A cut is announced with the scale's sentence.

### Look
Keep the current paper, background and type. Every control has a touch area of at least 44 by 44 pt, even where the sketch draws it smaller. Text is at least 4.5:1 against its background. Paper outline, creases in the two main panels, live line, dots, controls, focus ring and the scale's outline, fill and preview are at least 3:1. Dashes, outlines or words always back up color.

## Acceptance criteria
**[Phone]** needs a real iPhone in Safari and a real Android phone in Chrome, reported separately. **[Paper]** needs real paper. Report each as unconfirmed until a person has done it. The iPhone half alone is enough to start Stage 2; the release says which halves are still unconfirmed. "Phone sizes" means visible areas of 390 by 664, 375 by 548 and 360 by 560 pt, and for larger Android phones 360 by 640 and 412 by 750.

### Stage 1: phone close-up
**Drawing**

1. The page opens with an uncut close-up of the top point, the dashed starting line, the small flake, an empty scale with no label highlighted, and "0 cuts".
2. While a Freehand stroke is still in progress, its line shows in all twelve panels of the small flake and in both main panels, each copy matching the others by turning or mirroring. Lifting proposes one cut and the count stays. Cut makes it, and on an uncut flake the count becomes "1 cut".
3. On an uncut flake, a Freehand stroke from the centered crease 46 mm out, to 13 mm beside it at 62 mm, and back to the crease at 80 mm gives six whole diamonds, no outline more than 1.5 mm from the drawn one.
4. The same stroke drawn in each of the two main panels, and in the whole view, gives the same flake within 0.5 mm. Another stroke may be tidied up to about 1 mm differently in the whole view than in the close-up, because the flake is drawn smaller there.
5. A closed heart drawn across a crease is one cut and gives six matching shapes. A long stroke with a short tail across a crease cuts the long part. If the long part is refused, nothing is cut.
6. On an uncut flake, a 14 mm circle drawn around a place 60 mm from the center and 13 degrees from a point crease becomes a shape centered on that crease, with the "moved there" message. A heart drawn across either kind of crease with its middle 2, 4 or 6 mm off it gives the same flake as one drawn on it, within 0.5 mm.
7. In the close-up, an end 14 pt short of an edge joins it at each phone size. One 7 mm short does not, and the stroke is refused.
8. An even arch drawn with Freehand stays a curve: the cut is within 1.5 mm of the stroke all along, and no "Tidied" message shows.
9. A stroke interrupted by a second finger cuts nothing and shows no message. Neither does a tap in Freehand. If a line was waiting, it is still there.

**Line and Curve**

10. Line makes a cut with a corner by dragging from dot to dot. No cut is counted until Cut. Cancel leaves the design as it was.
11. Each dot of a finished Line and a Curve can be dragged. The mirrored copies and the tinted paper follow, and Cut removes exactly the tinted paper.
12. With an end off any edge, a corner on an edge, or a line into the center area, the line is dashed, the right message shows, and pressing Cut changes nothing. Moving the dot back makes Cut available.
13. A Line stops at eight lines, with its message, and its last dot can still be taken to an edge.
14. A Curve passes through its middle dot within 0.5 mm. The dot stops at a bend of 3 mm radius, and no accepted bend is tighter, measured by a check that does not use the app's own code.

**Turn, view, undo, limits**

15. Turn rotates the close-up and the small flake exactly 30 degrees, and a second tap returns them. Cuts, count and Undo are the same before and after. A waiting line stays in view and gives the same cut.
16. Tapping the small flake shows the whole flake, and tapping again returns to the close-up in the same Turn position.
17. After three cuts, three Undos reach the uncut flake and three Redos restore all three cuts, with the scale and count right at every step. A new cut after an Undo makes Redo unavailable. With a line waiting, Undo takes back its last dot change first.
18. No control or question about difficulty exists. Designs of version 1 and 2, of all three old difficulties, load as the same flake, and can then be cut up to the limits every flake has. A design written out now is version 3 and holds no difficulty.

**Rules and messages**

19. Every message that can occur in Stage 1 can be triggered and reads as in the table. For each refusal, the design, count and Undo are unchanged, and the dashed stroke and outlined spot stay until the next touch.
20. For at least 400 random designs, built from random strokes on the open flake, including bends, at least 40 with each of the four labels and some with more than eight cuts, spec 001's independent fold-and-cut check finds screen and paper within 0.5 mm, and every design meets every limit.

**Comfort and access**

21. At all phone sizes everything is visible with no page scrolling, overlap or clipped text, and the scale is at least that given under "Phone screen", except while the Shapes sheet is open (see 39). Every control and dot has a 44 by 44 pt touch area.
22. **[Phone]** Twenty strokes in every direction, including fast ones, double taps and ones that start outside the paper, never scroll, bounce, refresh, zoom or select anything. On Android with gesture navigation, a stroke begun on the two main panels does not trigger Back.
23. **[Phone]** The line keeps up with the finger on an Expert flake with ten cuts, and the proposal shows within 0.3 seconds of lifting.
24. **[Phone]** Someone who has not used it makes a flake they meant to make, without help. The CEO says whether drawing on the close-up feels right. Stage 2 starts after that.
25. With the keyboard alone, a person can make a Line with a corner and a Curve, move a dot, cancel, turn, change view, undo and redo. Focus is always visible.
26. Messages, the scale's sentence, dot names and the Turn position are exposed to screen readers. The contrast figures under "Look" are met. With reduced motion set, Turn does not animate.
27. No button on the page does nothing, and none names a later feature.

**Center cuts** (numbered apart so other numbers stay)

- **C1.** On an uncut flake, a Freehand line across both main panels about 24 mm from the center waits with the middle tinted. Cut leaves one hole and an unchanged outside.
- **C2.** The same line 80 mm out waits with the outside tinted. In both cases Flip cut moves the tint to the other piece, and Cut removes exactly the tinted paper.
- **C3.** Lines that bite, notch or trim a corner wait with their one piece tinted, and offer no Flip cut.
- **C4.** After a hole, a second line nearer the outside than the old hole, but still near the center, gives one larger hole. A bite on the hole's edge changes its shape. In every case the flake has exactly one hole around the center, or none.
- **C5.** A line from the hole to the outside is refused with its message, and nothing changes.
- **C6.** One Undo after a center cut restores the whole flake, and Redo cuts it again. Undo while the line waits takes back a Flip first.
- **C7.** Line and Curve can make a splitting line, move its dots, flip and cut. By keyboard, Flip cut is reached by Tab, and which piece falls away is announced.
- **C8.** Criterion 20 holds with at least 120 random designs that have a center hole: paper matches screen, limits are met, and they reload the same.
- **C9.** A circle drawn around the center in the whole view gives a centered hole. One with a radius of 45 mm also waits with the middle tinted.
- **C11.** After a Freehand stroke, Cut makes exactly the line and tint shown. Moving any dot changes it, and dots are never closer than 28 pt.
- **C12.** With a line waiting, a new stroke replaces it without Cancel, in all three tools. One Undo brings the old line back, and no cut is made. A Freehand line drawn again from about its own start, 8 pt off on average each way, moves a dot less than 1 time in 10, and sliding an end dot along its edge moves it at least 9 times in 10.
- **C13.** A Freehand line that leaves too thin a strip waits dashed. Moving a dot can make it cuttable.
- **C10.** The printed page for a flake with a hole folds and cuts to the same flake, and its steps still make sense.

**The difficulty scale.** Points are not on the page, so a tester reads them from the test report.

- **S1.** Before tightness, a straight cut scores 3, a petal of one curve 4, a diamond 5, the House 7 and the Tree 13. The Heart scores the same at all three heights, with no straight lines.
- **S2.** After trimming a corner with one line, trimming the same corner again further in leaves "1 cut" and the same points before tightness. Two cuts joined by a third are counted by the separate cut lines left.
- **S3.** For at least 50 designs, the same finished outline made in a different order, or in fewer or more cuts, gives the same points, label and count.
- **S4.** The same cut drawn in any of the twelve panels, in either Turn position or in the whole view, gives the same points, label and count.
- **S5.** 15 points is Easy, 16 Medium, 25 Medium, 26 Hard, 40 Hard and 41 Expert. At 15, 25 and 40 the bar is full to exactly one, two and three quarters. At 20 it is filled to three eighths. At 60 and at 100 it is full.
- **S6.** A flake with its thinnest strip at 9, 7 and 5 mm, all else roomy, adds 0, 3 and 6. So does one with its smallest opening at 11, 8 and 6 mm, and one with its tightest bend at 6, 4.5 and 3.5 mm. A flake with all three at the tightest adds 6, not 18. One straight cut that leaves a 5 mm strip is Medium, with 16 points. One petal with a 3.5 mm bend is Easy, with 10.
- **S7.** Adding a 0.5 mm step or nick to a line changes no points. A corner of 20 degrees adds none, and one of 30 adds 1. A curve turning 170 degrees scores 2, and one turning 200 scores 4.
- **S8.** A waiting cut that can be made shows its added part and the new label before Cut, and the count does not change. After Cut, the solid bar and label are exactly those shown. Cancel puts the scale back.
- **S9.** A waiting cut that makes the flake easier shows the part that would go, and the lower label. After Cut, the bar and label match it.
- **S10.** While a line is unfinished, dashed or refused, the scale and count are those of the current flake.
- **S11.** A flake of at least twelve separate cuts can be made. No cut is refused, and no message or question appears, because of the number of cuts or the label.
- **S12.** Tapping or clicking the scale does nothing, and Tab skips it. A screen reader reads one sentence with the label and count. It is announced once after each Cut, Undo, Redo and New flake, and never while a dot is dragged.
- **S13.** At all phone sizes the four labels and "12 cuts" fit on the scale's row without clipping. In a grayscale screenshot, the current label, the solid part, the part to be added and the part that would go can each be told apart.

### Stage 2: the rest
**Shapes and Surprise**

28. The Shapes sheet lists House, Tree and Heart only. Each can be previewed, moved to both kinds of crease, resized, cut and cancelled, with the close-up wholly visible above the sheet at all phone sizes. In both Turn positions the first preview is on the centered crease when it fits there with 8 mm of paper all round, and a first House, Tree or Heart on an uncut flake is Easy at every height.
29. In Surprise, all three drawing tools and all three shapes cut the triangle. Until Unfold, no picture, screen reader text or button shows the flake. The scale works as in Design.
30. Switching mode in both directions leaves cuts, scale, count and Undo unchanged. The same proposed cut gives the same flake in either mode. The same Freehand stroke may be tidied up to about 1 mm differently, because the triangle is drawn larger, and a loop midway between two folds may go to either.

**Unfold, print, save**

31. Unfold plays in at most 2 seconds and ends on the flake designed, with its label and cuts in one line, the same as on the scale. With reduced motion there is no animation. Keep designing returns to the same mode, view, tool, cuts and Undo. After New flake, neither Undo nor Redo brings the design back.
32. With steps, the printed page is the same as before this change for the same design. Pattern only has no steps, and its fold lines, letters, cut lines and hatching are identical in place and size. Both are one page on Letter and on A4.
33. The fold-and-cut check in criterion 20 passes for both printed versions, for designs that mix shapes, Freehand, Line and Curve.
34. **[Phone]** Print opens the phone's print window with one page, and Save picture gives a picture the person can find and open.
35. **[Paper]** One flake at the limits, with a 4 mm strip, a 5 mm opening and a bend of 3 mm radius, can be cut with ordinary scissors and unfolds without tearing.

**Computer, access, clean-up**

36. At 1280 by 720 and 1024 by 768 the whole flake and all controls are visible without scrolling, with no Turn button. Drawing in any of the twelve panels gives the same flake within 0.5 mm.
37. At 768 by 1024, and on a phone on its side (844 by 340), nothing overlaps or is cut off, and drawing never scrolls the page.
38. The full journey, from first cut through shape, Surprise, Unfold, Print and Save, works by keyboard alone, by mouse alone and by touch alone.
39. Criteria 21, 26 and 27 hold for every Stage 2 screen and sheet. One exception: while the Shapes sheet is open, the close-up may shrink to about 2 pt per mm on the shortest phones.
40. The old screen is gone: no side-by-side triangle and flake, no row of four tools, no Start over, no difficulty selector, and none of its code, styles or tests remain. `npm run check` passes.
41. On a phone, the Back button or gesture closes an open sheet, Print or Unfold screen first, and keeps the design. Tested in Chromium, and **[Phone]** by hand.

### Spec 001's criteria
Spec 001's Difficulty section no longer applies. "One set of paper limits" replaces it.

| | Criteria of spec 001 |
|---|---|
| **Still apply, unchanged** | 2, 8, 10, 13, 14, 20, 25. Numbers 13 to 16 still need real paper, and use the page with steps. |
| **Still apply, changed** | **9:** "one piece containing the center" is one piece around the center, which may have a hole, and the limits are the one set. **15, 16:** an easy flake is one the scale labels Easy. **21:** the count is announced as part of the scale's sentence. **4:** the messages are those above. **5:** "both views" is now the flake, or the triangle in Surprise. **6:** New flake replaces Start over, Redo is added, and there is no change of difficulty. **7:** designs also come from strokes on the open flake and include bends, in the numbers of criterion 20. **11:** holds for both printed versions. **12:** holds with steps on. **18, 19:** the tasks are those in 25 and 38. **24:** Safari on iPhone and Chrome on Android must be confirmed, not only reported as untested. **26:** the button is Keep designing. **27:** the format also holds bends and no difficulty, and the limits are the one set. |
| **No longer apply** | **1**, replaced by 2, 10, 11 and 28. **3**, because the number of cuts has no limit (S11). **17**, replaced by 35. **22**, replaced by 36 and 37. **23**, replaced by 21. |

## Concerns
The change lead accepted recommendations 1 to 9. Numbers 10 to 12 are new with the scale: 11 and 12 are decided, and 10 is still open. Two notes:
- **On 1:** Stage 1 goes to the CEO as a private page. It runs inside a frame, so printing and saving there are not evidence for criterion 34.
- **On 4:** the engineer proves bends (criteria 8, 14 and 20) before building the screen, and stops to report if they cannot be met.

1. **How does Stage 1 reach the CEO's iPhone?** An HTML file sent to an iPhone may open as a preview where drawing does not work. A link needs a host, and the intent rules out a public website. **Recommend** a private link only the CEO can open, tried on an iPhone first. If the host shows the page inside a frame, touch, printing and saving may behave differently, so note that with the results.
2. **iPhone Safari does not show the "leave page?" prompt**, so closing or reloading loses the design without warning. Spec 001 accepted losing it because of that prompt. On Android the Back gesture from the drawing screen also leaves the page, and whether Chrome asks first is unconfirmed. Keeping the design on the device would change "It stores nothing". **Recommend** accepting it here and asking the PM to put it to the CEO.
3. **The bend limit is my estimate.** No paper has tested 3 mm. **Recommend** building with it and adding criterion 35 to the paper trial.
4. **The trial did not cover bends.** It only shows that straight-line strokes fold correctly. Keeping bends in Freehand is the largest unknown, and without it every arch is flattened. **Recommend** that the engineer proves criteria 8, 14 and 20 before building the screen.
5. **Sliding a loop to a crease changes what was drawn.** It avoids refusing the most natural first try, a circle in the middle of a panel, but may surprise. **Recommend** keeping it and watching for it in the iPhone trial. The fallback is to refuse it with the "start and finish at an edge" message.
6. **Dragging the end of an unfinished Line adds a corner. It does not move the end.** The layout asks for both, so I chose by whether the line is finished. **Recommend** checking this with the CEO in Stage 1.
7. **The whole view is in Stage 1.** You described Stage 1 as the close-up only, but a small flake that ignores a tap would be a dead button. **Recommend** keeping it. If it moves to Stage 2, so do criterion 16 and the whole-view part of 4.
8. **Three things differ from the sketch.** Smaller and Bigger are added to the Shapes sheet, because the first version has them. An upright tablet uses the phone screen, because its close-up is much larger for a finger. Pattern only keeps the two short notes. **Recommend** accepting all three and pointing them out in the Stage 2 demo.
9. **Drawing by screen reader alone is still not possible**, as in the first version. Shapes can be placed and cut. **Recommend** accepting it and saying so at release.
10. **The points and bands are untested.** Nobody has checked on paper that an Easy flake is easier to cut than a Medium one. **Recommend** cutting one flake of each label in the paper trial and adjusting the numbers after it.
11. **A first flake is no longer held to roomy limits.** A newcomer can now make a 4 mm strip with their first cut. **Decided:** allow it, and never call such a flake Easy. The lowest total for the tightest flakes is 16, which is Medium. Watch for it in the paper trial.
12. **Freehand wobble may add points.** QA found that a small circle or heart drawn by hand often changed label, mostly because tidying made one tight bend. **Decided:** a tight bend adds its points but does not by itself make a flake Medium; only a thin strip or small opening does. Compare hand-drawn shapes again in the iPhone trial.

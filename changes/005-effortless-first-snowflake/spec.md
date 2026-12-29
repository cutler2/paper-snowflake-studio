# Spec: Make the first snowflake effortless

Status: approved by change lead, 2026-12-28. The design changed on 2026-12-29 after the CEO tried it, and the change lead approved that too. This text has the changes worked in.

**What holds.** The part "The design", up to "The older spec", is the whole current design and is what is tested. It wins over specs 002 to 004 and over the older spec below it. `layout.html` shows an earlier design. Everything else in specs 002, 003 and 004 holds unless changed here. Units, terms, **phone sizes** and **computer sizes** are those of spec 004.

# The design

## A. The designer

**On a phone, from top to bottom**
1. **Top row:** home on the left, and beside it the **meter**, from the first cut on. Nothing else is in this row.
2. **One line of words** above the paper.
3. **The paper,** opening on the whole flake, as large as fits and centered. Only while zoomed do two round buttons lie in its corners.
4. **View row,** just below the paper. The view buttons are at its left end: small outlined pills, visibly lighter than the tools, at least 44 pt to touch. **Undo and Redo** are at its right end.
5. **Tool bar:** one joined control with two halves, Draw (with its menu) and Shapes. While a line waits its place holds Swap sides instead, if the line splits the paper in two.
6. **Next step:** one large filled button, alone but for X.

| State | View buttons | In the corners of the paper | Tool bar | Next step |
|---|---|---|---|---|
| Whole flake | Zoom, Folded | Nothing | Draw, Shapes | Done, once there is a cut |
| Top | One switch: Whole, **Top**, Center | Small whole flake, Rotate | Draw, Shapes | Done, once there is a cut |
| Center | The same switch: Whole, Top, **Center** | Small whole flake, Rotate | Draw, Shapes | Done, once there is a cut |
| Folded | Zoom, **Folded** | Nothing | Draw, Shapes | Unfold, once there is a cut |
| A line waits, in any of these | As in that view | As in that view | Gone, space kept. Swap sides if the line splits the paper | X, then Cut |
| Shapes sheet open | Whole flake: Zoom. Top or Center: the switch. Folded: none | As in that view | The sheet | Cut it out, in the sheet |

Bold is marked as on. Undo and Redo are there in every state once they have come. The meter is there whenever the paper has a cut, so not after undoing every cut or on a new flake.

**The views**
- **Zoom** opens Top, which shows the two panels at the top. All pieces are the same, so a waiting line and its dots are shown on them. **Whole** always leads to the whole flake and brings Zoom and Folded back. Pressing the part of the switch that is on does nothing.
- **Folded** shows the triangle that is really cut, and pressing it again opens the paper. The open flake never shows there until Unfold.
- **Center** is Top at twice the size. Opening Shapes there leads to Top.
- Zooming takes no longer than 0.25 seconds, and does not animate with reduced motion. After a cut the view stays where it was.
- **New flake** opens on the whole flake. Coming back from the title keeps the view.

**The corners, in Top and Center on a phone only**
- **The small whole flake** is at the top left, about 72 pt wide, or smaller on low screens. It shows every cut, and the waiting line or shape, at once. It is turned as the large one is and marks the part in view: the two panels in Top, a ring in Center. Tapping it leads to the whole flake. It is named "Show the whole flake".
- **Rotate** is at the top right, the same size and round.
- They cover no part of the two main panels in Top, in either rotation. A stroke may pass under them without stopping.
- A waiting line's dots, and a shape's handle, are not under them. If a dot would be, the dots go to a copy of the line where all can be taken. In Center there may be no such copy. The line then stays where it was drawn, and a dot under a corner is not shown, like one out of view. A line with only one dot never moves for this. When the drawing area changes size, as when a phone is turned, the copy is chosen again.

**Undo and Redo** are a pair, each a round, curved arrow with no straight tail, bending over to the left for Undo. They come together with the first cut and stay from then on, also after undoing every cut. New flake starts afresh, so they come again with its first cut. The one with nothing to do is greyed out and cannot be pressed, but keeps its place. The keys for Undo work from the start.

**The meter** looks as it did before this change (`origin/main`): the bar, the four level names, the dark marker and the count of cuts, at the same size. It comes with the first cut, its space is kept before that, and it shows what a waiting line or shape would do. The spoken sentence after each cut stays.

**Buttons**
- With no cut and nothing waiting, the next step's space is empty. No button is shown that cannot be pressed, except Undo or Redo with no step, and Cut while a waiting line or shape cannot be cut, which says why.
- **X** is named "Drop this line" for a screen reader, or "Drop this shape" on a computer while a shape waits.
- **Swap sides** makes the other part fall away.
- Done and Unfold do the same: the unfolding, then the finish page.
- Only the next step has the dark fill.

**The smaller part falls away.** When a new line splits the paper in two, the part with less paper falls away first, and Swap sides gives the other. A loop drawn round the center still means the center. A line that spans less than half of the way between the two folds never runs across if it can be cut in another way that takes no more than half of the paper. How designs that are already made load does not change.

**On its side:** the paper is on the left. The rest is in one column on the right, in the same order, with the words first.

**On a computer:** always the whole flake, with no zoom, small flake, Rotate or Folded button. Below the paper are the words, and under them Swap sides, with Undo and Redo at the right end of that row. The panel has, from the top: home and the count of cuts, the meter, the three drawing tools and the shape sets as one group, the folded picture once there is a cut, and the next step, alone. Print is not there. While a line waits, the tools are dimmed and cannot be pressed, and X and Cut take the place of Done. While a shape waits, the shapes stay usable, and X and Cut it out take that place.

| Hint | When |
|---|---|
| "Draw on the paper" | No cut and nothing waiting, with any tool |
| "Draw another cut" | At least one cut and nothing waiting |
| "Dotted lines show the paper you cut away" | The same, in Folded |
| "Tap Cut, or move the dots" | A line waits and can be cut |
| "The blue part falls away" | It splits the paper in two |
| "Drag on to add a corner" | A Line that is not finished and cannot be cut yet |
| "Tap Whole to see your line" | In Center, a line waits out of view |
| "Tap Top to see your shape" | In Center, a shape waits out of view |

Other hints stay as they were, if their state still exists. With a mouse "Tap" reads "Click". No word or name says "Turn": it is Rotate everywhere.

## The finish page
- It opens by unfolding the whole flake, each time.
- **The level** is one plain word under the flake, such as "Expert", in normal text. No meter, count, picture, badge or star. It is read out, and cannot be pressed or focused.
- **Folded** is a small button below it, looking like the one in the designer. It folds the flake up to the triangle and is then marked as on. Pressing it again plays the unfolding again. With reduced motion the pictures simply change. It changes nothing in the design, the saved picture or the print.

## B. The demo
- **A screen of its own,** not the designer: a plain picture, not paper to draw on. It cannot touch the person's flake.
- **Always there:** "Demo" and "1 of 3" at the top left, **Skip** at the top right. A note above the picture, one large filled button below it. Nothing else.

| Step | Picture | Note | Button |
|---|---|---|---|
| 1 | The whole flake, a dot tracing a diamond that repeats six times | "One cut repeats all the way around" | "Cut" |
| 2 | The six diamonds are gone and the paper folds itself up | "Folded paper keeps the surprise" | "Unfold" |
| 3 | It unfolds, then becomes the printed page | "Print it, then fold and cut the real one" | "Make my own" |

- The picture uses the drawing and unfolding there already is. Each change takes at most 1.5 seconds and never delays a tap. With reduced motion the pictures simply change.
- **It plays** the first time Design is pressed on a device, and from **Play the demo** in How it works. Starting it marks it as seen. Only that is stored. If storage fails, it plays once each time the page is loaded.
- **Skip, Make my own, Escape and Back** all end it. The first three lead to the designer, on the flake as the person left it or on blank paper. Back leads to the title.
- Focus goes to the button on each step, and each note is spoken once.

## Removed
The cut drawn ready in the designer, its quiet screen, trace and Skip, the step back, the replay and Back to my flake, Folded, Center and Turn as round buttons over the paper, the name Flip cut and its old place, Print in the designer, and the full scale on the finish page, with their code, styles, words and tests.

## Criteria
**Part A, the designer**
- A1. In every state of the table, at every phone size, upright and on its side, exactly the controls named are shown. Nothing scrolls, clips or overlaps. Nothing lies over the paper but the two corner buttons, in Top and Center.
- A2. The designer opens on the whole flake, also after New flake. The flake is at least 300 pt across at 390 by 664.
- A3. Between any two states of one size, no control that is in both moves by even 1 pt, and nor does the paper's area. There are two exceptions. The view buttons share out their part of the view row between them. And on an upright phone the paper's area is about 40 pt shorter while the Shapes sheet is open, and the view row moves with it. The corner buttons are then a little smaller.
- A4. A line drawn in the whole view, in all twelve panels, waits as a cut. Zoom then shows it, with its dots, whole and reachable. X leaves the paper as it was.
- A5. Swap sides appears only when a line splits the paper, and swaps the blue part. Its place overlaps nothing.
- A6. Zoom, Whole, Top, Center, Rotate and Folded lead where the table and "The views" say, and Folded never shows the open flake until Unfold.
- A7. The meter is there from the first cut on, and never before it. The finish page names the same level in one word.
- A8. Only the next step is filled. In a grayscale screenshot, tools, view buttons and next step can be told apart.
- A9. By keyboard alone a person can draw, cut, swap, drop, zoom and finish, with focus always visible, whole and never lost.
- A10. On a computer everything is as described, at every computer size.

**Part B, the demo**
- B1. With empty storage, Design opens the demo with exactly the words above. Afterwards, and after a reload, Design opens the designer. With storage that throws, nothing breaks.
- B2. Three taps lead through it to the designer on blank paper. Each way of ending it leads where it says. A double tap counts once.
- B3. Played from How it works with a flake under way, waiting line included, the flake is afterwards exactly as it was.
- B4. At every size all of it fits, and with reduced motion two screenshots a second apart are identical on each step.
- B5. Nothing under "Removed" remains, and `npm run check` passes.

**The meter, Folded on the finish page, and the part that falls away**
- C1a. At every size the meter is whole and legible, and moves nothing when it comes.
- C1b. Its level equals the one on the finish page, and a waiting line or shape shows its effect.
- C2a. Folded on the finish page shows the triangle, and back again, by touch and keyboard, at every size, with a double tap counting once.
- C2b. The picture saved and the page printed are the same with it on.
- C3a. Of 400 random small hooks, arcs and lines each, no new line starts by taking more than half of the paper, and none that spans less than half of the way runs across if there was another way that takes no more than half.

**The rows, and the level**
- D-a. At every size and in every state of the table, the view row fits with all its buttons, and nothing overlaps or is clipped. Undo and Redo never move once shown, but with the row while the Shapes sheet is open (A3).
- D-b. The meter is the same picture as on `origin/main` for the same flake, but for its width on a phone.
- D-c. The word on the finish page names the same level as the meter, is read out, and cannot be focused.

**The zoomed views**
- E-a. At every phone size, in Top and Center, both rotations, blank, with cuts, with a waiting line and with a shape, the switch, the small flake and Rotate are as described and nothing is clipped. No dot that is shown, and no handle, is under a corner button, also after the phone is turned.
- E-b. From any view, any other is at most two taps away.
- E-c. The small flake matches the large one after a cut, Undo, Redo, a moved dot and a dragged shape.
- E-d. "Turn" is nowhere in the words or names.

## Decided by the change lead
1. **Swap sides is a button, not a tap on the other side.** A tap there already adds a corner with Line, and near a dot it takes the dot. People may also not find it.
2. **The view buttons stay while a line waits,** because that is when small dots are hard to move.
3. **Done, Undo and Redo are not shown before the first cut,** so that the first screen has only what works.
4. **Zoom stays beside Folded while the paper is folded,** so that Center is two taps away and Folded keeps its place.
5. **On step 2 of the demo the paper folds up first,** so that Unfold makes sense.

# The older spec, of 2026-12-28

**Only this still holds below:**
- **"Any line becomes a cut",** where "close-up" means Top, and with "The smaller part falls away" above added.
- **"Print".**
- **The words not changed above:** the table of messages, "Play the demo" and "With folding steps". The hints and the words for screen readers there no longer hold.

**Of criteria 1 to 31, these hold:** 9 to 16 (joining), 29 (Print), and 19 for the messages and for "fold line" being in no hint. In 10, strokes that "The smaller part falls away" changes are excepted. `plan.md` counts them. **These no longer hold:** 1 to 8, 17, 18, 20 to 28, 30 and 31. A1 to E-d take their place. Every section that no longer holds says so in its heading, and is kept only as a record.

Its terms: the **quiet screen** is the designer before the first cut or Skip, the **demo cut** is the diamond that waits on it, and a **replay** is the demo on separate paper, while a flake is under way. **Stage 1** is everything up to the first Unfold, and **stage 2** the replay and Print.

## User flow (no longer holds)
1. **Design** opens the designer. A diamond is already drawn on the paper, and a moving dot traces it.
2. Tap **Cut**, draw your own line, choose a shape, or tap **Skip** for blank paper.
3. After the first cut the view steps back to the whole flake and returns. The other buttons arrive.
4. Cut more, then **Unfold**, then **Print**.
5. **How it works** has **Play the demo**. With a flake under way, **Skip** or **Back to my flake** returns to it.

## Behaviour and visual direction

### All new or changed words (only the messages, "Play the demo" and "With folding steps" hold)
| Shown | Where or when |
|---|---|
| "Skip" | Quiet screen, top right |
| "Play the demo" | How it works |
| "Back to my flake" | Replay, once its quiet screen has ended, while nothing waits |
| "With folding steps" | Print, first picture. Was "With steps" |

| Hint | When | Was |
|---|---|---|
| "Tap Cut, or draw your own" | The demo cut waits, unchanged | New |
| "Draw a line anywhere" | No cuts and nothing drawn, with any tool, also in Folded | "Draw from one fold line to the next", "Drag from a fold line to start" |
| "Cut again, or unfold it" | At least one cut and nothing drawn, with any tool | The same two |
| "Every cut repeats all the way around" | The same, in a replay | New |
| "Drag on to add a corner, or tap Cut" | Line, not finished, and it can be cut | "Drag on to add a corner, or to an edge to finish" |
| "Drag on to add a corner" | Line, not finished, and it cannot be cut yet | The same |

All other hints stay, "Dotted lines show the paper you cut away" in Folded included. With a mouse, "Tap" reads "Click".

| Message | When | Was |
|---|---|---|
| "Draw on the paper." | A line wholly off the paper | "Scissors have to start and finish at an edge…", which is never shown again |
| "Draw a line first." | Cut pressed with nothing waiting | "Make a cut first." |
| "Your line crossed a fold, so only one part of it is used." | A line across folds, of which one part is taken. It has room in two lines at 360 wide | "Your line crossed a fold, so one part was cut and the folds repeat it. Move the dots or draw it again…" |

| For screen readers | When |
|---|---|
| "A first cut is ready." | Once, when the demo cut appears |
| "Skip the demo" | Name of Skip |
| "Blank paper." | Skip pressed, outside a replay |
| "Your flake is back." | A replay ends and the designer stays open |

### When the demo plays (no longer holds)
- It plays the first time the designer opens on a device. **Opening it is what marks it as seen**, so nobody is shown it twice unasked.
- Only that mark is stored, on the device. If storage throws, is missing or is cleared, the demo plays once each time the page is loaded. Nothing else changes and no error shows.
- **Home or Back** during it leads to the ordinary title. Design then returns to the quiet screen as it was left, with what waits. **Reload** ends it, and the designer then opens on blank paper with every button. **New flake** never plays it.

### The demo cut (no longer holds)
- It is an ordinary Freehand line on the centered crease, with its points 44, 58 and 74 mm from the center and its corner 13 mm out. It can be cut from the first moment, also in the middle of a trace.
- **The trace:** a dot runs along the line in 1.5 seconds and draws it, then the blue part appears and rests. This repeats every 7 seconds. It is only a picture: the whole diamond waits all along.
- **The trace ends** at the first touch or click anywhere in the designer, any key, or focus in the drawing area. Coming back from the title starts it again if the demo cut is unchanged.
- **Its dots show only once the trace has ended.** The touch that ends it cannot take a dot, because none was visible. A drag draws a new line, and a tap only stops the trace.

| While it waits | What happens |
|---|---|
| Draw | The new line replaces it. Cancel appears |
| Move one of its dots | It becomes the person's own line. Cancel appears |
| Choose a shape, or another tool | It is dropped, as any waiting line is today |
| Open Shapes and close it, choosing nothing | It still waits |
| Undo by key | Nothing. If it was replaced or changed, it comes back, one step at a time |
| Cancel or Escape, also after replacing it | Blank paper, and the quiet screen stays. The diamond does not return |

No Cancel button shows beside the untouched demo cut.

### The quiet screen (no longer holds)
- **It ends** at the first cut of any kind, or at Skip. After that nothing hides again, not even after Undo or New flake.
- **Hidden things keep their space.** Nothing visible moves when they arrive, and until then neither keyboard nor screen reader finds them. They fade in over 0.3 seconds and work at once.

| | Shown | Hidden |
|---|---|---|
| Phone, upright or on its side | Title button, Skip, small flake, Draw, Shapes, action row | Scale and count, Undo, Redo, Folded, Center, Turn |
| Computer | Title button, Skip, the three tools, the shape sets and shapes, action row | Scale and count, Undo, Redo, the folded picture and its caption |

- **Skip** lies over the space of Undo and Redo, at least 44 pt high. It drops whatever waits, closes an open Shapes sheet and moves focus to the drawing area. The view does not step back.
- The action row works as usual. Cancel and Flip cut show for a line that has them.

### The step back (no longer holds)
- It follows the cut that ends the quiet screen, on a phone in the close-up. It does not happen on a computer, in the whole view, or with reduced motion.
- 0.25 seconds still, 0.65 out to the whole view, 1 still, 0.65 back: 2.55 in all. The small flake stays as it is. The scale, Undo and Redo arrive at once, and the round buttons when the close-up is back.
- **Any touch, click or key ends it at once,** and then does what it would do in the close-up. A stroke begins under the finger. The second half of a double tap on Cut does neither.

### Any line becomes a cut (holds)
This applies to Freehand, Line and Curve, in every view, on a phone and a computer.

1. **Today's rules come first.** What they accept gives exactly the same cut. An end within today's reach joins as today.
2. **Any other end is joined** by a straight line to the paper's nearest fold or edge. An edge is the outside of the paper as it now is, or the side of an earlier cut. For each such end there are up to three ways: the fold to a point, the fold between points, and the nearest edge.
3. **The shortest way that can be cut is used,** counting what is added at both ends. A way that would make the line run from one fold to the other counts three times its length, because it takes off the whole outside or middle.
4. A join never crosses the line itself or leaves the paper. If no way can be cut, the line waits dashed, joined the shortest way, with that reason. Its dots can put it right.

| Drawn | Result |
|---|---|
| A line across folds, such as a zigzag | Folded and split as today. If no part is a cut, the longest part is joined, then the others at least half as long |
| A closed loop | As today: slid to a fold. If it fits on neither, it is refused with the reason at the nearest fold. It is never joined |
| A line partly off the paper | The part on the paper counts, as today |
| A line wholly off the paper | Refused: "Draw on the paper." |
| A tap | Nothing, as today |
| A mark under 6 mm that today's rules refuse for not reaching an edge | Not joined. "That is too small to cut through 12 layers. Make it bigger." |

**What is seen**
- **Freehand:** on lifting the finger, the waiting line includes the joins, and its end dots lie on the fold or edge.
- **Line and Curve:** the dots stay where they were put. The joins are drawn on from the end dots like the rest of the line, with the blue part, and follow as dots move. Cut includes them.
- **Line:** Cut is available after the first drag if the line can be cut. Dragging on still adds a corner, until the end is taken to an edge. Joins count toward the 8 parts. If there is no room for one, today's "One line can have up to 8 parts" message stays.
- **A Freehand end dot** left off an edge is joined in the same way.
- **In Folded,** only what is on the triangle counts, as today.
- **In Center,** a join may run out of view. The cut is the same as in the close-up.

**Refusals that stay, with today's words:** too near the center, tiny middle, joining the center hole to the outside, strip too thin, too small, crossing itself, meeting an edge part way, too many parts, a bend at its limit, and all those for shapes.

### One dark button (no longer holds)
Only the next step has the dark fill, and only when it can be pressed.

| Screen | Dark | Beside it |
|---|---|---|
| Designer, a line waits | Cut | Cancel, Flip cut |
| Designer, no cuts and nothing waits | None. Cut is there, unavailable | |
| Designer, cuts and nothing waits | Unfold | Print, on a computer |
| Shapes sheet, or a shape waiting on a computer | Cut it out | |
| Replay, quiet screen ended and nothing waits | Back to my flake | |
| Your snowflake | Print | As today |
| Print | Print | |
| Title and How it works | Design or Keep going; Start designing or Keep going | Play the demo is outlined |

- **Unfold is not shown until there is a cut.** Cut holds its place. On a computer the same goes for Print. This is also so after Skip, New flake, and undoing every cut.
- **Draw** is outlined. A chosen tool, set or shape, and Folded and Back while on, get a thick blue outline on pale blue, as the chosen picture on Print has. The tool menu does the same.

### Folded, beside the paper (no longer holds)
- On a phone, Folded is a round 60 pt button in the lower right corner of the drawing area, with Turn above it and Center above that, 8 pt apart. The tool row keeps Draw and Shapes.
- **It is in the same place** in the close-up, Center, the whole view and Folded, so one place leads in and out. In the whole view and in Folded it is the only round button there. It hides while the Shapes sheet is open, as today.
- It covers no part of the two main panels, the flake in the whole view, or the folded triangle, at any phone size, also on its side.
- Everything else about it stays. It never shows the open flake until Unfold.

### Playing it again (no longer holds)
- **Play the demo** and Start designing (or Keep going) stand side by side in one row at the bottom of How it works, equally wide, Play the demo first. On a phone on its side and on a computer the row is centered.
- It closes How it works and opens the quiet screen with the demo cut, Freehand, in the close-up.
- **A flake is under way** if there is a cut, something of the person's own waits, or Undo or Redo has a step. Otherwise there is nothing to return to: this is the ordinary first screen, the paper is theirs, Skip gives blank paper, and no Back to my flake appears.
- **With a flake under way it is a replay,** on separate paper. **Skip**, and after the first cut **Back to my flake**, return the person's cuts, view, Turn, tool, shape set and size, Undo and Redo steps, and waiting line with its dots, or shape on a computer. The replay's paper is gone.

| In a replay | |
|---|---|
| Draw, cut, Undo, Redo, Folded, Center, Turn | Work on the replay's paper only |
| Unfold and Print | Not shown. Back to my flake is in their place, also after undoing every cut |
| The browser's own Print | Prints the paper on the screen |
| Home and Back | End the replay. The title shows the person's flake |
| Reload | Loses the flake, with today's warning if the person's flake has cuts |

### Print (holds)
The switch "Include folding steps" is gone. The two pictures are the only choice, with folding steps first and chosen at the start. The last choice is kept until the page closes, as today. Arrow keys change it. The printed page does not change.

### Keyboard, screen reader and reduced motion (no longer holds)
- Focus on opening the designer goes to the title button, as today. Tab then reaches Skip, the drawing area, its dots, the small flake, Draw, Shapes and Cut.
- **Enter** on the drawing area cuts the demo cut, like any finished line. For a Line that is not finished, Enter where the last dot was placed cuts it. A second Enter within 0.3 seconds does not count.
- After the first cut, focus is in the drawing area and the scale's sentence is spoken, as today. After Back to my flake, focus is in the drawing area.
- **Reduced motion:** no trace, no step back and no fade. The diamond and its dots are there at once.
- Contrast and touch areas are those of spec 002, "Look". A chosen thing is marked by more than color.

## What is removed (no longer holds)
- **Behaviour:** the dotted example, the refusal of a line for not reaching an edge wherever it can be joined, Folded in the tool row, and the switch on Print.
- **Code and styles:** all that only those used, such as the `start` drawing and its turned copy, `#steps` and its styles. The check that ends lie on an edge stays for loaded designs.
- **Words:** those in the "Was" columns, "With steps" and "Include folding steps". `README.md` no longer says that the page "stores nothing": it stores only that the demo was seen.
- **Tests:** those of the dotted example, the old hints, the switch and the empty storage are replaced. Tests that expect a refusal for not reaching an edge now expect a cut.

## Acceptance criteria (only 9 to 16, 29, and 19 in part)
**[Phone]** is reported per phone, and unconfirmed until a person has done it. "At every size" means every phone and computer size.

**Stage 1: the demo and the quiet screen**
1. With empty storage, Design opens the quiet screen, with exactly the things under "Shown" at every size and the hint "Tap Cut, or draw your own". Nothing scrolls, clips or overlaps.
2. One press on Cut, at 0.5, 2 and 10 seconds, makes six whole diamonds and "1 cut", and the scale says Easy.
3. After the first cut, and separately after Skip, everything under "Hidden" is there. No text or button that was visible before and after, and no edge of the drawing area, has moved by even 1 pt. Before, Tab and the accessibility tree reach none of the hidden things.
4. The trace repeats every 7 seconds until a touch or key, and then never moves again on that visit to the designer. No dot shows before that. A drag begun where a dot would be draws a new line.
5. Each row of the table "While it waits" is as written.
6. After opening the designer once and reloading, there is no demo. After clearing storage and reloading, there is. With storage that throws, or none, criteria 1 to 3 pass and no error is logged. Storage holds one entry, and no request leaves the page.
7. Home and Back during the demo lead to the ordinary title, and Design returns to what was left. New flake shows blank paper with every button and no demo.
8. On a phone the step back shows the whole flake and ends exactly on the close-up, 2.4 to 2.8 seconds after Cut. At 0.5, 1.5 and 2.3 seconds, a press on Unfold, a stroke and an arrow key each end it at once and count. A double tap on Cut makes one cut and does not end it.

**Stage 1: any line**

9. The four drawings under "Any line becomes a cut" in `layout.html`, drawn with Freehand on an uncut flake, each wait as a line that can be cut, in the close-up at every phone size, on a computer, and in all twelve panels of the whole view. None runs from one fold to the other.
10. At least 1,000 random strokes that the version before this change accepts, on uncut and cut flakes, open and folded, give the same cut as before.
11. Of at least 1,000 random open strokes on an uncut flake, 6 mm or longer, that do not cross themselves and were refused for not reaching an edge, none is refused for that now. The report lists how many became cuts, and the reasons for the rest.
12. On an uncut flake, a line straight across that stops 8 mm short of the far fold, 30 mm from the center, makes a center hole. After a cut, a line that ends 8 mm from that cut's side, further from every fold and the outside, joins that side.
13. A Line and a Curve, each with both ends 8 mm or more from every fold and edge, can be cut after one drag. Their dots stay where they were put, and the cut removes exactly the blue part shown. A corner can still be added to that Line.
14. The same Line in Center and in the close-up gives the same flake within 0.1 mm. In Folded, a line that stops short of both folds becomes a cut, and nothing shows the open flake.
15. Each row of the table "Drawn" is as written. Every refusal that stays can still be triggered, with its words, and changes nothing.
16. Every joined cut in 9 to 14 meets the paper limits, reloads the same, and passes the independent fold-and-cut check. The waiting line shows within 0.3 seconds of lifting the finger.

**Stage 1: buttons and words**

17. In every state in the table "One dark button", exactly the button named is filled, and no other. In a grayscale screenshot, what is chosen can still be told apart.
18. With no cuts, no Unfold or Print is on the designer, and pressing Cut says "Draw a line first."
19. Every hint and message above appears when it says, word for word and unclipped at every phone size. The words "fold line" are in no hint.
20. At every phone size, in the close-up in both Turn positions, Center, the whole view and Folded, the Folded button is in the same place, whole and 60 pt, and covers nothing named above. A second press returns to the view and Turn position left, as in spec 003.
21. By keyboard alone, a person can cut the demo cut, skip it, or draw and cut their own Line from two places off the edges. Focus is always visible and never lost. Each spoken phrase is said once.
22. With reduced motion, two screenshots a second apart are identical on the quiet screen, and after the first cut.
23. **[Phone]** Two people who have never seen it make a cut, unfold the flake and reach Print with no help. Where they stop or ask is reported word for word.

**Stage 2: replay and Print**

24. How it works shows Play the demo beside Start designing or Keep going. At every size both are whole, at least 44 pt high, and nothing scrolls. Text at twice the size can all be reached.
25. With three cuts, one undone, a waiting line with a moved dot, Turn on and the Line tool, a replay ended by Skip, and one with two cuts ended by Back to my flake, each return exactly that: design, view, tool, dots, and every Undo and Redo step. The same holds from Center, the whole view and Folded, and with a shape waiting on a computer.
26. Each row of the table "In a replay" is as written. A replay left by Home or Back shows the person's flake on the title, and Keep going opens it as it was.
27. With nothing under way, Play the demo gives the ordinary first screen. Skip gives blank paper, and Unfold follows the first cut.
28. A double tap on Skip, Play the demo or Back to my flake does the same as one tap.
29. Print has no switch. By touch, mouse and keyboard, each picture can be chosen, and the printed page matches it. Both pages are the same as before this change.
30. **[Phone]** Someone finds Skip, and later Play the demo, without help, and their flake is still there.
31. Nothing under "What is removed" remains, the other criteria of specs 002, 003 and 004 still pass, and `npm run check` passes.

## Concerns (no longer holds)
All eight recommendations are accepted by the change lead. The CEO is told of 4, 5 and 7 with the demo, because they differ from the approved sketch or limit it.

1. **"Nearest" cannot be taken literally.** For the curve and the short line in the layout, the nearest places are on opposite folds, which would cut off the whole outside of the flake. **Recommend** the rule above, where such a way counts three times. The three is my estimate, to be adjusted in the first trial.
2. **Not every line can become a cut.** Tiny marks, lines that cross themselves and lines that leave too little paper are still refused. The intent allows this for cuts that tear, and I count the other two with them. **Recommend** accepting it.
3. **A long join can take more paper than expected.** It is shown before Cut. **Recommend** watching for it in criterion 23.
4. **Folded is lowest, not highest as in the sketch.** Only the corner is clear of the paper in every view, and this way it never moves. **Recommend** accepting it and pointing it out in the demo.
5. **With no cut, the sketch shows an unavailable Unfold, and this spec an unavailable Cut.** It removes the Unfold that does nothing, which the intent names as a problem. **Recommend** accepting it.
6. **The demo is marked as seen on opening,** to keep the intent's "at most once". Someone who reloads at once misses it, and can play it from How it works. **Recommend** accepting it.
7. **A flake cut in a replay cannot be kept, unfolded or printed.** Keeping it would need a choice between two flakes. **Recommend** accepting it.
8. **A stroke during the step back lands in the close-up,** not where it was aimed on the whole flake. It only waits, so nothing is lost. **Recommend** accepting it.

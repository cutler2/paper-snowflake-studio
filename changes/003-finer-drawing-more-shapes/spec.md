# Spec: Finer drawing and more shapes

Status: approved by change lead on 2026-12-28, with the answers under Concerns

Units and terms are those of spec 002: **mm** on the printed paper, **pt** on the screen, *panel*, *crease*, *edge*. The **frame** is the smallest upright box around one copy of a shape. **Size** is a shape's height in mm. The **close-up** is the phone's normal view of two panels.

Everything in spec 002 holds unless "What this replaces" says otherwise. `layout.html` decides where things go, and this spec decides how they behave.

## User flow
1. On a phone, the page opens as today, with two new buttons: **Center** above Turn, and **Folded** at the right of the tool row.
2. **Shapes** opens a sheet of six sets. Tap a set, then a shape. Drag the shape to move it, or its handle to resize it, then tap **Cut it out**.
3. **Center** shows the middle at twice the size. Draw the hole, adjust it, cut it, and tap **Back**.
4. **Folded** swaps the flake for the triangle that will really be cut. Draw there too, or tap Folded again or the small flake to go back.
5. On a computer, the sets, the handle and the clearer folded picture are in the one view. There is no Center or Folded button.

## Behaviour and visual direction

### Center (phone only)
- A round 60 pt button above Turn. It reads **Center**, and **Back** in a filled style while on. It shows only in the close-up and in Center itself: not in the whole view, Folded, Surprise, on a computer, or while the Shapes sheet is open.
- **What it shows.** The flake at 1.9 to 2.1 times the close-up's scale, in the same Turn position, with its center raised off the bottom. A circle of 17 mm around the center is wholly inside the drawing area, at least 30 mm shows above the center, and no button or small flake covers any part of a circle of 14 mm. All panels are equally strong, none faded.
- **What works.** Freehand, Line, Curve, Flip cut, Turn, Undo, Redo and New flake, exactly as in the close-up. Cutting stays in Center. Reach, tidying and paper limits keep their mm floors, so the same line gives the same cut. The dashed starting line is not shown.
- **Waiting lines** are kept going in and out, with their dots, tint, Flip choice and Undo steps. Dots go to the copy nearest the middle of the view. A dot outside the drawing area cannot be taken, and Tab skips it, until Back. Cut and Cancel still work.
- **Leaving.** Back returns to the close-up. So does opening Shapes. Tapping the small flake shows the whole flake, and tapping it again shows the close-up, not Center. Switching to Surprise or Folded also ends Center. Unfold only covers the screen, so Keep designing returns to Center.
- The change takes at most 0.25 seconds, or none with reduced motion. It is no Undo step.

### Folded view (phone, Design only)
- **Folded** is a toggle in the tool row, filled while on. Like the rest of the row, it is hidden while the Shapes sheet is open.
- The triangle fills the drawing area as in Surprise, center at the bottom. All three tools and all shapes work by Surprise's rules: only what is on the triangle counts, dots and shapes stop at the folds, and a loop across a fold is not centered.
- The small flake stays live in the corner. It shows the whole flake with every cut and the line or shape in progress. Tapping it does the same as tapping Folded. Turn and Center are hidden.
- Going back shows the close-up or whole flake, in the Turn position it was left in. From Center it is the close-up.
- A waiting line survives the switch either way, with the same place and Undo steps. With the Shapes sheet open, only the small flake switches, back to the open flake, and the shape keeps its place and size.
- **Kept apart from Surprise.** Surprise never shows the small flake, a Folded button, or any trace of either. Switching to Surprise ends Folded, and returning to Design always shows the open flake. As today, changing mode drops what waits.
- Growing the window to computer size ends Center and Folded. What waits stays.

### How the folded triangle is drawn
In Folded, in Surprise and in the computer's side panel:
- The **full uncut triangle** is a line of round dots, always in the same place and size, whatever has been cut.
- The **paper that remains** is solid white with a firm unbroken outline all round, folds included, at least 2 pt wide. It lies over the dots, so dots show only where paper is gone. Cut-away areas show the background, with no paper texture.
- The dots are no wider than the outline, with gaps at least twice their width. Dots against solid, not color, carry the difference. Both are at least 3:1 against what is beside them.
- Paper a waiting cut would remove keeps today's tint, inside the solid outline until Cut.
- The printed page, small flake, open flake and Unfold animation are drawn as before.

### Shape sets
| Set | Shapes, in order |
|---|---|
| Basics | Circle, Diamond, Triangle, Star, Hexagon |
| Winter | Snowman, Mittens, Skates |
| Holiday | Tree, Bell, Stockings |
| Faith | Nativity, Angel, Star of Bethlehem, Cross |
| Home | House, Heart, Family, Cat, Dog |
| Nature | Flower, Leaf, Bird, Deer |

- **Phone sheet**, top to bottom: the set tabs with **Close**; the shapes of that set in one row; **Cut it out**. It is no taller than today's 158 pt.
- The tabs scroll sideways like any native strip, with one finger, and the page does not move. Close stays put beside them. The chosen tab is always scrolled fully into view, and at every phone size part of another tab is cut off at the strip's edge, to show there is more.
- **Computer:** the tabs are two rows of three with nothing to scroll, then the shapes. The folded picture below stays at least 90 pt tall at 1000 by 600.
- The first opening shows Basics. After that the last set is remembered until the page closes. No shape is chosen on opening.
- Two quick taps on a tab choose that tab, although the strip slides under the finger. A quick tap elsewhere counts, also right after the sheet opens.
- Looking at another set changes nothing that waits. Choosing another shape replaces the one waiting.
- Shape buttons are pictures at least 30 pt high, with the name for screen readers, and as a tooltip with a mouse.

**Outlines**
- One closed silhouette, the same on both sides of the fold, with no inner holes. Simple enough to know at a glance and to follow with scissors: at most 16 lines and bends on the folded half. At its smallest size, nothing in the whole shape is narrower than 2 mm, except where it tapers to a tip.
- Mittens, skates and stockings are pairs joined at the fold. The cat, dog and deer are faces seen from the front. The bird spreads its wings. Cat and dog must differ in outline, not only in ears of a slightly different size: the cat has pointed ears and whiskers, the dog long hanging ears and a muzzle. The nativity is a stable, a star, and a child in a manger.
- The sketches show the subject, not the final line. Skates must be redrawn simpler. When detail and recognition pull apart, drop detail.
- House, Tree and Heart keep exactly today's outlines.

### Sizes
- Each shape has its own smallest and largest size, in whole mm, kept with the other numbers. At both, and at every whole mm between, it passes every paper limit on an uncut flake, on either kind of crease. No bend in it is tighter than a radius of 3 mm at its smallest size.
- Every range includes 24 to 30. House, Tree and Heart include 18 to 30, so existing designs stay valid. No size is over 40. Within that, go as small and as large as the limits allow.
- The first shape is 24 mm. Later ones start at the size last set by hand, held within their own range. If that fits nowhere, the shape starts at the largest smaller size that fits, tried in steps of 2 mm. Where it goes is as in spec 002. Only if its smallest size fits nowhere is no shape shown, with the message below.

### Drag to resize
- A chosen shape has a thin, unbroken frame and **one round handle**, 14 pt across, on one copy only. It is the copy nearest the middle of the view, or nearest the top when the whole flake shows. The outline is still dashed only when the shape cannot be cut.
- **Place.** The handle sits 14 pt outside the frame's corner, both ways, so its 44 pt touch area reaches at most 8 pt into the frame. It uses the lower right corner. If there it would be cut off or under a button, it uses the upper right, upper left, then lower left. In the folded triangle, corners on the paper side come first. It never changes corner during a drag.
- **Handle or shape.** A drag that begins in the touch area resizes. Outside the frame that area reaches further, 36 pt from the handle's middle, so that a near miss resizes instead of making the shape jump. Any other drag moves the shape, as today. A tap on the handle does nothing.
- **Resizing.** The handle keeps its distance from the finger. The shape grows or shrinks smoothly around its middle, which **never moves**, by handle or by keys. All copies, the small flake and the scale follow.
- **Where it does not fit**, the shape is not slid or stopped. It turns dashed with the reason, and becomes solid again as soon as it fits. This replaces the sliding of spec 002, so that the shape under a finger never jumps.
- At the smallest or largest size it stops, with a message.
- **Immediate:** see criterion 14.
- **Keys.** With the flake or handle focused, + and - change the size by 2 mm, stopping at the ends of the range. Resizing is still no Undo step.

### Messages and hints
| Case | Message |
|---|---|
| Shape fits nowhere, even at its smallest | "There is no room left for this shape. Undo a cut to make room." |
| Stopped at the smallest size | "That is as small as scissors can manage." |
| Stopped at the largest size | "That is as large as this shape goes." |
| Enters the area around an uncut center without going right across | "The center holds the flake together. Cut right across it to make a hole, or stay further out." |

| Hint | When |
|---|---|
| "Drag it to move, or the corner to resize" | A shape chosen |
| "Bigger or smaller, to any size that fits" | The handle is being dragged |
| "Dotted lines show the paper you cut away" | Folded, ready, with at least one cut. With none, the tool's usual hint shows |
| "Tap Back to see your line" | Center, with a waiting line that lies wholly outside the drawing area |

Once drawing begins in Folded, the usual hints show. Surprise keeps its own.

### Keyboard and screen reader
- Tab reaches Center, Folded, the tabs as one stop, the shapes as one stop, and the handle. Left and Right move between tabs, and between shapes, as shapes do today. Choosing a set does not choose a shape.
- Center is named "Center, closer view" or "Back to the close-up", and Folded is a toggle that says whether it is on. In Folded, the small flake is named "Show open flake" and the drawing area "Folded triangle".
- Changes are announced: "Center, closer view.", "Close-up.", "Folded triangle.", "Open flake." In Folded, shapes are "on the right fold line" or "on the left fold line".
- The handle is an adjustable control named "Size", with a value such as "House, 24 mm". Up and Down on it do the same as + and -. A phone's screen reader can adjust it without dragging.
- Each key step is announced with the size in whole mm. During a drag nothing is announced; the size is, once, on letting go. If it cannot be cut there, the reason follows.

### Look
Spec 002's "Look" holds for everything new: 44 pt touch areas, text at 4.5:1, and 3:1 for the handle, frame, tabs, shape pictures and folded outlines. A chosen tab, shape or toggle is shown by more than color.

### Saved designs
- Every design of versions 1, 2 and 3 still loads as exactly the same flake.
- A design with any of the 24 shapes, at any size in its range, saves and loads as the same flake. A size outside the range, or an unknown shape, is refused with a reason and never changed.
- An older copy of the page must refuse a new design as being from a different version, not misread it.

## What this replaces
**In spec 002's behaviour**

| Point | Now |
|---|---|
| Two stages: Center and shape sets "do not appear in any form" | They appear as above. Ideas, Keep the shape and "+" boxes still do not |
| Paper limits: "Shape heights offered 18, 24, 30" | A range for each shape |
| Small flake: "never covers the two close-up panels"; tapping it swaps views | Still so in the close-up and whole view. Center and Folded follow this spec |
| "How a stroke becomes one cut", step 3: of several stretches, the one that removes the most paper | Still so, except that of several that run from fold to fold, the one nearest the center is the cut. A line drawn on past the far fold then makes the hole that was drawn, not a larger star. Closed loops and strokes round the center are as before |
| The tinted area round an uncut center | On the open flake only. The folded triangle has no tint, so that all remaining paper is plain white |
| Messages: both "Shape fits nowhere" rows, and "Enters the tinted area without going right across". Hint: "Drag it along a fold line, then tap Cut it out" | The tables above |
| Shapes: the sheet's contents, "no categories", Smaller and Bigger, sliding on resize, "all three heights" | Sets, handle, no sliding. First placement, moving and Cut it out stay |
| Folded triangle in Surprise and on the computer: dashed folds, leftover paper only | Dotted full triangle, solid remainder |
| Computer: "Shapes, sizes" in the side panel | Sets and shapes, no size buttons |

**In its acceptance criteria**

| | Criteria |
|---|---|
| **Replaced** | **28**, by 8 to 19 here |
| **Still apply, changed** | **1:** Center and Folded also show. **16:** from Center and Folded, see 4 and 21 here. **21, 26, 27, 39:** also cover the new views and controls. **29:** all 24 shapes. **33:** mixes all shapes and sizes. **38:** includes resizing. **S1:** Heart scores the same at every size. **Spec 001's 2 and 7:** every shape at its smallest, 24 mm and largest. **18:** resizing by keys is in 2 mm steps. **27:** sizes are the ranges |
| **Unchanged** | All others |

**Removed:** Smaller, Bigger, the fixed heights, slide-to-fit on resize, and all code, styles and tests that only they use.

## Acceptance criteria
**[Phone]** and **[Paper]** mean what they do in spec 002: reported per phone, and unconfirmed until a person has done it. "Phone sizes" are 390 by 664, 375 by 548, 360 by 560, 360 by 640 and 412 by 750 pt, and on its side 844 by 340. "Computer" is 1000 by 600, 1024 by 768 and 1280 by 720.

**Center**
1. At every phone size, in both Turn positions, Center has the scale, the visible area and the 14 mm clear circle given above. Back restores the close-up exactly.
2. In Center, a Freehand line, a Line and a Curve each make a hole, and Flip cut, Turn, Undo and Redo work. The same Line, with its dots at the same places on the paper, gives the same flake within 0.1 mm in Center and in the close-up. The same Freehand stroke does within 1 mm.
3. A waiting line, including a flipped one, is unchanged after going in and out: same tint, same Undo steps, same cut. A line 60 mm out can still be cut from Center.
4. From Center: opening Shapes shows the close-up; the small flake leads to the whole flake, then to the close-up; Surprise and back shows the close-up; Unfold and Keep designing returns to Center.
5. The Center button is absent in the whole view, Folded, Surprise, on a computer, and with the sheet open. In the close-up it covers no part of the two main panels.
6. **[Phone]** One finger always draws in Center: twenty strokes and a two-finger pinch never zoom or scroll the page.
7. **[Phone]** Someone who has not used it makes the center hole they meant to make, without help. The CEO says whether Center feels right.

**Shape sets**
8. The six sets hold exactly the 24 shapes in the table, in order. No snow crystal, candy canes, Smaller or Bigger exist.
9. At every upright phone size the sheet is at most 158 pt tall and the flake wholly visible above it. Every tab can be brought into view, part of one is cut off, Close is always whole, and the page never scrolls. At computer sizes nothing scrolls, overlaps or is clipped, and the folded picture is at least 90 pt tall.
10. The sheet first opens on Basics. After choosing Faith and closing, it opens on Faith. After a reload it opens on Basics. Looking at another set leaves a waiting shape as it was.
11. Every shape at its smallest size, 24 mm and largest size, on both kinds of crease of an uncut flake, can be cut, meets every limit, and matches the independent fold-and-cut check within 0.5 mm. So do at least 200 random designs that mix all shapes at random sizes with drawn cuts, for both printed versions.
12. Measured outside the app's code, every outline has at most 16 lines and bends on its half, is at least 2 mm wide except at tips, and has a range that includes 24 to 30 and stops by 40. House, Tree and Heart are the same outlines as before, include 18 to 30, and as a first shape are Easy at 18, 24 and 30.
13. **Recognition**, judged as below: every shape passes.

**Resizing**
14. With ten cuts made and the processor slowed four times, the outline follows each movement of the handle within 50 ms for 95 in 100 movements and never later than 100 ms. Dashed or solid is right within 200 ms of the finger resting. **[Phone]** It feels attached to the finger.
15. For every shape at its smallest, 24 mm and largest, on both creases, in the close-up, whole view, Folded, Surprise and on a computer: exactly one handle shows, whole and under no button. A drag from it resizes, and a drag from the shape's middle moves it.
16. A slow drag gives sizes between whole mm. The middle stays within 0.1 mm of its place throughout, by handle and by keys, and all copies match. It stops at both ends of the range with the right message.
17. Growing a shape into a cut turns it dashed with a reason and makes Cut it out unavailable. Shrinking it back makes it solid and cuttable. It never slides.
18. + and - change the size by 2 mm. Keys and letting go of the handle each announce the size once. **[Phone]** VoiceOver and TalkBack can change the size without a drag.
19. On a flake with little room, choosing a shape gives the largest size that fits, by the rule above, within 0.5 seconds at normal speed. When none fits, the message shows and nothing can be cut. Undo then brings the shape in.

**Folded**
20. On a phone in Design, Folded shows the triangle and a live small flake. All three tools and a shape from each set can be used and cut there, and the small flake shows the line or shape as it is drawn. The same cut proposed there and on the open flake gives the same flake.
21. Tapping Folded again and tapping the small flake both return to the view and Turn position left, or to the close-up from Center. A waiting line survives both ways with place and Undo steps. An open sheet with a waiting shape survives the way back from Folded, with place and size. (There is no way into Folded with the sheet open.)
22. Entering Surprise from the close-up, Center, whole view and Folded, with cuts made and with something waiting, shows no small flake, no Folded button, and nothing in picture, text or screen reader names that shows or describes the flake. Going back to Design shows the open flake.
23. With no cuts, a shape cut from a fold, the tip snipped, and the outside trimmed: in Folded, Surprise and the computer's panel, the full triangle can be traced from dots and outline together. Dots show only where paper is gone, and stay in the same place after every cut.
24. Given a grayscale screenshot of each view in 23, a checker who has not seen the design marks what is left and what was cut, with no mistakes. **[Phone]** The CEO can do the same.

**Everywhere**
25. Every message and hint above can be triggered and reads as written, without clipping, at every phone size.
26. By keyboard alone, a person can go in and out of Center and Folded, change set, choose, move, resize and cut a shape. Focus is always visible and never lost when a button goes away. Contrast, touch areas and names are as under "Look" and "Keyboard and screen reader". Reduced motion removes the Center movement.
27. A stored set of version 1, 2 and 3 designs gives identical flakes before and after this change. The other points under "Saved designs" hold.
28. **[Paper]** Skates, Nativity, Deer and Family, each at its smallest size, can be cut with ordinary scissors and are recognized once unfolded.
29. `npm run check` passes, and nothing under "Removed" remains.

### How recognition is judged
- **Pictures.** For each shape, the finished flake with only that shape, as Unfold shows it, once at 24 mm and once at its smallest size. No names, set names or file names that give it away. Shuffled.
- **Checkers.** Two, working apart, who have not seen this spec, the intent, the layout or the code.
- **Round 1.** For each picture, "What is this?" in their own words. A plain synonym counts: gloves for mittens, reindeer or stag for deer, people for family, manger scene or stable for nativity, any bird for bird, socks for stockings, any flower for flower, any leaf for leaf. "Animal" for cat, dog or deer does not, and nor does "star" alone for Star of Bethlehem.
- **Round 2.** The same pictures, choosing from the 24 names.
- **Pass.** At 24 mm, at least one checker names it in round 1 and both choose it in round 2. At the smallest size, both choose it in round 2. A shape that fails is redrawn and shown to new checkers, mixed with at least five others.
- The report gives every answer. The CEO sees all 24 on finished flakes at release and may still remove any.

## Concerns
1. **Size without dragging, by touch.** With Smaller and Bigger gone, someone who cannot drag precisely, and does not use a keyboard or screen reader, cannot resize. The CEO asked for this. **Accepted:** accepting it and saying so at release.
2. **A near miss moves the shape.** Today a touch beside the shape brings the shape to the finger, so just missing the handle makes it jump. **Answer:** the touch area reaches further outside the frame, as written above.
3. **Nativity may not work as one silhouette with no inner holes.** It is the likeliest to fail recognition, followed by Family and Skates. **Accepted:** drawing these three and running recognition on them first. If one fails twice, bring it to the CEO, since dropping a shape changes the intent.
4. **The numbers 40 mm, 16 lines and 2 mm are my estimates.** No paper has tested them. **Accepted:** building with them and adjusting after criterion 28.
5. **Two small departures from the sketch.** The handle sits just outside the corner, because on a small shape it would cover the shape. The frame is unbroken, because dashes mean "cannot be cut". **Accepted:** accepting both and pointing them out in the demo.
6. **Shape names are not visible on a phone.** There is no room without a taller sheet. **Accepted:** accepting it, since recognition is tested without names.

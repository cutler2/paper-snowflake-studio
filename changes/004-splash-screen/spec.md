# Spec: Title screen

Status: approved by change lead, 2026-12-28

`layout.html` decides where things go, and this spec how they behave. Everything in specs 002 and 003 holds unless changed here. **Phone sizes** and **computer sizes** are those of spec 003: 390 by 664, 375 by 548, 360 by 560, 360 by 640, 412 by 750 and, on its side, 844 by 340; and 1000 by 600, 1024 by 768 and 1280 by 720.

**Stage 1** is the title screen, its opening, Design and Surprise. **Stage 2** is How it works, About, and coming back. Until stage 2, the two links are left out.

## Changed on 2026-12-28: no Surprise mode
The CEO dropped Surprise as a mode. This section wins over everything below, and over specs 002 and 003, wherever they mention Surprise, the mode switch or the small flake in Folded.
- **Title:** one large button, **Design**, filled. "Surprise" is gone from the words and the page. "Start designing" and Design both open the designer as it was left.
- **Designer, top row:** home on the left, Undo and Redo on the right, no mode switch. On a computer the home button, the count, Undo and Redo share the first row of the panel.
- **Folded, on a phone:** the small flake is not shown, and nothing in the picture shows the open flake, a waiting line on it included. Tapping Folded again opens the paper. The dotted lines stay.
- **Title with your flake:** folded, with the name "Your snowflake, still folded", if the designer was left in Folded and Unfold has not been pressed on the flake as it is now. Otherwise open.
- **Focus** on opening the designer goes to the home button.
- **Not kept:** hiding the flake from the page source and from the browser's own Print. That was a promise of Surprise. Print always prints the flake as it is.
- **Removed with it:** its code, styles, words, messages ("Unfold your snowflake first" included) and tests. What its tests also proved about the folded triangle, the unfolding and the keys moves to the tests of Folded.

Criteria that change: **4** and **6** hold for Design alone. **10** is about Design. **12** no longer asks about Surprise. **15** is about the home button, Undo and Redo. **17** drops the mode. **19** becomes: with the designer in Folded, neither it nor the title shows the open flake until Unfold; after Unfold and Keep designing the title shows it open; after one more cut it is folded again.

## User flow
1. The page opens on the title. A folded cone is snipped and unfolds. Everything else is there from the start.
2. **Design** or **Surprise** opens the designer in that mode. Tapping the flake folds and cuts the next one.
3. **How it works** and **About** each open a page over the title. **Close** returns.
4. In the designer, the flake button or the browser's Back leads to the title, which now shows your flake, **Keep going** and **New flake**.

## Behaviour and visual direction

### All the words
Nothing else new is shown or spoken.

| Where | Shown |
|---|---|
| Title | "Paper Snowflake Studio" |
| Title, no flake yet | "Design a snowflake, then print it and cut it out." / "Design" / "Surprise" |
| Title, with your flake | "Keep going" / "New flake" |
| Title, always | "How it works" / "About" |
| How it works | "How it works" / "Close" / "Design" / "Print" / "Fold" / "The steps are on the printed page." / "Cut" / "Unfold" / "You need a printer, paper and scissors." / "Start designing", or "Keep going" with a flake |
| About | "About" / "Close" / the four paragraphs in `intent.md`, word for word |

| For screen readers | Words |
|---|---|
| Our flake, a button | "Fold and cut another flake" |
| Said once when it is pressed | "Another flake." |
| Your flake, a picture | "Your snowflake", or "Your snowflake, still folded" |
| New flake confirmed | "New flake." (as today) |
| Home button, also its tooltip with a mouse | "Title screen" |

### Title screen
- **Phone:** flake, name, sentence, the two large buttons, the two links. The buttons keep to the bottom, so they are in the same place with or without the sentence. **On its side and on a computer:** the flake is on the left and the rest on the right.
- **Look:** the designer's background, type, blues, paper texture and soft shadow. The first button is filled and the second outlined. The name is the largest text. No sound.
- Our flake sways slowly, at most 5 degrees each way. Up to four faint flakes fall behind everything. They are left out if criterion 9 fails with them. All of it stops while the title is out of sight.

### The opening
- **About three seconds:** the whole cone for 0.7, two snips over 0.8, then the existing 1.5 second unfolding. The cut-away paper drops a little and fades.
- The cone lies at the angle the unfolding starts from, in the middle of the picture, and slides into place as it opens. Nothing jumps between snip and unfold. (The sketch's cone stands upright.)
- **The flakes:** five designs of ours, stored as ordinary designs, all possible to make in the designer. They differ clearly from one another. At least one has an open center and one has hearts. They come in a fixed order, the finest first, and start over after the fifth.
- Tapping the flake, also during the opening, starts the next from its folded cone. It plays on load, on that tap, and after New flake, but not on coming back.
- **Reduced motion:** no cone, snip, sway or snow. The open flake is there at once, and a tap swaps it for the next.

### Design and Surprise
Each does what the designer's switch does, then opens the designer. Anything the person left waiting in that mode is still there.

### Coming back
- **You have a flake** when the design has at least one cut. Otherwise the title is the ordinary one, even with a line waiting or cuts undone. Redo still works in the designer.
- **Your flake** shows only what is cut. In Design it is open and sways, with no opening. It is not a button.
- **In Surprise** it is the folded triangle exactly as Surprise draws it, and still. It is open only if Unfold has been pressed on the flake as it is now. Another cut folds it again.
- **Keep going** returns to the same mode, view, tool and Undo steps.
- **New flake** does to the design what it does on the finish screen: an uncut flake takes its place, anything waiting is dropped, and nothing brings the old one back. So it asks the same question first, over the title. Every way of keeping leaves the title as it was, with focus on New flake. After confirming, the title stays, becomes the ordinary one and plays the opening.
- **What waits:** a line is kept. An open Shapes sheet closes as with its Close button, which drops its shape. On a computer, which has no sheet, a waiting shape is kept.

### Home button
A round 44 pt button with a line drawing of a flake, first in the top row.
- **Phone:** left of the mode switch. At 360 wide the switch keeps 184 pt.
- **On its side:** the same row, with 4 pt gaps, 6 pt at the sides and 15 pt text in the switch, so that "Surprise" fits.
- **Computer:** left of the switch in the side panel, which gets no taller.

### Back
- Back closes one thing at a time: Print, finish screen, designer, title. How it works and About go back to the title. An open sheet or tool menu closes first.
- **Start designing** and **Keep going** on How it works replace that page, so Back from the designer leads to the title.
- Back on the title leaves the page, with today's warning if there are cuts. Forward does nothing, as today.
- Where history does nothing, as in some frames, the home and Close buttons still do everything.
- Escape closes How it works and About. It never leads from the designer to the title.

### How it works and About
- **How it works:** five still pictures, numbered for screen readers as a list and otherwise silent, in a column on a phone and a row elsewhere. **Start designing** opens Design. With a flake it reads **Keep going** and does the same as on the title.
- **About:** one of our flakes, still, above the story on a phone and beside it elsewhere.
- With enlarged text, these pages and the title scroll instead of clipping.

### Taps, keys and focus
- Every button works from the first moment it is seen. The second half of a double tap never presses what has just appeared, and a quick tap elsewhere counts, by the existing guard.
- On load, focus is not moved. On coming back, and after New flake, it goes to the name, so the next Tab reaches the first large button. Closing How it works or About returns it to the link that opened it. Opening either puts it on the heading, and opening the designer on the chosen mode.
- Tab order is flake, large buttons, links. What is covered cannot be reached. The opening moves no focus and says nothing.
- Text is at least 4.5:1, also over the snow. Buttons, icon and focus ring are at least 3:1, and touch areas at least 44 pt.

## Acceptance criteria
**[Phone]** is reported per phone, and unconfirmed until a person has done it.

**Stage 1**
1. The page opens on the title, with exactly the words above for this stage. At every phone and computer size nothing scrolls, clips or overlaps, and the flake is at least 200 pt across.
2. The opening shows a whole cone, snips, a cut cone and an unfolding, and ends 2.5 to 3.5 seconds after it starts on the same flake that was cut. Frame by frame, the paper never jumps in place, size or angle.
3. From first paint to the end of the opening, no text or button moves by even 1 pt.
4. Pressed at 0.1, 1, 2 and 4 seconds, Design and Surprise each open the designer in that mode with one tap. No picture of the opening is left behind.
5. Five taps on the flake show five different flakes, the fifth being the first again. A tap in mid-opening starts the next one cleanly.
6. A double tap on Design, Surprise or the flake does the same as one tap. A tap on Design 100 ms after one on the flake counts.
7. All five flakes pass every paper limit, load as saved designs, and match the independent fold-and-cut check.
8. With reduced motion, two screenshots a second apart are identical and show the open flake, on load and after a tap.
9. With the processor slowed four times, 95 in 100 frames of the opening take at most 50 ms. With the designer open, nothing on the title is animating.
10. By keyboard alone, a person can change the flake and start either mode. Focus is always visible, and contrast and touch areas are as above.
11. A screen reader is told nothing by the opening, and "Another flake." once for each press of the flake.
12. Two people shown only the title, who have not seen this folder, each say what it is and that it ends in real paper. What they expect Surprise to do is reported word for word.
13. **[Phone]** The opening is smooth. The CEO says whether it feels like the start of a game.

**Stage 2**
14. How it works and About show exactly the words above, and About matches `intent.md` character for character. Both fit without scrolling at every phone and computer size. Text at twice the size can all be reached.
15. The home button is whole, 44 pt, and first in the top row at every size. "Design" and "Surprise" are not clipped, and the drawing area is the same size as before.
16. With no cuts, home leads to the ordinary title. With one cut, it shows that flake, Keep going and New flake, and no sentence. Undoing the cut and going home shows the ordinary title.
17. Keep going restores mode, view, Turn, tool, Undo, Redo and a waiting line with its dots. An open sheet is closed and its shape gone. On a computer, a waiting shape is still there.
18. New flake asks first, and each way of keeping changes nothing. After confirming, the ordinary title shows and plays the opening. In the designer the flake is uncut, and neither Undo nor Redo brings back the old one.
19. In Surprise, before Unfold, the title shows the folded triangle, and nothing in picture, page source or spoken names shows the open flake. After Unfold and Keep designing it shows it open. After one more cut it is folded again.
20. Back goes from Print to finish, designer and title, one press each, and from an open sheet first to the designer. From How it works and About it goes to the title, and after Start designing, from the designer to the title.
21. In a frame where history throws or does nothing, every screen can still be opened and left with its buttons.
22. A double tap on home, Keep going, New flake, either link, Close or Start designing does the same as one tap.
23. By keyboard alone, every screen can be reached and left, with focus going where it is described above. Escape closes How it works and About, and does not leave the designer.
24. The other checks of specs 002 and 003 still pass, going through the title, and `npm run check` passes.

## Decided by the change lead
1. **Surprise shows its cuts on the folded triangle,** as in the approved sketch. The person has just seen the same picture in the designer. The open flake is never shown.
2. **"Surprise" has no description,** as the CEO asked. The answers from criterion 12 go to the CEO with the first look.
3. **The faint snow stays,** as it is in the approved sketch. The "falling and melting snow" that the intent leaves out is the later animation on the roadmap. The snow is the first thing to go if it costs speed.
4. **The sway and snow do not stop by themselves,** because the CEO approved a flake that drifts gently. This departs from WCAG 2.2.2, which asks for a way to pause. The device's reduced motion setting stops both.
5. **After a reload in the designer,** the first Back may seem to do nothing, as today. Accepted.
6. **`screens.js` treats the drawing as the lowest layer,** and the title now lies under it. The build plan settles this first.

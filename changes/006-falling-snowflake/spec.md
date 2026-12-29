# Spec: The finished snowflake falls and melts

Status: approved by change lead, 2026-12-29. The calmer finished page was added the same day

The look, pace and words follow the trial the CEO approved, `/mnt/project-files/falling-flake/page.html`. Below, "the trial" means that file. Its code is thrown away.

The finish page has changed since the intent was written. It has no difficulty meter now, but a plain level word and a small Folded button. Both stay. Nothing else in the intent is affected.

## User flow
1. The flake unfolds as it does now and lies flat. The buttons appear, and with them the hint "Tap the flake".
2. A tap on the flake starts the scene, which fills the screen. The flake falls, lands, melts and dries up. A pun stands above the puddle.
3. After about 11 seconds, or earlier on a tap, the scene ends. The folded paper opens again, the buttons return, and the page is as it was.

## Behaviour and visual direction

### The hint and the flake as a button
- **Words:** "Tap the flake", or "Click the flake" if a mouse was last used, by the same rule as the designer's hints.
- **Place:** centered between the flake and the level word. On a phone on its side it is above the level word, beside the flake. Plain text of at least 14 px, lighter than the level word.
- **Room:** it shares the 40 to 44 px row that now holds only the level word, so the flake keeps its size. If a message such as "not saved" stands in that row, it takes the place of both. A tap on the flake clears it.
- **When:** only while a tap would start the scene. It is not shown while the paper opens or folds, while it lies folded, or where the scene cannot be drawn. Its place stays empty, so nothing moves.
- **What can be tapped:** the pale circle with the flake in it, holes included. With a mouse the pointer is a hand there.
- **By keyboard:** while it can fall, the flake is a button, before Folded in the Tab order. Enter or Space starts the scene. The focus ring goes round the pale circle, 3 px, in the color used elsewhere. At all other times the flake is a picture, as now, and a tap does nothing.

### The scene
| From the tap | What happens |
|---|---|
| 0 to 5.6 s | The page steps aside for a blue winter sky. The flake sways down in 3D through light snow, its shadow below it. |
| 5.6 to 6.1 s | It lies flat on the ground, in the middle of the screen's width. |
| 6.1 to 8.7 s | It melts from its points inward into a puddle. |
| 6.8 s | The pun fades in. |
| 8.95 to 10.85 s | The puddle shrinks and evaporates in faint wisps. |
| 10.65 s | The pun fades out. |
| 11.1 s | The scene ends. |

- **The flake is the person's own,** with every hole. It starts at the place and size it has on the page, so there is no jump.
- **The pun** is large, bold and dark, as in the trial, on at most two lines and never over the flake or the puddle. Where there is little height, the letters get smaller.
- **The puns, in this order:** "Easy come, easy thaw." "You’ll be mist." "No two melt alike." "Ice work." "That was pretty cool." "Snow long, for now." The first after the page loads is picked at random. The rest follow in order, and after the last comes the first. A pun counts as shown once it has begun to appear. Nothing is stored.

### Ending it
- **A tap anywhere, Enter, Space, Escape or Back** ends the scene and leads to the finish page, never further. The next Back or Escape does what it does there now.
- **Not by accident:** the second half of the double tap that started the scene does not end it, and nor does a key still held down.
- **Afterwards** the folded paper opens as on first arrival. Then the buttons and the hint return. Focus waits on the page's title and goes to the flake when it lies flat.
- **If the window changes width,** as when a phone is turned, the scene ends in the same way. A change of height alone, as when Safari's bars move, does not end it and leaves no gap.
- **If the graphics are lost,** the scene ends in the same way. The next tap works again. If it cannot, the hint goes, the flake is a picture again, and focus stays on the title.
- **If the tab is hidden,** the scene pauses, and goes on from there.

### Reduced motion
The page cross-fades, in at most 0.6 s, to the flake already lying on the ground. There is no fall and no snow. From there it melts and dries at the usual pace, about 5.5 s. The pun fades in and out but does not drift. At the end the page fades back, with the open flake simply there.

### Screen reader
- The flake's button is named "The finished flake, unfolded. Let it fall".
- During the scene only one thing can be reached, a button as large as the screen. It takes focus and is named "The flake is falling. Back to your snowflake", or "The flake is melting. Back to your snowflake" with reduced motion. That is how the person is told, and how they can end it.
- The pun is then announced politely, once. Nothing else is said during the scene.

### What does not change
The unfolding, the level word, Folded, all four buttons, the design, its undo history, the saved picture and the printed page. Printing during the scene prints the page as always. A save under way finishes as usual.

## The calmer finished page
Added on 2026-12-29 after the CEO tried the first build. Where it differs from the text above, this part wins.

**From top to bottom, on an upright phone**
1. **Top row:** "Edit" at the left, the title "Your snowflake" in the middle, "New flake" at the right. Edit and New flake are plain text buttons without a border or fill, clearly lighter than the big buttons, at least 44 by 44 pt to touch.
2. **The level,** centered under the title, in large bold type (about 26 px, no less than 22 on the shortest phones). Read out as "Level: Easy", as now, and not a control.
3. **The flake,** at least as large as on `main` at every size.
4. **The round button** at the lower right of the flake, 48 to 60 pt, in the free corner outside the pale circle, so it never overlaps the circle.
5. **One row of words:** the hint "Tap the flake", or a message in its place.
6. **Print,** filled, the full width. **Share** below it, outlined, the same size.

On a phone on its side and on a computer the flake keeps its place, and the rest is arranged in the same order. Two big buttons may stand side by side where there is too little height.

**The round button**
- While the flake is open it shows a small picture of the person's own flake folded up, with every cut. While folded it shows the small open flake. It mirrors the small whole flake in the designer's corner.
- Pressing it folds the flake up, or opens it, with the animation there is now, both ways, and turning back when pressed on the way. With reduced motion the pictures simply change.
- It is named "Fold it up" or "Unfold it". It comes with the other buttons, when the paper lies flat.

**The fold lines** of the open flake fade over about 0.8 s once it lies flat, on first arrival and each time it opens. With reduced motion they are never there. The falling flake has none. The faint light and dark of the panels stays. The folded picture, the designer, the demo and the printed page do not change.

**Share**
- It gives the same picture as Save picture did, as `snowflake.png`, to the device's own share menu, with no text or link.
- If the browser cannot share a picture, the button reads "Download" and does what Save picture did. If sharing is refused by the browser, it downloads instead. If the person closes the share menu, nothing is said.
- While the picture is being made it reads "Preparing…". A failure says so, as before.

**New flake asks first:** a small dialog, "Start a new flake?", with "New flake" and "Keep this one". The focus is on Keep this one. Escape, Back and a tap outside keep the flake. After New flake nothing brings the old flake back. New flake on the title asks the same.

**Edit** does what Keep designing did.

**The privacy page** follows the new names: a design is gone when the page is closed, "unless you print it, or share or download a picture". Nothing new is stored or sent. Sharing hands the picture to the app that the person picks.

## Acceptance criteria
**The calmer page**
- G1. At every size exactly the controls above are shown, in that order. Nothing clips, overlaps or scrolls, and each control is at least 44 by 44 pt. The flake is at least as large across as on `main`. This replaces F2.
- G2. The level is the largest text on the page but for the title, which it may exceed, and names the level of the designer's meter.
- G3. The round button never overlaps the pale circle. Its picture is the person's flake, folded or open. It folds and opens the flake with the animation, by touch and key, and a double tap counts once.
- G4. One second after the flake lies flat no fold line is on it, and none is on the falling flake. The designer, the folded paper and the printed sheet still have theirs.
- G5. Where a picture can be shared, Share hands over one PNG, the same picture as before. Where it cannot, the button reads Download and downloads it. A refused share downloads. A closed menu says nothing.
- G6. New flake changes nothing until it is confirmed. Each way of keeping leads back to the page, with focus on New flake. After confirming, neither Undo nor Redo brings the design back.
- G7. Nothing of Save picture, Keep designing or the old Folded button on this page is left, in code, styles or words.

"Every size" is `PHONES` and `COMPUTERS` in `test/screen.mjs`, with 844 by 340 and 667 by 331.

**The page**
- F1. At every size, with the flake open, the hint is where "Place" says. Nothing clips, overlaps or scrolls.
- F2. At every size the flake is at most 3% smaller across than on `main` before this change. No other control on the page changes size.
- F3. The hint says "Tap" after a touch and "Click" after a mouse. It is absent while the paper opens, folds or lies folded. Nothing moves when it comes or goes.
- F4. While the paper opens, folds or lies folded, a tap on it does nothing, and Tab does not reach it. The flake never falls by itself in 60 seconds.
- F5. With the scene made impossible to draw, there is no hint, the flake is no button, and everything else on the page works. No error is shown.

**The scene**
- F6. The first picture of the scene and the page just before the tap show the same flake, the same way up and not mirrored, with its outline within 2 px at every size.
- F7. The times in the table hold within 0.2 s on a computer that keeps up.
- F8. Side by side with the trial, the fall, the landing, the melting, the drying and the sky look the same.
- F9. A flake with one cut, a lopsided one, one with a large open middle and the most detailed one in the tests each fall, melt and come back.
- F10. At every size each of the six puns is whole, on at most two lines with no word split, and does not touch the flake or the puddle.
- F11. Seven scenes in a row show all six puns, exactly as written above, before the first one repeats. Over 30 page loads the first pun is not always the same. Nothing is added to the browser's storage.

**Ending it**
- F12. A tap, Enter, Space, Escape and Back each end the scene, tried during the fall, the melting and the drying. Each leads to the finish page, and one more Back leads to the designer.
- F13. A double tap on the flake, 100 ms and 250 ms apart, starts the scene and does not end it. Nor does holding Enter for 2 seconds. A single tap one second after the start does end it.
- F14. A tap that ends the scene presses nothing underneath, wherever it lands.
- F15. After each ending, and after the scene has run its course, the paper opens again, then the buttons and the hint return, and focus is on the flake. A second scene then works.
- F16. Turning a phone, and changing the width of a window, end the scene and leave the page right for the new size. A change of height by 80 px does not end it, and the scene still fills the screen.
- F17. With the graphics lost during the scene, the page comes back. If they return, the next tap works. If not, the hint is gone and no tap leads to an empty screen.
- F18. With the tab hidden for 20 seconds during the fall, the scene goes on from where it was.

**For everyone**
- F19. By keyboard alone a person can start, end and repeat the scene. Focus is never lost. On the page its ring is whole, and has a contrast of at least 3:1.
- F20. The hint and the puns have a contrast of at least 4.5:1 against what is behind them, measured in screenshots.
- F21. The names are as under "Screen reader". In one scene the pun is announced once, politely, and nothing else is announced but the button that takes focus. Nothing of the page underneath can be reached.
- F22. With reduced motion there is no fall, no snow and no drifting pun, and the flake lies on the ground from the first picture of the scene. It melts and dries, and afterwards the open flake is there without unfolding.

**What stays, and speed**
- F23. The design, the undo history, the saved picture and the printed page are identical before and after a scene. A print made during the scene is the same page.
- F24. With the processor slowed 4 times and the most detailed flake, the page's own work is at most 16 ms in each frame of the scene, and the flake first moves at most 200 ms after the tap.
- F25. With the same slowing, getting the scene ready adds no frame longer than 50 ms to the unfolding.
- F26. The built file works offline by double-click, makes no request, and `package.json` has no new dependency. `npm run check` passes.

**Only the CEO can confirm this:** that it runs smoothly on a real iPhone. F24 measures the processor's work on a computer. It does not measure an iPhone's graphics or Safari. The release request must say so.

## Concerns
0. **Share cannot be tried yet.** The private trial links do not allow the share menu, and nor does a file opened from disk. It works only once the page has a web address, so nobody has tried it on an iPhone.
1. **Getting ready takes work.** The trial prepares soft copies of each flake before it can fall. F24 and F25 together leave little time for that. If both cannot be met, the hint may come up to half a second after the buttons, rather than have the unfolding stutter.
2. **On older phones the scene may not be possible.** The trial needs a newer kind of graphics (WebGL 2 with finer textures). Whether it works must be known before the hint shows.
3. **No focus ring during the scene.** The only control is the whole screen, and a ring round it would spoil the picture. Accepted by the change lead.
4. **Whether people find the tap** without being told cannot be checked by the team. The CEO could hand the demo to someone who has not heard of it.

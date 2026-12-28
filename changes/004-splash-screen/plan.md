# Plan: Title screen

Status: approved by change lead, 2026-12-28

No new dependency. The cutting engine, printed sheet, picture and design format do not change. I tried the points marked **(tried)** in a throwaway copy, in Chromium only.

## Changed on 2026-12-28: no Surprise mode
The spec's section of the same name wins over what is said about Surprise and the mode switch below.
- **Removed:** the mode in `view.js`, its switch and announcements in `ui.js`, the question mark, the second title button, and what kept the flake out of the page: `isSecret`, the "Unfold your snowflake first" page, and emptying the finish and Print pictures when they close. The page for the browser's own Print is still made at Unfold, because not every browser says that it prints.
- **Folded** hides the small flake. The title shows the triangle if the designer is in Folded and its design is not the one last unfolded.
- **While the Shapes sheet is open in Folded,** nothing opens the paper, because the sheet covers the Folded button and the small flake is gone. Close, or the cut, brings the button back.
- **Top row:** home is at one end, and Undo and Redo at the other. On a computer the count stands beside home, so the panel has one row less and the folded picture is 54 pt taller. The drawing area is the same at every size (measured before and after).
- **Tests:** `surprise` is gone. What it proved about the triangle, tools, reasons, keys and the way back is in `folded`, and arrow keys on a choice in `finish`. Criterion 19 is in `folded` (all that can be seen or heard, at every phone size) and in `title-back`.

## How it fits together

### Screens and Back (`screens.js`)
The title becomes the lowest layer, and the designer is a layer that opens over it like any other. This is built once, in stage 1. Stage 2 only adds layers and buttons.

| | Today | From stage 1 |
|---|---|---|
| Nothing open | The drawing | The title |
| `isOpen` (Escape closes what is on top) | Any layer | Any layer on top of the designer or title, never the designer itself |
| `isCovered` (the drawing is out of reach) | A layer that is not `beside` | The same, or the designer is not open |
| Steps in history | Finish 1, Print 2 | Designer 1, finish 2, Print 3 |
| Focus on opening, on closing | Chosen button or heading, then the button that opened it | The same rule gives the chosen mode, then the name |

- **The designer is never hidden, only covered.** `#title` is a full, opaque `.screen` over `#app`, which is `inert` meanwhile. The drawing area keeps its size, so nothing has to be measured again. Opening the designer hides the title, which also stops its animations.
- **Start designing** closes How it works and opens the designer. History counts layers, so this replaces the step with no new code. **Home** closes an open sheet, then the designer.
- **Double taps:** the tool, Undo and mode buttons and the flake have no guard today, and now appear under a finger. `screens.js` will stop the second half before it reaches any of them, by the existing rule of 300 ms and 30 pt.
- **A window that changes between phone and computer size on the title** is fitted when the designer opens. Otherwise a shape waiting on a computer would open its sheet over the title.

### The opening (new `src/title.js`, `src/unfold.js`)
- `openPaper` gets one optional argument, how far the cone starts from its place. It moves the whole group back to the center in the same frame that turns the layers. The finish screen passes nothing and does not change.
- The cone before it is the wedge at 210 degrees with the same offset. **(tried: every layer of the first unfolding frame lies within 0.01 pt of it)**
- Each snip shows the design with half, then all, of its cuts. The falling paper is the difference between the two outlines, dropped and faded by CSS. One `stop` ends all of it, for a tap, for leaving and for the next flake.
- Sway and snow move whole elements by CSS `transform`, not parts of an SVG, so the flake is not painted again each frame.

### The five flakes (new `src/flakes.js`)
- Five version 4 designs, loaded by `fromData`, each when its turn comes. **(tried: three rough ones, one with hearts and one with an open center, pass the rules and load in under 10 ms)**
- **Made** with a throwaway script, and judged by eye from the page's own drawing: an ice crystal, lace with an open center, a star, hearts, and trees under stars. The change lead sees all five before the CEO does.
- **Proven** by the independent checks in `test/designs.mjs`: paper matches, within limits, and reloads. The last two only need exporting.

### Old tests go through the title
One script in `start` of `test/browser.mjs` presses Design as each page loads, and puts the focus back at the top of the designer. It also covers the tests that reload and the one in a frame. `open({ title: true })` stays on the title.

**(tried on 13 of the 19 test files that open the page)** Only five old tests fail, four in `finish` and one in `surprise`. All five state the number of history steps, which is now one more. Those numbers change and nothing else in them.

### Settled while building stage 1
- **Which cuts fall at which snip:** each design lists its outer cuts first. Both snips come from the same side, first across the outer part of the cone and then nearer the center, so the blades lie over the paper that goes. One blade passes behind the paper.
- **The snow starts when the first opening ends,** not before it. Loading its four flakes then does not hold up the first paint or the opening.
- **The background is darker behind the flake,** in the designer's blues, or white paper hardly shows on it.
- **The name takes one size down on narrow phones,** so that it keeps to two lines and the flake gets the room.
- **`from` moves the cone in `openPaper`** for both screens. The finish screen leaves it at nothing.

### Settled while building stage 2
- **The five pictures are in a file of their own,** `src/pictures.js`, with the scissors that the opening uses. `title.js` was getting long.
- **The folded paper in them is the printed page's own.** `sheet.js` now exports its sheet and cone, so the pictures cannot drift from the printed steps.
- **The title is hidden under How it works and About too,** which stops everything on it. An opening under way ends there.
- **On the shortest phones** the name, buttons and gaps are smaller, and on a phone on its side the buttons are 50 pt high, so that the links fit and the flake stays large.
- **About** fades from the title's blue into a warm white under the story, and shows the hearts.
- **New flake drops a waiting shape** inside `restart` itself, so both New flake buttons share it.

### Settled after the first QA and review
- **What moves cannot make the title scroll.** The snow has a layer of its own, fixed to the screen, and the flake a box that clips the corners of what sways. Enlarged text can still scroll.
- **The double tap guard judges a press once,** when it goes down. However long a second half is held, its click does not count either. A press or a stroke anywhere else ends the guard at once.
- **A quick press elsewhere now counts after every screen and after Cut,** not only on the title. Three cases still hold back every new button for 300 ms: the end of the unfolding on the finish screen, which no press brings, choosing a drawing tool while a line waits, and Undo or Redo taking a waiting line away. After Undo or Redo a quick second Undo in the same place is meant, so it must not be taken for a double tap.
- **Only a press by hand has a second half.** After a key or the browser's Back, a press or a stroke counts at once, wherever it is.
- **The name is made to fit by `title.js`** where larger text leaves no room for its longest word. CSS alone cannot see how much larger the text was made.
- **It snows after How it works or About too,** when one was opened during the opening. Reduced motion switched on in mid-opening ends it.

## Files that change
| File | Stage 1 | Stage 2 |
|---|---|---|
| `src/screens.js` | Title at the bottom, guard | Focus for the new pages |
| `src/title.js`, `src/flakes.js` | New | Your flake, Keep going, New flake, the two pages |
| `src/unfold.js` | The offset | |
| `src/pictures.js`, `src/sheet.js` | | The five pictures, and the folded sheet they share with the printed page |
| `src/view.js` | | The folded triangle as a function that the title shares |
| `src/ui.js` | Design, Surprise, later fitting | Home, New flake |
| `src/index.html`, `src/style.css` | Title | Two pages, home button, top row |
| `test/` | `title` and `flakes` new; `browser`, `designs`, `finish`, `surprise`, `speed` | `title-back` new; `layout`, `access`, `computer` for the home button |

## Order of work
Each step is a commit with its own tests passing. While building, only the files named are run.

**Stage 1**
1. Layers, guard, a still title with Design and Surprise, and the test entry. *Run:* `title`, `finish`, `surprise`, `page`, `access`, `computer`, `shape-sheet`, `journey`.
2. The five flakes. *Run:* `flakes`.
3. The opening, tapping, sway, snow and reduced motion. *Run:* `title`, `finish`, `page`, and the new test in `speed`.
4. Every browser test file that this stage touches, then the demo. **The CEO sees it here,** before the full check, so that the first look comes sooner.

**Stage 2**
1. Home button, your flake, Keep going and New flake. *Run:* `title-back`, `finish`, `surprise`, `layout`, `computer`, `access`.
   - Your flake is open in Surprise only if the design is the very one that was last unfolded. Designs are never changed in place, so comparing them is enough.
   - The title empties its picture whenever it is left.
   - New flake uses the finish screen's `restart`, which must also drop a shape waiting on a computer.
2. How it works and About. *Run:* `title`, `title-back`, `access`, `page`.
3. The full check, once for both stages, then screenshots.

## Risks
- **Safari on iPhone is not tested here.** Most likely to differ: the swipe back from the designer, which shows an old picture of the page before the title appears, and the height of the page as the toolbar moves. A person has to try both.
- **Slow phones.** The bare unfolding kept 95 in 100 frames within 17 ms, slowed four times, worst 33 **(tried)**. Snow, sway and the rest of the page were not in that. If criterion 9 fails, the snow goes first.
- **Frames.** Opening the designer adds a step, so Back in the page around it leads to the title before it leaves. Where history fails, the buttons still work, and the tests cover both cases.
- **How the five flakes look** decides the first impression, and no test can judge it.

## How it is proven (tests and checks)
| Criterion | Proof |
|---|---|
| 1, 3, 4, 5, 6, 8, 10, 11 | `title`, with every size, press time and tap in the spec |
| 2 | `title`: a stopped clock, comparing the paper's corners from frame to frame |
| 7 | `flakes` |
| 9 | `speed`, the whole page with snow, slowed four times |
| 14 to 23 | `title-back`, with 15 also in `layout` and 19 also by the leak check in `folded` |
| 24 | `npm run check`, once, at the end of stage 2 |
| 12, 13 | People. Not proven here |

## Decisions
Made by the change lead:
1. **In stage 1, Back from the designer already leads to the title.** It shows the ordinary title, and Design returns to your flake with its cuts. The spec leaves this open. Keeping today's Back would mean code that stage 2 removes.
2. **After New flake the title plays the next of our flakes,** as a tap does. The spec does not say which.
3. **New flake also says how the scale stands,** as it does today after "New flake."

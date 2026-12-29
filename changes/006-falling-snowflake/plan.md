# Plan: The finished snowflake falls and melts

Status: approved by change lead, 2026-12-29

No new dependency. The design format, `rules.js`, the picture and the sheet do not change. **(tried)** marks what throwaway trials outside the repo measured: Chromium 159 with software graphics, and the 25-stroke Expert flake of `test/speed.mjs` ("the detailed flake").

## Files that change
| File | What |
|---|---|
| `src/scene.js`, new | The WebGL 2 graphics: shaders, `prepare(d)`, `start`, `end`. Ported from the trial and cleaned up. Knows nothing of the page |
| `src/fall.js`, new | Pure, so Node can test it: the table of times, the path down (`pose`), the puns and their order |
| `src/finish.js` | The hint, the flake as a button, when to prepare, starting and ending. `unfoldIt` is split, so that the opening can run again without opening the screen again |
| `src/screens.js` | One selector more in the list of what gets the focus. Nothing else |
| `src/ui.js` | Gives `createFinish` the existing `forHand`, and tells it when the hand changes |
| `src/share.js`, new; `src/picture.js` | Share or download. `drawPicture` now only gives the picture |
| `src/index.html`, `src/style.css` | The finish page anew (below), `#sky` inside `#finish`, and the layers `#fall` (canvas, pun, one button) and `#ask` |
| `src/print.css` | Nothing: it already hides all but `#paper` |

Left behind from the trial: the `window` term times `.0`, `uShow` and `vA` where constant, `again`, `seek`, `window.trial`, its copy of `openPaper`, the page's own CSS.

## How it fits together
- **Layers.** `#fall` is opened with `openScreen('fall', $('finish-title'), closed)`, so Back, Escape, the browser's steps and `inert` on `#finish` are those of every screen. `closed` runs for every way out: it stops the graphics and opens the paper again. Focus goes to the title, and on to the flake when it lies flat, if it is still on the title. On first arrival it stays on the title, as now.
- **What is drawn where.** `#sky` lies in `#finish` behind the page, as in the trial. So the paper can open again over the fading sky. A class on `#finish` fades the title, ring and buttons in 0.6 s and hides the open flake at once. The transparent canvas lies in `#fall`, above.
- **The flake as a button.** The SVG switches between `role="img"` and `role="button"` with `tabindex="0"`. Only `.ring` takes the pointer, so the circle counts, holes included. The focus ring is the ring's own stroke. The hint is `aria-hidden`, because the button's name already says it.
- **Double taps and held keys.** `openScreen` already drops the second half of a double tap within 300 ms and 30 points, so the trial's 0.6 s wait goes. Repeats of Enter and Space are prevented on `#fall`, as Folded does for Enter, and so is the release of a Space pressed before the scene opened. `ui.js` already ignores a repeated Escape.
- **Time** is the sum of frame steps of at most 50 ms, as in the trial. A hidden tab gets no frames, so it pauses and goes on with no code of its own.
- **The pun** is a `role="status"` in `#fall`, there and empty from the start, filled once at 6.8 s. The letters are at most 0.3 of the room above the flake's far edge as it lies, which `start` returns, and stand in the middle of that room if it is small. The trial's 64 px fill almost all of it at 667 by 331 **(tried)**.

## The calmer page
Added after the CEO tried the first build. Where it differs from the rest of this plan, it wins.
- **The page:** `#edit`, title and `#new-flake` in the top row, `#award` under it, the flake with the round `#show-folded` in its corner, `#saved` and `#tap-hint` in one row, `#to-print`, `#share`. `#save`, `#keep-designing` and the Folded button are gone.
- **The round button** holds a small copy of the folded paper or the open flake, whichever a press brings. Its place is worked out from the size of the circle, so it stays clear of it.
- **Fold lines** fade by one animation when the paper has come to lie flat. The style itself has them at 0, so nothing can leave them behind.
- **Share:** Safari shares only soon after a press, so the picture is made ahead, 0.9 s after everything has come to rest, and only where pictures can be shared. A fall that starts first puts it off. A picture is kept until the design changes.
- **New flake** opens `#ask` with `openScreen`, so Back, Escape and focus are those of every screen.

## When things are made
1. **At the press on Done, before the first frame of the opening:** the context and the grid. The context takes 12 to 45 ms at 4 times slower **(tried)**. No context means no scene.
2. **During the opening, small steps in each frame:** 5 shader programs, the sharp picture in 8 strips, the soft field, 18 blur passes of 4 steps each, uploads. A generator does this. A frame takes up to 4 steps, and begins none once 4 ms have gone.
3. **After the opening, or with reduced motion,** up to 8 steps in each frame, for 12 ms. Until the last step there is no hint, for at most half a second (concern 1 of the spec).
4. A flake already prepared, by its path, is not prepared again. A changed design, or leaving the page, drops the steps under way. Between scenes the canvas is 1 by 1, to free memory.

| On the detailed flake, 4 times slower **(tried)** | |
|---|---|
| All at once, as the trial does | One frame of 567 ms |
| In steps | Longest step 27 ms. Longest frame 33 to 50 ms, and 67 when the context was made among them, which is why it is not |
| Ready | 0.6 to 0.9 s after the press, with 31 to 37 steps. The opening takes 1.5 s |
| A frame of the scene, the page's own work | 95% within 2.3 ms, worst 6.3 |
| From the tap to the first frame | 29 ms on a phone, 49 at 1280 by 720 |

These are the trials. As built, in `test/speed.mjs`, 4 times slower:

| | Phone | Computer |
|---|---|---|
| F25: longest frame of the opening | 33 ms | 33 ms |
| The page's own work in it, worst | 24 ms | 23 ms |
| F24: from the tap to the first frame | 33 ms | 37 ms |
| Own work in a frame of the scene, 95% and worst | 1.5 and 3.0 ms | 2.2 and 7.4 ms |
| The frame that ends the scene, which lays out the folded paper | 16 ms | 19 ms |

The flake is tapped just as the picture for Share is on its way. Making that picture holds the page up once for about 54 ms, 0.9 s after it has come to rest. A tap in that moment waits as long. Turning it into a PNG takes over a second more, beside the scene, whose own work stays as short.

A field of 256 would cost half, but steps make that needless, and 512 keeps the look the CEO approved. Blurring on the GPU would need one more extension that older phones may lack.

## What can go wrong during it
- **Context lost,** with or without a scene: `preventDefault`, end the scene, take the hint away. On `webglcontextrestored` everything is made again in steps, and then the hint returns. Any failure to compile or upload counts as "cannot be drawn", without an error in the console.
- **Resize.** Another width closes the layer, unless the page is only being printed. Another height gives the canvas its new size and moves the middle of the projection, so that the scene stays where it was and the snow reaches the new edge.
- **Reduced motion.** The same clock starts at 5.6 s, without snow. `#fall` and the page cross-fade in 0.5 s. The pun has no drift.

## Order of work
1. `fall.js` with its Node tests. 2. `scene.js`, compared with the trial. 3. The hint, the button and the layer, with their tests. 4. Endings, loss, resize, reduced motion. 5. Speed. 6. Existing tests, and one full `npm run check`.

## How it is proven
**Seeking, with no hook in the product.** `takeTime()` holds the page's time: it replaces `performance.now` and `requestAnimationFrame`, and only `hold.run` moves them on. Timers such as `setTimeout` keep to real time. Drawing 10 s of frames takes 13 s, so `drawElements` and `drawArrays` on the browser's own WebGL prototype do nothing except in the last frame: about 3 s **(tried)**. `Event.timeStamp` must follow the held time too, or `screens.js` takes every tap for a second half, so the helper replaces that as well. CSS fades are finished with `getAnimations()`. All this is one helper, `test/falling.mjs`.

**Flags.** Chromium 159 gives WebGL 2 with no flags **(tried)**. `browser.mjs` still passes the trial's three, so that another version does not quietly skip the scene. So every test that opens the finish page runs with the scene there, as people do.

| Test | Criteria |
|---|---|
| `fall.test.mjs`, Node only | F7 (the table), F11 (order and exact words) |
| `calm.test.mjs` | G1 to G6, at every size where it is about layout. Share with a stand-in for the share menu |
| `page.test.mjs` | G7 |
| `fall-page.test.mjs` | F1 and F3 at every size (G1 replaces F2); F4 with 60 s on the clock; F5 with `getContext` returning null; F20 for the hint |
| `fall-scene.test.mjs` | F6 and F10 from pictures at every size; F7 on the page; F9 with four flakes; F11 over seven scenes, 30 loads and storage; F20 for the puns; F22 |
| `fall-ending.test.mjs` | F12 (5 ways at 3 moments); F13 in real time; F14, F15, F16; F17 with `WEBGL_lose_context`; F18 as one frame 20 s late; F19, F21, F23 |
| `speed.mjs` | F24 and F25: the time of each frame's own work, and of each step |
| `page.test.mjs`, as it is | F26 |
| QA by eye, side by side with the trial at 8 moments | F8 |

Flakes and sizes share pages where they can. The aim is under a minute added to the check.

**Existing tests that change**
- All that use the finish page: new names, and `newFlake` in `browser.mjs` answers the question. `finish` compares pictures from two pages, because one page makes a picture only once.
- `scale` D-c: the level is large and under the title. `finish` C2a: the round button.
- `title-back` 22: Edit now stands where the home button then is, so a quick second press there is dropped as half a double tap. It used to count.
- `screen.mjs`: `faults` measures headings by their letters, as it does other words, because the box of the title reaches 6 points into the level's row. It holds the round button to the circle and not to the square round it.

## Risks
- **A real iPhone** is not measured here: shader compiling and fill rate in Safari are unknown. A program is one step, so a slow compile would show as a stutter in the opening. The CEO's try on an iPhone decides.
- **Share on a real iPhone** has not been tried, by anyone: see concern 0 of the spec.
- **The line round the flake** is drawn for the size it has at Done. After a resize it can be a fraction of a point thicker or thinner in the first frame.

## Decisions
- **Departure: smaller steps.** With one blur pass in each frame, a frame of the opening now and then took 46 to 74 ms, always at the same pass. Quarter passes ended that.
- **Departure: the frame that ends the scene** is held to 50 ms (F25) and not 16 (F24), because the scene is over by then and the opening begins. It took up to 21 ms.
- The 0.5 s wait for the hint is kept as a way out, though with the opening running the trials never needed it. With reduced motion it should take about 0.3 s, which is reckoned and not tried.
- The grain of the paper is drawn into the sharp picture, so that nothing changes at the tap. The trial had none.

## Left for later
- A tap on the flake while the paper opens again after a scene takes the focus from the title, so it does not go to the flake. Nothing shows, and the next Tab key reaches the flake (found by QA).

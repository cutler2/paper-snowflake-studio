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
| `src/index.html`, `src/style.css` | `#tap-hint` above `#award` in `.said`, `#sky` inside `#finish`, and the layer `#fall`: canvas, pun, one button |
| `src/print.css` | Nothing: it already hides all but `#paper` |

Left behind from the trial: the `window` term times `.0`, `uShow` and `vA` where constant, `again`, `seek`, `window.trial`, its copy of `openPaper`, the page's own CSS.

## How it fits together
- **Layers.** `#fall` is opened with `openScreen('fall', $('finish-title'), closed)`, so Back, Escape, the browser's steps and `inert` on `#finish` are those of every screen. `closed` runs for every way out: it stops the graphics and opens the paper again. Focus goes to the title, and on to the flake when it lies flat, if it is still on the title. On first arrival it stays on the title, as now.
- **What is drawn where.** `#sky` lies in `#finish` behind the page, as in the trial. So the paper can open again over the fading sky. A class on `#finish` fades the title, ring and buttons in 0.6 s and hides the open flake at once. The transparent canvas lies in `#fall`, above.
- **The flake as a button.** The SVG switches between `role="img"` and `role="button"` with `tabindex="0"`. Only `.ring` takes the pointer, so the circle counts, holes included. The focus ring is the ring's own stroke. The hint is `aria-hidden`, because the button's name already says it.
- **Double taps and held keys.** `openScreen` already drops the second half of a double tap within 300 ms and 30 points, so the trial's 0.6 s wait goes. Repeats of Enter and Space are prevented on `#fall`, as Folded does for Enter, and so is the release of a Space pressed before the scene opened. `ui.js` already ignores a repeated Escape.
- **Time** is the sum of frame steps of at most 50 ms, as in the trial. A hidden tab gets no frames, so it pauses and goes on with no code of its own.
- **The pun** is a `role="status"` in `#fall`, there and empty from the start, filled once at 6.8 s. The letters are at most 0.3 of the room above the flake's far edge as it lies, which `start` returns, and stand in the middle of that room if it is small. The trial's 64 px fill almost all of it at 667 by 331 **(tried)**.

## When things are made
1. **At the press on Done, before the first frame of the opening:** the context and the grid. The context takes 12 to 45 ms at 4 times slower **(tried)**. No context means no scene.
2. **During the opening, one small step in each frame:** 5 shader programs, the sharp picture in 6 strips, the soft field, 18 blur passes, uploads. A generator does this, one `next()` for each frame.
3. **After the opening, or with reduced motion,** two steps in each frame. Until the last step there is no hint, for at most half a second (concern 1 of the spec).
4. A flake already prepared, by its path, is not prepared again. A changed design, or leaving the page, drops the steps under way. Between scenes the canvas is 1 by 1, to free memory.

| On the detailed flake, 4 times slower **(tried)** | |
|---|---|
| All at once, as the trial does | One frame of 567 ms |
| In steps | Longest step 27 ms. Longest frame 33 to 50 ms, and 67 when the context was made among them, which is why it is not |
| Ready | 0.6 to 0.9 s after the press, with 31 to 37 steps. The opening takes 1.5 s |
| A frame of the scene, the page's own work | 95% within 2.3 ms, worst 6.3 |
| From the tap to the first frame | 29 ms on a phone, 49 at 1280 by 720 |

A field of 256 would cost half, but steps make that needless, and 512 keeps the look the CEO approved. Blurring on the GPU would need one more extension that older phones may lack.

## What can go wrong during it
- **Context lost,** with or without a scene: `preventDefault`, end the scene, take the hint away. On `webglcontextrestored` everything is made again in steps, and then the hint returns. Any failure to compile or upload counts as "cannot be drawn", without an error in the console.
- **Resize.** Another width closes the layer, unless the page is only being printed. Another height gives the canvas its new size and moves the middle of the projection, so that the scene stays where it was and the snow reaches the new edge.
- **Reduced motion.** The same clock starts at 5.6 s, without snow. `#fall` and the page cross-fade in 0.5 s. The pun has no drift.

## Order of work
1. `fall.js` with its Node tests. 2. `scene.js`, compared with the trial. 3. The hint, the button and the layer, with their tests. 4. Endings, loss, resize, reduced motion. 5. Speed. 6. Existing tests, and one full `npm run check`.

## How it is proven
**Seeking, with no hook in the product.** `page.clock` drives the frames. Drawing 10 s of them takes 13 s, so while a test runs the clock it replaces `drawElements` and `drawArrays` on the browser's own WebGL prototype by nothing, and puts them back for the last frame: about 3 s **(tried)**. Under that clock `Event.timeStamp` must follow it too, or `screens.js` takes every tap for a second half, so the helper replaces that as well. CSS fades are finished with `getAnimations()`. All this is one helper, `test/falling.mjs`.

**Flags.** Chromium 159 gives WebGL 2 with no flags **(tried)**. `browser.mjs` still passes the trial's three, so that another version does not quietly skip the scene. So every test that opens the finish page runs with the scene there, as people do.

| Test | Criteria |
|---|---|
| `fall.test.mjs`, Node only | F7 (the table), F11 (order and exact words) |
| `fall-page.test.mjs` | F1 to F3 at every size; F4 with 60 s on the clock; F5 with `getContext` returning null; F20 for the hint |
| `fall-scene.test.mjs` | F6 and F10 from pictures at every size; F7 on the page; F9 with four flakes; F11 over seven scenes, 30 loads and storage; F20 for the puns; F22 |
| `fall-ending.test.mjs` | F12 (5 ways at 3 moments); F13 in real time; F14, F15, F16; F17 with `WEBGL_lose_context`; F18 as one frame 20 s late; F19, F21, F23 |
| `speed.mjs` | F24 and F25: the time of each frame's own work, and of each step |
| `page.test.mjs`, as it is | F26 |
| QA by eye, side by side with the trial at 8 moments | F8 |

Flakes and sizes share pages where they can. The aim is under a minute added to the check.

**Existing tests that change**
- `access` 26: the flake's new name and role.
- `finish` C2a and `scale` (the award): the level word is now under the hint, about 18 points lower in the same row. `scale` also compares the page before and after a press, so it must wait for the hint.
- `screen.mjs`: `seen` must know the flake's ring, which is a stroke and not an outline. `tabTo` passes the flake on the finish page.

## Risks
- **A real iPhone** is not measured here: shader compiling and fill rate in Safari are unknown. A program is one step, so a slow compile would show as a stutter in the opening. The CEO's try on an iPhone decides.
- **Two rows of words in 40 points** on the shortest phones: 18 and 22 fit, with nothing to spare.
- **The line round the flake** is drawn for the size it has at Done. After a resize it can be a fraction of a point thicker or thinner in the first frame.

## Decisions
- The 0.5 s wait for the hint is kept as a way out, though with the opening running the trials never needed it. With reduced motion it should take about 0.3 s, which is reckoned and not tried.
- The grain of the paper is drawn into the sharp picture, so that nothing changes at the tap. The trial had none.

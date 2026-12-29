# Plan: Privacy page

Status: approved by change lead, 2026-12-29

## Files that change
- `src/index.html`: the third link, the `#privacy` screen, the new last line of About, and `#feedback` (link and note) after `#story`. The text is plain markup. Links get their spoken name from `aria-label="… (opens in a new tab)"`, so no hidden words are needed.
- `src/title.js`: one more row in the `[id, link, close, draw]` loop, with nothing to draw, and `$(id).scrollTop = 0` after `openScreen`. Chromium otherwise reopens Privacy where it was left (measured: 340 pt down).
- `src/style.css`, reusing About's background and the text style of `#story p`:
  - `#more` becomes a wrapping flex row. `button, #feedback a` share the outlined look, hover included.
  - `#hearts` may shrink to a 78 pt box, which draws a flake of 65 pt. On short upright phones the gaps in About are 6 pt.
  - `#privacy` is one scrolling block. Its `.top` is `sticky`, opaque, and shows the same part of the background as the screen does there. `scroll-padding-top` keeps the focus clear of it.
  - At computer sizes `#policy` has `columns: 2`, and each `section` has `break-inside: avoid`.
  - About is placed again for computers (feedback under the story) and for a phone on its side (feedback under the flake).
- `test/title.test.mjs`, `test/title-back.test.mjs`, `test/page.test.mjs`, `test/screen.mjs`, and a new `test/privacy.test.mjs`.

No change to `screens.js`, `ui.js` or `print.css`: Back, Escape, focus, the double-tap guard and hiding on paper already cover any `.screen`. No new dependency.

## Order of work
1. Change the tests below and see them fail.
2. Markup and the loop, then styles, then screenshots at all nine sizes.
3. `npm run check`.

## Risks
**Does About fit?** Yes. Measured on 2026-12-29 in a scratch copy, in Chromium with this machine's default font (Inter). At all nine sizes About does not scroll, and the title's flake, name and Design button do not move.

| Size | Hearts flake across | Above the 64 pt limit |
|---|---|---|
| 375 by 548 | 100 pt | 36 pt |
| 360 by 560 | 110 pt | 46 pt |
| 360 by 640 | 83 pt | 19 pt, the tightest, because the text there is 17 pt |
| 844 by 340 | 142 pt | 78 pt |
| 390 by 664, 412 by 750 | 163, 234 pt | 99 pt or more |
| Computers | 337 pt or more | 273 pt or more |

- **Other fonts.** Liberation Sans (as wide as Arial) gives the same or more room. With DejaVu Sans, much wider than any phone's default, About scrolls by 11 pt at 360 by 560 and fits at the other sizes. Accepted: everything can still be reached.
- **Twice the text size on a phone on its side.** With a fixed minimum for the flake's row, the story ran under Close. `minmax(min-content, 1fr)` fixes it.
- **Only Chromium is tested.** The sticky row and the columns are standard, but Safari and Firefox are not checked here.

## How it is proven (tests and checks)
**Existing tests that change**
- Title word lists: `Privacy` is added in `title.test.mjs` and to `ORDINARY` and `YOURS`.
- `STORY` keeps the first three lines from change 004's intent. The new last line, "Send feedback" and the note are written in the test.
- The loops over `how` and `about` for Back, double taps and keys include `privacy`. The step that went from About to How it works by one Shift+Tab uses `tabTo`.
- `faults` also looks at `a:not(p a)`, and holds it to the button rules (44 pt, not clipped). It is not used on Privacy, which is longer than the screen by design.
- The test at twice the text size includes `privacy`, `#privacy li` and `#feedback a`. It measures text nodes, because the touch area of a link in the text is larger than its words.
- `page.test.mjs`: the ban on `https:` in `src`, `href` and `url()` becomes a check that the set of such addresses is exactly the two in the spec. The ban on `fetch(` and the like stays.

| Criterion | Proof |
|---|---|
| 1 | `title.test.mjs` and `title-back.test.mjs` 15 for words and fit; new: the links share one top, in both states, and at 667 by 375 too. QA compares places with the build before |
| 2, 4 | Words against the `> ` lines of `spec.md`, and against `STORY`. Headings and list items by role |
| 3 | Shown words, `aria-label`s and descriptions of the three screens match none of the four names |
| 5 | `faults` and no scrolling at every size, and a flake of at least 64 pt. QA shows the screenshot to a fresh reader |
| 6, 7 | New: no sideways scroll, last line in view, Close on top at the end, top after reopening; the left edge of each section's heading and text, and one or two columns |
| 8 | New: with a cut made and `https:` answered by the test, each link opens one tab, with no dialog and the same screen and cut |
| 9, 10 | The extended loops, history that throws or does nothing, and no new tab after a double tap |
| 11 | New: Down and Page Down scroll from the heading, Tab order, and each focus below the top row |
| 12 | New: roles, names and description in the accessibility tree |
| 13 | Colors worked out on the darkest background, `#b3cfe3` or the title's `#a9c9e0`. Words 7.7 or more, focus ring 4.5, outline of Send feedback 4.3 |
| 14 | `faults`, and how much of each line of the two links in the text really takes a press, by `elementFromPoint` (45.5 pt or more measured). QA found that the next line of text covered part of the 46 pt box, so the links are now `position: relative` |
| 15 | The test at twice the text size, which passes in the scratch copy |
| 16 | New: the PDF with Privacy open equals the one without, by `readPdf`, and has none of its words |
| 17 | The first test of `page.test.mjs`, extended: demo played, every screen opened, one named stored item, no caches or service workers |
| 18 | The allowlist above |
| 19 | QA, with a fresh reader |
| 20 | `npm run check`, with its real output in the report |

## Decisions
- With the keyboard's focus, a link in the text drops its padding, so that the ring goes round the words and not through the line above. Inline padding moves no text. Its touch area is smaller only while that ring shows.
- On a phone on its side the gap between the three links is `min(28px, 3vw)`, so that they stay in one row at 667 by 375.
- `aria-label` and not hidden text, so that the words on the screen are exactly those in the spec.
- The whole screen scrolls, not a box inside it, so that Down and Page Down work from the heading.
- The outline of Send feedback is `--line`, as on the tools, and not `--edge` as on other buttons. Over the glow `--edge` has only 2.8:1, and criterion 13 asks for 3:1.
- About's fit is not traded for smaller text anywhere.

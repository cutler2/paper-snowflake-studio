# Plan: Bring your favorite AI

Status: approved by change lead on 2026-12-29

Read `spec.md` first. `trial/` holds working code for the hard parts: lift it, but it was never reviewed, and the faults known in it are listed here. No new dependency.

## Files that change
**New in `src/`**
| File | What it holds |
|---|---|
| `request.js` | `requestFor(words)`: the trial's `promptFor`, written out as one text, with no `swap`. Compare its output with the trial's, byte for byte, before the trial is deleted. |
| `alike.js` | `lookOf`, `placeOf`, `tooAlike`, as in the trial. |
| `mix.js` | `makeMix({ pictures, style, random, now, rest, add })`, from the trial's `makeFlakes`. No page in it, so Node tests it. Calls `add({ design, points, level, names, parts }, index)` for each flake, where `index` is its ranked place and `parts` is for the tests, and resolves to `{ missing }`, the names in no flake. `level` is `score().label`. |
| `picking.js` | `createPicking(...)`: draws and runs Pick your pictures and Pick one. Owns the answer read and the present mix. |
| `speak.js` | `createSpeak({ button, note, add, fail, ended })`: the only file that knows `SpeechRecognition`. Returns `{ end }`. Without support it removes the button. |
| `kept.js` | `load()`, `save(state)`, `forget()`: one JSON entry in `sessionStorage`, each in `try`. What it loads is checked by type, and anything odd counts as nothing. |

**Changed in `src/`**
- `answer.js`: loses `INSTRUCTIONS` and `SCHEMA`. Keeps `readAnswer`. Gains `readPasted(text)`, which gives `{ problem }` (`empty`, `request`, `none`, `declined`, `uncut`) or `{ pictures, leftOut, partly }`, and `isNamed(name, words)`.
- `describe.js`: rewritten. The three steps, copying, pasting, the problems, going between screens, and saving. Keep from today: `lengthOf`, the counter, `arrange` and `refit` (moving a part between its phone screen and the computer's right side), `aboveKeyboard`, and the guard on held keys.
- `config.js`: `AI_APPS`, all the addresses in one place, with the iPhone app addresses of ChatGPT and Claude. The iPhone and iPad test is in `describe.js`: `/iPhone|iPad|iPod/` in the user agent, or `MacIntel` with `maxTouchPoints > 1`.
- `compose.js`: the small fix below. `LEVELS` stays, for `mix.js` and the tests.
- `ui.js`: drop `needsKey` and `here-needs`. Escape asks `describe?.leave()` before `closeScreen()`. At the end, `describe?.resume()`. `restart()` sets `picked = null`, and `pick` and `restart` call `describe.holds(Boolean(picked))`. `forHand` also turns "Tap" after a full stop into "Click".
- `index.html`, `style.css`: `#key`, `#get-key`, `#wait`, all `data-key` and their styles go. `#describe` gets the steps, `#pictures` is new, and `#pick` gets the new words and the styles. Privacy and Terms change.
- `../build.mjs`: no `connect-src`, and its comment.
- **Deleted:** `src/ask.js`, `test/ask.test.mjs`, `test/claude.mjs`, and last `changes/010-bring-your-ai/trial/`.

## How it works
**State** in `describe.js`, which is what `kept.js` saves: `{ open, place: 'steps' | 'pictures' | 'flakes', step: 1 | 2, copied, pasted, chosen: [index], style }`. `step` 2 means steps 2 and 3. `pasted` is the last 60,000 characters. `open` is true while Describe is open or a picked flake is in the designer. In memory only: `answer`, from `readPasted(pasted)`, with the named pictures first (a stable sort, so that `chosen` holds after a reload), and `mix = { key, flakes, missing, isDone }`, where `key` is the style and the selection. Only the last mix is kept.

**Screens.** On a phone `describe`, `pictures` and `pick` are stacked with `openScreen`, so the browser's Back works by itself. `open()` puts the stack back up to `place`. `leave()` closes all of ours that are on top without changing `place`, and returns false if none is, as when Privacy lies over them. Closing one by Back sets `place` to the one under it. On a computer the parts of `#pictures` and `#pick` sit in the right side of `#describe`, one at a time.

**Steps on a phone.** Each is an `h3`, a row button and a body. Open: heading and body. Reached but closed: the button, inside the `h3`. Not reached: only the heading. The row of step 2 or 3 opens both.

**Copying.** The trial's `copy`. It returns whether it worked, and gives the focus back after `execCommand`. `copied` is compared after `trim()` and joining spaces.

**Pasting.** The button calls `navigator.clipboard.readText()` in the press itself, and any rejection shows the box. An answer that arrives after Describe was left is dropped. The shortcut is a `paste` listener on `document`, for when `#describe` is on top, step 3 is open and the target isn't `#words`. The box handles `paste`, and `input` for keyboards that paste without saying so: it is emptied each time, and under 20 characters are ignored.

**`readPasted`.** From the trial's `findAnswer`, with three faults mended:
1. Nested brackets take 6 s (`{"a":` 8,000 times). Parse at most 1,000,000 characters in all, the outer records first, then stop.
2. `/\]\s*`*\s*$/` takes 2 s on `]` with 59,000 spaces after it. Trim the end first, by a loop or `trimEnd`.
3. Curly quotes are replaced everywhere, which breaks a sound answer with curly quotes inside a name. Read the text as it is first, and with them replaced only if that finds nothing.

**The mix.** As the trial, and:
- At most six. Once there are three, only pictures in no flake yet are used, while there are any.
- `rest` is wrapped to throw when time is up: 10 s with three flakes, 20 s in any case. That ends the mix as it stands. When the page stops it, `rest` throws too, and `makeMix` rejects. Any other error in `compose` counts as no flake.
- A level that gave nothing isn't tried again with the same pictures.

**Flakes on the page.** Only the new element is inserted, and the others are never put in again, so focus stays. `pointerdown` notes the button under it, and a click by pointer counts only on that same button. Leaving Pick one stops the mix. On return the flakes made are shown. If there were none and it hadn't finished, it starts again. "Didn't fit:" shows only for a mix that finished.

**Speak.** `continuous`, no interim results, `lang` from `navigator.language`. If `SpeechRecognition.available` exists, it is asked once, on the first press of Speak, with `processLocally: true`. (Changed while building: headless Chromium crashes the whole page when asked, so nobody who doesn't speak runs that risk.) Only `'available'` sets `processLocally`. `install` is never called. Stop calls `stop()`, so that the last words still come. Copying, leaving and a hidden page call `abort()`, and later results are ignored. `not-allowed` is Refused, `no-speech` or an end without words is Nothing heard, `aborted` by us is silent, and the rest, `service-not-allowed` included, is Any other. One button changes its text, so that focus stays.

## Slow selections: the cause and a small fix
Measured in Node over 22 saved answers and 3 styles, first with what starts selected, then with one picture. The machine was shared by four runs. The time is almost all in `adorn` in `compose.js`: near the level's limit of points, every ornament that fits goes over it, so nothing prunes the search. It then makes and scores up to 400 cuts, for each of up to 8 flakes. One call took 10.9 s, 10.5 s of it there, and gave nothing.

**Fix:** in `adorn`, count the ornaments that could be cut but went over `rules.most`, and give up after 4 (`const OVER = 4`). `mix.js` also skips levels that gave nothing, as above.

| What starts selected, no time limit | Median | 9 in 10 within | Worst | Third flake at worst | Flakes |
|---|---|---|---|---|---|
| Trial | 5.3 s | 12.6 s | 37.2 s | 20.1 s | 230 |
| With both fixes | 3.4 s | 8.0 s | 20.7 s | 7.1 s | 231 |

With one picture the worst goes from 31.0 s to 6.7 s, with 137 flakes both times. The limits of 10 and 20 s cut off the rest, and phones are slower, so they stay needed.

## Order of work
1. `compose.js` fix, `alike.js`, `mix.js` and their tests.
2. `request.js`, `answer.js` and their tests, with the comparison to the trial.
3. `kept.js`, `speak.js`, `picking.js`, `describe.js`, the page, styles and `ui.js`. Remove the key in the same step.
4. Policy, Privacy and Terms. Then the browser tests. Delete `trial/`, run `npm run check`, and update the README's line on what is stored.

## How it is proven (tests and checks)
`test/describing.mjs` loses the stand-in for Anthropic. It gains one for the clipboard (works, refuses, missing), one for speech, and `app.paste(answer)`. `rebuilt()` stays, for slow flakes. `test/answers.json` stays. N = new, C = changed, R = rewritten.

| Criteria | Test |
|---|---|
| 1, 3, 4, 6, 13, 15 to 17, 19 | `describe.test.mjs` R, all key and request tests deleted. 13 with `compose` slowed by `rebuilt` |
| 2, 21 | `describe.test.mjs` for the screens, `privacy.test.mjs` C for the policy text, `page.test.mjs` C: the list of addresses, no `fetch(`, `sessionStorage` allowed, no "Anthropic" or "API key" in the build |
| 5 | `describe.test.mjs`, with four user agents and touch points |
| 7, 8, 11 | `answer.test.mjs` C: schema test deleted, examples read from `requestFor`, each problem, hostile text timed. One browser test that HTML in names stays text |
| 9, 10 | `speak.test.mjs` N, in the browser with the stand-in |
| 12 | `composed.mjs` R, used by `composed-1` to `-3`: the mix for all 22 answers per style, with `now` fixed so that no limit cuts in. Keeps today's checks of cutting rules, level, and paper or hole. The check that all four levels are filled goes, as the spec dropped it |
| 14 | `mix.test.mjs` N with a made-up clock, and `speed.mjs` C: its 007 test now checks the limits and gaps of 200 ms at 4 times slower. `compose.test.mjs` C: a flake at its limit of points ends quickly |
| 18 | `kept.test.mjs` N, in the browser: a reload at each place, a new tab, storage that throws |
| 20 | `policy.test.mjs` C: no `connect-src`, and Anthropic is blocked like the rest. `site.test.mjs` as it is |
| 22, 23 | `describe-layout.test.mjs` R: keep `problems()`, new `through()`, and add 320 by 568 and 430 by 932 |
| 24, 25 | By people. Not in `npm run check` |

## Risks
- **iPhone:** pasting, `chatgpt://` and `claude://`, reloading and speech can only be proven on a real one. Safari's `continuous` speech is known to be uneven, so results are taken by index, each once.
- **The new request is untested by machine:** `answers.json` answers the old one. Add answers from the three apps when there are some.
- **`describe.js` moves parts between screens,** which was the main source of faults in 007. Keep the tests on resizing.
- **Time of the checks:** the mix tests should take about a minute and a half for each style, an estimate from the runs above.

## Decisions
Where the spec is silent, confirmed by the change lead:
1. On a computer someone can paste before copying. The words in the field then count as copied, and New description shows. Copy again is hidden until a copy.
2. New description keeps the style on the page, but removes it from storage with the rest.
3. Leaving Pick one by Change the pictures also stops the mix.
4. "Didn't fit" goes by name: with two pictures called "dogs", one used is enough.
5. A mix that was stopped by leaving with fewer than three flakes is made again on return, from the start. With three or more, the flakes made stay and no more are added. Without this, someone who left early had one or two flakes and no way to get more. A mix that ran out of time with no flakes is also made again. Time while the page is hidden doesn't count.
6. `composed.mjs` no longer checks that at least four pictures are used. The spec has no such criterion: a mix may leave pictures out, and "Didn't fit" names them.

## Settled while building
1. `trial/` is gone. The request was the same as its `promptFor`, byte for byte, and `answer.test.mjs` holds a checksum of it.
2. `picking.js` also gets the state that `describe.js` keeps, and `createSpeak` a `begun`. `screens.js` loses `swapScreen`, which only the key used.
3. On a computer, New description stands once, under the steps, and not again beside the flakes.
4. The group of styles has the spoken name "Style", which is not shown.
5. On reopening or reloading on a computer, the focus goes to Pick your pictures or Pick one if that is where the person was.

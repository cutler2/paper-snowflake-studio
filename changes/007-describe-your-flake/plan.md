# Plan: Describe your flake

Status: approved by change lead, 2026-12-29

## Files that change
New, in `src/`:
- `ask.js`: the only file that talks to Anthropic. `ask(words, key, signal)` makes one request and gives back the answer as plain data, or throws one of the reasons in the spec's table. `needsKey` is beside it. A trial build swaps this one file, as earlier trials swapped `print.js`.
- `answer.js`: the instructions, the schema, and `readAnswer`, which checks every value and gives pictures, the sentence and whether it was declined. It knows nothing of the network or the page.
- `compose.js`: `compose({ pictures, style, level, random, rest, used })` gives one flake or null: `{ design, level, parts }`, where each part has a name, `paper`, a place inside it, and `picture`, which is false for an ornament.
- `lines.js`: what a style looks like: outer edges, what sticks out between paper pictures, frames, ornaments, and how a picture's outline is straightened or rounded.
- `describe.js`: the key, the description, the wait, the choices, the messages, and what is kept until the page closes.

Changed:
- `rules.js`, `design.js`, `config.js`: the cut type `composed` (see Decisions), `LIMITS.composedLines`, and the constant that shows Describe to everyone, off.
- `state.js`: `start` can take a design, so a picked flake has a fresh history.
- `screens.js`: one screen can take another's place with no step in Back, for the key and the description, and a screen can open at a given heading.
- `ui.js`: the button in the designer, Pick another, picking, and three rows in `layout()`. `title.js`: Describe comes and goes with Design. Privacy can open at a heading.
- `index.html`, `style.css`: the button in both places, `#key`, `#get-key`, `#describe`, `#pick`, and the added Privacy lines, all hidden without the flag.
- `build.mjs`: the policy. `site-pictures.mjs`: `bypassCSP`, because it adds a script of its own.
- `package.json` stays. No new dependency.
- `test/`: `ask`, `answer`, `describe`, `describe-layout`, `policy` and `compose` and `composed-1` to `-3` are new, with `answers.json`. `rules`, `page`, `site`, `privacy`, `title`, `computer`, `screen` and `speed` are extended.

## How it works
**The request.** As agreed: plain `fetch`, streamed, `claude-opus-5-6`, medium effort, 20,000 tokens at most. A small reader puts lines together across chunks, takes `text_delta`, ignores events it does not know, and needs `message_stop`. Only `end_turn` is read further. One `AbortController` serves Stop, Close, Back, Remove, leaving the page and the 3 minutes. The answer is ignored if a later press or a stop came first.

**Which message.** By status, then `error.type`, then `error.details.error_code`. Never by the message text.

| Answer | Counts as |
|---|---|
| 401, also "CORS requests are not allowed" | key refused |
| 402 or `billing_error`; 429 with `enforced_`, `contract_` or `linked_organization_spend_limit_reached` | out of credit or at its limit |
| 400 `invalid_request_error` | a message that holds either way, see Risks |
| Any other 429, any 5xx, and in mid-stream `rate_limit_error`, `overloaded_error`, `api_error` or `timeout_error` | busy |
| 403 | not allowed |
| `fetch` throws, or the stream breaks off | offline |
| Anything else, such as 404 | something went wrong |

**The composer.** For each level, in order:
1. **Try.** Pick a layout and pictures by chance. Then each picture is made as large as fits, and not a size by chance. A hole may lie either way up, as many pictures are widest at the bottom and so is the paper far from the center. Quick checks of the air round it come first, then `tryCut` strict for every cut, and a strip of 4.3 mm or more.
2. **Rate** each one that fits: size of the pictures, a penalty for any under 18 mm, a second picture, the widest stretch of bare paper, how near it is to a little over half paper, whether it is in its level, and whether other levels already show its pictures.
3. **Finish** the best three with one or two kinds of ornament, the largest that fits first, never inside a paper picture. Rate again. The best one wins. One whose label is not that of its place is never offered. If none of the three is of its level, up to eight are finished.

The layouts are what makes the levels differ:

| Level | Layouts |
|---|---|
| Easy | One bold picture as a hole, six times, in a plain edge. Now and then as paper |
| Medium | Holes on one or both folds, or paper pictures at the points |
| Hard | Paper pictures at the six points, standing on a clean body with holes in it |
| Expert | Paper pictures standing in framed holes with other holes between, or a ring of twelve paper pictures |

**What is better than in the exploration:**

| Then | Now |
|---|---|
| One was chosen, and only then decorated | Three are decorated, and judged as finished flakes |
| Bare middles | The widest bare stretch counts against a flake, and Easy gets up to two ornaments |
| Ornaments cut into the paper pictures | They stay out, so the silhouettes read |
| Easy kept every corner of a picture, so few fitted | Easy also tries plainer outlines, by up to 2.2 mm |
| Facing pairs could be made paper, which broke them | Only a picture that stands is: on one foot, thickened to 4.8 mm if it is thin, or on two that close above a gap, such as a doorway, which is then cut out as well |
| Ragged nibbles beside the paper pictures | They stand on a plain edge, and what sticks out between them starts 5 mm away or is left out |
| The same pictures at several levels | One already shown counts against a flake, most of all as its main picture |

## Order of work
Tests come with each step. Each step leaves the checks passing.
1. The `composed` cut and its tests. Then the policy.
2. `answer.js` and `answers.json`. Then `lines.js` and `compose.js`, with a sheet of all flakes looked at by eye and shown to the change lead before any screen is built.
3. `ask.js` against saved streams, cut at every place.
4. The flag, the buttons and the screens. Then the wait and the choices, picking and Pick another.
5. Privacy, layout at every size, keyboard and speech.
6. `npm run check`, then the trial build.

## Changes made while building
Steps 1 and 2, 2026-12-29:
- **Layouts, sizes and feet** are as described above, and no longer as in the trial. Pictures of chance sizes came out small, and the levels looked alike. Seen on sheets of the five usable answers of seven that Claude gave unaided.
- **Easy and Medium keep sharp corners** in Natural, because each rounded corner costs points. The outer edge and the curves in the pictures carry the style there.
- **Fewer tries are needed:** a level stops at 30 good ones or 260 tries, or at 4 good ones after 3 seconds.
- **Measured again:** 0 of 300 places empty, over 5 answers, 3 styles, 4 levels and 5 seeds. In Chromium slowed 4 times, four levels took 5 to 12 s, and the longest stretch without a pause was 59 ms. The longest line had 124 places.
- **`answers.json` holds 5 answers** to the earlier instructions. The rest come with answers to the final ones.
- **For step 3:** the API can also end with `stop_reason: "schema_enforcement_failed"`, and `max_tokens`. Both are an unusable answer.

Steps 3 to 5, 2026-12-29:
- **One more file, `choice.js`,** holds the row of choices that Tab reaches once, which `ui.js` had and the styles need too. The computer size is in `screens.js`, for the same reason.
- **Without the flag its parts are taken out of the page,** not only hidden. A trial that needs no key takes the key's parts out too.
- **A style left half way** keeps the flakes it has and makes the missing ones later, instead of starting again.
- **See your flakes is hidden in the wait** on a phone, because a new answer is about to replace them.
- **On a computer one of our own flakes** lies on the right until there is an answer, so that half the page is not empty.
- **"Fitting them into flakes." and "Tap the one you like"** take turns in one place, so that nothing moves.
- **A key with characters that no request can carry,** such as a space or an accent inside it, is refused as not accepted, without a request.
- **On the new screens the edges and the alarm color** are a little darker than elsewhere, as measured against the blue behind them.
- **The API version is `2026-10-21`.** The API can also hand a refused request to another model (`fallbacks`). That is left out: a refusal has its own words here.
- **Measured in the page, 4 times slower:** four flakes took 5.8 to 11.3 s, the first 1.3 to 2.9 s, and the longest stretch without a pause was 59 ms.
- **`describing.mjs` and `claude.mjs`** in `test/` hold the stand-in for Anthropic.
- **For the trial build:** a page in a frame made from text has no address, so `?beta` never shows there. It needs `DESCRIBE_FOR_ALL` on, besides the policy.

After 17 more answers from Claude, 2026-12-29:
- **Hard and Expert were missing** for pictures that are wide at the top. As paper their top always went 97 mm out, where the sheet slopes away, so they hung off it. Now each stands as far out as the sheet allows. The frame round a picture always narrowed towards the top, and now stays wide if the picture is.
- **A Hard flake with too many lines** drops its second picture, and an ornament becomes the hole. Before, the whole try was thrown away.
- **If fewer than two pictures can stand,** the others get a short stem. No saved answer needs this.
- **Measured:** 0 of 440 places empty in each style, over 22 answers and 5 seeds. Before: Natural 10, Geometric 19, Crystal 17.
- **Answers made to have no picture that stands** still leave gaps at every level, about a quarter at Hard and Expert.

After the review and the full test run, 2026-12-29:
- **A picture nowhere wider than a stem** can't be given one. It is used as paper only if it stands by itself, or as a hole. Before, it emptied every level.
- **What waits behind Privacy** looks at the window's size when Privacy closes, and is forgotten if the description closes too.
- **A window that gets smaller during a request** stays on the description, with the wait and Stop, also if the focus was in the old flakes. Before, Pick one opened over the wait with the old flakes, which could no longer be picked once the answer came. After Stop or a failure, See your flakes brings the old ones back.
- **Each flake to pick is drawn to fill its place,** with 4 mm of air. Some are smaller since the composer changed, down to about 185 mm, and came out under 110 pt at one fixed scale. So a slightly smaller flake now looks as large as the others.
- **The `needsKey` branches in `src/` are kept on purpose:** the private trial build swaps `ask.js` for one that needs no key.

## Risks
The table is from the trial, before the build.

Measured on 2026-12-29 in scratch copies, in Node 22 and in Chromium with the processor slowed 4 times. The pictures were 18 drawn by Claude earlier, in 3 sets of 6.

| Question | Result |
|---|---|
| Does each level have a flake? | 213 of 216, over 3 styles, 4 levels and 6 seeds. Easy 54 of 54. The 3 misses were Expert flakes that stayed below 41 points. The build tries the next best then |
| Time for four levels, 4 times slower | Geometric 3.6 s and Crystal 3.4 s for the sets tried. Natural 10.6 and 13.5 s. At 6 times slower, 19.4 s at worst |
| First flake, 4 times slower | 0.8 to 3.6 s |
| Does the page stay responsive? | 95% of frames within 33 ms, the longest gap 58 ms, with a pause every 12 ms |
| Longest line in a flake | 141 places (Natural, Expert), against 8 parts by hand today |
| Does the policy break anything? | 11 test files, 131 tests, ran with it: print, share, download, grain, the falling flake, the sandboxed frame. Two failed because they list the addresses in the built file, and are to be changed. One timed out and passed twice alone. The API was reached. Another address, an outside script, image and style, an added inline script and a worker were blocked |
| Does the title fit? | With a button 57 pt high the flake is 231 pt at 375 by 548 and 246 at 360 by 560, against the least of 200. Nothing scrolls at any of the nine sizes |
| Cost | 20,000 tokens at $20 a million is 40 cents, and the input about 1 cent. Under 50 |

- **Few pictures tested.** The 18 are hand-picked and tidy. What Claude answers to these exact instructions will be rougher. That is why step 2 needs 20 fresh answers before the screens, and why the sheet is looked at.
- **A 400 has no code for a spend limit.** Anthropic sends a limit the person set as a plain `invalid_request_error`, and says not to match the text. So a 400 gets words that are true whether the limit or our request is the cause. A real key is first tried in the beta, by the CEO.
- **No request has been made with a real key.** The schema, the stream and the effort setting follow the documents only. A 401 was read from the terminal with the site's address as origin.
- **A phone that sleeps or changes app** in the wait may lose the connection. It then says "Can't reach Claude", and nothing is tried again.
- **Slow phones.** The slowdown is a stand-in. No iPhone or Safari was tried.
- **The trial build** swaps the script, so its hash no longer fits. It has to work the hash out again, or leave the policy out.

## How it is proven (tests and checks)
| Criteria | Test |
|---|---|
| 1, 2, 5, 6, 7, 9, 21 | `describe`: all words against the spec, the three addresses, a session without the flag that only asks for the page, each count from 159 to 201 with emoji |
| 3, 4, 27 | `describe-layout`: every screen at all nine sizes with `faults`, twice the text size, contrast, reduced motion, turning the window |
| 8 | The four links open one tab each. The cost is worked out from the limit in `ask.js` and the published price |
| 10, 11, 12, 14, 18, 19 | `describe`: requests answered and counted by the test, answers held back, stopped and sent late. The slowed processor makes flakes arrive one by one |
| 13, 15, 16 | `composed-1` to `-3`: 20 answers in 3 styles from fixed seeds. Each flake is loaded again through `fromData` and scored, and each listed place is looked up in the unfolded flake |
| 17 | `describe`: pick, two cuts, two Undos, print, share, finish, and the question on leaving |
| 20 | `ask` for each row and for streams cut at every place, and `describe` for each message, with a marker in the error text that must not appear |
| 22 | `describe`: a made-up key looked for in the page, address, history, console, storage, cookies, picture, print and every request |
| 23 | `policy`: as in the table above, with and without the flag |
| 24 | `answer` and `describe`: HTML, a script and 500 characters |
| 25 | `privacy`, extended, and the list of addresses in `page` |
| 26 | `describe-layout`: from title to picked flake by keys, and the names and announcements in the accessibility tree |
| 28 | Ten answers written by Claude outside the app, and the CEO with a real key |
| 29 | The existing tests of print, finish and score, unchanged |
| 30 | QA and the CEO's family |
| 31 | `npm run check`, with its real output. The composer adds an estimated 2 to 3 minutes of test time, run in parallel. `speed` gets the four levels within 20 s and no gap over 150 ms, 4 times slower |

## Decisions
- **A cut of its own type, `composed`,** and not a higher limit or splitting. It may have up to 200 parts, and passes everything else in `tryCut` unchanged. Only the strict path reads it. What a hand draws goes through `tidy`, which always makes a `free` cut of at most 8 parts, so there is no way round. Splitting would need every half-made step to be a sound flake by itself. An option on `tryCut` would make designs that `fromData` then refuses. The format becomes version 5, and older ones still load.
- **The main thread with pauses,** not a worker. It keeps up as measured. A worker would need the policy to allow `blob:` scripts, a second copy of the cutting rules in the file, and a frame that allows it, which the CEO's private demo may not.
- **Effort before time.** A level stops at 30 good tries or 260 tries. After 3 seconds it stops at 4 good ones. So a slow phone gets fewer to choose from, never none because of time.
- **Chance is handed in.** `compose` takes `random`, and the page passes `Math.random`. Tests pass a seed, or set `Math.random` before the page loads.
- **The policy** is `default-src 'none'`, the script by its hash, `style-src 'unsafe-inline'`, `img-src 'self' data: blob:`, `connect-src https://api.anthropic.com`, `base-uri` and `form-action 'none'`. Inline styles stay allowed, because the sheet and the menu set them. `'self'` is for the site's icon.
- **On a computer** the style choices and the flakes move into the description's screen, and on a phone into `#pick`. They are the same elements, so there is one set, and turning or resizing loses nothing.
- **The key** is one variable in `describe.js`, handed to `ask` and emptied on `pagehide`, which also covers the browser's Back.

## Paused: the new wait (2026-12-29)
The CEO paused this to save credits. The commit "Unfinished: a wait to play with" holds a first draft that has never been built, run, tested or looked at. The last finished state is 6171e59.
- **Drafted:** `src/spin.js` (the flake that turns), `src/ring.js` (the ring's pace), and changes in `describe`, `ask`, `answer`, `index.html`, `style.css`, `screens`, `title` and `ui`. The spec's "The wait" and criterion 11 are finished.
- **Left:** read the draft against the spec and complete it, update the old tests of the wait and add new ones, look at screenshots, QA, review, then update this plan and the CEO's demo.
- **The trial's own `ask.js`** has to pass `onText` on to `sample.json`.
- **The ring's usual time** is a guess of 45 seconds. The CEO was asked how long the demo took.

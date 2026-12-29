# Plan: Describe your flake

Status: approved by change lead, 2026-12-29

## Files that change
New, in `src/`:
- `ask.js`: the only file that talks to Anthropic. `ask(words, key, signal)` makes one request and gives back the answer as plain data, or throws one of the reasons in the spec's table. `needsKey` is beside it. A trial build swaps this one file, as earlier trials swapped `print.js`.
- `answer.js`: the instructions, the schema, and `readAnswer`, which checks every value and gives pictures, the sentence and whether it was declined. It knows nothing of the network or the page.
- `compose.js`: `compose({ pictures, style, level, random, rest, used })` gives one flake or null: `{ design, level, parts }`, where each part has a name, `paper` and a place inside it.
- `lines.js`: what a style looks like: outer edges, branches, ornaments, and how a picture's outline is straightened or rounded.
- `describe.js`: the key, the description, the wait, the choices, the messages, and what is kept until the page closes.

Changed:
- `rules.js`, `design.js`, `config.js`: the cut type `composed` (see Decisions), `LIMITS.composedLines`, and the constant that shows Describe to everyone, off.
- `state.js`: `start` can take a design, so a picked flake has a fresh history.
- `screens.js`: one screen can take another's place with no step in Back, for the key and the description, and a screen can open at a given heading.
- `ui.js`: the button in the designer, Pick another, picking, and three rows in `layout()`. `title.js`: Describe comes and goes with Design. Privacy can open at a heading.
- `index.html`, `style.css`: the button in both places, `#key`, `#get-key`, `#describe`, `#pick`, and the added Privacy lines, all hidden without the flag.
- `build.mjs`: the policy. `site-pictures.mjs`: `bypassCSP`, because it adds a script of its own.
- `package.json` stays. No new dependency.
- `test/`: `ask`, `answer`, `describe`, `describe-layout`, `policy` and `composed-1` to `-3` are new, with `answers.json`. `rules`, `page`, `site`, `privacy`, `title`, `computer`, `screen` and `speed` are extended.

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
1. **Try.** Pick a layout: pictures as holes on one or both folds, paper pictures at the six points with holes between, or paper on both folds. Then pick pictures, sizes and places by chance. Cheap checks come first, then `tryCut` strict for every cut, a strip of 4.3 mm or more, and the app's own score.
2. **Rate** each one that fits: size of the pictures, a penalty for any under 18 mm, how many different things it shows, the widest stretch of bare paper, how near it is to half paper, and whether it is in its level. Pictures already used at an earlier level count less, so that the four differ. (That last point was not in the trial. The rest was.)
3. **Finish** the best three with ornaments, the largest that fits first, never inside a paper picture. Rate again. The best one wins. One whose label is not that of its place is never offered.

**What is better than in the exploration:**

| Then | Now |
|---|---|
| One was chosen, and only then decorated | Three are decorated, and judged as finished flakes |
| Bare middles | The widest bare stretch counts against a flake, and Easy gets up to two ornaments |
| Ornaments cut into the paper pictures | They stay out, so the silhouettes read |
| Easy kept every corner of a picture, so few fitted | Easy also tries plainer outlines, by up to 2.2 mm |
| Facing pairs could be made paper, which broke them | Only a picture that stands on a foot 3.4 mm wide or more at 24 mm is |

## Order of work
Tests come with each step. Each step leaves the checks passing.
1. The `composed` cut and its tests. Then the policy.
2. `answer.js` and `answers.json`. Then `lines.js` and `compose.js`, with a sheet of all flakes looked at by eye and shown to the change lead before any screen is built.
3. `ask.js` against saved streams, cut at every place.
4. The flag, the buttons and the screens. Then the wait and the choices, picking and Pick another.
5. Privacy, layout at every size, keyboard and speech.
6. `npm run check`, then the trial build.

## Risks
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
- **Effort before time.** A level stops at 16 good tries or 1,200 tries. After 3 seconds it stops at 4 good ones. So a slow phone gets fewer to choose from, never none because of time.
- **Chance is handed in.** `compose` takes `random`, and the page passes `Math.random`. Tests pass a seed, or set `Math.random` before the page loads.
- **The policy** is `default-src 'none'`, the script by its hash, `style-src 'unsafe-inline'`, `img-src 'self' data: blob:`, `connect-src https://api.anthropic.com`, `base-uri` and `form-action 'none'`. Inline styles stay allowed, because the sheet and the menu set them. `'self'` is for the site's icon.
- **On a computer** the style choices and the flakes move into the description's screen, and on a phone into `#pick`. They are the same elements, so there is one set, and turning or resizing loses nothing.
- **The key** is one variable in `describe.js`, handed to `ask` and emptied on `pagehide`, which also covers the browser's Back.

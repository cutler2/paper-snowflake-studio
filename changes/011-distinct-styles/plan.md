# Plan: Three styles that look different

Status: approved by change lead on 2026-12-30

A prototype was measured on the whole test set. It is in the project files, `flake-styles/proto/`, with contact sheets. Lift it, but it was never reviewed. No new dependency.

## Files that change
| In `src/` | Change |
|---|---|
| `arrange.js` (new) | The arrangements of each style, and how often each is tried |
| `styles.js` (new) | `createStyles`: the flakes of the three styles, and whose turn it is. No page in it |
| `compose.js` | The search, the shared tools and the rating. `standing` and `onStem` stay. Gains `effort` and `shown`, the flakes a new one must not be like. Each picture part gains `tall`, in mm. Refuses a flake outside its style's values (below), also for new answers |
| `lines.js` | Keeps `FOLDS`, `curve`, `soften`, each style's `outline`, and new `ornaments` |
| `mix.js` | Quick tries at every level first, then harder ones. `isOver` replaces its clock. If the pictures in no flake yet fit nowhere, all are tried |
| `score.js` | Exports two readings that it makes already: points before tightness. The scale is unchanged |
| `picking.js` | Uses `styles.js` |

No edit in `ui.js`, `title.js`, `describe.js`, `index.html`, `describing.mjs`, `rules.js` or `alike.js`. With "Show Describe to everyone", only the Describe tests overlap.

**Removed:** the layouts `holes`, `arms`, `windows` and `crown` with their rating in `compose.js`, and `edges`, `lobe`, `base`, `frame` and the old ornaments in `lines.js`.

## How one session keeps three styles
`picking.js` holds one session for each answer and selection, in memory only. For each style it keeps the flakes, their buttons, `missing` and whether it is done.

- **Turns.** Each style has 5 s of its own work, the one in view first. What is left of 19 s goes to styles with fewer than three flakes: the one in view first, also before the others' turns, which stay whole.
- **Switching.** Each style is one running `makeMix`. At its next rest (at most 130 ms, measured) it waits, and the chosen style runs. Later it goes on from the same place, with its flakes.
- **Leaving** stops all at their next rest, and time stands still. `show()` goes on.
- **Reset.** The key is the selection. `show()` compares it, so a selection changed and changed back keeps everything. A changed one, a new answer or New description ends the session and its work.
- **Showing.** Buttons are made as flakes arrive and kept, so a switch only puts them in place. Only the style in view changes the page, its words and speech. A ready style speaks its end message. One that ran out of time with no flakes is made again when chosen, as today.

## Proposed values for criterion 1
Measured on 307 flakes, lowest to highest. The bold values are proposed.

| | Geometric | Natural | Crystal |
|---|---|---|---|
| Fill | 60 to 86%, **at least 58%** | 50 to 84%, **at least 50%** | 21 to 52%, **at most 52%** |
| Notch | 0.56 to 0.83, **at least 0.55** | 0.25 to 0.70, any | 0.14 to 0.40, **at most 0.40** |
| Curve | 0%, **at most 10%** | 34 to 94%, **at least 33%** | 0 to 9%, **at most 12%** |

Curve parts Natural from both others by at least 21 points, and notch parts Geometric from Crystal by 0.15. Fill no longer parts Natural from Crystal. Crystal needs 52%, not 40%, because broad pictures, such as pianos, fill the space between thin arms.

## Measured against the other criteria
- **3:** pictures are at least 18.0 mm tall, and the largest in each flake at least 24.0 mm.
- **4:** `composed.mjs` passes for all styles.
- **5:** 98, 104 and 105 flakes, against 80, 84 and 73 today. No answer has fewer in any style.
- **6:** two runs of all answers, slowed 4 times: one of 132 mixes was short (pianos in Natural, one flake instead of two).
- **7:** first flake after 2.5 s at most, all styles done after 19.0 s at most. This was the engine in Chromium, without the page.
- **9:** the longest stretch without a rest was under 130 ms.

## Order of work
1. Today's counts, from the prototype, as `test/flake-counts.json`.
2. The engine and its tests. The old arrangements go in the same step.
3. `styles.js` and its test, then `picking.js`.
4. Browser and speed tests. Merge `main`, then `npm run check`.

## How it is proven (tests and checks)
| Criteria | Test |
|---|---|
| 1, 3, 4, 5 | `composed.mjs`: gains the measures, written apart from `compose.js`, heights and counts |
| 2 | QA, with flakes picked at random |
| 6, 7, 8, 9 | `speed.mjs`: five answers (0, 5, 7, 8, 17), new. QA runs all |
| 10 to 13 | New `styles.test.mjs` with a made-up clock, and `describe.test.mjs` in the page |
| 14 | `describe.test.mjs`, "15, 16", changed: one style without flakes, the others with |
| 15 to 19 | Existing Describe tests. New: announcements, and all styles in the layout tests |
| 20 | A search for the removed names |

Changed because the behaviour is replaced:
- `describe.test.mjs` "16": on return few flakes also stay. "14": the new time limits.
- `mix.test.mjs` "14": the time rule moves to `styles.test.mjs`.
- `compose.test.mjs`: two tests expect a Crystal Easy flake from stars or jerseys, which have too many lines for the new look. They will use other pictures or levels.

## Risks
- **Criterion 6 can miss by chance** for one hard picture, as above.
- **Criterion 2.** The likeliest mistakes are Crystal's plates with holes, and Geometric's second arrangement with pictures in the notches. Trying them less often costs flakes.
- **A real iPhone** is untried. The time limits hold there, but there may be fewer flakes.
- **Crystal may tear.** Its thinnest strips are at today's limit.
- **The check takes longer:** about 130 s for the test set, three styles side by side.

## Decisions
- Medium mostly shows one kind of picture, as a second rarely fits in 25 points.
- The change lead approved the proposed values for criterion 1, and the rare chance miss in criterion 6.
- Crystal's ring, the wagon wheel of paper strips around the arms, was not in the look that the CEO approved, and was in most answers of the prototype. It is used only where an answer would otherwise fall below today's count or have fewer than three flakes, and at most once in a mix. Arms with side spikes, and shorter arms between them, come first.

## What the build changed
- **The ring** is its own last step in `mix.js`. The app can't know today's count of a new answer, so the rule is: fewer than three flakes, or neither an Easy nor an Expert one though every picture is already used both as a hole and at the edge. The second part is for "Hiking in the mountains", which can't have today's five flakes without it. The ring comes after three tries at each level, not after all, or a slow phone would run out of time before it: in the first run two mixes were short for that reason. In the test set 8 answers have a ring, all needed, and `composed.mjs` checks that.
- **More side spikes.** A flake whose arms have them is preferred, and they are tried more often.
- **Needles between the arms** were too thin for the rules at Hard and Expert, so they never came. They are now as broad as an arm up to their tip. Hard and Expert Crystal flakes of one picture come from this.
- **Flakes that show at once don't fade in.** Only one that has just been made does.
- `compose` also takes `isLast`, for the ring alone.
- **After review:**
  - The style in view goes on past its turn while there is spare time, as criterion 11 now says. So in `styles.test.mjs` "7", Geometric ends after 14 s, not 10: Natural, in view with one flake, has the spare 4 s first.
  - The ring never makes a seventh flake, and a style without a last resort skips it, so that it costs no later tries. `makeMix` takes `make`, for the tests of this.
  - A style that fails with an error ends with the flakes it has, and the others go on.
- `EVERY_ANSWER=1 node --test --test-name-pattern="^011" test/speed.mjs` runs criteria 6 to 9 on all answers.

Measured again, on the test set with the clock stopped:

| | Geometric | Natural | Crystal |
|---|---|---|---|
| Flakes, and today | 100, 80 | 105, 84 | 98, 73 |
| Fill | 60 to 86% | 50 to 85% | 22 to 52% |
| Notch | 0.56 to 0.84 | 0.27 to 0.69 | 0.14 to 0.40 |
| Curve | 0% | 34 to 94% | 0 to 10% |

Pictures are at least 18.0 mm tall, and the largest in each flake at least 24.0 mm.

With the real clock and the processor slowed 4 times: the first flake after 2.6 s at most, all styles done within 20 s, a ready style shown within 50 ms, and at most 165 ms without a rest. All 22 answers ran before the ring was moved, and the answers with the fewest pictures again after it (13 runs). There one mix was short by chance: teeth in Natural, two flakes instead of three.

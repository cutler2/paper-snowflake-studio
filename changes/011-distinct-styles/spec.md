# Spec: Three styles that look different

Status: approved by change lead on 2026-12-30

`changes/010-bring-your-ai/spec.md` holds unless changed here. **(D)** marks a decision of the change lead. Millimeters are on the app's own flake, 200 mm from point to point.

## User flow
1. After **Make flakes**, Pick one fills with flakes of the style in view, as today. The app then makes the other two styles out of sight.
2. The person taps another style. Its flakes show at once if ready. Otherwise those made so far show and the rest arrive.
3. Going back to the first style shows the very same flakes.

## Behaviour and visual direction

### The three styles
| | Geometric | Natural | Crystal |
|---|---|---|---|
| Shape | Solid star, straight edges, shallow notches | Flower with round petals | Six thin arms from a small middle, mostly air |
| Easy, Medium | Pictures are holes in the star | Pictures are holes in the petals | Small paper pictures at the tips, side spikes from Medium up |
| Hard, Expert | Paper pictures in a triangle or diamond, holes between | Paper pictures between the petals, holes in the petals | Paper pictures at the tips, shorter arms or needles between, holes in the middle |
| Small cutouts | Diamonds, triangles | Petals | Slim shards |

- The look to match is "New" in `layout.html`.
- Each style chooses which selected pictures suit it. **(D)** If too few do, it uses a second arrangement of its own, never another style's look.
- Cutting rules, scale, ranking, the limit of six and the rule against two alike stay.

### When flakes are made
- The style in view is made first, then the others, one at a time. Choosing a style moves it to the front. The interrupted one keeps its flakes and goes on later. **(D)**
- All three styles are kept until Make flakes with a changed selection, a new answer or New description. **(D)**
- Leaving Pick one stops all work. On return the flakes made are there, however few, and unfinished styles go on. This replaces "otherwise they are made again" in 010.
- After a reload flakes are made again, as today. What is stored, and its form, doesn't change.
- The engineer decides how the styles share the 20 seconds, but none may use up another's turn.

### Screens and speech
- Screens, controls and words stay. **(D)** The lines under the flakes speak only of the style in view.
- Choosing a ready style speaks the existing end message, such as "5 flakes. Pick one.", so that someone who can't see the screen knows the flakes changed. Focus stays on the style pressed.

### Removed
The shared arrangements in `src/compose.js`, and all edges, frames and small cutouts in `src/lines.js` that no style uses any more.

## Acceptance criteria
**The test set** is every flake that all of `test/answers.json` gives in each style, with the starting selection, seeds and stopped clock of `test/composed.mjs`.

**Three measures**, taken from the finished, unfolded design. The outer edge is its outermost closed line.
- **Fill:** the area inside the outer edge, holes included, as a share of the uncut sheet.
- **Notch:** the shortest distance from the center to the outer edge, divided by the longest.
- **Curve:** the share of the outer edge's length in pieces under 8 mm long that turn less than 30 degrees at both ends.

### Looks
1. Every flake in the test set is within its style's values. The engineer may tune them from measurements, with the change lead's approval, but must keep a gap between any two styles in at least one measure.

| | Geometric | Natural | Crystal |
|---|---|---|---|
| Fill | at least 58% | at least 50% | at most 52% |
| Notch | at least 0.55 | any | at most 0.40 |
| Curve | at most 10% | at least 33% | at most 12% |

2. Someone who did not build it gets 24 unlabelled, shuffled flakes from at least six answers, two for each style and level, picked at random. Told only the style names, they name the style of at least 23.
3. Every picture in the test set is at least 18 mm tall along its fold, and the largest in each flake at least 24 mm.
4. Every check in `test/composed.mjs` passes for all styles, including paper pictures and holes together in Hard and Expert. The rules, the scale and `src/alike.js` are unchanged.

### How many
5. Before the build, today's number of flakes for each answer and style in the test set is saved in a test file. Afterwards no answer gives fewer in any style.
6. With the real clock and slowed processor below, each answer gives at least three flakes in each style, or the saved number if that is lower.

### Speed
In Chromium, with the processor slowed 4 times. `npm run check` covers five answers, among them those with the fewest and most selected pictures. QA runs all once before release and names the machine.

7. After Make flakes, the first flake in view shows within 3 seconds, and all three styles are done within 20.
8. A ready style shows all its flakes within 300 ms of the press.
9. While flakes are made, the page answers a tap within 200 ms.

### Changing style
10. Going through all styles and back shows the same designs in the same order, and makes none again.
11. Choosing an unfinished style shows the flakes it has, and the next one made is of that style, as long as the others' own turns stay whole. If the chosen style has used up its turn and the spare time, the others go first. The interrupted style later finishes with its earlier flakes still there.
12. After Make flakes with a changed selection, no style shows an old flake or an unselected picture. A selection changed and changed back before Make flakes keeps all flakes.
13. After leaving Pick one half way, by each way out, no work goes on. On return the earlier flakes are there and all styles finish.
14. "Didn't fit" names exactly the selected pictures in no flake of the style in view. If one style has no flakes, "Nothing fits this style" shows there only.

### Nothing else changes
15. Words, controls and stored entries are as before. Other Describe tests pass unchanged, except where they hold the behaviour replaced above.
16. A session stored by the version before this change opens with the same place, words, pictures, selection and style. A damaged one is ignored. Both still hold once merged with the change that shows Describe to everyone.
17. A picked flake can be cut, printed and shared, and Pick another shows the same flakes. A composed flake saved before this change opens unchanged.
18. By keyboard alone a person can change style and open a flake, with the focus always visible. Each announcement is made once, and none is about a style out of view.
19. At 320 by 568, 390 by 664, 844 by 340 and 1280 by 720, and at twice the text size, flakes of all styles are whole, nothing overlaps and scrolling is only downwards. Flakes are at least 110 pt across at normal text size, with a contrast no lower than before this change.
20. Nothing listed under Removed is left or referred to.
21. **Real iPhone, by the CEO:** after the first wait, changing style shows flakes at once, and the style can be told without its label.

## Concerns, settled by the change lead
1. **Fewer flakes on a slow phone.** Today's app also stops early on a slow phone, so "as many as today" is held by criterion 5, with a stopped clock. Criterion 6 is the floor on a slow phone. The intent is not changed.
2. **The values in criterion 1 are estimates.** The engineer measures a prototype first and proposed the values now in the table, from 307 flakes.
3. **Crystal needs pictures that stand as paper.** It gets a second arrangement before any rule is loosened.
4. **Crystal may tear.** Nobody here can cut paper, so the release request tells the CEO that it is untried.
5. **Contrast on Pick one.** QA measured the flake's outline at about 2.7:1 as drawn, the same before this change. The styles don't alter it, so it goes to the product manager as separate work.

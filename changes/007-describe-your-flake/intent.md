# Intent: Describe your flake

Status: approved by CEO on 2026-12-29, with the layout, on the condition that Describe only starts a new flake. The build waits for change 005 to merge.

The screens are sketched in `layout.html` beside this file. Points marked **(assumption)** are the change lead's and can be corrected.

## Problem
A personal flake is the point of the product, but today every one starts from blank paper. The CEO wants people to be able to say what matters to them and get a flake that shows it, can really be cut, and is as easy or hard as they want.

An exploration on 2026-12-29 showed that this can work. The AI draws a few pictures. Built-in rules compose them into a flake, check that it can be cut and rate it. The CEO likes the layout, the choice of level and style, and describing.

## Proposed outcome
1. **Describe** sits below Design on the opening screen, and beside the tools while the paper is blank. It only ever starts a new flake: it goes away with the first cut, and comes back if the paper is blank again. **(CEO, 2026-12-29)**
2. You write up to 200 characters and can choose a style: geometric, natural or ice crystal.
3. You see up to four flakes, from Easy to Expert, and tap one. It says what could not be shown, such as a name. Changing the style does not ask the AI again.
4. The flake opens in the designer as an ordinary flake. You can add cuts, take them back, print it and save a picture.
5. **The design decides what is a hole and what is paper.** It starts from half and half. Easy uses plain, bold shapes, either way. Hard and Expert always mix the two. **(CEO, 2026-12-29)**
6. A description that is too long is not sent. One that does not suit a family product gets a kind refusal and a suggestion. Sad family subjects are welcome.

## What stays, what is replaced, what goes
| | |
|---|---|
| **Stays** | Design as the main button, every tool and shape, the scale, Undo, the cutting rules, the finish screen and the printed page. |
| **Replaced** | Nothing. |
| **Removed** | Nothing. |

## Who it affects
Everyone sees Describe. Only people with access to Claude can use it, and everything else works without it.

## Constraints
- No spending by the project. Each person uses their own Claude API key, kept on their device and sent only to Anthropic. This needs its own approval, with a privacy decision.
- The description goes to Anthropic and nowhere else. The project keeps no copy.
- The app's own rules decide what can be cut and how hard it is, never the AI.
- Built after change 005, whose designer it extends.

## Not doing
- Describing a change to a flake that already has cuts, or adding to one by describing.
- Photos, names, letters or numbers.
- Moving, resizing, swapping or removing a picture in the flake. The CEO found it more complex than needed for now (2026-12-29).
- A choice between holes and paper.
- Random flakes without AI, which is a separate change. It could share the styles.

## How we will know it worked
- Someone describes something real, picks a flake and prints it without help.
- Someone who did not write the description can name at least one picture in the flake.
- One Medium flake and one Expert flake are cut from real paper.
- A set of tricky descriptions, both unsuitable and merely sad, is handled as above.

## Open questions
1. Is an API key acceptable for the first version? It is the step most likely to lose people.
2. Should Expert flakes that go past the top of the scale be offered?

## Known risks
- The live AI step has not been tried by the change lead, only with stand-in answers.
- Styled flakes are mostly Expert, and Easy sometimes has nothing to offer.
- One cut can have at most 8 parts today. AI pictures need more, or have to be split into several cuts.

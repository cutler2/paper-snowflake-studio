# Intent: Make the first snowflake effortless

Status: approved by CEO on 2026-12-28, with the layout

The layout and journey are sketched in `layout.html` beside this file. Points marked **(assumption)** are the change lead's and can be corrected.

**Corrected on 2026-12-28:** the CEO dropped Surprise as a mode after approving this, and that is on `main` (change 004). The Design and Surprise switch is gone from this intent. Where the layout still draws it, or the folded triangle behind it, leave it out. Nothing else approved has changed: the reveal is reached through Folded, which arrives with the first cut.

## Changed on 2026-12-29, after the CEO tried part 1
The CEO liked the first screen but was unsure of the second and third: starting zoomed in is odd before you have seen a whole snowflake, there are too many buttons, and tools sit in the same class as other buttons. The CEO asked for a separate, clearly labeled demo with notes, and for the designer to start on the whole flake, then left the layout to the PM ("you decide"). This section wins over everything below.

1. **The demo is a walkthrough of its own,** not a cut inside the designer. Three steps, cut, unfold and print, with one short note each, labeled Demo, and Skip always in view. It plays once per device, the first time someone taps Design, and again from How it works. It ends, or is skipped, into the designer.
2. **The designer opens on the whole flake, blank.** Zooming to a piece or to the center, and turning, start from there.
3. **Each kind of control has its own place:** the tools in one bar, the view buttons small beside the paper, and one main button for the next step.
4. **While a line waits, the tools step aside.** Only a way to drop it and Cut remain. "Flip cut" becomes a small "Swap sides" beside the paper, shown only when there are two sides.
5. **The level is one word after the first cut.** The full scale moves to the finish screen.
6. **Still as approved below:** any line becomes a cut, plain hints, and Print without the switch.
7. **Gone with it:** the cut drawn ready in the designer, its quiet screen and Skip, the step back after the first cut, the replay on separate paper with Back to my flake, the small round flake, and Print in the designer on a computer.

## Problem
The CEO wants an interface so intuitive that no demo is needed. A walk through the released version on an emulated iPhone 13 found where a newcomer would get stuck:

- **The first line can be refused.** Of 12 natural drawings, 8 became a cut and 4 were refused (a short line, a "V", a curve and a zigzag), all because the line did not start and finish at an edge. The change lead chose the 12 drawings, and no newcomer has been watched yet.
- **The first screen asks a lot.** It has a row of buttons, a scale at zero, and a hint about "fold lines", which mean nothing yet.
- **The example looks like a cut but is not one.** The dotted diamond cannot be tapped or cut.
- **Unfold is confusing at the start.** It does nothing until there is a cut, and Folded, right above it, only changes the view.
- **Print asks the same thing twice.** The two pictures and the switch both choose whether to include the folding steps.

## Proposed outcome
1. **A first cut is ready, and it is the demo.** The first flake on a device opens with the diamond already drawn as a real cut, traced once by a moving dot, and again every few seconds until someone touches it. One tap on **Cut** makes it, and drawing or choosing a shape replaces it. **(assumption)**
2. **Any line becomes a cut.** A line that stops short is joined to the nearest fold or edge, and shown before it is cut, as now. A cut that would tear the paper is still refused with a reason.
3. **The screen starts calm.** Until the first cut there are only the title button, Skip, the small flake, Draw, Shapes and Cut. The scale, Undo, Redo and the view buttons arrive with it, or with Skip, and stay. **(assumption)**
4. **The first cut shows how it repeats.** On a phone, the view steps back to the whole flake for a moment, then returns.
5. **One dark button for the next step:** Cut, then Unfold, then Print.
6. **Plain hints.** One short line under the paper: "Tap Cut, or draw your own", then "Cut again, or unfold it".
7. **Skip and replay.** **Skip**, on the first screen, clears the diamond and brings in the other buttons. How it works gets a **Play the demo** button. If a flake is under way, the replay uses separate paper, and Skip or **Back to my flake** returns to it unchanged. **(asked for by the CEO, 2026-12-28)**
8. **No other guide.** The three planned prompts (make a cut, unfold it, print it) would repeat what the screen already shows. A prompt is added only at a step where newcomers are seen to get stuck.

## What stays, what is replaced, what goes
| | |
|---|---|
| **Stays** | Every drawing tool, the shapes, the dots, Flip cut, the close-up, Center, Turn, Folded, the scale and the unfold animation. A cut is always shown before it is made. |
| **Replaced** | The dotted example, by a real cut. The hints about fold lines, by plain ones. On phones, Folded moves from the bottom row to beside the paper, with Center and Turn. |
| **Removed** | The "Include folding steps" switch. The two pictures make the same choice. The refusal of a line for not reaching an edge, wherever it can be joined. |

## Who it affects
Newcomers most. People who know the designer see the demo at most once on a device, and can skip it.

## Constraints
- No spending, accounts, personal data or public website. Only that the demo has been seen is remembered, on the device itself, and never sent anywhere. **(assumption)** If a browser forgets it, the demo plays again.
- iPhones in Safari and Android phones in Chrome are equal targets. A computer gets the same start, with the whole flake in view.
- Works by keyboard and with a screen reader. For people who ask their device for less motion, nothing traces itself and the view does not move.
- Few words, and no description that people would not miss.
- Built after the title screen (change 004) and before random flakes. **(proposed by the PM)**

## Not doing
- A video, a tour or a longer guided mode.
- Changes to the printed page or its folding steps.
- Changes to the title screen or About, or to How it works beyond the demo button.
- New shapes or drawing tools.

## How we will know it worked
- Someone who has never seen it makes a cut, unfolds the flake and reaches Print without help or a question. The CEO is asked to try this with one or two people.
- The four refused drawings each become a cut.
- Skip and Play the demo are each found without help, and neither loses a flake.

## Open questions
None. The CEO approved one real cut as the demo.

# Intent: Title screen

Status: approved by CEO on 2026-12-27, with the layout

The layout and journey are sketched in `layout.html` beside this file. Points marked **(assumption)** are the change lead's and can be corrected.

## Changed on 2026-12-28: no Surprise mode
After trying the finished screen, the CEO found that Surprise did not fit, and chose to drop it as a mode. This replaces every mention of it below.
- The title has one large button, **Design**. The designer has no mode switch.
- On a phone, **Folded** keeps the reveal: it no longer shows the open flake in the corner, so you see the result only on Unfold.
- A flake left in Folded is shown folded on the title until it has been unfolded.
- On a computer the whole flake is always in view, so there is an unfolding but no surprise.

## Problem
The page opens straight into the designer. Someone new cannot tell what it is, that it ends in real cut paper, or what Design and Surprise mean. The CEO asked for a splash screen, more like a game, that introduces it before people start.

## Proposed outcome
1. **It opens like a game.** A folded paper cone is snipped and unfolds into a snowflake, which then drifts gently. It takes about three seconds, and every button works from the start. Tapping the flake folds and cuts a different one. **(the CEO chose this animated opening over the alternatives below, 2026-12-27)**
2. **It says what this is** in one sentence: "Design a snowflake, then print it and cut it out."
3. **Two ways to play.** **Design** and **Surprise**, with no description under either. Each opens the designer in that mode, in one tap.
4. **How it works** is one page with five pictures: design, print, fold, cut, unfold. The pictures carry it: only Fold has a line of its own, and one line lists what you need.
5. **About** tells the CEO's story, worded below, and says that there is no sign-in and nothing is collected.
6. **You can come back.** A small flake button in the designer leads to the title screen, and so does the browser's Back. Your flake is then on the title screen, and **Keep going** comes first, with **New flake** below it. A Surprise flake that has not been unfolded is shown folded. **(assumption)**

## What stays, what is replaced, what goes
| | |
|---|---|
| **Stays** | The designer, its Design and Surprise switch, and everything in it. The unfold animation, which the opening reuses. |
| **Replaced** | The first thing people see, which is now the title screen. |
| **Removed** | Nothing. The tests that expect the designer on opening are changed to go through the title screen. |

## Who it affects
Everyone, most of all people who arrive without knowing what this is. People who come back are one tap from designing.

## Constraints
- No spending, accounts, personal data or public website.
- iPhones in Safari and Android phones in Chrome are equal targets. The title screen fits the shortest phones without scrolling.
- Works by keyboard and with a screen reader. For people who ask their device for less motion, nothing moves.
- Few words. A label or description is there only if people would be lost without it, and no second sentence that only adds rhythm. **(asked for by the CEO after seeing the sketch, 2026-12-27)**
- Clean and wintry, with paper texture and no cartoonish holiday graphics. No sound.
- It is built after change 003, because both change the designer's top row.

## Not doing
- Random flakes. When they exist, they get a third button of their own, **Make me one**. Surprise stays the mode where you make the cuts.
- Falling and melting snow, a gallery of finished flakes, a guided first game, and links to other sites.
- Remembering a flake after the page is closed. The page does not do that today.

## How we will know it worked
- A newcomer who sees only the title screen can say what this is and that it ends in real paper.
- They choose between Design and Surprise without asking what the words mean.
- The CEO says that it feels like the start of a game.

## About, word for word
Approved by the CEO on 2026-12-27 for the public page. Use it exactly.

> Every Christmas, my dad made paper snowflakes for our family. He worked something from that year into each design, or something special about one of us.
>
> They were intricate and full of meaning, but hard to learn and hard to teach. I made this app so you can make your own.
>
> My favorite part is the big reveal, because you never really know how all your cuts will turn out until you unfold the paper.
>
> No sign-in, and we collect nothing about you.

## Alternatives considered
- **One guided snip before anything else:** the most like a game, but it stands between people and their own flake.
- **A few slides to swipe through:** people tend to skip them. **(assumption)**
- **An illustrated snowy village:** says "game" more than "make a real snowflake", and takes much more drawing.

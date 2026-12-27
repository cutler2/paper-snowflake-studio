# Intent: Draw directly on the snowflake

Status: approved by CEO on 2026-12-27, with the layout

The layout and journey are sketched in `layout.html` beside this file. Points marked **(assumption)** are the change lead's and can be corrected.

## Problem
People come to make a snowflake, but the first version asks them to cut a folded triangle and shows the snowflake second. On a phone it is hard to use: the triangle is small, and the tools push the snowflake down the page.

## Proposed outcome
1. The page opens on the snowflake, ready to draw on. Every cut appears in all twelve panels while it is being drawn.
2. On a phone you draw on a close-up of the top point, which is two triangles, with the whole flake in the corner. Tapping the small flake switches to the whole one. On a computer you draw on the whole flake.
3. On a phone, **Turn** moves the close-up one crease over, so either kind of crease can sit in the center: the one that runs to a point, or the one between two points. The creases are 30 degrees apart. Turning never changes the cuts.
4. There are three ways to draw. **Freehand** follows your finger, **Line** makes straight lines with corners, and **Curve** is a line you bend by pulling its middle. Every cut is only proposed at first: you see what will fall away, and can adjust it or draw it again, then tap **Cut**.
5. **Surprise** is a second mode. You snip the folded triangle, and the flake stays hidden until you unfold it. Switching modes keeps your cuts.
6. Shapes open from one button instead of taking a button each. House, tree and heart move there, with no categories yet, so nobody opens an empty one. The next change adds six sets: Basics (geometric shapes only), Winter, Holiday (with the tree), Faith, Home (with the house and heart) and Nature.
7. You can print with the folding steps or with the pattern only.
8. There is no difficulty to choose. See 10.

9. The middle can be cut. A line right across the panels near the center makes one hole there and leaves the outside alone. When a line goes right across, **Flip cut** switches between removing the inside and the outside. Near the center, the inside goes first. Another cut at the center reshapes the same hole. **(added after the CEO tried the first trial, 2026-12-27)**

10. **The page tells you how hard your flake is, and never stops you for it.** The difficulty selector goes. A scale fills as you design and labels the flake Easy, Medium, Hard or Expert. It judges the finished flake, not how many times someone drew, so cuts that merge count once. It adds up what the scissors have to do: 2 points for each separate cut, 1 for a straight line, 2 for a curve, 1 for a sharp corner, and more for thin strips and small openings. Easy goes up to 15, Medium to 25, Hard to 40. A proposed cut shows what it would add. Only cuts likely to tear the paper, or too small for scissors, are refused, by one set of limits for every flake: the ones Hard has today. **(asked for by the CEO after the second trial, 2026-12-27. The points, bands and the choice of Hard's limits are assumptions until flakes are cut from paper.)**

A finished line, curve or freehand stroke is one cut. Each design still has to fold from a whole Letter sheet, stay in one piece and be possible to cut with scissors.

## What stays, what is replaced, what goes
The old screen is deleted in the same change that adds the new one, so nobody builds on it by mistake.

| | Parts of the first version |
|---|---|
| **Stays** | The folding method and printed page. The limits that keep paper from tearing. The checks that a printed flake matches the screen. The design format. The unfold animation. Saving a picture. |
| **Replaced** | The main screen and its layout, on phone and computer. How drawing and placing shapes work on screen. The tests of that screen. |
| **Removed** | The view with the triangle and flake side by side. The row of four tool buttons. The rule that phones are not a goal. The difficulty selector, the fixed number of cuts, and the question asked when moving down a level. |

The paper limits need one addition. Today a cut is a limited number of straight lines, so an even curve would be flattened. One smooth bend will count as one line, and every other limit still applies. **(assumption)**

The triangle survives only as Surprise mode. The first version's spec stays in its folder as history, and the new spec says which of its criteria no longer apply.

## Who it affects
Adults and children designing at home, now on a phone as well as a computer or tablet.

## Constraints
- No spending, accounts, personal data or public website.
- Comfortable with one finger on an iPhone in Safari, with no zooming or sideways scrolling.
- Still usable by keyboard and with a screen reader, as the first version is.

## Not doing
- New shape sets, keeping a shape in the paper, and ready-made center stars and circles. They are the next change, and the layout leaves room for them.
- Generated flakes, falling or melting snow, and a splash screen. They come after that.

## How we will know it worked
- On an iPhone, a newcomer makes a flake they meant to make, without help.
- Every accepted design still matches its folded and cut paper in the existing checks.
- The CEO recognizes the approved layout in the demo.

## Open questions
- Does drawing on the close-up feel right under a real finger? The build starts with that part and shows it to the CEO on an iPhone before the rest is built. **(assumption)**

## Alternatives considered
- **Whole flake on a phone:** halfway out from the center, a panel is about as wide as a fingertip, so the finger hides the line.
- **Top third, four triangles:** it has to be so wide that it is only about 15% larger than the whole flake.

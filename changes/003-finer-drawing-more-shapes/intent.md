# Intent: Finer drawing and more shapes

Status: approved by CEO on 2026-12-28, with the layout, after taking out the snow crystal and candy canes

The layout and journey are sketched in `layout.html` beside this file. Points marked **(assumption)** are the change lead's and can be corrected.

## Problem
The CEO loves the designer that is now on `main`, and found four things missing:
- There are only three shapes.
- Resizing a shape takes buttons, away from the shape itself.
- On a phone, the center is too small to get the hole just right.
- The folded triangle is not available on a phone. On a computer it shows only the leftover paper, so it is hard to tell what was cut.

## Proposed outcome
1. **Center.** On a phone, a **Center** button sits above Turn. One tap shows the whole center at about twice the size, and one tap goes back. Every drawing tool, Turn and the small flake work there. A cut that is waiting stays when you go in or out. There is no pinch zoom, because one finger always draws and a second would get in the way. Center is for drawing, so it is not offered while the Shapes sheet is open. **(assumption)**
2. **Drag to resize.** A chosen shape has a handle at its corner. Drag it and every copy grows or shrinks to any size, not just three. Drag the shape itself to move it, as today. Where it cannot be cut it turns dashed with the reason, as today. Each shape has a smallest and largest size that scissors can manage. The + and - keys still resize.
3. **Folded.** On a phone, a **Folded** button beside Shapes swaps the flake for the folded triangle. You can draw on it too, with the small flake still in the corner. Tapping Folded again, or the small flake, goes back. **(drawing there is an assumption)**
4. **A folded view that explains itself.** The full triangle stays as a dotted line, and the paper that remains is solid with a firm outline. This applies on a phone, on a computer and in Surprise.
5. **Six shape sets, 24 shapes.** The CEO took out two from the first sketch: the snow crystal, as too complicated, and the candy canes, which looked odd.

| Set | Shapes |
|---|---|
| Basics | Circle, diamond, triangle, star, hexagon |
| Winter | Snowman, mittens, skates |
| Holiday | Tree, bell, stockings |
| Faith | Nativity, angel, Star of Bethlehem, cross |
| Home | House, heart, family, cat, dog |
| Nature | Flower, leaf, bird, deer |

On a phone the sets are one row that slides sideways, and the sheet is no taller than today. On a computer they take two short rows.

A shape is cut on a fold, so its two sides always match. Mittens, skates and stockings therefore come as pairs, the cat, dog and deer face you, and the bird spreads its wings.

Edited after approval: the cat and dog were redrawn as faces.

## What stays, what is replaced, what goes
| | |
|---|---|
| **Stays** | Freehand, Line and Curve. Proposing every cut first, and Flip cut. Turn and the small flake. The difficulty scale and the paper limits. Surprise, Unfold, Print and Save picture. House, tree and heart. |
| **Replaced** | The Shapes sheet, by one with sets. The three fixed sizes, by any size within limits. How the folded triangle is drawn. |
| **Removed** | The Smaller and Bigger buttons, and the code and tests that only they use. |

Designs in the current format still load.

## Who it affects
Adults and children designing at home. Center and Folded are for phones. On a computer the whole flake and the triangle are already in view.

## Constraints
- No spending, accounts, personal data or public website.
- iPhones in Safari and Android phones in Chrome are equal targets, and everything fits the shortest phones without scrolling the page.
- In Surprise, nothing on the page may show the flake before Unfold. The new Folded view belongs to Design and is kept apart from it.
- Every shape still folds from a whole Letter sheet, stays in one piece and can be cut with scissors.

## Not doing
- Random flakes by style, which come next, and the falling and melting animation, which comes after that.
- Ready-made center stars and circles, and keeping a shape in the paper while cutting around it. Both were asked for earlier and stay on the roadmap.
- Anything that uses AI.

## How we will know it worked
- On a phone, a newcomer makes the center hole they meant to make, without help.
- The CEO can say from the folded view what is left and what was cut.
- People recognize every shape on the finished flake without its name.
- Every shape, at its smallest and largest size, matches its folded and cut paper in the existing checks.

## Open questions
- Will the most detailed shapes survive real scissors? Rough outlines of all 24 were tried against the paper limits on an uncut flake. At 30 mm tall, 23 passed. Skates passed only up to 18 mm and need a simpler outline. Nobody has cut any of them from paper.
- Safari and real phones have not been tested by us. The CEO's own iPhone is the check for how Center and the resize handle feel.

# Spec: Privacy page

Status: approved by change lead, 2026-12-29

`layout.html` decides where things go, and this spec how they behave. Everything in earlier specs holds unless changed here. **Phone sizes** are 390 by 664, 375 by 548, 360 by 560, 360 by 640, 412 by 750 and, on its side, 844 by 340. **Computer sizes** are 1000 by 600, 1024 by 768 and 1280 by 720.

## User flow
1. On the opening screen, **Privacy** is the third link, after How it works and About. It opens the Privacy screen.
2. The person reads the policy and then the terms. **Close**, Back or Escape returns to the opening screen.
3. In **About**, below the story, **Send feedback** opens the project's GitHub page in a new tab. The app stays as it was in its own tab.

## Behaviour and visual direction

### The Privacy text
These are all the words on the screen except "Close". Each line starting with `> ` is one heading, paragraph or list item, in order. Only this text uses such lines, so tests read it from here and it has one source.

> Privacy
> Last updated: December 30, 2026
> Your snowflakes stay on your device, and nothing tracks you.
> What you make
> Your designs are never sent to us. A design is gone when you close the page, unless you print it, or share or download a picture.
> What stays on your device
> The app remembers that you have seen the demo, so that it doesn't play every time. You can remove this by clearing your browser's data for this site. The app doesn't use cookies.
> Who runs the website
> GitHub hosts this site. It records each visitor's IP address, a number that identifies an internet connection, for security. We don't receive those records. GitHub's privacy statement says more.
> Describe
> You copy a request into an AI app that you choose, and paste its answer back here.
> The request holds your description. What the AI app does with it is up to that app's own terms and privacy policy.
> This browser tab keeps your description, the answer and your choices until you close it, or tap New description or New flake. Some browsers bring them back if you reopen the tab.
> When you tap Paste, the app reads what you last copied.
> Leave out full names, addresses and anything else private when you describe your snowflake.
> Children
> We don't ask anyone for a name, an email address or any other personal information.
> Describe is for adults. If a child has an idea for a snowflake, a grown-up should type it in.
> Changes
> If anything here changes, we'll update this page and the date at the top.
> Questions
> Ask on our GitHub page. You need a GitHub account, and posts are public, so leave out anything personal.
> Terms
> The app is free to use.
> The snowflakes you make are yours to print, cut and share.
> Scissors are sharp, so children should cut with a grown-up's help.
> We offer the app as it is, and can't promise that it will always work or stay online.
> Describe uses AI, which can get a design wrong.
> You use your AI app under its own terms, and pay anything it charges.

- "Privacy" and "Terms" are the two main headings. "What you make", "What stays on your device", "Who runs the website", "Describe", "Children", "Changes" and "Questions" are smaller headings under Privacy. The last six lines are a bulleted list, and so are the three lines after the first under Describe.
- Whoever takes the site live updates the date.

### The links
| Where | Words | Opens |
|---|---|---|
| Privacy, Who runs the website | "GitHub's privacy statement" | https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement |
| Privacy, Questions | "our GitHub page" | https://github.com/cutler2/paper-snowflake-studio/issues |
| About | "Send feedback" | https://github.com/cutler2/paper-snowflake-studio/issues |

All three are real links (`<a>`) that open in a new tab, with `rel="noopener noreferrer"`, so a flake under way is never lost. Nothing is requested until one is pressed. The two in the text are underlined. A screen reader hears the visible words, then "(opens in a new tab)".

### The Privacy screen
- It opens, closes and guards against double taps exactly as About does. It always opens at the top.
- It has About's background, type and colors. Text is aligned left and at least 16 pt.
- The row with "Privacy" and Close stays at the top while the text scrolls under it, because this page is longer than About. The row is opaque, so text never shows through.
- **Phones, also on their side:** one column that scrolls, at most 640 pt wide.
- **Computers:** the date and the opening sentence go across the top, with two columns below. A section is never split between columns, so no heading is separated from its text. The whole screen scrolls if the window is too short.

### About
- The three story paragraphs stay word for word. The line after them, "No sign-in, no ads and no tracking.", was removed at the CEO's request on 2026-12-30.
- Below them come **Send feedback**, a link that looks like the app's outlined buttons, and the note "Opens GitHub. Posts are public, so leave out anything personal." A screen reader hears the note as the link's description.
- **What gives way on the smallest phones:** first the hearts flake shrinks, to no less than 64 pt across. Then the gaps shrink, to no less than 6 pt. Words, text size and touch areas do not give way.
- **A phone on its side:** Send feedback and its note go under the flake, on the left, because the story already fills the height on the right. The flake shrinks to make room.

### The opening screen
The three links share one row, in both states: ordinary, and with the person's own flake. The flake and the large buttons keep their size and place. With enlarged text the links may wrap to more rows, and the screen may scroll.

## Acceptance criteria
"Every size" means every phone and computer size above.

1. In both states, the opening screen's links read "How it works", "About", "Privacy", in that order. At every size they are in one row, nothing scrolls, clips or overlaps, and the flake and large buttons are where they were before this change.
2. The Privacy screen shows "Close" and the `> ` lines above, character for character, in order, and no other words. Headings and list items have the roles described above.
3. The one Privacy page holds all privacy text, also on Describe, which everyone has since change 010. Nothing mentions Anthropic or keys.
4. About shows its heading, "Close", the three story paragraphs of `changes/004-splash-screen/intent.md` unchanged, "Send feedback" and the note, and nothing else. "We collect nothing about you" is nowhere in the built file.
5. About fits without scrolling, clipping or overlap at every size. The hearts flake is at least 64 pt across, and someone shown a screenshot at 375 by 548 can say that it is a snowflake with hearts.
6. Privacy never scrolls sideways, and its last line can be scrolled fully into view at every size. Close stays in view and works from the bottom. After closing and reopening, it is at the top.
7. At computer sizes the sections are in two columns, and each heading is in the same column as all of its text. At phone sizes there is one column.
8. The three links have the addresses in the table, `target="_blank"` and `rel="noopener noreferrer"`. With a cut made in the designer, pressing each one opens one new tab, asks no question about leaving, and leaves the app's tab on the same screen with the cut still there.
9. Close, Back and Escape each close Privacy and return the focus to its link. Back takes one press and does not leave the page. Where history throws or does nothing, Close still works.
10. A double tap on Privacy or its Close does the same as one tap. A double tap on Privacy opens no new tab.
11. By keyboard alone, a person can open Privacy, with the focus going to its heading, scroll to the end with the Down and Page Down keys, reach Close and then both links with Tab, and close it. In About, Tab goes from Close to Send feedback. The focus is always visible and never hidden behind the top row.
12. In the accessibility tree, Privacy is a dialog named "Privacy". The three links have the role link and the names described above, and Send feedback has the note as its description.
13. All text on Privacy, About and the opening screen's links has a contrast of at least 4.5:1 with what is behind it. The outline of Send feedback and the focus ring have at least 3:1.
14. Close, the three links on the opening screen and Send feedback are at least 44 by 44 pt. The two links in the text have a touch area at least 44 pt high, which covers no other control.
15. At twice the text size, at every size, all text and controls on the opening screen, About and Privacy can be reached, nothing overlaps or is cut off, and no word in a heading is broken. Text passing under Privacy's top row while scrolling does not count as overlap.
16. With Privacy open, the browser's own Print gives the same sheet as without it, and none of Privacy's words.
17. A test plays the demo, makes a cut, saves a picture, prints, and opens every screen, Privacy and About included, without pressing the three links. The only request is the page itself. Afterwards there is exactly one stored item, that the demo was seen, and no cookies, session storage, databases, caches or service workers.
18. The only web addresses that the built file links to or loads from are those in the table. Any other one makes a test fail.
19. A person who has not seen the app reads the Privacy screen once and can say what is kept, where, and who gets their IP address.
20. `npm run check` passes.

## Concerns
1. **Not live yet.** "GitHub hosts this site" and what follows are not true of a copy opened from a file or a demo link. Going live is not part of this change, and statements about the host are checked again then, including the assumption that we do not receive GitHub's records.
2. **Demos in a frame.** Some preview frames block new tabs, and there the three links may do nothing. Criterion 8 is checked on the page opened by itself.
3. **The fixed top row** on Privacy is a small addition to "a screen like About". Without it, a phone user at the end of the text has to scroll back up to find Close.
4. **Legal reading.** Whether a lawyer should read the text is still open in `intent.md`. It does not block this build.

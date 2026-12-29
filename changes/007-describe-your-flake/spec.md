# Spec: Describe your flake

Status: approved by change lead, 2026-12-29

`layout.html` decides where things go, and this spec how they behave. Where they differ, this spec holds. Everything in earlier specs holds unless changed here. **Phone sizes** are 390 by 664, 375 by 548, 360 by 560, 360 by 640, 412 by 750 and, on its side, 844 by 340. **Computer sizes** are 1000 by 600, 1024 by 768 and 1280 by 720.

## User flow
1. With `?beta` in the address, **Describe** is under Design on the title, and beside the tools while the paper is blank.
2. The first time in a visit, the person adds their own Claude API key. After that, Describe opens the description at once.
3. They write what the flake is about, choose a style and press **Design it**.
4. After a wait, up to four flakes appear, from Easy to Expert. Pressing one opens it in the designer as an ordinary flake.
5. Until they cut it, **Pick another** brings the choices back.

## Behaviour and visual direction

### When it shows
- `?beta`, `?beta=anything`, or either among other parameters shows Describe for that visit. One constant in `src/config.js`, off, shows it to everyone. Nothing about the flag is stored.
- With neither, nothing shown or spoken mentions Describe, Claude, Anthropic, API keys or beta, and the app makes no request.

### The buttons
| Where | Shown | Spoken |
|---|---|---|
| Title, under Design | "Describe", the tag "Beta", and under them "Needs a Claude API key", all in one outlined button | name "Describe, beta", description "Needs a Claude API key" |
| Designer, blank paper | "Describe" and the tag "Beta" in the button, "Needs a Claude API key" beside it | the same |
| Designer, picked flake not yet cut | "Pick another" | "Pick another" |

- **Title:** Describe comes and goes with Design, so it is not there beside Keep going and New flake. It never plays the demo, and does not count as having seen it. The flake gives up the room, down to its present minimum.
- **Phone designer:** the button is the third part of the tool row. The notice stands in the empty row below it, where Done comes later. The drawing area keeps its size and place.
- **Computer designer:** the button is in the panel, below the shapes, with the notice under it. When Pick another is there, the small folded picture gives up the room.
- Describe is there only while the flake has no cuts, also after Undo or New flake. Pick another is there only while the flake is exactly as picked. It goes with the first own cut, and returns when that is undone. Neither is there while a line or shape waits or the Shapes sheet is open.

### The key screen
In this order: heading "Add your Claude key", the tag "Beta", "Close", then:
- "Describe uses Claude, an AI, so it needs your own API key. Everything else works without one."
- "Your key goes straight to Anthropic, only to design your snowflake. We never see it. It is forgotten when you close the page. For adults only."
- A field with the visible label "Claude API key". Its characters are hidden and not read aloud. The app asks the browser not to fill it in, check its spelling or save it.
- "Continue", the main button. Enter in the field does the same. Spaces around the key are dropped.
- "How to get a key" and "Privacy", which look like links.
- "Design it myself", which opens the designer without the demo.

Its messages, above Continue: "Paste your key first." for an empty field, "Claude did not accept this key. Check it, or make a new one." after a refusal, and "Your key is removed." after removal. Continue sends nothing. The key is only tried when it is used.

The key screen and the description take each other's place, so Close and Back from either lead to where Describe was pressed.

### How to get a key
A short screen over the key screen, with "Close". What was typed stays. Heading "How to get a key", then numbered steps. The words in brackets are the links, shown without brackets:
1. "Sign in or sign up at the [Claude Console], and add a little credit. This is separate from a Claude subscription." https://platform.claude.com
2. "Make a [workspace] just for snowflakes." https://platform.claude.com/settings/workspaces
3. "Give it a small monthly [spend limit]." https://platform.claude.com/spending/spend-limits
4. "Create a [key] for that workspace, with a short expiry, and copy it." https://platform.claude.com/keys/api-keys

Below them: "Each design costs less than 50 cents, paid to Anthropic." The request sets a limit on the length of the answer that keeps this true. The links open in a new tab, with `rel="noopener noreferrer"`. A screen reader hears the link's words, then "(opens in a new tab)".

### The description
- Heading "What is your flake about?", which labels the text field, the tag "Beta" and "Close". The field has no placeholder.
- "Style", with "Geometric", "Natural" and "Crystal". Natural is set at first.
- "Design it", the main button. Below, like links, "Remove my key", only while there is a key, and "Privacy".
- Characters are counted after trimming, and an emoji is one. From 160 to 200, "12 characters left". Over 200, "62 characters too long. Pick the one or two things that matter most." For one, "1 character".
- Design it looks and is spoken as unavailable over 200. Pressed then, it repeats why. With nothing written it says "Write something first." In neither case is anything sent. Without a key it opens the key screen, and Continue leads back here with the words kept.
- **Remove my key** forgets it at once and shows the key screen.
- **Phone:** while the words are the ones the last flakes were made for, "See your flakes" stands under Design it and opens the choices again. Design it always asks Claude anew.

### The wait
Changed at the CEO's wish on 2026-12-29, after the first demo: something to play with, and a ring that shows progress.
- One press of Design it makes one request, and opens the wait, a screen of its own over the whole description at every size.
- In the middle is a large paper flake, open and whole, with a ring round it. Under them are "Claude is drawing your pictures. This can take a minute.", "Swipe to spin the flake" ("Drag to spin the flake" with a mouse) and "Stop". Nothing else is there, and nothing on the screen has to be used.
- **The flake** turns in space under the finger. Across turns it like a door, up and down flips it over, and along its edge spins it flat like a wheel. Let go in a swipe, it goes on turning and slows down by itself. It has a back, a little darker, and is never lost edge-on: at rest it always comes to show a face. Until it is first touched it turns slowly by itself. The arrow keys turn it too. Nothing is counted or won.
- **Reduced motion:** it does not turn by itself or go on turning, but still follows the finger and the keys.
- **The ring** starts empty and only ever grows. The time an answer takes can't be known, so the ring follows the usual time and gets slower the longer it takes, without ever standing still or being full. When Claude starts to write, it moves ahead with each picture that is finished. When the answer is there, it closes, and then the choices open. There is no number, and no words claim to know the time. After an answer, the next wait in the same visit goes by the time that one took.
- If a finger holds the flake when the answer comes, the choices wait until it lets go, 3 seconds at most.
- Stop ends the request and gives the description back as it was. Back, Escape and leaving the page end it too. An answer that comes later is ignored. A failure closes the wait and shows its message with the description.
- When the answer comes, the choices open with "Fitting them into flakes." Each flake appears in its place when it is ready and can be picked at once. The words go when the last is done.
- Privacy and earlier flakes can't be reached during the wait.

### The choices
- **Phone:** a screen over the description, with "Pick one", "Back", the style choices, the flakes two by two, and "Tap the one you like", or "Click" for a mouse. On its side, the four are in one row.
- **Computer:** one screen with the description on the left and "Pick one" over the flakes on the right. There is one set of style choices, on the left. The heading appears with the first answer.
- Each level has a fixed place, in the order Easy, Medium, Hard, Expert. Until a flake is ready the place shows pale uncut paper and the level's name, and is no button.
- Under a flake is its level in bold, then what is in it, such as "dogs and palm trees". The button's name is "Hard: dogs and palm trees". More than two are listed as "a, b and c".
- A level with nothing says in its place "Nothing fits Easy in this style." If no level has anything, one line says instead "Nothing fits this style. Try another."
- What was left out is one line below the flakes, in the AI's own sentence.
- Changing the style makes new flakes from the same pictures, without a request. Finished styles are kept and shown at once. A style left half way starts again.
- **Pick another** opens the choices as they were. On a phone the description lies under them, so Back leads there and Close from there to the designer. The flake stays until another is picked.

### The flakes
- Every flake follows the cutting rules of a flake made by hand. Its level is the label that the app's own scale gives it. An Expert flake may have up to 90 points, past the 60 at which the meter is full.
- The engine gives, for each flake, its pictures and ornaments. Each has a name, whether it is paper or a hole, and a place inside it.
- Hard and Expert have at least one picture as paper, and at least one hole that is a picture or an ornament. Easy and Medium take whichever comes out best.
- Picking puts the flake in the designer, open and whole, with a fresh history. There is nothing to undo or redo until the first own cut, and Undo stops at the picked flake.

### When it does not work
The words stay, nothing is tried again by itself, and one of these is shown above Design it. Raw error text is never shown.

| What happened | Words |
|---|---|
| Declined by the AI's own check, or by Anthropic's safety stop | "We can't make a snowflake from that. Try a person, a pet, a place or a favorite memory." |
| Offline, or no connection | "Can't reach Claude. Check your connection and try again." |
| Busy: 429, 5xx or 529 | "Claude is busy. Try again in a minute." |
| 402, or a 429 about a spend limit | "Your Claude account is out of credit or has reached its limit. Check it in the Claude Console." |
| 400, which is also how Anthropic reports a limit the person set | "Claude didn't take this. Check your credit and limit in the Claude Console." |
| 403 | "Your key isn't allowed to do this. Check it in the Claude Console." |
| An unusable answer, or no picture that can be cut | "Claude's answer can't be made into a flake. Try again, or change your words." |
| No full answer 3 minutes after the press | "Claude took too long. Try again." |
| Any other error | "Something went wrong. Try again later." |
| 401 | The key is forgotten, and the key screen shows its message |

### The key and the words
- The key is in a variable only, and in the field until Continue. Closing the key screen empties the field. The key is forgotten when the page is left, also if the browser's Back brings the page back. It is never in storage, the address, history, a log, a message, a picture or a print.
- Descriptions, answers, choices and the style are in memory until the page closes. New flake keeps the last description.
- **The Keep box in `intent.md` is not built.** It comes only with showing Describe to everyone and a web address of our own.
- What the AI returns is shown as plain text only. Names are cut to 30 characters and what was left out to 160.
- Always, with or without the flag, a content security policy allows connections only to `https://api.anthropic.com`, and no code, images or styles from outside.

### Privacy, when Describe shows
Lines starting with `> ` are added to the text in `changes/008-privacy-page/spec.md`, as there. The date stays unless the release date differs.

After "Who runs the website", a section with a smaller heading, a paragraph, a list of six and a paragraph:

> Describe and your Claude key
> Describe is optional, and the rest of the app works without it. It uses Claude, an AI made by a company called Anthropic, through your own Claude API key.
> When you tap Design it, your description and your key go straight from your browser to Anthropic. We never receive either one, so we can't use your key for anything.
> The app uses your key only to design your snowflake.
> The app forgets your key when you close the page. You can remove it in the app at any time, or delete it in your Claude account.
> The key itself isn't limited to snowflakes. Anyone who gets hold of it could spend money on your account, so use a separate key with a low monthly limit.
> Anthropic charges you for what you use.
> Anthropic says it normally deletes what you send within 30 days, and doesn't train its AI on it unless you allow it. It can keep it longer if its rules are broken or the law requires it.
> Leave out full names, addresses and anything else private when you describe your snowflake.

At the end of Children, a paragraph, and at the end of the Terms list, two items:

> Describe is for adults. If a child has an idea for a snowflake, a grown-up should type it in.
> Describe uses AI, which can get a design wrong.
> You are responsible for your Claude key and for what it costs.

"deletes what you send within 30 days" links to https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-api-data and "doesn't train its AI on it" to https://privacy.claude.com/en/articles/7996868-is-my-data-used-for-model-training, like the other links there. Privacy on the key and description screens opens at "Describe and your Claude key", with the focus on that heading. From the title it opens at the top.

### Looks, keyboard and speech
- The screens use the look of How it works and Privacy, the tag is a small outlined pill, and the flakes are white paper. Fields have text of at least 16 pt, so that a phone does not zoom in.
- Each screen opens with the focus on its heading. Close, Back and Escape close the one on top, and the focus returns to what opened it, or to the flake if that is gone. The double-tap guard covers every button that appears where another was, Stop and the flakes included.
- On Design it the focus goes to the flake of the wait, whose name is "Paper flake. Turn it with the arrow keys.", and after Stop or a failure to Design it. When the answer comes, it goes to "Pick one". After picking, it goes to the flake in the designer, and the scale is spoken as after a cut, such as "Hard, 9 cuts".
- Spoken once each: the two waiting lines, then "3 flakes. Pick one." with what was left out, and every message. Single flakes arriving are not spoken. The counter is spoken at 40, 20 and 10 left and on going over, not at every key.

## Acceptance criteria
"Every size" means every phone and computer size above. Tests use a made-up key and saved answers in place of Anthropic. 28 is checked before release with answers written by Claude outside the app, and with a real key by the CEO in the beta. 30 is for the CEO and family after release, and does not hold it up.

1. With no parameter, and with `?other=1`, no screen shows or speaks Describe, Claude, Anthropic, API keys or beta, and a full session makes no request but the page itself. With `?beta`, `?beta=1` and `?x=1&beta`, Describe shows. A visit without it afterwards shows nothing. With the constant on, it shows without a parameter.
2. All words on the new screens are those above, character for character, and there are no others but the AI's.
3. On the title, Describe is under Design at every size, nothing overlaps or clips, and the flake is at least 200 pt high or, on its side, as high as the window allows. It is not there with Keep going. In a first visit, pressing it plays no demo, and Design still plays it afterwards.
4. In the designer at every size, Describe is there on blank paper, after undoing every cut and after New flake. It is not there with a cut, a waiting line, a waiting shape or the Shapes sheet. The drawing area has the same size and place with and without the flag.
5. The first Describe of a visit opens the key screen, and later ones the description. Continue with an empty field shows its message and stays. Continue with any key opens the description and sends nothing.
6. No key character can be read on the screen. The field is a password field outside any form, with autofill off, and is emptied before its screen closes.
7. Design it myself opens the designer with blank paper and no demo.
8. How to get a key shows the four steps and the cost. The longest answer the request allows, at the published price of the model, costs less than 50 cents. Its links have the addresses above and open one new tab each, and a half-typed key is still there on return.
9. At 159 characters there is no counter, at 160 it says 40 left, at 200 it says 0 left and the description can be sent, and at 201 it says "1 character too long." and cannot. Spaces at the ends do not count. Empty or only spaces gives "Write something first."
10. Opening, typing, changing the style and picking make no request. Each press of Design it that is allowed makes exactly one, not counting the browser's own preflight, and a double tap makes one.
11. During the wait the flake, the ring, the words and Stop are there. Stop, Back and Escape each end the request, and the description is as typed. A late answer changes nothing.
    - Across, up and down, along the edge and the arrow keys each turn the flake as described. After a swipe it goes on and comes to rest showing a face. With reduced motion it only follows the finger and keys. A swipe on it never scrolls the page, goes Back or presses anything.
    - The ring never shrinks and is never full before the answer, also after 3 minutes. It moves ahead with each finished picture, and is full before the choices open.
    - The flake is at least 200 pt across at every size, and as large as the window allows up to 420.
12. With flakes made slowly for the test, each appears in its own place without moving the others, and the first can be picked before the last is ready.
13. The choices show at most one flake for each level, in order. Each button's name is its level and pictures. The level is the label the designer's scale then shows.
14. A new style makes no request. Going back to a finished one shows the same flakes within a second. A level with nothing, and a style with nothing, show their lines.
15. For at least 20 saved answers in all three styles, every flake offered passes the cutting rules, has at most 90 points, and has the label of its place.
16. In the same set, every Hard and Expert flake lists at least one picture as paper and at least one hole. At each listed place, the finished flake is paper where the list says paper, and cut away where it says hole.
17. A picked flake shows no Undo or Redo. After two own cuts, two presses of Undo lead to the picked flake and no further. It can be cut, printed, shared and finished like any other, and leaving the page asks first.
18. Pick another is there right after picking, gone after an own cut, and back after undoing it. It shows the same flakes, style and words without a request. Closing leaves the flake as it was, and picking replaces it, with nothing to undo or redo.
19. On a phone, Back from the choices and then See your flakes shows them again without a request. After a change to the words, See your flakes is gone.
20. Each row of the table under "When it does not work" gives its words, with the description kept, no second request, and no text from the error. After a 401 the key screen has its message, and Continue with another key leads back to the kept words.
21. After Remove my key, "Your key is removed." shows and Describe asks for a key again.
22. After a session with a key, a failure, a picture, a print and a removal, the key is found in none of: page, address, history, console, storage of any kind, cookies, picture, printed sheet. After Continue it is not in the page. It appears only in requests to `api.anthropic.com`. After a reload, and after leaving and pressing the browser's Back, Describe asks for it again.
23. With and without the flag, a request to another address, and a script, image or style from one, are blocked. Print, Share and Download still work.
24. An answer whose names and sentence hold HTML, a script and 500 characters is shown as plain text, cut to 30 and 160, runs nothing and breaks no layout.
25. With the flag, Privacy shows the added lines in their places, character for character. Without it, Privacy is as in change 008. From the key and description screens it opens at the Describe heading, and closing it returns to the link. The built file has no web addresses but those here and in change 008, and Anthropic's API.
26. By keyboard alone a person can go from the title to a picked flake, choose a style with the arrow keys, stop, and close every screen. The focus is always visible and goes where stated above. A screen reader hears the names, the tag, the notice and the announcements above, each once.
27. At every size, every control on the new screens can be reached, only downwards scrolling is needed, and flakes to pick are at least 110 pt across. The same holds at twice the text size, except for the flakes' size. Controls are at least 44 by 44 pt. Text has a contrast of at least 4.5:1, and fields, buttons and the focus ring at least 3:1. With reduced motion nothing on the new screens moves. Turning or resizing the window loses no words, flakes or request.
28. Ten descriptions, among them a lost pet, a grandparent who died, a name, and four unsuitable for a family product: the sad ones give flakes, the unsuitable ones the refusal, and the name is mentioned as left out.
29. The printed sheet, the finish screen and the scale are unchanged for flakes made by hand.
30. Someone who did not write the description can name at least one picture in a picked flake. One Medium and one Expert flake are cut from real paper.
31. `npm run check` passes.

## Concerns
Decided by the change lead, 2026-12-29:
1. **A real key.** Nobody shares a key. The CEO can try it through the beta link with their own once it is on the site, or in a private demo that uses their Claude plan instead of a key.
2. **Hiding the key** wins over avoiding a browser's offer to save it, which is the person's own choice to accept.
3. **Stop may still cost.** The Privacy page says that Anthropic charges for what is used. No more words on the screen.
4. **After New flake,** picking a described flake starts afresh, and Undo no longer brings the old flake back. Accepted.

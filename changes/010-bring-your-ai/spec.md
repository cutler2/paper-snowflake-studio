# Spec: Bring your favorite AI

Status: approved by change lead on 2026-12-29

This replaces `changes/007-describe-your-flake/spec.md`, except its "When it shows", "The buttons" and "The flakes", which hold unless changed here. **(D)** marks a decision of the change lead. **Phone sizes** are 320 by 568, 360 by 640, 390 by 664, 430 by 932 and, on its side, 844 by 340. **Computer sizes** are 1000 by 600 and 1280 by 720.

## User flow
1. With `?beta`, Describe opens step 1. The person writes or speaks what the flake is about and taps **Copy the request**.
2. Step 2 opens. They tap ChatGPT, Claude or Gemini, paste the request there and send it. Back here, in step 3, they tap **Paste**.
3. **Pick your pictures** shows what was drawn. They change the selection if they like and tap **Make flakes**.
4. **Pick one** fills with up to six flakes, easiest first. Tapping one opens it in the designer. **Pick another** brings them back until the first own cut.

## Behaviour and visual direction

### Getting around
- Only with `?beta`, or the constant in `src/config.js`. The normal address shows, stores and does nothing new. **(D)** The Describe buttons keep the tag "Beta" and lose "Needs a Claude API key", shown and spoken. **(D)**
- **Phone:** step 1 is open alone, and steps 2 and 3 are open together once a request was copied, as in the layout. A step that isn't open is a row. **(D)** Steps 2 and 3 can't be opened until then. A step already reached opens again by its row and keeps what is in it. Pick your pictures and Pick one are screens of their own.
- **Computer:** all three steps are open on the left. The right shows the uncut flake of today, then Pick your pictures, then Pick one in the same place. **(D)**
- **Close** and Escape leave Describe from any of its screens and keep everything for the next time. On a phone, Pick your pictures has **Back** instead, to step 3. The browser's Back closes the screen on top. Describe opens again where the person was: the step, the pictures or the flakes.
- **New description** forgets the words, answer, selection and flakes, and opens step 1. It shows once a request was copied. Copying changed words forgets the old answer and flakes. Copying the same words keeps them until a new answer is accepted.
- **Design it myself** opens the designer as it is, without the demo. **(D)**

### Words on the steps
| Where | Text |
|---|---|
| Heading, tag, button | "Describe your snowflake", "Beta", "Close" |
| Opening, on a phone only with step 1 | "Designing with AI is new here and still an experiment. Please help by bringing your favorite AI: copy a request into ChatGPT, Claude, Gemini or another app, then paste its answer back here." Then, on its own line, "For adults only." |
| Step 1 | "1 What is your flake about?", which labels the field. "Speak" or "Stop". "Copy the request" |
| Step 1 as a row | "1 " and the copied words, cut to one line. Spoken: "Step 1, change: " and the words |
| Step 2 | "2 Paste it into your AI app". "Start a new chat, paste and send." "ChatGPT", "Claude", "Gemini". "Copy again", which says "Copied" for 2 seconds |
| Step 3 | "3 Paste the answer here". "The answer is a block of code. Tap its Copy button." ("Click" for a mouse.) "Paste". "I didn't get code". "See your pictures", on a phone once there is an answer |
| Help, under "I didn't get code" | "Send this in the same chat: Reply with only the JSON, in one code block. If that doesn't help, try another AI app." |
| Bottom | "Design it myself", "New description", "Privacy", which look like links |

### Step 1
- The counter, its words and its limit of 200 are as in 007. Over 200, Copy the request is spoken as unavailable, and pressing it repeats why. With nothing written: "Write something first."
- Copying uses the Clipboard API, then `execCommand`. If both fail: "Your browser didn't allow copying. Try another browser." Step 2 opens only after a copy that worked. **(D)**
- The request is the trial's `promptFor`, the only instructions in the product. **(D)**
- **Speak** is there only if `SpeechRecognition` or `webkitSpeechRecognition` exists. Otherwise there is no button and nothing in its place. The microphone starts on a tap only. Stop takes the button's place, and "Listening." stands beside it, not spoken, so that the microphone doesn't hear it. Speech is recognized on the device where the browser reports that as available for its language. Nothing is downloaded for it. **(D)**
- Finished words are added after what is there, with a space. Going over 200 ends listening and shows the counter's message. No word is cut off. Listening also ends on copying, on leaving step 1 or Describe, and when the page is hidden.
- When Speak fails. Refused: "The microphone isn't allowed. You can change this in your browser's settings." Nothing heard: "Nothing was heard. Try again." Any other failure: "Speak isn't working here. Type instead."

### Step 2
- **On an iPhone or iPad**, ChatGPT is a link to `chatgpt://` and Claude to `claude://`, with no `target`, named "ChatGPT" and "Claude". Under the three buttons stands "No app? Use the website: ChatGPT or Claude.", whose two names link to the web addresses below. The CEO tried both app addresses in Safari on 2026-12-29 and both opened the app. Gemini has none, so it opens the website. iPads that call themselves a Mac are known by their touch points. **(D)**
- Everywhere else, and for Gemini, ordinary links to `https://chatgpt.com/`, `https://claude.ai/new` and `https://gemini.google.com/app`, with `target="_blank"` and `rel="noopener noreferrer"`, named "ChatGPT (opens in a new tab)" and so on. Nothing is added to the address. **(D)** The device decides whether its app opens. All addresses are in one place in the code, as they may change.
- On return on a phone, step 3 is scrolled into view.

### Step 3
- Paste reads the clipboard on that tap. If reading is missing or refused, a box labelled "Paste it here" appears with the focus. It takes what is pasted and stays empty. **(D)**
- The keyboard shortcut for pasting works anywhere on the screen while step 3 is open. In the description field it pastes into the description. The last 60,000 characters are looked at. The code is never shown. **(D)**
- Problems are shown above Paste, and any earlier pictures stay:

| What was pasted | Words |
|---|---|
| Nothing | "There's nothing to paste. Copy the answer in your AI app first." |
| Our own request | "That's the request. Send it in your AI app, then copy the answer." |
| No drawing | "There's no drawing in that. Copy the whole answer and paste it again." |
| Declined by the AI | "The AI app turned this down. Change your description and copy the request again." |
| No picture that can be cut | "None of its pictures can be cut. Copy the request again and use it in a new chat." |
| Part is missing | What is there is used. Under the pictures: "Part of the answer was missing." |

### Pick your pictures
- "Pick your pictures", the pictures as silhouettes with their names, and "Make flakes". Under them, the AI's own sentence about what it left out, if any.
- Pictures of things the person named come first and start selected. If there are none, all start selected. Nothing else tells them apart. A selected one has a tick and a thicker border, not only another color.
- With none selected, Make flakes is spoken as unavailable, and pressing it says "Select a picture first." Make flakes with the same selection and style shows the flakes already made. A changed selection makes new ones.

### Pick one
- "Pick one", the three styles, the flakes, "Change the pictures" and "New description". Style is here only, as it doesn't change the request. Natural is set at first.
- Under each flake are its level and pictures, such as "Hard" and "dogs and palm trees". Its button is named "Hard: dogs and palm trees".
- Up to six flakes, only from selected pictures, ranked by score, no two alike by the trial's `alike.js`. Two may have the same level. **(D)**
- Each appears in its ranked place when made and can be tapped at once. "Making flakes." shows until all are done. If one arrives during a tap, the tap opens the flake it began on, or none.
- Making ends 10 seconds after it began if there are three flakes, and otherwise with the third or after 20 seconds. **(D)** Then, if so: "Didn't fit: teacups and stars." With no flakes: "Nothing fits this style. Try another, or select more pictures."
- A new style makes the flakes again. Leaving stops the work. On return the flakes made are there if there are three or more, and otherwise they are made again. **(D)**
- Below: "Which AI drew these, and how did it do?", "Send feedback", linked as in About, and "Opens GitHub. Posts are public, so leave out anything personal."

### What is kept
- In `sessionStorage` only: the copied words, the step, the pasted answer, the selection and the style. **(D)** If storage fails, the app works without it.
- After a reload with `?beta`, Describe opens where the person was, if it was open or a picked flake was in the designer. Flakes are made again. A design in the designer is lost, as today.
- The policy has no `connect-src`, and `default-src 'none'` stays, so the page connects to nothing. **(D)**
- **Removed in this change (D):** `src/ask.js`, `SCHEMA` and the old instructions, the key screens, the wait, Remove my key, and their styles, tests and words, then `changes/010-bring-your-ai/trial/`.

### Privacy and Terms, when Describe shows
The section "Describe and your Claude key" becomes "Describe": a paragraph, a list of four and a paragraph. Privacy on the steps opens there.

> Describe is optional, and the rest of the app works without it. You copy a request into an AI app that you choose, and paste its answer back here.
> The request holds your description. What the AI app does with it is up to that app's own terms and privacy policy.
> Your description, the pasted answer and your choices are kept in this browser tab, so that they are still there if the page reloads. Closing the tab or tapping New description removes them. Some browsers bring them back if you reopen the tab.
> When you tap Paste, the app reads what you last copied. It doesn't read it at any other time.
> If you tap Speak, your browser turns your voice into text. Some browsers send the sound to their maker's web service for this. We never receive it.
> Leave out full names, addresses and anything else private when you describe your snowflake.

The line on Describe under Children stays. In Terms, "You are responsible for your Claude key and for what it costs." becomes "You use your AI app under its own terms, and pay anything it charges." The date is the release date.

### Looks, keyboard and speech
- Focus goes to the heading of whatever opens: step 2 after Copy, Pick your pictures after a good paste, Pick one after Make flakes. After a problem it stays on the button pressed. Closing returns it to what opened Describe. It stays on its flake when others arrive.
- Spoken once each: every message, "Copied.", the words that Speak added once it ends, "Making flakes.", and at the end "5 flakes. Pick one." with what didn't fit. Single flakes arriving are not spoken. Pictures are toggle buttons that say whether they are selected. Two with the same name are "dogs, 1 of 2" and "dogs, 2 of 2".
- The look is that of the present Describe. On a phone on its side, pictures and flakes stand in rows of at least three.

## Acceptance criteria
"Every size" means all sizes above. Tests use saved answers and stand-ins for the clipboard and for speech. 24 and 25 need people, real devices and live AI apps. `npm run check` passes before each hand-over.

1. Without `?beta`, nothing shown or spoken mentions Describe, an AI app or beta, nothing new is stored, and Privacy and Terms are as in change 008, except the date. With it, the title and designer buttons say "Describe" and "Beta" only.
2. All words on the new screens and in Privacy and Terms are those above, character for character, and there are no others but the AI's. No screen or built file holds a word about API keys or Anthropic.
3. On a phone step 1 is open alone, then steps 2 and 3 together after a copy, and not before. On a computer all three are open, with pictures and flakes to their right.
4. Copy puts the whole request, ending in the description, on the clipboard and opens step 2. With the Clipboard API refused, the older way does the same. With both refused, the message shows and step 1 stays. Empty and 201 characters copy nothing.
5. The links have exactly the addresses, `target`, `rel` and names above, on an iPhone, an iPad, an Android phone and a computer.
6. Paste with a saved answer opens Pick your pictures. With reading refused or missing, the box appears with the focus, and pasting there does the same. So does the keyboard shortcut in step 3. No part of the code is ever in the page's text or fields, unless someone pastes it into the description themselves.
7. Each row of the problem table gives its words. An answer with text round it, without a code block, with curly quotes, or after our own request in a copied chat is read.
8. An answer whose names and sentence hold HTML and a script shows them as plain text and runs nothing. No pasted text, of 5 million characters or of 60,000 brackets, holds up the page for more than a second.
9. Without speech recognition there is no Speak button and no gap. With it, the microphone starts only on a tap, words are added after those there, and it ends on Stop, over 200, on copying, on Close and when the page is hidden. Each failure shows its words.
10. Speech is asked for on the device exactly when the browser reports that as available, and no download is started.
11. For "Our beach trip and our dog", pictures named "dogs" start selected and "palm trees" don't. With no named picture, all are selected.
12. For at least 20 saved answers in each style, there are at most six flakes, in order of score, no two alike by the rule, all following the cutting rules, each with only selected pictures and the level that the designer then shows.
13. With flakes made slowly for the test, each appears in its ranked place and can be opened before the last is done. A press held while another arrives never opens a flake other than the one pressed.
14. Making ends within 10 seconds if there are three flakes, and within 20 in any case, give or take the try under way. The page answers a tap within 200 ms meanwhile.
15. Selected pictures in no flake are named after "Didn't fit:". If nothing fits, its line shows.
16. A new style or selection makes new flakes only from what is then selected. After leaving half way no work goes on, and on return three or more flakes are still there, while fewer are made again.
17. A picked flake has no Undo or Redo, and can be cut, printed and shared like any other. Pick another is there until the first own cut and shows the same flakes.
18. After a reload in step 2, step 3, Pick your pictures and Pick one, Describe opens there with the same words, pictures, selection and style. A new tab has none of it. With storage blocked, the whole journey works.
19. New description empties the field and the stored entries, and opens step 1. Copying changed words removes the old pictures and flakes.
20. A full session makes no request but the page itself. The policy has `default-src 'none'` and no `connect-src`, and a request made by the test is blocked. Print, Share and Download still work.
21. The files and code listed as removed are gone, and nothing refers to them.
22. By keyboard alone a person gets from the title to a picked flake. The focus is always visible and goes where stated. Each announcement is made once.
23. At every size, and at twice the text size, everything can be reached with only downwards scrolling and nothing overlaps. Controls are at least 44 by 44 pt, and flakes and pictures at least 110 pt across at normal text size. Text has a contrast of at least 4.5:1, and borders, ticks and the focus ring 3:1. With reduced motion nothing moves. Turning the phone loses nothing.
24. **Real iPhone, by the CEO:** ChatGPT and Claude open their apps, the website links and Gemini open the websites. The request pastes whole. Coming back shows step 3, also after a reload. Paste, its refusal, Speak and VoiceOver work.
25. **Live AI apps, before release:** in ChatGPT, Claude and Gemini, five descriptions each give an answer that is read. Most pictures that start selected show something named, and someone who didn't write the description can name them. An unsuitable description is declined.

## Concerns
1. **Closing the tab may not remove everything.** Browsers can restore `sessionStorage` with a reopened tab, so Privacy says so.
2. **Flakes move as they arrive,** since they are ranked at once. The rule on presses prevents a wrong pick.
3. **Not yet known.** The new request is barely tested, as `test/answers.json` answers the old one. Criterion 12 uses those until there are answers from the three apps. Speak can show in a browser with no working service behind it.
4. **The app addresses aren't documented for this use.** They were only tried by typing them in Safari. Without the app Safari shows an error, hence the website links.

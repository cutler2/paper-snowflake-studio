# Intent: Bring your favorite AI

Status: approved by CEO on 2026-12-29, with the layout. Merging and going live need a separate yes.

The screens are sketched in `layout.html` beside this file. The CEO tried and shaped the same journey on a private test page on 2026-12-29. Points marked **(assumption)** are the change lead's and can be corrected.

## Problem
Describe needs a Claude API key, which costs extra and is hard to get. Most people who would use it already have ChatGPT, Claude or another AI app. Describe also draws many things that nobody asked for: of 132 pictures in 22 stored answers, 25 showed something the person had named. That is because it asks for six different things every time.

## Proposed outcome
1. Describe opens with the reason: "Design a snowflake with your favorite AI app. Copy a request into ChatGPT, Claude, Gemini or another app, then paste its answer back here. This is still an experiment." The CEO asked for this simpler wording on 2026-12-29, without a line that says it is for adults. Privacy still says so. **(CEO)**
2. Three steps: say what the flake is about and copy the request, paste it into an AI app, and paste the answer here. The site never shows the code. **(CEO)**
   - ChatGPT, Claude and Gemini each have a main button. On an iPhone, ChatGPT and Claude open the app, with a link to the website beside them for people without it, and Gemini opens the website. On a computer and on Android all three are links to the website. **(CEO, after trying them on an iPhone on 2026-12-29; Android is an assumption.)**
   - A Speak button on the description, only in browsers with speech recognition built in. Nothing separate is built for the others, where the keyboard's own microphone still works. The microphone is asked for only when Speak is tapped. **(CEO)**
3. The pictures in the answer are shown, to select or unselect. Those of things the person named start selected. If there are none of those, all start selected. There is no other mark of where a picture came from. **(CEO)**
4. A mix of up to six flakes made only from the selected pictures, each with its level, from the easiest to the hardest. No level is forced, and no two look alike. **(CEO)**
5. Tapping a flake opens it in the designer, as today.
6. Under the flakes: "Which AI drew these, and how did it do?", with a link to the public feedback page on GitHub. The site can't see which AI was used.
7. An answer that can't be used gets a plain message that says what to do. Design it myself is there for anyone without an AI app. **(assumption)**

## What stays, what is replaced, what goes
| | |
|---|---|
| **Stays** | Describe for a new flake only, 200 characters, the three styles, the cutting rules and the levels, the designer, printing and saving. The special link. |
| **Replaced** | The request to Claude, by copy and paste. The instructions to the AI, by ones that put the things named first and allow at most two others. One flake for each level, by the ranked mix. The part on Describe in Privacy and Terms. |
| **Removed** | The Claude key: its screens, How to get a key, Remove my key, the notice at the button, its text in Privacy and Terms, and the code that sends it. The page then connects to no other site. **(CEO: hide the key. Assumption: remove the code too, since it can be brought back from the history.)** |

## Who it affects
Only people with the special link, as today. Showing it to everyone is a separate yes from the CEO. Describe stays for adults: a grown-up does the copying and pasting, under the terms of their own AI app. **(assumption)**

## Constraints
- No spending, no server, no account with us, and no key.
- What is pasted is not trusted. It is only ever read as shapes and plain text, as today.
- On an iPhone, going to another app can reload the page. So the description and the answer are kept on the device until the page is closed, and Privacy says so. **(assumption)**
- Some browsers send speech to a web service to turn it into text, so Privacy says so. Speech is recognized on the device where the browser offers it. **(assumption)**
- Privacy says that the description goes to the AI app the person chose, under that app's terms.

## Not doing
- An AI built into the site, a shared key or a server.
- Speech recognition of our own.
- A ChatGPT plugin, or links that fill in the text.
- The waiting screen with a flake to spin, which copy and paste doesn't need.

## How we will know it worked
- Someone who hasn't seen it gets from a description to a flake with their own AI app, without help.
- It works on a real iPhone with ChatGPT, Claude and Gemini, and the ChatGPT and Claude buttons open their apps.
- Most pictures that start selected show something the person named, and people recognize them.

## Known risks
- The block of code in the AI app looks like a mistake to a newcomer, and can't be hidden there.
- AI apps differ, and change. A weak one may draw poorly or answer in another form.
- Few people have a GitHub account, so few will say which AI they used.
- A single selected picture gives only two or three flakes.

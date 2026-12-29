# Intent: Describe your flake

Status: approved by CEO on 2026-12-29, with the layout, on the condition that Describe only starts a new flake. The build waits for change 005 to merge. Added later the same day at the CEO's request: the reassurances on the key screen and the section "The key: promises and protections". Using people's own keys is still not approved.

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
Everyone sees Describe. Only adults with access to Claude can use it, and everything else works for everyone without it. **(assumption)** A grown-up does the describing, because Anthropic asks for extra safeguards, such as age checks, when children use its AI directly: https://support.claude.com/en/articles/9307344. The screen says that an AI makes the design.

## Constraints
- No spending by the project. The proposal is that each person uses their own Claude API key, handled as described below. This is **not approved**. The alternative is that the project pays, with a monthly cap, which would need a server and its own privacy wording.
- The description goes to Anthropic and nowhere else, under Anthropic's own terms. The project keeps no copy.
- The app's own rules decide what can be cut and how hard it is, never the AI.
- Built after change 005, whose designer it extends.

## The key: promises and protections
The key screen says: "It goes straight to Anthropic, only to design your snowflake. We never see it. For adults only." It links to the privacy policy as Privacy. A promise appears on the screen or in the policy only if its protection below is built and its test passes.

| Promise | Protection to build | Test before release |
|---|---|---|
| We never see it | The browser calls Anthropic directly. The project has no server in between. | Record every request during a full session. The key appears only in requests to `api.anthropic.com`. |
| Only to design your snowflake | A request is made only when someone taps Design it. Nothing runs on opening, typing or changing the style. | Count the requests: none before the tap, and only the ones that design needs after it. |
| Forgotten when you close the page | The key is held in memory. The Keep my key on this device box starts empty. | Enter a key, reload, and look in every kind of browser storage. It is gone. |
| Kept only if you choose | With the box ticked, it is stored on that device only. | It survives a reload with the box ticked, and is in one place only. |
| Remove it any time | Remove my key clears both memory and storage. | After removing, no copy is left and Describe asks for a key again. |
| No outside code | No ads, trackers or code from other sites. A content security policy allows connections only to Anthropic. | The page loads nothing from another site, and a test request to another address is blocked. |

The key never appears in a link, a saved picture, a printed page, an error message or a log. Tests use a made-up key.

What we don't promise:
- That it is completely secure. A harmful browser extension or an infected device could still read a key.
- That the key can only make snowflakes. A key can do whatever its owner's account allows, so How to get a key suggests a separate key in its own workspace with a small monthly limit.
- What Anthropic does with a description. That follows Anthropic's terms.

Before going live: all GitHub Pages sites under one account share the same browser storage, so another project's page there could read a kept key. The Keep box ships only if the product has a web address of its own. Otherwise it is left out, and every key is forgotten on close.

## Proposed: a shared key for a small test
The CEO asked on 2026-12-29 whether one key of theirs could serve a few testers, with everyone else using their own. It can. **Not approved yet**, because it spends money and needs a host that can run a small server.

- The shared key is a secret setting on the server. It is never in the page or the public code, where anyone could copy it.
- If the setting is filled in, people with the test link skip the key screen. If it is blank, or someone has no test link, they are asked for their own key.
- The server accepts only a description, a style and the test code, and builds the request itself, so the key can't be used for anything else. It limits designs per person and per day, and keeps no descriptions.
- The key sits in its own workspace with a monthly spend limit. When the limit is reached, Describe says so and offers the person's own key.
- People's own keys still go straight to Anthropic, so the promises above hold for them. In the test, descriptions pass through our server. The privacy policy has to say so, and the content security policy has to allow our own server too.
- Tests: the key is in no file or response the browser receives; requests without the test code, or over a limit, are refused; clearing the setting brings the key screen back.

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
1. Do people use their own key, or does the project pay, with a monthly cap? Their own key is the step most likely to lose people.
2. Should Expert flakes that go past the top of the scale be offered?

## Known risks
- The live AI step has not been tried by the change lead, only with stand-in answers.
- Styled flakes are mostly Expert, and Easy sometimes has nothing to offer.
- One cut can have at most 8 parts today. AI pictures need more, or have to be split into several cuts.

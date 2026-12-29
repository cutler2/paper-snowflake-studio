# Intent: Describe your flake

Status: approved by CEO on 2026-12-29, with the layout, on the condition that Describe only starts a new flake. The build began on 2026-12-29, on the app as it is after changes 005, 006, 008 and 009. Added later the same day at the CEO's request: the reassurances on the key screen and the section "The key: promises and protections". On 2026-12-29 the CEO also chose that people use their own Claude key. Going live is still a separate approval.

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
At first, only people with the special link see Describe. Only adults with access to Claude can use it, and everything else works for everyone without it. **(CEO, 2026-12-29)** A grown-up does the describing, because Anthropic asks for extra safeguards, such as age checks, when children use its AI directly: https://support.claude.com/en/articles/9307344. The screen says that an AI makes the design.

## Constraints
- No spending by the project. Each person uses their own Claude API key, handled as described below. **(CEO, 2026-12-29)**
- The description goes to Anthropic and nowhere else, under Anthropic's own terms. The project keeps no copy.
- The app's own rules decide what can be cut and how hard it is, never the AI.
- Built after change 005, whose designer it extends.

## The key: promises and protections
The key screen says: "Your key goes straight to Anthropic, only to design your snowflake. We never see it. It is forgotten when you close the page. For adults only." It links to the privacy policy as Privacy. A promise appears on the screen or in the policy only if its protection below is built and its test passes.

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

## Beta, shown by a special link
Settled by the CEO on 2026-12-29: a flag in the link shows beta features, and Describe says upfront that it needs a Claude API key. This replaces that day's earlier versions.

- **Normal site:** no Describe button, key screen or Describe privacy text, and nothing is sent to Anthropic.
- **With the link** (the site's address with `?beta` added): Describe shows for that visit, with its privacy text. The flag is a general one, so later betas can use it. It is not a secret, because the code is public. That is acceptable: anyone who finds it still needs their own key.
- Describe carries a small "Beta" tag wherever it is offered, and at the top of its own screens. "Needs a Claude API key" sits at the button, before any tap. Screen readers hear both.
- The key screen says why it asks: "Describe uses Claude, an AI, so it needs your own API key. Everything else works without one."
- **For everyone, later:** one setting in the code, off by default. Turning it on needs the CEO's yes. The Beta tag comes off when the CEO says so.
- No key is left behind out of sight. The Keep box is offered only when the setting is on for everyone, so a key entered through the link is forgotten on close. If the setting is later turned off, the app deletes any kept key the next time it opens.
- Tests: a normal visit shows no trace of Describe and makes no request to Anthropic. The link shows Describe, its tag, the key notice and its privacy text, and the next normal visit does not. With the setting on, everyone sees them. No key is left after a visit through the link, or after the setting is turned off.

## Not doing
- A shared key, a server of our own, or testers using the CEO's account. GitHub alone can't keep a shared key hidden, and the CEO chose people's own keys instead (2026-12-29).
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
1. Should Expert flakes that go past the top of the scale be offered?

## Known risks
- Pasting a key is the step most likely to lose people.
- The live AI step has not been tried by the change lead, only with stand-in answers.
- Styled flakes are mostly Expert, and Easy sometimes has nothing to offer.
- One cut can have at most 8 parts today. AI pictures need more, or have to be split into several cuts.

## Added by the CEO on 2026-12-29, after the first demo
- **New:** during the wait, a larger screen with a paper flake to spin and flip by swiping, and a ring round it that shows progress.
- **Replaced and removed:** the small swaying flake and the Stop button inside the description.
- **Stays:** everything else.

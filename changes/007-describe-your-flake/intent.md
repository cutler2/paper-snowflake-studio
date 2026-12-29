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

## Proposed: a small test paid for by the CEO
On 2026-12-29 the CEO asked whether one key of theirs could serve a few testers, and prefers to stay on GitHub. **Nothing here is approved yet.**

- A hidden shared key can't work on GitHub alone. GitHub Pages only serves files, so the key would be in the page for anyone to copy. GitHub Actions can hold a secret, but its terms rule out using it as the server behind an app.
- **Recommended:** no shared key and no server. The CEO invites each tester to their Claude Console account, in a workspace with a monthly spend limit, and each tester makes a key there. They paste it like anyone else, the CEO pays, and keys and descriptions still go straight to Anthropic. Nothing extra is built.
- For these testers "We never see it" is not fully true: the CEO pays, owns the account and can see its usage. Whether the Console's Logs page also shows what they typed is not confirmed, so assume it may. Before they start, testers get this note: "This test runs in Carl's Claude account. Carl pays, can see your usage, and may be able to see what you type." Check the Logs page with a made-up description before inviting anyone.
- Testers need the Workspace Limited Developer role, the narrowest one that can make a key, in a workspace used for nothing else. The role may still show them other things in that workspace, including each other's work.
- Handing out one key is not recommended: Anthropic says not to share keys.
- **Later, if pasting a key loses too many people:** a small server on another host, with the key as its secret setting, a test link and daily limits. Descriptions would then pass through our server, and the privacy policy would have to say so.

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

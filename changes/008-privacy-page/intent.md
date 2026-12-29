# Intent: Privacy page

Status: approved by CEO on 2026-12-28, with the layout and draft text. The build waits for change 005 to merge. People submit their own Claude key, with no shared key or server (CEO, 2026-12-28). Describe is for adults only (CEO, 2026-12-28). Going live is still open.

The screens and the full draft text are in `layout.html` beside this file. Points marked **(assumption)** are the change lead's and can be corrected. The text is a draft, not legal advice.

## Problem
The CEO wants a privacy page with basic terms on the website, so that families, and anyone asked for a Claude API key, can see what happens to their information.

## Proposed outcome
1. **Privacy** sits beside How it works and About on the opening screen, and opens one page with the policy and the terms. **(CEO, 2026-12-28)**
2. The Describe key screen, in change 007, links to the part about keys.
3. The last line of About becomes "No sign-in, no ads and no tracking." **(assumption)** The present line, "we collect nothing about you", could mislead once a host records IP addresses.
4. The contact on the Privacy page, and a new **Send feedback** in About, both open the project's GitHub Issues page. Each says that posts are public and should not include anything personal. No email address. **(CEO, 2026-12-28)**
5. The parts about Describe are added in the release that contains Describe, not before. Change 007 adds them. The normal site hides Describe and this text, and a link with `?beta` shows both for that visit. This change leaves them out.

## What stays, what is replaced, what goes
| | |
|---|---|
| **Stays** | Every other screen, and the rest of About. |
| **Replaced** | The last line of About. |
| **Added** | Privacy on the opening screen, and Send feedback in About. |
| **Removed** | Nothing. |

## Who it affects
Everyone who visits, and parents most of all.

## Constraints
- Every statement is true of the app in the same release. Checked on 2026-12-29 by reading the code of change 005 (`claude/project-thread-gvvglf`): `src/seen.js` stores one item, that the demo was seen, and a search of `src/` found no network requests and no cookies.
- Statements that depend on the host, GitHub Pages, are checked again before going live. GitHub documents that it logs visitors' IP addresses. It does not say for how long. That we do not receive those logs is an assumption to confirm.
- No personal contact details go in the page or this repository without the CEO's yes. The GitHub link shows the account name `cutler2`, which is already public.
- Send feedback and the contact are plain links. The app sends nothing itself, and they need a connection.

## What change 007 must make true
The Describe text is a set of promises that need building and testing there:
- The key and the description go from the browser to Anthropic and nowhere else, only when the person asks for a design. A content security policy that allows connections only to `api.anthropic.com` lets the browser enforce this.
- The key is forgotten when the page closes, and can be removed in the app. There is no choice to keep it while Describe is only behind the link. If that choice is added later, this text changes with it.
- No outside code, ads or trackers.
- On the default `github.io` address, a kept key could be read by any other site under the same account, because browsers separate storage by address and not by folder. Keeping a key needs the site's own address, or has to wait.

## Not doing
- Accounts, cookie banners or a consent form, since there is nothing to consent to today.
- The key screen itself, which belongs to change 007.
- Going live, which needs its own approval.

## How we will know it worked
- Someone who has not seen the app can say, after reading the page, what is kept and who gets it.
- A test shows that the app sends nothing and stores only what the page lists.

## Open questions
1. Should a lawyer read it? Suggested before Describe is public. The app is partly for children, and the US children's privacy rule (COPPA) counts an IP address as personal information, with an exception for a site's internal operations. Whether the rule applies, and whether that exception covers the host's logs, is a legal question. If it applies, the page has to give the name, address, phone number and email of who runs the site, so a public GitHub page alone would not be enough. Anthropic also asks for safeguards in products that minors use.

# Intent: Public website

Status: draft. On 2026-12-28 the CEO said "When you're ready I'll be good with publishing". The link preview, and the moment of going live, still need the CEO's yes.

The shared link is sketched in `layout.html`, with a draft of the picture and the icon beside it.

## Problem
The app is finished enough to share, but there is no address to send anyone.

## Proposed outcome
1. The app is at `https://cutler2.github.io/paper-snowflake-studio/`, free, hosted by GitHub Pages.
2. Each merge to `main` publishes the built app. Merges already need the CEO's yes, so nothing changes on the site without it.
3. A shared link shows a picture, the name and one line: "Design a snowflake, then print it and cut it out." These are the words on the opening screen.
4. The page has an icon, for the browser tab and the phone's Home Screen.

## What stays, what is replaced, what goes
- **Stays:** every screen, and the one-file version that opens by double-click.
- **Replaced:** the empty page icon.
- **Removed:** nothing.

## Who it affects
Everyone who is sent the link. First a few friends and family, later people on LinkedIn.

## Constraints
- Nothing goes live before changes 006 (falling snowflake) and 008 (privacy page) are merged, and the CEO has tried both on an iPhone.
- The published page loads nothing from another site, and its privacy text is true of the site as published.
- No personal details of the CEO beyond the account name `cutler2`, which is in the address and already public.
- No spending, and no domain is bought.

## Not doing
- Describe (change 007).
- An own web address. It can be added later.
- Visitor counts or any other tracking.
- The LinkedIn post itself.
- Changing the app for browsers inside other apps. See below.

## How we will know it worked
- The address opens the app on a phone and a computer, and asks for nothing outside that address.
- The link preview shows the picture and words in LinkedIn's Post Inspector and in Messages.
- A friend or family member prints and cuts a flake from the link without help.

## Browsers inside apps
LinkedIn opens links in its own browser, which controls whether a page may print, save or share. Android's in-app web view has no `window.print` that works, according to an old Chromium report. Nothing current was found for LinkedIn on an iPhone. The app keeps no design, so someone who moves to Safari to print starts again. Test this on a real phone once the site is live and before the LinkedIn post. If printing fails there, a line on the opening screen, only inside such apps, is a separate small change for the CEO to approve.

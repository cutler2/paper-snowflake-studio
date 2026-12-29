# Roadmap

Owned by the PM.

## Done
- `changes/001-design-print-cut/`: the first version. Design, print, cut and save a picture.
- `changes/002-draw-on-the-flake/`: draw on the snowflake itself, on a phone or a computer, with a scale that rates the flake.
- `changes/003-finer-drawing-more-shapes/`: a close-up of the center, drag to resize, a folded view on phones, and 24 shapes in six sets.
- `changes/004-splash-screen/`: the title screen, How it works and About. Surprise is no longer a mode (CEO, 2026-12-28); Folded keeps the reveal.
- `changes/005-effortless-first-snowflake/`: a short demo that can be skipped, a calmer designer that starts on the whole flake, and any line becomes a cut.
- `changes/006-falling-snowflake/`: the finished flake falls, lands and melts, with a calmer finished page and Share.
- `changes/008-privacy-page/`: a Privacy page with basic terms, and Send feedback in About, both leading to GitHub.
- `changes/009-public-website/`: the public website, https://cutler2.github.io/paper-snowflake-studio/. Each merge to `main` publishes it (CEO approved going live, 2026-12-29).

All are on `main`.

## Next
1. `changes/007-describe-your-flake/`: describe your flake to an AI. Intent approved (CEO).
2. Random flakes by style (geometric, nature, Christmas), different each time, made with free built-in rules and no AI. Not placed against the one above by the CEO.

## Later
- Ready-made center stars and circles, and keeping a shape in the paper while cutting around it. Not placed in the order yet.
- A public website is the main home of the product (CEO, 2026-12-28). When the host or what the app keeps changes, check the Privacy page and update its date.
- Share a flake by link. Needs CEO approval to publish publicly.
- Hooks, CI, automated PR review, evals.

## Decisions
- Follow the Anthropic AI-native SDLC playbook (https://claude.com/resources/articles/the-ai-native-sdlc-playbook).
- The project chat is the only PM. Each change runs in its own thread, which is its change lead.
- CEO gates are the intent, with its layout, and the release. The change lead approves specs and plans.
- Change artifacts live in `changes/NNN-short-name/`.
- The first version was design on screen, choose a difficulty, print, and save a picture (CEO, 2026-12-26).
- There is no difficulty to choose. A scale rates the finished flake and never blocks (CEO, 2026-12-27). It replaces the choice in the first version.
- Feedback and the privacy contact go to the project's GitHub Issues page only, with no email address (CEO, 2026-12-28).
- No pinch zoom on phones. A one-tap close-up of the center instead (PM, 2026-12-28; the CEO left it to the PM).

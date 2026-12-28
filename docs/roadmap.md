# Roadmap

Owned by the PM.

## Done
- `changes/001-design-print-cut/`: the first version. Design, print, cut and save a picture.
- `changes/002-draw-on-the-flake/`: draw on the snowflake itself, on a phone or a computer, with a scale that rates the flake.

Both are on `main`. No website is live.

## Now
1. `changes/003-finer-drawing-more-shapes/`: a close-up of the center, drag to resize, a folded view on phones, and six shape sets. The CEO approved the layout and intent on 2026-12-28. It is being built.

## Next
2. Random flakes by style (geometric, nature, Christmas), different each time, made with free built-in rules and no AI.
3. The animation: the flake unfolds, sways down in 3D, lands, melts into a puddle and evaporates.

## Later
- Ready-made center stars and circles, and keeping a shape in the paper while cutting around it. Not placed in the order yet.
- Describe your flake to an AI. The CEO is fine with people paying for AI through their own Claude account (2026-12-28).
  - Where it runs depends on hosting, below. Anthropic does not permit other sites to offer Claude.ai login (https://code.claude.com/docs/en/legal-and-compliance.md).
  - Still needs its own approval, including a privacy decision.
- Hosting: undecided. The CEO prefers hosting on Claude with a public link (2026-12-28). The PM found that people outside the CEO's account could not use AI features or file downloads there, which Print and Save picture rely on in the trial version (https://support.claude.com/en/articles/9547008-publishing-remixing-and-sharing-artifacts). The PM recommends a public website as the main home, with AI tested later on Claude. Until the CEO answers, the product does not depend on where it is hosted. Going live needs its own approval.
- Share a flake by link. Needs CEO approval to publish publicly.
- Hooks, CI, automated PR review, evals.

## Decisions
- Follow the Anthropic AI-native SDLC playbook (https://claude.com/resources/articles/the-ai-native-sdlc-playbook).
- The project chat is the only PM. Each change runs in its own thread, which is its change lead.
- CEO gates are the intent, with its layout, and the release. The change lead approves specs and plans.
- Change artifacts live in `changes/NNN-short-name/`.
- The first version was design on screen, choose a difficulty, print, and save a picture (CEO, 2026-12-26).
- There is no difficulty to choose. A scale rates the finished flake and never blocks (CEO, 2026-12-27). It replaces the choice in the first version.
- No pinch zoom on phones. A one-tap close-up of the center instead (PM, 2026-12-28; the CEO left it to the PM).

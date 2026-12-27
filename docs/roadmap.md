# Roadmap

Owned by the PM.

## Now
- Build the project context (`docs/context.md`). Waiting on the CEO.

## Next
- `changes/001-design-print-cut/`: first version. Intent approved by the CEO; the spec is next.
- After 001: design from an AI prompt. Needs CEO approval for spending, an account and a credential, and a privacy decision.
- After that: share a flake by link. Needs CEO approval to publish publicly.

## Later
- Add playbook guardrails once there is code: hooks, CI, automated PR review, evals.

## Decisions
- Follow the Anthropic AI-native SDLC playbook (https://claude.com/resources/articles/the-ai-native-sdlc-playbook).
- The master thread is a Claude Project; each change runs in its own thread.
- CEO gates are the intent and the release. The PM approves specs and plans.
- Change artifacts live in `changes/NNN-short-name/`.
- The first version is design on screen, choose a difficulty, print, and save a picture. The AI prompt is the change after it (CEO, 2026-12-27).

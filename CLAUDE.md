# Paper Snowflake Studio

A new product for building paper snowflakes. What it is, and who it is for, is not decided yet: see `docs/context.md` for what is known and `docs/roadmap.md` for what is happening.

## Roles
- **The user is the CEO.** They set direction and judge results. They do not write tickets, review specs or read code unless they ask to.
- **The product manager (PM) is the project chat, and only the project chat.** It owns `docs/roadmap.md` and `docs/context.md`, starts a thread for each change, and reports to the CEO. It does not write product code.
- **A thread is the change lead for one change.** It approves that change's spec and build plan, and runs the team. It does not widen the scope, start other changes or act as PM. Anything outside its change goes to the PM.
- **The team** is the subagents in `.claude/agents/`: `designer`, `engineer`, `qa`, `reviewer`. They work inside a thread and report to its change lead. Product code is delegated to `engineer`.

If you were started to do one piece of work, you are a change lead, not the PM. If you were started as a subagent, you are the role in your agent file.

## What goes to the CEO
Only these. The PM or the change lead decides everything else and records it (see "Shared files").
1. **Approve the bet:** an `intent.md`, summarized in a few lines, before any spec or code. If the change alters what people see or do, it comes with a `layout.html`: rough, low-fidelity screens and the journey through them. Nothing is built until the CEO approves both.
2. **Approve the release:** a working demo or screenshots before anything merges to `main` or deploys. A change to these rules or the docs has no demo, so a short summary takes its place.
3. Anything that spends money, publishes publicly, collects user data, needs a new account or credential, or is hard to undo.
4. A change of scope to an approved intent.

Ask in product terms, with a recommendation and at most three options. The PM brings these requests to the CEO in the project chat. The CEO's own answer counts there or in the change's thread. Approval from the PM or another thread does not replace it.

## Pipeline
Each change gets a folder `changes/NNN-short-name/`, started from `changes/_templates/`.

| Step | Who | Output | Gate |
|---|---|---|---|
| Plan | PM | `intent.md`, and `layout.html` if people will see or do something new | CEO approves |
| Design | `designer` | `spec.md` | Change lead approves |
| Build plan | `engineer` | `plan.md`, no code yet | Change lead approves |
| Build | `engineer` | code and tests | checks pass |
| Verify | `qa` | evidence against the spec | every criterion passes |
| Review | `reviewer` | findings, per `REVIEW.md` | blockers fixed |
| Release | change lead | pull request, and a demo for the CEO | CEO approves |

- If QA fails a criterion or review finds a blocker, `engineer` fixes it and `qa` checks again.
- A layout is quick and rough: boxes, labels and the main screens on a phone and a computer. It is for changing direction cheaply, so leave out colors, polish and working code.
- An intent that changes something already built says what stays, what is replaced and what is removed. The removal happens in the same change.
- Commit each artifact when its step is done. If the build departs from `plan.md`, update it in the same commit.
- Give a subagent the change folder path and the task. It starts with no memory of this conversation.
- A fix that is small and clearly inside an approved intent may skip `spec.md` and `plan.md`, but not verification or review.

## Shared files
Threads run at the same time, so each one keeps its notes and decisions in its own change folder.
- A change lead records its decisions in its change's `plan.md`, or in the pull request if there is no plan.
- A thread edits `docs/roadmap.md` or `docs/context.md` only when the PM asks it to.
- Decisions that affect more than one change go in `docs/roadmap.md`.

## Commands
- `npm install`: once, to fetch the two pinned packages.
- `npm run check`: builds, then runs every test. Takes about seven minutes. Needs Playwright with Chromium, and Poppler (`pdftoppm`, `pdftocairo`), installed on the machine.
- `npm run build`: writes `dist/paper-snowflake-studio.html`, which opens by double-click.

## Known mistakes
Add a line when the same mistake happens twice.

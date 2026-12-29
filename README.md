# Paper Snowflake Studio

Draw a paper snowflake on the screen of a phone or a computer, see all twelve panels follow, then print a pattern to fold and cut, or save a picture. It is one HTML file that works offline. It stores one thing, on the device: that the demo has been seen. Describe, which only shows with `?beta`, also keeps the description, the pasted answer and the choices, in that browser tab alone.

- Use it: https://cutler2.github.io/paper-snowflake-studio/. Each merge to `main` publishes `dist/site` there.
- Build it: `npm install` once, then `npm run build`.
- Open it: double-click `dist/paper-snowflake-studio.html`.
- Make the site's pictures and icons again, if a flake or the look changes: `npm run build && node site-pictures.mjs`, then build once more. Needs Playwright with Chromium, and the font Inter.

The user is CEO, the project chat is product manager, each change has its own thread, and subagents do the development.

- How the team works: `CLAUDE.md`
- What is happening now: `docs/roadmap.md`
- Work in progress: `changes/`

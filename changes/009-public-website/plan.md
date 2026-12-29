# Plan: Public website

Status: approved by change lead

No new dependency. It can be built now, and is checked again on `main` once 006 and 008 are in.

## Files that change
| File | What |
|---|---|
| `build.mjs` | `bundle()` puts `src/tab.png` as base64 in the place of `href="data:,"`. `dist/site/` is deleted and written anew: `index.html`, `preview.png`, `icon.png`. One constant holds all head tags, added after `</title>` |
| `src/preview.png`, `src/icon.png`, `src/tab.png` (32 by 32) | New, committed. In `src`, which the test with spaces in the folder name already copies |
| `site-pictures.mjs` | New, one file from the two drafts. Run by hand: `npm run build && node site-pictures.mjs`. Draws the app's flakes over the built page in Chromium, for the app's own styles, and writes the three PNGs. Stops if Inter is not installed |
| `.github/workflows/site.yml` | New, below |
| `test/browser.mjs` | `open` takes a `url`, by default the one-file app. Two lines |
| `test/site.test.mjs` | New: all tests of this change |
| `README.md` | The site's address and how to make the pictures again |

No file that 006 or 008 changes is touched: not `src/index.html`, nor `test/page.test.mjs`.

**Workflow:** on `push` to `main` and `workflow_dispatch`, with the three permissions of the spec. One job on `ubuntu-latest`, environment `github-pages`, one deployment at a time: checkout, setup-node (Node 22), `npm ci`, `npm run build`, upload `dist/site`, deploy. A run by hand can choose any branch, so the job has `if: github.ref == 'refs/heads/main'`. Pinned, with the version in a comment:
- `actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1` (v7.0.1)
- `actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce` (v7.2.0)
- `actions/upload-pages-artifact@184611a949513b20f61dfa428290541c8711cfdf` (v5.0.1)
- `actions/deploy-pages@368f82528645a54fb793d4d04e342629a3f51346` (v5.0.1)

## Order of work
1. `site.test.mjs`, seen to fail. 2. `site-pictures.mjs` and the PNGs, compared with the drafts. 3. `build.mjs`. 4. Workflow and README. 5. `npm run check`.

## Risks
- **Tab icon.** Tried at 16 pixels: the whole Lace flake turns into a grey hexagon. Its cuts 0, 2 and 4 alone, with the holes widened by a 14-unit line in the background color and no shading, read as a six-armed snowflake. Used for the tab only.
- **Pages is off today.** Until it is switched on with "GitHub Actions" as its source, the deploy step fails and nothing is published.
- **The pictures depend on this machine's font and Chromium,** so no test compares pixels. QA does it by eye.

## How it is proven (tests and checks)
| Criterion | Proof |
|---|---|
| 1 | Test: build in a new temporary folder with no `dist`, and list what it wrote. The real `dist` stays, because other tests are reading it. QA also builds with no browser installed |
| 2, 3 | Test: none of the tags and no web address in the one-file app's head. In the site, each tag once with its exact value; with that block taken out, the two files are equal. |
| 4, 5 | Test: the named files exist. Size and color type are read from the PNG header: type 2 without `tRNS` has no transparency |
| 8, 9 | Test: a small `node:http` server serves `dist/site` under `/paper-snowflake-studio/`, answers 404 elsewhere and logs every request. The test presses each button in `#more` on the title, checks that its screen opens, and closes it. So Privacy is covered as soon as 008 is merged, with no list to update. Then demo, cut, finish, Save picture, Print. Both the page's requests and the server's log must hold the page only, never the preview. Stored: the one demo mark, no cookies |
| 6, 7, 10 | QA: side by side with the drafts, at 360 and 16 pixels, and the title in both versions with reduced motion |
| 11 | `npm run check`, real output in the report |
| 12 to 15 | Reviewer reads the workflow |

QA's final run is after 008 is merged, and confirms that Privacy was opened.

## Decisions
- The tab icon is a PNG, not an SVG: an SVG must hold `http://www.w3.org/2000/svg`, which criterion 2 rules out of the head.
- After the build, `layout.html` shows `src/preview.png` and `src/icon.png`, and the two drafts are deleted, because the finished pictures look the same. To compare them, as criterion 6 asks: `git show 46148fb:changes/009-public-website/preview-draft.png`, and the same for `icon-draft.png`.
- `site-pictures.mjs` draws over the built page, but the tab icon is itself part of that page, so the build is run once more after it. The README says so.
- Build and deploy stay in one job, though the review suggested two to keep the deploy permissions from `npm ci`. Packages are locked and actions pinned, so the gain is small. Change lead, 2026-12-29.
- The pull request stays a draft until 006 and 008 are merged. Then: merge `main` into this branch, `npm run check`, QA of criteria 8 to 11 again, the CEO's yes, Pages source set to "GitHub Actions" (never "Deploy from a branch", which would publish the repository's own files), and the merge. If the first deploy fails, start a new run by hand instead of re-running the old one.
- On the day of going live, set "Last updated" in `src/index.html` and in `changes/008-privacy-page/spec.md`, which its test reads, and compare the text on GitHub as the host once more.

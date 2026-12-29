# Spec: Public website

Status: approved by change lead

`layout.html` and `preview-chosen.png` show the approved look. The CEO chose the picture on 2026-12-28, in place of an earlier one with hearts and scissors. No screen of the app changes.

## User flow
1. Someone gets the link. It shows the picture, the name and, where the app has room, one line.
2. They tap it. The app opens on the title screen, with its icon in the browser tab. Added to a phone's Home Screen, it has the same icon.
3. After the CEO approves a merge to `main`, the site updates by itself.

## Behaviour and visual direction

**Two versions from `npm run build`**

| | Contents |
|---|---|
| `dist/paper-snowflake-studio.html` | The one-file app, as today, plus the tab icon. Opens by double-click. No web address in its head. |
| `dist/site/` | `index.html` (the same app plus the head tags below), the preview picture and the Home Screen icon. Nothing else. |

**Head tags, on the site only.** Addresses start with `https://cutler2.github.io/paper-snowflake-studio/`, called BASE here.

| Tag | Value |
|---|---|
| `description`, `og:description` | Design a snowflake, then print it and cut it out. |
| `og:title` | Paper Snowflake Studio |
| `og:type` | website |
| `canonical`, `og:url` | BASE |
| `og:image` | BASE + the picture's file name |
| `og:image:width`, `:height`, `:alt` | 1200, 630, "The name Paper Snowflake Studio beside a paper snowflake" |
| `twitter:card` | summary_large_image |
| `apple-touch-icon` | the icon, by relative address |
| `apple-mobile-web-app-title` | Snowflakes |

**Pictures**
- **Preview:** PNG, 1200 by 630, under 1 MB. Name on the left, the app's Ice crystal on the right, on icy blue, with no scissors (CEO, 2026-12-28). It looks like `preview-chosen.png`.
- **Home Screen icon:** PNG, 180 by 180, no transparency. The same Ice crystal, white on the picture's blue, with space around it because phones round the corners.
- Both are made from the app's own flakes and pictures, not drawn anew. The finished PNGs are committed, and the build only copies them, so it needs no browser.
- **Tab icon:** the same white flake on blue, simplified if needed to read at 16 pixels. It is a `data:` address in the page, in both versions.

**Publishing:** one GitHub Actions workflow runs on a push to `main` or by hand. It builds and deploys `dist/site` to GitHub Pages. If the build fails, the old site stays up.

**Access:** keyboard use, contrast and small screens stay as they are. The name in the preview has a contrast of at least 4.5:1.

## Acceptance criteria

**From a local build**
1. After deleting `dist/`, `npm run build` writes the one-file app and `dist/site/` with exactly three files. It works with no browser installed.
2. The one-file app opens by double-click. Its head has no `http:` or `https:` address and none of the tags above.
3. `dist/site/index.html` has each tag above exactly once, with exactly that value. Without those tags it is identical to the one-file app, licences included.
4. The file named in `og:image` is in `dist/site`, and so is the one in `apple-touch-icon`.
5. The preview is a PNG of 1200 by 630 under 1 MB. The icon is a PNG of 180 by 180 with no transparent pixel.
6. Side by side with `preview-chosen.png`, the preview shows the same flake, words, colors and arrangement, and the icon shows the same flake. The flakes match those in `src/flakes.js`.
7. At 360 pixels wide, the name in the preview can be read. The tab icon is recognizable as a snowflake at 16 pixels, on a light and a dark tab.
8. Served over local http from the folder `/paper-snowflake-studio/`, the site is opened and used: demo, a cut, finish, Share or Download, Print, About and the privacy page. Every request goes to that local address. The page itself never requests the preview, or anything named in the `og:` tags.
9. The same run stores nothing beyond what the one-file app stores, and sets no cookies.
10. The title screen looks the same in both versions at 390 by 664 and 1280 by 720.
11. `npm run check` passes and covers 1 to 5, 8 and 9.

**By reading the workflow**

12. It starts only on a push to `main` or by hand, never for a pull request.
13. It has only the permissions to read the code and to deploy to Pages (`contents: read`, `pages: write`, `id-token: write`), and uses no stored secret.
14. Every action is pinned to a full commit hash. Packages are installed with `npm ci`.
15. It publishes `dist/site` and nothing else.

**Only after going live** (reported separately, not needed for the merge)
- The address opens the app on a phone and a computer, and requests nothing outside it.
- LinkedIn's Post Inspector shows the picture and the name, with no error.
- Messages on an iPhone shows the picture and the name.
- Add to Home Screen on an iPhone shows the icon.
- Print, Save picture and any sharing are tried inside the LinkedIn app on a phone. The result is reported to the CEO before the LinkedIn post, whatever it is.

## Concerns
1. **Privacy text.** GitHub's documentation, read on 2026-12-29, says a visitor's IP address "is logged and stored for security purposes". The text of change 008 says the same. Compare them once more before going live.
2. **Tests before publishing.** The workflow builds but does not run `npm run check`, which takes about 12 minutes and is run before each merge.
3. **Merging this change is the moment of going live.** It waits for changes 006 and 008, the CEO's try on an iPhone, Pages being switched on, and the CEO's yes.

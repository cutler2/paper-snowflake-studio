// Bundles src/ into one HTML file that opens by double-click, with no server, and into the website, which is the same page
// with tags for shared links and the pictures they name. The pictures come from `site-pictures.mjs`.
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dir = new URL('.', import.meta.url);
const read = (path) => readFile(new URL(path, dir), 'utf8');

// The full texts must travel with the code. Where they came from: licenses/README.md.
const notices = `<!--
This page includes clipper-lib 6.4.2, a translation by Timo of the Clipper library.
Copyright Angus Johnson 2010-2017

${await read('licenses/boost-1.0.txt')}
clipper-lib in turn includes parts of JSBN, a big number library.
Copyright (c) 2005  Tom Wu
Copyright (c) 2005-2009  Tom Wu

${await read('licenses/jsbn.txt')}
-->
`;

const BASE = 'https://cutler2.github.io/paper-snowflake-studio/';
const NAME = 'Paper Snowflake Studio';
const LINE = 'Design a snowflake, then print it and cut it out.';
/** What the site has in its head and the one-file app has not. */
const TAGS = `<meta name="description" content="${LINE}">
<link rel="canonical" href="${BASE}">
<meta property="og:type" content="website">
<meta property="og:title" content="${NAME}">
<meta property="og:description" content="${LINE}">
<meta property="og:url" content="${BASE}">
<meta property="og:image" content="${BASE}preview.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="The name ${NAME} beside a paper snowflake">
<meta name="twitter:card" content="summary_large_image">
<link rel="apple-touch-icon" href="icon.png">
<meta name="apple-mobile-web-app-title" content="Snowflakes">
`;

/** What the page may load and reach: its own script and pictures, and Anthropic for Describe. Its styles are set inline in places. */
const policyFor = (script) => [
  "default-src 'none'",
  `script-src 'sha256-${createHash('sha256').update(script).digest('base64')}'`,
  "style-src 'unsafe-inline'",
  "img-src 'self' data: blob:",
  'connect-src https://api.anthropic.com',
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

/** The page as one HTML file, with its script and styles in the places kept for them. */
async function bundle() {
  const { outputFiles } = await build({
    entryPoints: [fileURLToPath(new URL('src/ui.js', dir))],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['chrome109', 'safari16', 'firefox110'],
    write: false,
  });
  const code = outputFiles[0].text.replaceAll('</script', '<\\/script');
  const css = (await Promise.all(['src/style.css', 'src/print.css'].map(read))).join('\n');
  const tab = await readFile(new URL('src/tab.png', dir), 'base64');
  return (await read('src/index.html'))
    .replace('<meta charset="utf-8">\n', (start) => start + notices)
    .replace('href="data:,"', `href="data:image/png;base64,${tab}"`)
    .replace('/* STYLE */', () => css)
    .replace('/* SCRIPT */', () => code)
    .replace(/POLICY(?=">)/, () => policyFor(`\n${code}\n`));
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const html = await bundle();
  const site = new URL('dist/site/', dir);
  await rm(site, { recursive: true, force: true });
  await mkdir(site, { recursive: true });
  await writeFile(new URL('dist/paper-snowflake-studio.html', dir), html);
  await writeFile(new URL('index.html', site), html.replace('</title>\n', (end) => end + TAGS));
  for (const name of ['preview.png', 'icon.png']) await copyFile(new URL(`src/${name}`, dir), new URL(name, site));
  console.log(`Built dist/paper-snowflake-studio.html and dist/site/ (${Math.round(html.length / 1024)} kB)`);
}

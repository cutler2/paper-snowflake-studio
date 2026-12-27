// Bundles src/ into one HTML file that opens by double-click, with no server.
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dir = new URL('.', import.meta.url);
const read = (path) => readFile(new URL(path, dir), 'utf8');

const { outputFiles } = await build({
  entryPoints: [fileURLToPath(new URL('src/ui.js', dir))],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['chrome109', 'safari16', 'firefox110'],
  write: false,
});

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

const script = outputFiles[0].text.replaceAll('</script', '<\\/script');
const css = await read('src/style.css');
const html = (await read('src/index.html'))
  .replace('<meta charset="utf-8">\n', (start) => start + notices)
  .replace('/* STYLE */', () => css)
  .replace('/* SCRIPT */', () => script);

await mkdir(new URL('dist/', dir), { recursive: true });
await writeFile(new URL('dist/paper-snowflake-studio.html', dir), html);
console.log(`Built dist/paper-snowflake-studio.html (${Math.round(html.length / 1024)} kB)`);

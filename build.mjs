// Bundles src/ into one HTML file that opens by double-click, with no server.
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const dir = new URL('.', import.meta.url);
const read = (path) => readFile(new URL(path, dir), 'utf8');

const { outputFiles } = await build({
  entryPoints: [new URL('src/ui.js', dir).pathname],
  bundle: true,
  minify: true,
  format: 'iife',
  target: ['chrome109', 'safari16', 'firefox110'],
  banner: { js: '/*! Includes clipper-lib 6.4.2, copyright Angus Johnson 2010-2017, Boost Software License 1.0 */' },
  write: false,
});

const script = outputFiles[0].text.replaceAll('</script', '<\\/script');
const css = await read('src/style.css');
const html = (await read('src/index.html'))
  .replace('/* STYLE */', () => css)
  .replace('/* SCRIPT */', () => script);

await mkdir(new URL('dist/', dir), { recursive: true });
await writeFile(new URL('dist/paper-snowflake-studio.html', dir), html);
console.log(`Built dist/paper-snowflake-studio.html (${Math.round(html.length / 1024)} kB)`);

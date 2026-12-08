// Bundles js/*.js into index.html so the page works when opened directly from disk (file://).
// three.js stays external: it is loaded from the CDN through the import map in the page.
import { build } from 'esbuild';
import { readFileSync, writeFileSync } from 'node:fs';

const out = await build({
  entryPoints: ['js/main.js'], bundle: true, write: false, format: 'esm', minify: true, target: 'es2022',
  external: ['three', 'three/addons/*'],
});
const code = out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = readFileSync('index.src.html', 'utf8').replace('/*__BUNDLE__*/', () => code);
writeFileSync('index.html', html);
console.log(`index.html written (${(html.length / 1024).toFixed(0)} KB)`);

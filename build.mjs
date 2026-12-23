// Bundles src/main.js (with three.js). Usage:
//   node build.mjs            one self-contained index.html, for the website and for double-clicking
//   node build.mjs --android  the same game with its art as separate files, into the Android app's assets
import { build } from 'esbuild';
import { readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';

const android = process.argv.includes('--android');
const OUT = 'android/app/src/main/assets/www';
const loader = android ? 'file' : 'dataurl';   // a 27 MB page of embedded art is slow to parse on phones and tablets
if (android) { rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true }); }

const out = await build({
  entryPoints: { app: 'src/main.js' },
  bundle: true,
  format: 'iife',
  minify: true,
  write: android,
  outdir: OUT,
  assetNames: 'art/[name]-[hash]',
  target: 'es2022',
  loader: { '.jpg': loader, '.hdr': loader, '.glb': loader },
});
const script = android ? '<script src="app.js"></script>'
  : `<script>${out.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script>`;
const html = readFileSync('src/template.html', 'utf8').replace('<!--SCRIPT-->', () => script);
const file = android ? `${OUT}/index.html` : 'index.html';
writeFileSync(file, html);
console.log(`${file} written (${(html.length / 1024).toFixed(0)} KB)`);

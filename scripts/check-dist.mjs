// Static deploy check: verify the production build output is complete and servable.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dist = 'dist';
const fail = (msg) => { console.error('deploy check FAILED: ' + msg); process.exit(1); };

let html;
try { html = readFileSync(join(dist, 'index.html'), 'utf8'); }
catch { fail('dist/index.html missing — run npm run build first'); }

if (!html.includes('<div id="app">')) fail('index.html missing #app mount point');
const assetRefs = [...html.matchAll(/(?:src|href)="(\/?[^"]+\.(?:js|css))"/g)].map(m => m[1]);
if (assetRefs.length === 0) fail('index.html references no built assets');
for (const ref of assetRefs) {
  const p = join(dist, ref.replace(/^\//, ''));
  try { if (statSync(p).size === 0) fail('empty asset ' + ref); }
  catch { fail('referenced asset missing: ' + ref); }
}
const assets = readdirSync(join(dist, 'assets'));
if (!assets.some(f => f.endsWith('.js'))) fail('no JS bundle in dist/assets');
if (!assets.some(f => f.endsWith('.css'))) fail('no CSS bundle in dist/assets');
console.log('deploy check OK: index.html +', assetRefs.length, 'asset refs,', assets.length, 'files in dist/assets');

// Copies the website into www/ for the iPhone app. Everything the app needs ships inside it,
// including the 3D truck code, so the app doesn't load the website.
import { rmSync, mkdirSync, cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
const out = 'www';
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const f of ['index.html', 'truck3d.js', 'vendor', 'terms.html', 'privacy.html', 'support.html', 'icon.png', 'icon-192.png', 'apple-touch-icon.png', 'poster.jpg', 'fonts']) {
  if (!existsSync(f)) { console.error('Missing ' + f); process.exit(1); }
  cpSync(f, `${out}/${f}`, { recursive: true });
}
// three.js from node_modules instead of the CDN
const T = 'node_modules/three';
if (!existsSync(T)) { console.error('Run npm install first'); process.exit(1); }
mkdirSync(`${out}/vendor/three/build`, { recursive: true });
cpSync(`${T}/build/three.module.js`, `${out}/vendor/three/build/three.module.js`);
for (const d of ['geometries', 'postprocessing', 'shaders']) cpSync(`${T}/examples/jsm/${d}`, `${out}/vendor/three/jsm/${d}`, { recursive: true });
let html = readFileSync(`${out}/index.html`, 'utf8');
const cdn = /<script type="importmap">[\s\S]*?<\/script>/;
if (!cdn.test(html)) { console.error('importmap not found in index.html'); process.exit(1); }
html = html.replace(cdn, '<script type="importmap">{"imports":{"three":"./vendor/three/build/three.module.js","three/addons/":"./vendor/three/jsm/"}}</script>');
writeFileSync(`${out}/index.html`, html);
console.log('OK: www/ is ready for the iPhone app');

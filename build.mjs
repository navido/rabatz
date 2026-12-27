// Bundles everything into dist/. dist/index.html works alone, the other files make it an offline app.
//   node build.mjs           build
//   node build.mjs --serve   build and serve on http://localhost:8080 (also for a phone in the same network)
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = fileURLToPath(new URL('.', import.meta.url));
const out = join(root, process.env.OUT || 'dist'); // another folder allows two builds at the same time

const { version: release } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const sounds = join(root, 'src/audio/samples');
const samples = Object.fromEntries(readdirSync(sounds).filter((f) => f.endsWith('.mp3')).sort().map((f) => [f.slice(0, -4), readFileSync(join(sounds, f)).toString('base64')]));
const result = await build({
  define: {
    __VERSION__: JSON.stringify(release.replace(/\.0$/, '')), // 2.1.0 is shown as 2.1
    __SAMPLES__: JSON.stringify(samples), // src/audio/samples.js
  },
  entryPoints: [join(root, 'src/main.js')],
  bundle: true, minify: true, write: false, format: 'iife', target: ['safari14'], legalComments: 'none',
});
const js = result.outputFiles[0].text.replaceAll('</script', '<\\/script');
const page = readFileSync(join(root, 'static/index.html'), 'utf8').replace('/*bundle*/', () => js);
const pwa = `<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-180.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Rabatz">
<meta name="theme-color" content="#0a0816">`;

const about = '<meta name="claude:search" content="Rabatz is a brutal arcade sports game for adults: illegal clone handball at night on a neon rooftop. The player runs, passes, rams and throws with touch, keyboard or controller against the computer. Dark cyberpunk look with acid green and magenta crews, blood, electric walls and rain. Arena sports, future sports, 3D browser game.">';
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
const html = page.replace('<!--pwa-->', pwa);
const version = createHash('sha1').update(html).digest('hex').slice(0, 10);
writeFileSync(join(out, 'index.html'), html);
writeFileSync(join(out, 'single.html'), page.replace('<!--pwa-->', about)); // one file without companions, for sharing
writeFileSync(join(out, 'sw.js'), readFileSync(join(root, 'static/sw.js'), 'utf8').replace('@@VERSION@@', version));
for (const f of ['manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png']) cpSync(join(root, 'static', f), join(out, f));
console.log(`dist/index.html ${(html.length / 1024).toFixed(0)} KB, version ${version}`);

if (process.argv.includes('--serve')) {
  const port = Number(process.env.PORT) || 8080;
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
  createServer((req, res) => {
    const path = normalize(new URL(req.url, 'http://x').pathname).replace(/^\/$/, '/index.html');
    try {
      const body = readFileSync(join(out, path));
      res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      res.end(body);
    } catch { res.writeHead(404); res.end('not found'); }
  }).listen(port, () => console.log(`http://localhost:${port}`));
}

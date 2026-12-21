import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const RUNTIME_FILES = [
  'index.html',
  'app.css',
  'app.js',
  'i18n.js',
  'fx.js',
  'manifest.json',
  'icon.svg',
  'icon-192.png',
  'icon-512.png',
  'apple-touch-icon.png'
];

rmSync(distDir, { recursive: true, force: true });
mkdirSync(distDir, { recursive: true });

for (const file of RUNTIME_FILES) {
  const src = path.join(rootDir, file);
  if (!existsSync(src)) {
    throw new Error(`Missing required runtime file: ${file}`);
  }
  cpSync(src, path.join(distDir, file));
}

const fontsDir = path.join(rootDir, 'fonts');
const hasLocalFonts = existsSync(path.join(fontsDir, 'fonts.css'));
if (hasLocalFonts) {
  cpSync(fontsDir, path.join(distDir, 'fonts'), { recursive: true });
}

const mediaDir = path.join(rootDir, 'media');
const hasMedia = existsSync(mediaDir);
if (hasMedia) {
  cpSync(mediaDir, path.join(distDir, 'media'), { recursive: true });
}

await esbuild.build({
  entryPoints: [path.join(rootDir, 'src', 'native-bridge.js')],
  outfile: path.join(distDir, 'native-bridge.js'),
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  minify: true
});

let html = readFileSync(path.join(distDir, 'index.html'), 'utf8');

// Strip Telegram WebApp SDK so native WebView doesn't stall offline.
html = html.replace(/<script\s+src="https:\/\/telegram\.org\/js\/telegram-web-app\.js"><\/script>\s*/i, '');

// Replace remote Google Fonts links with local bundled fonts when available.
if (hasLocalFonts) {
  html = html.replace(/<link\s+rel="preconnect"\s+href="https:\/\/fonts\.googleapis\.com">\s*/i, '');
  html = html.replace(/<link\s+rel="preconnect"\s+href="https:\/\/fonts\.gstatic\.com"\s+crossorigin>\s*/i, '');
  html = html.replace(
    /<link\s+href="https:\/\/fonts\.googleapis\.com\/css2\?[^"]+"\s+rel="stylesheet">/i,
    '<link rel="stylesheet" href="./fonts/fonts.css">'
  );
}

// Inject native bridge before app.js so window.DUOZY_NATIVE is ready at startup.
const appScriptRe = /(<script\s+src="\.\/app\.js(?:\?[^"]*)?"><\/script>)/i;
if (!appScriptRe.test(html)) {
  throw new Error('Could not find app.js script tag in index.html');
}
html = html.replace(appScriptRe, '<script src="./native-bridge.js"></script>\n$1');

writeFileSync(path.join(distDir, 'index.html'), html, 'utf8');
console.log(`Built dist/ successfully (local fonts: ${hasLocalFonts ? 'yes' : 'no'})`);

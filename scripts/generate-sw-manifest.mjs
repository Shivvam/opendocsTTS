#!/usr/bin/env node
/**
 * Generates out/sw-manifest.json after `next build` so the service worker and
 * the "Prepare for offline use" button can cache the exact static JS, CSS,
 * harfbuzz.wasm, Devanagari fonts, and tinyasr WASM assets with zero guessing.
 */
import fs from 'node:fs';
import path from 'node:path';

const outDir = path.join(process.cwd(), 'out');
if (!fs.existsSync(outDir)) {
  console.error('Missing out/ directory. Run `next build` first.');
  process.exit(1);
}

function walk(dir, base = dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walk(full, base));
    } else {
      const rel = '/' + path.relative(base, full).replace(/\\/g, '/');
      results.push({ url: rel, bytes: fs.statSync(full).size });
    }
  }
  return results;
}

const nextStatic = walk(path.join(outDir, '_next/static'), outDir);
const wasmFiles = walk(path.join(outDir, 'wasm'), outDir).filter((f) => f.url.endsWith('.wasm'));
const publicFonts = walk(path.join(outDir, 'fonts'), outDir).filter((f) =>
  /\.(ttf|otf|woff2)$/i.test(f.url),
);

const appShell = [
  '/',
  '/help/',
  '/faq/',
  '/compare/',
  '/about/',
  '/download/',
  '/privacy/',
  '/licenses/',
  '/guides/getting-started/',
  '/guides/voice-commands/',
  '/guides/languages/',
  '/guides/offline-setup/',
  '/favicon.ico',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/manifest.webmanifest',
  '/audio/pcm-processor.js',
];

const editorAssets = nextStatic
  .filter((f) => /\.(js|css|wasm)$/i.test(f.url))
  .map((f) => f.url)
  .sort();

const packagedFonts = nextStatic
  .filter((f) => /\.(ttf|otf|woff2)$/i.test(f.url))
  .map((f) => f.url)
  .sort();

const offlineFonts = publicFonts.map((f) => f.url).sort();
const wasm = wasmFiles.map((f) => f.url).sort();

const sumBytes = (urls) =>
  urls.reduce((total, url) => {
    const filePath = path.join(outDir, url === '/' ? 'index.html' : url.endsWith('/') ? `${url}index.html` : url);
    return total + (fs.existsSync(filePath) ? fs.statSync(filePath).size : 0);
  }, 0);

const manifest = {
  generatedAt: new Date().toISOString(),
  appShell,
  editorAssets,
  offlineFonts,
  packagedFonts,
  wasm,
  sizes: {
    appShellBytes: sumBytes(appShell),
    editorAssetsBytes: sumBytes(editorAssets),
    offlineFontsBytes: sumBytes(offlineFonts),
    packagedFontsBytes: sumBytes(packagedFonts),
    wasmBytes: sumBytes(wasm),
  },
};

const outPath = path.join(outDir, 'sw-manifest.json');
fs.writeFileSync(outPath, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(
  `Generated out/sw-manifest.json (shell ${(manifest.sizes.appShellBytes / 1024).toFixed(0)} KB, ` +
    `editor ${(manifest.sizes.editorAssetsBytes / 1024 / 1024).toFixed(2)} MB, ` +
    `fonts ${(manifest.sizes.packagedFontsBytes / 1024 / 1024).toFixed(2)} MB, ` +
    `wasm ${(manifest.sizes.wasmBytes / 1024 / 1024).toFixed(2)} MB).`,
);

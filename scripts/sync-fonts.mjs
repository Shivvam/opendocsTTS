#!/usr/bin/env node
/**
 * Mirrors open-licensed fonts from @docx-editor.dev/fonts into public/fonts/
 * so the static Next.js build serves every font from the same origin with
 * zero Google Fonts or external CDN requests (spec §4.1 E7).
 */
import fs from 'node:fs';
import path from 'node:path';

const srcDir = path.join(process.cwd(), 'node_modules/@docx-editor.dev/fonts/assets');
const outDir = path.join(process.cwd(), 'public/fonts');

if (!fs.existsSync(srcDir)) {
  console.error('Missing @docx-editor.dev/fonts/assets. Run `npm install` first.');
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
let count = 0;
let bytes = 0;

for (const entry of fs.readdirSync(srcDir)) {
  if (!/\.(ttf|otf)$/i.test(entry)) continue;
  const from = path.join(srcDir, entry);
  const to = path.join(outDir, entry);
  fs.copyFileSync(from, to);
  bytes += fs.statSync(to).size;
  count++;
}

console.log(`Synced ${count} font files (${(bytes / 1024 / 1024).toFixed(2)} MB) to public/fonts/.`);

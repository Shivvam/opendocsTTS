#!/usr/bin/env node
/**
 * Ensures self-hosted Devanagari fallback fonts exist in public/fonts/ and
 * removes stale mirrored copies of @docx-editor.dev/fonts files.
 *
 * The 29 @docx-editor.dev/fonts assets (~10.1 MB) are already emitted by
 * Next.js/webpack into /_next/static/media/<name>.<hash>.<ext> with immutable
 * content hashes. Mirroring them into public/fonts/ doubled the build size
 * (+10.1 MB) and broke hash-based immutable caching.
 */
import fs from 'node:fs';
import path from 'node:path';

const REQUIRED_PUBLIC_FONTS = new Set([
  'NotoSansDevanagari-Regular.ttf',
  'NotoSansDevanagari-Bold.ttf',
]);

const outDir = path.join(process.cwd(), 'public/fonts');
const pkgFontsDir = path.join(process.cwd(), 'node_modules/@docx-editor.dev/fonts/assets');

fs.mkdirSync(outDir, { recursive: true });

// Prune exact duplicates mirrored from @docx-editor.dev/fonts in older builds.
const pkgFiles = fs.existsSync(pkgFontsDir)
  ? new Set(fs.readdirSync(pkgFontsDir).filter((f) => /\.(ttf|otf)$/i.test(f)))
  : new Set();

let removed = 0;
let reclaimedBytes = 0;
for (const entry of fs.readdirSync(outDir)) {
  if (REQUIRED_PUBLIC_FONTS.has(entry)) continue;
  if (pkgFiles.has(entry)) {
    const target = path.join(outDir, entry);
    reclaimedBytes += fs.statSync(target).size;
    fs.unlinkSync(target);
    removed++;
  }
}

const missing = [...REQUIRED_PUBLIC_FONTS].filter(
  (file) => !fs.existsSync(path.join(outDir, file)),
);
if (missing.length > 0) {
  console.error(`Missing required offline fonts in public/fonts/: ${missing.join(', ')}`);
  process.exit(1);
}

const keptBytes = [...REQUIRED_PUBLIC_FONTS].reduce(
  (sum, file) => sum + fs.statSync(path.join(outDir, file)).size,
  0,
);

if (removed > 0) {
  console.log(
    `Removed ${removed} duplicated font copies (${(reclaimedBytes / 1024 / 1024).toFixed(2)} MB reclaimed); kept ${REQUIRED_PUBLIC_FONTS.size} Devanagari fonts (${(keptBytes / 1024).toFixed(0)} KB).`,
  );
} else {
  console.log(
    `Verified ${REQUIRED_PUBLIC_FONTS.size} Devanagari fonts in public/fonts/ (${(keptBytes / 1024).toFixed(0)} KB). @docx-editor.dev/fonts served directly from /_next/static/media/.`,
  );
}

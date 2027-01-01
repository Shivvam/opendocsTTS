#!/usr/bin/env node
/**
 * Ensures out/llms.txt and out/llms-full.txt match the resolved build-time
 * SITE_URL (NEXT_PUBLIC_SITE_URL / VERCEL_PROJECT_PRODUCTION_URL / VERCEL_URL)
 * without modifying tracked files inside public/.
 */
import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_ORIGIN = 'https://opendoctts.app';

function resolveSiteUrl() {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');

  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) return `https://${vercelProd.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;

  const vercelPreview = process.env.VERCEL_URL?.trim();
  if (vercelPreview) return `https://${vercelPreview.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;

  return DEFAULT_ORIGIN;
}

const outDir = path.join(process.cwd(), 'out');
if (!fs.existsSync(outDir)) {
  console.error('Missing out/ directory. Run `next build` first.');
  process.exit(1);
}

const siteUrl = resolveSiteUrl();
for (const filename of ['llms.txt', 'llms-full.txt']) {
  const target = path.join(outDir, filename);
  if (!fs.existsSync(target)) continue;
  const content = fs.readFileSync(target, 'utf8');
  if (siteUrl !== DEFAULT_ORIGIN) {
    const updated = content.replaceAll(DEFAULT_ORIGIN, siteUrl);
    fs.writeFileSync(target, updated);
  }
}
console.log(`Aligned out/llms.txt & out/llms-full.txt with origin ${siteUrl}`);

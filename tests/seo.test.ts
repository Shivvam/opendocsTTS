import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

function findAppPageRoutes(dir: string, base = dir): string[] {
  const routes: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      routes.push(...findAppPageRoutes(full, base));
    } else if (entry.name === 'page.tsx') {
      const rel = path.relative(base, path.dirname(full)).replace(/\\/g, '/');
      routes.push(rel ? `/${rel}/` : '/');
    }
  }
  return routes.sort();
}

test('all App Router page routes are registered in seo.ts SITE_ROUTES, sw.js, generate-sw-manifest.mjs, llms.txt, and llms-full.txt', () => {
  const routes = findAppPageRoutes(path.join(ROOT, 'src/app'));
  assert.ok(routes.length >= 12, `Expected >= 12 page routes, found ${routes.length}`);

  const seoSrc = fs.readFileSync(path.join(ROOT, 'src/lib/seo.ts'), 'utf8');
  const swSrc = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8');
  const swGenSrc = fs.readFileSync(path.join(ROOT, 'scripts/generate-sw-manifest.mjs'), 'utf8');
  const llms = fs.readFileSync(path.join(ROOT, 'public/llms.txt'), 'utf8');
  const llmsFull = fs.readFileSync(path.join(ROOT, 'public/llms-full.txt'), 'utf8');

  for (const route of routes) {
    assert.ok(seoSrc.includes(`path: '${route}'`), `seo.ts missing route ${route}`);
    assert.ok(swSrc.includes(`'${route}'`), `public/sw.js missing route ${route}`);
    assert.ok(swGenSrc.includes(`'${route}'`), `generate-sw-manifest.mjs missing route ${route}`);
    assert.ok(llms.includes(route), `public/llms.txt missing route ${route}`);
    assert.ok(llmsFull.includes(route), `public/llms-full.txt missing route ${route}`);
  }
});

test('Open Graph image exists and is a valid PNG', () => {
  const ogPath = path.join(ROOT, 'public/og-image.png');
  assert.ok(fs.existsSync(ogPath), 'public/og-image.png must exist');
  const bytes = fs.readFileSync(ogPath);
  assert.ok(bytes.byteLength > 10_000, 'og-image.png unexpectedly small');
  // PNG magic bytes: 89 50 4E 47 0D 0A 1A 0A
  assert.deepEqual([...bytes.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  // Read IHDR width & height (big-endian uint32 at offsets 16 and 20)
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  assert.equal(view.getUint32(16, false), 1200, 'og-image.png width must be 1200');
  assert.equal(view.getUint32(20, false), 630, 'og-image.png height must be 630');
});

test('llms.txt follows llmstxt.org format and stays aligned with manifest.json', () => {
  const llms = fs.readFileSync(path.join(ROOT, 'public/llms.txt'), 'utf8');
  const llmsFull = fs.readFileSync(path.join(ROOT, 'public/llms-full.txt'), 'utf8');
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/models/manifest.json'), 'utf8'));

  assert.match(llms, /^# OpenDocTTS/m);
  assert.match(llms, /^> /m);
  assert.ok(llms.includes('/llms-full.txt'));
  assert.ok(llms.includes('/sitemap.xml'));
  assert.ok(llms.includes('/robots.txt'));

  for (const pack of manifest.packs) {
    assert.ok(llmsFull.includes(pack.id), `llms-full.txt missing pack ${pack.id}`);
  }
  for (const comp of manifest.requiredComponents) {
    assert.ok(llmsFull.includes(comp.id), `llms-full.txt missing required component ${comp.id}`);
  }
});

test('robots.ts allows AI retrieval bots and references sitemap', () => {
  const robotsSrc = fs.readFileSync(path.join(ROOT, 'src/app/robots.ts'), 'utf8');
  for (const bot of ['OAI-SearchBot', 'GPTBot', 'ClaudeBot', 'Google-Extended', 'PerplexityBot']) {
    assert.ok(robotsSrc.includes(bot), `robots.ts should explicitly allow ${bot}`);
  }
  assert.ok(robotsSrc.includes('sitemap.xml'), 'robots.ts must reference sitemap.xml');
});

test('public/manifest.webmanifest includes rich PWA metadata and shortcuts', () => {
  const webmanifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/manifest.webmanifest'), 'utf8'));
  assert.equal(webmanifest.display, 'standalone');
  assert.ok(Array.isArray(webmanifest.categories) && webmanifest.categories.length > 0);
  assert.ok(Array.isArray(webmanifest.shortcuts) && webmanifest.shortcuts.length >= 2);
  assert.ok(Array.isArray(webmanifest.icons) && webmanifest.icons.length >= 2);
});

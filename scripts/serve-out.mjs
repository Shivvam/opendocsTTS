#!/usr/bin/env node
/**
 * Self-serve static server for `out/` with COOP/COEP + CSP headers matching vercel.json.
 * Usage: node scripts/serve-out.mjs [port]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const port = Number(process.argv[2] || process.env.PORT || 3000);
const outDir = path.join(process.cwd(), 'out');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff2': 'font/woff2',
  '.gz': 'application/octet-stream',
};

const HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()',
  'Content-Security-Policy':
    "default-src 'self'; connect-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; worker-src 'self' blob:; font-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
};

if (!fs.existsSync(outDir)) {
  console.error('Missing out/ directory. Run `npm run build` first.');
  process.exit(1);
}

http
  .createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', `http://localhost:${port}`);
    const resolvedOut = path.resolve(outDir);
    let filePath = path.resolve(resolvedOut, '.' + decodeURIComponent(reqUrl.pathname));

    // Prevent directory traversal outside out/ (including sibling prefix bypass).
    if (filePath !== resolvedOut && !filePath.startsWith(resolvedOut + path.sep)) {
      res.writeHead(403, HEADERS);
      res.end('Forbidden');
      return;
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, 'index.html');
    } else if (!fs.existsSync(filePath) && fs.existsSync(`${filePath}.html`)) {
      filePath = `${filePath}.html`;
    }

    if (!fs.existsSync(filePath)) {
      res.writeHead(404, HEADERS);
      res.end('Not found');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const extra =
      (reqUrl.pathname.startsWith('/models/') && reqUrl.pathname.endsWith('.gz')) ||
      reqUrl.pathname.startsWith('/wasm/')
        ? { 'Cache-Control': 'public, max-age=31536000, immutable' }
        : reqUrl.pathname === '/sw.js' || reqUrl.pathname === '/models/manifest.json'
          ? { 'Cache-Control': 'no-cache' }
          : {};

    res.writeHead(200, {
      ...HEADERS,
      ...extra,
      'Content-Type': MIME[ext] || 'application/octet-stream',
    });
    fs.createReadStream(filePath).pipe(res);
  })
  .listen(port, () => {
    console.log(`Serving out/ at http://localhost:${port} with COOP/COEP + CSP headers`);
  });

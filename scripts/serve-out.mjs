#!/usr/bin/env node
/**
 * Self-serve static server for `out/` with COOP/COEP + CSP headers matching vercel.json,
 * plus gzip compression, ETag / 304 revalidation, and immutable cache headers.
 * Usage: node scripts/serve-out.mjs [port]
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const port = Number(process.argv[2] || process.env.PORT || 3000);
const outDir = path.join(process.cwd(), 'out');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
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

const COMPRESSIBLE = new Set([
  '.html',
  '.js',
  '.mjs',
  '.css',
  '.json',
  '.xml',
  '.txt',
  '.webmanifest',
  '.wasm',
  '.svg',
  '.ttf',
  '.otf',
]);

const HEADERS = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'Permissions-Policy': 'microphone=(self), camera=(), geolocation=()',
  'Content-Security-Policy':
    "default-src 'self'; connect-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; worker-src 'self' blob:; font-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
};

function cacheControlFor(pathname, ext) {
  if (
    (pathname.startsWith('/models/') && pathname.endsWith('.gz')) ||
    pathname.startsWith('/wasm/') ||
    pathname.startsWith('/_next/static/') ||
    pathname.startsWith('/fonts/')
  ) {
    return 'public, max-age=31536000, immutable';
  }
  if (
    pathname === '/sw.js' ||
    pathname === '/sw-manifest.json' ||
    pathname === '/models/manifest.json' ||
    pathname === '/robots.txt' ||
    pathname === '/sitemap.xml' ||
    pathname === '/llms.txt' ||
    pathname === '/llms-full.txt' ||
    ext === '.html'
  ) {
    return 'no-cache';
  }
  return 'public, max-age=3600';
}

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

    const stat = fs.statSync(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const etag = `W/"${stat.size.toString(16)}-${Math.floor(stat.mtimeMs).toString(16)}"`;
    const cacheControl = cacheControlFor(reqUrl.pathname, ext);

    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, {
        ...HEADERS,
        ETag: etag,
        'Cache-Control': cacheControl,
      });
      res.end();
      return;
    }

    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    const shouldGzip =
      stat.size >= 1024 && COMPRESSIBLE.has(ext) && /\bgzip\b/i.test(acceptEncoding);

    const responseHeaders = {
      ...HEADERS,
      ETag: etag,
      'Cache-Control': cacheControl,
      'Content-Type': MIME[ext] || 'application/octet-stream',
    };

    if (shouldGzip) {
      responseHeaders['Content-Encoding'] = 'gzip';
      responseHeaders['Vary'] = 'Accept-Encoding';
      res.writeHead(200, responseHeaders);
      fs.createReadStream(filePath).pipe(zlib.createGzip({ level: 6 })).pipe(res);
      return;
    }

    responseHeaders['Content-Length'] = String(stat.size);
    res.writeHead(200, responseHeaders);
    fs.createReadStream(filePath).pipe(res);
  })
  .listen(port, () => {
    console.log(
      `Serving out/ at http://localhost:${port} (COOP/COEP, CSP, gzip, ETag, immutable caching)`,
    );
  });

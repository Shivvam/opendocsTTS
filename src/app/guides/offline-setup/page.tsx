import Link from 'next/link';
import { AppFooter } from '../../../components/AppFooter';
import { AppHeader } from '../../../components/AppHeader';
import { Breadcrumbs } from '../../../components/Breadcrumbs';
import { JsonLd } from '../../../components/JsonLd';
import {
  buildBreadcrumbLd,
  buildHowToLd,
  buildPageMetadata,
  buildTechArticleLd,
  SITE_REPO_URL,
} from '../../../lib/seo';

const title = 'Offline Setup, Self-Hosting & Troubleshooting — OpenDocTTS';
const description =
  'Run OpenDocTTS completely offline as a PWA, Tauri 2 desktop app, or self-hosted static bundle. Includes required COOP/COEP/CSP headers, model sync commands, and troubleshooting tips.';

export const metadata = buildPageMetadata({
  title,
  description,
  path: '/guides/offline-setup/',
  type: 'article',
});

const STEPS = [
  {
    name: 'Clone and install dependencies',
    text: 'Requires Node.js 20 or newer. Clone the repository and run npm install.',
  },
  {
    name: 'Sync speech models and WebAssembly runtimes',
    text: 'Run npm run sync:models for the default en-es-it-pt pack, or node scripts/sync-tinyasr.mjs --all to download all three language packs plus Silero VAD and tinypar.',
  },
  {
    name: 'Build the static export',
    text: 'Run npm run build. Optionally set NEXT_PUBLIC_SITE_URL to your hosting origin so canonicals, Open Graph tags, sitemap.xml, robots.txt, and llms.txt match your domain.',
  },
  {
    name: 'Serve out/ with isolation and security headers',
    text: 'Run npm run serve for local hosting at http://localhost:3000 with COOP, COEP, CSP, gzip, and immutable caching — or configure your own Nginx, Caddy, Docker, or Vercel host.',
  },
  {
    name: 'Pre-cache the app for zero-internet use',
    text: 'Open /download once while online and click "Cache everything for offline use" (optionally check all 29 document fonts), then download your speech pack in the mic dialog.',
  },
];

export default function OfflineSetupPage() {
  const breadcrumbs = [
    { name: 'Home', path: '/' },
    { name: 'Help', path: '/help/' },
    { name: 'Offline Setup', path: '/guides/offline-setup/' },
  ];

  return (
    <>
      <JsonLd
        data={[
          buildHowToLd({
            name: 'How to self-host OpenDocTTS completely offline',
            description,
            path: '/guides/offline-setup/',
            steps: STEPS,
          }),
          buildTechArticleLd({ title, description, path: '/guides/offline-setup/' }),
          buildBreadcrumbLd(breadcrumbs),
        ]}
      />
      <AppHeader />
      <main className="content-page">
        <Breadcrumbs items={breadcrumbs} />
        <h1>Offline Setup, Self-Hosting &amp; Troubleshooting</h1>
        <p className="tldr-box">
          OpenDocTTS is a pure static bundle (<code>out/</code>) with zero backend, zero database,
          and zero API keys. Run it offline in a browser/PWA, as a native Tauri 2 desktop app, or on
          your own intranet.
        </p>

        <section className="card">
          <h2>Self-Host in 4 Commands</h2>
          <pre className="code-block">
            <code>{`git clone ${SITE_REPO_URL}.git
cd opendocsTTS
npm install
node scripts/sync-tinyasr.mjs --all
npm run build
npm run serve   # http://localhost:3000 (COOP/COEP + CSP included)`}</code>
          </pre>
          <p className="guide-note">
            To bind canonical URLs, JSON-LD, Open Graph URLs, <code>sitemap.xml</code>,{' '}
            <code>robots.txt</code>, and <code>llms.txt</code> to a custom domain during build:
          </p>
          <pre className="code-block">
            <code>{`NEXT_PUBLIC_SITE_URL=https://your-domain.example npm run build`}</code>
          </pre>
        </section>

        <section className="card">
          <h2>Required HTTP Headers for Static Hosts (Nginx / Caddy / Docker)</h2>
          <p>
            Configure these response headers to enable multi-threaded WebAssembly (
            <code>SharedArrayBuffer</code>) and strict privacy isolation:
          </p>
          <pre className="code-block">
            <code>{`Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
Referrer-Policy: no-referrer
X-Content-Type-Options: nosniff
Permissions-Policy: microphone=(self), camera=(), geolocation=()
Content-Security-Policy: default-src 'self'; connect-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; worker-src 'self' blob:; font-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`}</code>
          </pre>
          <p className="guide-note">
            Set <code>Cache-Control: no-cache</code> on <code>/sw.js</code>,{' '}
            <code>/sw-manifest.json</code>, and <code>/models/manifest.json</code>; set{' '}
            <code>public, max-age=31536000, immutable</code> on <code>/models/*.gz</code>,{' '}
            <code>/wasm/*.wasm</code>, <code>/fonts/*</code>, and <code>/_next/static/*</code>.
          </p>
        </section>

        <section className="card">
          <h2>Troubleshooting Common Issues</h2>
          <table>
            <thead>
              <tr>
                <th>Symptom</th>
                <th>Cause &amp; Fix</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Microphone access blocked</strong></td>
                <td>
                  Browsers require <code>HTTPS</code> or <code>http://localhost</code> for
                  microphone capture. Check site permissions and ensure no other app holds the mic
                  exclusively.
                </td>
              </tr>
              <tr>
                <td><strong>Dictation unavailable over LAN HTTP</strong></td>
                <td>
                  Plain HTTP IP origins (not <code>localhost</code>) disable{' '}
                  <code>crypto.subtle</code>, <code>AudioWorklet</code>, and service workers. Serve
                  over HTTPS (e.g. Caddy/Tailscale/mkcert) or use the desktop app.
                </td>
              </tr>
              <tr>
                <td><strong>&ldquo;Speech model files aren&apos;t bundled yet&rdquo;</strong></td>
                <td>
                  Run <code>npm run sync:models</code> (or <code>--all</code>) before{' '}
                  <code>npm run build</code> so <code>public/models/*.gz</code> and{' '}
                  <code>public/wasm/*.wasm</code> exist.
                </td>
              </tr>
              <tr>
                <td><strong>Single-threaded mode on Safari</strong></td>
                <td>
                  Expected behavior — OpenDocTTS automatically selects single-threaded WASM fallback
                  on Safari 16.4+ and hosts without COOP/COEP headers.
                </td>
              </tr>
              <tr>
                <td><strong>Offline cache not updating</strong></td>
                <td>
                  Open <code>/download</code> and click <em>Refresh offline cache</em>, or check
                  Settings to manage cached models. Production builds enable the service worker;{' '}
                  <code>npm run dev</code> does not.
                </td>
              </tr>
              <tr>
                <td><strong>Private browsing storage errors</strong></td>
                <td>
                  Some private windows restrict OPFS or Cache API quotas. OpenDocTTS falls back
                  gracefully where supported; use a regular window for persistent offline caching.
                </td>
              </tr>
            </tbody>
          </table>
        </section>

        <div className="inline-cta-row">
          <Link href="/download/" className="btn btn-primary landing-action-btn" style={{ textDecoration: 'none' }}>
            Download &amp; Install Hub
          </Link>
          <Link href="/guides/languages/" className="btn landing-action-btn" style={{ textDecoration: 'none' }}>
            Languages &amp; Models
          </Link>
          <Link href="/privacy/" className="btn landing-action-btn" style={{ textDecoration: 'none' }}>
            Privacy Details
          </Link>
        </div>
      </main>
      <AppFooter />
    </>
  );
}

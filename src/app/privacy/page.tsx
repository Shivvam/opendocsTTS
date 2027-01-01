import Link from 'next/link';
import { AppFooter } from '../../components/AppFooter';
import { AppHeader } from '../../components/AppHeader';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { JsonLd } from '../../components/JsonLd';
import {
  buildBreadcrumbLd,
  buildPageMetadata,
  buildTechArticleLd,
} from '../../lib/seo';

const title = 'Privacy & Local Storage — OpenDocTTS';
const description =
  'Verify how OpenDocTTS protects your privacy: RAM-only microphone audio, IndexedDB local documents, OPFS speech models with SHA-256 checks, strict CSP (connect-src self), COOP/COEP, and zero analytics.';

export const metadata = buildPageMetadata({
  title,
  description,
  path: '/privacy/',
  type: 'article',
});

export default function PrivacyPage() {
  const breadcrumbs = [
    { name: 'Home', path: '/' },
    { name: 'Privacy', path: '/privacy/' },
  ];

  return (
    <>
      <JsonLd
        data={[
          buildTechArticleLd({ title, description, path: '/privacy/' }),
          buildBreadcrumbLd(breadcrumbs),
        ]}
      />
      <AppHeader />
      <main className="content-page">
        <Breadcrumbs items={breadcrumbs} />
        <h1>Privacy &amp; Local Storage</h1>
        <p className="tldr-box">
          OpenDocTTS runs completely on your device. There are <strong>no accounts</strong>,{' '}
          <strong>no analytics</strong>, <strong>no telemetry</strong>,{' '}
          <strong>no crash reporters</strong>, and <strong>no third-party scripts</strong>. Document
          text and microphone audio never leave your browser.
        </p>

        <div className="card">
          <h2>What is stored and where</h2>
          <table>
            <thead>
              <tr>
                <th>Data</th>
                <th>Location</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Documents &amp; last 10 autosaves</td>
                <td>IndexedDB</td>
                <td>Autosaves 2s after edits and on blur. Clearing site data deletes them.</td>
              </tr>
              <tr>
                <td>Settings, vocabulary, snippets</td>
                <td>IndexedDB</td>
                <td>Included in &ldquo;Export everything (JSON)&rdquo;.</td>
              </tr>
              <tr>
                <td>Speech models</td>
                <td>OPFS (Cache API fallback)</td>
                <td>Verified against SHA-256 checksums (decompressed bytes) before use.</td>
              </tr>
              <tr>
                <td>Audio recordings</td>
                <td>Not stored</td>
                <td>Kept only in RAM while dictating and discarded immediately on stop.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="card">
          <h2>Security Headers &amp; File Safety</h2>
          <table>
            <thead>
              <tr>
                <th>Control</th>
                <th>Value / Limit</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><code>Content-Security-Policy</code></td>
                <td><code>connect-src &apos;self&apos;</code>, <code>object-src &apos;none&apos;</code>, <code>frame-ancestors &apos;none&apos;</code>, <code>base-uri &apos;self&apos;</code></td>
              </tr>
              <tr>
                <td>Cross-Origin Isolation</td>
                <td><code>COOP: same-origin</code> &amp; <code>COEP: require-corp</code></td>
              </tr>
              <tr>
                <td><code>Permissions-Policy</code></td>
                <td><code>microphone=(self), camera=(), geolocation=()</code></td>
              </tr>
              <tr>
                <td><code>Referrer-Policy</code> &amp; MIME</td>
                <td><code>no-referrer</code> &amp; <code>X-Content-Type-Options: nosniff</code></td>
              </tr>
              <tr>
                <td>Untrusted <code>.docx</code> defense</td>
                <td>ZIP magic bytes, &le; 5,000 entries, &le; 25 MB compressed, &le; 120 MB unzipped</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="card">
          <h2>Network requests &amp; hosting</h2>
          <p>
            The only permitted network requests are same-origin app assets and optional speech
            model packs. As with any website, your web host (for example Vercel or your own static
            server) still sees standard HTTP request metadata such as your IP address. For zero
            network hosting after download, use the{' '}
            <Link href="/download/">desktop app or self-hosted bundle</Link>.
          </p>
        </div>

        <div className="card">
          <h2>How to verify yourself</h2>
          <ol className="guide-steps">
            <li>Open browser DevTools &rarr; <strong>Network</strong> tab.</li>
            <li>Create a document, type, edit, save, and start/stop dictation.</li>
            <li>Confirm zero requests leave your own origin and zero document or audio data is sent.</li>
            <li>
              To wipe all local data at any time, open <strong>Settings &rarr; Delete everything on
              this device</strong>.
            </li>
          </ol>
        </div>
      </main>
      <AppFooter />
    </>
  );
}

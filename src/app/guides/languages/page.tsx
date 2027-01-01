import Link from 'next/link';
import modelManifest from '../../../../public/models/manifest.json';
import { AppFooter } from '../../../components/AppFooter';
import { AppHeader } from '../../../components/AppHeader';
import { Breadcrumbs } from '../../../components/Breadcrumbs';
import { JsonLd } from '../../../components/JsonLd';
import { formatBytes } from '../../../lib/models/manifest';
import {
  buildBreadcrumbLd,
  buildPageMetadata,
  buildTechArticleLd,
} from '../../../lib/seo';

const title = 'Supported Languages & Offline Speech Models — OpenDocTTS';
const description =
  'Complete list of offline speech dictation languages in OpenDocTTS: English, Spanish, Italian, Portuguese, Hindi, Marathi, Urdu, French, and German. Includes pack sizes, licenses, SHA-256 verification, and Devanagari Unicode fonts.';

export const metadata = buildPageMetadata({
  title,
  description,
  path: '/guides/languages/',
  type: 'article',
});

export default function LanguagesPage() {
  const breadcrumbs = [
    { name: 'Home', path: '/' },
    { name: 'Help', path: '/help/' },
    { name: 'Languages & Models', path: '/guides/languages/' },
  ];

  const coreBytes = modelManifest.requiredComponents.reduce(
    (sum, c) => sum + c.compressedBytes,
    0,
  );

  return (
    <>
      <JsonLd
        data={[
          buildTechArticleLd({ title, description, path: '/guides/languages/' }),
          buildBreadcrumbLd(breadcrumbs),
        ]}
      />
      <AppHeader />
      <main className="content-page">
        <Breadcrumbs items={breadcrumbs} />
        <h1>Supported Languages &amp; Offline Speech Models</h1>
        <p className="tldr-box">
          OpenDocTTS supports <strong>9 offline dictation languages</strong> across 3 compact INT4
          Zipformer speech packs (~30–31 MB compressed each) powered by <code>tinyasr</code>{' '}
          WebAssembly. One language is active per dictation session.
        </p>

        <section className="card">
          <h2>Language Packs</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Pack ID</th>
                  <th>Languages</th>
                  <th>Compressed Size</th>
                  <th>License</th>
                  <th>Availability</th>
                </tr>
              </thead>
              <tbody>
                {modelManifest.packs.map((pack) => (
                  <tr key={pack.id}>
                    <td>
                      <code>{pack.id}</code>
                    </td>
                    <td>
                      {pack.label}{' '}
                      <span className="muted-inline">({pack.languages.join(', ')})</span>
                    </td>
                    <td>{formatBytes(pack.compressedBytes)}</td>
                    <td>{pack.license}</td>
                    <td>{pack.default ? 'Default pack' : 'Optional pack'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="guide-note">
            Sizes are read directly from <code>public/models/manifest.json</code>. Each host bundles
            whichever packs were synced at build time (default Vercel build includes{' '}
            <code>en-es-it-pt</code> and <code>hi-mr-ur</code>). Self-hosters can bundle all three
            packs with <code>node scripts/sync-tinyasr.mjs --all</code>.
          </p>
        </section>

        <section className="card">
          <h2>Required Core Speech Components (~{formatBytes(coreBytes)})</h2>
          <table>
            <thead>
              <tr>
                <th>Component</th>
                <th>Role</th>
                <th>Size</th>
                <th>License</th>
              </tr>
            </thead>
            <tbody>
              {modelManifest.requiredComponents.map((comp) => (
                <tr key={comp.id}>
                  <td>
                    <strong>{comp.label}</strong> (<code>{comp.id}</code>)
                  </td>
                  <td>
                    {comp.role === 'vad'
                      ? 'On-device voice activity detection'
                      : 'Automatic paragraph splitting for long dictations'}
                  </td>
                  <td>{formatBytes(comp.compressedBytes)}</td>
                  <td>{comp.license}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="card">
          <h2>Hindi &amp; Marathi Devanagari Unicode (Mangal)</h2>
          <p>
            Selecting <strong>Hindi (hi)</strong> or <strong>Marathi (mr)</strong> automatically
            switches the document editor font to <strong>Mangal</strong>. OpenDocTTS serves
            open-licensed <strong>Noto Sans Devanagari</strong> (Regular &amp; Bold, SIL OFL 1.1)
            from same-origin <code>/fonts/</code> to back <code>Mangal</code> offline across
            Windows, macOS, Linux, Android, and iOS — with zero proprietary font redistribution and
            zero Google Fonts requests.
          </p>
        </section>

        <section className="card">
          <h2>Security Verification &amp; Local Model Management</h2>
          <ul className="guide-steps">
            <li>
              <strong>SHA-256 verification:</strong> downloaded model packs are verified against
              the SHA-256 digest of their decompressed bytes in <code>manifest.json</code> before
              use (when Web Crypto is available over HTTPS or <code>localhost</code>).
            </li>
            <li>
              <strong>OPFS storage:</strong> cached models live in the Origin Private File System
              (with Cache API fallback in restricted browsers). Exact disk usage is displayed using
              OPFS <code>file.size</code> without loading models into RAM.
            </li>
            <li>
              <strong>Per-model deletion:</strong> open <strong>Settings</strong> to delete
              individual packs or clear all cached models without touching your documents.
            </li>
            <li>
              <strong>Double-decompression safe:</strong> OpenDocTTS checks gzip magic bytes (
              <code>0x1f 0x8b</code>) before running <code>DecompressionStream</code> so CDNs
              sending <code>Content-Encoding: gzip</code> never corrupt model loading.
            </li>
          </ul>
        </section>

        <section className="card">
          <h2>Model Provenance</h2>
          <p>
            Models are synced from{' '}
            <a
              href="https://huggingface.co/TelegramMessenger/TinyASR/tree/main/models"
              target="_blank"
              rel="noopener noreferrer"
            >
              TelegramMessenger/TinyASR on HuggingFace
            </a>{' '}
            with fallback to{' '}
            <a
              href="https://github.com/dkaraush/tinyasr"
              target="_blank"
              rel="noopener noreferrer"
            >
              dkaraush/tinyasr on GitHub
            </a>
            . Training dataset credit: YODAS v3 (CC BY 3.0). See{' '}
            <Link href="/licenses/">Licenses &amp; Attributions</Link>.
          </p>
        </section>

        <div className="inline-cta-row">
          <Link href="/" className="btn btn-primary landing-action-btn" style={{ textDecoration: 'none' }}>
            Try dictation
          </Link>
          <Link href="/guides/voice-commands/" className="btn landing-action-btn" style={{ textDecoration: 'none' }}>
            Voice Commands
          </Link>
          <Link href="/guides/offline-setup/" className="btn landing-action-btn" style={{ textDecoration: 'none' }}>
            Offline Setup
          </Link>
        </div>
      </main>
      <AppFooter />
    </>
  );
}

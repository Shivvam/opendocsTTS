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

const title = 'OpenDocTTS vs Cloud & Desktop Dictation Alternatives';
const description =
  'Objective comparison of OpenDocTTS against Google Docs Voice Typing, Otter.ai, built-in OS dictation, and standalone Whisper desktop apps across privacy, offline mode, open-source license, and DOCX editing.';

export const metadata = buildPageMetadata({
  title,
  description,
  path: '/compare/',
  type: 'article',
});

export default function ComparePage() {
  const breadcrumbs = [
    { name: 'Home', path: '/' },
    { name: 'Help', path: '/help/' },
    { name: 'Compare Alternatives', path: '/compare/' },
  ];

  return (
    <>
      <JsonLd
        data={[
          buildTechArticleLd({ title, description, path: '/compare/' }),
          buildBreadcrumbLd(breadcrumbs),
        ]}
      />
      <AppHeader />
      <main className="content-page">
        <Breadcrumbs items={breadcrumbs} />
        <h1>Compare OpenDocTTS vs Dictation Alternatives</h1>
        <p className="tldr-box">
          <strong>Short answer:</strong> Choose <strong>OpenDocTTS</strong> when you want a free,
          open-source (Apache-2.0), zero-cloud dictation tool with a <em>real</em> Microsoft Word (
          <code>.docx</code>) editor built right in, running offline in your browser or desktop app.
          Choose alternatives if you specifically need 90+ languages, meeting bots, or cloud team
          collaboration.
        </p>

        <section className="card">
          <h2>Side-by-Side Comparison</h2>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Capability</th>
                  <th>OpenDocTTS</th>
                  <th>Google Docs Voice Typing</th>
                  <th>Otter.ai</th>
                  <th>OS Built-in Dictation (Apple / Windows)</th>
                  <th>Standalone Whisper Desktop Apps</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><strong>Open source</strong></td>
                  <td>Yes (Apache-2.0)</td>
                  <td>No (proprietary)</td>
                  <td>No (proprietary)</td>
                  <td>No (proprietary)</td>
                  <td>Often Yes (varies by app)</td>
                </tr>
                <tr>
                  <td><strong>Cost</strong></td>
                  <td>Free (no tiers)</td>
                  <td>Free with Google account</td>
                  <td>Freemium / subscription</td>
                  <td>Included with OS</td>
                  <td>Usually free</td>
                </tr>
                <tr>
                  <td><strong>Account required</strong></td>
                  <td>No</td>
                  <td>Yes (Google)</td>
                  <td>Yes</td>
                  <td>No</td>
                  <td>No</td>
                </tr>
                <tr>
                  <td><strong>Audio stays on device</strong></td>
                  <td>Yes (RAM only, discarded on stop)</td>
                  <td>No (cloud processed)</td>
                  <td>No (cloud processed &amp; stored)</td>
                  <td>Depends on OS version &amp; language</td>
                  <td>Yes (local)</td>
                </tr>
                <tr>
                  <td><strong>Works fully offline</strong></td>
                  <td>Yes (after caching ~30 MB pack)</td>
                  <td>No</td>
                  <td>No</td>
                  <td>Partial (select languages/OS)</td>
                  <td>Yes (large models: 150 MB–3 GB)</td>
                </tr>
                <tr>
                  <td><strong>Built-in .docx editor</strong></td>
                  <td>Yes (full Word-like editor)</td>
                  <td>No (proprietary Docs format, export to .docx)</td>
                  <td>No (transcripts/notes)</td>
                  <td>No (system text input only)</td>
                  <td>No (plain text / SRT / VTT output)</td>
                </tr>
                <tr>
                  <td><strong>Markdown &amp; PDF export</strong></td>
                  <td>Yes (offline built in)</td>
                  <td>Yes (export)</td>
                  <td>Limited / paid tiers</td>
                  <td>N/A</td>
                  <td>Text / subtitle formats</td>
                </tr>
                <tr>
                  <td><strong>Dictation languages</strong></td>
                  <td>9 (en, es, it, pt, hi, mr, ur, fr, de)</td>
                  <td>100+</td>
                  <td>Limited set (cloud)</td>
                  <td>Many (varies by OS)</td>
                  <td>Up to ~99 (model dependent)</td>
                </tr>
                <tr>
                  <td><strong>Hindi / Marathi Mangal offline</strong></td>
                  <td>Yes (self-hosted Noto Sans Devanagari)</td>
                  <td>Online only</td>
                  <td>Not focused on DOCX</td>
                  <td>Varies by OS</td>
                  <td>Text output only</td>
                </tr>
                <tr>
                  <td><strong>Platform</strong></td>
                  <td>Web, PWA, Windows, macOS, Linux</td>
                  <td>Chrome + Web</td>
                  <td>Web, Mobile</td>
                  <td>Single OS family</td>
                  <td>Desktop (mostly)</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="guide-note">
            Features of third-party products change over time; the table reflects general product
            categories and OpenDocTTS&apos;s verified capabilities in v0.1.
          </p>
        </section>

        <section className="card">
          <h2>When OpenDocTTS Is the Best Fit</h2>
          <ul className="guide-steps">
            <li>
              <strong>Privacy-sensitive writing:</strong> legal notes, medical drafts, journalism,
              personal journals, internal memos, or confidential research where audio and text must
              never touch a remote server.
            </li>
            <li>
              <strong>Real Microsoft Word (<code>.docx</code>) workflows:</strong> open, edit,
              dictate into, format, and save native <code>.docx</code> files directly without
              copy-pasting between a transcription app and a word processor.
            </li>
            <li>
              <strong>Lightweight cross-platform offline use:</strong> runs via ~30 MB quantized INT4
              Zipformer packs inside WebAssembly (browser/PWA) or Tauri 2 desktop installers — no
              GPU or multi-gigabyte model downloads required.
            </li>
            <li>
              <strong>Hindi, Marathi, and Urdu writers:</strong> native Devanagari rendering backed
              by self-hosted SIL OFL Noto Sans Devanagari under the <code>Mangal</code> font family.
            </li>
            <li>
              <strong>Self-hosters &amp; organizations:</strong> deploy as a static folder on
              Vercel, Nginx, or an air-gapped intranet with zero database or API keys.
            </li>
          </ul>
        </section>

        <section className="card">
          <h2>Honest Limitations (When to Consider Another Tool)</h2>
          <ul className="guide-steps">
            <li>
              <strong>Language coverage:</strong> OpenDocTTS currently offers 9 languages (1 active
              language per session). If you need 50–100 languages or automatic language detection,
              consider a local Whisper app.
            </li>
            <li>
              <strong>No speaker diarization or meeting bots:</strong> OpenDocTTS is designed for
              personal document dictation, not recording multi-speaker Zoom/Teams calls.
            </li>
            <li>
              <strong>No real-time cloud collaboration:</strong> because there are no servers or
              accounts, live multi-user co-editing is intentionally out of scope.
            </li>
            <li>
              <strong>In-editor commands are English:</strong> home navigation commands are
              localized in all 9 languages, while rich formatting commands inside the editor
              (such as <em>&ldquo;bold that&rdquo;</em>) currently match English phrases.
            </li>
          </ul>
        </section>

        <div className="inline-cta-row">
          <Link href="/" className="btn btn-primary landing-action-btn" style={{ textDecoration: 'none' }}>
            Open OpenDocTTS
          </Link>
          <Link href="/guides/getting-started/" className="btn landing-action-btn" style={{ textDecoration: 'none' }}>
            Quick Start Guide
          </Link>
          <Link href="/privacy/" className="btn landing-action-btn" style={{ textDecoration: 'none' }}>
            Privacy Architecture
          </Link>
        </div>
      </main>
      <AppFooter />
    </>
  );
}

import type { Metadata } from 'next';
import Link from 'next/link';
import { AppFooter } from '../../components/AppFooter';
import { AppHeader } from '../../components/AppHeader';

export const metadata: Metadata = {
  title: 'About — OpenDocTTS',
  description:
    'Learn what OpenDocTTS is: a local-first, privacy-first DOCX editor with on-device speech dictation.',
};

export default function AboutPage() {
  return (
    <>
      <AppHeader />
      <main className="content-page">
        <h1>About OpenDocTTS</h1>
        <p>
          <strong>OpenDocTTS</strong> is an offline-first, privacy-first DOCX writer with built-in
          on-device speech dictation. Write, format, open, and save real Microsoft Word (
          <code>.docx</code>) documents and dictate hands-free — without accounts, cloud sync,
          analytics, or uploading a single byte of your text or voice.
        </p>

        <div className="card">
          <h2>Why OpenDocTTS?</h2>
          <p>
            Most modern document editors and dictation tools stream your keystrokes and microphone
            audio to remote servers. OpenDocTTS takes the opposite approach: everything runs right
            on your own device using open-licensed engines, so your drafts, notes, and voice stay
            strictly yours — even with Wi-Fi turned off.
          </p>
        </div>

        <div className="card">
          <h2>Core Capabilities</h2>
          <ul className="guide-steps">
            <li>
              <strong>Real DOCX editing:</strong> full rich-text editing powered by{' '}
              <a
                href="https://github.com/eigenpal/docx-editor"
                target="_blank"
                rel="noopener noreferrer"
              >
                docx-editor
              </a>{' '}
              (Apache 2.0) with menu bar, formatting toolbar, headings, lists, tables, images,
              links, rulers, outline/find pane, and native print/PDF export.
            </li>
            <li>
              <strong>On-device speech dictation:</strong> powered by{' '}
              <a
                href="https://github.com/dkaraush/tinyasr"
                target="_blank"
                rel="noopener noreferrer"
              >
                tinyasr
              </a>{' '}
              (Apache 2.0) running directly in WebAssembly inside a Web Worker, paired with{' '}
              <strong>Silero VAD</strong> (MIT) for voice activity detection and{' '}
              <strong>tinypar</strong> for automatic paragraph splitting.
            </li>
            <li>
              <strong>Multilingual &amp; Hindi/Marathi Unicode ready:</strong> supports English,
              Spanish, Italian, Portuguese, Hindi, Marathi, Urdu, French, and German packs. Selecting
              Hindi or Marathi automatically switches the editor font to <strong>Mangal</strong>{' '}
              (backed offline by open-licensed <em>Noto Sans Devanagari</em>).
            </li>
            <li>
              <strong>Voice commands on home &amp; in editor:</strong> navigate hands-free with
              localized commands such as <em>&ldquo;Create a document&rdquo;</em>,{' '}
              <em>&ldquo;Open a document&rdquo;</em>, and <em>&ldquo;Stop listening&rdquo;</em>, plus
              editing commands like <em>&ldquo;new paragraph&rdquo;</em>, <em>&ldquo;bold that&rdquo;</em>,
              and <em>&ldquo;undo&rdquo;</em>.
            </li>
            <li>
              <strong>Smart writing aids (no generative AI bloat):</strong> custom vocabulary
              context biasing, text replacement rules, optional filler-word cleanup, reusable
              snippets, local word/reading-time stats, and 2-second crash-safe autosave in
              IndexedDB.
            </li>
            <li>
              <strong>Web, PWA &amp; Desktop:</strong> installable directly from your browser or
              built as self-contained Windows (<code>.msi</code> / <code>.exe</code>), macOS (
              <code>.dmg</code>), and Linux (<code>.AppImage</code> / <code>.deb</code>) installers
              with Tauri 2.
            </li>
          </ul>
        </div>

        <div className="card">
          <h2>How Privacy Is Enforced</h2>
          <table>
            <thead>
              <tr>
                <th>Layer</th>
                <th>Behavior</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Documents &amp; autosaves</td>
                <td>Stored locally in IndexedDB (last 10 versions per document).</td>
              </tr>
              <tr>
                <td>Speech models</td>
                <td>Cached locally in OPFS (Cache API fallback) and manageable/deletable in Settings.</td>
              </tr>
              <tr>
                <td>Microphone audio</td>
                <td>Processed strictly in RAM and discarded immediately on stop. No recordings are saved.</td>
              </tr>
              <tr>
                <td>Network policy</td>
                <td>Strict CSP locks <code>connect-src</code> to <code>&apos;self&apos;</code> with zero third-party CDNs or telemetry.</td>
              </tr>
              <tr>
                <td>License hygiene</td>
                <td>Build-time script fails if any proprietary Pro or telemetry package enters dependencies.</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="card">
          <h2>Open-Source Building Blocks</h2>
          <p>
            OpenDocTTS stands on open-source work including{' '}
            <a
              href="https://github.com/eigenpal/docx-editor"
              target="_blank"
              rel="noopener noreferrer"
            >
              docx-editor
            </a>
            ,{' '}
            <a
              href="https://github.com/dkaraush/tinyasr"
              target="_blank"
              rel="noopener noreferrer"
            >
              tinyasr
            </a>
            , Silero VAD, Carlito/Caladea/Liberation/Noto Sans Devanagari fonts, Next.js, React,
            and Tauri 2. See the <Link href="/licenses">Licenses page</Link> for full attribution.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '1.25rem' }}>
          <Link href="/" className="btn btn-primary landing-action-btn" style={{ textDecoration: 'none' }}>
            Start writing
          </Link>
          <Link href="/download" className="btn landing-action-btn" style={{ textDecoration: 'none' }}>
            Install guide &amp; desktop apps
          </Link>
          <Link href="/privacy" className="btn landing-action-btn" style={{ textDecoration: 'none' }}>
            Read privacy details
          </Link>
        </div>
      </main>
      <AppFooter />
    </>
  );
}

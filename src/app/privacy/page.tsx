import type { Metadata } from 'next';
import { AppFooter } from '../../components/AppFooter';
import { AppHeader } from '../../components/AppHeader';

export const metadata: Metadata = {
  title: 'Privacy — OpenDocTTS',
};

export default function PrivacyPage() {
  return (
    <>
      <AppHeader />
      <main className="content-page">
      <h1>Privacy &amp; Local Storage</h1>
      <p>
        OpenDocTTS runs completely on your device. There are no accounts, no analytics, no
        telemetry, no crash reporters, and no third-party scripts. Document text and microphone
        audio never leave your browser.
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
              <td>Clearing site data deletes local documents.</td>
            </tr>
            <tr>
              <td>Settings, vocabulary, snippets</td>
              <td>IndexedDB</td>
              <td>Included in &ldquo;Export everything&rdquo;.</td>
            </tr>
            <tr>
              <td>Speech models</td>
              <td>OPFS (Cache API fallback)</td>
              <td>Verified against SHA-256 checksums before use.</td>
            </tr>
            <tr>
              <td>Audio recordings</td>
              <td>Not stored</td>
              <td>Kept only in RAM while dictating and discarded on stop.</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="card">
        <h2>Network requests &amp; hosting</h2>
        <p>
          The only permitted network requests are same-origin app assets and optional speech
          model packs. As with any website, your web host (for example Vercel or your own static
          server) still sees standard HTTP request metadata such as your IP address.
        </p>
        <p>
          Content Security Policy locks <code>connect-src</code> to <code>&apos;self&apos;</code>{' '}
          and blocks external scripts, telemetry, and embedded external objects.
        </p>
      </div>

      <div className="card">
        <h2>How to verify</h2>
        <p>
          Open browser DevTools &rarr; Network tab during an editing or dictation session. No
          requests go to third-party origins and no document content is transmitted.
        </p>
      </div>
      </main>
      <AppFooter />
    </>
  );
}

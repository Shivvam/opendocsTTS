import type { Metadata } from 'next';
import { AppFooter } from '../../components/AppFooter';
import { AppHeader } from '../../components/AppHeader';

export const metadata: Metadata = {
  title: 'Licenses & Attributions — OpenDocTTS',
};

export default function LicensesPage() {
  return (
    <>
      <AppHeader />
      <main className="content-page">
      <h1>Third-Party Notices &amp; Licenses</h1>
      <p>
        This project strictly avoids EigenPal Pro Evaluation packages (<code>@docx-editor.dev/pro</code>,{' '}
        <code>editor-api</code>, <code>docx-to-pdf</code>, and <code>telemetry</code>). A build-time
        check (<code>npm run check:licenses</code>) fails CI if any forbidden package enters the
        dependency tree.
      </p>

      <div className="card">
        <table>
          <thead>
            <tr>
              <th>Component</th>
              <th>License</th>
              <th>Attribution / Role</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>docx-editor (core, react, fonts, i18n)</td>
              <td>Apache 2.0</td>
              <td>DOCX editing, layout, fonts, and localization (pinned 2.47.0).</td>
            </tr>
            <tr>
              <td>tinyasr</td>
              <td>Apache 2.0</td>
              <td>On-device speech-to-text engine and language models (pinned 0.1.0).</td>
            </tr>
            <tr>
              <td>Silero VAD</td>
              <td>MIT</td>
              <td>Voice activity detection model.</td>
            </tr>
            <tr>
              <td>YODAS v3 dataset</td>
              <td>CC BY 3.0</td>
              <td>Training data credit noted by tinyasr.</td>
            </tr>
            <tr>
              <td>Bundled fonts (Carlito, Caladea, Liberation)</td>
              <td>OFL / GUST / Apache</td>
              <td>Local Latin font set served from app without external CDNs.</td>
            </tr>
            <tr>
              <td>Next.js &amp; React</td>
              <td>MIT</td>
              <td>Static web application shell.</td>
            </tr>
          </tbody>
        </table>
      </div>
      </main>
      <AppFooter />
    </>
  );
}

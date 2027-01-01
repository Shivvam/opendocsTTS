import { AppFooter } from '../../components/AppFooter';
import { AppHeader } from '../../components/AppHeader';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { JsonLd } from '../../components/JsonLd';
import {
  buildBreadcrumbLd,
  buildPageMetadata,
  buildTechArticleLd,
} from '../../lib/seo';

const title = 'Licenses & Attributions — OpenDocTTS';
const description =
  'Third-party open-source license notices for OpenDocTTS: Apache-2.0 (OpenDocTTS, docx-editor, tinyasr, tinypar), MIT (Silero VAD, Next.js, React), SIL OFL 1.1 (Noto Sans Devanagari), and Tauri 2.';

export const metadata = buildPageMetadata({
  title,
  description,
  path: '/licenses/',
  type: 'article',
});

export default function LicensesPage() {
  const breadcrumbs = [
    { name: 'Home', path: '/' },
    { name: 'Licenses', path: '/licenses/' },
  ];

  return (
    <>
      <JsonLd
        data={[
          buildTechArticleLd({ title, description, path: '/licenses/' }),
          buildBreadcrumbLd(breadcrumbs),
        ]}
      />
      <AppHeader />
      <main className="content-page">
        <Breadcrumbs items={breadcrumbs} />
        <h1>Third-Party Notices &amp; Licenses</h1>
        <p className="tldr-box">
          This project strictly avoids EigenPal Pro Evaluation packages (
          <code>@docx-editor.dev/pro</code>, <code>editor-api</code>, <code>docx-to-pdf</code>, and{' '}
          <code>telemetry</code>). A build-time check (<code>npm run check:licenses</code>) fails CI
          if any forbidden package enters the dependency tree.
        </p>

        <div className="card">
          <div className="table-scroll">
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
                  <td>
                    <a
                      href="https://github.com/Shivvam/opendocsTTS"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      OpenDocTTS
                    </a>
                  </td>
                  <td>Apache 2.0</td>
                  <td>Offline-first private DOCX editor and dictation shell.</td>
                </tr>
                <tr>
                  <td>
                    <a
                      href="https://github.com/eigenpal/docx-editor"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      docx-editor
                    </a>{' '}
                    (core, react, fonts, i18n)
                  </td>
                  <td>Apache 2.0</td>
                  <td>DOCX editing, layout, fonts, and localization (pinned 2.47.0).</td>
                </tr>
                <tr>
                  <td>
                    <a
                      href="https://github.com/dkaraush/tinyasr"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      tinyasr
                    </a>
                  </td>
                  <td>Apache 2.0</td>
                  <td>On-device WebAssembly speech-to-text engine and INT4 Zipformer models.</td>
                </tr>
                <tr>
                  <td>tinypar</td>
                  <td>Apache 2.0</td>
                  <td>Automatic paragraph / line-break splitting for long dictations.</td>
                </tr>
                <tr>
                  <td>
                    <a
                      href="https://github.com/snakers4/silero-vad"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Silero VAD
                    </a>
                  </td>
                  <td>MIT</td>
                  <td>On-device voice activity detection model.</td>
                </tr>
                <tr>
                  <td>YODAS v3 dataset</td>
                  <td>CC BY 3.0</td>
                  <td>Training data credit noted by tinyasr.</td>
                </tr>
                <tr>
                  <td>Noto Sans Devanagari (Regular &amp; Bold)</td>
                  <td>SIL OFL 1.1</td>
                  <td>Self-hosted Devanagari font backing Mangal Unicode offline (Hindi &amp; Marathi).</td>
                </tr>
                <tr>
                  <td>Bundled fonts (Carlito, Caladea, Liberation, TeX Gyre Adventor, Selawik)</td>
                  <td>OFL / GUST / Apache</td>
                  <td>Local font set served same-origin without external CDNs.</td>
                </tr>
                <tr>
                  <td>Next.js &amp; React</td>
                  <td>MIT</td>
                  <td>Static web application framework.</td>
                </tr>
                <tr>
                  <td>
                    <a href="https://v2.tauri.app/" target="_blank" rel="noopener noreferrer">
                      Tauri 2
                    </a>
                  </td>
                  <td>MIT / Apache 2.0</td>
                  <td>Cross-platform native desktop installer shell (Windows, macOS, Linux).</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </main>
      <AppFooter />
    </>
  );
}

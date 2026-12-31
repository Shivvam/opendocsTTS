import type { Metadata } from 'next';
import { AppFooter } from '../../components/AppFooter';
import { AppHeader } from '../../components/AppHeader';

export const metadata: Metadata = {
  title: 'How to Install — OpenDocTTS',
};

export default function DownloadPage() {
  return (
    <>
      <AppHeader />
      <main className="content-page">
        <h1>How to Install OpenDocTTS</h1>
        <p>
          OpenDocTTS is an offline-first static web app. You can install it as a standalone app in
          your browser, run it locally from source, or deploy it to Vercel. Self-contained Tauri 2
          desktop installers can be built for Windows, macOS, and Linux via GitHub Actions.
        </p>
        <p style={{ marginTop: '0.75rem' }}>
          <a
            href="https://github.com/Shivvam/opendocsTTS"
            target="_blank"
            rel="noopener noreferrer"
            className="btn"
            style={{ textDecoration: 'none' }}
          >
            View source on GitHub
          </a>
        </p>

        <div className="card">
          <h2>1. Install as a desktop or mobile app (PWA)</h2>
          <p>
            For full offline support, open a production build (served over HTTPS or{' '}
            <code>localhost</code> via <code>npm run serve</code>).
          </p>
          <ol className="guide-steps">
            <li>
              <strong>Chrome / Edge / Brave (Desktop):</strong> click the <em>Install</em> icon on
              the right side of the address bar, or open the browser menu and choose{' '}
              <em>Save and share &rarr; Install OpenDocTTS</em> (or <em>Apps &rarr; Install</em>).
            </li>
            <li>
              <strong>Safari (macOS Sonoma+):</strong> choose <em>File &rarr; Add to Dock</em>.
            </li>
            <li>
              <strong>Android (Chrome):</strong> open the menu (&#8942;) and tap{' '}
              <em>Install app</em> or <em>Add to Home screen</em>.
            </li>
            <li>
              <strong>iOS / iPadOS (Safari):</strong> tap <em>Share</em> &rarr;{' '}
              <em>Add to Home Screen</em>.
            </li>
          </ol>
          <p className="guide-note">
            Note: the offline service worker is enabled in production builds only (not during{' '}
            <code>npm run dev</code>).
          </p>
        </div>

        <div className="card">
          <h2>2. Run locally from source</h2>
          <p>
            Clone the repository from{' '}
            <a
              href="https://github.com/Shivvam/opendocsTTS"
              target="_blank"
              rel="noopener noreferrer"
            >
              github.com/Shivvam/opendocsTTS
            </a>{' '}
            (requires Node.js 20 or newer and npm).
          </p>
          <pre className="code-block">
            <code>{`git clone https://github.com/Shivvam/opendocsTTS.git
cd opendocsTTS
npm install
npm run build
npm run serve`}</code>
          </pre>
          <p>
            Then open <code>http://localhost:3000</code>. The built-in static server serves{' '}
            <code>out/</code> with the same COOP/COEP and CSP headers as <code>vercel.json</code>,
            which enables multi-threaded WebAssembly dictation.
          </p>
          <p className="guide-note">
            For development with hot reload, run <code>npm run dev</code> instead.
          </p>
        </div>

        <div className="card">
          <h2>3. Deploy your own static copy (Vercel)</h2>
          <ol className="guide-steps">
            <li>Push this repository to your Git provider and import it in Vercel.</li>
            <li>
              Vercel reads <code>vercel.json</code> automatically: build command{' '}
              <code>npm run build</code>, output directory <code>out</code>, plus COOP/COEP and CSP
              headers.
            </li>
            <li>
              Open your deployed URL once while online so the service worker caches the app shell.
              Optional speech model packs are downloaded and stored locally in your browser when you
              first start dictation.
            </li>
          </ol>
        </div>

        <div className="card">
          <h2>4. Self-contained desktop installers (Tauri 2)</h2>
          <p>
            Desktop installers wrap this exact static app inside Tauri 2 with local fonts,
            WebAssembly runtimes, and speech models bundled so dictation works offline with zero
            internet on first launch.
          </p>
          <table>
            <thead>
              <tr>
                <th>Platform</th>
                <th>Installer formats</th>
                <th>Edition target</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Windows</td>
                <td><code>.msi</code> (WiX) &amp; <code>.exe</code> (NSIS)</td>
                <td>Built on <code>windows-latest</code></td>
              </tr>
              <tr>
                <td>macOS</td>
                <td><code>.dmg</code> (Apple Silicon &amp; Intel)</td>
                <td>Built on <code>macos-latest</code></td>
              </tr>
              <tr>
                <td>Linux</td>
                <td><code>.AppImage</code> &amp; <code>.deb</code></td>
                <td>Built on <code>ubuntu-22.04</code></td>
              </tr>
            </tbody>
          </table>
          <p className="guide-note">
            Maintainers cut a release automatically via GitHub Actions (
            <code>.github/workflows/release.yml</code>):
          </p>
          <pre className="code-block">
            <code>{`npm run version:bump -- patch   # syncs package.json, tauri.conf.json & Cargo.toml
git add package.json src-tauri/tauri.conf.json src-tauri/Cargo.toml
git commit -m "chore: release v0.1.1"
git tag v0.1.1
git push origin main v0.1.1`}</code>
          </pre>
        </div>

        <div className="card">
          <h2>Troubleshooting</h2>
          <ul className="guide-steps">
            <li>
              <strong>No install button or microphone access:</strong> browsers require HTTPS or{' '}
              <code>http://localhost</code> for service workers and microphone permissions.
            </li>
            <li>
              <strong>Single-threaded dictation:</strong> ensure the host sends{' '}
              <code>Cross-Origin-Opener-Policy: same-origin</code> and{' '}
              <code>Cross-Origin-Embedder-Policy: require-corp</code> (configured in{' '}
              <code>vercel.json</code> and <code>npm run serve</code>).
            </li>
            <li>
              <strong>Missing speech model files:</strong> vendor the <code>.gz</code> model packs
              under <code>public/models/</code> and update SHA-256 digests in{' '}
              <code>public/models/manifest.json</code> before building.
            </li>
          </ul>
        </div>
      </main>
      <AppFooter />
    </>
  );
}

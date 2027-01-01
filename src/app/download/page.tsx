import Link from 'next/link';
import { AppFooter } from '../../components/AppFooter';
import { AppHeader } from '../../components/AppHeader';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { InstallHub } from '../../components/InstallHub';
import { JsonLd } from '../../components/JsonLd';
import {
  buildBreadcrumbLd,
  buildPageMetadata,
  buildSoftwareApplicationLd,
} from '../../lib/seo';

const title = 'Download & Install — OpenDocTTS (Windows, macOS, Linux, PWA)';
const description =
  'Download OpenDocTTS offline desktop installers for Windows (.exe, .msi), macOS (.dmg), and Linux (.AppImage, .deb), install the 1-click PWA, or self-host the static bundle locally.';

export const metadata = buildPageMetadata({
  title,
  description,
  path: '/download/',
  type: 'website',
});

export default function DownloadPage() {
  const breadcrumbs = [
    { name: 'Home', path: '/' },
    { name: 'Download & Install', path: '/download/' },
  ];

  return (
    <>
      <JsonLd data={[buildSoftwareApplicationLd(), buildBreadcrumbLd(breadcrumbs)]} />
      <AppHeader />
      <main className="content-page">
        <Breadcrumbs items={breadcrumbs} />
        <h1>Download &amp; Install OpenDocTTS</h1>
        <p className="tldr-box">
          Choose the easiest way to run OpenDocTTS offline: grab a native desktop executable,
          install the lightweight web app with one click, or pre-cache everything right in your
          browser so it runs with zero internet.
        </p>

        <InstallHub />

        <div className="card">
          <h2>Browser manual install steps (if no 1-click button)</h2>
          <ol className="guide-steps">
            <li>
              <strong>Chrome / Edge / Brave (Desktop):</strong> click the <em>Install</em> icon on
              the right side of the address bar, or open the browser menu and choose{' '}
              <em>Save and share &rarr; Install OpenDocTTS</em>.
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
            Service worker offline caching is enabled in production builds only (over HTTPS or{' '}
            <code>http://localhost</code>).
          </p>
        </div>

        <div className="card">
          <h2>Build a desktop installer from source / CI</h2>
          <p>
            Desktop installers wrap this exact static app inside Tauri 2 with size-optimized
            release settings (<code>opt-level = &quot;s&quot;</code>, LTO, stripped symbols) and
            zero duplicate assets.
          </p>
          <pre className="code-block">
            <code>{`npm run version:bump -- patch   # syncs package.json, tauri.conf.json & Cargo.toml
git add package.json src-tauri/tauri.conf.json src-tauri/Cargo.toml
git commit -m "chore: release v0.1.1"
git tag v0.1.1
git push origin master v0.1.1`}</code>
          </pre>
          <p className="guide-note">
            GitHub Actions (<code>.github/workflows/release.yml</code>) builds Windows (
            <code>.msi</code>, <code>.exe</code>), macOS (Apple Silicon &amp; Intel{' '}
            <code>.dmg</code>), and Linux (<code>.AppImage</code>, <code>.deb</code>) as a draft
            release. Publish the draft on GitHub so the one-click download buttons above point to it.
            For Nginx/Docker headers and troubleshooting, see the{' '}
            <Link href="/guides/offline-setup/">Offline Setup Guide</Link>.
          </p>
        </div>
      </main>
      <AppFooter />
    </>
  );
}

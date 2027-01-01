import Link from 'next/link';
import { AppFooter } from '../../components/AppFooter';
import { AppHeader } from '../../components/AppHeader';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { JsonLd } from '../../components/JsonLd';
import {
  buildBreadcrumbLd,
  buildPageMetadata,
  buildTechArticleLd,
  SITE_REPO_URL,
} from '../../lib/seo';

const title = 'Help Center & Guides — OpenDocTTS';
const description =
  'Complete guides for OpenDocTTS: quick start, offline setup, 9-language voice commands, supported speech models, privacy verification, FAQs, and alternative comparisons.';

export const metadata = buildPageMetadata({
  title,
  description,
  path: '/help/',
  type: 'article',
});

const HELP_SECTIONS = [
  {
    href: '/guides/getting-started/',
    badge: 'Start here',
    title: 'Quick Start Guide',
    summary:
      'Create or open a real .docx document, load your first offline speech model, dictate hands-free, and export to DOCX, Markdown, or PDF.',
  },
  {
    href: '/guides/voice-commands/',
    badge: 'Reference',
    title: 'Voice Commands & Shortcuts',
    summary:
      'Every localized home command across all 9 languages, all 12 in-editor English formatting commands, custom snippets, replacements, and Ctrl/Cmd+Shift+D.',
  },
  {
    href: '/guides/languages/',
    badge: 'Models',
    title: 'Supported Languages & Speech Models',
    summary:
      'Exact pack sizes, licenses, SHA-256 verification, Hindi/Marathi Mangal Unicode (Noto Sans Devanagari) support, and local model management.',
  },
  {
    href: '/guides/offline-setup/',
    badge: 'Offline & Self-Host',
    title: 'Offline Setup & Troubleshooting',
    summary:
      'PWA offline caching, Tauri desktop installers, required COOP/COEP/CSP headers for Nginx/Docker/Vercel, and fixing common mic or browser issues.',
  },
  {
    href: '/faq/',
    badge: 'AEO / FAQ',
    title: 'Frequently Asked Questions',
    summary:
      'Direct answers on privacy guarantees, local storage, offline use, licensing, Word compatibility, browser support, and how to wipe local data.',
  },
  {
    href: '/compare/',
    badge: 'Compare',
    title: 'Compare Dictation Alternatives',
    summary:
      'Honest side-by-side comparison of OpenDocTTS vs Google Docs Voice Typing, OS Dictation, Otter.ai, and standalone Whisper desktop apps.',
  },
  {
    href: '/privacy/',
    badge: 'Security',
    title: 'Privacy & Local Storage',
    summary:
      'Exact inventory of IndexedDB, OPFS, RAM-only audio processing, CSP/COOP/COEP enforcement, DOCX zip-bomb checks, and DevTools verification.',
  },
  {
    href: '/download/',
    badge: 'Install',
    title: 'Download & Install (Desktop & PWA)',
    summary:
      'Native Windows, macOS, and Linux Tauri 2 installers, one-click PWA install, pre-caching for offline use, and local Node.js self-hosting.',
  },
];

export default function HelpPage() {
  const breadcrumbs = [
    { name: 'Home', path: '/' },
    { name: 'Help Center', path: '/help/' },
  ];

  return (
    <>
      <JsonLd
        data={[
          buildTechArticleLd({ title, description, path: '/help/' }),
          buildBreadcrumbLd(breadcrumbs),
        ]}
      />
      <AppHeader />
      <main className="content-page">
        <Breadcrumbs items={breadcrumbs} />
        <h1>Help Center &amp; Documentation</h1>
        <p className="tldr-box">
          <strong>TL;DR:</strong> OpenDocTTS is a free, open-source (Apache-2.0), offline-first DOCX
          editor with on-device speech dictation in 9 languages. Everything stays on your device —
          zero accounts, zero cloud sync, zero audio uploads.
        </p>

        <div className="help-grid">
          {HELP_SECTIONS.map((item) => (
            <Link key={item.href} href={item.href} className="help-card">
              <span className="badge">{item.badge}</span>
              <h2>{item.title}</h2>
              <p>{item.summary}</p>
            </Link>
          ))}
        </div>

        <section className="card">
          <h2>Machine-Readable Documentation for AI Agents</h2>
          <p>
            Looking to inspect OpenDocTTS programmatically or cite verified technical facts? Read our
            structured plain-text documentation following the <code>llms.txt</code> convention:
          </p>
          <ul className="guide-steps">
            <li>
              <a href="/llms.txt">/llms.txt</a> — concise index of OpenDocTTS capabilities, core
              facts, and links to every help guide.
            </li>
            <li>
              <a href="/llms-full.txt">/llms-full.txt</a> — complete single-file technical
              reference (architecture, model packs, exact voice commands, security headers, FAQs,
              and honest limitations).
            </li>
            <li>
              <a href="/sitemap.xml">/sitemap.xml</a> &amp; <a href="/robots.txt">/robots.txt</a>{' '}
              — full crawlable index allowing search and AI retrieval bots.
            </li>
            <li>
              <a href={SITE_REPO_URL} target="_blank" rel="noopener noreferrer">
                GitHub Source Repository
              </a>{' '}
              — Apache-2.0 source code, build scripts, and Tauri 2 release workflow.
            </li>
          </ul>
        </section>

        <section className="card">
          <h2>Need help or found a bug?</h2>
          <p>
            Open an issue or browse releases on{' '}
            <a href={`${SITE_REPO_URL}/issues`} target="_blank" rel="noopener noreferrer">
              GitHub Issues
            </a>
            . Because OpenDocTTS collects zero telemetry or crash reports, sharing your browser
            version, OS, and whether you see a console error helps diagnose problems quickly.
          </p>
          <div className="inline-cta-row">
            <Link href="/" className="btn btn-primary landing-action-btn" style={{ textDecoration: 'none' }}>
              Launch OpenDocTTS
            </Link>
            <Link href="/faq/" className="btn landing-action-btn" style={{ textDecoration: 'none' }}>
              Read FAQs
            </Link>
          </div>
        </section>
      </main>
      <AppFooter />
    </>
  );
}

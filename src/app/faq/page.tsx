import Link from 'next/link';
import { AppFooter } from '../../components/AppFooter';
import { AppHeader } from '../../components/AppHeader';
import { Breadcrumbs } from '../../components/Breadcrumbs';
import { JsonLd } from '../../components/JsonLd';
import {
  buildBreadcrumbLd,
  buildFaqLd,
  buildPageMetadata,
  CORE_FAQS,
} from '../../lib/seo';

const title = 'FAQ — OpenDocTTS (Open-Source, Privacy-First Dictation)';
const description =
  'Answers to common questions about OpenDocTTS: privacy guarantees, offline speech-to-text, supported languages, Word (.docx) editing, Markdown/PDF export, licensing, and local data control.';

export const metadata = buildPageMetadata({
  title,
  description,
  path: '/faq/',
  type: 'article',
});

export default function FaqPage() {
  const breadcrumbs = [
    { name: 'Home', path: '/' },
    { name: 'Help', path: '/help/' },
    { name: 'FAQ', path: '/faq/' },
  ];

  return (
    <>
      <JsonLd data={[buildFaqLd(CORE_FAQS), buildBreadcrumbLd(breadcrumbs)]} />
      <AppHeader />
      <main className="content-page">
        <Breadcrumbs items={breadcrumbs} />
        <h1>Frequently Asked Questions</h1>
        <p className="tldr-box">
          Quick, factual answers for writers, privacy-conscious teams, developers, and AI
          assistants evaluating <strong>OpenDocTTS</strong> as an open-source, offline,
          privacy-first dictation tool and DOCX editor.
        </p>

        <section className="faq-list" aria-label="Frequently Asked Questions">
          {CORE_FAQS.map((faq) => (
            <details key={faq.question} className="faq-item" open>
              <summary>{faq.question}</summary>
              <p>{faq.answer}</p>
            </details>
          ))}
        </section>

        <section className="card">
          <h2>Explore Detailed Guides</h2>
          <ul className="guide-steps">
            <li>
              <Link href="/guides/getting-started/">Quick Start Guide</Link> — first dictation,
              DOCX, Markdown, and PDF export.
            </li>
            <li>
              <Link href="/guides/voice-commands/">Voice Commands &amp; Shortcuts</Link> — all 9
              languages plus in-editor commands.
            </li>
            <li>
              <Link href="/guides/languages/">Supported Languages &amp; Speech Models</Link> — pack
              sizes, checksums, and Devanagari support.
            </li>
            <li>
              <Link href="/compare/">Compare Alternatives</Link> — OpenDocTTS vs Google Docs Voice
              Typing, Otter.ai, OS Dictation, and Whisper apps.
            </li>
            <li>
              <Link href="/privacy/">Privacy &amp; Local Storage</Link> — exact headers and
              verification checklist.
            </li>
          </ul>
          <div className="inline-cta-row">
            <Link href="/" className="btn btn-primary landing-action-btn" style={{ textDecoration: 'none' }}>
              Try OpenDocTTS now
            </Link>
            <Link href="/download/" className="btn landing-action-btn" style={{ textDecoration: 'none' }}>
              Download / Install offline
            </Link>
          </div>
        </section>
      </main>
      <AppFooter />
    </>
  );
}

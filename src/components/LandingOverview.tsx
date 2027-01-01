import Link from 'next/link';
import { HOME_HIGHLIGHT_FAQS } from '../lib/seo';

/**
 * Below-the-fold, crawlable overview rendered on the landing screen only.
 * Keeps the hero above the fold calm and voice-first while giving users,
 * search engines, and AI assistants concise, factual answers and direct links
 * to every help guide, comparison, and machine-readable doc.
 */
export function LandingOverview() {
  return (
    <section className="landing-overview" aria-labelledby="overview-heading">
      <div className="landing-overview__inner">
        <div className="landing-overview__header">
          <h2 id="overview-heading">Open-Source, Privacy-First Dictation &amp; DOCX Writing</h2>
          <p>
            Built for writers, researchers, journalists, legal/medical professionals, and developers
            who want fast, offline speech-to-text inside real Word (<code>.docx</code>) documents —
            with zero cloud dependency.
          </p>
        </div>

        <div className="landing-feature-grid">
          <article className="landing-feature-card">
            <h3>100% Local Privacy</h3>
            <p>
              Audio stays in RAM via <code>AudioWorklet</code> + WebAssembly and is discarded on
              stop. Strict CSP locks <code>connect-src</code> to <code>&apos;self&apos;</code> with
              zero accounts, cookies, or telemetry.
            </p>
          </article>
          <article className="landing-feature-card">
            <h3>Real .DOCX, Markdown &amp; PDF</h3>
            <p>
              Open, edit, format, and save native Microsoft Word files with tables, images, links,
              and rulers. Export clean GitHub-Flavored Markdown or PDF offline.
            </p>
          </article>
          <article className="landing-feature-card">
            <h3>9 Offline Languages</h3>
            <p>
              English, Spanish, Italian, Portuguese, Hindi, Marathi, Urdu, French, and German packs
              (~30 MB each) with SHA-256 verification and offline <strong>Mangal</strong> Devanagari
              rendering.
            </p>
          </article>
          <article className="landing-feature-card">
            <h3>Web, PWA &amp; Desktop</h3>
            <p>
              Apache-2.0 open source. Install directly from your browser as an offline PWA or run
              native Tauri 2 installers on Windows, macOS, and Linux.
            </p>
          </article>
        </div>

        <div className="landing-overview__links" aria-label="Help and documentation">
          <Link href="/help/" className="landing-guide-link">Help Center</Link>
          <Link href="/guides/getting-started/" className="landing-guide-link">Quick Start Guide</Link>
          <Link href="/guides/voice-commands/" className="landing-guide-link">Voice Commands</Link>
          <Link href="/guides/languages/" className="landing-guide-link">Languages &amp; Models</Link>
          <Link href="/guides/offline-setup/" className="landing-guide-link">Offline Setup</Link>
          <Link href="/compare/" className="landing-guide-link">Compare Alternatives</Link>
          <Link href="/download/" className="landing-guide-link">Download Desktop App</Link>
          <a href="/llms.txt" className="landing-guide-link">llms.txt</a>
        </div>

        <div className="landing-overview__faq">
          <h3>Quick Answers</h3>
          <div className="faq-list">
            {HOME_HIGHLIGHT_FAQS.map((faq) => (
              <details key={faq.question} className="faq-item">
                <summary>{faq.question}</summary>
                <p>{faq.answer}</p>
              </details>
            ))}
          </div>
          <p className="landing-overview__more">
            <Link href="/faq/">Read all frequently asked questions &rarr;</Link>
          </p>
        </div>
      </div>
    </section>
  );
}

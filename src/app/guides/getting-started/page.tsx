import Link from 'next/link';
import { AppFooter } from '../../../components/AppFooter';
import { AppHeader } from '../../../components/AppHeader';
import { Breadcrumbs } from '../../../components/Breadcrumbs';
import { JsonLd } from '../../../components/JsonLd';
import {
  buildBreadcrumbLd,
  buildHowToLd,
  buildPageMetadata,
  buildTechArticleLd,
} from '../../../lib/seo';

const title = 'Quick Start Guide — OpenDocTTS';
const description =
  'Step-by-step guide to creating or opening .docx documents, downloading an offline speech pack, dictating hands-free, using writing aids, and exporting to DOCX, Markdown, or PDF.';

export const metadata = buildPageMetadata({
  title,
  description,
  path: '/guides/getting-started/',
  type: 'article',
});

const STEPS = [
  {
    name: 'Open OpenDocTTS in a modern browser or desktop app',
    text: 'Visit OpenDocTTS over HTTPS (or localhost) in Chrome, Edge, Brave, Firefox, or Safari 16.4+, or launch the native Tauri 2 desktop app. No signup or account is required.',
  },
  {
    name: 'Create a new document or open an existing .docx file',
    text: 'Click "Create a new doc", click "Open a doc", or drag and drop any Microsoft Word (.docx) file directly onto the landing screen. Your last local autosave also appears for one-click resume.',
  },
  {
    name: 'Pick your dictation language and load the local model once',
    text: 'Click the language pill or the microphone button to pick one of 9 languages. Confirm the one-time download of the ~30 MB quantized speech pack (plus ~2.5 MB core VAD/paragraph files). It is SHA-256 verified and stored locally in OPFS.',
  },
  {
    name: 'Start dictating hands-free',
    text: 'Click the green microphone button or press Ctrl/Cmd+Shift+D. Speak naturally — tinyasr streams recognized text with punctuation and automatic paragraph splitting directly into your document. Audio stays in RAM and is discarded when you stop.',
  },
  {
    name: 'Format with voice commands or the Word-like toolbar',
    text: 'Use the menu bar (File, Format, Insert, Review, Help), toolbar, rulers, tables, images, and outline/find pane — or speak whole-utterance commands like "new paragraph", "bold that", "heading one", "bullet list", and "undo".',
  },
  {
    name: 'Save or export in your preferred format',
    text: 'Documents autosave locally to IndexedDB every 2 seconds (keeping the last 10 versions). Save native .docx files with zero conversion loss, export clean GitHub-Flavored Markdown (.md) completely offline, or print/save to PDF.',
  },
];

export default function GettingStartedPage() {
  const breadcrumbs = [
    { name: 'Home', path: '/' },
    { name: 'Help', path: '/help/' },
    { name: 'Quick Start Guide', path: '/guides/getting-started/' },
  ];

  return (
    <>
      <JsonLd
        data={[
          buildHowToLd({
            name: 'How to dictate private Word (.docx) documents offline with OpenDocTTS',
            description,
            path: '/guides/getting-started/',
            steps: STEPS,
          }),
          buildTechArticleLd({ title, description, path: '/guides/getting-started/' }),
          buildBreadcrumbLd(breadcrumbs),
        ]}
      />
      <AppHeader />
      <main className="content-page">
        <Breadcrumbs items={breadcrumbs} />
        <h1>Quick Start Guide</h1>
        <p className="tldr-box">
          Get from zero to private, offline speech-to-text inside a real Microsoft Word (
          <code>.docx</code>) document in under two minutes — no account, no cloud, and no GPU
          needed.
        </p>

        <section className="card">
          <h2>Step-by-Step Walkthrough</h2>
          <ol className="guide-steps">
            {STEPS.map((step, idx) => (
              <li key={step.name} id={`step-${idx + 1}`}>
                <strong>{step.name}:</strong> {step.text}
              </li>
            ))}
          </ol>
        </section>

        <section className="card">
          <h2>Understanding the Mic Status Colors</h2>
          <table>
            <thead>
              <tr>
                <th>Color / State</th>
                <th>Meaning</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Gray (slashed)</strong></td>
                <td>Speech model not downloaded or not loaded yet. Click to choose and load a pack.</td>
              </tr>
              <tr>
                <td><strong>Orange (progress ring)</strong></td>
                <td>Downloading, SHA-256 verifying, or initializing the local speech model.</td>
              </tr>
              <tr>
                <td><strong>Orange (pulsing)</strong></td>
                <td>Busy opening/saving a file, finalizing audio, muted, or awaiting signal.</td>
              </tr>
              <tr>
                <td><strong>Green</strong></td>
                <td>Ready to dictate — or actively listening (click again or press <strong>Stop</strong> to end).</td>
              </tr>
            </tbody>
          </table>
        </section>

        <section className="card">
          <h2>Export &amp; Backup Options</h2>
          <ul className="guide-steps">
            <li>
              <strong>Save <code>.docx</code>:</strong> faithful Word round-trip with tables,
              images, links, styles, and fonts preserved.
            </li>
            <li>
              <strong>Export Markdown (<code>.md</code>):</strong> offline, zero-dependency
              converter preserving headings, bold, italic, strikethrough, inline code, links,
              ordered/unordered lists, tables, and page breaks.
            </li>
            <li>
              <strong>Print / Export PDF:</strong> clean print stylesheet strips editor chrome,
              toolbars, and rulers automatically.
            </li>
            <li>
              <strong>Settings &rarr; Export everything (JSON):</strong> downloads a full backup of
              your local documents, vocabulary, replacement rules, snippets, and preferences.
            </li>
          </ul>
        </section>

        <section className="card">
          <h2>Smart Local Writing Aids (No Generative AI Bloat)</h2>
          <p>Open <strong>Settings</strong> to customize deterministic, private dictation helpers:</p>
          <ul className="guide-steps">
            <li>
              <strong>Custom vocabulary biasing:</strong> improve recognition of names, acronyms,
              and technical terms.
            </li>
            <li>
              <strong>Text replacement rules:</strong> automatically rewrite dictated phrases (for
              example, <code>open A I</code> &rarr; <code>OpenAI</code>).
            </li>
            <li>
              <strong>Filler-word cleanup:</strong> optionally strip fillers such as{' '}
              <em>&ldquo;um&rdquo;</em> and <em>&ldquo;uh&rdquo;</em>.
            </li>
            <li>
              <strong>Reusable snippets:</strong> save boilerplate blocks and insert them by saying{' '}
              <em>&ldquo;insert snippet &lt;name&gt;&rdquo;</em>.
            </li>
            <li>
              <strong>Local writing stats:</strong> word count, reading time, and dictated words
              computed solely in your browser.
            </li>
          </ul>
        </section>

        <div className="inline-cta-row">
          <Link href="/" className="btn btn-primary landing-action-btn" style={{ textDecoration: 'none' }}>
            Start writing now
          </Link>
          <Link href="/guides/voice-commands/" className="btn landing-action-btn" style={{ textDecoration: 'none' }}>
            Voice Commands Reference
          </Link>
          <Link href="/guides/offline-setup/" className="btn landing-action-btn" style={{ textDecoration: 'none' }}>
            Offline Setup Guide
          </Link>
        </div>
      </main>
      <AppFooter />
    </>
  );
}

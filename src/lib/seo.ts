import type { Metadata } from 'next';
import pkg from '../../package.json';

/**
 * Single source of truth for OpenDocTTS SEO, AEO (Answer Engine Optimization),
 * GEO (Generative Engine Optimization), Open Graph, Twitter Cards, JSON-LD,
 * robots.txt, sitemap.xml, and llms.txt alignment.
 *
 * Set NEXT_PUBLIC_SITE_URL at build time (e.g. https://opendoctts.org) to bind
 * all canonical URLs, Open Graph URLs, JSON-LD @id values, sitemap entries,
 * and llms.txt links to your exact production origin.
 */
function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');

  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) return `https://${vercelProd.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;

  const vercelPreview = process.env.VERCEL_URL?.trim();
  if (vercelPreview) return `https://${vercelPreview.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;

  return 'https://opendoctts.app';
}

export const SITE_URL = resolveSiteUrl();
export const SITE_NAME = 'OpenDocTTS';
export const SITE_VERSION = pkg.version;
export const SITE_LICENSE = 'Apache-2.0';
export const SITE_LICENSE_URL = 'https://www.apache.org/licenses/LICENSE-2.0';
export const SITE_AUTHOR = 'Shivvam';
export const SITE_AUTHOR_URL = 'https://github.com/Shivvam';
export const SITE_REPO_URL = 'https://github.com/Shivvam/opendocsTTS';
export const SITE_RELEASES_URL = `${SITE_REPO_URL}/releases/latest`;
export const SITE_RELEASES_ALL_URL = `${SITE_REPO_URL}/releases`;
export const OG_IMAGE_PATH = '/og-image.png';
export const OG_IMAGE_URL = `${SITE_URL}${OG_IMAGE_PATH}`;

export const SITE_TAGLINE = 'Offline-First, Privacy-First Open-Source DOCX Editor & Speech Dictation';

export const SITE_DESCRIPTION =
  'OpenDocTTS is a free, open-source (Apache-2.0), offline-first, privacy-first DOCX editor with built-in on-device speech dictation. Write, format, open, and save real Word (.docx) files, export Markdown or PDF, and dictate in 9 languages locally in your browser or desktop app — zero accounts, zero cloud sync, zero audio uploads.';

export const SITE_KEYWORDS = [
  'open source dictation software',
  'privacy first dictation tool',
  'offline speech to text',
  'local dictation app',
  'private voice typing',
  'on-device speech recognition',
  'offline DOCX editor',
  'open source Word alternative',
  'browser dictation WebAssembly',
  'privacy-first writing app',
  'no cloud dictation',
  'Hindi Marathi offline dictation',
  'multilingual local speech to text',
  'tinyasr dictation',
  'Tauri desktop dictation app',
  'PWA offline dictation',
  'free speech to text Word document',
  'DOCX to Markdown offline',
  'OpenDocTTS',
];

export const SUPPORTED_LANGUAGE_CODES = [
  'en',
  'es',
  'it',
  'pt',
  'hi',
  'mr',
  'ur',
  'fr',
  'de',
] as const;

export interface RouteEntry {
  path: string;
  label: string;
  changeFrequency: 'weekly' | 'monthly';
  priority: number;
}

export const SITE_ROUTES: readonly RouteEntry[] = [
  { path: '/', label: 'Home — OpenDocTTS Editor & Dictation', changeFrequency: 'weekly', priority: 1.0 },
  { path: '/help/', label: 'Help Center & Guides', changeFrequency: 'weekly', priority: 0.9 },
  { path: '/faq/', label: 'Frequently Asked Questions', changeFrequency: 'weekly', priority: 0.9 },
  { path: '/compare/', label: 'Compare Alternatives', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/download/', label: 'Download & Install (Desktop & PWA)', changeFrequency: 'weekly', priority: 0.9 },
  { path: '/guides/getting-started/', label: 'Quick Start Guide', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/guides/voice-commands/', label: 'Voice Commands & Shortcuts', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/guides/languages/', label: 'Supported Languages & Speech Models', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/guides/offline-setup/', label: 'Offline Setup & Troubleshooting', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/about/', label: 'About OpenDocTTS', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/privacy/', label: 'Privacy & Local Storage', changeFrequency: 'monthly', priority: 0.85 },
  { path: '/licenses/', label: 'Third-Party Notices & Licenses', changeFrequency: 'monthly', priority: 0.6 },
];

export function absoluteUrl(routePath: string): string {
  if (!routePath || routePath === '/') return `${SITE_URL}/`;
  const normalized = routePath.startsWith('/') ? routePath : `/${routePath}`;
  return `${SITE_URL}${normalized.endsWith('/') ? normalized : `${normalized}/`}`;
}

export interface PageMetaInput {
  title: string;
  description: string;
  path: string;
  keywords?: string[];
  type?: 'website' | 'article';
}

export function buildPageMetadata({
  title,
  description,
  path,
  keywords,
  type = 'website',
}: PageMetaInput): Metadata {
  const url = absoluteUrl(path);
  return {
    title,
    description,
    keywords: keywords ?? SITE_KEYWORDS,
    alternates: {
      canonical: url,
      types: {
        'text/plain': `${SITE_URL}/llms.txt`,
      },
    },
    openGraph: {
      type,
      siteName: SITE_NAME,
      locale: 'en_US',
      url,
      title,
      description,
      images: [
        {
          url: OG_IMAGE_PATH,
          width: 1200,
          height: 630,
          alt: `${SITE_NAME} — ${SITE_TAGLINE}`,
          type: 'image/png',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [OG_IMAGE_PATH],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
  };
}

export interface FaqEntry {
  question: string;
  answer: string;
}

export const CORE_FAQS: readonly FaqEntry[] = [
  {
    question: 'What is OpenDocTTS?',
    answer:
      'OpenDocTTS is a free, open-source (Apache-2.0), offline-first, privacy-first DOCX editor with built-in on-device speech dictation. It combines @docx-editor.dev for real Microsoft Word (.docx) editing and tinyasr WebAssembly models (with Silero VAD and tinypar) for local speech-to-text, running entirely on your device as a web app, installable PWA, or Tauri 2 desktop app.',
  },
  {
    question: 'Is OpenDocTTS really free and open source?',
    answer:
      'Yes. OpenDocTTS is licensed under Apache-2.0 with zero paid tiers, zero accounts, and zero telemetry. Its core engines — docx-editor and tinyasr — are Apache-2.0, Silero VAD is MIT, and Noto Sans Devanagari is SIL OFL 1.1. A build-time license check (npm run check:licenses) blocks proprietary Pro or telemetry packages from entering dependencies.',
  },
  {
    question: 'Does OpenDocTTS send my microphone audio or documents to any server?',
    answer:
      'No. Microphone audio is captured via an AudioWorklet into RAM, transcribed locally in a Web Worker using WebAssembly, and discarded immediately when you stop dictating. No audio recordings are saved and no document text ever leaves your device. Strict Content-Security-Policy headers lock connect-src to self, with zero analytics, cookies, or third-party CDNs.',
  },
  {
    question: 'Can I use OpenDocTTS completely offline without an internet connection?',
    answer:
      'Yes. After loading the site once (or using the one-click "Cache everything for offline use" button on /download) and downloading your preferred speech language pack (~30 MB compressed), OpenDocTTS runs offline in your browser, as an installed PWA, or as a native Tauri 2 desktop app.',
  },
  {
    question: 'Which languages does OpenDocTTS support for offline dictation?',
    answer:
      'OpenDocTTS supports 9 languages across 3 speech packs: English, Spanish, Italian, and Portuguese (en-es-it-pt, ~30.7 MB); Hindi, Marathi, and Urdu (hi-mr-ur, ~30.4 MB); and optional French and German (fr-de, ~30.8 MB). Core VAD and paragraph splitting add ~2.5 MB. One language is active per dictation session.',
  },
  {
    question: 'Can OpenDocTTS open, edit, and save real Microsoft Word (.docx) files?',
    answer:
      'Yes. OpenDocTTS edits .docx files directly with @docx-editor.dev (no lossy conversion), supporting headings, formatting, tables, images, hyperlinks, rulers, outline/find, and print/PDF export. It also validates incoming ZIP archives (magic bytes, max 5,000 entries, 25 MB compressed, 120 MB uncompressed) and includes a zero-dependency offline DOCX-to-Markdown exporter.',
  },
  {
    question: 'How does OpenDocTTS compare to Google Docs Voice Typing, Otter.ai, or Whisper desktop apps?',
    answer:
      'Unlike cloud tools (Google Docs Voice Typing, Otter.ai), OpenDocTTS requires no account, sends zero audio to remote servers, and works completely offline. Unlike standalone transcription utilities that only output plain text or SRT files, OpenDocTTS includes a full .docx word processor with live voice formatting commands. The trade-off is scope: OpenDocTTS currently supports 9 languages (one per session) and focuses on private dictation rather than cloud meeting bots or speaker diarization.',
  },
  {
    question: 'Does OpenDocTTS support Hindi and Marathi Unicode (Mangal / Devanagari)?',
    answer:
      'Yes. Selecting Hindi (hi) or Marathi (mr) automatically switches the editor font to Mangal, which is backed offline by self-hosted SIL OFL Noto Sans Devanagari (Regular and Bold) so Devanagari renders crisply on Windows, macOS, Linux, Android, and iOS without distributing proprietary mangal.ttf.',
  },
  {
    question: 'Where are my documents, autosaves, and speech models stored?',
    answer:
      'Documents, settings, vocabulary, snippets, and the last 10 autosaves per document are stored locally in IndexedDB (autosaving 2 seconds after edits and on window blur). Speech model packs are stored in OPFS (with Cache API fallback) after SHA-256 verification over decompressed bytes. Audio recordings are never stored.',
  },
  {
    question: 'How do I export my data or delete everything from my device?',
    answer:
      'Open Settings in OpenDocTTS to manage or delete individual speech model packs, click "Export everything" to download a local JSON backup of your documents and settings, or click "Delete everything on this device" to wipe local storage completely.',
  },
  {
    question: 'Which browsers and operating systems are supported?',
    answer:
      'OpenDocTTS works in Chrome, Edge, Brave, and Firefox on desktop (with multi-threaded WebAssembly when COOP/COEP headers are enabled), and Safari 16.4+ on macOS/iOS (automatic single-threaded fallback). Native desktop installers built with Tauri 2 target Windows (.exe, .msi), macOS (.dmg for Apple Silicon and Intel), and Linux (.AppImage, .deb). HTTPS or http://localhost is required for microphone and service worker APIs.',
  },
  {
    question: 'How can I verify that OpenDocTTS makes no external network requests?',
    answer:
      'Open your browser DevTools Network tab while creating, editing, saving, and dictating in OpenDocTTS. Once loaded and cached, you will observe zero requests leaving your own origin and zero uploads of document content or audio.',
  },
];

export const HOME_HIGHLIGHT_FAQS: readonly FaqEntry[] = CORE_FAQS.slice(0, 5);

export function buildSoftwareApplicationLd() {
  return {
    '@type': 'SoftwareApplication',
    '@id': `${SITE_URL}/#software`,
    name: SITE_NAME,
    alternateName: ['OpenDocTTS Offline Dictation', 'OpenDocTTS DOCX Writer'],
    description: SITE_DESCRIPTION,
    url: `${SITE_URL}/`,
    downloadUrl: `${SITE_URL}/download/`,
    installUrl: `${SITE_URL}/download/`,
    softwareVersion: SITE_VERSION,
    applicationCategory: 'ProductivityApplication',
    applicationSubCategory: 'Dictation & Word Processor',
    operatingSystem: 'Windows, macOS, Linux, Android, iOS, Web Browser',
    browserRequirements: 'Requires JavaScript, WebAssembly, and Web Audio API (Chrome, Edge, Brave, Firefox, Safari 16.4+).',
    isAccessibleForFree: true,
    license: SITE_LICENSE_URL,
    codeRepository: SITE_REPO_URL,
    image: OG_IMAGE_URL,
    screenshot: OG_IMAGE_URL,
    inLanguage: [...SUPPORTED_LANGUAGE_CODES],
    author: { '@id': `${SITE_URL}/#author` },
    publisher: { '@id': `${SITE_URL}/#author` },
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
    },
    featureList: [
      '100% on-device offline speech dictation via tinyasr WebAssembly and Silero VAD',
      'Zero cloud sync, zero accounts, zero analytics, zero audio uploads',
      'Full Microsoft Word (.docx) editing with tables, images, links, rulers, outline, and find',
      'Offline DOCX to Markdown (.md) and Print/PDF export',
      '9 supported dictation languages: English, Spanish, Italian, Portuguese, Hindi, Marathi, Urdu, French, German',
      'Localized home voice commands and 12 in-editor English voice formatting commands',
      'Custom vocabulary context biasing, text replacement rules, snippets, and filler-word cleanup',
      'Self-hosted fonts including SIL OFL Noto Sans Devanagari backing Mangal Unicode',
      'Crash-safe IndexedDB local autosave keeping the last 10 versions per document',
      'OPFS speech model cache with SHA-256 verification and one-click deletion',
      'Strict Content-Security-Policy (connect-src self), COOP/COEP isolation, and DOCX zip-bomb checks',
      'Installable PWA and native Tauri 2 desktop installers for Windows, macOS, and Linux',
    ],
    permissions: 'microphone (local RAM-only processing; camera and geolocation denied)',
    softwareHelp: {
      '@type': 'CreativeWork',
      url: `${SITE_URL}/help/`,
    },
  };
}

export function buildBaseGraph() {
  return [
    {
      '@type': 'Person',
      '@id': `${SITE_URL}/#author`,
      name: SITE_AUTHOR,
      url: SITE_AUTHOR_URL,
      sameAs: [SITE_AUTHOR_URL, SITE_REPO_URL],
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: `${SITE_URL}/`,
      description: SITE_DESCRIPTION,
      inLanguage: 'en',
      publisher: { '@id': `${SITE_URL}/#author` },
    },
  ];
}

export function buildBreadcrumbLd(items: ReadonlyArray<{ name: string; path: string }>) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

export function buildFaqLd(faqs: ReadonlyArray<FaqEntry>) {
  return {
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

export function buildTechArticleLd({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}) {
  const url = absoluteUrl(path);
  return {
    '@type': 'TechArticle',
    '@id': `${url}#article`,
    headline: title,
    description,
    url,
    mainEntityOfPage: url,
    inLanguage: 'en',
    image: OG_IMAGE_URL,
    author: { '@id': `${SITE_URL}/#author` },
    publisher: { '@id': `${SITE_URL}/#author` },
    about: { '@id': `${SITE_URL}/#software` },
  };
}

export function buildHowToLd({
  name,
  description,
  path,
  steps,
}: {
  name: string;
  description: string;
  path: string;
  steps: ReadonlyArray<{ name: string; text: string }>;
}) {
  const url = absoluteUrl(path);
  return {
    '@type': 'HowTo',
    '@id': `${url}#howto`,
    name,
    description,
    url,
    inLanguage: 'en',
    step: steps.map((s, idx) => ({
      '@type': 'HowToStep',
      position: idx + 1,
      name: s.name,
      text: s.text,
      url: `${url}#step-${idx + 1}`,
    })),
  };
}

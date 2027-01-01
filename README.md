<div align="center">

# OpenDocTTS

**Offline-first, privacy-first DOCX editor with on-device speech dictation.**

Write, format, open, and save real Microsoft Word (`.docx`) documents and dictate hands-free — completely on your device. No accounts. No cloud sync. No analytics. No audio uploads.

[![License: Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](#license--attributions)
[![Next.js](https://img.shields.io/badge/Next.js-15.5-black.svg)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-61dafb.svg)](https://react.dev/)
[![Tauri](https://img.shields.io/badge/Tauri-2.x-24c8db.svg)](https://v2.tauri.app/)
[![Privacy: Local-Only](https://img.shields.io/badge/privacy-100%25%20local-15803d.svg)](#privacy--security-architecture)

[**Features**](#features) · [**Architecture**](#architecture) · [**Quick Start**](#quick-start) · [**Languages & Models**](#languages--speech-models) · [**Voice Commands**](#voice-commands) · [**Desktop Releases**](#desktop-installers--releases) · [**Deployment**](#deployment) · [**Security**](#privacy--security-architecture)

</div>

---

## Overview

**OpenDocTTS** combines two open-licensed engines inside a single static Next.js application (also installable as a PWA or wrapped in Tauri 2 for native desktop installers):

| Engine | Role | License |
| --- | --- | --- |
| [`@docx-editor.dev`](https://github.com/eigenpal/docx-editor) (`core`, `react`, `fonts`, `i18n` pinned at `2.47.0`) | Faithful DOCX parsing, layout, editing, rulers, tables, images, links, outline/find, and save | Apache 2.0 |
| [`tinyasr`](https://github.com/dkaraush/tinyasr) (WebAssembly + INT4 Zipformer models) | Streaming on-device speech recognition, punctuation, word timestamps, context biasing | Apache 2.0 |
| [Silero VAD](https://github.com/snakers4/silero-vad) | On-device voice activity detection | MIT |
| `tinypar` | Automatic paragraph / line-break splitting for long dictations | Apache 2.0 |

> **Strict licensing guardrail:** EigenPal Pro Evaluation packages (`@docx-editor.dev/pro`, `editor-api`, `docx-to-pdf`, `telemetry`) are explicitly forbidden. `npm run check:licenses` runs on every build and CI run to guarantee none enter the dependency tree.

---

## Features

### Document Editing (Real `.docx` Round-Trip)
- **Full Word-like editor experience** — packaged `@docx-editor.dev/react` menu bar (`File · Format · Insert · Review · Help`), formatting toolbar, horizontal & vertical rulers, document outline & find pane, right-click context menu, tables, images, hyperlinks, and native print/PDF export.
- **No conversion loss** — opens and saves `.docx` files directly with client-side ZIP magic-byte, entry-count, compressed-size (`25 MB`), and uncompressed-size (`120 MB` zip-bomb) validation before parsing.
- **Drag & drop + File System Access API** — drag any `.docx` onto the landing screen or editor canvas, with graceful `<input type="file">` / download fallbacks across browsers.
- **Crash-safe local autosave** — saves to IndexedDB 2 seconds after the last change and on window blur, keeping the last 10 versions per document.
- **Self-hosted open-licensed fonts** — all 29 `@docx-editor.dev/fonts` faces plus SIL OFL **Noto Sans Devanagari** (`Regular` & `Bold`) are served same-origin from `/fonts/` with zero Google Fonts or CDN traffic.
- **Mangal Unicode support (Hindi & Marathi)** — `Mangal` and `Noto Sans Devanagari` appear directly in the font selector (backed offline by SIL OFL Noto Sans Devanagari so Devanagari renders crisply on Windows, macOS, Linux, Android, and iOS without redistributing proprietary `mangal.ttf`). Selecting Hindi (`hi`) or Marathi (`mr`) switches the editor font to `Mangal` automatically.
- **Renamed title UX** — crisp editable document-name box in the title bar (`Untitled` auto-selects on focus, `Enter` finishes and returns focus to the canvas).
- **Light / Dark / System themes** — follows OS preference or explicit choice in Settings.

### On-Device Speech Dictation
- **Simple voice-first landing page** — big color-coded microphone button, live audio level meter, localized voice-command chips, **Create a new doc**, **Open a doc**, and quick resume for your last local autosave.
- **Mic readiness indicator everywhere**:
  - **Muted gray (slashed):** model not downloaded / not loaded yet.
  - **Orange with progress ring:** downloading, verifying, or initializing the speech model (streaming byte-level progress, percentage, and `loaded / total` MB).
  - **Orange pulse:** busy with another operation (opening/saving a file, transcribing, muted, or no signal).
  - **Green:** ready to dictate or actively listening (crossed mic + red `×` badge + explicit **Stop** pill buttons).
- **Searchable language picker** — native-script language cards (`English`, `Español`, `Italiano`, `Português`, `हिन्दी`, `मराठी`, `اردو`, `Français`, `Deutsch`) showing live `Downloaded`, `~size`, or `Not bundled` status.
- **Local model manager** — view every downloaded model, exact disk usage (read via OPFS `file.size` without loading bytes into RAM), delete individual models, or clear all cached models without touching documents.
- **Cross-browser resilient audio & WASM**:
  - Spec-valid WebAssembly SIMD and Relaxed SIMD probes (works across Chrome, Edge, Firefox, and Safari).
  - Automatically loads `tinyasr-relaxed.wasm` when Relaxed SIMD is supported or falls back to single-threaded `tinyasr.wasm` (works even without COOP/COEP headers).
  - `AudioContext` auto-resumes and routes `AudioWorkletNode` through a zero-gain sink so microphone capture works consistently without feedback.
  - Inspects gzip magic bytes (`0x1f 0x8b`) before running `DecompressionStream('gzip')` so hosts serving `Content-Encoding: gzip` never double-decompress.
  - Graceful fallback when `crypto.subtle` is unavailable (plain HTTP LAN origins) or Cache API / OPFS are restricted in private browsing.
- **Smart writing aids (no generative AI bloat)** — custom vocabulary context biasing, text replacement rules, optional filler-word cleanup, reusable snippets, and local word / reading-time / dictated-word stats.

---

## Architecture

```text
opendoctts/
├── .github/workflows/release.yml   # Tag-triggered Tauri 2 release builds (Win/macOS/Linux)
├── public/
│   ├── audio/pcm-processor.js      # AudioWorklet: 16 kHz mono Float32 resampler + RMS meter
│   ├── fonts/                      # Self-hosted open-licensed fonts + Noto Sans Devanagari
│   ├── icons/ & favicon.ico        # PWA icons (192x192, 512x512, multi-size ICO)
│   ├── models/                     # manifest.json + vendored .gz model packs
│   ├── wasm/                       # tinyasr WebAssembly runtimes (st, st-relaxed, mt, mt-relaxed)
│   ├── manifest.webmanifest        # Standalone PWA manifest
│   └── sw.js                       # Offline-first shell service worker
├── scripts/
│   ├── bump-version.mjs            # Keeps package.json, tauri.conf.json & Cargo.toml in sync
│   ├── check-licenses.mjs          # Blocks forbidden Pro / telemetry dependencies
│   ├── serve-out.mjs               # Static server for out/ with COOP/COEP + CSP headers
│   ├── sync-fonts.mjs              # Mirrors @docx-editor.dev/fonts into public/fonts/
│   └── sync-tinyasr.mjs            # Downloads WASM & model packs (HuggingFace + GitHub fallback)
├── src/
│   ├── app/
│   │   ├── page.tsx                # Landing voice hub + overview strip + DocxEditor workspace
│   │   ├── help/page.tsx           # Help center & guides hub
│   │   ├── faq/page.tsx            # Frequently asked questions (FAQPage JSON-LD)
│   │   ├── compare/page.tsx        # Honest comparison vs cloud & desktop alternatives
│   │   ├── guides/                 # Getting started, voice commands, languages & offline setup
│   │   ├── about/page.tsx          # Detailed product & architecture overview
│   │   ├── download/page.tsx       # PWA, local, Vercel & desktop install guide
│   │   ├── privacy/page.tsx        # Storage inventory & verification guide
│   │   ├── licenses/page.tsx       # Third-party license notices
│   │   ├── robots.ts               # Search & AI retrieval crawler policy
│   │   ├── sitemap.ts              # Generated XML sitemap
│   │   ├── layout.tsx              # Root metadata, Open Graph, Twitter, JSON-LD, manifest
│   │   └── globals.css             # Responsive light/dark/system design tokens
│   ├── components/
│   │   ├── EditorWorkspace.tsx     # State machine: landing, editor, dictation, autosave, modals
│   │   ├── DocxSurface.tsx         # @docx-editor.dev/react wrapper + local/Devanagari font origins
│   │   ├── MicButton.tsx           # Readiness-colored mic button + progress ring + MicOffIcon
│   │   ├── LanguagePicker.tsx      # Searchable native-script language card picker
│   │   ├── SettingsDrawer.tsx      # Theme, language, aids, mic prefs, model manager, backup/wipe
│   │   ├── AppHeader.tsx           # Subpage navigation header
│   │   └── AppFooter.tsx           # Shared footer across all pages
│   ├── lib/
│   │   ├── dictation/              # Voice commands (editor & home), formatting, replacements, stats
│   │   ├── models/manifest.ts      # Manifest schema validator & size helpers
│   │   └── platform/               # Storage (IndexedDB), SpeechEngine (OPFS/Worker), DOCX validator
│   └── workers/
│       └── speech.worker.ts        # Web Worker hosting the tinyasr WebAssembly C API
├── src-tauri/                      # Tauri 2 desktop shell (Cargo.toml, tauri.conf.json, icons)
├── tests/core.test.ts              # Node built-in unit tests (commands, DOCX safety, SIMD, manifest)
├── next.config.mjs                 # Static export (`output: 'export'`, trailingSlash, no poweredBy)
└── vercel.json                     # Vercel build config + COOP/COEP + strict CSP + cache rules
```

### Data & Audio Flow

```text
Microphone (RAM only)
  └─▶ AudioWorklet (/audio/pcm-processor.js) ── 16 kHz mono Float32 + RMS meter
        └─▶ zero-copy transfer ─▶ Web Worker (speech.worker.ts)
              └─▶ tinyasr WASM (Silero VAD + INT4 Zipformer + tinypar)
                    └─▶ partial / commit / eou events ─▶ EditorWorkspace
                          └─▶ Home voice commands  OR  DocxEditor.exec(insertText)
                                └─▶ 2s debounced autosave ─▶ IndexedDB (local only)
```

---

## Quick Start

### Prerequisites
- **Node.js** `>= 20.0.0`
- **npm** `>= 10`

### Local Development

```bash
npm install
npm run sync:fonts      # copies 29 open-licensed fonts from @docx-editor.dev/fonts
npm run sync:models     # optional: downloads tinyasr WASM + default en-es-it-pt pack
npm run dev             # http://localhost:3000
```

> **Note:** Service worker offline caching is enabled in production builds only (`npm run build && npm run serve`), not during `npm run dev`.

### Production Build & Self-Hosting

```bash
npm run build           # runs license check, syncs fonts, exports static bundle to out/
npm run serve           # serves out/ at http://localhost:3000 with COOP/COEP + CSP headers
```

### Verification Suite

```bash
npm run version:check   # verifies package.json, tauri.conf.json, and Cargo.toml match
npm run typecheck       # tsc --noEmit
npm run verify          # license check + unit tests (node --test)
```

---

## Languages & Speech Models

Models are sourced from [`TelegramMessenger/TinyASR` on HuggingFace](https://huggingface.co/TelegramMessenger/TinyASR/tree/main/models) with fallback to [`dkaraush/tinyasr` on GitHub](https://github.com/dkaraush/tinyasr), verified with decompressed SHA-256 checksums recorded in `public/models/manifest.json`.

| Pack ID | Languages | Approx. Size (compressed) | Command |
| --- | --- | --- | --- |
| `en-es-it-pt` | English, Spanish, Italian, Portuguese | ~30.7 MB | `npm run sync:models` (default) |
| `hi-mr-ur` | Hindi, Marathi, Urdu | ~30.4 MB | `node scripts/sync-tinyasr.mjs --pack hi-mr-ur` |
| `fr-de` | French, German | ~30.8 MB | `node scripts/sync-tinyasr.mjs --pack fr-de` |
| *Required core* | `silero_vad.onnx.gz` + `tinypar.tpar.gz` | ~2.5 MB | Synced automatically with any pack |

Sync all configured packs at once:

```bash
node scripts/sync-tinyasr.mjs --all
```

> **One language per session:** `tinyasr` recognizes a single selected language per active session. Switching to a language in another pack cleanly stops the current session and prompts/loads the matching pack.

---

## Voice Commands

### Home Page Commands (Localized)
Displayed dynamically on the landing page for the selected language (and also clickable):

| Action | English (`en`) | Hindi (`hi`) | Marathi (`mr`) | Spanish (`es`) |
| --- | --- | --- | --- | --- |
| Create document | `"Create a document"` | `"नया दस्तावेज़ बनाओ"` | `"नवीन दस्तऐवज तयार करा"` | `"Crear un documento"` |
| Open document | `"Open a document"` | `"दस्तावेज़ खोलो"` | `"दस्तऐवज उघडा"` | `"Abrir un documento"` |
| Start dictation | `"Start dictation"` | `"डिक्टेशन शुरू करो"` | `"डिक्टेशन सुरू करा"` | `"Iniciar dictado"` |
| Stop listening | `"Stop listening"` | `"सुनना बंद करो"` | `"ऐकणे थांबवा"` | `"Dejar de escuchar"` |

*(Localized phrases are also defined for Urdu, Italian, Portuguese, French, and German in `src/lib/dictation/home-commands.ts`.)*

### In-Editor Commands (English, whole utterances between pauses)
- `new line` / `new paragraph`
- `delete that` / `undo` / `redo`
- `bold that` / `italic that`
- `heading one` / `heading two`
- `bullet list` / `numbered list`
- `insert snippet <NAME>`
- `stop listening`

Keyboard shortcut: **`Ctrl/Cmd + Shift + D`** toggles dictation anywhere.

---

## Privacy & Security Architecture

| Area | Guarantee |
| --- | --- |
| **Network requests** | `Content-Security-Policy` locks `connect-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, and `base-uri 'self'`. Zero third-party scripts, fonts, or telemetry. |
| **Cross-origin isolation** | `COOP: same-origin` and `COEP: require-corp` enabled in both `vercel.json` and `scripts/serve-out.mjs`. |
| **Permissions** | `Permissions-Policy: microphone=(self), camera=(), geolocation=()` and `Referrer-Policy: no-referrer`. |
| **MIME sniffing** | `X-Content-Type-Options: nosniff` on all responses with explicit `.wasm`, `.ttf`, `.otf`, `.ico` MIME types. |
| **Audio privacy** | Microphone audio stays strictly in RAM and is discarded immediately on stop. Echo cancellation, noise suppression, and auto-gain control default to off (configurable in Settings). |
| **Local storage** | Documents & last 10 autosaves live in IndexedDB. Speech models live in OPFS (Cache API fallback). **Export everything (JSON)** and **Delete everything on this device** are one click away in Settings. |
| **Untrusted `.docx` defense** | Validates ZIP magic bytes, entry count (`<= 5,000`), compressed size (`<= 25 MB`), and expanded size (`<= 120 MB`) before opening. |
| **Static server safety** | `scripts/serve-out.mjs` uses `path.resolve` with trailing separator checks to block directory traversal and sibling-prefix bypasses. |

### How to Verify Privacy Yourself
1. Open DevTools → **Network** while creating, editing, saving, and dictating.
2. Confirm **zero requests** leave your own origin (and zero requests happen at all after offline caching).

---

## Help Pages & AI Discovery (`llms.txt`)

- **Help Center & Guides:** `/help/`, `/faq/`, `/compare/`, `/guides/getting-started/`, `/guides/voice-commands/`, `/guides/languages/`, `/guides/offline-setup/`
- **Machine-Readable Docs:** [`public/llms.txt`](public/llms.txt) and [`public/llms-full.txt`](public/llms-full.txt)
- **Structured Data & Social Previews:** schema.org JSON-LD (`SoftwareApplication`, `WebSite`, `Person`, `FAQPage`, `HowTo`, `TechArticle`, `BreadcrumbList`), Open Graph & Twitter Cards (`public/og-image.png`, 1200×630), `robots.txt` (allowing search & AI retrieval crawlers), and `sitemap.xml`
- **Custom Domain Alignment:** set `NEXT_PUBLIC_SITE_URL=https://your-domain.example` during `npm run build` to align canonical URLs, Open Graph URLs, JSON-LD `@id` values, `sitemap.xml`, `robots.txt`, and `out/llms*.txt` automatically. (Vercel production URLs are auto-detected via `VERCEL_PROJECT_PRODUCTION_URL`.)

---

## Deployment

### Vercel (One-Click Static Export)
`vercel.json` is preconfigured with `framework: "nextjs"`, `buildCommand: "node scripts/sync-tinyasr.mjs --pack hi-mr-ur && npm run build"`, immutable caching on `/models/*.gz` and `/wasm/*`, `no-cache` on `/models/manifest.json` and `/sw.js`, and full COOP/COEP + CSP headers. (Vercel's Next.js builder detects `output: 'export'` in `next.config.mjs` automatically.)

1. Push this repository to GitHub/GitLab/Bitbucket.
2. Import the project into Vercel — no environment variables or database required.
3. Visit the deployed HTTPS URL once while online to cache the PWA shell.

### Any Static Host / Docker / Nginx
Run `npm run build` and serve the generated `out/` directory with these response headers:
- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Embedder-Policy: require-corp`
- `Referrer-Policy: no-referrer`
- `X-Content-Type-Options: nosniff`
- `Permissions-Policy: microphone=(self), camera=(), geolocation=()`
- `Content-Security-Policy: default-src 'self'; connect-src 'self'; script-src 'self' 'wasm-unsafe-eval' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; worker-src 'self' blob:; font-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`
- `Cache-Control: no-cache` for `/sw.js` and `/models/manifest.json`
- `Cache-Control: public, max-age=31536000, immutable` for `/models/*.gz` and `/wasm/*.wasm`

---

## Desktop Installers & Releases

Native self-contained desktop installers are built automatically via **Tauri 2** and [`.github/workflows/release.yml`](.github/workflows/release.yml):

| Platform | Output Formats | Runner |
| --- | --- | --- |
| Windows | `.msi` (WiX) & `.exe` (NSIS) | `windows-latest` |
| macOS | `.dmg` (Apple Silicon & Intel) | `macos-latest` |
| Linux | `.AppImage` & `.deb` | `ubuntu-22.04` |

### Cutting a Release

```bash
npm run version:bump -- patch   # or minor / major / 0.2.0
git add package.json src-tauri/tauri.conf.json src-tauri/Cargo.toml
git commit -m "chore: release v0.1.1"
git tag v0.1.1
git push origin main v0.1.1
```

The workflow automatically:
1. Verifies version parity across `package.json`, `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml`, and the Git tag.
2. Runs license checks, unit tests, and TypeScript typechecking.
3. Syncs self-contained `tinyasr` WASM runtimes and the English & Hindi offline model packs (selectable `full` or `lite` via manual `workflow_dispatch`).
4. Builds installers across all platforms and attaches them to a draft GitHub Release with auto-generated release notes.

---

## NPM Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start Next.js development server |
| `npm run build` | License check + font sync + static production export (`out/`) |
| `npm run serve` | Serve `out/` locally with COOP/COEP + CSP headers |
| `npm run sync:fonts` | Mirror `@docx-editor.dev/fonts` into `public/fonts/` |
| `npm run sync:models` | Download `tinyasr` WASM + default speech model pack + update checksums |
| `npm run typecheck` | Run `tsc --noEmit` |
| `npm run test` | Run unit tests via `node --experimental-strip-types --test` |
| `npm run check:licenses` | Fail build if forbidden Pro / telemetry packages exist |
| `npm run verify` | Run `check:licenses` + `test` |
| `npm run version:check` | Verify version alignment across web and Tauri configs |
| `npm run version:bump -- <arg>` | Bump version (`patch`, `minor`, `major`, or `X.Y.Z`) across all configs |

---

## Browser Compatibility

| Browser | DOCX Editing | On-Device Dictation | Multi-Threaded WASM | PWA Install |
| --- | :---: | :---: | :---: | :---: |
| Chrome / Edge / Brave (desktop) | Yes | Yes | Yes (with COOP/COEP) | Yes |
| Firefox (desktop) | Yes | Yes | Yes (with COOP/COEP) | Limited |
| Safari 16.4+ (macOS / iOS) | Yes | Yes | Single-threaded fallback | Add to Dock / Home Screen |

*Requires HTTPS or `http://localhost` for microphone access, service workers, and Web Crypto SHA-256 verification.*

---

## License & Attributions

- **OpenDocTTS**, **`docx-editor`** (`core`, `react`, `fonts`, `i18n`), and **`tinyasr`** (including models) are licensed under the **Apache License 2.0**.
- **Silero VAD** is licensed under the **MIT License**.
- **Noto Sans Devanagari** (used offline for `Mangal` / Devanagari rendering) is licensed under the **SIL Open Font License 1.1**.
- Bundled Latin substitute fonts (**Carlito**, **Caladea**, **Liberation**, **TeX Gyre Adventor**, **Selawik**) are open-licensed (OFL / GUST / Apache).
- **YODAS v3** dataset credit noted by `tinyasr` (**CC BY 3.0**).

See [`/licenses`](src/app/licenses/page.tsx) in the app for the complete third-party notices table.

---

<div align="center">
  Built with &hearts; by <a href="https://github.com/Shivvam">Shivvam</a>
</div>

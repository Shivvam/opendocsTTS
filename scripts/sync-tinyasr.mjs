#!/usr/bin/env node
/**
 * Downloads official tinyasr WebAssembly runtimes and model packs
 * (Apache-2.0 / Silero VAD MIT) from HuggingFace (TelegramMessenger/TinyASR)
 * with GitHub (dkaraush/tinyasr) fallback into public/wasm/ and public/models/,
 * then writes exact byte sizes and decompressed SHA-256 checksums into
 * public/models/manifest.json.
 *
 * Usage:
 *   node scripts/sync-tinyasr.mjs                  # required + default en-es-it-pt pack + WASM
 *   node scripts/sync-tinyasr.mjs --pack hi-mr-ur  # also download a specific pack
 *   node scripts/sync-tinyasr.mjs --all            # also download hi-mr-ur and fr-de packs
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const REPO = 'dkaraush/tinyasr';
const HF_REPO = 'TelegramMessenger/TinyASR';
const REF = process.env.TINYASR_REF || 'main';
const DOWNLOAD_ALL = process.argv.includes('--all');
const packArgIdx = process.argv.indexOf('--pack');
const REQUESTED_PACK = packArgIdx >= 0 ? process.argv[packArgIdx + 1] : null;

const MODELS_DIR = path.join(process.cwd(), 'public/models');
const WASM_DIR = path.join(process.cwd(), 'public/wasm');
const MANIFEST_PATH = path.join(MODELS_DIR, 'manifest.json');

// Only fetch the single-threaded WASM runtimes actually loaded by speech.worker.ts
// (saves ~1.8 MB from builds, Vercel, and desktop installers).
const WASM_FILES = [
  'tinyasr.wasm',
  'tinyasr-relaxed.wasm',
];

const UNUSED_WASM_FILES = [
  'tinyasr-mt.wasm',
  'tinyasr-mt-relaxed.wasm',
];

const MODEL_SPEC = {
  requiredComponents: [
    {
      id: 'silero_vad',
      label: 'Silero VAD',
      role: 'vad',
      remote: 'models/silero_vad.onnx.gz',
      file: '/models/silero_vad.onnx.gz',
      compressedBytes: 1936861,
      license: 'MIT',
    },
    {
      id: 'tinypar',
      label: 'tinypar paragraph splitter',
      role: 'paragraph',
      remote: 'models/tinypar.tpar.gz',
      file: '/models/tinypar.tpar.gz',
      compressedBytes: 714848,
      license: 'Apache-2.0',
    },
  ],
  packs: [
    {
      id: 'en-es-it-pt',
      label: 'English, Spanish, Italian, Portuguese',
      languages: ['en', 'es', 'it', 'pt'],
      default: true,
      remote: 'models/en-es-it-pt.tzf.gz',
      file: '/models/en-es-it-pt.tzf.gz',
      compressedBytes: 32201841,
      license: 'Apache-2.0',
    },
    {
      id: 'hi-mr-ur',
      label: 'Hindi, Marathi, Urdu',
      languages: ['hi', 'mr', 'ur'],
      default: false,
      remote: 'models/hi-mr-ur.tzf.gz',
      file: '/models/hi-mr-ur.tzf.gz',
      compressedBytes: 31845599,
      license: 'Apache-2.0',
    },
    {
      id: 'fr-de',
      label: 'French, German',
      languages: ['fr', 'de'],
      default: false,
      remote: 'models/fr-de.tzf.gz',
      file: '/models/fr-de.tzf.gz',
      compressedBytes: 32274593,
      license: 'Apache-2.0',
    },
  ],
};

function sha256Hex(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

async function downloadFile(remotePath, destPath, preferHuggingFace = false) {
  const hfUrl = `https://huggingface.co/${HF_REPO}/resolve/${REF}/${remotePath}`;
  const ghUrl = `https://raw.githubusercontent.com/${REPO}/${REF}/${remotePath}`;
  const urls = preferHuggingFace ? [hfUrl, ghUrl] : [ghUrl];
  let lastErr = null;
  for (const url of urls) {
    try {
      console.log(`Downloading ${url} ...`);
      const res = await fetch(url);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const buf = Buffer.from(await res.arrayBuffer());
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      fs.writeFileSync(destPath, buf);
      console.log(`  Saved ${path.relative(process.cwd(), destPath)} (${(buf.byteLength / 1024 / 1024).toFixed(2)} MB)`);
      return buf;
    } catch (err) {
      lastErr = err;
      console.warn(`  Failed from ${url}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  throw lastErr ?? new Error(`Failed to download ${remotePath}`);
}

async function main() {
  fs.mkdirSync(MODELS_DIR, { recursive: true });
  fs.mkdirSync(WASM_DIR, { recursive: true });

  // Remove stale placeholder filenames if any.
  for (const stale of ['tinypar.bin.gz', 'en-es-it-pt.bin.gz', 'hi-mr-ur.bin.gz', 'fr-de.bin.gz']) {
    const stalePath = path.join(MODELS_DIR, stale);
    if (fs.existsSync(stalePath)) fs.unlinkSync(stalePath);
  }
  // Prune unused multi-threaded WASM runtimes that speech.worker.ts does not load.
  for (const unused of UNUSED_WASM_FILES) {
    const unusedPath = path.join(WASM_DIR, unused);
    if (fs.existsSync(unusedPath)) {
      fs.unlinkSync(unusedPath);
      console.log(`Removed unused ${path.relative(process.cwd(), unusedPath)}.`);
    }
  }

  // 1. Download WASM binaries (skip if already present).
  for (const name of WASM_FILES) {
    const dest = path.join(WASM_DIR, name);
    if (!fs.existsSync(dest)) {
      await downloadFile(`web/${name}`, dest);
    }
  }

  // 2. Download required + default (or all) model packs and record checksums.
  const requiredComponents = [];
  for (const item of MODEL_SPEC.requiredComponents) {
    const dest = path.join(MODELS_DIR, path.basename(item.file));
    const buf = fs.existsSync(dest)
      ? fs.readFileSync(dest)
      : await downloadFile(item.remote, dest, true);
    const decompressed = zlib.gunzipSync(buf);
    requiredComponents.push({
      id: item.id,
      label: item.label,
      role: item.role,
      file: item.file,
      compressedBytes: buf.byteLength,
      license: item.license,
      sha256: sha256Hex(decompressed),
    });
  }

  const packs = [];
  for (const pack of MODEL_SPEC.packs) {
    const dest = path.join(MODELS_DIR, path.basename(pack.file));
    const shouldFetch = pack.default || DOWNLOAD_ALL || REQUESTED_PACK === pack.id;
    let compressedBytes = pack.compressedBytes;
    let sha256 = 'REPLACE_WITH_VERIFIED_SHA256';
    if (shouldFetch || fs.existsSync(dest)) {
      const buf = fs.existsSync(dest)
        ? fs.readFileSync(dest)
        : await downloadFile(pack.remote, dest, true);
      const decompressed = zlib.gunzipSync(buf);
      compressedBytes = buf.byteLength;
      sha256 = sha256Hex(decompressed);
    }
    packs.push({
      id: pack.id,
      label: pack.label,
      languages: pack.languages,
      default: pack.default,
      file: pack.file,
      compressedBytes,
      license: pack.license,
      sha256,
    });
  }

  const manifest = {
    schemaVersion: 1,
    updatedAt: new Date().toISOString().slice(0, 10),
    note: `Synced from https://github.com/${REPO} (${REF}). SHA-256 digests are computed over decompressed model bytes.`,
    requiredComponents,
    packs,
  };
  fs.writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Updated ${path.relative(process.cwd(), MANIFEST_PATH)}.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

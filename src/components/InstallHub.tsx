'use client';

import { useCallback, useEffect, useState } from 'react';
import { formatBytes } from '../lib/models/manifest';
import {
  detectSpeechCapabilities,
  getWasmUrlForVariant,
} from '../lib/platform/speech';

const RELEASES_LATEST_URL = 'https://github.com/Shivvam/opendocsTTS/releases/latest';
const RELEASES_ALL_URL = 'https://github.com/Shivvam/opendocsTTS/releases';

type DetectedOs = 'windows' | 'macos-arm64' | 'macos-x64' | 'linux' | 'mobile' | 'unknown';

interface SwManifest {
  appShell: string[];
  editorAssets: string[];
  offlineFonts: string[];
  packagedFonts: string[];
  wasm: string[];
  sizes: {
    appShellBytes: number;
    editorAssetsBytes: number;
    offlineFontsBytes: number;
    packagedFontsBytes: number;
    wasmBytes: number;
  };
}

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const PLATFORM_INFO: Record<
  'windows' | 'macos-arm64' | 'macos-x64' | 'linux',
  { label: string; formats: string; note: string }
> = {
  windows: {
    label: 'Windows',
    formats: '.exe (NSIS setup) · .msi (WiX)',
    note: '64-bit Windows 10/11',
  },
  'macos-arm64': {
    label: 'macOS (Apple Silicon)',
    formats: '.dmg (aarch64)',
    note: 'M1 / M2 / M3 / M4 Macs',
  },
  'macos-x64': {
    label: 'macOS (Intel)',
    formats: '.dmg (x86_64)',
    note: 'Intel-based Macs',
  },
  linux: {
    label: 'Linux',
    formats: '.AppImage · .deb',
    note: 'x86_64 portable AppImage or Debian/Ubuntu package',
  },
};

const LOCAL_CMD = `git clone https://github.com/Shivvam/opendocsTTS.git
cd opendocsTTS
npm install
npm run build
npm run serve`;

async function detectPlatform(): Promise<DetectedOs> {
  if (typeof navigator === 'undefined') return 'unknown';
  const ua = navigator.userAgent.toLowerCase();
  if (/android|iphone|ipad|ipod/.test(ua)) return 'mobile';
  if (ua.includes('win')) return 'windows';
  if (ua.includes('linux')) return 'linux';
  if (ua.includes('mac')) {
    const nav = navigator as Navigator & {
      userAgentData?: { getHighEntropyValues?: (hints: string[]) => Promise<{ architecture?: string }> };
    };
    try {
      const high = await nav.userAgentData?.getHighEntropyValues?.(['architecture']);
      if (high?.architecture === 'arm') return 'macos-arm64';
      if (high?.architecture === 'x86') return 'macos-x64';
    } catch {
      // Fallback below.
    }
    // Modern Apple Silicon Safari/Chrome reports arm64 or MacIntel; default to Apple Silicon.
    return 'macos-arm64';
  }
  return 'unknown';
}

export function InstallHub() {
  const [os, setOs] = useState<DetectedOs>('unknown');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalledPwa, setIsInstalledPwa] = useState(false);
  const [pwaMessage, setPwaMessage] = useState<string | null>(null);

  const [swManifest, setSwManifest] = useState<SwManifest | null>(null);
  const [offlineStatus, setOfflineStatus] = useState<'idle' | 'checking' | 'warming' | 'ready' | 'error'>('checking');
  const [offlineSummary, setOfflineSummary] = useState<string>('');
  const [includeAllFonts, setIncludeAllFonts] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const checkOfflineStatus = useCallback(async (manifest: SwManifest | null) => {
    if (!manifest || typeof caches === 'undefined') {
      setOfflineStatus('idle');
      setOfflineSummary('Offline cache status is available over HTTPS or localhost.');
      return;
    }
    try {
      const caps = detectSpeechCapabilities();
      const wasmUrl = getWasmUrlForVariant(caps.variant);
      const requiredUrls = [
        ...manifest.appShell,
        ...manifest.editorAssets,
        ...manifest.offlineFonts,
        ...(wasmUrl ? [wasmUrl] : []),
      ];
      let cachedCount = 0;
      for (const url of requiredUrls) {
        if (await caches.match(url)) cachedCount++;
      }
      if (cachedCount === requiredUrls.length && requiredUrls.length > 0) {
        setOfflineStatus('ready');
        setOfflineSummary(
          `All ${requiredUrls.length} core, editor, font, and speech runtime files are cached locally for offline use.`,
        );
      } else {
        setOfflineStatus('idle');
        setOfflineSummary(
          `${cachedCount} of ${requiredUrls.length} offline files cached. Click below to download everything now.`,
        );
      }
    } catch {
      setOfflineStatus('idle');
      setOfflineSummary('Click below to cache all app files for zero-internet execution.');
    }
  }, []);

  useEffect(() => {
    void detectPlatform().then(setOs);

    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setIsInstalledPwa(Boolean(standalone));

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalledPwa(true);
      setInstallPrompt(null);
      setPwaMessage('OpenDocTTS is installed on this device.');
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);

    fetch('/sw-manifest.json', { cache: 'no-cache' })
      .then((res) => (res.ok ? (res.json() as Promise<SwManifest>) : null))
      .then((m) => {
        setSwManifest(m);
        return checkOfflineStatus(m);
      })
      .catch(() => {
        setOfflineStatus('idle');
        setOfflineSummary('Build a production bundle (npm run build && npm run serve) to enable full offline caching.');
      });

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, [checkOfflineStatus]);

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const { outcome } = await installPrompt.userChoice;
    if (outcome === 'accepted') {
      setPwaMessage('Installing OpenDocTTS…');
      setInstallPrompt(null);
    } else {
      setPwaMessage('Install dismissed — you can install anytime from your browser menu.');
    }
  };

  const handleWarmOffline = async () => {
    if (!swManifest || typeof caches === 'undefined') return;
    setOfflineStatus('warming');
    try {
      const caps = detectSpeechCapabilities();
      const wasmUrl = getWasmUrlForVariant(caps.variant);
      const urls = [
        ...swManifest.appShell,
        ...swManifest.editorAssets,
        ...swManifest.offlineFonts,
        ...(wasmUrl ? [wasmUrl] : []),
        ...(includeAllFonts ? swManifest.packagedFonts : []),
      ];

      // Ask active Service Worker if available; otherwise populate Cache Storage directly.
      const reg =
        'serviceWorker' in navigator
          ? await navigator.serviceWorker.getRegistration()
          : undefined;
      if (reg?.active) {
        await new Promise<void>((resolve) => {
          const ch = new MessageChannel();
          ch.port1.onmessage = () => resolve();
          reg.active!.postMessage({ type: 'WARM_CACHE', urls }, [ch.port2]);
          setTimeout(resolve, 15000);
        });
      } else {
        const assetCache = await caches.open('opendoctts-assets-v1');
        const shellCache = await caches.open('opendoctts-shell-v5');
        await Promise.allSettled(
          urls.map(async (url) => {
            const target =
              url.startsWith('/_next/static/') ||
              url.startsWith('/wasm/') ||
              url.startsWith('/fonts/') ||
              url.startsWith('/icons/') ||
              url.startsWith('/audio/')
                ? assetCache
                : shellCache;
            if (await target.match(url)) return;
            const res = await fetch(url, { credentials: 'same-origin' });
            if (res.ok && res.type === 'basic') {
              await target.put(url, res);
            }
          }),
        );
      }
      await checkOfflineStatus(swManifest);
    } catch {
      setOfflineStatus('error');
      setOfflineSummary('Unable to cache all offline files. Check your connection and retry.');
    }
  };

  const handleCopyCmd = async () => {
    try {
      await navigator.clipboard.writeText(LOCAL_CMD);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 2000);
    } catch {
      setCopiedCmd(false);
    }
  };

  const recommendedKey =
    os === 'windows' || os === 'macos-arm64' || os === 'macos-x64' || os === 'linux'
      ? os
      : null;
  const recommended = recommendedKey ? PLATFORM_INFO[recommendedKey] : null;
  const otherKeys = (
    Object.keys(PLATFORM_INFO) as Array<keyof typeof PLATFORM_INFO>
  ).filter((k) => k !== recommendedKey);

  const coreOfflineBytes = swManifest
    ? swManifest.sizes.appShellBytes +
      swManifest.sizes.editorAssetsBytes +
      swManifest.sizes.offlineFontsBytes +
      Math.round(swManifest.sizes.wasmBytes / 2)
    : 0;
  const extraFontsBytes = swManifest ? swManifest.sizes.packagedFontsBytes : 0;

  return (
    <div className="install-hub">
      <div className="card install-hero-card">
        <div className="install-hero-card__body">
          <span className="badge">Recommended for your device</span>
          <h2 style={{ margin: '0.45rem 0 0.25rem' }}>
            {recommended
              ? `Download OpenDocTTS for ${recommended.label}`
              : 'Get OpenDocTTS Desktop or App'}
          </h2>
          <p style={{ margin: 0, color: 'var(--muted)', fontSize: '0.92rem' }}>
            {recommended
              ? `${recommended.formats} — ${recommended.note}. Runs completely offline with local fonts & speech engine.`
              : 'Install directly as a standalone offline app in your browser, or grab a native desktop installer from GitHub Releases.'}
          </p>
          <div className="install-actions">
            {os !== 'mobile' && (
              <a
                href={RELEASES_LATEST_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary landing-action-btn"
                style={{ textDecoration: 'none' }}
              >
                {recommended
                  ? `Download for ${recommended.label}`
                  : 'Download latest release'}
              </a>
            )}
            {installPrompt && !isInstalledPwa && (
              <button
                type="button"
                className={`btn ${os === 'mobile' ? 'btn-primary' : ''} landing-action-btn`}
                onClick={() => void handleInstallPwa()}
              >
                Install as App (1-Click)
              </button>
            )}
            <a
              href={RELEASES_ALL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn landing-action-btn"
              style={{ textDecoration: 'none' }}
            >
              All releases &amp; versions
            </a>
          </div>
          {isInstalledPwa && (
            <p className="guide-note" style={{ color: 'var(--ok)', fontWeight: 600 }}>
              OpenDocTTS is already installed as an app on this device.
            </p>
          )}
          {pwaMessage && <p className="guide-note">{pwaMessage}</p>}
          <p className="guide-note">
            Note: native installers are attached to GitHub Releases whenever a version tag is
            published. On Windows, the slim installer uses the OS WebView2 bootstrapper.
          </p>
        </div>
      </div>

      <div className="card">
        <div className="install-offline-header">
          <div>
            <h2 style={{ margin: 0 }}>Run without internet (Web / PWA)</h2>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.9rem', color: 'var(--muted)' }}>
              {offlineSummary || 'Checking local offline cache…'}
            </p>
          </div>
          <span
            className={`badge ${
              offlineStatus === 'ready' ? 'install-badge--ready' : ''
            }`}
          >
            {offlineStatus === 'ready'
              ? 'Offline ready'
              : offlineStatus === 'warming'
                ? 'Caching…'
                : 'Not fully cached'}
          </span>
        </div>

        {swManifest && (
          <div className="install-sizes">
            <div>
              <strong>Core + editor + WASM:</strong>{' '}
              {formatBytes(coreOfflineBytes)} raw (~{formatBytes(Math.round(coreOfflineBytes * 0.36))} over gzip)
            </div>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.86rem' }}>
              <input
                type="checkbox"
                checked={includeAllFonts}
                onChange={(e) => setIncludeAllFonts(e.target.checked)}
              />
              Also pre-cache all 29 document fonts (+{formatBytes(extraFontsBytes)}) for offline Word fidelity
            </label>
          </div>
        )}

        <div className="install-actions" style={{ marginTop: '0.75rem' }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!swManifest || offlineStatus === 'warming'}
            onClick={() => void handleWarmOffline()}
          >
            {offlineStatus === 'warming'
              ? 'Caching offline files…'
              : offlineStatus === 'ready' && !includeAllFonts
                ? 'Refresh offline cache'
                : 'Cache everything for offline use'}
          </button>
          <span className="guide-note" style={{ margin: 0 }}>
            Optional speech language packs (~33 MB each) are downloaded separately in the mic dialog.
          </span>
        </div>
      </div>

      <div className="card">
        <h2>Other desktop platforms</h2>
        <div className="install-platform-grid">
          {otherKeys.map((key) => {
            const info = PLATFORM_INFO[key];
            return (
              <div key={key} className="install-platform-tile">
                <div>
                  <div style={{ fontWeight: 700 }}>{info.label}</div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--muted)' }}>
                    {info.formats}
                  </div>
                </div>
                <a
                  href={RELEASES_LATEST_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn"
                  style={{ textDecoration: 'none' }}
                >
                  Download
                </a>
              </div>
            );
          })}
        </div>
      </div>

      <div className="card">
        <div className="install-offline-header">
          <h2 style={{ margin: 0 }}>Quick self-host (runs locally without internet)</h2>
          <button type="button" className="btn" onClick={() => void handleCopyCmd()}>
            {copiedCmd ? 'Copied!' : 'Copy command'}
          </button>
        </div>
        <pre className="code-block">
          <code>{LOCAL_CMD}</code>
        </pre>
        <p className="guide-note">
          Requires Node.js 20+. <code>npm run serve</code> serves <code>out/</code> with gzip
          compression, ETag caching, immutable headers, COOP/COEP, and CSP.
        </p>
      </div>
    </div>
  );
}

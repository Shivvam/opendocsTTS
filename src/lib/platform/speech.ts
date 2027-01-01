import {
  fetchManifest,
  getPackAssets,
  isPlaceholderChecksum,
} from '../models/manifest';
import type {
  ModelAsset,
  ModelManifest,
  SpeechEngine,
  SpeechEvent,
  SpeechStartOptions,
} from './types';

export interface CachedModelEntry {
  id: string;
  label: string;
  kind: 'required' | 'pack';
  file: string;
  sizeBytes: number;
  cached: boolean;
  bundled: boolean;
  languages?: string[];
}

export interface ModelLoadProgress {
  /** Normalized progress in [0, 1]. */
  progress: number;
  loadedBytes: number;
  totalBytes: number;
  assetLabel: string;
  phase: 'downloading' | 'verifying' | 'ready';
}

export class ModelUnavailableError extends Error {
  readonly code = 'models_not_bundled';
  readonly missingFiles: string[];

  constructor(missingFiles: string[]) {
    super(
      `Speech model files are not bundled on this server yet (${missingFiles.join(', ')}).`,
    );
    this.name = 'ModelUnavailableError';
    this.missingFiles = missingFiles;
  }
}

export interface SpeechCapabilities {
  wasm: boolean;
  wasmSimd: boolean;
  relaxedSimd: boolean;
  threads: boolean;
  maxThreads: number;
  microphone: boolean;
  opfs: boolean;
  variant: 'mt-relaxed' | 'mt' | 'st-relaxed' | 'st' | 'unsupported';
  /** Runtime variant actually executed by speech.worker.ts (single-threaded WASM). */
  runtimeVariant: 'st-relaxed' | 'st' | 'unsupported';
}

export function getWasmUrlForVariant(variant: SpeechCapabilities['variant']): string | null {
  if (variant === 'unsupported') return null;
  return variant === 'mt-relaxed' || variant === 'st-relaxed'
    ? '/wasm/tinyasr-relaxed.wasm'
    : '/wasm/tinyasr.wasm';
}

const CACHE_NAME = 'opendoctts-models-v1';

// Minimal spec-valid WASM SIMD probe module:
// (func (result v128) (i8x16.splat (i32.const 0)))
export const SIMD_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0,
  1, 5, 1, 96, 0, 1, 123,
  3, 2, 1, 0,
  10, 8, 1, 6, 0, 65, 0, 253, 15, 11,
]);

// Minimal spec-valid WASM Relaxed SIMD probe module:
// (func (param v128 v128 v128) (result v128) (f32x4.relaxed_madd ...))
export const RELAXED_SIMD_PROBE = new Uint8Array([
  0, 97, 115, 109, 1, 0, 0, 0,
  1, 8, 1, 96, 3, 123, 123, 123, 1, 123,
  3, 2, 1, 0,
  10, 13, 1, 11, 0, 32, 0, 32, 1, 32, 2, 253, 133, 2, 11,
]);

function safeValidateWasm(bytes: Uint8Array<ArrayBuffer>): boolean {
  try {
    return (
      typeof WebAssembly !== 'undefined' &&
      typeof WebAssembly.validate === 'function' &&
      WebAssembly.validate(bytes)
    );
  } catch {
    return false;
  }
}

export function detectSpeechCapabilities(): SpeechCapabilities {
  const wasm = typeof WebAssembly !== 'undefined';
  const wasmSimd = wasm && safeValidateWasm(SIMD_PROBE);
  const relaxedSimd = wasmSimd && safeValidateWasm(RELAXED_SIMD_PROBE);
  const threads =
    typeof SharedArrayBuffer !== 'undefined' &&
    typeof crossOriginIsolated !== 'undefined' &&
    crossOriginIsolated;
  const maxThreads = threads
    ? Math.min(4, Math.max(1, (typeof navigator !== 'undefined' && navigator.hardwareConcurrency) || 1))
    : 1;
  const microphone =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia);
  const opfs =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.storage?.getDirectory);

  let variant: SpeechCapabilities['variant'] = 'unsupported';
  let runtimeVariant: SpeechCapabilities['runtimeVariant'] = 'unsupported';
  if (wasmSimd) {
    if (threads && relaxedSimd) variant = 'mt-relaxed';
    else if (threads) variant = 'mt';
    else if (relaxedSimd) variant = 'st-relaxed';
    else variant = 'st';
    runtimeVariant = relaxedSimd ? 'st-relaxed' : 'st';
  }

  return { wasm, wasmSimd, relaxedSimd, threads, maxThreads, microphone, opfs, variant, runtimeVariant };
}

let warnedNoSubtleCrypto = false;

async function sha256Hex(buffer: ArrayBuffer): Promise<string | null> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle || typeof subtle.digest !== 'function') {
    if (!warnedNoSubtleCrypto) {
      warnedNoSubtleCrypto = true;
      console.warn(
        'Web Crypto (crypto.subtle) is unavailable in this context (use HTTPS or localhost for SHA-256 verification). Skipping digest check; WASM loader will still validate model structure.',
      );
    }
    return null;
  }
  const digest = await subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function readCachedAsset(id: string): Promise<ArrayBuffer | null> {
  if (typeof navigator !== 'undefined' && navigator.storage?.getDirectory) {
    try {
      const root = await navigator.storage.getDirectory();
      const dir = await root.getDirectoryHandle('models', { create: false });
      const file = await dir.getFileHandle(id, { create: false });
      return await (await file.getFile()).arrayBuffer();
    } catch {
      // Cache miss or OPFS unavailable.
    }
  }
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      const res = await cache.match(`/models/__cached__/${id}`);
      if (res) return res.arrayBuffer();
    } catch {
      // Cache API unavailable (e.g. private browsing restrictions).
    }
  }
  return null;
}

async function writeCachedAsset(id: string, data: ArrayBuffer): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.storage?.getDirectory) {
    try {
      const root = await navigator.storage.getDirectory();
      const dir = await root.getDirectoryHandle('models', { create: true });
      const file = await dir.getFileHandle(id, { create: true });
      const writable = await file.createWritable();
      await writable.write(data);
      await writable.close();
      return;
    } catch {
      // Fall back to Cache API.
    }
  }
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(
        `/models/__cached__/${id}`,
        new Response(data, { headers: { 'Content-Type': 'application/octet-stream' } }),
      );
    } catch {
      // Private browsing / quota restriction — keep running in memory for this session.
    }
  }
}

async function getCachedAssetSize(id: string): Promise<number | null> {
  if (typeof navigator !== 'undefined' && navigator.storage?.getDirectory) {
    try {
      const root = await navigator.storage.getDirectory();
      const dir = await root.getDirectoryHandle('models', { create: false });
      const handle = await dir.getFileHandle(id, { create: false });
      const file = await handle.getFile();
      return file.size;
    } catch {
      // Cache miss or OPFS unavailable.
    }
  }
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      const res = await cache.match(`/models/__cached__/${id}`);
      if (res) {
        const len = Number(res.headers.get('content-length') || 0);
        if (len > 0) return len;
        return (await res.blob()).size;
      }
    } catch {
      // Cache API unavailable.
    }
  }
  return null;
}

export async function deleteCachedAsset(id: string): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.storage?.getDirectory) {
    try {
      const root = await navigator.storage.getDirectory();
      const dir = await root.getDirectoryHandle('models', { create: false });
      await dir.removeEntry(id);
    } catch {
      // Ignore if absent or unavailable.
    }
  }
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      await cache.delete(`/models/__cached__/${id}`);
    } catch {
      // Ignore if unavailable.
    }
  }
}

export async function listCachedModels(
  manifest: ModelManifest,
): Promise<CachedModelEntry[]> {
  const entries: CachedModelEntry[] = [];
  for (const item of manifest.requiredComponents) {
    const size = await getCachedAssetSize(item.id);
    entries.push({
      id: item.id,
      label: item.label,
      kind: 'required',
      file: item.file,
      sizeBytes: size ?? item.compressedBytes,
      cached: size !== null,
      bundled: !isPlaceholderChecksum(item.sha256),
    });
  }
  for (const pack of manifest.packs) {
    const size = await getCachedAssetSize(pack.id);
    entries.push({
      id: pack.id,
      label: pack.label,
      kind: 'pack',
      file: pack.file,
      sizeBytes: size ?? pack.compressedBytes,
      cached: size !== null,
      bundled: !isPlaceholderChecksum(pack.sha256),
      languages: pack.languages,
    });
  }
  return entries;
}

export async function deleteAllCachedModels(manifest: ModelManifest): Promise<void> {
  const ids = [
    ...manifest.requiredComponents.map((c) => c.id),
    ...manifest.packs.map((p) => p.id),
  ];
  await Promise.all(ids.map((id) => deleteCachedAsset(id)));
}

async function readAndDecompressGzip(
  response: Response,
  onChunk: (receivedBytes: number) => void,
): Promise<ArrayBuffer> {
  // Stream-decompress when possible so we never hold chunks[] + Blob + output
  // simultaneously in RAM (~3x peak memory for 30-40 MB language packs).
  if (response.body && typeof response.body.getReader === 'function') {
    const reader = response.body.getReader();
    const first = await reader.read();
    if (first.done || !first.value) {
      return new ArrayBuffer(0);
    }

    let received = first.value.byteLength;
    onChunk(received);

    const isGzip =
      typeof DecompressionStream !== 'undefined' &&
      first.value.byteLength >= 2 &&
      first.value[0] === 0x1f &&
      first.value[1] === 0x8b;

    const firstChunk = first.value;
    const progressStream = new ReadableStream<Uint8Array<ArrayBuffer>>({
      start(controller) {
        controller.enqueue(firstChunk.slice());
      },
      async pull(controller) {
        const { done, value } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        if (value && value.byteLength > 0) {
          received += value.byteLength;
          onChunk(received);
          controller.enqueue(value.slice());
        }
      },
      cancel(reason) {
        void reader.cancel(reason);
      },
    });

    if (isGzip) {
      return new Response(
        progressStream.pipeThrough(new DecompressionStream('gzip')),
      ).arrayBuffer();
    }
    return new Response(progressStream).arrayBuffer();
  }

  const buffer = await response.arrayBuffer();
  onChunk(buffer.byteLength);
  if (typeof DecompressionStream !== 'undefined' && buffer.byteLength >= 2) {
    const head = new Uint8Array(buffer, 0, 2);
    if (head[0] === 0x1f && head[1] === 0x8b) {
      const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
      return new Response(stream).arrayBuffer();
    }
  }
  return buffer;
}

export class WebSpeechEngine implements SpeechEngine {
  private listeners = new Set<(e: SpeechEvent) => void>();
  private worker: Worker | null = null;
  private stream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private silentGain: GainNode | null = null;
  private loadedPackId: string | null = null;

  subscribe(cb: (e: SpeechEvent) => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emit(event: SpeechEvent): void {
    for (const cb of this.listeners) cb(event);
  }

  async isPackCached(packId: string): Promise<boolean> {
    try {
      const manifest = await fetchManifest();
      const assets = getPackAssets(manifest, packId);
      // Check metadata size only so we never read ~75-80 MB into RAM just to probe cache.
      const sizes = await Promise.all(assets.map((asset) => getCachedAssetSize(asset.id)));
      return sizes.every((size) => size !== null && size > 0);
    } catch {
      return false;
    }
  }

  async load(
    packId: string,
    onProgress: (p: number) => void,
    onDetail?: (detail: ModelLoadProgress) => void,
  ): Promise<void> {
    const caps = detectSpeechCapabilities();
    if (caps.variant === 'unsupported') {
      throw new Error(
        'On-device dictation requires WebAssembly SIMD (Chrome, Edge, Firefox, or Safari). The editor remains fully usable.',
      );
    }

    const manifest = await fetchManifest();
    const assets: ModelAsset[] = getPackAssets(manifest, packId);
    const total = Math.max(
      1,
      assets.reduce((s, a) => s + a.compressedBytes, 0),
    );
    let completed = 0;

    const emitProgress = (
      loadedBytes: number,
      assetLabel: string,
      phase: ModelLoadProgress['phase'],
    ) => {
      const clampedLoaded = Math.min(total, Math.max(0, loadedBytes));
      const progress = Math.min(1, clampedLoaded / total);
      onProgress(progress);
      onDetail?.({
        progress,
        loadedBytes: clampedLoaded,
        totalBytes: total,
        assetLabel,
        phase,
      });
    };

    let asrBytes: ArrayBuffer | null = null;
    let vadBytes: ArrayBuffer | null = null;
    let paraBytes: ArrayBuffer | null = null;

    for (const asset of assets) {
      let data = await readCachedAsset(asset.id);
      if (!data) {
        emitProgress(completed, asset.label, 'downloading');
        const res = await fetch(asset.file, { cache: 'force-cache' });
        const contentType = (res.headers.get('content-type') || '').toLowerCase();
        if (res.status === 404 || contentType.includes('text/html')) {
          throw new ModelUnavailableError([asset.file]);
        }
        if (!res.ok) {
          throw new Error(
            `Unable to download ${asset.label} (HTTP ${res.status}). Check your connection and try again.`,
          );
        }
        const decompressed = await readAndDecompressGzip(res, (received) => {
          const assetLoaded = Math.min(asset.compressedBytes, received);
          emitProgress(completed + assetLoaded, asset.label, 'downloading');
        });
        emitProgress(completed + asset.compressedBytes, asset.label, 'verifying');
        if (!isPlaceholderChecksum(asset.sha256)) {
          const actual = await sha256Hex(decompressed);
          if (actual !== null && actual.toLowerCase() !== asset.sha256.toLowerCase()) {
            throw new Error(
              `Integrity check failed for ${asset.label}. The downloaded file appears corrupted — please retry.`,
            );
          }
        }
        await writeCachedAsset(asset.id, decompressed);
        data = decompressed;
      } else if (!isPlaceholderChecksum(asset.sha256)) {
        emitProgress(completed, asset.label, 'verifying');
        const actual = await sha256Hex(data);
        if (actual !== null && actual.toLowerCase() !== asset.sha256.toLowerCase()) {
          throw new Error(
            `Cached model ${asset.label} failed SHA-256 verification. Clear cached models and retry.`,
          );
        }
      }
      if (asset.role === 'vad') vadBytes = data;
      else if (asset.role === 'paragraph') paraBytes = data;
      else asrBytes = data;

      completed += asset.compressedBytes;
      emitProgress(completed, asset.label, 'downloading');
    }

    if (!asrBytes || !vadBytes) {
      throw new ModelUnavailableError(['ASR or VAD model']);
    }

    emitProgress(total, packId, 'verifying');

    if (!this.worker) {
      try {
        this.worker = new Worker(
          new URL('../../workers/speech.worker.ts', import.meta.url),
          { type: 'module' },
        );
      } catch (err) {
        throw new Error(
          err instanceof Error
            ? `Failed to start speech worker: ${err.message}`
            : 'Failed to start speech worker.',
        );
      }
      this.worker.onmessage = (
        ev: MessageEvent<
          SpeechEvent | { type: 'loaded'; packId: string } | { type: 'load_error'; message: string }
        >,
      ) => {
        if (!ev.data || ev.data.type === 'loaded' || ev.data.type === 'load_error') return;
        this.emit(ev.data);
      };
      this.worker.onerror = (ev) => {
        ev.preventDefault?.();
        this.emit({
          type: 'error',
          code: 'worker_error',
          message: ev.message || 'Speech worker encountered an error.',
        });
      };
    }

    const worker = this.worker;
    await new Promise<void>((resolve, reject) => {
      const onLoadMsg = (
        ev: MessageEvent<
          SpeechEvent | { type: 'loaded'; packId: string } | { type: 'load_error'; message: string }
        >,
      ) => {
        if (!ev.data) return;
        if (ev.data.type === 'loaded') {
          worker.removeEventListener('message', onLoadMsg);
          resolve();
        } else if (ev.data.type === 'load_error') {
          worker.removeEventListener('message', onLoadMsg);
          reject(new Error(ev.data.message || 'Failed to initialize speech engine.'));
        }
      };
      worker.addEventListener('message', onLoadMsg);

      const transfers: ArrayBuffer[] = [asrBytes, vadBytes];
      if (paraBytes) transfers.push(paraBytes);

      worker.postMessage(
        {
          type: 'load',
          packId,
          variant: caps.variant,
          threads: caps.maxThreads,
          asrBytes,
          vadBytes,
          paraBytes: paraBytes ?? undefined,
        },
        transfers,
      );
    });

    this.loadedPackId = packId;
    emitProgress(total, packId, 'ready');
  }

  async start(opts: SpeechStartOptions): Promise<void> {
    if (!this.loadedPackId) {
      throw new Error('Speech model is not loaded yet.');
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone access is unavailable in this browser.');
    }

    // Spec §6.3: echo cancellation, noise suppression and gain control default to off.
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        deviceId: opts.deviceId ? { exact: opts.deviceId } : undefined,
        channelCount: 1,
        echoCancellation: opts.echoCancellation ?? false,
        noiseSuppression: opts.noiseSuppression ?? false,
        autoGainControl: opts.autoGainControl ?? false,
      },
      video: false,
    });

    const track = this.stream.getAudioTracks()[0];
    if (track) {
      track.onended = () => {
        this.emit({
          type: 'error',
          code: 'mic_disconnected',
          message: 'Microphone disconnected. Your document text is safe.',
        });
        void this.stop();
      };
    }

    const ctx = new AudioContext();
    this.audioCtx = ctx;
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
    await ctx.audioWorklet.addModule('/audio/pcm-processor.js');
    const source = ctx.createMediaStreamSource(this.stream);
    const node = new AudioWorkletNode(ctx, 'pcm-resampler-processor');
    this.workletNode = node;

    // Route through a zero-gain sink so browsers (especially Chrome/Safari)
    // keep pulling AudioWorkletNode.process() without playing mic audio back.
    const silentGain = ctx.createGain();
    silentGain.gain.value = 0;
    this.silentGain = silentGain;

    this.worker?.postMessage({
      type: 'start',
      lang: opts.lang,
      vocabulary: opts.vocabulary,
    });

    node.port.onmessage = (ev: MessageEvent<{ type: string; rms?: number; pcm?: Float32Array }>) => {
      if (ev.data.type === 'level' && typeof ev.data.rms === 'number') {
        this.emit({ type: 'level', rms: ev.data.rms });
      } else if (ev.data.type === 'audio' && ev.data.pcm) {
        // Audio stays in memory and is transferred zero-copy to the worker.
        this.worker?.postMessage(
          { type: 'audio', pcm: ev.data.pcm },
          [ev.data.pcm.buffer],
        );
      }
    };

    source.connect(node);
    node.connect(silentGain);
    silentGain.connect(ctx.destination);
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
  }

  async stop(): Promise<void> {
    this.worker?.postMessage({ type: 'stop' });

    if (this.workletNode) {
      this.workletNode.port.onmessage = null;
      this.workletNode.disconnect();
      this.workletNode = null;
    }
    if (this.silentGain) {
      this.silentGain.disconnect();
      this.silentGain = null;
    }
    if (this.audioCtx) {
      await this.audioCtx.close().catch(() => {});
      this.audioCtx = null;
    }
    if (this.stream) {
      // Discard microphone tracks immediately; no recordings are saved in v1.
      for (const track of this.stream.getTracks()) track.stop();
      this.stream = null;
    }
  }

  /** Frees WASM model memory while keeping the worker reusable. */
  unload(): void {
    this.worker?.postMessage({ type: 'unload' });
    this.loadedPackId = null;
  }

  /** Stops audio capture and terminates the worker to reclaim all WASM heap memory. */
  async dispose(): Promise<void> {
    await this.stop();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.loadedPackId = null;
    this.listeners.clear();
  }
}

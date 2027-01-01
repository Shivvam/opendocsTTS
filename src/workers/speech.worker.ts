/// <reference lib="webworker" />
import type { SpeechEvent } from '../lib/platform/types';

interface WorkerInboundMessage {
  type: 'load' | 'start' | 'audio' | 'stop' | 'unload';
  packId?: string;
  variant?: string;
  threads?: number;
  asrBytes?: ArrayBuffer;
  vadBytes?: ArrayBuffer;
  paraBytes?: ArrayBuffer;
  lang?: string;
  vocabulary?: string[];
  pcm?: Float32Array;
}

type WorkerOutboundMessage =
  | SpeechEvent
  | { type: 'loaded'; packId: string }
  | { type: 'load_error'; message: string };

interface TinyAsrExports extends WebAssembly.Exports {
  memory: WebAssembly.Memory;
  tinyasr_alloc: (n: number) => number;
  tinyasr_dealloc: (ptr: number, n: number) => void;
  tinyasr_clock: () => number;
  tinyasr_load: (
    asrPtr: number,
    asrLen: number,
    vadPtr: number,
    vadLen: number,
    errPtr: number,
    errLen: number,
  ) => number;
  tinyasr_set_para: (
    modelsPtr: number,
    paraPtr: number,
    paraLen: number,
    errPtr: number,
    errLen: number,
  ) => number;
  tinyasr_free: (modelsPtr: number) => void;
  tinyasr_lang_count: (modelsPtr: number) => number;
  tinyasr_lang: (modelsPtr: number, index: number) => number;
  tinyasr_session_new: (
    modelsPtr: number,
    langPtr: number,
    clockFn: number,
    beam: number,
    lowCpu: number,
    errPtr: number,
    errLen: number,
  ) => number;
  tinyasr_session_set_context: (
    sessionPtr: number,
    titlePtr: number,
    descPtr: number,
    captionPtr: number,
    score: number,
  ) => void;
  tinyasr_session_push: (sessionPtr: number, pcmPtr: number, n: number) => number;
  tinyasr_session_finish: (sessionPtr: number) => number;
  tinyasr_session_free: (sessionPtr: number) => void;
}

const ctx: DedicatedWorkerGlobalScope = self as unknown as DedicatedWorkerGlobalScope;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

let wasm: TinyAsrExports | null = null;
let loadedWasmUrl: string | null = null;
let modelsPtr = 0;
let sessionPtr = 0;
let active = false;

function emit(message: WorkerOutboundMessage): void {
  ctx.postMessage(message);
}

function allocBytes(mod: TinyAsrExports, bytes: Uint8Array): { ptr: number; len: number } {
  const len = bytes.byteLength;
  const ptr = mod.tinyasr_alloc(len);
  new Uint8Array(mod.memory.buffer, ptr, len).set(bytes);
  return { ptr, len };
}

function allocCString(mod: TinyAsrExports, value: string): { ptr: number; len: number } {
  const encoded = encoder.encode(value);
  const len = encoded.byteLength + 1;
  const ptr = mod.tinyasr_alloc(len);
  const view = new Uint8Array(mod.memory.buffer, ptr, len);
  view.set(encoded);
  view[encoded.byteLength] = 0;
  return { ptr, len };
}

function readCString(mod: TinyAsrExports, ptr: number): string {
  if (!ptr) return '';
  const mem = new Uint8Array(mod.memory.buffer);
  let end = ptr;
  while (end < mem.length && mem[end] !== 0) end++;
  return decoder.decode(mem.subarray(ptr, end));
}

function emitEventsJson(mod: TinyAsrExports, ptr: number): void {
  if (!ptr) return;
  const raw = readCString(mod, ptr);
  if (!raw) return;
  try {
    const events = JSON.parse(raw) as SpeechEvent[];
    if (Array.isArray(events)) {
      for (const ev of events) {
        if (ev && typeof ev.type === 'string') {
          emit(ev);
        }
      }
    }
  } catch {
    // Ignore malformed JSON event payloads.
  }
}

async function ensureWasm(url: string): Promise<TinyAsrExports> {
  if (wasm && loadedWasmUrl === url) return wasm;
  const imports: WebAssembly.Imports = {
    env: {
      now: () => performance.now() / 1000,
    },
  };
  const res = await fetch(url, { cache: 'force-cache' });
  if (!res.ok) {
    throw new Error(`Failed to fetch tinyasr WASM runtime (${url}, HTTP ${res.status}).`);
  }
  let instance: WebAssembly.Instance;
  if (typeof WebAssembly.instantiateStreaming === 'function') {
    try {
      ({ instance } = await WebAssembly.instantiateStreaming(res.clone(), imports));
    } catch {
      const buf = await res.arrayBuffer();
      ({ instance } = await WebAssembly.instantiate(buf, imports));
    }
  } else {
    const buf = await res.arrayBuffer();
    ({ instance } = await WebAssembly.instantiate(buf, imports));
  }
  wasm = instance.exports as TinyAsrExports;
  loadedWasmUrl = url;
  return wasm;
}

function freeSession(): void {
  if (wasm && sessionPtr) {
    wasm.tinyasr_session_free(sessionPtr);
    sessionPtr = 0;
  }
}

function freeModels(): void {
  freeSession();
  if (wasm && modelsPtr) {
    wasm.tinyasr_free(modelsPtr);
    modelsPtr = 0;
  }
}

async function handleLoad(msg: WorkerInboundMessage): Promise<void> {
  if (!msg.asrBytes || !msg.vadBytes) {
    throw new Error('Missing ASR or VAD model bytes.');
  }
  const useRelaxed = msg.variant === 'mt-relaxed' || msg.variant === 'st-relaxed';
  const wasmUrl = useRelaxed ? '/wasm/tinyasr-relaxed.wasm' : '/wasm/tinyasr.wasm';
  const mod = await ensureWasm(wasmUrl);

  freeModels();

  const errLen = 512;
  const errPtr = mod.tinyasr_alloc(errLen);
  const asrBuf = allocBytes(mod, new Uint8Array(msg.asrBytes));
  const vadBuf = allocBytes(mod, new Uint8Array(msg.vadBytes));
  let paraBuf: { ptr: number; len: number } | null = null;

  try {
    modelsPtr = mod.tinyasr_load(
      asrBuf.ptr,
      asrBuf.len,
      vadBuf.ptr,
      vadBuf.len,
      errPtr,
      errLen,
    );
    if (!modelsPtr) {
      throw new Error(readCString(mod, errPtr) || 'tinyasr_load failed.');
    }
    if (msg.paraBytes && msg.paraBytes.byteLength > 0) {
      paraBuf = allocBytes(mod, new Uint8Array(msg.paraBytes));
      const ok = mod.tinyasr_set_para(modelsPtr, paraBuf.ptr, paraBuf.len, errPtr, errLen);
      if (!ok) {
        // Non-fatal: dictation still works without paragraph splitting.
        console.warn('tinyasr_set_para warning:', readCString(mod, errPtr));
      }
    }
  } finally {
    mod.tinyasr_dealloc(asrBuf.ptr, asrBuf.len);
    mod.tinyasr_dealloc(vadBuf.ptr, vadBuf.len);
    if (paraBuf) mod.tinyasr_dealloc(paraBuf.ptr, paraBuf.len);
    mod.tinyasr_dealloc(errPtr, errLen);
  }

  emit({ type: 'loaded', packId: msg.packId ?? 'unknown' });
}

function getLoadedLanguages(mod: TinyAsrExports, ptr: number): string[] {
  const count = mod.tinyasr_lang_count(ptr);
  const langs: string[] = [];
  for (let i = 0; i < count; i++) {
    const lang = readCString(mod, mod.tinyasr_lang(ptr, i)).trim();
    if (lang) langs.push(lang);
  }
  return langs;
}

function handleStart(msg: WorkerInboundMessage): void {
  if (!wasm || !modelsPtr) {
    emit({
      type: 'error',
      code: 'engine_unavailable',
      message: 'Speech model is not loaded yet.',
    });
    return;
  }
  freeSession();

  const langCode = (msg.lang || 'en').split('-')[0].toLowerCase();
  const available = getLoadedLanguages(wasm, modelsPtr);
  if (
    available.length > 0 &&
    !available.some((l) => l.toLowerCase() === langCode)
  ) {
    emit({
      type: 'error',
      code: 'language_mismatch',
      message: `The currently loaded speech pack supports ${available.join(', ')}, not "${langCode}". Click the mic to load the matching language pack.`,
    });
    return;
  }

  const errLen = 512;
  const errPtr = wasm.tinyasr_alloc(errLen);
  const langBuf = allocCString(wasm, langCode);

  try {
    const clockFn = wasm.tinyasr_clock();
    sessionPtr = wasm.tinyasr_session_new(
      modelsPtr,
      langBuf.ptr,
      clockFn,
      4,
      0,
      errPtr,
      errLen,
    );
    if (!sessionPtr) {
      const reason = readCString(wasm, errPtr);
      const isLangError = /does not have the language|tinylid/i.test(reason);
      emit({
        type: 'error',
        code: isLangError ? 'language_mismatch' : 'session_error',
        message: isLangError
          ? `The currently loaded speech pack supports ${available.join(', ') || 'another language'}, not "${langCode}". Click the mic to load the matching language pack.`
          : reason || `Unable to start session for language "${langCode}".`,
      });
      return;
    }

    const vocab = (msg.vocabulary ?? []).filter((w) => w.trim().length > 0);
    if (vocab.length > 0) {
      const vocabBuf = allocCString(wasm, vocab.join(', '));
      try {
        wasm.tinyasr_session_set_context(sessionPtr, vocabBuf.ptr, 0, 0, 1.5);
      } finally {
        wasm.tinyasr_dealloc(vocabBuf.ptr, vocabBuf.len);
      }
    }
    active = true;
  } finally {
    wasm.tinyasr_dealloc(langBuf.ptr, langBuf.len);
    wasm.tinyasr_dealloc(errPtr, errLen);
  }
}

function handleAudio(msg: WorkerInboundMessage): void {
  if (!active || !wasm || !sessionPtr || !msg.pcm || msg.pcm.length === 0) return;
  const pcm = msg.pcm;
  const byteLen = pcm.byteLength;
  const pcmPtr = wasm.tinyasr_alloc(byteLen);
  try {
    new Float32Array(wasm.memory.buffer, pcmPtr, pcm.length).set(pcm);
    const outPtr = wasm.tinyasr_session_push(sessionPtr, pcmPtr, pcm.length);
    emitEventsJson(wasm, outPtr);
  } finally {
    wasm.tinyasr_dealloc(pcmPtr, byteLen);
  }
}

function handleStop(): void {
  active = false;
  if (wasm && sessionPtr) {
    try {
      const outPtr = wasm.tinyasr_session_finish(sessionPtr);
      emitEventsJson(wasm, outPtr);
    } finally {
      freeSession();
    }
  }
}

ctx.onmessage = (ev: MessageEvent<WorkerInboundMessage>) => {
  const msg = ev.data;
  if (!msg) return;

  switch (msg.type) {
    case 'load':
      void handleLoad(msg).catch((err) => {
        emit({
          type: 'load_error',
          message: err instanceof Error ? err.message : 'Failed to initialize tinyasr WASM.',
        });
      });
      break;
    case 'start':
      handleStart(msg);
      break;
    case 'audio':
      handleAudio(msg);
      break;
    case 'stop':
      handleStop();
      break;
    case 'unload':
      active = false;
      freeModels();
      break;
  }
};

'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { AppFooter } from './AppFooter';
import { LandingOverview } from './LandingOverview';
import type { DocxSurfaceHandle } from './DocxSurface';
import {
  getLanguageMeta,
  LanguagePicker,
  type LanguageOptionItem,
} from './LanguagePicker';
import { MicButton, MicOffIcon, type MicReadiness } from './MicButton';
import { SettingsDrawer } from './SettingsDrawer';
import {
  buildVocabulary,
  computeWritingStats,
  countWords,
  formatInsertionText,
  joinWords,
} from '../lib/dictation/controller';
import { parseVoiceCommand } from '../lib/dictation/commands';
import {
  getHomeVoiceCommands,
  parseHomeVoiceCommand,
  type HomeCommandAction,
} from '../lib/dictation/home-commands';
import {
  fetchManifest,
  formatBytes,
  getPackDownloadBytes,
  isPlaceholderChecksum,
} from '../lib/models/manifest';
import {
  openDocxViaPicker,
  saveBytesViaPicker,
  triggerDownload,
  validateDocxBytes,
} from '../lib/platform/docx';
import {
  detectSpeechCapabilities,
  listCachedModels,
  ModelUnavailableError,
  WebSpeechEngine,
  type CachedModelEntry,
  type ModelLoadProgress,
} from '../lib/platform/speech';
import { DEFAULT_SETTINGS, storage } from '../lib/platform/storage';
import type {
  AppSettings,
  DocumentSnapshot,
  ModelManifest,
  SpeechEvent,
} from '../lib/platform/types';
import { SAMPLE_DOC_ID, SAMPLE_DOC_TITLE } from '../lib/sample-doc';

const DEVANAGARI_LANGUAGES = new Set(['hi', 'mr']);
const MANGAL_UNICODE_FONT = 'Mangal';

function isDevanagariLanguage(lang: string): boolean {
  return DEVANAGARI_LANGUAGES.has(lang.split('-')[0].toLowerCase());
}

// Client-only lazy load so editor chunks never run during static pre-rendering.
const DocxSurface = dynamic(
  () => import('./DocxSurface').then((m) => m.DocxSurface),
  { ssr: false },
);

type MicStatus =
  | 'idle'
  | 'downloading'
  | 'listening'
  | 'processing'
  | 'muted'
  | 'no-signal';

export function EditorWorkspace() {
  const editorRef = useRef<DocxSurfaceHandle | null>(null);
  const engineRef = useRef<WebSpeechEngine | null>(null);
  const autosaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSoundAtRef = useRef<number>(0);
  const autoListenAttemptedRef = useRef<boolean>(false);
  const autoEditorListenRef = useRef<boolean>(false);
  const partialCmdTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastHomeActionAtRef = useRef<number>(0);
  const mountedRef = useRef<boolean>(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (partialCmdTimerRef.current) clearTimeout(partialCmdTimerRef.current);
      if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
      void engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const [view, setView] = useState<'landing' | 'editor'>('landing');
  const [recentDoc, setRecentDoc] = useState<DocumentSnapshot | null>(null);
  const [docId, setDocId] = useState(SAMPLE_DOC_ID);
  const [title, setTitle] = useState('Untitled');
  const [plainText, setPlainText] = useState('');
  const [initialSource, setInitialSource] = useState<'blank' | ArrayBuffer>('blank');
  const [version, setVersion] = useState(1);
  const [dictatedWords, setDictatedWords] = useState(0);
  const [savedLabel, setSavedLabel] = useState('Ready');

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [manifest, setManifest] = useState<ModelManifest | null>(null);

  const [micStatus, setMicStatus] = useState<MicStatus>('idle');
  const [modelLoaded, setModelLoaded] = useState(false);
  const [loadedPackId, setLoadedPackId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [partialPreview, setPartialPreview] = useState('');
  const [lastHeard, setLastHeard] = useState('');
  const [pendingOpenPrompt, setPendingOpenPrompt] = useState(false);
  const [downloadConsentOpen, setDownloadConsentOpen] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadDetail, setDownloadDetail] = useState<ModelLoadProgress | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [dropActive, setDropActive] = useState(false);
  const [swUpdateWaiting, setSwUpdateWaiting] = useState<ServiceWorker | null>(null);
  const [capsLabel, setCapsLabel] = useState<string>('');
  const [speechSupported, setSpeechSupported] = useState(true);
  const [modelsUnavailable, setModelsUnavailable] = useState<string[] | null>(null);
  const [cachedModels, setCachedModels] = useState<CachedModelEntry[]>([]);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const titleRef = useRef(title);
  titleRef.current = title;
  const versionRef = useRef(version);
  versionRef.current = version;
  const dictatedWordsRef = useRef(dictatedWords);
  dictatedWordsRef.current = dictatedWords;
  const viewRef = useRef(view);
  viewRef.current = view;

  const stats = useMemo(
    () => computeWritingStats(plainText, dictatedWords),
    [plainText, dictatedWords],
  );

  const refreshCachedModels = useCallback(async (m: ModelManifest | null = manifest) => {
    if (!m) return;
    try {
      setCachedModels(await listCachedModels(m));
    } catch {
      // Ignore storage read errors.
    }
  }, [manifest]);

  // Refresh cached-model badges on initial manifest load and whenever dialogs open.
  useEffect(() => {
    if (manifest) {
      void refreshCachedModels(manifest);
    }
  }, [manifest, downloadConsentOpen, settingsOpen, refreshCachedModels]);

  // Apply theme to <html>.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  // Load persisted settings, document recovery, manifest, capabilities, and SW update listener.
  useEffect(() => {
    const caps = detectSpeechCapabilities();
    setSpeechSupported(caps.runtimeVariant !== 'unsupported');
    setCapsLabel(
      caps.runtimeVariant === 'unsupported'
        ? 'Dictation unavailable (WebAssembly SIMD unsupported)'
        : `${caps.runtimeVariant} (1 thread)`,
    );

    void storage.requestPersistence();
    void fetchManifest().then(setManifest).catch(() => {});

    void (async () => {
      const loadedSettings = await storage.getSettings();
      setSettings(loadedSettings);
      try {
        const docs = await storage.listDocuments();
        if (docs.length > 0) {
          setRecentDoc(docs[0]);
        }
      } catch {
        // Ignore IndexedDB unavailability.
      }
    })();

    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.ready
        .then((reg) => {
          if (reg.waiting) setSwUpdateWaiting(reg.waiting);
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (installing.state === 'installed' && navigator.serviceWorker.controller) {
                setSwUpdateWaiting(installing);
              }
            });
          });
        })
        .catch(() => {});
    }
  }, []);

  const persistNow = useCallback(async () => {
    const handle = editorRef.current;
    if (!handle) return;
    const textNow = handle.getPlainText();
    setPlainText(textNow);
    let docxBytes: ArrayBuffer | undefined;
    try {
      docxBytes = (await handle.saveDocument()) ?? undefined;
    } catch {
      setSavedLabel('Autosave unavailable');
      return;
    }
    const nextVersion = versionRef.current + 1;
    versionRef.current = nextVersion;
    setVersion(nextVersion);
    try {
      await storage.saveDocument({
        id: docId,
        title: titleRef.current,
        plainText: textNow,
        docxBytes,
        updatedAt: Date.now(),
        version: nextVersion,
        dictatedWords: dictatedWordsRef.current,
      });
      setSavedLabel(`Saved ${new Date().toLocaleTimeString()}`);
    } catch {
      setSavedLabel('Autosave unavailable');
    }
  }, [docId]);

  // Spec E3: autosave 2 seconds after last change.
  const scheduleAutosave = useCallback(() => {
    setSavedLabel('Saving…');
    if (autosaveTimerRef.current) clearTimeout(autosaveTimerRef.current);
    autosaveTimerRef.current = setTimeout(() => {
      void persistNow();
    }, 2000);
  }, [persistNow]);

  // Save on window blur while in the editor.
  useEffect(() => {
    if (view !== 'editor') return;
    const onBlur = () => {
      if (autosaveTimerRef.current) {
        clearTimeout(autosaveTimerRef.current);
        autosaveTimerRef.current = null;
      }
      void persistNow();
    };
    window.addEventListener('blur', onBlur);
    return () => window.removeEventListener('blur', onBlur);
  }, [persistNow, view]);

  const stopDictation = useCallback(async () => {
    if (partialCmdTimerRef.current) {
      clearTimeout(partialCmdTimerRef.current);
      partialCmdTimerRef.current = null;
    }
    await engineRef.current?.stop();
    setMicStatus('idle');
    setMicLevel(0);
    setPartialPreview('');
    setLastHeard('');
  }, []);

  const executeHomeVoiceAction = useCallback(
    (homeCmd: HomeCommandAction, heardText: string) => {
      const now = Date.now();
      if (now - lastHomeActionAtRef.current < 1500) return;
      lastHomeActionAtRef.current = now;
      if (partialCmdTimerRef.current) {
        clearTimeout(partialCmdTimerRef.current);
        partialCmdTimerRef.current = null;
      }
      setLastHeard(heardText);
      setPartialPreview('');

      if (homeCmd === 'create_doc') {
        setPendingOpenPrompt(false);
        autoEditorListenRef.current = false;
        setDocId(`doc-${Date.now()}`);
        setTitle('Untitled');
        setInitialSource('blank');
        setPlainText('');
        setDictatedWords(0);
        setVersion(1);
        setSavedLabel('Ready');
        setView('editor');
      } else if (homeCmd === 'open_doc') {
        // Browsers often block file pickers opened without a direct click gesture;
        // attempt once and also show an immediate clickable button.
        setPendingOpenPrompt(true);
        void openDocxViaPicker()
          .then(async (picked) => {
            if (!picked) return;
            setPendingOpenPrompt(false);
            const check = validateDocxBytes(picked.bytes);
            if (!check.ok) {
              setErrorBanner(check.error ?? 'Invalid DOCX file.');
              return;
            }
            autoEditorListenRef.current = false;
            setDocId(`doc-${Date.now()}`);
            setTitle(picked.name.replace(/\.docx$/i, '') || 'Untitled');
            setInitialSource(picked.bytes);
            setPlainText('');
            setDictatedWords(0);
            setVersion(1);
            setSavedLabel(`Opened ${picked.name}`);
            setView('editor');
          })
          .catch(() => {
            setPendingOpenPrompt(true);
          });
      } else if (homeCmd === 'start_dictation') {
        setPendingOpenPrompt(false);
        setDocId(`doc-${Date.now()}`);
        setTitle('Untitled');
        setInitialSource('blank');
        setPlainText('');
        setDictatedWords(0);
        setVersion(1);
        setSavedLabel('Ready');
        setView('editor');
      } else if (homeCmd === 'stop_listening') {
        setPendingOpenPrompt(false);
        void stopDictation();
      }
    },
    [stopDictation],
  );

  const handleSpeechEvent = useCallback(
    (ev: SpeechEvent) => {
      const editor = editorRef.current;
      switch (ev.type) {
        case 'level': {
          setMicLevel(Math.min(1, ev.rms * 10));
          if (ev.rms > 0.008) {
            lastSoundAtRef.current = Date.now();
            setMicStatus((s) => (s === 'no-signal' || s === 'muted' ? 'listening' : s));
          } else if (Date.now() - lastSoundAtRef.current > 4000) {
            setMicStatus((s) => (s === 'listening' ? 'no-signal' : s));
          }
          break;
        }
        case 'partial': {
          const text = joinWords([...(ev.open ?? []), ...(ev.tail ?? [])]);
          setPartialPreview(text);
          if (text) {
            setMicStatus('processing');
            if (viewRef.current === 'landing') {
              const maybeCmd = parseHomeVoiceCommand(text, settingsRef.current.language);
              if (partialCmdTimerRef.current) clearTimeout(partialCmdTimerRef.current);
              if (maybeCmd) {
                partialCmdTimerRef.current = setTimeout(() => {
                  if (viewRef.current === 'landing') {
                    executeHomeVoiceAction(maybeCmd, text);
                  }
                }, 650);
              }
            }
          } else {
            if (partialCmdTimerRef.current) {
              clearTimeout(partialCmdTimerRef.current);
              partialCmdTimerRef.current = null;
            }
            setMicStatus((s) => (s === 'processing' ? 'listening' : s));
          }
          break;
        }
        case 'commit': {
          if (partialCmdTimerRef.current) {
            clearTimeout(partialCmdTimerRef.current);
            partialCmdTimerRef.current = null;
          }
          setPartialPreview('');
          setMicStatus('listening');
          const raw = joinWords(ev.words ?? []);
          if (!raw) break;

          if (viewRef.current === 'landing') {
            setLastHeard(raw);
            const homeCmd = parseHomeVoiceCommand(raw, settingsRef.current.language);
            if (homeCmd) {
              executeHomeVoiceAction(homeCmd, raw);
            }
            break;
          }

          if (!editor) break;

          const cmd = parseVoiceCommand(
            raw,
            settingsRef.current.snippets,
            settingsRef.current.commandsEnabled,
          );
          if (cmd) {
            switch (cmd.type) {
              case 'new_line':
                editor.insertLineBreak();
                break;
              case 'new_paragraph':
                editor.insertParagraphBreak();
                break;
              case 'delete_last':
              case 'undo':
                editor.undo();
                break;
              case 'redo':
                editor.redo();
                break;
              case 'bold_last':
                editor.toggleBold();
                break;
              case 'italic_last':
                editor.toggleItalic();
                break;
              case 'heading':
                editor.setHeading(cmd.level);
                break;
              case 'bullet_list':
                editor.toggleList('bullet');
                break;
              case 'numbered_list':
                editor.toggleList('ordered');
                break;
              case 'insert_snippet':
                editor.insertText(cmd.text);
                break;
              case 'stop_listening':
                void stopDictation();
                break;
            }
            scheduleAutosave();
            break;
          }

          const before = editor.getTextBeforeCaret();
          const formatted = formatInsertionText(raw, before, {
            replacements: settingsRef.current.replacements,
            fillerCleanup: settingsRef.current.fillerCleanup,
          });
          if (!formatted) break;
          editor.insertText(formatted);
          setDictatedWords((w) => w + countWords(formatted));
          scheduleAutosave();
          break;
        }
        case 'eou':
          setPartialPreview('');
          setMicStatus('listening');
          break;
        case 'replace':
          // Deferred until exact caret range tracking is wired to DocxEditor selection pins.
          break;
        case 'error':
          if (ev.code === 'language_mismatch') {
            setModelLoaded(false);
            setLoadedPackId(null);
            setMicStatus('idle');
            setMicLevel(0);
            setPartialPreview('');
            void engineRef.current?.stop();
            setErrorBanner(ev.message);
            break;
          }
          setErrorBanner(ev.message);
          if (ev.code === 'mic_disconnected' || ev.code === 'session_error') {
            setMicStatus('idle');
            setMicLevel(0);
          }
          break;
      }
    },
    [executeHomeVoiceAction, scheduleAutosave, stopDictation],
  );

  const ensureEngine = useCallback(() => {
    if (!engineRef.current) {
      const engine = new WebSpeechEngine();
      engine.subscribe(handleSpeechEvent);
      engineRef.current = engine;
    }
    return engineRef.current;
  }, [handleSpeechEvent]);

  const startDictationAfterLoad = useCallback(async (opts?: { silent?: boolean }) => {
    const engine = ensureEngine();
    if (!opts?.silent) setErrorBanner(null);
    try {
      await engine.start({
        lang: settingsRef.current.language,
        deviceId: settingsRef.current.selectedDeviceId,
        vocabulary: buildVocabulary(settingsRef.current.vocabulary, titleRef.current),
        echoCancellation: settingsRef.current.echoCancellation,
        noiseSuppression: settingsRef.current.noiseSuppression,
        autoGainControl: settingsRef.current.autoGainControl,
      });
      lastSoundAtRef.current = Date.now();
      setMicStatus('listening');
      if (isDevanagariLanguage(settingsRef.current.language)) {
        editorRef.current?.setFontFamily(MANGAL_UNICODE_FONT);
      }
    } catch (err) {
      if (!opts?.silent) {
        const msg = err instanceof Error ? err.message : 'Unable to access microphone.';
        setErrorBanner(`${msg} Your document text is untouched.`);
      }
      setMicStatus('idle');
    }
  }, [ensureEngine]);

  const handleMicToggle = useCallback(async () => {
    if (
      micStatus === 'listening' ||
      micStatus === 'processing' ||
      micStatus === 'no-signal' ||
      micStatus === 'muted'
    ) {
      await stopDictation();
      return;
    }
    if (micStatus === 'downloading') {
      setDownloadConsentOpen(true);
      return;
    }
    setErrorBanner(null);

    const engine = ensureEngine();
    if (!modelLoaded || loadedPackId !== settingsRef.current.packId) {
      const cached = await engine.isPackCached(settingsRef.current.packId);
      if (!cached) {
        setDownloadConsentOpen(true);
        return;
      }
      setMicStatus('downloading');
      setDownloadProgress(0);
      setDownloadDetail({
        progress: 0,
        loadedBytes: 0,
        totalBytes: manifest ? getPackDownloadBytes(manifest, settingsRef.current.packId) : 35_232_153,
        assetLabel: settingsRef.current.packId,
        phase: 'verifying',
      });
      try {
        await engine.load(
          settingsRef.current.packId,
          (p) => setDownloadProgress(p),
          (detail) => setDownloadDetail(detail),
        );
        setModelLoaded(true);
        setLoadedPackId(settingsRef.current.packId);
        setDownloadDetail(null);
        await startDictationAfterLoad();
      } catch (err) {
        setModelLoaded(false);
        setLoadedPackId(null);
        setDownloadDetail(null);
        setDownloadProgress(0);
        if (err instanceof ModelUnavailableError) {
          setModelsUnavailable(err.missingFiles);
          setDownloadConsentOpen(true);
        } else {
          setErrorBanner(err instanceof Error ? err.message : 'Failed to load speech model.');
        }
        setMicStatus('idle');
      }
      return;
    }

    await startDictationAfterLoad();
  }, [ensureEngine, loadedPackId, manifest, micStatus, modelLoaded, startDictationAfterLoad, stopDictation]);

  const confirmModelDownload = useCallback(async () => {
    setModelsUnavailable(null);
    setMicStatus('downloading');
    setDownloadProgress(0);
    setDownloadDetail({
      progress: 0,
      loadedBytes: 0,
      totalBytes: manifest ? getPackDownloadBytes(manifest, settingsRef.current.packId) : 35_232_153,
      assetLabel: settingsRef.current.packId,
      phase: 'downloading',
    });
    setErrorBanner(null);
    try {
      const engine = ensureEngine();
      await engine.load(
        settingsRef.current.packId,
        (p) => setDownloadProgress(p),
        (detail) => setDownloadDetail(detail),
      );
      setModelLoaded(true);
      setLoadedPackId(settingsRef.current.packId);
      setDownloadConsentOpen(false);
      setDownloadDetail(null);
      void refreshCachedModels();
      await startDictationAfterLoad();
    } catch (err) {
      setModelLoaded(false);
      setLoadedPackId(null);
      setDownloadDetail(null);
      setDownloadProgress(0);
      if (err instanceof ModelUnavailableError) {
        setModelsUnavailable(err.missingFiles);
        setDownloadConsentOpen(true);
      } else {
        setDownloadConsentOpen(false);
        setErrorBanner(
          err instanceof Error ? err.message : 'Model download failed. You can retry anytime.',
        );
      }
      setMicStatus('idle');
    }
  }, [ensureEngine, manifest, startDictationAfterLoad]);

  // Spec D1: Ctrl/Cmd+Shift+D toggles dictation.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        void handleMicToggle();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleMicToggle]);

  const loadDocxFile = useCallback(
    async (name: string, bytes: ArrayBuffer) => {
      const check = validateDocxBytes(bytes);
      if (!check.ok) {
        setErrorBanner(check.error ?? 'Invalid DOCX file.');
        return;
      }
      setErrorBanner(null);
      autoEditorListenRef.current = false;
      setDocId(`doc-${Date.now()}`);
      setTitle(name.replace(/\.docx$/i, '') || 'Untitled');
      setInitialSource(bytes);
      setPlainText('');
      setDictatedWords(0);
      setVersion(1);
      setSavedLabel(`Opened ${name}`);
      if (view === 'editor') {
        editorRef.current?.loadDocument(bytes);
        scheduleAutosave();
      } else {
        setView('editor');
      }
    },
    [scheduleAutosave, view],
  );

  const handleCreateNewDoc = useCallback(() => {
    setErrorBanner(null);
    autoEditorListenRef.current = false;
    setDocId(`doc-${Date.now()}`);
    setTitle('Untitled');
    setInitialSource('blank');
    setPlainText('');
    setDictatedWords(0);
    setVersion(1);
    setSavedLabel('Ready');
    if (view === 'editor') {
      editorRef.current?.loadDocument('blank');
    } else {
      setView('editor');
    }
  }, [view]);

  const handleResumeRecentDoc = useCallback((doc: DocumentSnapshot) => {
    setErrorBanner(null);
    autoEditorListenRef.current = false;
    setDocId(doc.id);
    setTitle(doc.title || 'Untitled');
    setPlainText(doc.plainText);
    setVersion(doc.version);
    setDictatedWords(doc.dictatedWords);
    setInitialSource(doc.docxBytes ?? 'blank');
    setSavedLabel(`Recovered (${new Date(doc.updatedAt).toLocaleTimeString()})`);
    setView('editor');
  }, []);

  const handleStartWithMic = useCallback(() => {
    // On the home page, the mic button toggles voice-command listening right here
    // instead of prematurely opening a blank document.
    void handleMicToggle();
  }, [handleMicToggle]);

  const handleBackToLanding = useCallback(async () => {
    autoEditorListenRef.current = false;
    if (
      micStatus === 'listening' ||
      micStatus === 'processing' ||
      micStatus === 'no-signal' ||
      micStatus === 'muted'
    ) {
      await stopDictation();
    }
    if (autosaveTimerRef.current) {
      clearTimeout(autosaveTimerRef.current);
      autosaveTimerRef.current = null;
    }
    await persistNow();
    try {
      const docs = await storage.listDocuments();
      if (docs.length > 0) setRecentDoc(docs[0]);
    } catch {
      // Ignore storage refresh error.
    }
    setView('landing');
  }, [micStatus, persistNow, stopDictation]);

  const handleOpenDocx = useCallback(async () => {
    setIsBusy(true);
    try {
      const picked = await openDocxViaPicker();
      if (picked) await loadDocxFile(picked.name, picked.bytes);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to open file.');
    } finally {
      setIsBusy(false);
    }
  }, [loadDocxFile]);

  const handleSaveDocx = useCallback(async () => {
    const bytes = await editorRef.current?.saveDocument();
    if (!bytes) {
      setErrorBanner('Editor is still loading. Try saving again in a moment.');
      return;
    }
    setIsBusy(true);
    try {
      const ok = await saveBytesViaPicker(
        bytes,
        titleRef.current,
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'docx',
      );
      if (ok) setSavedLabel('Saved DOCX to disk');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to save file.');
    } finally {
      setIsBusy(false);
    }
  }, []);

  const handleDrop = async (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setDropActive(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await loadDocxFile(file.name, await file.arrayBuffer());
  };

  const handleSettingsChange = (next: AppSettings) => {
    const langChanged = next.language !== settings.language;
    const packChanged = next.packId !== settings.packId;
    if (packChanged || next.packId !== loadedPackId) {
      if (
        packChanged &&
        (micStatus === 'listening' ||
          micStatus === 'processing' ||
          micStatus === 'no-signal' ||
          micStatus === 'muted')
      ) {
        void stopDictation();
      }
      setModelLoaded(false);
      setLoadedPackId(null);
      setModelsUnavailable(null);
      setErrorBanner(null);
    }
    settingsRef.current = next;
    setSettings(next);
    void storage.saveSettings(next);
    if (langChanged && isDevanagariLanguage(next.language)) {
      editorRef.current?.setFontFamily(MANGAL_UNICODE_FONT);
    }
  };

  const handleExportAll = async () => {
    const bundle = await storage.exportAll();
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json',
    });
    triggerDownload(blob, 'opendoctts-backup.json');
  };

  const handleModelDeleted = useCallback(
    async (modelId: string | 'all') => {
      const affectsActive =
        modelId === 'all' ||
        modelId === loadedPackId ||
        modelId === 'silero_vad' ||
        modelId === 'tinypar';
      if (affectsActive) {
        if (
          micStatus === 'listening' ||
          micStatus === 'processing' ||
          micStatus === 'no-signal' ||
          micStatus === 'muted'
        ) {
          await stopDictation();
        }
        engineRef.current?.unload();
        setModelLoaded(false);
        setLoadedPackId(null);
      }
      void refreshCachedModels();
    },
    [loadedPackId, micStatus, refreshCachedModels, stopDictation],
  );

  const handleDeleteAll = async () => {
    await storage.deleteAll();
    setSettings(DEFAULT_SETTINGS);
    setModelLoaded(false);
    setLoadedPackId(null);
    setRecentDoc(null);
    setDocId(SAMPLE_DOC_ID);
    setTitle(SAMPLE_DOC_TITLE);
    setInitialSource('blank');
    editorRef.current?.loadDocument('blank');
    setPlainText('');
    setDictatedWords(0);
    setSavedLabel('Local data cleared');
    setSettingsOpen(false);
    setView('landing');
  };

  const downloadBytes = manifest
    ? getPackDownloadBytes(manifest, settings.packId)
    : 35_232_153;
  const downloadPercent = Math.round(downloadProgress * 100);
  const languageOptions: LanguageOptionItem[] = useMemo(() => {
    const packs = manifest?.packs ?? [
      {
        id: 'en-es-it-pt',
        label: 'English, Spanish, Italian, Portuguese',
        languages: ['en', 'es', 'it', 'pt'],
        default: true,
        file: '/models/en-es-it-pt.tzf.gz',
        compressedBytes: 32_201_841,
        license: 'Apache-2.0',
        sha256: '',
      },
    ];
    const cachedById = new Map(cachedModels.map((m) => [m.id, m.cached]));
    const coreCached =
      (cachedById.get('silero_vad') ?? false) && (cachedById.get('tinypar') ?? false);
    const coreBytes =
      manifest?.requiredComponents.reduce((sum, c) => sum + c.compressedBytes, 0) ?? 2_651_709;
    return packs.flatMap((pack) => {
      const bundled = pack.sha256 ? !isPlaceholderChecksum(pack.sha256) : pack.default === true;
      const packCached = Boolean(cachedById.get(pack.id)) && coreCached;
      return (pack.languages ?? []).map((code) => {
        const meta = getLanguageMeta(code);
        return {
          code,
          name: meta.name,
          nativeName: meta.nativeName,
          packId: pack.id,
          packBytes: pack.compressedBytes + coreBytes,
          bundled,
          cached: packCached,
        };
      });
    });
  }, [cachedModels, manifest]);
  const selectedLangOption = languageOptions.find(
    (opt) => opt.code === settings.language && opt.packId === settings.packId,
  );

  const isActiveModelLoaded = modelLoaded && loadedPackId === settings.packId;
  const downloadedPacks = useMemo(
    () => cachedModels.filter((m) => m.kind === 'pack' && m.cached),
    [cachedModels],
  );
  const isActivePackCached = Boolean(selectedLangOption?.cached);

  // Hands-free auto-listen on returning visits: only when the active model pack is
  // already cached locally AND the user has already granted microphone permission.
  // Never triggers an unprompted model download or permission popup on first visit.
  // Uses mountedRef (not a per-render cleanup flag) so transitioning micStatus to
  // 'downloading' never cancels the in-flight load and leaves the UI stuck at 0%.
  useEffect(() => {
    if (
      autoListenAttemptedRef.current ||
      view !== 'landing' ||
      !speechSupported ||
      !isActivePackCached ||
      micStatus !== 'idle'
    ) {
      return;
    }
    void (async () => {
      if (typeof navigator === 'undefined' || !navigator.permissions?.query) return;
      try {
        const perm = await navigator.permissions.query({
          name: 'microphone' as PermissionName,
        });
        if (!mountedRef.current || perm.state !== 'granted' || autoListenAttemptedRef.current) {
          return;
        }
        autoListenAttemptedRef.current = true;
        const engine = ensureEngine();
        if (!modelLoaded || loadedPackId !== settingsRef.current.packId) {
          setMicStatus('downloading');
          setDownloadProgress(0);
          setDownloadDetail({
            progress: 0,
            loadedBytes: 0,
            totalBytes: manifest
              ? getPackDownloadBytes(manifest, settingsRef.current.packId)
              : 35_232_153,
            assetLabel: settingsRef.current.packId,
            phase: 'verifying',
          });
          await engine.load(
            settingsRef.current.packId,
            (p) => {
              if (mountedRef.current) setDownloadProgress(p);
            },
            (detail) => {
              if (mountedRef.current) setDownloadDetail(detail);
            },
          );
          if (!mountedRef.current) return;
          setModelLoaded(true);
          setLoadedPackId(settingsRef.current.packId);
          setDownloadDetail(null);
        }
        await startDictationAfterLoad({ silent: true });
      } catch {
        if (mountedRef.current) {
          setDownloadDetail(null);
          setDownloadProgress(0);
          setMicStatus('idle');
        }
      }
    })();
  }, [
    ensureEngine,
    isActivePackCached,
    loadedPackId,
    manifest,
    micStatus,
    modelLoaded,
    speechSupported,
    startDictationAfterLoad,
    view,
  ]);
  // Auto-start listening (green mic) whenever a document opens in the editor
  // if the active speech model pack is already loaded or cached locally.
  useEffect(() => {
    if (
      view !== 'editor' ||
      autoEditorListenRef.current ||
      !speechSupported ||
      micStatus !== 'idle' ||
      (!isActiveModelLoaded && !isActivePackCached)
    ) {
      return;
    }
    autoEditorListenRef.current = true;
    void (async () => {
      try {
        const engine = ensureEngine();
        if (!modelLoaded || loadedPackId !== settingsRef.current.packId) {
          setMicStatus('downloading');
          setDownloadProgress(0);
          setDownloadDetail({
            progress: 0,
            loadedBytes: 0,
            totalBytes: manifest
              ? getPackDownloadBytes(manifest, settingsRef.current.packId)
              : 35_232_153,
            assetLabel: settingsRef.current.packId,
            phase: 'verifying',
          });
          await engine.load(
            settingsRef.current.packId,
            (p) => {
              if (mountedRef.current) setDownloadProgress(p);
            },
            (detail) => {
              if (mountedRef.current) setDownloadDetail(detail);
            },
          );
          if (!mountedRef.current) return;
          setModelLoaded(true);
          setLoadedPackId(settingsRef.current.packId);
          setDownloadDetail(null);
        }
        await startDictationAfterLoad({ silent: true });
      } catch {
        if (mountedRef.current) {
          setDownloadDetail(null);
          setDownloadProgress(0);
          setMicStatus('idle');
        }
      }
    })();
  }, [
    ensureEngine,
    isActiveModelLoaded,
    isActivePackCached,
    loadedPackId,
    manifest,
    micStatus,
    modelLoaded,
    speechSupported,
    startDictationAfterLoad,
    view,
  ]);

  const micReadiness: MicReadiness =
    micStatus === 'downloading'
      ? 'loading'
      : isBusy ||
          micStatus === 'processing' ||
          micStatus === 'no-signal' ||
          micStatus === 'muted'
        ? 'busy'
        : !isActiveModelLoaded
          ? 'unloaded'
          : micStatus === 'listening'
            ? 'listening'
            : 'ready';

  const readinessLabel =
    micReadiness === 'unloaded'
      ? isActivePackCached
        ? 'Downloaded · click mic'
        : downloadedPacks.length > 0
          ? `${settings.packId} not downloaded`
          : 'No model downloaded'
      : micReadiness === 'loading'
        ? downloadDetail?.phase === 'verifying'
          ? `Verifying ${downloadPercent}%`
          : `Loading ${downloadPercent}%`
        : micReadiness === 'busy'
          ? micStatus === 'no-signal'
            ? 'No mic signal'
            : micStatus === 'muted'
              ? 'Mic muted'
              : 'Busy'
          : micReadiness === 'listening'
            ? 'Listening'
            : 'Ready';

  const renderTitleBarLeft = useCallback(
    () => (
      <button
        type="button"
        className="titlebar-btn titlebar-brand"
        onClick={() => void handleBackToLanding()}
        title="Back to home"
      >
        <span aria-hidden="true">&larr;</span>
        <span>OpenDocTTS</span>
      </button>
    ),
    [handleBackToLanding],
  );

  const isDictating =
    micStatus === 'listening' ||
    micStatus === 'processing' ||
    micStatus === 'no-signal' ||
    micStatus === 'muted';

  const currentLangMeta = getLanguageMeta(settings.language);
  const homeVoiceCommands = useMemo(
    () => getHomeVoiceCommands(settings.language),
    [settings.language],
  );

  const runHomeCommand = useCallback(
    (action: HomeCommandAction) => {
      if (action === 'create_doc') {
        handleCreateNewDoc();
      } else if (action === 'open_doc') {
        void handleOpenDocx();
      } else if (action === 'start_dictation') {
        handleCreateNewDoc();
        void handleMicToggle();
      } else if (action === 'stop_listening') {
        void stopDictation();
      }
    },
    [handleCreateNewDoc, handleMicToggle, handleOpenDocx, stopDictation],
  );

  const renderTitleBarRight = useCallback(
    () => (
      <div className="titlebar-actions">
        {micReadiness === 'loading' && (
          <span className="titlebar-progress" aria-live="polite">
            {downloadPercent}%
          </span>
        )}
        <button
          type="button"
          className="titlebar-btn lang-switch-btn"
          onClick={() => {
            setModelsUnavailable(null);
            setDownloadConsentOpen(true);
          }}
          title={`Dictation language: ${currentLangMeta.nativeName} (${currentLangMeta.name}) — click to change`}
          aria-label={`Change dictation language (current: ${currentLangMeta.name})`}
        >
          <span>{settings.language.toUpperCase()}</span>
          <span className="lang-switch-btn__caret" aria-hidden="true">
            &#9662;
          </span>
        </button>
        <MicButton
          readiness={micReadiness}
          progress={downloadProgress}
          size="compact"
          onClick={() => void handleMicToggle()}
        />
        {isDictating && (
          <button
            type="button"
            className="stop-mic-btn"
            onClick={() => void stopDictation()}
            title="Stop listening (Ctrl/Cmd+Shift+D)"
            aria-label="Stop listening"
          >
            <MicOffIcon size={13} />
            <span>Stop</span>
          </button>
        )}
        <button
          type="button"
          className="titlebar-btn"
          onClick={() => setSettingsOpen(true)}
          title="Settings"
        >
          Settings
        </button>
      </div>
    ),
    [
      currentLangMeta.name,
      currentLangMeta.nativeName,
      downloadPercent,
      downloadProgress,
      handleMicToggle,
      isDictating,
      micReadiness,
      settings.language,
      stopDictation,
    ],
  );

  const downloadModal = downloadConsentOpen && (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="dl-title">
      <div className="modal">
        {!speechSupported ? (
          <>
            <h2 id="dl-title">On-device dictation unavailable</h2>
            <p>
              This browser does not support WebAssembly SIMD, which is required for local speech
              recognition. The DOCX editor remains completely usable for creating, editing, and
              saving documents.
            </p>
            <p style={{ fontSize: '0.86rem', color: 'var(--muted)' }}>
              For on-device dictation, open OpenDocTTS in a current version of Chrome, Edge,
              Firefox, or Safari.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setDownloadConsentOpen(false)}
              >
                Continue editing
              </button>
            </div>
          </>
        ) : modelsUnavailable ? (
          <>
            <h2 id="dl-title">Speech model files aren&apos;t bundled yet</h2>
            <p>
              This build does not include the local{' '}
              <a
                href="https://github.com/dkaraush/tinyasr"
                target="_blank"
                rel="noopener noreferrer"
              >
                tinyasr
              </a>{' '}
              model packs under <code>public/models/</code> yet, so live dictation cannot start.
              The DOCX editor remains fully usable for creating, editing, opening, and saving
              documents.
            </p>
            <p style={{ fontSize: '0.86rem', color: 'var(--muted)' }}>
              Missing asset: <code>{modelsUnavailable.join(', ')}</code>. See the{' '}
              <Link href="/download">install &amp; setup guide</Link> to add the{' '}
              <code>.gz</code> model packs and run dictation completely offline.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setModelsUnavailable(null);
                }}
              >
                Retry check
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setDownloadConsentOpen(false)}
              >
                Continue editing
              </button>
            </div>
          </>
        ) : (
          <>
            <h2 id="dl-title">Choose dictation language</h2>
            <p style={{ margin: '0 0 0.75rem', fontSize: '0.9rem', color: 'var(--muted)' }}>
              {selectedLangOption?.cached
                ? `The ${settings.packId} pack is already downloaded on this device.`
                : `One-time download of the ${settings.packId} pack (~${formatBytes(downloadBytes)} incl. Silero VAD & tinypar), stored locally for offline use.`}
            </p>
            <LanguagePicker
              options={languageOptions}
              selectedPackId={settings.packId}
              selectedLanguage={settings.language}
              disabled={micStatus === 'downloading'}
              onSelect={(nextPackId, nextLang) => {
                if (
                  isDictating &&
                  (nextPackId !== settings.packId || nextLang !== settings.language)
                ) {
                  void stopDictation();
                }
                handleSettingsChange({
                  ...settings,
                  packId: nextPackId,
                  language: nextLang,
                });
              }}
            />
            {selectedLangOption && !selectedLangOption.bundled && !selectedLangOption.cached && (
              <p style={{ fontSize: '0.84rem', color: 'var(--warn)', margin: '0.5rem 0 0.25rem' }}>
                The <strong>{selectedLangOption.packId}</strong> pack is not bundled yet. Run{' '}
                <code>node scripts/sync-tinyasr.mjs --pack {selectedLangOption.packId}</code> (or{' '}
                <code>--all</code>) to fetch it from HuggingFace / GitHub.
              </p>
            )}
            <p style={{ fontSize: '0.84rem', color: 'var(--muted)', margin: '0.6rem 0 0' }}>
              You can keep typing while it loads. Audio never leaves this device.
            </p>
            {micStatus === 'downloading' && (
              <div className="progress-block" aria-live="polite">
                <div className="progress-meta">
                  <span>
                    {downloadDetail?.phase === 'verifying'
                      ? `Verifying ${downloadDetail.assetLabel}…`
                      : downloadDetail?.assetLabel
                        ? `Downloading ${downloadDetail.assetLabel}…`
                        : 'Downloading speech model…'}
                  </span>
                  <span>
                    {downloadPercent}%
                    {downloadDetail
                      ? ` · ${formatBytes(downloadDetail.loadedBytes)} / ${formatBytes(downloadDetail.totalBytes)}`
                      : ''}
                  </span>
                </div>
                <div
                  className="progress"
                  role="progressbar"
                  aria-label="Download progress"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={downloadPercent}
                >
                  <div
                    className="progress-fill"
                    style={{ width: `${downloadPercent}%` }}
                  />
                </div>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1rem' }}>
              <button
                type="button"
                className="btn"
                onClick={() => setDownloadConsentOpen(false)}
              >
                {micStatus === 'downloading' ? 'Continue typing' : 'Not now'}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={
                  micStatus === 'downloading' ||
                  Boolean(
                    selectedLangOption &&
                      !selectedLangOption.bundled &&
                      !selectedLangOption.cached,
                  )
                }
                onClick={() => void confirmModelDownload()}
              >
                {micStatus === 'downloading'
                  ? `Downloading… ${downloadPercent}%`
                  : selectedLangOption?.cached
                    ? 'Start dictation'
                    : 'Download & start dictation'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );

  if (view === 'landing') {
    return (
      <div
        className={`landing-shell ${dropActive ? 'drop-active' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDropActive(true);
        }}
        onDragLeave={() => setDropActive(false)}
        onDrop={(e) => void handleDrop(e)}
      >
        {errorBanner && (
          <div className="banner banner-error" role="alert">
            <span>{errorBanner}</span>
            <button type="button" className="btn" onClick={() => setErrorBanner(null)}>
              Dismiss
            </button>
          </div>
        )}

        <main className="landing-main">
          <div className="landing-intro">
            <h1 className="landing-brand">OpenDocTTS</h1>
            <p className="landing-description">
              OpenDocTTS is an offline-first, privacy-first DOCX writer with built-in on-device
              speech dictation. Write, format, open, and save real Microsoft Word (.docx) documents
              and dictate hands-free &mdash; without accounts, cloud sync, analytics, or uploading
              a single byte of your text or voice.
            </p>
          </div>

          <MicButton
            readiness={micReadiness}
            progress={downloadProgress}
            size="hero"
            onClick={handleStartWithMic}
          />

          <div className="landing-status-row">
            <span className={`mic-status-pill mic-status-pill--${micReadiness}`} aria-live="polite">
              <span className="mic-status-dot" aria-hidden="true" />
              {readinessLabel}
            </span>
            {isDictating && (
              <button
                type="button"
                className="stop-mic-btn stop-mic-btn--sm"
                onClick={() => void stopDictation()}
                title="Stop listening (Ctrl/Cmd+Shift+D)"
                aria-label="Stop listening"
              >
                <MicOffIcon size={12} />
                <span>Stop</span>
              </button>
            )}
            <button
              type="button"
              className="landing-lang-pill"
              onClick={() => {
                setModelsUnavailable(null);
                setDownloadConsentOpen(true);
              }}
              title="Change dictation language"
              aria-label={`Change dictation language (current: ${currentLangMeta.name})`}
            >
              <span>{currentLangMeta.nativeName}</span>
              <span aria-hidden="true">&#9662;</span>
            </button>
          </div>

          {isDictating && (
            <div className="landing-live-preview" aria-live="polite">
              <span className="meter landing-live-meter" aria-label="Microphone level">
                <span className="meter-fill" style={{ width: `${Math.round(micLevel * 100)}%` }} />
              </span>
              <span>
                {partialPreview ||
                  (lastHeard
                    ? `Heard: "${lastHeard}"`
                    : `Listening in ${currentLangMeta.nativeName}… say a command below`)}
              </span>
            </div>
          )}

          {pendingOpenPrompt && (
            <div className="landing-open-prompt" role="status">
              <span>Heard &ldquo;open a document&rdquo; &mdash; click to pick your file:</span>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setPendingOpenPrompt(false);
                  void handleOpenDocx();
                }}
              >
                Choose .docx file
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => setPendingOpenPrompt(false)}
              >
                Cancel
              </button>
            </div>
          )}

          <h2 className="landing-title">What would you like to do?</h2>
          <p className="landing-subtitle">
            Local first, privacy first &mdash; built using{' '}
            <a
              href="https://github.com/dkaraush/tinyasr"
              target="_blank"
              rel="noopener noreferrer"
            >
              tinyasr
            </a>
            .
          </p>

          <div className="landing-actions">
            <button
              type="button"
              className="btn btn-primary landing-action-btn"
              onClick={handleCreateNewDoc}
            >
              Create a new doc
            </button>
            <button
              type="button"
              className="btn landing-action-btn"
              onClick={() => void handleOpenDocx()}
            >
              Open a doc
            </button>
          </div>

          {recentDoc && (
            <button
              type="button"
              className="landing-resume"
              onClick={() => handleResumeRecentDoc(recentDoc)}
            >
              Continue &ldquo;{recentDoc.title || 'Untitled'}&rdquo;
            </button>
          )}

          <section
            className="landing-commands"
            aria-label={homeVoiceCommands.heading}
          >
            <div className="landing-commands__label">
              {homeVoiceCommands.heading} ({currentLangMeta.nativeName})
            </div>
            <div className="landing-commands__list">
              {homeVoiceCommands.commands.map((cmd) => (
                <button
                  key={cmd.action}
                  type="button"
                  className="landing-command-chip"
                  disabled={cmd.action === 'stop_listening' && !isDictating}
                  onClick={() => runHomeCommand(cmd.action)}
                  title={`Say "${cmd.phrase}" or click to run`}
                >
                  &ldquo;{cmd.phrase}&rdquo;
                </button>
              ))}
            </div>
          </section>

          {downloadedPacks.length > 0 && (
            <section className="landing-models" aria-label="Downloaded models">
              <div className="landing-commands__label">Downloaded on this device</div>
              <div className="landing-models__list">
                {downloadedPacks.map((pack) => (
                  <button
                    key={pack.id}
                    type="button"
                    className={`landing-model-pill ${
                      pack.id === settings.packId ? 'landing-model-pill--active' : ''
                    }`}
                    onClick={() =>
                      handleSettingsChange({
                        ...settings,
                        packId: pack.id,
                        language: pack.languages?.[0] ?? settings.language,
                      })
                    }
                    title={`Use ${pack.label}`}
                  >
                    <span className="mic-status-dot" aria-hidden="true" />
                    <span>{pack.id}</span>
                    <span className="landing-model-pill__size">{formatBytes(pack.sizeBytes)}</span>
                  </button>
                ))}
                <button
                  type="button"
                  className="landing-model-manage"
                  onClick={() => setSettingsOpen(true)}
                >
                  Manage
                </button>
              </div>
            </section>
          )}
        </main>

        <LandingOverview />

        <AppFooter />

        {downloadModal}

        <SettingsDrawer
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          settings={settings}
          onChange={handleSettingsChange}
          manifest={manifest}
          cachedModels={cachedModels}
          busy={micStatus === 'downloading'}
          onModelDeleted={(id) => void handleModelDeleted(id)}
          onExportAll={() => void handleExportAll()}
          onDeleteAll={() => void handleDeleteAll()}
        />
      </div>
    );
  }

  return (
    <div className="editor-shell">
      {errorBanner && (
        <div className="banner banner-error" role="alert">
          <span>{errorBanner}</span>
          <button type="button" className="btn" onClick={() => setErrorBanner(null)}>
            Dismiss
          </button>
        </div>
      )}

      {swUpdateWaiting && (
        <div className="banner" role="status">
          <span>An offline app update is ready.</span>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              swUpdateWaiting.postMessage({ type: 'SKIP_WAITING' });
              window.location.reload();
            }}
          >
            Reload to update
          </button>
        </div>
      )}

      <main
        className={`editor-main docx-main ${dropActive ? 'drop-active' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDropActive(true);
        }}
        onDragLeave={() => setDropActive(false)}
        onDrop={(e) => void handleDrop(e)}
      >
        <DocxSurface
          ref={editorRef}
          initialSource={initialSource}
          colorMode={settings.theme}
          title={title}
          onTitleChange={(next) => {
            setTitle(next);
            scheduleAutosave();
          }}
          onOpen={() => void handleOpenDocx()}
          onSave={() => void handleSaveDocx()}
          onReady={() => {
            const textNow = editorRef.current?.getPlainText() ?? '';
            setPlainText(textNow);
            if (isDevanagariLanguage(settingsRef.current.language)) {
              editorRef.current?.setFontFamily(MANGAL_UNICODE_FONT);
            }
          }}
          onChange={() => {
            const textNow = editorRef.current?.getPlainText() ?? '';
            setPlainText(textNow);
            scheduleAutosave();
          }}
          onFontError={(msg) => setErrorBanner(`Font error: ${msg}`)}
          renderTitleBarLeft={renderTitleBarLeft}
          renderTitleBarRight={renderTitleBarRight}
        />
      </main>

      {partialPreview && (
        <div className="partial-preview" aria-live="polite">
          {partialPreview}
        </div>
      )}

      <footer className="status-bar">
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <span className={`mic-status-inline mic-status-inline--${micReadiness}`} aria-live="polite">
            <span className="mic-status-dot" aria-hidden="true" />
            <span>
              Mic: <strong>{readinessLabel}</strong>
            </span>
          </span>
          {micStatus === 'downloading' ? (
            <span className="status-progress" aria-live="polite">
              <span
                className="progress progress-inline"
                role="progressbar"
                aria-label="Model download progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={downloadPercent}
              >
                <span className="progress-fill" style={{ width: `${downloadPercent}%` }} />
              </span>
              <span>{downloadPercent}%</span>
            </span>
          ) : (
            <span className="meter" aria-label="Microphone level">
              <span className="meter-fill" style={{ width: `${Math.round(micLevel * 100)}%` }} />
            </span>
          )}
          {isDictating && (
            <button
              type="button"
              className="stop-mic-btn stop-mic-btn--sm"
              onClick={() => void stopDictation()}
              title="Stop listening (Ctrl/Cmd+Shift+D)"
              aria-label="Stop listening"
            >
              <MicOffIcon size={12} />
              <span>Stop listening</span>
            </button>
          )}
          <button
            type="button"
            className="status-lang-btn"
            onClick={() => {
              setModelsUnavailable(null);
              setDownloadConsentOpen(true);
            }}
            title="Click to change dictation language"
          >
            Lang: <strong>{currentLangMeta.nativeName}</strong> ({settings.language}) &#9662;
          </button>
          <span>{savedLabel}</span>
          {capsLabel && <span>{capsLabel}</span>}
        </div>
        <div className="status-right">
          <span>
            {stats.words} words · {stats.readingTimeMinutes} min read · {stats.dictatedWords} dictated
          </span>
          <span aria-hidden="true">&middot;</span>
          <span>
            Built with <span className="app-footer__heart" aria-label="love">&hearts;</span> by{' '}
            <a
              href="https://github.com/Shivvam"
              target="_blank"
              rel="noopener noreferrer"
              className="status-credit-link"
            >
              Shivvam
            </a>
          </span>
        </div>
      </footer>

      {downloadModal}

      <SettingsDrawer
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        settings={settings}
        onChange={handleSettingsChange}
        manifest={manifest}
        cachedModels={cachedModels}
        busy={micStatus === 'downloading'}
        onModelDeleted={(id) => void handleModelDeleted(id)}
        onExportAll={() => void handleExportAll()}
        onDeleteAll={() => void handleDeleteAll()}
      />
    </div>
  );
}

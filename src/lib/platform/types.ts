export interface Word {
  text: string;
  start: number;
  end: number;
}

export type SpeechEvent =
  | { type: 'commit'; words: Word[] }
  | { type: 'partial'; open: Word[]; tail: Word[] }
  | { type: 'eou'; at: number; p: number }
  | { type: 'replace'; words: Word[] }
  | { type: 'level'; rms: number }
  | { type: 'error'; code: string; message: string };

export interface SpeechStartOptions {
  lang: string;
  deviceId?: string;
  vocabulary: string[];
  echoCancellation?: boolean;
  noiseSuppression?: boolean;
  autoGainControl?: boolean;
}

export interface SpeechEngine {
  load(packId: string, onProgress: (p: number) => void): Promise<void>;
  start(opts: SpeechStartOptions): Promise<void>;
  stop(): Promise<void>;
  subscribe(cb: (e: SpeechEvent) => void): () => void;
}

export type ThemeMode = 'light' | 'dark' | 'system';

export interface ReplacementRule {
  id: string;
  from: string;
  to: string;
  enabled: boolean;
}

export interface Snippet {
  id: string;
  name: string;
  text: string;
}

export interface AppSettings {
  theme: ThemeMode;
  language: string;
  packId: string;
  commandsEnabled: boolean;
  fillerCleanup: boolean;
  pushToTalk: boolean;
  echoCancellation: boolean;
  noiseSuppression: boolean;
  autoGainControl: boolean;
  selectedDeviceId?: string;
  vocabulary: string[];
  replacements: ReplacementRule[];
  snippets: Snippet[];
  dictatedWordsTotal: number;
}

export interface DocumentSnapshot {
  id: string;
  title: string;
  /** Plain text mirror for stats, search, recovery, and fallback editing. */
  plainText: string;
  /** Raw DOCX bytes when backed by a real DOCX file or serialized buffer. */
  docxBytes?: ArrayBuffer;
  updatedAt: number;
  version: number;
  dictatedWords: number;
}

export interface AutosaveVersion {
  id: string;
  docId: string;
  title: string;
  plainText: string;
  docxBytes?: ArrayBuffer;
  savedAt: number;
  version: number;
}

export interface StorageExportBundle {
  exportedAt: string;
  app: 'opendoctts';
  schemaVersion: 1;
  settings: AppSettings;
  documents: Array<Omit<DocumentSnapshot, 'docxBytes'> & { docxBase64?: string }>;
  versions: Array<Omit<AutosaveVersion, 'docxBytes'> & { docxBase64?: string }>;
}

export interface StorageAdapter {
  getSettings(): Promise<AppSettings>;
  saveSettings(settings: AppSettings): Promise<void>;
  getDocument(id: string): Promise<DocumentSnapshot | null>;
  listDocuments(): Promise<DocumentSnapshot[]>;
  saveDocument(doc: DocumentSnapshot, keepVersions?: number): Promise<void>;
  listVersions(docId: string): Promise<AutosaveVersion[]>;
  exportAll(): Promise<StorageExportBundle>;
  deleteAll(): Promise<void>;
  requestPersistence(): Promise<boolean>;
}

export interface ModelAsset {
  id: string;
  label: string;
  file: string;
  compressedBytes: number;
  license: string;
  sha256: string;
  role?: 'vad' | 'paragraph';
  languages?: string[];
  default?: boolean;
}

export interface ModelManifest {
  schemaVersion: number;
  updatedAt: string;
  note?: string;
  requiredComponents: ModelAsset[];
  packs: ModelAsset[];
}

import type {
  AppSettings,
  AutosaveVersion,
  DocumentSnapshot,
  StorageAdapter,
  StorageExportBundle,
} from './types';

const DB_NAME = 'opendoctts_v1';
const DB_VERSION = 1;
const STORE_SETTINGS = 'settings';
const STORE_DOCS = 'documents';
const STORE_VERSIONS = 'versions';
const SETTINGS_KEY = 'default';
const MAX_AUTOSAVE_VERSIONS = 10;
const MAX_FULL_DOCX_VERSIONS = 3;

let dbPromise: Promise<IDBDatabase> | null = null;

function resetDbPromise(): void {
  dbPromise = null;
}

function getDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      dbPromise = null;
      reject(new Error('IndexedDB is unavailable in this environment.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS);
      }
      if (!db.objectStoreNames.contains(STORE_DOCS)) {
        db.createObjectStore(STORE_DOCS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_VERSIONS)) {
        const versions = db.createObjectStore(STORE_VERSIONS, { keyPath: 'id' });
        versions.createIndex('by_doc', 'docId', { unique: false });
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      db.onversionchange = () => {
        db.close();
        resetDbPromise();
      };
      db.onclose = () => resetDbPromise();
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('Failed to open IndexedDB.'));
    };
  });
  return dbPromise;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  language: 'en',
  packId: 'en-es-it-pt',
  commandsEnabled: true,
  fillerCleanup: false,
  pushToTalk: false,
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
  vocabulary: [],
  replacements: [
    { id: 'r-openai', from: 'open A I', to: 'OpenAI', enabled: true },
  ],
  snippets: [
    {
      id: 's-signoff',
      name: 'sign off',
      text: 'Best regards,\n',
    },
  ],
  dictatedWordsTotal: 0,
};

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed.'));
  });
}

function bytesToBase64(buffer?: ArrayBuffer): string | undefined {
  if (!buffer) return undefined;
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export class IndexedDbStorage implements StorageAdapter {
  async getSettings(): Promise<AppSettings> {
    try {
      const db = await getDb();
      const tx = db.transaction(STORE_SETTINGS, 'readonly');
      const stored = await reqToPromise(tx.objectStore(STORE_SETTINGS).get(SETTINGS_KEY));
      return {
        ...DEFAULT_SETTINGS,
        ...(stored as Partial<AppSettings> | undefined),
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  async saveSettings(settings: AppSettings): Promise<void> {
    const db = await getDb();
    const tx = db.transaction(STORE_SETTINGS, 'readwrite');
    tx.objectStore(STORE_SETTINGS).put(settings, SETTINGS_KEY);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save settings.'));
    });
  }

  async getDocument(id: string): Promise<DocumentSnapshot | null> {
    const db = await getDb();
    const tx = db.transaction(STORE_DOCS, 'readonly');
    const doc = await reqToPromise(tx.objectStore(STORE_DOCS).get(id));
    return (doc as DocumentSnapshot | undefined) ?? null;
  }

  async listDocuments(): Promise<DocumentSnapshot[]> {
    const db = await getDb();
    const tx = db.transaction(STORE_DOCS, 'readonly');
    const docs = await reqToPromise(tx.objectStore(STORE_DOCS).getAll());
    return (docs as DocumentSnapshot[]).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  async saveDocument(doc: DocumentSnapshot, keepVersions = MAX_AUTOSAVE_VERSIONS): Promise<void> {
    const db = await getDb();
    const tx = db.transaction([STORE_DOCS, STORE_VERSIONS], 'readwrite');
    tx.objectStore(STORE_DOCS).put(doc);

    const versionStore = tx.objectStore(STORE_VERSIONS);
    const index = versionStore.index('by_doc');
    const existing = (await reqToPromise(index.getAll(doc.id))) as AutosaveVersion[];
    existing.sort((a, b) => b.savedAt - a.savedAt);

    // Avoid duplicating unchanged snapshots (e.g. window blur with no edits).
    const latest = existing[0];
    const isDuplicate =
      latest &&
      latest.title === doc.title &&
      latest.plainText === doc.plainText &&
      (latest.docxBytes?.byteLength ?? 0) === (doc.docxBytes?.byteLength ?? 0);

    if (!isDuplicate) {
      const snapshot: AutosaveVersion = {
        id: `${doc.id}:${doc.version}:${doc.updatedAt}`,
        docId: doc.id,
        title: doc.title,
        plainText: doc.plainText,
        docxBytes: doc.docxBytes,
        savedAt: doc.updatedAt,
        version: doc.version,
      };
      versionStore.put(snapshot);
      existing.unshift(snapshot);
    }

    // Keep full DOCX binary bytes only on the newest versions to avoid 10x disk bloat
    // for documents containing embedded images or media; older versions keep plainText.
    for (let i = MAX_FULL_DOCX_VERSIONS; i < Math.min(existing.length, keepVersions); i++) {
      const row = existing[i];
      if (row.docxBytes) {
        const { docxBytes: _drop, ...slim } = row;
        versionStore.put(slim);
      }
    }

    // Prune older autosave versions down to the last N per document.
    for (const stale of existing.slice(keepVersions)) {
      versionStore.delete(stale.id);
    }

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save document.'));
    });
  }

  async listVersions(docId: string): Promise<AutosaveVersion[]> {
    const db = await getDb();
    const tx = db.transaction(STORE_VERSIONS, 'readonly');
    const index = tx.objectStore(STORE_VERSIONS).index('by_doc');
    const rows = (await reqToPromise(index.getAll(docId))) as AutosaveVersion[];
    return rows.sort((a, b) => b.savedAt - a.savedAt);
  }

  async exportAll(): Promise<StorageExportBundle> {
    const [settings, documents] = await Promise.all([
      this.getSettings(),
      this.listDocuments(),
    ]);
    const allVersions: AutosaveVersion[] = [];
    for (const doc of documents) {
      const v = await this.listVersions(doc.id);
      allVersions.push(...v);
    }
    return {
      exportedAt: new Date().toISOString(),
      app: 'opendoctts',
      schemaVersion: 1,
      settings,
      documents: documents.map(({ docxBytes, ...rest }) => ({
        ...rest,
        docxBase64: bytesToBase64(docxBytes),
      })),
      versions: allVersions.map(({ docxBytes, ...rest }) => ({
        ...rest,
        docxBase64: bytesToBase64(docxBytes),
      })),
    };
  }

  async deleteAll(): Promise<void> {
    if (dbPromise) {
      try {
        const db = await dbPromise;
        db.close();
      } catch {
        // Ignore open errors during reset.
      }
      resetDbPromise();
    }
    if (typeof indexedDB !== 'undefined') {
      await new Promise<void>((resolve, reject) => {
        const req = indexedDB.deleteDatabase(DB_NAME);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error ?? new Error('Failed to delete IndexedDB.'));
        req.onblocked = () => resolve();
      });
    }
    if (typeof navigator !== 'undefined' && navigator.storage?.getDirectory) {
      try {
        const root = await navigator.storage.getDirectory();
        const opfs = root as unknown as {
          entries?: () => AsyncIterable<[string, FileSystemHandle]>;
        };
        if (opfs.entries) {
          for await (const [name] of opfs.entries()) {
            await root.removeEntry(name, { recursive: true });
          }
        }
      } catch {
        // Ignore if OPFS is unavailable or empty.
      }
    }
    if (typeof caches !== 'undefined') {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith('opendoctts-'))
          .map((k) => caches.delete(k)),
      );
    }
  }

  async requestPersistence(): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) {
      return false;
    }
    try {
      return await navigator.storage.persist();
    } catch {
      return false;
    }
  }
}

export const storage: StorageAdapter = new IndexedDbStorage();

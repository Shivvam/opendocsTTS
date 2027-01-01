'use client';

import { useEffect, useState } from 'react';
import type {
  AppSettings,
  ModelManifest,
  ThemeMode,
} from '../lib/platform/types';
import { formatBytes, isPlaceholderChecksum } from '../lib/models/manifest';
import {
  deleteAllCachedModels,
  deleteCachedAsset,
  listCachedModels,
  type CachedModelEntry,
} from '../lib/platform/speech';
import { getLanguageMeta } from './LanguagePicker';

interface SettingsDrawerProps {
  open: boolean;
  onClose: () => void;
  settings: AppSettings;
  onChange: (next: AppSettings) => void;
  manifest: ModelManifest | null;
  cachedModels?: CachedModelEntry[];
  busy?: boolean;
  onModelDeleted?: (modelId: string | 'all') => void;
  onExportAll: () => void;
  onDeleteAll: () => void;
}

export function SettingsDrawer({
  open,
  onClose,
  settings,
  onChange,
  manifest,
  cachedModels: cachedModelsProp,
  busy = false,
  onModelDeleted,
  onExportAll,
  onDeleteAll,
}: SettingsDrawerProps) {
  const [vocabInput, setVocabInput] = useState(settings.vocabulary.join('\n'));
  const [ruleFrom, setRuleFrom] = useState('');
  const [ruleTo, setRuleTo] = useState('');
  const [snippetName, setSnippetName] = useState('');
  const [snippetText, setSnippetText] = useState('');
  const [localCachedModels, setLocalCachedModels] = useState<CachedModelEntry[]>([]);
  const [deletingModelId, setDeletingModelId] = useState<string | null>(null);

  const cachedModels = cachedModelsProp ?? localCachedModels;

  useEffect(() => {
    if (!open || !manifest || cachedModelsProp !== undefined) return;
    let active = true;
    void listCachedModels(manifest).then((rows) => {
      if (active) setLocalCachedModels(rows);
    });
    return () => {
      active = false;
    };
  }, [open, manifest, cachedModelsProp]);

  if (!open) return null;

  const update = (patch: Partial<AppSettings>) =>
    onChange({ ...settings, ...patch });

  const totalCachedBytes = cachedModels
    .filter((m) => m.cached)
    .reduce((sum, m) => sum + m.sizeBytes, 0);
  const anyCached = cachedModels.some((m) => m.cached);

  const handleDeleteOne = async (id: string) => {
    if (!manifest) return;
    setDeletingModelId(id);
    try {
      await deleteCachedAsset(id);
      if (cachedModelsProp === undefined) {
        setLocalCachedModels(await listCachedModels(manifest));
      }
      onModelDeleted?.(id);
    } finally {
      setDeletingModelId(null);
    }
  };

  const handleDeleteAllModels = async () => {
    if (!manifest) return;
    setDeletingModelId('all');
    try {
      await deleteAllCachedModels(manifest);
      if (cachedModelsProp === undefined) {
        setLocalCachedModels(await listCachedModels(manifest));
      }
      onModelDeleted?.('all');
    } finally {
      setDeletingModelId(null);
    }
  };

  return (
    <aside className="drawer" role="dialog" aria-modal="true" aria-label="Settings">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <h2>Settings</h2>
        <button type="button" className="btn" onClick={onClose}>
          Close
        </button>
      </div>

      <div className="field">
        <label htmlFor="theme-select">Theme</label>
        <select
          id="theme-select"
          value={settings.theme}
          onChange={(e) => update({ theme: e.target.value as ThemeMode })}
        >
          <option value="system">System</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </div>

      <div className="field">
        <label htmlFor="pack-select">Speech language pack</label>
        <select
          id="pack-select"
          value={settings.packId}
          onChange={(e) => {
            const packId = e.target.value;
            const pack = manifest?.packs.find((p) => p.id === packId);
            update({
              packId,
              language: pack?.languages?.[0] ?? settings.language,
            });
          }}
        >
          {(manifest?.packs ?? [
            { id: 'en-es-it-pt', label: 'English, Spanish, Italian, Portuguese', compressedBytes: 32505856 },
          ]).map((p) => (
            <option key={p.id} value={p.id}>
              {p.label} (~{formatBytes(p.compressedBytes)})
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="lang-select">Session language (one per session)</label>
        <select
          id="lang-select"
          value={settings.language}
          onChange={(e) => update({ language: e.target.value })}
        >
          {(manifest?.packs.find((p) => p.id === settings.packId)?.languages ?? ['en', 'es', 'it', 'pt']).map((l) => {
            const meta = getLanguageMeta(l);
            return (
              <option key={l} value={l}>
                {meta.nativeName} — {meta.name} ({l})
              </option>
            );
          })}
        </select>
      </div>

      <div className="field">
        <div className="models-header">
          <label style={{ margin: 0 }}>Downloaded speech models</label>
          <span className="models-total">
            {anyCached ? `${formatBytes(totalCachedBytes)} cached` : 'None cached'}
          </span>
        </div>
        <div className="models-list">
          {cachedModels.length === 0 && (
            <div className="model-row">
              <span className="model-row__meta">Loading model status…</span>
            </div>
          )}
          {cachedModels.map((item) => (
            <div key={item.id} className="model-row">
              <div className="model-row__info">
                <div className="model-row__name">
                  {item.label}
                  {item.kind === 'required' && (
                    <span className="badge" style={{ marginLeft: '0.35rem' }}>
                      Core
                    </span>
                  )}
                </div>
                <div className="model-row__meta">
                  {item.cached ? (
                    <span className="model-status--cached">
                      Downloaded · {formatBytes(item.sizeBytes)}
                    </span>
                  ) : item.bundled ? (
                    <span>Available (~{formatBytes(item.sizeBytes)})</span>
                  ) : (
                    <span>Not bundled</span>
                  )}
                </div>
              </div>
              {item.cached && (
                <button
                  type="button"
                  className="btn btn-danger model-row__btn"
                  disabled={busy || deletingModelId !== null}
                  onClick={() => void handleDeleteOne(item.id)}
                >
                  {deletingModelId === item.id ? 'Removing…' : 'Delete'}
                </button>
              )}
            </div>
          ))}
        </div>
        {anyCached && (
          <button
            type="button"
            className="btn btn-danger"
            style={{ width: '100%', justifyContent: 'center', marginTop: '0.45rem' }}
            disabled={busy || deletingModelId !== null}
            onClick={() => void handleDeleteAllModels()}
          >
            {deletingModelId === 'all' ? 'Deleting models…' : 'Delete all cached models'}
          </button>
        )}
        {manifest && manifest.packs.some((p) => isPlaceholderChecksum(p.sha256)) && (
          <p className="guide-note" style={{ marginTop: '0.35rem' }}>
            Unbundled packs can be added locally with <code>node scripts/sync-tinyasr.mjs --all</code>.
          </p>
        )}
      </div>

      <div className="field">
        <label>
          <input
            type="checkbox"
            checked={settings.commandsEnabled}
            onChange={(e) => update({ commandsEnabled: e.target.checked })}
          />{' '}
          Enable English voice commands
        </label>
        <label>
          <input
            type="checkbox"
            checked={settings.fillerCleanup}
            onChange={(e) => update({ fillerCleanup: e.target.checked })}
          />{' '}
          Remove filler words (um, uh, er)
        </label>
        <label>
          <input
            type="checkbox"
            checked={settings.pushToTalk}
            onChange={(e) => update({ pushToTalk: e.target.checked })}
          />{' '}
          Push-to-talk (hold Space while mic button focused)
        </label>
      </div>

      <div className="field">
        <label>Microphone processing (defaults off per tinyasr spec)</label>
        <label>
          <input
            type="checkbox"
            checked={settings.echoCancellation}
            onChange={(e) => update({ echoCancellation: e.target.checked })}
          />{' '}
          Echo cancellation
        </label>
        <label>
          <input
            type="checkbox"
            checked={settings.noiseSuppression}
            onChange={(e) => update({ noiseSuppression: e.target.checked })}
          />{' '}
          Noise suppression
        </label>
        <label>
          <input
            type="checkbox"
            checked={settings.autoGainControl}
            onChange={(e) => update({ autoGainControl: e.target.checked })}
          />{' '}
          Auto gain control
        </label>
      </div>

      <div className="field">
        <label htmlFor="vocab-input">Custom vocabulary (one term per line)</label>
        <textarea
          id="vocab-input"
          rows={3}
          value={vocabInput}
          onChange={(e) => {
            setVocabInput(e.target.value);
            update({
              vocabulary: e.target.value
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean),
            });
          }}
        />
      </div>

      <div className="field">
        <label>Text replacements</label>
        {settings.replacements.map((r) => (
          <div
            key={r.id}
            style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: '0.25rem' }}
          >
            <span>
              &ldquo;{r.from}&rdquo; → &ldquo;{r.to}&rdquo;
            </span>
            <button
              type="button"
              className="btn"
              onClick={() =>
                update({
                  replacements: settings.replacements.filter((x) => x.id !== r.id),
                })
              }
            >
              Remove
            </button>
          </div>
        ))}
        <div style={{ display: 'flex', gap: '0.35rem', marginTop: '0.35rem' }}>
          <input
            type="text"
            placeholder="From"
            value={ruleFrom}
            onChange={(e) => setRuleFrom(e.target.value)}
          />
          <input
            type="text"
            placeholder="To"
            value={ruleTo}
            onChange={(e) => setRuleTo(e.target.value)}
          />
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (!ruleFrom.trim()) return;
              update({
                replacements: [
                  ...settings.replacements,
                  {
                    id: `r-${Date.now()}`,
                    from: ruleFrom.trim(),
                    to: ruleTo,
                    enabled: true,
                  },
                ],
              });
              setRuleFrom('');
              setRuleTo('');
            }}
          >
            Add
          </button>
        </div>
      </div>

      <div className="field">
        <label>Snippets (say &ldquo;insert snippet NAME&rdquo;)</label>
        {settings.snippets.map((s) => (
          <div
            key={s.id}
            style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', marginBottom: '0.25rem' }}
          >
            <span>{s.name}</span>
            <button
              type="button"
              className="btn"
              onClick={() =>
                update({
                  snippets: settings.snippets.filter((x) => x.id !== s.id),
                })
              }
            >
              Remove
            </button>
          </div>
        ))}
        <input
          type="text"
          placeholder="Snippet name"
          value={snippetName}
          onChange={(e) => setSnippetName(e.target.value)}
          style={{ marginBottom: '0.3rem' }}
        />
        <textarea
          rows={2}
          placeholder="Snippet body"
          value={snippetText}
          onChange={(e) => setSnippetText(e.target.value)}
        />
        <button
          type="button"
          className="btn"
          style={{ marginTop: '0.3rem' }}
          onClick={() => {
            if (!snippetName.trim() || !snippetText) return;
            update({
              snippets: [
                ...settings.snippets,
                { id: `s-${Date.now()}`, name: snippetName.trim(), text: snippetText },
              ],
            });
            setSnippetName('');
            setSnippetText('');
          }}
        >
          Add snippet
        </button>
      </div>

      <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '1rem 0' }} />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <button type="button" className="btn" onClick={onExportAll}>
          Export everything (JSON backup)
        </button>
        <button type="button" className="btn btn-danger" onClick={onDeleteAll}>
          Delete everything on this device
        </button>
      </div>
    </aside>
  );
}

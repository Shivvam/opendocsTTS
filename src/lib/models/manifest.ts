import type { ModelAsset, ModelManifest } from '../platform/types';

export const MODEL_MANIFEST_URL = '/models/manifest.json';

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isPlaceholderChecksum(sha256: string): boolean {
  return !/^[a-f0-9]{64}$/i.test(sha256);
}

export function getPackAssets(manifest: ModelManifest, packId: string): ModelAsset[] {
  const pack = manifest.packs.find((p) => p.id === packId);
  if (!pack) {
    throw new Error(`Unknown model pack: ${packId}`);
  }
  return [...manifest.requiredComponents, pack];
}

export function getPackDownloadBytes(manifest: ModelManifest, packId: string): number {
  return getPackAssets(manifest, packId).reduce((sum, item) => sum + item.compressedBytes, 0);
}

export function validateManifestShape(value: unknown): value is ModelManifest {
  if (!value || typeof value !== 'object') return false;
  const m = value as Partial<ModelManifest>;
  if (typeof m.schemaVersion !== 'number') return false;
  if (!Array.isArray(m.requiredComponents) || !Array.isArray(m.packs)) return false;
  const validAsset = (a: unknown): a is ModelAsset => {
    if (!a || typeof a !== 'object') return false;
    const x = a as Partial<ModelAsset>;
    return (
      typeof x.id === 'string' &&
      typeof x.label === 'string' &&
      typeof x.file === 'string' &&
      x.file.startsWith('/') &&
      typeof x.compressedBytes === 'number' &&
      x.compressedBytes > 0 &&
      typeof x.license === 'string' &&
      typeof x.sha256 === 'string'
    );
  };
  return m.requiredComponents.every(validAsset) && m.packs.every(validAsset);
}

export async function fetchManifest(): Promise<ModelManifest> {
  const res = await fetch(MODEL_MANIFEST_URL, { cache: 'no-cache' });
  if (!res.ok) {
    throw new Error(`Failed to fetch model manifest (${res.status}).`);
  }
  const data: unknown = await res.json();
  if (!validateManifestShape(data)) {
    throw new Error('Model manifest failed schema validation.');
  }
  return data;
}

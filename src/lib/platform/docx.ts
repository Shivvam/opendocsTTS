// Security limits from spec §8: treat DOCX files as untrusted and guard against zip bombs.
export const MAX_DOCX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB compressed
export const MAX_DOCX_UNZIPPED_BYTES = 120 * 1024 * 1024; // 120 MB expanded
export const MAX_ZIP_ENTRIES = 5000;

export interface DocxValidationResult {
  ok: boolean;
  error?: string;
  entryCount?: number;
  uncompressedBytes?: number;
}

const EOCD_SIG = 0x06054b50;
const CDH_SIG = 0x02014b50;

/**
 * Validates DOCX container magic bytes, compressed size cap, and central directory
 * uncompressed size sum to reject oversized files and zip bombs before parsing.
 */
export function validateDocxBytes(input: ArrayBuffer | Uint8Array): DocxValidationResult {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.byteLength === 0) {
    return { ok: false, error: 'The file is empty.' };
  }
  if (bytes.byteLength > MAX_DOCX_FILE_BYTES) {
    return {
      ok: false,
      error: `DOCX exceeds the ${Math.round(MAX_DOCX_FILE_BYTES / 1024 / 1024)} MB file size limit.`,
    };
  }
  // ZIP local file header starts with PK\x03\x04
  if (
    bytes.byteLength < 22 ||
    bytes[0] !== 0x50 ||
    bytes[1] !== 0x4b ||
    bytes[2] !== 0x03 ||
    bytes[3] !== 0x04
  ) {
    return { ok: false, error: 'File is not a valid ZIP/DOCX archive.' };
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const searchStart = Math.max(0, bytes.byteLength - 65557);
  let eocdOffset = -1;
  for (let i = bytes.byteLength - 22; i >= searchStart; i--) {
    if (view.getUint32(i, true) === EOCD_SIG) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    return { ok: false, error: 'Corrupt DOCX archive (missing central directory).' };
  }

  const entryCount = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  if (entryCount > MAX_ZIP_ENTRIES) {
    return {
      ok: false,
      error: `DOCX contains too many archive entries (${entryCount}).`,
    };
  }

  let cursor = cdOffset;
  let totalUncompressed = 0;
  for (let i = 0; i < entryCount; i++) {
    if (cursor + 46 > bytes.byteLength || view.getUint32(cursor, true) !== CDH_SIG) {
      return { ok: false, error: 'Corrupt DOCX central directory entry.' };
    }
    const uncompressed = view.getUint32(cursor + 24, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    totalUncompressed += uncompressed;
    if (totalUncompressed > MAX_DOCX_UNZIPPED_BYTES) {
      return {
        ok: false,
        error: `Unzipped DOCX exceeds the ${Math.round(MAX_DOCX_UNZIPPED_BYTES / 1024 / 1024)} MB safety limit.`,
      };
    }
    cursor += 46 + nameLen + extraLen + commentLen;
  }

  return { ok: true, entryCount, uncompressedBytes: totalUncompressed };
}

export function sanitizeFileName(name: string, ext: string): string {
  const base = name
    .trim()
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\.docx$/i, '')
    .replace(/\.txt$/i, '') || 'untitled';
  return `${base}.${ext.replace(/^\./, '')}`;
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function openDocxViaPicker(): Promise<{ name: string; bytes: ArrayBuffer } | null> {
  const win = window as unknown as {
    showOpenFilePicker?: (opts: unknown) => Promise<Array<{ getFile: () => Promise<File> }>>;
  };
  if (win.showOpenFilePicker) {
    try {
      const [handle] = await win.showOpenFilePicker({
        multiple: false,
        types: [
          {
            description: 'Word Document (.docx)',
            accept: {
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
            },
          },
        ],
      });
      const file = await handle.getFile();
      return { name: file.name, bytes: await file.arrayBuffer() };
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return null;
      throw err;
    }
  }
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      resolve({ name: file.name, bytes: await file.arrayBuffer() });
    };
    input.oncancel = () => resolve(null);
    input.click();
  });
}

export async function saveBytesViaPicker(
  bytes: ArrayBuffer,
  suggestedName: string,
  mimeType: string,
  ext: string,
): Promise<boolean> {
  const filename = sanitizeFileName(suggestedName, ext);
  const win = window as unknown as {
    showSaveFilePicker?: (opts: unknown) => Promise<{
      createWritable: () => Promise<{ write: (d: unknown) => Promise<void>; close: () => Promise<void> }>;
    }>;
  };
  if (win.showSaveFilePicker) {
    try {
      const handle = await win.showSaveFilePicker({
        suggestedName: filename,
        types: [{ description: ext.toUpperCase(), accept: { [mimeType]: [`.${ext}`] } }],
      });
      const writable = await handle.createWritable();
      await writable.write(bytes);
      await writable.close();
      return true;
    } catch (err) {
      if ((err as DOMException)?.name === 'AbortError') return false;
      throw err;
    }
  }
  triggerDownload(new Blob([bytes], { type: mimeType }), filename);
  return true;
}

export function exportPlainText(text: string, title: string): void {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, sanitizeFileName(title, 'txt'));
}

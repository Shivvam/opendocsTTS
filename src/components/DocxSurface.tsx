'use client';

import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, type ReactNode } from 'react';
import {
  defineFontResolver,
  DocxEditor,
  runToolbarCommand,
  useFonts,
  type DocxEditorRef,
} from '@docx-editor.dev/react';
import type {
  DocumentChange,
  DocumentSource,
} from '@docx-editor.dev/core/contracts/editor';
import '@docx-editor.dev/react/styles.css';
import { packagedFonts } from '@docx-editor.dev/fonts';
import { convertDocxToMarkdown } from '../lib/export/markdown';
import type { ThemeMode } from '../lib/platform/types';

export interface DocxSurfaceHandle {
  loadDocument: (source: DocumentSource) => void;
  saveDocument: () => Promise<ArrayBuffer | null>;
  insertText: (text: string) => void;
  insertLineBreak: () => void;
  insertParagraphBreak: () => void;
  undo: () => void;
  redo: () => void;
  toggleBold: () => void;
  toggleItalic: () => void;
  toggleList: (kind: 'bullet' | 'ordered') => void;
  setHeading: (level: 1 | 2) => void;
  setFontFamily: (family: string) => void;
  getPlainText: () => string;
  getTextBeforeCaret: () => string;
  focus: () => void;
}

interface DocxSurfaceProps {
  initialSource: DocumentSource;
  colorMode: ThemeMode;
  title: string;
  onTitleChange?: (title: string) => void;
  onOpen?: () => void;
  onSave?: () => void;
  onChange?: (change: DocumentChange) => void;
  onReady?: () => void;
  onFontError?: (message: string) => void;
  renderTitleBarLeft?: () => ReactNode;
  renderTitleBarRight?: () => ReactNode;
}

// Accept both plain filenames (Carlito-Regular.ttf) and bundler-hashed ones
// emitted by Next.js/webpack (Carlito-Regular.db38b769.ttf).
const FONT_FILE_RE = /^([A-Za-z0-9_-]+)(?:\.[A-Za-z0-9_-]+)?\.(ttf|otf)$/i;
const ALLOWED_MEDIA_PATH_RE = /^\/_next\/static\/media\/[A-Za-z0-9._-]+\.(ttf|otf)$/i;

const MANGAL_FAMILY = 'Mangal';
const DEVANAGARI_SUBSTITUTE = 'Noto Sans Devanagari';
const DEVANAGARI_FACES = [
  {
    file: 'NotoSansDevanagari-Regular.ttf',
    weight: 400,
    style: 'normal' as const,
    hash: 'sha256:4e3c66638958c3e2ab5d37f47a8deb89fffeb7be9985c665a519bbc7ba762313',
  },
  {
    file: 'NotoSansDevanagari-Bold.ttf',
    weight: 700,
    style: 'normal' as const,
    hash: 'sha256:6a09c8d797cfc803d32cdc731e809424d74cbaff59f503de34ade421a08e5bc2',
  },
] as const;

const devanagariByteCache = new Map<string, Promise<Uint8Array>>();

function fetchDevanagariFont(file: string): Promise<Uint8Array> {
  const cached = devanagariByteCache.get(file);
  if (cached) return cached;
  const pending = fetch(`/fonts/${file}`, { credentials: 'same-origin', cache: 'force-cache' })
    .then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status} loading /fonts/${file}`);
      return new Uint8Array(await res.arrayBuffer());
    })
    .catch((err) => {
      devanagariByteCache.delete(file);
      throw err;
    });
  devanagariByteCache.set(file, pending);
  return pending;
}

/**
 * Exposes Mangal Unicode (Devanagari) in the editor's font options using the
 * self-hosted open-licensed (SIL OFL) Noto Sans Devanagari face as its offline
 * substitute so Hindi/Marathi text shapes cleanly on every OS with zero CDN calls.
 */
function createDevanagariFontOrigin() {
  return defineFontResolver(async (request) => {
    const requested = new Set(
      [request.defaultFamily, ...request.families].map((f) => f.trim().toLowerCase()),
    );
    const wantsMangal = requested.has(MANGAL_FAMILY.toLowerCase());
    const wantsNoto = requested.has(DEVANAGARI_SUBSTITUTE.toLowerCase());
    if (!wantsMangal && !wantsNoto) {
      return {
        sources: [],
        substitutions: [],
        supportedFamilies: [MANGAL_FAMILY, DEVANAGARI_SUBSTITUTE],
      };
    }

    const loadedFaces = await Promise.all(
      DEVANAGARI_FACES.map(async (face) => ({
        ...face,
        bytes: await fetchDevanagariFont(face.file),
      })),
    );

    const sources = [];
    if (wantsMangal) {
      // Serve the self-hosted OFL Devanagari faces directly for Mangal so the
      // editor treats Mangal as available without showing a "substitute" notice.
      for (const face of loadedFaces) {
        sources.push({
          request: {
            family: MANGAL_FAMILY,
            weight: face.weight,
            style: face.style,
          },
          id: `local-mangal:${face.file}`,
          bytes: face.bytes,
          hash: face.hash,
          faceIndex: 0,
        });
      }
    }
    if (wantsNoto) {
      for (const face of loadedFaces) {
        sources.push({
          request: {
            family: DEVANAGARI_SUBSTITUTE,
            weight: face.weight,
            style: face.style,
          },
          id: `local-devanagari:${face.file}`,
          bytes: face.bytes,
          hash: face.hash,
          faceIndex: 0,
        });
      }
    }

    const substitutions = wantsMangal
      ? [400, 700].map((weight) => ({
          from: { family: MANGAL_FAMILY, weight, style: 'italic' as const },
          to: { family: MANGAL_FAMILY, weight, style: 'normal' as const },
        }))
      : [];

    return {
      sources,
      substitutions,
      supportedFamilies: [MANGAL_FAMILY, DEVANAGARI_SUBSTITUTE],
    };
  });
}

/**
 * Enforces strictly same-origin font fetches with zero CDN traffic (spec E7).
 * Uses Next.js/webpack's content-hashed /_next/static/media/ URLs directly so
 * fonts are never duplicated in public/fonts/ and remain immutably cacheable.
 */
const sameOriginFontFetcher: typeof fetch = (input, init) => {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  let parsed: URL;
  try {
    parsed = new URL(raw, window.location.origin);
  } catch {
    return Promise.reject(new Error(`Invalid font asset URL: ${raw}`));
  }
  if (parsed.origin !== window.location.origin) {
    return Promise.reject(new Error(`Blocked cross-origin font asset request: ${parsed.origin}`));
  }
  if (ALLOWED_MEDIA_PATH_RE.test(parsed.pathname)) {
    return fetch(parsed.pathname, { ...init, credentials: 'same-origin', cache: 'force-cache' });
  }
  const filename = parsed.pathname.split('/').pop() ?? '';
  const match = FONT_FILE_RE.exec(filename);
  if (!match) {
    return Promise.reject(new Error(`Blocked non-local font asset request: ${filename}`));
  }
  return fetch(`/fonts/${match[1]}.${match[2]}`, { ...init, credentials: 'same-origin', cache: 'force-cache' });
};

/**
 * Real @docx-editor.dev/react (Apache-2.0, pinned 2.47.0) editor surface.
 * Uses only open-licensed self-hosted fonts; Google Fonts and CDN resolvers are disabled.
 */
export const DocxSurface = forwardRef<DocxSurfaceHandle, DocxSurfaceProps>(
  function DocxSurface(
    {
      initialSource,
      colorMode,
      title,
      onTitleChange,
      onOpen,
      onSave,
      onChange,
      onReady,
      onFontError,
      renderTitleBarLeft,
      renderTitleBarRight,
    },
    ref,
  ) {
    const hostRef = useRef<HTMLDivElement | null>(null);
    const editorRef = useRef<DocxEditorRef | null>(null);
    const fontOrigin = useMemo(
      () => packagedFonts({ fetcher: sameOriginFontFetcher }),
      [],
    );
    const devanagariOrigin = useMemo(() => createDevanagariFontOrigin(), []);
    const fonts = useFonts(fontOrigin, devanagariOrigin);

    const handlePrintToPdf = useCallback(() => {
      // Close the open File menu before triggering native Print / Save as PDF.
      const host = hostRef.current;
      if (host) {
        const active = document.activeElement as HTMLElement | null;
        active?.blur();
        host.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      }
      setTimeout(() => window.print(), 60);
    }, []);

    const isMac =
      typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform || '');
    const printShortcut = isMac ? '⌘P' : 'Ctrl+P';

    const menuConfig = useMemo(
      () => ({
        exporters: {
          markdown: convertDocxToMarkdown,
        },
        children: (
          <DocxEditor.Menu.File>
            <DocxEditor.Menu.Open />
            <DocxEditor.Menu.Save />
            <DocxEditor.Menu.Separator />
            <DocxEditor.Menu.Submenu labelKey="toolbar.export">
              <DocxEditor.Menu.ExportMarkdown />
              <DocxEditor.Menu.Row
                icon={
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path d="M5 20h14v-2H5v2zm7-18v12.17l3.59-3.58L17 12l-5 5-5-5 1.41-1.41L11 14.17V2h1z" />
                  </svg>
                }
                onSelect={handlePrintToPdf}
              >
                PDF (.pdf)
              </DocxEditor.Menu.Row>
            </DocxEditor.Menu.Submenu>
            <DocxEditor.Menu.Row
              icon={
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M19 8H5c-1.66 0-3 1.34-3 3v6h4v4h12v-4h4v-6c0-1.66-1.34-3-3-3zm-3 11H8v-5h8v5zm3-7c-.55 0-1-.45-1-1s.45-1 1-1 1 .45 1 1-.45 1-1 1zm-1-9H6v4h12V3z" />
                </svg>
              }
              shortcut={printShortcut}
              onSelect={handlePrintToPdf}
            >
              Print
            </DocxEditor.Menu.Row>
            <DocxEditor.Menu.PageSetup />
          </DocxEditor.Menu.File>
        ),
      }),
      [handlePrintToPdf, printShortcut],
    );

    // Improve rename UX on the packaged DocxEditor title input without replacing its chrome.
    useEffect(() => {
      const host = hostRef.current;
      if (!host) return;
      const attach = () => {
        const input = host.querySelector<HTMLInputElement>('input[aria-label="Document name"]');
        if (!input || input.dataset.renameEnhanced === '1') return;
        input.dataset.renameEnhanced = '1';
        input.title = 'Click to rename document (Enter to finish)';
        input.setAttribute('spellcheck', 'false');
        input.addEventListener('focus', () => {
          if (input.value === 'Untitled') {
            requestAnimationFrame(() => input.select());
          }
        });
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            input.blur();
            editorRef.current?.focus();
          }
        });
      };
      attach();
      const observer = new MutationObserver(attach);
      observer.observe(host, { childList: true, subtree: true });
      return () => observer.disconnect();
    }, []);

    useImperativeHandle(ref, () => ({
      loadDocument(source: DocumentSource) {
        editorRef.current?.load(source);
      },
      async saveDocument() {
        return (await editorRef.current?.save()) ?? null;
      },
      insertText(text: string) {
        editorRef.current?.exec({ type: 'insertText', text });
      },
      insertLineBreak() {
        editorRef.current?.exec({ type: 'insertBreak', kind: 'line' });
      },
      insertParagraphBreak() {
        editorRef.current?.exec({ type: 'splitParagraph' });
      },
      undo() {
        editorRef.current?.exec({ type: 'undo' });
      },
      redo() {
        editorRef.current?.exec({ type: 'redo' });
      },
      toggleBold() {
        editorRef.current?.exec({ type: 'toggleMark', mark: 'bold' });
      },
      toggleItalic() {
        editorRef.current?.exec({ type: 'toggleMark', mark: 'italic' });
      },
      toggleList(kind: 'bullet' | 'ordered') {
        editorRef.current?.exec({ type: 'toggleList', kind });
      },
      setHeading(level: 1 | 2) {
        editorRef.current?.exec({
          type: 'setParagraphStyle',
          styleId: level === 1 ? 'Heading1' : 'Heading2',
        });
      },
      setFontFamily(family: string) {
        const editor = editorRef.current?.getEditor() ?? null;
        if (editor) {
          runToolbarCommand(editor, 'font.family', family);
        }
      },
      getPlainText() {
        const editor = editorRef.current?.getEditor();
        if (!editor) return '';
        try {
          return editor
            .getParagraphs()
            .map((p) => p.text)
            .join('\n');
        } catch {
          return '';
        }
      },
      getTextBeforeCaret() {
        const editor = editorRef.current?.getEditor();
        if (!editor) return '';
        try {
          const paras = editor.getParagraphs();
          return paras.length > 0 ? paras[paras.length - 1].text : '';
        } catch {
          return '';
        }
      },
      focus() {
        editorRef.current?.focus();
      },
    }));

    return (
      <div ref={hostRef} className="docx-host">
        <DocxEditor
          ref={editorRef}
          document={initialSource}
          fonts={fonts}
          localFonts="off"
          colorMode={colorMode}
          title={title}
          onTitleChange={onTitleChange}
          onOpen={onOpen}
          onSave={onSave}
          onChange={onChange}
          onReady={() => onReady?.()}
          onFontError={(err) => onFontError?.(err.message)}
          menu={menuConfig}
          renderTitleBarLeft={renderTitleBarLeft}
          renderTitleBarRight={renderTitleBarRight}
        />
      </div>
    );
  },
);

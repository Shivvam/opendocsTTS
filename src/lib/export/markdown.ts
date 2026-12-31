/**
 * Offline, zero-dependency DOCX (.docx OOXML ZIP) to Markdown converter.
 * Uses only standard Web APIs (DataView, TextDecoder, DecompressionStream) so it
 * runs identically in browsers and Node.js >= 20 with zero external packages.
 */

const MAX_DOCX_FILE_BYTES = 25 * 1024 * 1024;
const MAX_DOCX_UNZIPPED_BYTES = 120 * 1024 * 1024;
const MAX_ZIP_ENTRIES = 5000;
const EOCD_SIG = 0x06054b50;
const CDH_SIG = 0x02014b50;
const LFH_SIG = 0x04034b50;

interface ZipEntry {
  name: string;
  method: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

interface XmlNode {
  tag: string;
  attrs: Record<string, string>;
  children: Array<XmlNode | string>;
}

interface RunStyle {
  bold: boolean;
  italic: boolean;
  strike: boolean;
  code: boolean;
  href?: string;
}

interface FormattedChunk {
  text: string;
  style: RunStyle;
}

function readZipDirectory(bytes: Uint8Array): Map<string, ZipEntry> {
  if (bytes.byteLength === 0) {
    throw new Error('The document is empty.');
  }
  if (bytes.byteLength > MAX_DOCX_FILE_BYTES) {
    throw new Error('Document exceeds the 25 MB safety limit.');
  }
  if (
    bytes.byteLength < 22 ||
    bytes[0] !== 0x50 ||
    bytes[1] !== 0x4b ||
    bytes[2] !== 0x03 ||
    bytes[3] !== 0x04
  ) {
    throw new Error('Document is not a valid DOCX/ZIP archive.');
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const decoder = new TextDecoder('utf-8');
  const searchStart = Math.max(0, bytes.byteLength - 65557);
  let eocdOffset = -1;
  for (let i = bytes.byteLength - 22; i >= searchStart; i--) {
    if (view.getUint32(i, true) === EOCD_SIG) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Corrupt DOCX archive (missing central directory).');
  }

  const entryCount = view.getUint16(eocdOffset + 10, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);
  if (entryCount > MAX_ZIP_ENTRIES) {
    throw new Error(`DOCX contains too many entries (${entryCount}).`);
  }

  const entries = new Map<string, ZipEntry>();
  let cursor = cdOffset;
  let totalUncompressed = 0;
  for (let i = 0; i < entryCount; i++) {
    if (cursor + 46 > bytes.byteLength || view.getUint32(cursor, true) !== CDH_SIG) {
      throw new Error('Corrupt DOCX central directory entry.');
    }
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);

    totalUncompressed += uncompressedSize;
    if (totalUncompressed > MAX_DOCX_UNZIPPED_BYTES) {
      throw new Error('Unzipped DOCX exceeds the 120 MB safety limit.');
    }

    const nameEnd = cursor + 46 + nameLen;
    if (nameEnd > bytes.byteLength) {
      throw new Error('Truncated DOCX archive entry name.');
    }
    const name = decoder.decode(bytes.subarray(cursor + 46, nameEnd)).replace(/^\/+/, '');
    entries.set(name, {
      name,
      method,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });

    cursor = nameEnd + extraLen + commentLen;
  }

  return entries;
}

async function inflateDeflateRaw(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'function') {
    throw new Error('Browser does not support DecompressionStream for Markdown export.');
  }
  const stream = new Blob([compressed as unknown as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function readZipText(
  bytes: Uint8Array,
  entries: Map<string, ZipEntry>,
  entryName: string,
): Promise<string | null> {
  const entry = entries.get(entryName);
  if (!entry) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const off = entry.localHeaderOffset;
  if (off + 30 > bytes.byteLength || view.getUint32(off, true) !== LFH_SIG) {
    throw new Error(`Corrupt local header for ${entryName}.`);
  }
  const nameLen = view.getUint16(off + 26, true);
  const extraLen = view.getUint16(off + 28, true);
  const dataStart = off + 30 + nameLen + extraLen;
  const dataEnd = dataStart + entry.compressedSize;
  if (dataEnd > bytes.byteLength) {
    throw new Error(`Truncated archive data for ${entryName}.`);
  }

  const rawSlice = bytes.subarray(dataStart, dataEnd);
  let unpacked: Uint8Array;
  if (entry.method === 0) {
    unpacked = rawSlice;
  } else if (entry.method === 8) {
    unpacked = await inflateDeflateRaw(rawSlice);
  } else {
    throw new Error(`Unsupported ZIP compression method (${entry.method}) for ${entryName}.`);
  }

  return new TextDecoder('utf-8').decode(unpacked);
}

function decodeXmlEntities(input: string): string {
  return input.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (_, entity: string) => {
    switch (entity) {
      case 'amp':
        return '&';
      case 'lt':
        return '<';
      case 'gt':
        return '>';
      case 'quot':
        return '"';
      case 'apos':
        return "'";
      default:
        if (entity.startsWith('#x')) {
          const cp = Number.parseInt(entity.slice(2), 16);
          return Number.isFinite(cp) ? String.fromCodePoint(cp) : _;
        }
        if (entity.startsWith('#')) {
          const cp = Number.parseInt(entity.slice(1), 10);
          return Number.isFinite(cp) ? String.fromCodePoint(cp) : _;
        }
        return _;
    }
  });
}

function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let match: RegExpExecArray | null;
  while ((match = attrRe.exec(raw)) !== null) {
    attrs[match[1]] = decodeXmlEntities(match[2] ?? match[3] ?? '');
  }
  return attrs;
}

function parseXml(xml: string): XmlNode {
  const root: XmlNode = { tag: '__root__', attrs: {}, children: [] };
  const stack: XmlNode[] = [root];
  const len = xml.length;
  let i = 0;

  while (i < len) {
    const lt = xml.indexOf('<', i);
    if (lt === -1) {
      const text = xml.slice(i);
      if (text) stack[stack.length - 1].children.push(decodeXmlEntities(text));
      break;
    }
    if (lt > i) {
      stack[stack.length - 1].children.push(decodeXmlEntities(xml.slice(i, lt)));
    }

    if (xml.startsWith('<!--', lt)) {
      const end = xml.indexOf('-->', lt + 4);
      i = end === -1 ? len : end + 3;
      continue;
    }
    if (xml.startsWith('<![CDATA[', lt)) {
      const end = xml.indexOf(']]>', lt + 9);
      const data = end === -1 ? xml.slice(lt + 9) : xml.slice(lt + 9, end);
      stack[stack.length - 1].children.push(data);
      i = end === -1 ? len : end + 3;
      continue;
    }
    if (xml.startsWith('<?', lt)) {
      const end = xml.indexOf('?>', lt + 2);
      i = end === -1 ? len : end + 2;
      continue;
    }

    const gt = xml.indexOf('>', lt + 1);
    if (gt === -1) break;

    const rawTag = xml.slice(lt + 1, gt);
    i = gt + 1;

    if (rawTag.startsWith('/')) {
      const closeName = rawTag.slice(1).trim();
      for (let s = stack.length - 1; s > 0; s--) {
        if (stack[s].tag === closeName) {
          stack.length = s;
          break;
        }
      }
      continue;
    }

    const selfClosing = rawTag.endsWith('/');
    const content = selfClosing ? rawTag.slice(0, -1).trim() : rawTag.trim();
    const spaceIdx = content.search(/\s/);
    const tag = spaceIdx === -1 ? content : content.slice(0, spaceIdx);
    const attrRaw = spaceIdx === -1 ? '' : content.slice(spaceIdx + 1);
    const node: XmlNode = {
      tag,
      attrs: attrRaw ? parseAttributes(attrRaw) : {},
      children: [],
    };
    stack[stack.length - 1].children.push(node);
    if (!selfClosing) {
      stack.push(node);
    }
  }

  return root;
}

function isXmlNode(item: XmlNode | string): item is XmlNode {
  return typeof item !== 'string';
}

function findChild(node: XmlNode | undefined, tag: string): XmlNode | undefined {
  if (!node) return undefined;
  return node.children.find((c): c is XmlNode => isXmlNode(c) && c.tag === tag);
}

function findChildren(node: XmlNode | undefined, tag: string): XmlNode[] {
  if (!node) return [];
  return node.children.filter((c): c is XmlNode => isXmlNode(c) && c.tag === tag);
}

function isToggleEnabled(el: XmlNode | undefined): boolean {
  if (!el) return false;
  const val = el.attrs['w:val']?.toLowerCase();
  if (val === '0' || val === 'false' || val === 'off' || val === 'none') return false;
  return true;
}

function isSafeHref(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:';
  } catch {
    return false;
  }
}

function parseRelationships(xml: string | null): Map<string, string> {
  const map = new Map<string, string>();
  if (!xml) return map;
  const root = parseXml(xml);
  const rels = findChild(root, 'Relationships');
  for (const rel of findChildren(rels, 'Relationship')) {
    const id = rel.attrs['Id'];
    const target = rel.attrs['Target'];
    const mode = rel.attrs['TargetMode'];
    if (!id || !target) continue;
    if (mode === 'External' && isSafeHref(target)) {
      map.set(id, target);
    }
  }
  return map;
}

function headingLevelFromLabel(label: string): number | null {
  const normalized = label.trim().toLowerCase();
  if (normalized === 'title') return 1;
  if (normalized === 'subtitle') return 2;
  const match = /^heading\s*([1-6])$/.exec(normalized);
  if (match) return Number.parseInt(match[1], 10);
  return null;
}

function parseHeadingStyles(xml: string | null): Map<string, number> {
  const result = new Map<string, number>();
  if (!xml) return result;
  const root = parseXml(xml);
  const stylesNode = findChild(root, 'w:styles');
  const styleMeta = new Map<string, { name: string; basedOn?: string; outlineLvl?: number }>();

  for (const style of findChildren(stylesNode, 'w:style')) {
    const id = style.attrs['w:styleId'];
    if (!id) continue;
    const name = findChild(style, 'w:name')?.attrs['w:val'] ?? '';
    const basedOn = findChild(style, 'w:basedOn')?.attrs['w:val'];
    const outlineRaw = findChild(findChild(style, 'w:pPr'), 'w:outlineLvl')?.attrs['w:val'];
    const outlineLvl = outlineRaw !== undefined ? Number.parseInt(outlineRaw, 10) : undefined;
    styleMeta.set(id, {
      name,
      basedOn,
      outlineLvl: outlineLvl !== undefined && outlineLvl >= 0 && outlineLvl <= 5 ? outlineLvl + 1 : undefined,
    });
  }

  const resolve = (id: string, seen = new Set<string>()): number | null => {
    if (result.has(id)) return result.get(id)!;
    if (seen.has(id)) return null;
    seen.add(id);

    const direct = headingLevelFromLabel(id);
    if (direct) return direct;

    const meta = styleMeta.get(id);
    if (!meta) return null;
    if (meta.outlineLvl) return meta.outlineLvl;
    const byName = headingLevelFromLabel(meta.name);
    if (byName) return byName;
    if (meta.basedOn) return resolve(meta.basedOn, seen);
    return null;
  };

  for (const id of styleMeta.keys()) {
    const level = resolve(id);
    if (level) result.set(id, level);
  }
  return result;
}

const ORDERED_NUM_FMTS = new Set([
  'decimal',
  'decimalzero',
  'lowerletter',
  'upperletter',
  'lowerroman',
  'upperroman',
  'ordinal',
]);

function parseNumbering(xml: string | null): Map<string, Map<number, boolean>> {
  // Maps numId -> (ilvl -> isOrdered)
  const map = new Map<string, Map<number, boolean>>();
  if (!xml) return map;
  const root = parseXml(xml);
  const numbering = findChild(root, 'w:numbering');

  const abstractLevels = new Map<string, Map<number, boolean>>();
  for (const abs of findChildren(numbering, 'w:abstractNum')) {
    const absId = abs.attrs['w:abstractNumId'];
    if (!absId) continue;
    const levels = new Map<number, boolean>();
    for (const lvl of findChildren(abs, 'w:lvl')) {
      const ilvlRaw = lvl.attrs['w:ilvl'];
      const ilvl = ilvlRaw ? Number.parseInt(ilvlRaw, 10) : 0;
      const fmt = (findChild(lvl, 'w:numFmt')?.attrs['w:val'] ?? 'bullet').toLowerCase();
      levels.set(ilvl, ORDERED_NUM_FMTS.has(fmt));
    }
    abstractLevels.set(absId, levels);
  }

  for (const num of findChildren(numbering, 'w:num')) {
    const numId = num.attrs['w:numId'];
    const absId = findChild(num, 'w:abstractNumId')?.attrs['w:val'];
    if (!numId || !absId) continue;
    const levels = abstractLevels.get(absId);
    if (levels) map.set(numId, levels);
  }

  return map;
}

const MONOSPACE_FONT_RE = /courier|consolas|menlo|monaco|mono|jetbrains|fira\s*code|inconsolata/i;

function readRunStyle(runNode: XmlNode, href?: string): RunStyle {
  const rPr = findChild(runNode, 'w:rPr');
  const fonts = findChild(rPr, 'w:rFonts');
  const fontName = fonts?.attrs['w:ascii'] ?? fonts?.attrs['w:hAnsi'] ?? '';
  const code = Boolean(fontName && MONOSPACE_FONT_RE.test(fontName));
  return {
    bold: isToggleEnabled(findChild(rPr, 'w:b')) || isToggleEnabled(findChild(rPr, 'w:bCs')),
    italic: isToggleEnabled(findChild(rPr, 'w:i')) || isToggleEnabled(findChild(rPr, 'w:iCs')),
    strike: isToggleEnabled(findChild(rPr, 'w:strike')) || isToggleEnabled(findChild(rPr, 'w:dstrike')),
    code,
    href,
  };
}

function sameStyle(a: RunStyle, b: RunStyle): boolean {
  return (
    a.bold === b.bold &&
    a.italic === b.italic &&
    a.strike === b.strike &&
    a.code === b.code &&
    a.href === b.href
  );
}

function collectRunChunks(
  container: XmlNode,
  rels: Map<string, string>,
  chunks: FormattedChunk[],
  inheritedHref?: string,
): void {
  for (const child of container.children) {
    if (!isXmlNode(child)) continue;

    if (child.tag === 'w:del' || child.tag === 'w:commentRangeStart' || child.tag === 'w:commentRangeEnd') {
      continue;
    }

    if (child.tag === 'w:hyperlink') {
      const rId = child.attrs['r:id'];
      const href = rId ? rels.get(rId) : undefined;
      collectRunChunks(child, rels, chunks, href ?? inheritedHref);
      continue;
    }

    if (
      child.tag === 'w:ins' ||
      child.tag === 'w:smartTag' ||
      child.tag === 'w:sdt' ||
      child.tag === 'w:sdtContent' ||
      child.tag === 'w:fldSimple'
    ) {
      collectRunChunks(child, rels, chunks, inheritedHref);
      continue;
    }

    if (child.tag === 'w:r') {
      const style = readRunStyle(child, inheritedHref);
      let text = '';
      for (const rc of child.children) {
        if (!isXmlNode(rc)) continue;
        if (rc.tag === 'w:t') {
          text += rc.children.filter((x): x is string => typeof x === 'string').join('');
        } else if (rc.tag === 'w:tab') {
          text += '\t';
        } else if (rc.tag === 'w:br') {
          const brType = rc.attrs['w:type'];
          text += brType === 'page' ? '\n\n---\n\n' : '\n';
        } else if (rc.tag === 'w:cr') {
          text += '\n';
        }
      }
      if (!text) continue;

      const prev = chunks[chunks.length - 1];
      if (prev && sameStyle(prev.style, style)) {
        prev.text += text;
      } else {
        chunks.push({ text, style });
      }
    }
  }
}

function wrapInline(text: string, open: string, close: string): string {
  const leadingMatch = /^\s*/.exec(text)?.[0] ?? '';
  const trailingMatch = /\s*$/.exec(text)?.[0] ?? '';
  const inner = text.slice(leadingMatch.length, text.length - trailingMatch.length);
  if (!inner) return text;
  return `${leadingMatch}${open}${inner}${close}${trailingMatch}`;
}

function renderChunks(chunks: FormattedChunk[], disableHeadingBold = false): string {
  let out = '';
  for (const chunk of chunks) {
    let segment = chunk.text;
    if (!segment) continue;

    if (chunk.style.code) {
      segment = wrapInline(segment, '`', '`');
    } else {
      if (chunk.style.bold && !disableHeadingBold) {
        segment = wrapInline(segment, '**', '**');
      }
      if (chunk.style.italic) {
        segment = wrapInline(segment, '*', '*');
      }
      if (chunk.style.strike) {
        segment = wrapInline(segment, '~~', '~~');
      }
    }

    if (chunk.style.href) {
      const trimmed = segment.trim();
      if (trimmed) {
        const leading = /^\s*/.exec(segment)?.[0] ?? '';
        const trailing = /\s*$/.exec(segment)?.[0] ?? '';
        const safeUrl = chunk.style.href.replace(/\)/g, '%29');
        segment = `${leading}[${trimmed}](${safeUrl})${trailing}`;
      }
    }

    out += segment;
  }
  return out;
}

interface ParagraphBlock {
  kind: 'heading' | 'list' | 'paragraph';
  text: string;
  level?: number;
  ordered?: boolean;
  listKey?: string;
}

function parseParagraph(
  pNode: XmlNode,
  rels: Map<string, string>,
  headingStyles: Map<string, number>,
  numbering: Map<string, Map<number, boolean>>,
): ParagraphBlock {
  const pPr = findChild(pNode, 'w:pPr');
  const styleId = findChild(pPr, 'w:pStyle')?.attrs['w:val'];
  const outlineRaw = findChild(pPr, 'w:outlineLvl')?.attrs['w:val'];
  const outlineLevel =
    outlineRaw !== undefined && Number.parseInt(outlineRaw, 10) >= 0 && Number.parseInt(outlineRaw, 10) <= 5
      ? Number.parseInt(outlineRaw, 10) + 1
      : null;

  const headingLevel =
    outlineLevel ??
    (styleId ? headingStyles.get(styleId) ?? headingLevelFromLabel(styleId) : null);

  const chunks: FormattedChunk[] = [];
  collectRunChunks(pNode, rels, chunks);

  const rendered = renderChunks(chunks, Boolean(headingLevel))
    .replace(/\n(?!\n---\n\n)/g, '  \n')
    .replace(/[ \t]+\n/g, (m) => (m.endsWith('  \n') ? '  \n' : '\n'))
    .trim();

  if (headingLevel && rendered) {
    return {
      kind: 'heading',
      level: Math.min(6, Math.max(1, headingLevel)),
      text: `${'#'.repeat(Math.min(6, Math.max(1, headingLevel)))} ${rendered.replace(/  \n/g, ' ')}`,
    };
  }

  const numPr = findChild(pPr, 'w:numPr');
  const numId = findChild(numPr, 'w:numId')?.attrs['w:val'];
  if (numId && numId !== '0') {
    const ilvlRaw = findChild(numPr, 'w:ilvl')?.attrs['w:val'];
    const ilvl = ilvlRaw ? Number.parseInt(ilvlRaw, 10) : 0;
    const ordered = numbering.get(numId)?.get(ilvl) ?? false;
    return {
      kind: 'list',
      level: ilvl,
      ordered,
      listKey: `${numId}:${ilvl}`,
      text: rendered,
    };
  }

  return { kind: 'paragraph', text: rendered };
}

function escapeTableCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/  \n/g, '<br>').replace(/\n/g, '<br>').trim();
}

function parseTable(
  tblNode: XmlNode,
  rels: Map<string, string>,
  headingStyles: Map<string, number>,
  numbering: Map<string, Map<number, boolean>>,
): string {
  const rows: string[][] = [];
  for (const tr of findChildren(tblNode, 'w:tr')) {
    const cells: string[] = [];
    for (const tc of findChildren(tr, 'w:tc')) {
      const cellParts: string[] = [];
      for (const p of findChildren(tc, 'w:p')) {
        const block = parseParagraph(p, rels, headingStyles, numbering);
        if (block.text) cellParts.push(block.text);
      }
      cells.push(escapeTableCell(cellParts.join('<br>')));
    }
    if (cells.length > 0) rows.push(cells);
  }
  if (rows.length === 0) return '';

  const colCount = Math.max(...rows.map((r) => r.length));
  const normalize = (row: string[]) => {
    const padded = [...row];
    while (padded.length < colCount) padded.push('');
    return `| ${padded.join(' | ')} |`;
  };

  const lines = [
    normalize(rows[0]),
    `| ${Array.from({ length: colCount }, () => '---').join(' | ')} |`,
    ...rows.slice(1).map(normalize),
  ];
  return lines.join('\n');
}

function processBodyChildren(
  container: XmlNode,
  rels: Map<string, string>,
  headingStyles: Map<string, number>,
  numbering: Map<string, Map<number, boolean>>,
  blocks: Array<{ kind: string; text: string }>,
  listCounters: Map<string, number>,
): void {
  for (const child of container.children) {
    if (!isXmlNode(child)) continue;

    if (child.tag === 'w:sdt') {
      const content = findChild(child, 'w:sdtContent');
      if (content) {
        processBodyChildren(content, rels, headingStyles, numbering, blocks, listCounters);
      }
      continue;
    }

    if (child.tag === 'w:p') {
      const block = parseParagraph(child, rels, headingStyles, numbering);
      if (!block.text) {
        listCounters.clear();
        continue;
      }
      if (block.kind === 'list') {
        const indent = '  '.repeat(block.level ?? 0);
        if (block.ordered && block.listKey) {
          const next = (listCounters.get(block.listKey) ?? 0) + 1;
          listCounters.set(block.listKey, next);
          // Reset nested counters under the same numId.
          const [numId] = block.listKey.split(':');
          for (const key of listCounters.keys()) {
            const [kNum, kLvl] = key.split(':');
            if (kNum === numId && Number.parseInt(kLvl, 10) > (block.level ?? 0)) {
              listCounters.delete(key);
            }
          }
          blocks.push({ kind: 'list', text: `${indent}${next}. ${block.text}` });
        } else {
          blocks.push({ kind: 'list', text: `${indent}- ${block.text}` });
        }
      } else {
        listCounters.clear();
        blocks.push({ kind: block.kind, text: block.text });
      }
      continue;
    }

    if (child.tag === 'w:tbl') {
      listCounters.clear();
      const tableMd = parseTable(child, rels, headingStyles, numbering);
      if (tableMd) blocks.push({ kind: 'table', text: tableMd });
    }
  }
}

/**
 * Converts a `.docx` Uint8Array to continuous GitHub-Flavored Markdown.
 * Returns `{ markdown }` to satisfy `@docx-editor.dev/react` `menu.exporters.markdown`.
 */
export async function convertDocxToMarkdown(source: Uint8Array): Promise<{ markdown: string }> {
  const entries = readZipDirectory(source);
  const [docXml, stylesXml, numberingXml, relsXml] = await Promise.all([
    readZipText(source, entries, 'word/document.xml'),
    readZipText(source, entries, 'word/styles.xml'),
    readZipText(source, entries, 'word/numbering.xml'),
    readZipText(source, entries, 'word/_rels/document.xml.rels'),
  ]);

  if (!docXml) {
    throw new Error('DOCX is missing word/document.xml.');
  }

  const rels = parseRelationships(relsXml);
  const headingStyles = parseHeadingStyles(stylesXml);
  const numbering = parseNumbering(numberingXml);

  const docRoot = parseXml(docXml);
  const body = findChild(findChild(docRoot, 'w:document'), 'w:body');
  if (!body) {
    return { markdown: '' };
  }

  const blocks: Array<{ kind: string; text: string }> = [];
  processBodyChildren(body, rels, headingStyles, numbering, blocks, new Map());

  let markdown = '';
  for (let i = 0; i < blocks.length; i++) {
    const curr = blocks[i];
    const prev = blocks[i - 1];
    if (i > 0) {
      markdown += prev.kind === 'list' && curr.kind === 'list' ? '\n' : '\n\n';
    }
    markdown += curr.text;
  }

  return { markdown: markdown ? `${markdown}\n` : '' };
}

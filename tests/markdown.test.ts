import test from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { convertDocxToMarkdown } from '../src/lib/export/markdown.ts';

function buildZip(entries: Array<{ name: string; data: string; deflate?: boolean }>): Uint8Array {
  const localParts: Uint8Array[] = [];
  const cdParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = new TextEncoder().encode(entry.name);
    const raw = new TextEncoder().encode(entry.data);
    const method = entry.deflate ? 8 : 0;
    const payload = entry.deflate ? new Uint8Array(zlib.deflateRawSync(raw)) : raw;

    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(8, method, true);
    lv.setUint32(18, payload.byteLength, true);
    lv.setUint32(22, raw.byteLength, true);
    lv.setUint16(26, nameBytes.length, true);
    lfh.set(nameBytes, 30);

    const cd = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cd.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, method, true);
    cv.setUint32(20, payload.byteLength, true);
    cv.setUint32(24, raw.byteLength, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    cd.set(nameBytes, 46);

    localParts.push(lfh, payload);
    cdParts.push(cd);
    offset += lfh.byteLength + payload.byteLength;
  }

  const cdOffset = offset;
  const cdSize = cdParts.reduce((s, p) => s + p.byteLength, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, cdOffset, true);

  const total = cdOffset + cdSize + eocd.byteLength;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const p of [...localParts, ...cdParts, eocd]) {
    out.set(p, pos);
    pos += p.byteLength;
  }
  return out;
}

test('convertDocxToMarkdown converts headings, inline styles, links, lists, tables, and Devanagari', async () => {
  const stylesXml = `<?xml version="1.0" encoding="UTF-8"?>
  <w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
    <w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/></w:style>
    <w:style w:type="paragraph" w:styleId="H2"><w:name w:val="heading 2"/></w:style>
  </w:styles>`;

  const numberingXml = `<?xml version="1.0" encoding="UTF-8"?>
  <w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
    <w:abstractNum w:abstractNumId="1">
      <w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/></w:lvl>
      <w:lvl w:ilvl="1"><w:numFmt w:val="bullet"/></w:lvl>
    </w:abstractNum>
    <w:abstractNum w:abstractNumId="2">
      <w:lvl w:ilvl="0"><w:numFmt w:val="decimal"/></w:lvl>
    </w:abstractNum>
    <w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num>
    <w:num w:numId="2"><w:abstractNumId w:val="2"/></w:num>
  </w:numbering>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8"?>
  <Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
    <Relationship Id="rId1" Target="https://example.com/docs" TargetMode="External"/>
    <Relationship Id="rIdBad" Target="javascript:alert(1)" TargetMode="External"/>
  </Relationships>`;

  const documentXml = `<?xml version="1.0" encoding="UTF-8"?>
  <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
              xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
    <w:body>
      <w:p>
        <w:pPr><w:pStyle w:val="Title"/></w:pPr>
        <w:r><w:t>OpenDocTTS Notes</w:t></w:r>
      </w:p>
      <w:p>
        <w:r><w:t xml:space="preserve">Hello </w:t></w:r>
        <w:r><w:rPr><w:b/></w:rPr><w:t>bold</w:t></w:r>
        <w:r><w:t xml:space="preserve"> and </w:t></w:r>
        <w:r><w:rPr><w:b w:val="0"/><w:i/></w:rPr><w:t>italic</w:t></w:r>
        <w:r><w:t xml:space="preserve"> </w:t></w:r>
        <w:r><w:rPr><w:strike/></w:rPr><w:t>gone</w:t></w:r>
        <w:r><w:t xml:space="preserve"> </w:t></w:r>
        <w:r><w:rPr><w:rFonts w:ascii="Consolas"/></w:rPr><w:t>code()</w:t></w:r>
        <w:del><w:r><w:delText>deleted</w:delText></w:r></w:del>
        <w:r><w:t xml:space="preserve"> </w:t></w:r>
        <w:hyperlink r:id="rId1"><w:r><w:t>docs</w:t></w:r></w:hyperlink>
        <w:r><w:t xml:space="preserve"> </w:t></w:r>
        <w:hyperlink r:id="rIdBad"><w:r><w:t>unsafe</w:t></w:r></w:hyperlink>
      </w:p>
      <w:p>
        <w:pPr><w:pStyle w:val="H2"/></w:pPr>
        <w:r><w:t>नमस्ते दुनिया</w:t></w:r>
      </w:p>
      <w:p>
        <w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr></w:pPr>
        <w:r><w:t>Bullet one</w:t></w:r>
      </w:p>
      <w:p>
        <w:pPr><w:numPr><w:ilvl w:val="1"/><w:numId w:val="1"/></w:numPr></w:pPr>
        <w:r><w:t>Nested bullet</w:t></w:r>
      </w:p>
      <w:p>
        <w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="2"/></w:numPr></w:pPr>
        <w:r><w:t>First</w:t></w:r>
      </w:p>
      <w:p>
        <w:pPr><w:numPr><w:ilvl w:val="0"/><w:numId w:val="2"/></w:numPr></w:pPr>
        <w:r><w:t>Second</w:t></w:r>
      </w:p>
      <w:tbl>
        <w:tr>
          <w:tc><w:p><w:r><w:t>Name</w:t></w:r></w:p></w:tc>
          <w:tc><w:p><w:r><w:t>Role</w:t></w:r></w:p></w:tc>
        </w:tr>
        <w:tr>
          <w:tc><w:p><w:r><w:t>A | B</w:t></w:r></w:p></w:tc>
          <w:tc><w:p><w:r><w:t>Editor</w:t></w:r></w:p></w:tc>
        </w:tr>
      </w:tbl>
    </w:body>
  </w:document>`;

  const zip = buildZip([
    { name: 'word/styles.xml', data: stylesXml, deflate: true },
    { name: 'word/numbering.xml', data: numberingXml, deflate: false },
    { name: 'word/_rels/document.xml.rels', data: relsXml, deflate: true },
    { name: 'word/document.xml', data: documentXml, deflate: true },
  ]);

  const { markdown } = await convertDocxToMarkdown(zip);
  assert.equal(
    markdown,
    [
      '# OpenDocTTS Notes',
      '',
      'Hello **bold** and *italic* ~~gone~~ `code()` [docs](https://example.com/docs) unsafe',
      '',
      '## नमस्ते दुनिया',
      '',
      '- Bullet one',
      '  - Nested bullet',
      '1. First',
      '2. Second',
      '',
      '| Name | Role |',
      '| --- | --- |',
      '| A \\| B | Editor |',
      '',
    ].join('\n'),
  );
});

test('convertDocxToMarkdown rejects invalid bytes and missing document.xml', async () => {
  await assert.rejects(() => convertDocxToMarkdown(new Uint8Array([1, 2, 3, 4])), /not a valid/);

  const emptyZip = buildZip([{ name: '[Content_Types].xml', data: '<Types/>' }]);
  await assert.rejects(() => convertDocxToMarkdown(emptyZip), /missing word\/document\.xml/);
});

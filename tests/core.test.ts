import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { parseVoiceCommand } from '../src/lib/dictation/commands.ts';
import {
  getHomeVoiceCommands,
  parseHomeVoiceCommand,
} from '../src/lib/dictation/home-commands.ts';
import {
  applyRangeReplace,
  applyReplacements,
  buildVocabulary,
  canApplyReplace,
  cleanupFillers,
  computeWritingStats,
  formatInsertionText,
  joinWords,
} from '../src/lib/dictation/controller.ts';
import {
  MAX_DOCX_FILE_BYTES,
  MAX_DOCX_UNZIPPED_BYTES,
  sanitizeFileName,
  validateDocxBytes,
} from '../src/lib/platform/docx.ts';
import {
  getPackAssets,
  getPackDownloadBytes,
  validateManifestShape,
} from '../src/lib/models/manifest.ts';

function buildMinimalZip(entries: Array<{ name: string; uncompressedSize: number }>): Uint8Array {
  const localHeader = [0x50, 0x4b, 0x03, 0x04];
  const cdEntries: number[] = [];
  for (const e of entries) {
    const nameBytes = new TextEncoder().encode(e.name);
    const cd = new Uint8Array(46 + nameBytes.length);
    const v = new DataView(cd.buffer);
    v.setUint32(0, 0x02014b50, true);
    v.setUint32(24, e.uncompressedSize, true);
    v.setUint16(28, nameBytes.length, true);
    cd.set(nameBytes, 46);
    cdEntries.push(...cd);
  }
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, cdEntries.length, true);
  ev.setUint32(16, localHeader.length, true);

  return new Uint8Array([...localHeader, ...cdEntries, ...eocd]);
}

test('voice commands match only whole utterances', () => {
  const snippets = [{ id: '1', name: 'Sign off', text: 'Cheers,' }];
  assert.deepEqual(parseVoiceCommand('New paragraph.', snippets), { type: 'new_paragraph' });
  assert.deepEqual(parseVoiceCommand('heading two', snippets), { type: 'heading', level: 2 });
  assert.deepEqual(parseVoiceCommand('insert snippet sign off', snippets), {
    type: 'insert_snippet',
    name: 'Sign off',
    text: 'Cheers,',
  });
  // Embedded command words must be typed normally.
  assert.equal(parseVoiceCommand('Please insert a new paragraph here', snippets), null);
  assert.equal(parseVoiceCommand('new paragraph', snippets, false), null);
});

test('formatting, spacing, replacements, filler cleanup, and stats', () => {
  assert.equal(
    joinWords([
      { text: 'hello', start: 0, end: 0.4 },
      { text: 'world', start: 0.4, end: 0.8 },
      { text: '.', start: 0.8, end: 0.9 },
    ]),
    'hello world.',
  );

  const rules = [{ id: '1', from: 'open A I', to: 'OpenAI', enabled: true }];
  assert.equal(applyReplacements('We use open A I daily.', rules), 'We use OpenAI daily.');
  assert.equal(cleanupFillers('um hello uh world', true), 'hello world');
  assert.equal(cleanupFillers('um hello uh world', false), 'um hello uh world');

  assert.equal(
    formatInsertionText('hello world', 'First sentence.', {
      replacements: rules,
      fillerCleanup: false,
    }),
    ' Hello world',
  );
  assert.equal(
    formatInsertionText('open A I', '', { replacements: rules, fillerCleanup: false }),
    'OpenAI',
  );

  const stats = computeWritingStats('one two three four', 2);
  assert.equal(stats.words, 4);
  assert.equal(stats.readingTimeMinutes, 1);
  assert.equal(stats.dictatedWords, 2);

  assert.deepEqual(buildVocabulary(['tinyasr', 'tinyasr', '  '], 'Project Spec'), [
    'Project Spec',
    'tinyasr',
  ]);
});

test('replace event only applies when dictated range is untouched (spec D6)', () => {
  const doc = 'Hello world today';
  const range = { start: 6, end: 11, text: 'world' };
  assert.equal(canApplyReplace(doc, range), true);
  assert.deepEqual(applyRangeReplace(doc, range, 'everyone'), {
    applied: true,
    text: 'Hello everyone today',
    range: { start: 6, end: 14, text: 'everyone' },
  });

  // User edited inside the range -> must drop replace!
  assert.equal(canApplyReplace('Hello word today', range), false);
  assert.deepEqual(applyRangeReplace('Hello word today', range, 'everyone'), {
    applied: false,
    text: 'Hello word today',
    range: null,
  });
});

test('DOCX validation rejects non-zip, oversized, and zip-bomb files', () => {
  assert.equal(validateDocxBytes(new Uint8Array([])).ok, false);
  assert.equal(validateDocxBytes(new Uint8Array([1, 2, 3, 4])).ok, false);

  const valid = buildMinimalZip([{ name: 'word/document.xml', uncompressedSize: 2048 }]);
  assert.deepEqual(validateDocxBytes(valid), {
    ok: true,
    entryCount: 1,
    uncompressedBytes: 2048,
  });

  const bomb = buildMinimalZip([
    { name: 'word/document.xml', uncompressedSize: MAX_DOCX_UNZIPPED_BYTES + 1 },
  ]);
  assert.equal(validateDocxBytes(bomb).ok, false);

  const huge = new Uint8Array(MAX_DOCX_FILE_BYTES + 1);
  huge.set([0x50, 0x4b, 0x03, 0x04], 0);
  assert.equal(validateDocxBytes(huge).ok, false);

  assert.equal(sanitizeFileName('My:Bad/Doc.docx', 'txt'), 'My_Bad_Doc.txt');
});

test('model manifest schema matches spec §5', () => {
  const raw = JSON.parse(fs.readFileSync('public/models/manifest.json', 'utf8'));
  assert.equal(validateManifestShape(raw), true);
  const assets = getPackAssets(raw, 'en-es-it-pt');
  assert.equal(assets.length, 3); // silero_vad + tinypar + default pack
  assert.ok(getPackDownloadBytes(raw, 'en-es-it-pt') > 30 * 1024 * 1024);
});

test('WASM SIMD probes are spec-valid WebAssembly modules', () => {
  const src = fs.readFileSync('src/lib/platform/speech.ts', 'utf8');
  for (const name of ['SIMD_PROBE', 'RELAXED_SIMD_PROBE']) {
    const match = src.match(new RegExp(`const ${name} = new Uint8Array\\(\\[([\\s\\S]*?)\\]\\);`));
    assert.ok(match, `Missing ${name} definition`);
    const bytes = new Uint8Array(
      match[1]
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .map(Number),
    );
    assert.equal(WebAssembly.validate(bytes), true, `${name} must be valid WebAssembly`);
  }
});

test('home voice commands localize and match per selected language', () => {
  const en = getHomeVoiceCommands('en');
  assert.ok(en.commands.some((c) => c.phrase === 'Create a document'));
  assert.ok(en.commands.some((c) => c.phrase === 'Open a document'));
  assert.equal(parseHomeVoiceCommand('Create a document.', 'en'), 'create_doc');
  assert.equal(parseHomeVoiceCommand('open a document', 'en-US'), 'open_doc');
  assert.equal(parseHomeVoiceCommand('Open a document...', 'en'), 'open_doc');
  assert.equal(parseHomeVoiceCommand('please open a document now', 'en'), 'open_doc');
  assert.equal(parseHomeVoiceCommand('Stop listening!', 'en'), 'stop_listening');
  assert.equal(parseHomeVoiceCommand('please create a document later', 'en'), null);

  assert.equal(parseHomeVoiceCommand('नया दस्तावेज़ बनाओ।', 'hi'), 'create_doc');
  assert.equal(parseHomeVoiceCommand('दस्तावेज़ खोलो', 'hi'), 'open_doc');
  assert.equal(parseHomeVoiceCommand('सुनना बंद करो', 'hi'), 'stop_listening');
});

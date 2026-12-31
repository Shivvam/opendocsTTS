import type { ReplacementRule, Word } from '../platform/types';

export interface WritingStats {
  words: number;
  characters: number;
  readingTimeMinutes: number;
  dictatedWords: number;
}

const FILLER_RE = /\b(um+|uh+|er+|ah+|like,)\b\s*/gi;
const SENTENCE_END_RE = /[.!?]\s*$/;
const LEADING_PUNCT_RE = /^[,.;:!?%)\]]/;

export function joinWords(words: Word[]): string {
  let out = '';
  for (const w of words) {
    const token = w.text.trim();
    if (!token) continue;
    if (!out) {
      out = token;
    } else if (LEADING_PUNCT_RE.test(token)) {
      out += token;
    } else {
      out += ` ${token}`;
    }
  }
  return out;
}

export function applyReplacements(text: string, rules: ReplacementRule[]): string {
  let result = text;
  for (const rule of rules) {
    if (!rule.enabled || !rule.from.trim()) continue;
    const escaped = rule.from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b${escaped}\\b`, 'gi');
    result = result.replace(re, rule.to);
  }
  return result;
}

export function cleanupFillers(text: string, enabled: boolean): string {
  if (!enabled) return text;
  return text.replace(FILLER_RE, '').replace(/\s{2,}/g, ' ').trim();
}

/**
 * Computes spacing and capitalization relative to text immediately before the caret.
 */
export function formatInsertionText(
  rawText: string,
  textBeforeCaret: string,
  opts: { replacements: ReplacementRule[]; fillerCleanup: boolean },
): string {
  let text = cleanupFillers(rawText.trim(), opts.fillerCleanup);
  text = applyReplacements(text, opts.replacements);
  if (!text) return '';

  const atStart = textBeforeCaret.length === 0 || textBeforeCaret.endsWith('\n');
  const afterSentenceEnd = SENTENCE_END_RE.test(textBeforeCaret);

  if (atStart || afterSentenceEnd) {
    text = text.charAt(0).toUpperCase() + text.slice(1);
  }

  const needsSpace =
    textBeforeCaret.length > 0 &&
    !/\s$/.test(textBeforeCaret) &&
    !LEADING_PUNCT_RE.test(text);

  return needsSpace ? ` ${text}` : text;
}

export interface DictationRange {
  start: number;
  end: number;
  text: string;
}

/**
 * Checks whether a `replace` event (improved final text from tinyasr) can safely
 * overwrite the previous dictated range without clobbering user edits (spec D6).
 */
export function canApplyReplace(
  currentDocumentText: string,
  lastRange: DictationRange | null,
): boolean {
  if (!lastRange) return false;
  if (lastRange.start < 0 || lastRange.end > currentDocumentText.length) return false;
  if (lastRange.end < lastRange.start) return false;
  return currentDocumentText.slice(lastRange.start, lastRange.end) === lastRange.text;
}

export function applyRangeReplace(
  currentDocumentText: string,
  lastRange: DictationRange | null,
  replacementText: string,
): { applied: boolean; text: string; range: DictationRange | null } {
  if (!canApplyReplace(currentDocumentText, lastRange) || !lastRange) {
    return { applied: false, text: currentDocumentText, range: null };
  }
  const next =
    currentDocumentText.slice(0, lastRange.start) +
    replacementText +
    currentDocumentText.slice(lastRange.end);
  return {
    applied: true,
    text: next,
    range: {
      start: lastRange.start,
      end: lastRange.start + replacementText.length,
      text: replacementText,
    },
  };
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function computeWritingStats(text: string, dictatedWords: number): WritingStats {
  const words = countWords(text);
  const readingTimeMinutes = words === 0 ? 0 : Math.max(1, Math.ceil(words / 225));
  return {
    words,
    characters: text.length,
    readingTimeMinutes,
    dictatedWords,
  };
}

export function buildVocabulary(customVocab: string[], documentTitle: string): string[] {
  const set = new Set<string>();
  const cleanTitle = documentTitle.trim();
  if (cleanTitle) set.add(cleanTitle);
  for (const term of customVocab) {
    const t = term.trim();
    if (t) set.add(t);
  }
  return Array.from(set);
}

import type { Snippet } from '../platform/types';

export type VoiceCommand =
  | { type: 'new_line' }
  | { type: 'new_paragraph' }
  | { type: 'delete_last' }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'bold_last' }
  | { type: 'italic_last' }
  | { type: 'heading'; level: 1 | 2 }
  | { type: 'bullet_list' }
  | { type: 'numbered_list' }
  | { type: 'stop_listening' }
  | { type: 'insert_snippet'; name: string; text: string };

const NORMALIZE_RE = /^[\s.,!?;:"'()-]+|[\s.,!?;:"'()-]+$/g;

export function normalizeUtterance(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(NORMALIZE_RE, '')
    .replace(/\s+/g, ' ');
}

/**
 * Matches a whole-utterance English voice command (spec §4.3).
 * Words embedded inside a normal sentence never match.
 */
export function parseVoiceCommand(
  utterance: string,
  snippets: Snippet[],
  enabled = true,
): VoiceCommand | null {
  if (!enabled) return null;
  const norm = normalizeUtterance(utterance);
  if (!norm) return null;

  switch (norm) {
    case 'new line':
      return { type: 'new_line' };
    case 'new paragraph':
      return { type: 'new_paragraph' };
    case 'delete that':
      return { type: 'delete_last' };
    case 'undo':
      return { type: 'undo' };
    case 'redo':
      return { type: 'redo' };
    case 'bold that':
      return { type: 'bold_last' };
    case 'italic that':
      return { type: 'italic_last' };
    case 'heading one':
    case 'heading 1':
      return { type: 'heading', level: 1 };
    case 'heading two':
    case 'heading 2':
      return { type: 'heading', level: 2 };
    case 'bullet list':
      return { type: 'bullet_list' };
    case 'numbered list':
      return { type: 'numbered_list' };
    case 'stop listening':
      return { type: 'stop_listening' };
    default:
      break;
  }

  const snippetPrefix = 'insert snippet ';
  if (norm.startsWith(snippetPrefix)) {
    const requested = norm.slice(snippetPrefix.length).trim();
    if (!requested) return null;
    const match = snippets.find((s) => normalizeUtterance(s.name) === requested);
    if (match) {
      return { type: 'insert_snippet', name: match.name, text: match.text };
    }
  }

  return null;
}

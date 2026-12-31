'use client';

import { useMemo, useState } from 'react';
import { formatBytes } from '../lib/models/manifest';

export interface LanguageOptionItem {
  code: string;
  name: string;
  nativeName: string;
  packId: string;
  packBytes: number;
  bundled: boolean;
  cached: boolean;
}

const LANGUAGE_META: Record<string, { name: string; nativeName: string }> = {
  en: { name: 'English', nativeName: 'English' },
  es: { name: 'Spanish', nativeName: 'Español' },
  it: { name: 'Italian', nativeName: 'Italiano' },
  pt: { name: 'Portuguese', nativeName: 'Português' },
  hi: { name: 'Hindi', nativeName: 'हिन्दी' },
  mr: { name: 'Marathi', nativeName: 'मराठी' },
  ur: { name: 'Urdu', nativeName: 'اردو' },
  fr: { name: 'French', nativeName: 'Français' },
  de: { name: 'German', nativeName: 'Deutsch' },
};

export function getLanguageMeta(code: string): { name: string; nativeName: string } {
  return (
    LANGUAGE_META[code.toLowerCase()] ?? {
      name: code.toUpperCase(),
      nativeName: code.toUpperCase(),
    }
  );
}

interface LanguagePickerProps {
  options: LanguageOptionItem[];
  selectedPackId: string;
  selectedLanguage: string;
  disabled?: boolean;
  onSelect: (packId: string, language: string) => void;
}

export function LanguagePicker({
  options,
  selectedPackId,
  selectedLanguage,
  disabled = false,
  onSelect,
}: LanguagePickerProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.name.toLowerCase().includes(q) ||
        opt.nativeName.toLowerCase().includes(q) ||
        opt.code.toLowerCase().includes(q) ||
        opt.packId.toLowerCase().includes(q),
    );
  }, [options, query]);

  return (
    <div className="lang-picker">
      <input
        type="search"
        className="lang-picker__search"
        placeholder="Search language (e.g. English, Hindi, हिन्दी)…"
        aria-label="Search dictation language"
        value={query}
        disabled={disabled}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div className="lang-picker__grid" role="radiogroup" aria-label="Dictation language">
        {filtered.map((opt) => {
          const isSelected =
            opt.packId === selectedPackId && opt.code === selectedLanguage;
          const badgeClass = opt.cached
            ? 'lang-card__badge--cached'
            : opt.bundled
              ? 'lang-card__badge--ready'
              : 'lang-card__badge--missing';
          const badgeText = opt.cached
            ? 'Downloaded'
            : opt.bundled
              ? `~${formatBytes(opt.packBytes)}`
              : 'Not bundled';
          const isDevanagari = opt.code === 'hi' || opt.code === 'mr';

          return (
            <button
              key={`${opt.packId}:${opt.code}`}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={disabled}
              className={`lang-card ${isSelected ? 'lang-card--selected' : ''} ${
                !opt.bundled && !opt.cached ? 'lang-card--unbundled' : ''
              }`}
              onClick={() => onSelect(opt.packId, opt.code)}
            >
              <div className="lang-card__top">
                <span className="lang-card__code">{opt.code.toUpperCase()}</span>
                {isSelected && (
                  <span className="lang-card__check" aria-hidden="true">
                    &#10003;
                  </span>
                )}
              </div>
              <div className="lang-card__native" lang={opt.code}>
                {opt.nativeName}
              </div>
              <div className="lang-card__meta">
                <span>
                  {opt.name}
                  {isDevanagari ? ' · Mangal' : ''}
                </span>
                <span className={`lang-card__badge ${badgeClass}`}>{badgeText}</span>
              </div>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <p className="lang-picker__empty">No languages match &ldquo;{query}&rdquo;.</p>
      )}
    </div>
  );
}

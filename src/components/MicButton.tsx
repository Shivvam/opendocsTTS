'use client';

export type MicReadiness =
  | 'unloaded'
  | 'loading'
  | 'busy'
  | 'ready'
  | 'listening';

interface MicButtonProps {
  readiness: MicReadiness;
  progress?: number;
  size?: 'compact' | 'hero';
  onClick: () => void;
  title?: string;
  ariaLabel?: string;
}

export function MicOffIcon({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" x2="12" y1="19" y2="22" />
      <line x1="2" y1="2" x2="22" y2="22" />
    </svg>
  );
}

const RING_CONFIG = {
  compact: { box: 32, r: 14, stroke: 2.5, icon: 16 },
  hero: { box: 132, r: 62, stroke: 5, icon: 56 },
} as const;

export function MicButton({
  readiness,
  progress = 0,
  size = 'compact',
  onClick,
  title,
  ariaLabel,
}: MicButtonProps) {
  const cfg = RING_CONFIG[size];
  const clamped = Math.max(0, Math.min(1, progress));
  const circumference = 2 * Math.PI * cfg.r;
  const dashOffset = circumference * (1 - clamped);
  const pct = Math.round(clamped * 100);

  const defaultLabel =
    readiness === 'unloaded'
      ? 'Speech model not loaded — click to download and load'
      : readiness === 'loading'
        ? `Loading speech model (${pct}%) — click to view progress`
        : readiness === 'busy'
          ? 'Busy processing — cannot accept dictation right now'
          : readiness === 'listening'
            ? 'Listening — click to stop dictation (Ctrl/Cmd+Shift+D)'
            : 'Ready to dictate — click to start (Ctrl/Cmd+Shift+D)';

  const label = ariaLabel ?? defaultLabel;
  const tooltip = title ?? defaultLabel;

  return (
    <button
      type="button"
      className={`mic-btn mic-btn--${size} mic-btn--${readiness}`}
      onClick={onClick}
      aria-label={label}
      aria-pressed={readiness === 'listening'}
      aria-busy={readiness === 'loading' || readiness === 'busy'}
      title={tooltip}
    >
      {readiness === 'loading' && (
        <svg
          className="mic-btn__ring"
          width={cfg.box}
          height={cfg.box}
          viewBox={`0 0 ${cfg.box} ${cfg.box}`}
          aria-hidden="true"
        >
          <circle
            className="mic-btn__ring-track"
            cx={cfg.box / 2}
            cy={cfg.box / 2}
            r={cfg.r}
            strokeWidth={cfg.stroke}
            fill="none"
          />
          <circle
            className="mic-btn__ring-fill"
            cx={cfg.box / 2}
            cy={cfg.box / 2}
            r={cfg.r}
            strokeWidth={cfg.stroke}
            fill="none"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
          />
        </svg>
      )}
      <svg
        className="mic-btn__icon"
        width={cfg.icon}
        height={cfg.icon}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={size === 'hero' ? '1.75' : '2'}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
        <line x1="12" x2="12" y1="19" y2="22" />
        {(readiness === 'unloaded' || readiness === 'listening') && (
          <line x1="3" y1="3" x2="21" y2="21" />
        )}
      </svg>
      {readiness === 'listening' && (
        <span className="mic-btn__stop-badge" aria-hidden="true">
          &times;
        </span>
      )}
    </button>
  );
}

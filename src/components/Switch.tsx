'use client';

/** On/off switch: a stone track with a bone knob; gold track when on.
 *  Mirrors in RTL because the knob uses logical inset. */
export default function Switch({
  checked, onChange, label, disabled = false, id,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Accessible name when no visible <label htmlFor> points at it. */
  label?: string;
  disabled?: boolean;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="zi-focus relative shrink-0 w-10 h-6 rounded-full transition-colors disabled:opacity-40"
      style={{ background: checked ? 'var(--zi-gold)' : 'var(--zi-raised-2)' }}
    >
      <span
        aria-hidden
        className={`absolute top-0.5 start-0.5 w-5 h-5 rounded-full transition-transform ${checked ? 'translate-x-4 rtl:-translate-x-4' : ''}`}
        style={{
          background: checked ? 'var(--zi-ink)' : 'var(--zi-text-2)',
          transitionTimingFunction: 'var(--zi-ease)',
          transitionDuration: '180ms',
        }}
      />
    </button>
  );
}

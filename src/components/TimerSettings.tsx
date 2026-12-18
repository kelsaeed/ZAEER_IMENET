'use client';
import { Timer } from 'lucide-react';
import { useSettings } from '@/hooks/useSettings';
import Switch from './Switch';
import { PRESETS, DEFAULT_CUSTOM, presetToTimeControl } from '@/game/timeControl';
import type { TimeControl } from '@/game/types';

interface Props {
  value: TimeControl;
  onChange: (next: TimeControl) => void;
  /** When true, the toggle + presets are forced off and the body shows a
   *  short note. Used by the online create modal in async mode (async
   *  games are always untimed by product decision). */
  disabled?: boolean;
  disabledNote?: string;
}

/** Reusable timer-config block. Used by both the offline-game modal and
 *  the online-create modal so the settings line up across the app. */
export default function TimerSettings({ value, onChange, disabled, disabledNote }: Props) {
  const { t } = useSettings();
  const isOn = value.kind === 'clock';
  // Inline narrowing each time — TS doesn't carry the `isOn` alias's
  // discriminant into `value.matchSeconds` accesses.
  const matchMin = value.kind === 'clock' ? Math.round(value.matchSeconds / 60) : Math.round(DEFAULT_CUSTOM.matchSeconds / 60);
  const inc      = value.kind === 'clock' ? value.increment       : DEFAULT_CUSTOM.increment;
  const perMove  = value.kind === 'clock' ? value.perMoveSeconds  : DEFAULT_CUSTOM.perMoveSeconds;

  const setOn = (on: boolean) => {
    if (disabled) return;
    if (!on) {
      onChange({ kind: 'none' });
      return;
    }
    onChange({
      kind: 'clock',
      matchSeconds: matchMin * 60,
      increment: inc,
      perMoveSeconds: perMove,
    });
  };

  const setMatchMin = (m: number) => {
    onChange({ kind: 'clock', matchSeconds: Math.max(1, m) * 60, increment: inc, perMoveSeconds: perMove });
  };
  const setInc = (n: number) => {
    onChange({ kind: 'clock', matchSeconds: matchMin * 60, increment: Math.max(0, n), perMoveSeconds: perMove });
  };
  const setPerMove = (n: number) => {
    onChange({ kind: 'clock', matchSeconds: matchMin * 60, increment: inc, perMoveSeconds: Math.max(0, n) });
  };

  return (
    <div className="rounded-xl bg-zi-bg border border-zi-line" style={{ opacity: disabled ? 0.55 : 1 }}>
      <div className="flex items-center justify-between gap-3 px-4 h-12">
        <label htmlFor="zi-timer-switch" className="inline-flex items-center gap-2 text-sm font-medium text-zi-text">
          <Timer size={16} strokeWidth={1.75} className="text-zi-text3" aria-hidden />
          {t('timer.title')}
        </label>
        <Switch id="zi-timer-switch" checked={isOn} onChange={setOn} disabled={disabled} />
      </div>

      {disabled && (
        <div className="px-4 pb-3 text-xs text-zi-text2 leading-5">
          {disabledNote ?? t('online.asyncTimerNote')}
        </div>
      )}

      {!disabled && isOn && (
        <div className="px-4 pb-4 pt-1 flex flex-col gap-4 border-t border-zi-line">
          <div className="pt-3">
            <div className="text-xs text-zi-text3 mb-2">{t('timer.preset')}</div>
            <div className="flex flex-wrap gap-1">
              {PRESETS.map(p => {
                const tc = presetToTimeControl(p);
                const selected = value.kind === 'clock'
                  && value.matchSeconds === tc.matchSeconds
                  && value.increment === tc.increment
                  && value.perMoveSeconds === 0;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onChange(tc)}
                    aria-pressed={selected}
                    className={`zi-focus h-8 px-3 rounded-lg text-xs font-medium transition-colors ${
                      selected ? 'bg-zi-bone text-zi-ink' : 'bg-zi-raised text-zi-text2 hover:bg-zi-raised2 hover:text-zi-text'
                    }`}
                  >
                    {t(p.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <NumField label={t('timer.matchClock')} unit={t('timer.matchClockUnit')} value={matchMin} min={1} max={120} onChange={setMatchMin} />
            <NumField label={t('timer.increment')} unit={t('timer.incrementUnit')} value={inc} min={0} max={60} onChange={setInc} />
            <NumField label={t('timer.perMove')} unit={t('timer.perMoveUnit')} value={perMove} min={0} max={600} onChange={setPerMove} />
          </div>
        </div>
      )}
    </div>
  );
}

function NumField({
  label, unit, value, min, max, onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="text-xs flex flex-col gap-1 min-w-0">
      <span className="text-zi-text2 truncate">{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={e => {
          const n = parseInt(e.target.value, 10);
          if (Number.isFinite(n)) onChange(n);
        }}
        className="zi-focus h-9 rounded-lg px-2 text-sm font-mono tabular-nums bg-zi-raised text-zi-text border border-zi-line"
      />
      <span className="text-zi-text3 text-[11px] leading-4">{unit}</span>
    </label>
  );
}

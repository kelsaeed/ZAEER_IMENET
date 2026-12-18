'use client';
import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSettings } from '@/hooks/useSettings';
import type { TimeControl } from '@/game/types';
import type { GameMode } from '@/lib/supabase/games';
import TimerSettings from './TimerSettings';
import { Globe, LockKeyhole, Mail, Search, X, Zap } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  /** When set, the modal opens already on this mode and the toggle is
   *  hidden (used when launching from the Friends tab challenge button). */
  forceMode?: GameMode;
  /** Default async timer (kept for parity even though async is always
   *  untimed — keeps the surrounding logic uniform). */
  defaultMode?: GameMode;
  defaultTimeControl?: TimeControl;
  /** "Quick Match" button — uses the chosen mode + clock. Pass undefined
   *  to hide it (e.g. when used from Friends → Challenge, where Quick
   *  Match would be redundant). */
  onQuickMatch?: (opts: { mode: GameMode; timeControl: TimeControl }) => void;
  /** "Create" — opens a public or private room with the chosen settings. */
  onCreate: (opts: { mode: GameMode; timeControl: TimeControl; isPublic: boolean }) => void;
}

const STORAGE_KEY = 'zaeer.onlineCreateModal.v1';

interface OnlineCreateChoice {
  mode: GameMode;
  timeControl: TimeControl;
}

const DEFAULT_CHOICE: OnlineCreateChoice = {
  mode: 'live',
  timeControl: { kind: 'none' },
};

/** Modal shown when the player taps Quick Match / Play with Friend in the
 *  lobby. They pick live-vs-async, optional timer, then either start a
 *  Quick Match (search-or-create) or open a public/private room. */
export default function OnlineCreateModal({
  open, onClose, forceMode, defaultMode, defaultTimeControl,
  onQuickMatch, onCreate,
}: Props) {
  const { t, isRTL } = useSettings();
  const [choice, setChoice] = useState<OnlineCreateChoice>(() => ({
    mode: forceMode ?? defaultMode ?? DEFAULT_CHOICE.mode,
    timeControl: defaultTimeControl ?? DEFAULT_CHOICE.timeControl,
  }));

  // Hydrate the saved choice once.
  useEffect(() => {
    if (forceMode) return;        // explicit caller override wins
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as OnlineCreateChoice;
      if (!parsed) return;
      const mode: GameMode = parsed.mode === 'async' ? 'async' : 'live';
      const tc: TimeControl = mode === 'async'
        ? { kind: 'none' }     // async is always untimed
        : (parsed.timeControl?.kind === 'clock' ? parsed.timeControl : { kind: 'none' });
      setChoice({ mode, timeControl: tc });
    } catch {
      /* ignore */
    }
  }, [forceMode]);

  // Persist on change.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(choice)); } catch { /* ignore */ }
  }, [choice]);

  // If the caller forces a mode (e.g. async-only from Friends tab),
  // squash any timer config to untimed when the mode is async.
  useEffect(() => {
    if (choice.mode === 'async' && choice.timeControl.kind !== 'none') {
      setChoice(c => ({ ...c, timeControl: { kind: 'none' } }));
    }
  }, [choice.mode, choice.timeControl.kind]);

  // Esc to close.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const setMode = (m: GameMode) => {
    if (forceMode) return;
    setChoice(c => ({
      mode: m,
      timeControl: m === 'async' ? { kind: 'none' } : c.timeControl,
    }));
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-40 flex items-center justify-center px-4"
          style={{ background: 'rgba(10,9,8,0.7)' }}
          onClick={onClose}
        >
          <motion.div
            dir={isRTL ? 'rtl' : 'ltr'}
            role="dialog"
            aria-modal="true"
            aria-labelledby="zi-online-title"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl overflow-hidden flex flex-col max-h-[90vh] bg-zi-surface border border-zi-lineStrong text-zi-text shadow-[0_24px_64px_rgba(0,0,0,0.6)]"
          >
            <div className="flex items-start justify-between gap-3 ps-5 pe-2 pt-4 pb-3">
              <div className="pt-1">
                <h2 id="zi-online-title" className="text-lg font-medium leading-6">{t('online.createTitle')}</h2>
                <p className="text-sm text-zi-text2 mt-1">{t('online.createSubtitle')}</p>
              </div>
              <button onClick={onClose} aria-label="Close" className="zi-icon-btn">
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            <div className="px-5 pb-5 overflow-y-auto flex flex-col gap-4">
              {!forceMode && (
                <div role="radiogroup" aria-label="Mode" className="grid grid-cols-2 gap-2">
                  {(['live', 'async'] as const).map(m => {
                    const on = choice.mode === m;
                    return (
                      <button
                        key={m}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => setMode(m)}
                        className={`zi-focus rounded-xl p-3 text-start border transition-colors ${
                          on ? 'bg-zi-raised border-zi-gold' : 'bg-zi-bg border-zi-line hover:bg-zi-raised'
                        }`}
                      >
                        <span className="flex items-center gap-2 text-sm font-medium">
                          {m === 'live' ? <Zap size={16} strokeWidth={1.75} className="text-zi-text3" /> : <Mail size={16} strokeWidth={1.75} className="text-zi-text3" />}
                          {t(m === 'live' ? 'online.live' : 'online.async')}
                        </span>
                        <span className="block text-xs text-zi-text2 leading-5 mt-1">{t(m === 'live' ? 'online.liveDesc' : 'online.asyncDesc')}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <TimerSettings
                value={choice.timeControl}
                onChange={tc => setChoice(c => ({ ...c, timeControl: tc }))}
                disabled={choice.mode === 'async'}
                disabledNote={t('online.asyncTimerNote')}
              />

              <div className="flex flex-col gap-2">
                {onQuickMatch && (
                  <button
                    type="button"
                    onClick={() => onQuickMatch({ mode: choice.mode, timeControl: choice.timeControl })}
                    className="zi-focus h-11 rounded-lg inline-flex items-center justify-center gap-2 text-sm font-medium transition-[background-color,transform] bg-zi-bone text-zi-ink hover:bg-zi-text active:scale-[0.98]"
                  >
                    <Search size={16} strokeWidth={1.75} />
                    {t('online.quickMatch')}
                  </button>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onCreate({ mode: choice.mode, timeControl: choice.timeControl, isPublic: true })}
                    className="zi-focus h-11 rounded-lg inline-flex items-center justify-center gap-2 text-sm font-medium transition-colors bg-zi-raised text-zi-text hover:bg-zi-raised2"
                  >
                    <Globe size={16} strokeWidth={1.75} className="text-zi-text3" />
                    {t('online.public')}
                  </button>
                  <button
                    type="button"
                    onClick={() => onCreate({ mode: choice.mode, timeControl: choice.timeControl, isPublic: false })}
                    className="zi-focus h-11 rounded-lg inline-flex items-center justify-center gap-2 text-sm font-medium transition-colors bg-zi-raised text-zi-text hover:bg-zi-raised2"
                  >
                    <LockKeyhole size={16} strokeWidth={1.75} className="text-zi-text3" />
                    {t('online.private')}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

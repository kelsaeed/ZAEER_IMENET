'use client';
import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSettings } from '@/hooks/useSettings';
import { AI_LEVEL_META } from '@/game/ai';
import type { AiLevel, TimeControl } from '@/game/types';
import TimerSettings from './TimerSettings';
import { ChevronRight, Users, X } from 'lucide-react';
import { PieceGlyph } from './PieceArt';

interface Props {
  open: boolean;
  onClose: () => void;
  /** Caller starts the game with the chosen mode + clock. Pass null for
   *  pass-and-play, or an AI level for vs-bot. */
  onStart: (aiLevel: AiLevel | null, timeControl: TimeControl) => void;
}

const STORAGE_KEY = 'zaeer.offlineModal.v1';

interface OfflineChoice {
  mode: 'local' | AiLevel;
  timeControl: TimeControl;
}

const DEFAULT_CHOICE: OfflineChoice = {
  mode: 'local',
  timeControl: { kind: 'none' },
};

/** Modal that pops when the player taps the "Offline Game" hero button on
 *  the start screen. Shows the timer settings at the top and four mode
 *  cards underneath: local pass-and-play + three AI difficulties. The
 *  last choice is persisted so a player who re-opens the modal lands on
 *  whatever they picked last. */
export default function OfflineGameModal({ open, onClose, onStart }: Props) {
  const { t, isRTL } = useSettings();
  const [choice, setChoice] = useState<OfflineChoice>(DEFAULT_CHOICE);

  // Hydrate the saved choice on first mount so the toggle/preset land
  // wherever the player left them.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as OfflineChoice;
      if (parsed && (parsed.mode === 'local' || parsed.mode === 'butterfly' || parsed.mode === 'monkey' || parsed.mode === 'lion')) {
        setChoice({
          mode: parsed.mode,
          timeControl: parsed.timeControl?.kind === 'clock'
            ? parsed.timeControl
            : { kind: 'none' },
        });
      }
    } catch {
      /* ignore */
    }
  }, []);

  // Persist on every change. Cheap; choice is tiny.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify(choice)); } catch { /* ignore */ }
  }, [choice]);

  // Esc to close.
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const launch = (mode: OfflineChoice['mode']) => {
    setChoice(c => ({ ...c, mode }));
    onStart(mode === 'local' ? null : mode, choice.timeControl);
  };

  // Local pass-and-play first, then the three bots, each shown with the
  // piece it is named after and one to three pips for difficulty.
  type ModeOption = {
    value: OfflineChoice['mode'];
    pips: number;
    personalityKey?: 'butterflyDrift' | 'monkeyTrickster' | 'lionElder';
    difficultyKey?: string;
  };
  const MODE_BUTTONS: ModeOption[] = [
    { value: 'local', pips: 0 },
    ...(['butterfly', 'monkey', 'lion'] as const).map((lvl, i) => ({
      value: lvl,
      pips: i + 1,
      personalityKey: AI_LEVEL_META[lvl].personalityKey,
      difficultyKey: `mode.difficulty.${AI_LEVEL_META[lvl].difficulty}`,
    })),
  ];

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
            aria-labelledby="zi-offline-title"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            onClick={e => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl overflow-hidden flex flex-col max-h-[90vh] bg-zi-surface border border-zi-lineStrong text-zi-text shadow-[0_24px_64px_rgba(0,0,0,0.6)]"
          >
            <div className="flex items-start justify-between gap-3 ps-5 pe-2 pt-4 pb-3">
              <div className="pt-1">
                <h2 id="zi-offline-title" className="text-lg font-medium leading-6">{t('offline.title')}</h2>
                <p className="text-sm text-zi-text2 mt-1">{t('offline.subtitle')}</p>
              </div>
              <button onClick={onClose} aria-label="Close" className="zi-icon-btn">
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            <div className="px-5 pb-5 overflow-y-auto flex flex-col gap-4">
              <TimerSettings
                value={choice.timeControl}
                onChange={tc => setChoice(c => ({ ...c, timeControl: tc }))}
              />
              <div className="flex flex-col gap-1">
                {MODE_BUTTONS.map(opt => {
                  const isBot = opt.personalityKey != null;
                  const name = isBot ? t(`bot.${opt.personalityKey}.name`) : t('mode.local');
                  const sub = isBot ? t(`bot.${opt.personalityKey}.tagline`) : t('mode.localSub');
                  return (
                    <button
                      key={opt.value}
                      onClick={() => launch(opt.value)}
                                            className="zi-focus group w-full flex items-center gap-3 p-3 rounded-xl text-start transition-colors hover:bg-zi-raised"
                    >
                      <span className="w-10 h-10 rounded-lg bg-zi-raised group-hover:bg-zi-raised2 transition-colors inline-flex items-center justify-center shrink-0 text-zi-text">
                        {isBot
                          ? <PieceGlyph type={opt.value as AiLevel} size={24} cut="var(--zi-raised)" />
                          : <Users size={20} strokeWidth={1.75} />}
                      </span>
                      <span className="flex flex-col min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="text-sm font-medium truncate">{name}</span>
                          {opt.difficultyKey && (
                            <span className="inline-flex items-center gap-1.5 text-xs text-zi-text3">
                              <span className="inline-flex gap-0.5" aria-hidden>
                                {[1, 2, 3].map(n => (
                                  <span
                                    key={n}
                                    className="w-1 h-1 rounded-full"
                                    style={{ background: n <= opt.pips ? 'var(--zi-gold)' : 'var(--zi-raised-2)' }}
                                  />
                                ))}
                              </span>
                              {t(opt.difficultyKey)}
                            </span>
                          )}
                        </span>
                        <span className="text-xs text-zi-text2 leading-5 mt-0.5">{sub}</span>
                      </span>
                      <ChevronRight size={16} strokeWidth={1.75} className="shrink-0 text-zi-text3 rtl:-scale-x-100" aria-hidden />
                    </button>
                  );
                })}
              </div>

            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

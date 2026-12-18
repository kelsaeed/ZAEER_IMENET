'use client';
import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Eye, Share2, X } from 'lucide-react';
import type { Player } from '@/game/types';
import { useSettings } from '@/hooks/useSettings';
import { usePlayerThemes } from '@/hooks/usePlayerThemes';
import { CHROME, inkOn } from '@/game/themes';
import { format } from '@/game/locales';
import Confetti from './Confetti';
import { PieceToken } from './PieceArt';

interface Props {
  winner: Player;
  onRestart: () => void;
  onMenu: () => void;
  onDismiss?: () => void;
  /** Turn count from the engine, shown under the headline and in the share line. */
  turn?: number;
  /** Shown instead of "Player N" (the bot's name, an online opponent). */
  winnerName?: string;
}

/** End of an offline match: the winner's lion on the throne inlay, who won
 *  and in how many turns, then play again or leave. */
export default function WinScreen({ winner, onRestart, onMenu, onDismiss, turn, winnerName }: Props) {
  const { t, isRTL } = useSettings();
  const playerThemes = usePlayerThemes();
  const winnerTheme = winner === 1 ? playerThemes.p1 : playerThemes.p2;
  const fill = winner === 1 ? winnerTheme.p1Color : winnerTheme.p2Color;

  // Confetti in the table's own materials: the winner's colour, gold, bone.
  const confettiColors = useMemo(() => [fill, CHROME.gold, CHROME.bone, fill], [fill]);

  const [copied, setCopied] = useState(false);
  const shareText = useMemo(() => {
    const url = typeof window !== 'undefined' ? window.location.origin : 'https://zaeer-imenet.vercel.app';
    const turnsLine = typeof turn === 'number' ? ` in ${turn} turns` : '';
    return `Won a game of Zaeer Imenet${turnsLine}. Play it: ${url}`;
  }, [turn]);

  async function handleShare() {
    // Native share sheet first (mobile), copy-to-clipboard fallback.
    try {
      if (navigator.share) {
        await navigator.share({ text: shareText });
        return;
      }
    } catch {
      // Cancelled or unavailable: fall through to copy.
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      /* clipboard blocked */
    }
  }

  const headline = winnerName
    ? format(t('win.namedWins'), { name: winnerName })
    : format(t('win.playerWins'), { n: winner });

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: 'rgba(10,9,8,0.72)' }}
      onClick={onDismiss}
    >
      <Confetti colors={confettiColors} count={36} duration={3.2} />

      <motion.div
        dir={isRTL ? 'rtl' : 'ltr'}
        role="dialog"
        aria-modal="true"
        aria-labelledby="zi-win-title"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        onClick={e => e.stopPropagation()}
        className="relative w-full max-w-sm rounded-2xl bg-zi-surface border border-zi-lineStrong text-zi-text text-center shadow-[0_24px_64px_rgba(0,0,0,0.6)] overflow-y-auto"
        style={{ zIndex: 2, maxHeight: '90dvh' }}
      >
        {onDismiss && (
          <button onClick={onDismiss} aria-label={t('win.reviewBoard')} className="zi-icon-btn absolute top-2 end-2">
            <X size={18} strokeWidth={1.75} />
          </button>
        )}

        <div className="px-6 pt-10 pb-6">
          {/* The winner's lion standing on a square of the throne inlay. */}
          <div
            className="mx-auto mb-6 w-28 h-28 rounded-xl flex items-center justify-center"
            style={{
              background: 'linear-gradient(180deg, #b48a3a 0%, #8f6a27 100%)',
              boxShadow: 'inset 0 1px 0 rgba(255,236,190,0.35), inset 0 -3px 0 rgba(0,0,0,0.25), 0 10px 24px rgba(0,0,0,0.45)',
            }}
          >
            <PieceToken type="lion" size={84} fill={fill} ink={inkOn(fill)} glyphScale={0.74} />
          </div>

          <h1 id="zi-win-title" className="font-display text-3xl leading-tight text-zi-text">{headline}</h1>
          {typeof turn === 'number' && (
            <p className="mt-2 text-sm text-zi-text2">{format(t('win.turnsTaken'), { n: turn })}</p>
          )}

          <div className="mt-8 grid grid-cols-2 gap-2">
            <button
              onClick={onRestart}
              className="zi-focus h-11 rounded-lg text-sm font-medium transition-[background-color,transform] bg-zi-bone text-zi-ink hover:bg-zi-text active:scale-[0.98]"
            >
              {t('win.playAgain')}
            </button>
            <button
              onClick={onMenu}
              className="zi-focus h-11 rounded-lg text-sm font-medium transition-[background-color,transform] bg-zi-raised text-zi-text hover:bg-zi-raised2 active:scale-[0.98]"
            >
              {t('win.mainMenu')}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-center gap-1 px-4 py-3 border-t border-zi-line">
          <button
            onClick={handleShare}
            className="zi-focus h-9 px-3 rounded-lg inline-flex items-center gap-2 text-sm text-zi-text2 transition-colors hover:bg-zi-raised hover:text-zi-text"
          >
            {copied ? <Check size={16} strokeWidth={1.75} /> : <Share2 size={16} strokeWidth={1.75} />}
            {copied ? t('win.shareCopied') : t('win.share')}
          </button>
          {onDismiss && (
            <button
              onClick={onDismiss}
              className="zi-focus h-9 px-3 rounded-lg inline-flex items-center gap-2 text-sm text-zi-text2 transition-colors hover:bg-zi-raised hover:text-zi-text"
            >
              <Eye size={16} strokeWidth={1.75} />
              {t('win.reviewBoardShort')}
            </button>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

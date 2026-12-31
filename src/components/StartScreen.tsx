'use client';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Archive, BookOpen, Clapperboard, Crown, Palette, Puzzle, Swords, Trophy, X,
} from 'lucide-react';
import { useSettings } from '@/hooks/useSettings';
import { useResponsiveCellSize } from '@/hooks/useResponsiveCellSize';
import { BOARD_SPAN_CELLS } from '@/game/constants';
import { previewPosition } from '@/game/previewPosition';
import type { AiLevel, PieceType, TimeControl } from '@/game/types';
import TopBar from './TopBar';
import OfflineGameModal from './OfflineGameModal';
import StoryModal from './StoryModal';
import { PieceToken } from './Pieces';
import { CHROME, inkOn } from '@/game/themes';

const GameBoard = dynamic(() => import('./GameBoard'), { ssr: false });

interface Props {
  /** Pass null for local pass-and-play, or an AI level. The second arg is
   *  the time control chosen in the offline modal. */
  onStart: (aiLevel: AiLevel | null, timeControl: TimeControl) => void;
}

const PIECE_TYPES: PieceType[] = ['lion', 'elephant', 'monkey', 'bat', 'butterfly', 'ant'];
const noop = () => {};

export default function StartScreen({ onStart }: Props) {
  const { t, theme, isRTL } = useSettings();
  const [offlineOpen, setOfflineOpen] = useState(false);
  const [storyOpen, setStoryOpen] = useState(false);
  const [storyWarm, setStoryWarm] = useState(false);
  // First-visit nudge toward the tutorial; visiting /tutorial sets the flag.
  const [showTutorialToast, setShowTutorialToast] = useState(false);

  useEffect(() => {
    try {
      if (!window.localStorage.getItem('zaeer.tutorialSeen')) setShowTutorialToast(true);
    } catch { /* ignore */ }
  }, []);

  function dismissTutorialToast() {
    setShowTutorialToast(false);
    try { window.localStorage.setItem('zaeer.tutorialSeen', '1'); } catch { /* ignore */ }
  }

  const preview = useMemo(() => previewPosition(), []);
  // The preview takes the visual half of the hero on desktop and the full
  // width on phones, capped so it never pushes the actions off a laptop.
  const cellSize = useResponsiveCellSize((vw, vh) => {
    const width = vw >= 1024 ? Math.min(vw * 0.5, 760) - 32 : vw - 32;
    const height = vw >= 1024 ? vh - 56 - 96 : vh * 0.62;
    return Math.max(14, Math.min(40, Math.floor(Math.min(width, height) / BOARD_SPAN_CELLS)));
  }, { initial: 30, layout: true });
  const boardPx = Math.round(cellSize * BOARD_SPAN_CELLS);

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="relative min-h-screen bg-zi-bg text-zi-text overflow-x-hidden" style={{ minHeight: '100dvh' }}>
      <TopBar />

      <main className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Hero: text on the start side, the live board on the end side. */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-12 items-center py-8 lg:py-0 lg:min-h-[calc(100dvh-56px)]">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col items-start max-w-xl"
          >
            <span className="font-mono text-xs text-zi-text3 mb-4">{t('app.boardSummary')}</span>
            <h1 className="font-display text-5xl sm:text-6xl xl:text-7xl leading-[1.05] text-zi-text">
              {t('app.title')}
            </h1>
            <p className="mt-5 text-lg leading-8 text-zi-text2 max-w-md">{t('app.lede')}</p>

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                onClick={() => setOfflineOpen(true)}
                className="zi-focus h-12 px-6 rounded-xl text-[15px] font-medium transition-[background-color,transform] bg-zi-bone text-zi-ink hover:bg-zi-text active:scale-[0.98]"
              >
                {t('app.offlineGame')}
              </button>
              <Link
                href="/play"
                className="zi-focus h-12 px-6 rounded-xl inline-flex items-center text-[15px] font-medium transition-[background-color,transform] bg-zi-raised text-zi-text hover:bg-zi-raised2 active:scale-[0.98]"
              >
                {t('app.onlineGame')}
              </Link>
            </div>

            <nav className="mt-8 flex flex-wrap gap-x-1 gap-y-1 -ms-3" aria-label={t('app.moreLinks')}>
              <QuietLink href="/puzzle" icon={<Puzzle size={16} strokeWidth={1.75} />}>{t('app.dailyPuzzle')}</QuietLink>
              <QuietLink href="/tutorial" icon={<BookOpen size={16} strokeWidth={1.75} />}>{t('tutorial.button')}</QuietLink>
              <QuietLink href="/leaderboard" icon={<Trophy size={16} strokeWidth={1.75} />}>{t('app.leaderboard')}</QuietLink>
              <QuietLink href="/puzzle/archive" icon={<Archive size={16} strokeWidth={1.75} />}>{t('app.puzzleArchive')}</QuietLink>
              <QuietLink href="/store" icon={<Palette size={16} strokeWidth={1.75} />}>{t('app.themeStore')}</QuietLink>
              <QuietLink onClick={() => setStoryOpen(true)} onIntent={() => setStoryWarm(true)} icon={<Clapperboard size={16} strokeWidth={1.75} />}>{t('app.viewStory')}</QuietLink>
            </nav>

            <AnimatePresence>
              {showTutorialToast && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: 0.2 }}
                  className="mt-6 flex items-center gap-2 ps-4 pe-1 h-11 rounded-xl bg-zi-surface border border-zi-line"
                >
                  <Link href="/tutorial" onClick={dismissTutorialToast} className="text-sm text-zi-text hover:text-zi-gold transition-colors">
                    {t('tutorial.toast')}
                  </Link>
                  <button onClick={dismissTutorialToast} aria-label={t('tutorial.toastDismiss')} className="zi-icon-btn w-9 h-9">
                    <X size={16} strokeWidth={1.75} />
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>

          {/* The visual: a real position from the opening, monkey in hand. */}
          <motion.figure
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="flex flex-col items-center gap-4 m-0"
            aria-label={t('app.previewLabel')}
          >
            <div style={{ width: boardPx, height: boardPx }} className="flex items-center justify-center pointer-events-none">
              <GameBoard state={preview} cellSize={cellSize} onCellClick={noop} interactive={false} />
            </div>
            <figcaption className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-zi-text3">
              <LegendSwatch style={{ background: theme.throneBg, border: `1px solid ${theme.throneBorder}` }}>{t('legend.throne')}</LegendSwatch>
              <LegendSwatch style={{ background: `repeating-linear-gradient(135deg, rgba(255,255,255,0.16) 0 1.5px, transparent 1.5px 5px), ${theme.barrierBg}` }}>{t('legend.barrier')}</LegendSwatch>
              <LegendSwatch round style={{ background: theme.attackBorder }}>{t('legend.validMove')}</LegendSwatch>
            </figcaption>
          </motion.figure>
        </section>

        {/* How to win, then the six pieces. */}
        <section className="py-12 lg:py-16 border-t border-zi-line grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-10 lg:gap-12">
          <div>
            <h2 className="text-xl font-medium">{t('win.title')}</h2>
            <ul className="mt-5 flex flex-col gap-4">
              <WinRule icon={<Crown size={18} strokeWidth={1.75} />}>{t('win.lionThrone')}</WinRule>
              <WinRule icon={<Swords size={18} strokeWidth={1.75} />}>{t('win.killLions')}</WinRule>
            </ul>
          </div>
          <div>
            <h2 className="text-xl font-medium">{t('app.piecesHeading')}</h2>
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
              {PIECE_TYPES.map(type => (
                <article key={type} className="rounded-xl p-5 bg-zi-surface border border-zi-line">
                  <div className="flex items-center gap-3">
                    <PieceToken type={type} size={36} fill={CHROME.bone} ink={inkOn(CHROME.bone)} />
                    <h3 className="text-[15px] font-medium">{t(`piece.${type}`)}</h3>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-zi-text2">{t(`desc.${type}`)}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <OfflineGameModal
        open={offlineOpen}
        onClose={() => setOfflineOpen(false)}
        onStart={(aiLevel, tc) => {
          setOfflineOpen(false);
          onStart(aiLevel, tc);
        }}
      />
      <StoryModal open={storyOpen} warm={storyWarm} onClose={() => setStoryOpen(false)} />
    </div>
  );
}

function QuietLink({
  href, onClick, onIntent, icon, children,
}: { href?: string; onClick?: () => void; onIntent?: () => void; icon: ReactNode; children: ReactNode }) {
  const cls = 'zi-focus h-9 px-3 rounded-lg inline-flex items-center gap-2 text-sm text-zi-text2 transition-colors hover:bg-zi-surface hover:text-zi-text';
  const body = (
    <>
      <span className="text-zi-text3">{icon}</span>
      {children}
    </>
  );
  return href
    ? <Link href={href} className={cls}>{body}</Link>
    : (
      <button type="button" onClick={onClick} onPointerEnter={onIntent} onPointerDown={onIntent} onFocus={onIntent} className={cls}>
        {body}
      </button>
    );
}

function LegendSwatch({ children, style, round }: { children: ReactNode; style: React.CSSProperties; round?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className={`w-3 h-3 shrink-0 ${round ? 'rounded-full' : 'rounded-sm'}`} style={style} />
      {children}
    </span>
  );
}

function WinRule({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span className="w-9 h-9 rounded-lg bg-zi-surface border border-zi-line inline-flex items-center justify-center shrink-0 text-zi-gold">
        {icon}
      </span>
      <span className="pt-1.5 text-[15px] leading-6 text-zi-text">{children}</span>
    </li>
  );
}

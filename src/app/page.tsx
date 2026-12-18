'use client';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useGameLayout } from '@/hooks/useGameLayout';
import { historyReviewState } from '@/game/interactions';
import dynamic from 'next/dynamic';
import { useGame } from '@/hooks/useGame';
import { useGameAudio } from '@/hooks/useGameAudio';
import { useSettings } from '@/hooks/useSettings';
import { AI_LEVEL_META } from '@/game/ai';
import StartScreen from '@/components/StartScreen';
import AntActionBar from '@/components/AntActionBar';
import TopBar from '@/components/TopBar';
import { Trophy } from 'lucide-react';
import ReviewChip from '@/components/ReviewChip';
import SplitBackground from '@/components/SplitBackground';
import { PlayerThemesProvider } from '@/hooks/usePlayerThemes';
import { earnedFromGame } from '@/game/achievements';
import { unlock } from '@/lib/achievements';

/** Smooth-scroll to the rotation/end-turn buttons in the HUD. The id
 *  is set on GameHUD's ant-rotation block. Wrapped here so both
 *  GameBoard's <RotationHint/> tap handler and any future caller share
 *  one entry point. */
function scrollToRotationSection() {
  if (typeof window === 'undefined') return;
  const el = document.getElementById('zi-ant-rotation-section');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// In-game components are lazy-loaded so the menu screen's initial JS payload
// doesn't drag along the board, HUD, framer-motion piece animations, etc.
// We preload them in the background once the menu mounts (see useEffect below)
// so by the time the player clicks Start, the chunks are already cached.
const GameBoard = dynamic(() => import('@/components/GameBoard'), { ssr: false });
const GameHUD = dynamic(() => import('@/components/GameHUD'), { ssr: false });
const WinScreen = dynamic(() => import('@/components/WinScreen'), { ssr: false });
const AchievementToast = dynamic(() => import('@/components/AchievementToast'), { ssr: false });

export default function Home() {
  const {
    state,
    aiThinking,
    startGame,
    resetGame,
    restartMatch,
    rotateAntTo,
    endTurn,
    switchToShieldedPiece,
    switchToShieldingButterfly,
    clickCell,
    cancelAnt,
    historyBack,
    historyForward,
    historyToLive,
    historyJumpTo,
    dismissWinScreen,
    showWinScreen,
  } = useGame();
  const { isRTL, t } = useSettings();

  // Sound + haptics. Offline play has the human as player 1, so we
  // pass viewerPlayer=1; pass-and-play with two humans on the same
  // device technically has two viewers but they share a screen, so
  // any single choice for "who's the local user" is fine for cues.
  useGameAudio({ state, viewerPlayer: 1 });

  const search = useSearchParams();
  // Achievements freshly unlocked this session — drives the celebratory toast.
  const [newAchievements, setNewAchievements] = useState<string[]>([]);

  // Board size and rail layout from the window. The board takes all the
  // height it can; spare width goes to the rails either side.
  const { mode: layoutMode, cellSize, railWidth } = useGameLayout({ tilt: false });

  // Tutorial CTA: when the tutorial's "Play vs Easy AI" button routes
  // back to /?ai=easy, auto-launch a fresh untimed easy-AI game so the
  // player drops straight onto the board instead of having to re-click
  // through the offline modal. We guard with a once-per-mount flag so a
  // subsequent restart-match doesn't get hijacked by the same param.
  const aiParam = search?.get('ai');
  useEffect(() => {
    if (aiParam !== 'easy') return;
    if (state.phase !== 'menu') return;
    startGame('butterfly', { kind: 'none' });
    // Strip the param so a refresh / Main-Menu doesn't relaunch.
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.delete('ai');
      window.history.replaceState({}, '', url.pathname + url.search);
    }
  }, [aiParam, state.phase, startGame]);

  // While reviewing history, render the historical pieces but keep the live
  // selection state empty so highlights don't bleed into the review. Memoized
  // so an unrelated re-render (e.g. a resize changing cellSize) doesn't hand
  // the board a fresh `displayState` reference.
  const reviewing = state.viewingHistoryIndex !== null;
  const displayState = useMemo(
    () => historyReviewState(state, state.viewingHistoryIndex),
    [state],
  );

  // Preload the in-game chunks while the menu is visible so the click-to-play
  // transition feels instant. Fire-and-forget — webpack caches the modules.
  useEffect(() => {
    if (state.phase !== 'menu') return;
    void import('@/components/GameBoard');
    void import('@/components/GameHUD');
    void import('@/components/WinScreen');
  }, [state.phase]);

  // Unlock achievements when the human beats the AI. The guard + unlock()'s
  // own dedup make this a no-op on every non-winning render. Pass-and-play
  // (no aiLevel) is intentionally excluded by earnedFromGame.
  useEffect(() => {
    if (state.phase !== 'won' || state.winner !== 1 || state.aiLevel == null) return;
    const fresh = unlock(earnedFromGame(state, 1));
    if (fresh.length) setNewAchievements(fresh);
  }, [state]);


  if (state.phase === 'menu') {
    return (
      <>
        <StartScreen onStart={(aiLevel, tc) => startGame(aiLevel, tc)} />
      </>
    );
  }

  const botName = state.aiLevel ? t(`bot.${AI_LEVEL_META[state.aiLevel].personalityKey}.name`) : undefined;
  const modeLabel = state.aiLevel
    ? `${botName} · ${t(`mode.difficulty.${AI_LEVEL_META[state.aiLevel].difficulty}`)}`
    : t('mode.local');

  const hudProps = {
    state: displayState,
    reviewing,
    historyIndex: state.viewingHistoryIndex,
    historyLength: state.history.length,
    onMainMenu: resetGame,
    onRestartMatch: restartMatch,
    onRotateTo: rotateAntTo,
    onEndTurn: endTurn,
    onSwitchToShieldedPiece: switchToShieldedPiece,
    onSwitchToShieldingButterfly: switchToShieldingButterfly,
    onHistoryBack: historyBack,
    onHistoryForward: historyForward,
    onHistoryToLive: historyToLive,
    onHistoryJumpTo: historyJumpTo,
    p2Name: botName,
    viewerPlayer: state.aiLevel ? (1 as const) : null,
    thinking: aiThinking && !reviewing,
  };

  return (
    <PlayerThemesProvider>
    <main
      dir={isRTL ? 'rtl' : 'ltr'}
      className="w-full max-w-full flex flex-col overflow-x-hidden box-border text-zi-text"
      style={{ minHeight: '100dvh' }}
    >
      <SplitBackground />
      <TopBar brandHref={null} context={modeLabel} />

      <div className="flex-1 w-full flex flex-col lg:flex-row items-center lg:items-start justify-center gap-4 lg:gap-6 px-2 sm:px-3 lg:px-6 pt-1 lg:pt-3 pb-4">
        {layoutMode === 'split' && <GameHUD part="match" width={railWidth} {...hudProps} />}
        <div className="relative flex flex-col items-center lg:shrink-0">
          <GameBoard
            state={displayState}
            cellSize={cellSize}
            onCellClick={clickCell}
            rotationHintAt={
              layoutMode !== 'stack' && state.canRotate && state.phase === 'playing' && !aiThinking && state.selectedPieceId
                ? (() => {
                    const ant = state.pieces.find(
                      p => p.id === state.selectedPieceId && p.type === 'ant',
                    );
                    return ant ? { row: ant.row, col: ant.col } : null;
                  })()
                : null
            }
            onRotationHintClick={scrollToRotationSection}
          />
          {reviewing && <ReviewChip turn={state.viewingHistoryIndex! + 1} total={state.history.length} />}
        </div>

        {layoutMode === 'split' ? (
          <GameHUD part="play" width={railWidth} {...hudProps} />
        ) : (
          <GameHUD part="all" width={layoutMode === 'side' ? railWidth : undefined} {...hudProps} />
        )}
      </div>

      {layoutMode === 'stack' && !reviewing && !aiThinking && !(state.aiLevel && state.currentPlayer === 2) && (
        <AntActionBar state={state} onRotateTo={rotateAntTo} onEndTurn={endTurn} onCancel={cancelAnt} />
      )}

      {state.phase === 'won' && state.winner && !state.winScreenDismissed && (
        <WinScreen
          winner={state.winner}
          onRestart={restartMatch}
          onMenu={resetGame}
          onDismiss={dismissWinScreen}
          turn={state.turn}
          winnerName={state.winner === 2 ? botName : undefined}
        />
      )}

      {state.phase === 'won' && state.winner && state.winScreenDismissed && (
        <button
          onClick={showWinScreen}
          className="fixed bottom-4 end-4 z-30 h-10 px-4 rounded-lg inline-flex items-center gap-2 text-sm font-medium transition-colors bg-zi-surface border border-zi-lineStrong text-zi-text hover:bg-zi-raised shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
        >
          <Trophy size={16} strokeWidth={1.75} className="text-zi-gold" aria-hidden />
          {t('win.viewResult')}
        </button>
      )}

      <AchievementToast ids={newAchievements} onDone={() => setNewAchievements([])} />
    </main>
    </PlayerThemesProvider>
  );
}

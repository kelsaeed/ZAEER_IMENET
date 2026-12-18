'use client';
import { BOARD_SPAN_CELLS } from '@/game/constants';
import { useEffect, useState, useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useResponsiveCellSize } from '@/hooks/useResponsiveCellSize';
import { historyReviewState } from '@/game/interactions';
import Link from 'next/link';
import { motion } from 'framer-motion';
import dynamic from 'next/dynamic';
import { useUser } from '@/hooks/useUser';
import { useSettings } from '@/hooks/useSettings';
import { useOnlineGame } from '@/hooks/useOnlineGame';
import { useGameAudio } from '@/hooks/useGameAudio';
import { PlayerThemesProvider } from '@/hooks/usePlayerThemes';
import SplitBackground from '@/components/SplitBackground';
import TopBar from '@/components/TopBar';
import ReviewChip from '@/components/ReviewChip';
import { PieceToken } from '@/components/PieceArt';
import { inkOn } from '@/game/themes';
import { usePlayerThemes } from '@/hooks/usePlayerThemes';
import {
  ArrowLeft, Check, Circle, CircleCheck, Copy, Eye, Home, RotateCcw, Trophy, X,
} from 'lucide-react';
import LoadingGlyphs from '@/components/LoadingGlyphs';
import Avatar from '@/components/Avatar';
import { markGameNotificationsRead } from '@/lib/supabase/notifications';
import { earnedFromOnlineWin } from '@/game/achievements';
import { unlock } from '@/lib/achievements';
import type { Player } from '@/game/types';

/** Smooth-scroll to the rotation/end-turn buttons in GameHUD. Mirrors
 *  the helper in app/page.tsx — the on-board <RotationHint/> arrow
 *  fires this when tapped. */
function scrollToRotationSection() {
  if (typeof window === 'undefined') return;
  const el = document.getElementById('zi-ant-rotation-section');
  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// Heavy match-only components are dynamic-imported so the initial
// JS payload doesn't drag along the 256-cell board, framer-motion
// piece animations, the HUD, the chat panel etc. before we even
// know whether the user is allowed to see the match. Mobile LCP on
// /play/[id] was 5.2s on slow-4G Moto G; bringing this set out of
// the critical path is the single biggest win.
const GameBoard = dynamic(() => import('@/components/GameBoard'), { ssr: false });
const GameHUD = dynamic(() => import('@/components/GameHUD'), { ssr: false });
const MatchChat = dynamic(() => import('@/components/MatchChat'), { ssr: false });
const OpponentMenu = dynamic(() => import('@/components/OpponentMenu'), { ssr: false });
const AchievementToast = dynamic(() => import('@/components/AchievementToast'), { ssr: false });

export default function OnlineGamePage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const gameId = params?.id ?? null;
  const { user, profile, loading: userLoading } = useUser();
  const { themeId, isRTL, t } = useSettings();
  // Responsive board sizing — same math as the local board, with a taller
  // mobile vertical reserve for the resign/chat float buttons near the bottom.
  // layout:true measures before paint to avoid the CLS reflow on mobile.
  const cellSize = useResponsiveCellSize((vw, vh) => {
    const sideBySide = vw >= 1024;
    const padX = vw < 380 ? 8 : vw < 640 ? 12 : sideBySide ? 24 : 20;
    // .zi-hud is 18rem on lg+, plus the 24px gap to the board.
    const hudReserve = sideBySide ? 18 * 16 + 24 : 0;
    const widthBudget = vw - padX * 2 - hudReserve;
    const maxFromW = Math.floor(widthBudget / BOARD_SPAN_CELLS);
    // 56px top bar; phones also keep room for the chat button.
    const padY = sideBySide ? 56 + 32 : 56 + 84;
    const maxFromH = Math.floor((vh - padY) / BOARD_SPAN_CELLS);
    const minCell = vw < 360 ? 14 : 16;
    const maxCell = sideBySide
      ? (vw >= 1600 ? 124 : vw >= 1280 ? 104 : 86)
      : 60;
    return Math.max(minCell, Math.min(maxCell, maxFromW, maxFromH));
  }, { initial: 42, layout: true });
  const [winDismissed, setWinDismissed] = useState(false);
  // Achievements freshly unlocked this session (online win) — drives the toast.
  const [newAchievements, setNewAchievements] = useState<string[]>([]);
  // Opponent menu (compact popover by default, expandable to a full-screen
  // profile modal). Closed when no anchor is set; tap on the opponent's chip
  // in the player ribbon to open it.
  const [opponentMenu, setOpponentMenu] = useState<
    null | { x: number; y: number; mode: 'compact' | 'full' }
  >(null);

  const {
    loading,
    error,
    game,
    state,
    myPlayerNumber,
    opponent,
    isMyTurn,
    viewingHistoryIndex,
    clickCell,
    rotateAntTo,
    endTurn,
    switchToShieldedPiece,
    switchToShieldingButterfly,
    resign,
    toggleReady,
    iAmReady,
    opponentReady,
    historyBack,
    historyForward,
    historyToLive,
    historyJumpTo,
  } = useOnlineGame(gameId);

  // Sound + haptics. viewerPlayer is whichever side the local user
  // actually plays as so the win/lose cue lands on the right side of
  // the table.
  useGameAudio({ state, viewerPlayer: myPlayerNumber });

  // Auth gate.
  useEffect(() => {
    if (!userLoading && !user) router.replace(`/login?next=/play/${gameId}`);
  }, [userLoading, user, router, gameId]);

  // Silence the bell — sitting in the match clears any "your turn" pings
  // for this game so the badge drops the moment the player walks in. The
  // server trigger fires a fresh ping on every async move, so we re-mark
  // read on every game-row change too: if the opponent moves while you're
  // already in the match, the just-emitted ping is silenced before you
  // can even see it.
  useEffect(() => {
    if (!user || !gameId) return;
    markGameNotificationsRead({ userId: user.id, gameId }).catch(() => {});
  }, [user, gameId, game?.updated_at]);

  // When the match number changes (rematch started), bring back the win
  // modal pill so the next match's result will surface again.
  useEffect(() => {
    setWinDismissed(false);
  }, [game?.match_number]);

  // Preload the heavy match chunks in the background as soon as the
  // page mounts. The dynamic imports above keep them off the
  // critical render path, but we still want them in the browser
  // cache by the time the game state arrives so the board doesn't
  // blink in late.
  useEffect(() => {
    void import('@/components/GameBoard');
    void import('@/components/GameHUD');
    void import('@/components/MatchChat');
  }, []);

  // Unlock the online-win achievement when this match finishes with the local
  // player as the winner. Server-decided result (game.winner_id), so the
  // client only reacts to it.
  useEffect(() => {
    if (!game || !user || myPlayerNumber === null) return;
    const finished = game.status === 'finished' || game.status === 'abandoned';
    if (finished && game.winner_id === user.id) {
      const fresh = unlock(earnedFromOnlineWin());
      if (fresh.length) setNewAchievements(fresh);
    }
  }, [game?.status, game?.winner_id, user, myPlayerNumber]);


  // Resolve which theme each player slot should render in. The local
  // user owns whichever slot they sit in (myPlayerNumber); the
  // opponent's id comes from their profile join (added in migration
  // 0013). Spectators (myPlayerNumber === null) and missing-opponent
  // states fall back to the viewer's theme via PlayerThemesProvider's
  // built-in fallback — usable, just not the full split look.
  const p1ThemeId = myPlayerNumber === 1 ? themeId : (opponent?.theme_id ?? null);
  const p2ThemeId = myPlayerNumber === 2 ? themeId : (opponent?.theme_id ?? null);

  const reviewing = viewingHistoryIndex !== null;
  const displayState = useMemo(
    () => (state ? historyReviewState(state, viewingHistoryIndex) : null),
    [state, viewingHistoryIndex],
  );

  // Loading / error / not-a-player gates.
  if (userLoading || loading) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-zi-bg" style={{ minHeight: '100dvh' }}>
        <LoadingGlyphs size={20} />
      </main>
    );
  }
  if (!user) return null; // useEffect already redirected

  // Only show "Game not found" if the initial fetch errored AND we never
  // got a game row. Once `game` is loaded, treat any later render glitch
  // as transient and show the loading screen instead — this keeps the
  // page from flashing the error after a resign / rematch / move when
  // the Realtime echo briefly returns a partial row.
  if (error && !game) {
    return (
      <StateCard>
        <h1 className="text-lg font-medium">Game not found</h1>
        <p className="mt-2 text-sm text-zi-text2">{error}</p>
        <Link href="/play" className="zi-focus mt-5 h-10 px-4 rounded-lg inline-flex items-center gap-2 text-sm font-medium transition-colors bg-zi-raised text-zi-text hover:bg-zi-raised2">
          <ArrowLeft size={16} strokeWidth={1.75} className="rtl:-scale-x-100" />
          Back to lobby
        </Link>
      </StateCard>
    );
  }
  if (!game || !state) {
    // Game record exists but the state JSON is momentarily missing
    // (e.g. between a Realtime UPDATE event and our re-fetch). Show
    // the loading screen — never the "not found" error.
    return (
      <main className="min-h-screen flex items-center justify-center bg-zi-bg" style={{ minHeight: '100dvh' }}>
        <LoadingGlyphs size={20} />
      </main>
    );
  }

  // Waiting room — player1 created and is waiting for player2.
  if (game.status === 'waiting') {
    return (
      <WaitingRoom
        isHost={game.player1_id === user.id}
        inviteCode={game.invite_code}
      />
    );
  }

  // Spectator: not part of the game. Read-only view.
  const isSpectator = myPlayerNumber === null;

  const won = game.status === 'finished' || game.status === 'abandoned';
  const winner = game.winner_id === game.player1_id ? 1 : game.winner_id === game.player2_id ? 2 : null;
  const myName = profile?.display_name ?? 'You';
  const opponentName = opponent?.display_name ?? 'Opponent';
  const p1Name = myPlayerNumber === 1 ? myName : myPlayerNumber === 2 ? opponentName : undefined;
  const p2Name = myPlayerNumber === 2 ? myName : myPlayerNumber === 1 ? opponentName : undefined;

  const status = isSpectator && !won
    ? 'Spectating'
    : !won && !isMyTurn && !isSpectator
      ? `Waiting for ${opponentName}`
      : null;
  const hasSeries = game.series_p1_wins + game.series_p2_wins > 0;

  const context = (
    <span className="inline-flex items-center gap-3 min-w-0">
      {!isSpectator && opponent?.id ? (
        <button
          type="button"
          onClick={e => setOpponentMenu({ x: e.clientX, y: e.clientY, mode: 'compact' })}
          className="zi-focus inline-flex items-center gap-2 min-w-0 h-9 -my-1 px-2 -mx-2 rounded-lg text-zi-text transition-colors hover:bg-zi-raised"
          title={opponentName}
        >
          <Avatar url={opponent.avatar_url ?? null} name={opponentName} size={22} accent={myPlayerNumber === 1 ? 'p2' : 'p1'} />
          <span className="truncate max-w-[9rem]">vs {opponentName}</span>
        </button>
      ) : (
        <span className="truncate">{p1Name && p2Name ? `${p1Name} vs ${p2Name}` : 'Match'}</span>
      )}
      {status && <span className="hidden sm:inline text-zi-text3 truncate">{status}</span>}
      {hasSeries && (
        <span className="font-mono text-xs text-zi-text3 tabular-nums shrink-0" title="Series score">
          {game.series_p1_wins}–{game.series_p2_wins}
        </span>
      )}
    </span>
  );

  return (
    <PlayerThemesProvider p1ThemeId={p1ThemeId} p2ThemeId={p2ThemeId}>
    <main
      dir={isRTL ? 'rtl' : 'ltr'}
      className="w-full max-w-full flex flex-col overflow-x-hidden box-border text-zi-text"
      style={{ minHeight: '100dvh' }}
    >
      <SplitBackground />
      <TopBar brandHref="/play" context={context} />

      <div className="flex-1 w-full flex flex-col lg:flex-row items-center lg:items-start justify-center gap-4 lg:gap-6 px-2 sm:px-3 lg:px-6 pt-1 lg:pt-2 pb-24 lg:pb-4">
        <div className="relative flex flex-col items-center lg:shrink-0">
          {/* Reserve the board's footprint up front (zi-board-reserve in
              globals.css) so the dynamic GameBoard chunk paints into a
              pre-sized box and the page does not shift. */}
          <div className="flex flex-col items-center zi-board-reserve">
            <GameBoard
              state={displayState!}
              cellSize={cellSize}
              // Player 2 sees the board turned so their pieces sit at the
              // bottom, like sitting at their own side of a real table.
              flip={myPlayerNumber === 2}
              onCellClick={isSpectator ? () => {} : clickCell}
              rotationHintAt={
                state.canRotate && state.phase === 'playing' && isMyTurn && state.selectedPieceId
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
          </div>
          {reviewing && <ReviewChip turn={viewingHistoryIndex! + 1} total={state.history.length} />}
        </div>

        <GameHUD
          state={displayState!}
          reviewing={reviewing}
          historyIndex={viewingHistoryIndex}
          historyLength={state.history.length}
          viewerPlayer={myPlayerNumber}
          p1Name={p1Name}
          p2Name={p2Name}
          onMainMenu={() => router.push('/play')}
          onRestartMatch={resign}
          exitLabel={t('hud.lobby')}
          restartKind={isSpectator || won ? 'none' : 'resign'}
          onRotateTo={rotateAntTo}
          onEndTurn={endTurn}
          onSwitchToShieldedPiece={switchToShieldedPiece}
          onSwitchToShieldingButterfly={switchToShieldingButterfly}
          onHistoryBack={historyBack}
          onHistoryForward={historyForward}
          onHistoryToLive={historyToLive}
          onHistoryJumpTo={historyJumpTo}
        />
      </div>

      {won && winner !== null && !winDismissed && (
        <RematchModal
          winner={winner}
          myPlayerNumber={myPlayerNumber}
          isMyMatch={!isSpectator}
          iAmReady={iAmReady}
          opponentReady={opponentReady}
          onReady={toggleReady}
          onLeave={() => router.push('/play')}
          onDismiss={() => setWinDismissed(true)}
          opponentName={opponentName}
          winnerName={winner === 1 ? p1Name : p2Name}
        />
      )}
      {won && winner !== null && winDismissed && (
        <button
          onClick={() => setWinDismissed(false)}
          className="fixed bottom-24 end-4 z-30 h-10 px-4 rounded-lg inline-flex items-center gap-2 text-sm font-medium transition-colors bg-zi-surface border border-zi-lineStrong text-zi-text hover:bg-zi-raised shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
        >
          <Trophy size={16} strokeWidth={1.75} className="text-zi-gold" aria-hidden />
          {t('win.viewResult')}
        </button>
      )}

      {/* Opponent menu: a small popover from the top bar, expandable to a
          full profile with the head-to-head record. */}
      <OpponentMenu
        open={!!opponentMenu && !!opponent?.id}
        initialMode={opponentMenu?.mode ?? 'compact'}
        anchor={opponentMenu ? { x: opponentMenu.x, y: opponentMenu.y } : undefined}
        onClose={() => setOpponentMenu(null)}
        opponentId={opponent?.id ?? null}
        opponentUsername={opponent?.username ?? null}
        opponentName={opponentName}
        opponentAvatarUrl={opponent?.avatar_url ?? null}
        gameId={gameId}
      />

      {gameId && <MatchChat gameId={gameId} spectator={isSpectator} />}

      <AchievementToast ids={newAchievements} onDone={() => setNewAchievements([])} />
    </main>
    </PlayerThemesProvider>
  );
}

/** Centred stone card used by the loading, error and waiting states. */
function StateCard({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen flex items-center justify-center px-4 bg-zi-bg text-zi-text" style={{ minHeight: '100dvh' }}>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className="max-w-sm w-full rounded-2xl p-6 text-center bg-zi-surface border border-zi-line"
      >
        {children}
      </motion.div>
    </main>
  );
}

/** Pre-match lobby shown while player 1 waits for an opponent to join. */
function WaitingRoom({ isHost, inviteCode }: { isHost: boolean; inviteCode: string | null }) {
  const [inviteCopied, setInviteCopied] = useState(false);
  return (
    <StateCard>
      <LoadingGlyphs size={20} />
      <h1 className="mt-5 text-lg font-medium">Waiting for an opponent</h1>
      {isHost && inviteCode && (
        <>
          <p className="mt-2 text-sm text-zi-text2">Share this code with a friend</p>
          <div className="mt-4 font-mono text-3xl tabular-nums text-zi-text tracking-[0.3em] ps-[0.3em]">{inviteCode}</div>
          <button
            onClick={() => {
              navigator.clipboard?.writeText(inviteCode);
              setInviteCopied(true);
              setTimeout(() => setInviteCopied(false), 1800);
            }}
            className="zi-focus mt-5 h-10 px-4 rounded-lg inline-flex items-center gap-2 text-sm font-medium transition-colors bg-zi-raised text-zi-text hover:bg-zi-raised2"
          >
            {inviteCopied ? <Check size={16} strokeWidth={1.75} className="text-zi-positive" /> : <Copy size={16} strokeWidth={1.75} />}
            {inviteCopied ? 'Copied' : 'Copy code'}
          </button>
        </>
      )}
      <div className="mt-6 pt-4 border-t border-zi-line">
        <Link href="/play" className="zi-focus h-9 px-3 rounded-lg inline-flex items-center gap-2 text-sm text-zi-text2 transition-colors hover:bg-zi-raised hover:text-zi-text">
          <ArrowLeft size={16} strokeWidth={1.75} className="rtl:-scale-x-100" />
          Back to lobby
        </Link>
      </div>
    </StateCard>
  );
}

function RematchModal({
  winner, myPlayerNumber, isMyMatch, iAmReady, opponentReady, onReady, onLeave, onDismiss, opponentName, winnerName,
}: {
  winner: Player;
  myPlayerNumber: Player | null;
  isMyMatch: boolean;
  iAmReady: boolean;
  opponentReady: boolean;
  onReady: () => void;
  onLeave: () => void;
  onDismiss: () => void;
  opponentName: string;
  winnerName?: string;
}) {
  const themes = usePlayerThemes();
  const fill = winner === 1 ? themes.p1.p1Color : themes.p2.p2Color;
  const iWon = myPlayerNumber !== null && myPlayerNumber === winner;
  const iLost = myPlayerNumber !== null && myPlayerNumber !== winner;
  const headline = iWon ? 'You win' : iLost ? `${opponentName} wins` : `${winnerName ?? `Player ${winner}`} wins`;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      onClick={onDismiss}
      className="fixed inset-0 z-50 flex items-center justify-center px-4"
      style={{ background: 'rgba(10,9,8,0.72)' }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        onClick={e => e.stopPropagation()}
        className="relative max-w-sm w-full rounded-2xl text-center bg-zi-surface border border-zi-lineStrong text-zi-text shadow-[0_24px_64px_rgba(0,0,0,0.6)]"
      >
        <button onClick={onDismiss} aria-label="Close" className="zi-icon-btn absolute top-2 end-2">
          <X size={18} strokeWidth={1.75} />
        </button>

        <div className="px-6 pt-10 pb-6">
          <div
            className="mx-auto mb-6 w-24 h-24 rounded-xl flex items-center justify-center"
            style={{
              background: 'linear-gradient(180deg, #b48a3a 0%, #8f6a27 100%)',
              boxShadow: 'inset 0 1px 0 rgba(255,236,190,0.35), inset 0 -3px 0 rgba(0,0,0,0.25), 0 10px 24px rgba(0,0,0,0.45)',
            }}
          >
            <PieceToken type="lion" size={72} fill={fill} ink={inkOn(fill)} glyphScale={0.74} />
          </div>
          <h1 className="font-display text-3xl leading-tight">{headline}</h1>
          {iLost && <p className="mt-2 text-sm text-zi-text2">Ready up for a rematch, or head back to the lobby</p>}

          {isMyMatch ? (
            <>
              <button
                onClick={onReady}
                aria-pressed={iAmReady}
                className={`zi-focus mt-8 w-full h-11 rounded-lg inline-flex items-center justify-center gap-2 text-sm font-medium transition-[background-color,transform] active:scale-[0.98] ${
                  iAmReady ? 'bg-zi-raised text-zi-text hover:bg-zi-raised2' : 'bg-zi-bone text-zi-ink hover:bg-zi-text'
                }`}
              >
                {iAmReady ? <Check size={16} strokeWidth={2} /> : <RotateCcw size={16} strokeWidth={1.75} />}
                {iAmReady ? 'Ready, waiting for opponent' : 'Ready for a rematch'}
              </button>
              <div className="mt-3 flex items-center justify-center gap-4 text-xs text-zi-text2">
                <ReadyMark ready={iAmReady}>You</ReadyMark>
                <ReadyMark ready={opponentReady}>{opponentName}</ReadyMark>
              </div>
            </>
          ) : (
            <p className="mt-6 text-sm text-zi-text2">Spectator view. The players can choose to rematch.</p>
          )}
        </div>

        <div className="flex items-center justify-center gap-1 px-4 py-3 border-t border-zi-line">
          <button onClick={onDismiss} className="zi-focus h-9 px-3 rounded-lg inline-flex items-center gap-2 text-sm text-zi-text2 transition-colors hover:bg-zi-raised hover:text-zi-text">
            <Eye size={16} strokeWidth={1.75} />
            Review the board
          </button>
          <button onClick={onLeave} className="zi-focus h-9 px-3 rounded-lg inline-flex items-center gap-2 text-sm text-zi-text2 transition-colors hover:bg-zi-raised hover:text-zi-text">
            <Home size={16} strokeWidth={1.75} />
            Lobby
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

function ReadyMark({ ready, children }: { ready: boolean; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 min-w-0">
      {ready
        ? <CircleCheck size={14} strokeWidth={1.75} className="text-zi-positive shrink-0" />
        : <Circle size={14} strokeWidth={1.75} className="text-zi-text3 shrink-0" />}
      <span className="truncate max-w-[8rem]">{children}</span>
    </span>
  );
}

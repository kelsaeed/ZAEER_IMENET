'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { motion, AnimatePresence } from 'framer-motion';
import { useUser } from '@/hooks/useUser';
import { useSettings } from '@/hooks/useSettings';
import { useGameAudio } from '@/hooks/useGameAudio';
import { format } from '@/game/locales';
import { parsePuzzleSnapshot } from '@/game/puzzleTypes';
import { squareLabel } from '@/game/constants';
import TopBar from '@/components/TopBar';
import { DifficultyPips } from '@/components/Icons';
import { CHROME } from '@/game/themes';
import { ArrowLeft, ShieldCheck, Flame, Share2, Check, RotateCcw, Skull, TriangleAlert, Trophy, RotateCw, Flag, Home } from 'lucide-react';
import LoadingGlyphs from '@/components/LoadingGlyphs';
import BoardLayout from '@/components/BoardLayout';
import { ReplayControls, usePuzzleReplay, type Replay, type ReplayPly } from '@/components/PuzzleReplayer';
import { useGameLayout } from '@/hooks/useGameLayout';
import { usePuzzleSession, type TodayPuzzle } from './usePuzzleSession';
import { earnedFromPuzzle } from '@/game/achievements';
import { unlock } from '@/lib/achievements';

// Heavy chunks are only loaded once we know we have a puzzle to render.
const GameBoard = dynamic(() => import('@/components/GameBoard'), { ssr: false });
const AchievementToast = dynamic(() => import('@/components/AchievementToast'), { ssr: false });
// Only pulled in once a puzzle is solved — the celebration burst.
const Confetti = dynamic(() => import('@/components/Confetti'), { ssr: false });

type LoadState =
  | { kind: 'loading' }
  | { kind: 'no-puzzle' }
  | { kind: 'unavailable' }
  | { kind: 'ready'; puzzle: TodayPuzzle }
  | { kind: 'error'; message: string };

export interface PuzzleViewProps {
  /** Endpoint that returns a puzzle payload (today's, or one by id). */
  endpoint: string;
  /** Where the back arrow / "back to menu" link points. Defaults to home. */
  backHref?: string;
  /** True when this is an archived (past) puzzle rather than today's. Drives
   *  the share copy, the archive-solve achievement, and the not-found text. */
  isArchive?: boolean;
}

/** The full daily-puzzle experience, generic over its source so both the
 *  daily puzzle (/puzzle) and an archived one (/puzzle/[id]) render through
 *  the same component. */
export default function PuzzleView({ endpoint, backHref = '/', isArchive = false }: PuzzleViewProps) {
  const { user, profile, loading: userLoading } = useUser();
  const { isRTL, t, localeId } = useSettings();
  const [load, setLoad] = useState<LoadState>({ kind: 'loading' });

  // Fetch the puzzle on mount.
  useEffect(() => {
    let cancelled = false;
    fetch(endpoint)
      .then(async res => {
        if (cancelled) return;
        if (res.status === 404) {
          setLoad(isArchive
            ? { kind: 'error', message: t('puzzle.archive.notFound') }
            : { kind: 'no-puzzle' });
          return;
        }
        if (res.status === 503) { setLoad({ kind: 'unavailable' }); return; }
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          setLoad({ kind: 'error', message: body?.error ?? `HTTP ${res.status}` });
          return;
        }
        const data = await res.json();
        try {
          const parsed = parsePuzzleSnapshot(data.position);
          setLoad({ kind: 'ready', puzzle: { ...data, position: parsed } });
        } catch (e) {
          setLoad({ kind: 'error', message: e instanceof Error ? e.message : String(e) });
        }
      })
      .catch(e => { if (!cancelled) setLoad({ kind: 'error', message: e.message }); });
    return () => { cancelled = true; };
  }, [endpoint, isArchive, t]);

  const isAdmin = !!profile?.is_admin;

  const adminLink = isAdmin ? (
    <Link
      href="/admin/puzzles"
      className="zi-focus h-9 px-3 hidden sm:inline-flex items-center gap-2 rounded-lg text-sm text-zi-text2 hover:bg-zi-raised hover:text-zi-text transition-colors"
    >
      <ShieldCheck size={16} strokeWidth={1.75} aria-hidden />
      {t('admin.puzzles.openCta')}
    </Link>
  ) : null;

  const context = (
    <Link href={backHref} className="zi-focus inline-flex items-center gap-1 rounded-md hover:text-zi-text transition-colors">
      <ArrowLeft size={14} strokeWidth={1.75} aria-hidden className="rtl:-scale-x-100" />
      {isArchive ? t('puzzle.archive.title') : t('app.dailyPuzzle')}
    </Link>
  );
  const playing = load.kind === 'ready' && !!user;

  return (
    <main
      dir={isRTL ? 'rtl' : 'ltr'}
      className="min-h-screen w-full flex flex-col bg-zi-bg text-zi-text"
      style={{ minHeight: '100dvh' }}
    >
      {playing ? (
        <PuzzleSession
          puzzle={load.puzzle}
          locale={localeId}
          backHref={backHref}
          isArchive={isArchive}
          context={context}
          actions={adminLink}
        />
      ) : (
        <>
        <TopBar context={context} actions={adminLink} />
        <div className="flex-1 w-full flex flex-col items-center justify-center px-3 sm:px-6 pb-8">
          {load.kind === 'loading' && <LoadingGlyphs />}
          {load.kind === 'no-puzzle' && (
            <CenteredCard>
              <p>{t('puzzle.noToday')}</p>
              {isAdmin && (
                <Link href="/admin/puzzles/new" className={PRIMARY}>
                  <ShieldCheck size={16} strokeWidth={1.75} aria-hidden />
                  {t('puzzle.createToday')}
                </Link>
              )}
            </CenteredCard>
          )}
          {load.kind === 'unavailable' && <CenteredCard><p>{t('puzzle.unavailable')}</p></CenteredCard>}
          {load.kind === 'error' && <CenteredCard><p>{load.message}</p></CenteredCard>}
          {load.kind === 'ready' && !userLoading && !user && (
            <CenteredCard>
              <p>{t('puzzle.signInToPlay')}</p>
              <Link href="/login" className={PRIMARY}>{t('puzzle.signIn')}</Link>
            </CenteredCard>
          )}
        </div>
        </>
      )}
    </main>
  );
}

const PRIMARY =
  'zi-focus h-10 px-4 inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium bg-zi-bone text-zi-ink hover:bg-zi-text disabled:opacity-50 transition-colors';
const SECONDARY =
  'zi-focus h-10 px-4 inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium bg-zi-raised hover:bg-zi-raised2 disabled:opacity-50 transition-colors';
const QUIET =
  'zi-focus h-10 px-4 inline-flex items-center justify-center gap-2 rounded-lg text-sm text-zi-text2 hover:bg-zi-raised hover:text-zi-text disabled:opacity-50 transition-colors';
const noop = () => {};
const ICON16 = { size: 16, strokeWidth: 1.75, 'aria-hidden': true } as const;

// ─── Session ─────────────────────────────────────────────────────────────

interface PuzzleSessionProps {
  puzzle: TodayPuzzle;
  locale: string;
  backHref: string;
  isArchive: boolean;
  context: React.ReactNode;
  actions: React.ReactNode;
}

function PuzzleSession({ puzzle, locale, backHref, isArchive, context, actions }: PuzzleSessionProps) {
  const { theme, t } = useSettings();
  const router = useRouter();
  const sideToMove = puzzle.side_to_move;

  const {
    state, displayState, onCellClick,
    revealedLine, feedback, status, wrongCount,
    isPlayerTurn, selectedPieceId, validRotations, turnActions,
    onRotateAntTo, onEndTurn, locked,
    wrongDetail, onRetry,
    showGiveUpConfirm, setShowGiveUpConfirm, onGiveUp,
  } = usePuzzleSession(puzzle);
  const layout = useGameLayout();
  // Once the answer is out, the board walks through it.
  const replay = usePuzzleReplay(puzzle.position, revealedLine);

  // Reuse the main game's audio/haptics engine off the puzzle's engine
  // state: selecting a piece, moving, capturing, and the optimistic
  // win/lose on the solving (or refuting) move all fire the same cues as
  // a real match — and it respects the sound/haptics toggles in Settings.
  // The solver is `sideToMove`, so a winning move plays 'win' and a lost
  // lion plays 'lose'.
  useGameAudio({ state, viewerPlayer: sideToMove });

  // Confetti in the table's own materials: the solver's colour, gold, bone.
  const confettiColors = useMemo(() => ([
    sideToMove === 1 ? theme.p1Color : theme.p2Color, CHROME.gold, CHROME.bone,
  ]), [sideToMove, theme.p1Color, theme.p2Color]);

  // Unlock puzzle achievements on solve (first solve + clean/no-wrong solve,
  // plus the archive-solve badge when this is a past puzzle).
  const [newAchievements, setNewAchievements] = useState<string[]>([]);
  useEffect(() => {
    if (status !== 'solved') return;
    const fresh = unlock(earnedFromPuzzle(wrongCount, isArchive));
    if (fresh.length) setNewAchievements(fresh);
  }, [status, wrongCount, isArchive]);

  const title = locale === 'ar' && puzzle.title_ar
    ? puzzle.title_ar
    : (puzzle.title_en ?? t('puzzle.title'));
  const flavour = locale === 'ar' && puzzle.flavour_ar
    ? puzzle.flavour_ar
    : (puzzle.flavour_en ?? '');
  const turnLabel = sideToMove === 1 ? t('puzzle.yourTurnP1') : t('puzzle.yourTurnP2');

  const info = (
    <header className="rounded-xl p-5 bg-zi-surface border border-zi-line">
      <div className="flex items-center gap-2 text-xs text-zi-text3 font-mono tabular-nums">
        <span>{puzzle.puzzle_date}</span>
        <DifficultyPips n={puzzle.difficulty} />
        {puzzle.theme && <span className="font-ui truncate">{puzzle.theme}</span>}
      </div>
      <h1 className="font-display text-2xl mt-3">{title}</h1>
      <div className="text-sm text-zi-text2 mt-1">{turnLabel}</div>
      {flavour && <p className="mt-3 text-sm text-zi-text3 leading-relaxed">{flavour}</p>}
      <div className="mt-4 pt-4 border-t border-zi-line flex items-center justify-between text-sm">
        <span className="text-zi-text2 tabular-nums">{format(t('puzzle.wrongCount'), { n: wrongCount })}</span>
        <StreakChip />
      </div>
    </header>
  );

  const play = (
    <>
      {/* Ant controls: only when an ant is selected and has rotations to
          offer or has already acted and needs an explicit End turn. */}
      {isPlayerTurn && selectedPieceId && state.pieces.find(p => p.id === selectedPieceId)?.type === 'ant'
        && (validRotations.length > 0 || turnActions.movedTo || turnActions.preRotateTo) && (
        <div className="rounded-xl p-4 flex flex-col gap-3 bg-zi-surface border border-zi-line">
          {validRotations.length > 0 && (
            <>
              <span className="text-xs text-zi-text3">{t('hud.rotateTo')}</span>
              <div className="grid grid-cols-2 gap-2">
                {validRotations.map(ori => (
                  <button
                    key={ori}
                    onClick={() => onRotateAntTo(ori)}
                    disabled={locked}
                    className="zi-focus h-9 px-3 inline-flex items-center gap-2 rounded-lg text-sm bg-zi-raised hover:bg-zi-raised2 disabled:opacity-50 transition-colors"
                  >
                    <RotateCw size={14} strokeWidth={1.75} aria-hidden className="text-zi-text2" />
                    {t(`orientation.${ori}`)}
                  </button>
                ))}
              </div>
            </>
          )}
          {(turnActions.movedTo || turnActions.preRotateTo) && (
            <button onClick={onEndTurn} disabled={locked} className={PRIMARY}>
              <Check {...ICON16} />
              {t('hud.endTurn')}
            </button>
          )}
        </div>
      )}

      {/* Wrong-move panel — replaces the bottom give-up button while
          the player is staring at the defender's refutation. Retry
          rolls the board back; I quit reveals the canonical line. */}
      {status === 'wrong' && wrongDetail && !revealedLine && (
        <WrongMovePanel
          lionLost={wrongDetail.lionLost}
          onRetry={onRetry}
          onGiveUp={() => setShowGiveUpConfirm(true)}
        />
      )}

      {status === 'solved' && (
        <SolvedCard
          onMenu={() => router.push(backHref)}
          onPlayAgain={() => location.reload()}
          wrongCount={wrongCount}
          puzzleDate={puzzle.puzzle_date}
          shareHref={isArchive ? `/puzzle/${puzzle.id}` : '/puzzle'}
          isArchive={isArchive}
        />
      )}

      {/* The answer, once solved or given up: the board plays it and this
          lists it, with the buttons to step through. */}
      {revealedLine && revealedLine.length > 0 && (
        <RevealCard line={revealedLine} pieces={puzzle.position.pieces} replay={replay} />
      )}

      {status !== 'solved' && status !== 'wrong' && !revealedLine && (
        <button onClick={() => setShowGiveUpConfirm(true)} disabled={locked} className={SECONDARY}>
          <Flag {...ICON16} />
          {t('puzzle.giveUp')}
        </button>
      )}

      <Link href={backHref} className={QUIET}>
        <Home {...ICON16} />
        {t('puzzle.backToMenu')}
      </Link>
    </>
  );

  // One rail on a short screen leads with the controls, so they are in view
  // without scrolling.
  const controlsFirst = layout.cellSize < 30;
  const column = 'w-full flex flex-col gap-3';

  return (
    <>
      <BoardLayout
        layout={layout}
        context={context}
        actions={actions}
        board={
          <>
            <GameBoard
              state={replay.state ?? displayState}
              cellSize={layout.cellSize}
              onCellClick={replay.state ? noop : onCellClick}
            />
            {/* Over the board, so nothing shifts when it comes and goes. */}
            <AnimatePresence>
              {feedback && (
                <motion.div
                  key={feedback}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18 }}
                  className={`absolute top-2 left-1/2 -translate-x-1/2 z-20 rounded-lg px-3 h-9 inline-flex items-center text-sm font-medium pointer-events-none whitespace-nowrap bg-zi-surface border border-zi-lineStrong shadow-[0_8px_24px_rgba(0,0,0,0.4)] ${status === 'wrong' ? 'text-zi-negative' : 'text-zi-text'}`}
                >
                  {feedback}
                </motion.div>
              )}
            </AnimatePresence>
          </>
        }
        start={<div className={column}>{info}</div>}
        end={<div className={column}>{play}</div>}
        side={<div className={column}>{controlsFirst ? <>{play}{info}</> : <>{info}{play}</>}</div>}
        stackBelow={<div className={`${column} max-w-md mx-auto`}>{controlsFirst ? <>{play}{info}</> : <>{info}{play}</>}</div>}
      />

      <AnimatePresence>
        {showGiveUpConfirm && (
          <ConfirmDialog
            text={t('puzzle.giveUpConfirm')}
            confirmLabel={t('puzzle.showHow')}
            cancelLabel={t('puzzle.backToMenu')}
            onConfirm={onGiveUp}
            onCancel={() => setShowGiveUpConfirm(false)}
          />
        )}
      </AnimatePresence>

      {/* Solve celebration — a full-screen confetti rain behind the
          panels. pointer-events-none so it never blocks the buttons. */}
      {status === 'solved' && (
        <div className="fixed inset-0 z-30 pointer-events-none">
          <Confetti colors={confettiColors} />
        </div>
      )}

      <AchievementToast ids={newAchievements} onDone={() => setNewAchievements([])} />
    </>
  );
}

// ─── Subcomponents ───────────────────────────────────────────────────────

function CenteredCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-xl p-6 max-w-md w-full flex flex-col items-center gap-4 text-center text-sm text-zi-text2 bg-zi-surface border border-zi-line">
      {children}
    </div>
  );
}

function StreakChip() {
  const { t } = useSettings();
  const { profile } = useUser();
  const streak = profile?.puzzle_current_streak ?? 0;
  if (streak <= 0) return null;
  return (
    <span className="inline-flex items-center gap-1 text-sm text-zi-gold tabular-nums">
      <Flame size={14} strokeWidth={1.75} aria-hidden />
      {format(t('puzzle.streak'), { n: streak })}
    </span>
  );
}

function SolvedCard({
  onMenu,
  onPlayAgain,
  wrongCount,
  puzzleDate,
  shareHref,
  isArchive,
}: {
  onMenu: () => void;
  onPlayAgain: () => void;
  wrongCount: number;
  puzzleDate: string;
  shareHref: string;
  isArchive: boolean;
}) {
  const { t } = useSettings();
  const [copied, setCopied] = useState(false);

  // Share line. A clean first-try solve reads differently from a
  // hard-fought one. The URL points at the puzzle that was solved:
  // today's for the daily, or the archived puzzle's permalink.
  async function handleShare() {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'https://zaeer-imenet.vercel.app';
    const url = `${origin}${shareHref}`;
    const what = isArchive ? 'a Zaeer Imenet puzzle' : `today's Zaeer Imenet puzzle`;
    const headline = wrongCount === 0
      ? `Solved ${what} on the first try.`
      : `Solved ${what} in ${wrongCount + 1} tries.`;
    const text = `${headline} Try it: ${url}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Zaeer Imenet puzzle', text, url });
        return;
      }
    } catch {
      // User cancelled or share unavailable; fall through to copy.
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      /* clipboard blocked, silent */
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-xl p-5 bg-zi-surface border border-zi-lineStrong"
    >
      <div className="flex items-center gap-3">
        <span aria-hidden className="w-10 h-10 rounded-lg bg-zi-raised inline-flex items-center justify-center text-zi-gold">
          <Trophy size={20} strokeWidth={1.5} />
        </span>
        <div>
          <div className="text-base font-medium">{t('puzzle.solved')}</div>
          <div className="text-xs text-zi-text3 font-mono tabular-nums">{puzzleDate}</div>
        </div>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2 mt-4">
        <button onClick={handleShare} className={PRIMARY}>
          {copied ? <Check {...ICON16} /> : <Share2 {...ICON16} />}
          {copied ? t('puzzle.shareCopied') : t('puzzle.share')}
        </button>
        <button onClick={onPlayAgain} aria-label={t('puzzle.retry')} title={t('puzzle.retry')} className={`${SECONDARY} px-3`}>
          <RotateCcw {...ICON16} />
        </button>
        <button onClick={onMenu} className={`${QUIET} col-span-2`}>{t('puzzle.backToMenu')}</button>
      </div>
    </motion.div>
  );
}

/** Shown right after a wrong attacker move, with the defender's refuting
 *  reply already drawn on the board. Retry rolls the board back; Give up
 *  calls /give-up and reveals the canonical winning line. */
function WrongMovePanel({
  lionLost,
  onRetry,
  onGiveUp,
}: {
  lionLost: boolean;
  onRetry: () => void;
  onGiveUp: () => void;
}) {
  const { t } = useSettings();
  const Icon = lionLost ? Skull : TriangleAlert;
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-xl p-5 bg-zi-surface border border-zi-lineStrong"
    >
      <div className="flex items-start gap-3">
        <Icon size={20} strokeWidth={1.75} aria-hidden className="text-zi-negative shrink-0 mt-0.5" />
        <div className="text-sm font-medium">
          {lionLost ? t('puzzle.wrongLionLost') : t('puzzle.wrongRefuted')}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 mt-4">
        <button onClick={onRetry} className={PRIMARY}>
          <RotateCcw {...ICON16} />
          {t('puzzle.retry')}
        </button>
        <button onClick={onGiveUp} className={SECONDARY}>{t('puzzle.giveUp')}</button>
      </div>
    </motion.div>
  );
}

function RevealCard({ line, pieces, replay }: { line: ReplayPly[]; pieces: { id: string; type: string }[]; replay: Replay }) {
  const { t } = useSettings();
  return (
    <div className="rounded-xl p-5 bg-zi-surface border border-zi-line">
      <div className="text-sm font-medium mb-3">{t('puzzle.showingSolution')}</div>
      <div className="mb-3"><ReplayControls replay={replay} /></div>
      <ol className="flex flex-col gap-2 text-sm">
        {line.map((ply, i) => {
          const piece = pieces.find(pp => pp.id === ply.move?.pieceId);
          const what = piece ? t(`piece.${piece.type}`) : '?';
          const t2 = ply.move?.target;
          const attacker = ply.side === 'attacker';
          return (
            <li key={i} className={`flex items-center gap-3 ${attacker ? 'text-zi-text' : 'text-zi-text3'}`}>
              <span className="w-5 font-mono text-xs text-zi-text3 tabular-nums">{i + 1}</span>
              <span aria-hidden className={`w-1.5 h-1.5 rounded-full ${attacker ? 'bg-zi-gold' : 'bg-zi-text3'}`} />
              <span>{what}</span>
              <span className="font-mono text-xs tabular-nums ms-auto">{t2 ? squareLabel(t2.row, t2.col) : '?'}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function ConfirmDialog({
  text, confirmLabel, cancelLabel, onConfirm, onCancel,
}: {
  text: string; confirmLabel: string; cancelLabel: string;
  onConfirm: () => void; onCancel: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-40 flex items-center justify-center px-4"
      style={{ background: 'rgba(10,9,8,0.7)' }}
      onClick={onCancel}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        onClick={e => e.stopPropagation()}
        className="rounded-2xl p-6 max-w-sm w-full bg-zi-surface border border-zi-lineStrong shadow-[0_24px_64px_rgba(0,0,0,0.6)]"
      >
        <p className="text-sm text-zi-text leading-relaxed">{text}</p>
        <div className="grid grid-cols-2 gap-2 mt-6">
          <button onClick={onCancel} className={SECONDARY}>{cancelLabel}</button>
          <button onClick={onConfirm} className={PRIMARY} autoFocus>{confirmLabel}</button>
        </div>
      </motion.div>
    </motion.div>
  );
}

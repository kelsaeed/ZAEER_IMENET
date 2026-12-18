'use client';
import { BOARD_SPAN_CELLS } from '@/game/constants';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useResponsiveCellSize } from '@/hooks/useResponsiveCellSize';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { motion } from 'framer-motion';
import { useSettings } from '@/hooks/useSettings';
import { applyMove, applyEndTurn, getValidMoves } from '@/game/logic';
import type { GameState, Orientation } from '@/game/types';
import { TUTORIAL_STEPS, tutorialState } from '@/game/tutorial';
import TopBar from '@/components/TopBar';
import { ArrowRight, RotateCcw, Check, Crown } from 'lucide-react';

// Heavy chunks — defer them so the first paint (the kill-cycle wheel)
// is light and the page opens smoothly. They're prefetched the moment
// the wheel mounts (see the effect below) so the first lesson is ready.
const GameBoard = dynamic(() => import('@/components/GameBoard'), { ssr: false, loading: () => <div /> });
const KillCycleWheel = dynamic(() => import('@/components/KillCycleWheel'), { ssr: false, loading: () => <div /> });
const TutorialTourScene = dynamic(() => import('@/components/TutorialTourScene'), { ssr: false, loading: () => <div /> });

type Phase =
  | { kind: 'wheel' }
  | { kind: 'lesson'; index: number; state: GameState; done: boolean }
  | { kind: 'end' };

/** Callout steps (the opening UI tour) have nothing to "complete" — the
 *  Next button is available immediately and the body keeps showing the
 *  legend rather than flipping to a done message. */
function initialDone(index: number): boolean {
  return TUTORIAL_STEPS[index].kind === 'callout';
}

/** Interactive tutorial. First the kill-cycle wheel, then a
 *  non-interactive UI tour, then guided board lessons. The board is
 *  sized exactly like the real game (big, viewport-driven) with the
 *  instruction + controls living in a side panel on desktop and
 *  stacked on mobile — same shape as a live match. */
export default function TutorialPage() {
  const router = useRouter();
  const { isRTL, t } = useSettings();
  const [phase, setPhase] = useState<Phase>({ kind: 'wheel' });
  const [shake, setShake] = useState(0);
  // Responsive board sizing — reserves room for the lesson side panel on lg
  // and the stacked panel on mobile. layout:true measures before paint.
  const cellSize = useResponsiveCellSize((vw, vh) => {
    const sideBySide = vw >= 1024;
    const padX = vw < 380 ? 6 : vw < 640 ? 12 : 16;
    // Side panel (instruction card + controls + Next) reserve on lg.
    const sideReserve = sideBySide
      ? Math.max(208, Math.min(360, Math.floor(vw * 0.18)))
      : 0;
    const flexGap = sideBySide ? 20 : 0;
    const widthBudget = vw - padX * 2 - sideReserve - flexGap;
    const maxFromW = Math.floor(widthBudget / BOARD_SPAN_CELLS);
    // Vertical reserve: lg keeps the corners fixed so only the top bar needs
    // clearing; mobile must leave room for the stacked panel.
    const padY = sideBySide ? 84 : 260;
    const maxFromH = Math.floor((vh - padY) / BOARD_SPAN_CELLS);
    const minCell = vw < 360 ? 14 : 16;
    const maxCell = sideBySide
      ? (vw >= 1600 ? 96 : vw >= 1280 ? 84 : 64)
      : 52;
    return Math.max(minCell, Math.min(maxCell, maxFromW, maxFromH));
  }, { initial: 40, layout: true });

  // Mark tutorial-seen so the home-page first-load toast doesn't keep
  // pestering returning users. Also warm the heavy chunks now so moving
  // off the wheel into the first lesson is instant.
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try { window.localStorage.setItem('zaeer.tutorialSeen', '1'); } catch { /* ignore */ }
    }
    void import('@/components/GameBoard');
    void import('@/components/GameHUD');
    void import('@/components/TutorialTourScene');
  }, []);

  function startLessons() {
    setPhase({ kind: 'lesson', index: 0, state: tutorialState(TUTORIAL_STEPS[0].pieces), done: initialDone(0) });
  }

  function advance() {
    if (phase.kind !== 'lesson') return;
    const next = phase.index + 1;
    if (next >= TUTORIAL_STEPS.length) {
      setPhase({ kind: 'end' });
      return;
    }
    setPhase({
      kind: 'lesson',
      index: next,
      state: tutorialState(TUTORIAL_STEPS[next].pieces),
      done: initialDone(next),
    });
  }

  function skipAll() {
    setPhase({ kind: 'end' });
  }

  // Reset the current step to its starting position — wipes any move /
  // rotation the player made (and any wrong-move shake) so they can take
  // the lesson again from scratch without leaving the tutorial.
  function resetStep() {
    if (phase.kind !== 'lesson') return;
    const i = phase.index;
    setShake(0);
    setPhase({
      kind: 'lesson',
      index: i,
      state: tutorialState(TUTORIAL_STEPS[i].pieces),
      done: initialDone(i),
    });
  }

  // ── Locked click handler ─────────────────────────────────────────
  function handleCellClick(row: number, col: number) {
    if (phase.kind !== 'lesson' || phase.done) return;
    const step = TUTORIAL_STEPS[phase.index];
    if (step.kind === 'callout') return;
    const s = phase.state;

    if (!s.selectedPieceId) {
      if (!step.selectFrom || row !== step.selectFrom.row || col !== step.selectFrom.col) {
        setShake(n => n + 1);
        return;
      }
      const myPiece = s.pieces.find(p => p.row === row && p.col === col && p.player === s.currentPlayer);
      if (!myPiece) { setShake(n => n + 1); return; }
      const { moves, canRotate, validRotations } = getValidMoves(myPiece, s.pieces);
      const limited = step.moveTo
        ? moves.filter(m => m.row === step.moveTo!.row && m.col === step.moveTo!.col)
        : [];
      setPhase({
        ...phase,
        state: {
          ...s,
          selectedPieceId: myPiece.id,
          validMoves: limited,
          canRotate,
          validRotations,
        },
      });
      return;
    }

    if (!step.moveTo || row !== step.moveTo.row || col !== step.moveTo.col) {
      if (step.selectFrom && row === step.selectFrom.row && col === step.selectFrom.col) return;
      setShake(n => n + 1);
      return;
    }

    const next = applyMove(s, s.selectedPieceId, row, col);
    const done = step.endTurnCompletes ? false : !!step.isComplete?.(next);
    setPhase({ ...phase, state: next, done });
  }

  // Rotate the selected ant — mirrors useGame.rotateAntTo.
  function handleRotate(ori: Orientation) {
    if (phase.kind !== 'lesson' || phase.done) return;
    const step = TUTORIAL_STEPS[phase.index];
    const s = phase.state;
    if (!s.selectedPieceId) return;
    const p = s.pieces.find(x => x.id === s.selectedPieceId);
    if (!p || p.type !== 'ant' || !s.validRotations.includes(ori)) return;

    const newPieces = s.pieces.map(x => (x.id === p.id ? { ...x, orientation: ori } : x));
    const updated = { ...p, orientation: ori };
    const { moves, canRotate, validRotations } = getValidMoves(updated, newPieces);
    const limited = (!s.antMovedThisTurn && step.moveTo)
      ? moves.filter(m => m.row === step.moveTo!.row && m.col === step.moveTo!.col)
      : [];
    const ns: GameState = {
      ...s,
      pieces: newPieces,
      validMoves: s.antMovedThisTurn ? [] : limited,
      canRotate,
      validRotations,
      antHasRotated: true,
      antOriginalOrientation: s.antOriginalOrientation ?? p.orientation,
    };
    const done = step.endTurnCompletes ? false : !!step.isComplete?.(ns);
    setPhase({ ...phase, state: ns, done });
  }

  function handleEndTurn() {
    if (phase.kind !== 'lesson' || phase.done) return;
    const step = TUTORIAL_STEPS[phase.index];
    const s = phase.state;
    if (!s.selectedPieceId) return;
    const p = s.pieces.find(x => x.id === s.selectedPieceId);
    if (!p || p.type !== 'ant') return;
    if (!s.antMovedThisTurn && !s.antHasRotated) return;
    const next = applyEndTurn(s);
    const done = step.isComplete ? step.isComplete(next) : true;
    setPhase({ ...phase, state: next, done });
  }

  // ── Derived lesson view-model ─────────────────────────────────────
  const step = phase.kind === 'lesson' ? TUTORIAL_STEPS[phase.index] : null;
  const isCallout = step?.kind === 'callout';
  const lessonState = phase.kind === 'lesson' ? phase.state : null;
  const selectedPiece = lessonState?.selectedPieceId
    ? lessonState.pieces.find(p => p.id === lessonState.selectedPieceId)
    : null;
  const antSelected = selectedPiece?.type === 'ant';
  const canRotateNow = !!(
    phase.kind === 'lesson' && !phase.done && antSelected &&
    lessonState && lessonState.validRotations.length > 0
  );
  const preconditionMet = !!(
    step && lessonState && (step.isComplete ? step.isComplete(lessonState) : true)
  );
  const canEndTurn = !!(
    phase.kind === 'lesson' && !phase.done && antSelected && lessonState &&
    (lessonState.antMovedThisTurn || lessonState.antHasRotated) && preconditionMet
  );

  const skipButton = phase.kind !== 'end' ? (
    <button
      type="button"
      onClick={skipAll}
      className="zi-focus h-9 px-3 rounded-lg text-sm text-zi-text2 hover:bg-zi-raised hover:text-zi-text transition-colors"
    >
      {t('tutorial.skipAll')}
    </button>
  ) : null;

  // ── Render ───────────────────────────────────────────────────────
  return (
    <main
      dir={isRTL ? 'rtl' : 'ltr'}
      className="min-h-screen w-full max-w-full flex flex-col items-center px-2 sm:px-3 pb-4 overflow-x-hidden overflow-y-auto box-border bg-zi-bg text-zi-text"
      style={{ minHeight: '100dvh' }}
    >
      <TopBar context={t('tutorial.button')} actions={skipButton} className="-mx-2 sm:-mx-3 w-[calc(100%+1rem)] sm:w-[calc(100%+1.5rem)]" />

      {/* WHEEL phase */}
      {phase.kind === 'wheel' && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-2xl flex flex-col items-center gap-4 mt-4"
        >
          <h1 className="font-display text-3xl sm:text-4xl text-center">
            {t('tutorial.wheelTitle')}
          </h1>
          <p className="text-sm text-zi-text2 text-center max-w-md">{t('tutorial.wheelBody')}</p>
          <KillCycleWheel />
          <button
            type="button"
            onClick={startLessons}
            className="zi-focus h-11 px-6 inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium bg-zi-bone text-zi-ink hover:bg-zi-text active:scale-[0.98] transition-[background-color,transform]"
          >
            {t('tutorial.wheelGotIt')}
            <ArrowRight size={16} strokeWidth={1.75} aria-hidden className="rtl:-scale-x-100" />
          </button>
        </motion.div>
      )}

      {/* LESSON phase */}
      {phase.kind === 'lesson' && step && (
        step.tour ? (
          // UI tour: a slim instruction banner above the faux full-game
          // scene (board + real HUD), which fills the width itself.
          <div className="w-full flex flex-col items-center gap-3">
            <motion.div
              key={`tour-${phase.index}-${shake}`}
              className="w-full max-w-4xl rounded-xl px-5 py-4 bg-zi-surface border border-zi-line"
            >
              <div className="text-base sm:text-lg font-medium">
                {t(step.titleKey)}
              </div>
              <div className="text-sm text-zi-text2 mt-1 whitespace-pre-line text-start">
                {t(step.bodyKey)}
              </div>
            </motion.div>
            <TutorialTourScene baseState={phase.state} cellSize={cellSize} />
            <NavRow
              index={phase.index}
              total={TUTORIAL_STEPS.length}
              showNext
              onSkip={advance}
              onNext={advance}
              onRetry={resetStep}
              t={t}
            />
          </div>
        ) : (
          // Move/ant lesson: BIG board beside a side panel, exactly like a
          // live match. Stacks on mobile (instruction first, then board).
          <div className="w-full flex flex-col lg:flex-row items-center lg:items-start justify-center gap-3 lg:gap-5">
            <div className="flex flex-col items-center order-2 lg:order-1 lg:shrink-0">
              <GameBoard
                state={phase.state}
                cellSize={cellSize}
                onCellClick={handleCellClick}
                tutorialHighlight={
                  phase.done || phase.state.selectedPieceId
                    ? null
                    : step.selectFrom ?? null
                }
                extraHighlights={step.highlights}
              />
            </div>

            <div className="w-full max-w-md lg:w-[clamp(13rem,18vw,22.5rem)] order-1 lg:order-2 flex flex-col gap-3">
              <motion.div
                key={`step-${phase.index}-${shake}`}
                initial={{ x: 0 }}
                animate={shake > 0 ? { x: [-6, 6, -4, 4, 0] } : { x: 0 }}
                transition={{ duration: 0.32 }}
                className="rounded-xl px-5 py-4 bg-zi-surface border border-zi-line"
              >
                <div className="text-base sm:text-lg font-medium">
                  {t(step.titleKey)}
                </div>
                <div className="text-sm text-zi-text2 mt-2 whitespace-pre-line leading-relaxed">
                  {phase.done && !isCallout ? t(step.doneKey) : t(step.bodyKey)}
                </div>
              </motion.div>

              {(canRotateNow || canEndTurn) && (
                <div
                  className="rounded-xl px-5 py-4 flex flex-col gap-3 bg-zi-surface border border-zi-line"
                >
                  {canRotateNow && (
                    <>
                      <div className="text-xs text-zi-text3">{t('hud.rotateTo')}</div>
                      <div className="flex flex-wrap gap-2">
                        {lessonState!.validRotations.map(ori => (
                          <button
                            key={ori}
                            type="button"
                            onClick={() => handleRotate(ori)}
                            className="zi-focus h-9 px-3 rounded-lg text-sm bg-zi-raised hover:bg-zi-raised2 transition-colors"
                          >
                            {t(`orientation.${ori}`)}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                  {canEndTurn && (
                    <motion.button
                      type="button"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      onClick={handleEndTurn}
                      className="zi-focus h-10 px-4 inline-flex items-center gap-2 rounded-lg text-sm font-medium self-start bg-zi-bone text-zi-ink hover:bg-zi-text transition-colors"
                    >
                      <Check size={16} strokeWidth={1.75} aria-hidden />
                      {t('hud.endTurn')}
                    </motion.button>
                  )}
                </div>
              )}

              <NavRow
                index={phase.index}
                total={TUTORIAL_STEPS.length}
                showNext={phase.done || !!isCallout}
                onSkip={advance}
                onNext={advance}
                onRetry={resetStep}
                t={t}
              />
            </div>
          </div>
        )
      )}

      {/* END phase */}
      {phase.kind === 'end' && (
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md flex flex-col items-center gap-4 mt-10"
        >
          <div aria-hidden className="w-16 h-16 rounded-2xl bg-zi-raised border border-zi-line inline-flex items-center justify-center text-zi-gold">
            <Crown size={28} strokeWidth={1.5} />
          </div>
          <h1 className="font-display text-3xl text-center">
            {t('tutorial.endTitle')}
          </h1>
          <p className="text-sm text-zi-text2 text-center">{t('tutorial.endBody')}</p>
          <button
            type="button"
            onClick={() => router.push('/?ai=easy')}
            className="zi-focus h-11 px-6 inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium bg-zi-bone text-zi-ink hover:bg-zi-text active:scale-[0.98] transition-[background-color,transform] w-full"
          >
            {t('tutorial.endTryAi')}
          </button>
          <Link href="/" className="zi-focus h-10 px-4 inline-flex items-center rounded-lg text-sm text-zi-text2 hover:bg-zi-raised hover:text-zi-text transition-colors">
            {t('tutorial.endHome')}
          </Link>
        </motion.div>
      )}
    </main>
  );
}

/** Step counter + Skip + (when ready) Next. Shared by the tour banner
 *  and the lesson side panel so the controls stay identical. */
function NavRow({
  index, total, showNext, onSkip, onNext, onRetry, t,
}: {
  index: number;
  total: number;
  showNext: boolean;
  onSkip: () => void;
  onNext: () => void;
  onRetry: () => void;
  t: ReturnType<typeof useSettings>['t'];
}) {
  return (
    <div className="flex items-center gap-3 flex-wrap">
      <span className="text-xs font-mono tabular-nums text-zi-text3">
        {t('tutorial.stepCounter')
          .replace('{n}', String(index + 1))
          .replace('{total}', String(total))}
      </span>
      <button
        type="button"
        onClick={onRetry}
        className="zi-focus h-9 px-3 inline-flex items-center gap-2 rounded-lg text-sm text-zi-text2 hover:bg-zi-raised hover:text-zi-text transition-colors"
      >
        <RotateCcw size={14} strokeWidth={1.75} aria-hidden />
        {t('tutorial.retry')}
      </button>
      <button
        type="button"
        onClick={onSkip}
        className="zi-focus h-9 px-3 rounded-lg text-sm text-zi-text2 hover:bg-zi-raised hover:text-zi-text transition-colors"
      >
        {t('tutorial.skip')}
      </button>
      {showNext && (
        <motion.button
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          onClick={onNext}
          className="zi-focus h-10 px-4 ms-auto inline-flex items-center gap-2 rounded-lg text-sm font-medium bg-zi-bone text-zi-ink hover:bg-zi-text transition-colors"
        >
          {t('tutorial.next')}
          <ArrowRight size={16} strokeWidth={1.75} aria-hidden className="rtl:-scale-x-100" />
        </motion.button>
      )}
    </div>
  );
}

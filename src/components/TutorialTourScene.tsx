'use client';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { GameState } from '@/game/types';
import { getValidMoves } from '@/game/logic';
import GameBoard from './GameBoard';
import GameHUD from './GameHUD';

/** Where each HUD badge measured out to, in pixels relative to the
 *  side-panel wrapper. Empty until the first measure lands. */
type HudPos = Partial<Record<'turn' | 'history' | 'killcycle', { top: number; left: number }>>;

/** The sample position as the real match screen would show it: the player's
 *  ant in hand and already moved, so the rotation and End turn controls are
 *  there to point at. */
function tourStateOf(baseState: GameState): GameState {
  const ant = baseState.pieces.find(p => p.type === 'ant' && p.player === 1);
  if (!ant) return baseState;
  const { validRotations } = getValidMoves(ant, baseState.pieces);
  return {
    ...baseState,
    selectedPieceId: ant.id,
    validRotations,
    canRotate: validRotations.length > 0,
    antMovedThisTurn: true,
    lastAction: { key: 'tutorial.tour.sampleAction' },
  };
}

// 1 the board itself (top-left cell), 2 your lion (bottom-centre), 3 a south
// barrier cell, 4 the throne: all real cells, so the chip lands exactly on
// what the legend describes.
const BOARD_BADGES = [
  { n: 1, row: 0, col: 0 },
  { n: 2, row: 15, col: 7 },
  { n: 3, row: 9, col: 6 },
  { n: 4, row: 7, col: 8 },
];

const noop = () => {};

/* The opening tour shows the real GameBoard and the real GameHUD, inert, so
 * it can never drift from the real UI, with numbered badges on each region.
 * The legend for the numbers is `tutorial.tour.body`. Board badges ride on
 * their exact cells; panel badges are measured off the real cards (tagged
 * with data-tour-id), so they sit right however the panel reflows. */

export function TourBoard({ baseState, cellSize }: { baseState: GameState; cellSize: number }) {
  const state = useMemo(() => tourStateOf(baseState), [baseState]);
  return (
    <div className="pointer-events-none">
      <GameBoard state={state} cellSize={cellSize} onCellClick={noop} tourBadges={BOARD_BADGES} />
    </div>
  );
}

export function TourPanel({ baseState, width }: { baseState: GameState; width?: number }) {
  const tourState = useMemo(() => tourStateOf(baseState), [baseState]);

  // Side-panel badges are measured off the live HUD after it renders.
  const panelRef = useRef<HTMLDivElement>(null);
  const [hud, setHud] = useState<HudPos>({});

  useLayoutEffect(() => {
    const wrap = panelRef.current;
    if (!wrap) return;

    function measure() {
      const w = panelRef.current;
      if (!w) return;
      const base = w.getBoundingClientRect();
      const at = (id: string): DOMRect | null => {
        const el = w.querySelector<HTMLElement>(`[data-tour-id="${id}"]`);
        return el ? el.getBoundingClientRect() : null;
      };
      const turn = at('turn');
      const history = at('history');
      const killcycle = at('killcycle');
      setHud({
        // Top-right corner of the turn / history cards (the chip hugs
        // the corner, sticking slightly out like the side-panel ⑤).
        ...(turn && { turn: { top: turn.top - base.top - 8, left: turn.right - base.left - 14 } }),
        ...(history && { history: { top: history.top - base.top - 8, left: history.right - base.left - 14 } }),
        // Top-left corner of the kill-cycle legend.
        ...(killcycle && { killcycle: { top: killcycle.top - base.top - 8, left: killcycle.left - base.left - 8 } }),
      });
    }

    // Measure now, again after the HUD's entrance animation settles, and
    // on every reflow. ResizeObserver misses transform-only animations
    // (the turn card slides in via translate), hence the timed retries.
    measure();
    const t1 = window.setTimeout(measure, 120);
    const t2 = window.setTimeout(measure, 460);
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      ro.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, [tourState, width]);

  // Numbered badge — a small circular chip positioned by the caller.
  const Badge = ({ n, style }: { n: number; style: React.CSSProperties }) => (
    <div
      aria-hidden
      className="absolute z-20 w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono font-medium pointer-events-none bg-zi-gold text-zi-ink shadow-[0_1px_3px_rgba(0,0,0,0.5)]"
      style={style}
    >
      {n}
    </div>
  );

  return (
    // Room at the edges for the badges that hang off the cards' corners.
    <div ref={panelRef} className="relative pointer-events-none px-2 pt-2">
      <GameHUD
        state={tourState}
        width={width}
        reviewing={false}
        historyIndex={null}
        historyLength={8}
        onMainMenu={noop}
        onRestartMatch={noop}
        onRotateTo={noop}
        onEndTurn={noop}
        onSwitchToShieldedPiece={noop}
        onSwitchToShieldingButterfly={noop}
        onHistoryBack={noop}
        onHistoryForward={noop}
        onHistoryToLive={noop}
        onHistoryJumpTo={noop}
      />
      {/* ⑤ side panel header: turn / last action / selected-piece controls */}
      {hud.turn && <Badge n={5} style={{ top: hud.turn.top, left: hud.turn.left }} />}
      {/* ⑦ history review (restart / main-menu sit just below it) */}
      {hud.history && <Badge n={7} style={{ top: hud.history.top, left: hud.history.left }} />}
      {/* ⑥ kill-cycle reminder legend */}
      {hud.killcycle && <Badge n={6} style={{ top: hud.killcycle.top, left: hud.killcycle.left }} />}
    </div>
  );
}

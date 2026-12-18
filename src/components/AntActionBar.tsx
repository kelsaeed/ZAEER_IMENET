'use client';
import { Check, X } from 'lucide-react';
import { ORIENTATION_ORDER } from '@/game/constants';
import type { GameState, Orientation } from '@/game/types';
import { useSettings } from '@/hooks/useSettings';

// On phones the HUD sits under the board, so turning and confirming an
// ant meant scrolling down after every ant move. This small see-through
// bar floats at the bottom of the screen instead, below the board: the
// four directions (drawn as the line the ant would lie on), cancel and
// end turn. Turning is live, so the ant on the board shows the choice.

const ANGLE: Record<Orientation, number> = { horizontal: 0, vertical: 90, diagonal: 45, antidiagonal: -45 };

export default function AntActionBar({
  state, onRotateTo, onEndTurn, onCancel,
}: {
  state: GameState;
  onRotateTo: (o: Orientation) => void;
  onEndTurn: () => void;
  onCancel: () => void;
}) {
  const { t } = useSettings();
  const ant = state.selectedPieceId ? state.pieces.find(p => p.id === state.selectedPieceId) : null;
  if (!ant || ant.type !== 'ant' || state.phase !== 'playing') return null;
  const canEnd = state.antMovedThisTurn || state.antHasRotated;
  const canCancel = !state.antAttackedThisTurn;

  const btn = 'zi-focus h-11 w-11 shrink-0 rounded-xl inline-flex items-center justify-center transition-[background-color,transform,opacity] active:scale-95';
  return (
    <div
      className="fixed inset-x-0 z-40 flex justify-center pointer-events-none px-3"
      style={{ bottom: 'max(12px, env(safe-area-inset-bottom))' }}
    >
      <div
        role="toolbar"
        aria-label={t('hud.rotateTo')}
        className="pointer-events-auto flex items-center gap-1 p-1.5 rounded-2xl border border-zi-lineStrong zi-fade-in"
        style={{
          background: 'color-mix(in srgb, var(--zi-surface) 70%, transparent)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          boxShadow: '0 10px 28px rgba(0,0,0,0.45)',
        }}
      >
        {canCancel && (
          <button type="button" onClick={onCancel} aria-label={t('hud.cancelAnt')} title={t('hud.cancelAnt')} className={`${btn} text-zi-text2 hover:bg-zi-raised`}>
            <X size={20} strokeWidth={2} />
          </button>
        )}
        <span aria-hidden className="w-px h-7 mx-0.5 bg-zi-line" />
        {ORIENTATION_ORDER.map(o => {
          const current = ant.orientation === o;
          const allowed = state.validRotations.includes(o);
          return (
            <button
              key={o}
              type="button"
              disabled={!allowed}
              aria-pressed={current}
              aria-label={t(`orientation.${o}`)}
              title={t(`orientation.${o}`)}
              onClick={() => onRotateTo(o)}
              className={`${btn} ${current ? 'bg-zi-raised2 text-zi-gold' : allowed ? 'text-zi-text hover:bg-zi-raised' : 'text-zi-text3 opacity-35'}`}
            >
              <svg viewBox="0 0 24 24" width={22} height={22} aria-hidden style={{ transform: `rotate(${ANGLE[o]}deg)` }}>
                <circle cx="4" cy="12" r="2.6" fill="currentColor" />
                <circle cx="12" cy="12" r="3.4" fill="currentColor" />
                <circle cx="20" cy="12" r="2.6" fill="currentColor" />
                <path d="M4 12H20" stroke="currentColor" strokeWidth="1.6" />
              </svg>
            </button>
          );
        })}
        <span aria-hidden className="w-px h-7 mx-0.5 bg-zi-line" />
        <button
          type="button"
          onClick={onEndTurn}
          disabled={!canEnd}
          aria-label={t('hud.endTurn')}
          title={t('hud.endTurn')}
          className={`${btn} ${canEnd ? 'bg-zi-bone text-zi-ink hover:bg-zi-text' : 'bg-zi-raised text-zi-text3 opacity-50'}`}
        >
          <Check size={20} strokeWidth={2.25} />
        </button>
      </div>
    </div>
  );
}

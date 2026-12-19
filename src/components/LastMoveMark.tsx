'use client';
import { useMemo } from 'react';
import type { GameState, Position } from '@/game/types';
import { lastMove } from '@/game/lastMove';
import { BOARD_SIZE } from '@/game/constants';
import { luminance } from '@/game/themes';
import { usePlayerThemes } from '@/hooks/usePlayerThemes';

interface Props {
  state: GameState;
  cellSize: number;
  flip: boolean;
}

/** Shows what the last turn did, under the pieces and in the mover's own
 *  colour: a ring on the square it left, a line across, a frame where it
 *  stands, and corner marks on anything it hit from next door. */
export default function LastMoveMark({ state, cellSize, flip }: Props) {
  const themes = usePlayerThemes();
  const { history, pieces } = state;
  const move = useMemo(() => lastMove({ history, pieces }), [history, pieces]);
  if (!move) return null;

  const color = move.player === 1 ? themes.p1.p1Color : themes.p2.p2Color;
  // The piece is this colour too, so its square goes deep (or pale, for a
  // dark side) and the piece stands out on it.
  const ground = `color-mix(in srgb, ${color} 24%, ${(luminance(color) ?? 1) > 0.08 ? '#101010' : '#ffffff'})`;
  // Drawn in squares: one unit is one cell.
  const at = (p: Position) => (flip
    ? { x: BOARD_SIZE - 1 - p.col, y: BOARD_SIZE - 1 - p.row }
    : { x: p.col, y: p.row });
  const key = (p: Position) => `${p.row}-${p.col}`;
  // Every stroke sits on a dark edge, so it reads on white squares too.
  const strokes = [
    { stroke: 'rgba(0,0,0,0.6)', extra: 0.07 },
    { stroke: color, extra: 0 },
  ];
  const size = cellSize * BOARD_SIZE;

  return (
    <svg
      // A new move fades in again.
      key={state.turn}
      aria-hidden
      data-last-move={move.to.map(key).join(' ')}
      className="absolute inset-0 pointer-events-none zi-fade-in"
      width={size}
      height={size}
      viewBox={`0 0 ${BOARD_SIZE} ${BOARD_SIZE}`}
      style={{ zIndex: 4 }}
    >
      {/* Quieter while choosing a move, so the legal squares lead. */}
      <g opacity={state.selectedPieceId ? 0.45 : 1} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {move.from.map(p => <rect key={key(p)} {...at(p)} width={1} height={1} fill={color} opacity={0.3} />)}
        {move.to.map(p => <rect key={key(p)} {...at(p)} width={1} height={1} fill={ground} />)}
        {strokes.map(({ stroke, extra }) => (
          <g key={stroke} stroke={stroke}>
            {move.path && (() => {
              const a = at(move.path.from), b = at(move.path.to);
              const len = Math.hypot(b.x - a.x, b.y - a.y);
              // Start at the ring's edge instead of its middle.
              const sx = a.x + 0.5 + ((b.x - a.x) / len) * 0.2, sy = a.y + 0.5 + ((b.y - a.y) / len) * 0.2;
              return (
                <>
                  <circle cx={a.x + 0.5} cy={a.y + 0.5} r={0.2} strokeWidth={0.08 + extra} />
                  <line x1={sx} y1={sy} x2={b.x + 0.5} y2={b.y + 0.5} strokeWidth={0.08 + extra} />
                </>
              );
            })()}
            {move.to.map(p => {
              const { x, y } = at(p);
              return <rect key={key(p)} x={x + 0.07} y={y + 0.07} width={0.86} height={0.86} rx={0.08} strokeWidth={0.11 + extra} />;
            })}
            {move.hit.map(p => {
              const { x, y } = at(p);
              return (
                <path
                  key={key(p)}
                  transform={`translate(${x} ${y})`}
                  d="M0.08 0.32V0.08H0.32M0.68 0.08H0.92V0.32M0.92 0.68V0.92H0.68M0.32 0.92H0.08V0.68"
                  strokeWidth={0.07 + extra}
                />
              );
            })}
          </g>
        ))}
      </g>
    </svg>
  );
}

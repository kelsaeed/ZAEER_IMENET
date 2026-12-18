'use client';
import { memo } from 'react';
import { GamePiece, BounceEffect } from '@/game/types';
import { isThrone, isBarrier } from '@/game/constants';
import { getAntCells } from '@/game/logic';
import { pickMainPiece, pickOverlayPiece } from '@/game/boardLayout';
import { useSettings } from '@/hooks/useSettings';
import { usePlayerThemes, themeForRow } from '@/hooks/usePlayerThemes';
import { bumpCellRender } from './boardRenderCount';
import PieceDisplay from './PieceDisplay';

interface Props {
  row: number;
  col: number;
  /** Pieces occupying THIS cell (centre for non-ants; centre + wings for
   *  ants), precomputed and memoized by GameBoard. A stable reference across
   *  unrelated state changes is what lets React.memo skip this cell. */
  piecesHere: readonly GamePiece[];
  /** Whether this cell's main piece is the selected one. */
  isSelected: boolean;
  /** Whether this cell is a legal move/attack target this turn. */
  isValidMove: boolean;
  bounceEffect?: BounceEffect;
  cellSize: number;
  /** Board drawn rotated 180° (online player 2). Only used to point the
   *  ant's body art the right way on screen. */
  flip?: boolean;
}

// Taps are not handled here: GameBoard owns one pointer handler for the
// whole grid so it can snap a near-miss to the cell the player meant
// (see game/targeting.ts).

const angleOf = (dr: number, dc: number) => Math.round((Math.atan2(dr, dc) * 180) / Math.PI);

function BoardCellImpl({
  row, col, piecesHere, isSelected, isValidMove, bounceEffect, cellSize, flip = false,
}: Props) {
  bumpCellRender(); // dev-only render tally (no-op unless zaeer.perf is set)
  const { theme: viewerTheme } = useSettings();
  const playerThemes = usePlayerThemes();
  // Cell colours come from the theme of the player whose half this is.
  const territoryTheme = themeForRow(playerThemes, row);
  const throne = isThrone(row, col);
  const barrier = isBarrier(row, col);
  const isEven = (row + col) % 2 === 0;

  const mainPiece = pickMainPiece(piecesHere);
  const overlayPiece = pickOverlayPiece(piecesHere);
  const isAntCenter = mainPiece?.type === 'ant' && mainPiece.row === row && mainPiece.col === col;
  const antCells = mainPiece?.type === 'ant' && mainPiece.orientation
    ? getAntCells(mainPiece.row, mainPiece.col, mainPiece.orientation)
    : null;
  const isAntWing = !isAntCenter && !!antCells?.some(
    c => c.row === row && c.col === col && !(c.row === mainPiece!.row && c.col === mainPiece!.col),
  );

  // On-screen direction from this cell to another. Flipped boards draw
  // rows and columns reversed, so the vector turns around.
  const screenAngle = (toRow: number, toCol: number) => {
    const s = flip ? -1 : 1;
    return angleOf((toRow - row) * s, (toCol - col) * s);
  };
  const wingAngle = isAntWing && mainPiece ? screenAngle(mainPiece.row, mainPiece.col) : undefined;
  const connectors = isAntCenter && antCells
    ? antCells.filter(c => c.row !== row || c.col !== col).map(c => screenAngle(c.row, c.col))
    : undefined;

  const base = throne
    ? territoryTheme.throneBg
    : barrier
      ? territoryTheme.barrierBg
      : isEven ? territoryTheme.cellLight : territoryTheme.cellDark;

  // A single-hue tone shift gives each square a little depth, like a
  // lightly worn stone tile. No cross-hue gradients.
  let background = `linear-gradient(180deg, color-mix(in srgb, white 5%, ${base}) 0%, ${base} 55%, color-mix(in srgb, black 7%, ${base}) 100%)`;
  if (barrier) {
    background = `repeating-linear-gradient(135deg, rgba(255,255,255,0.055) 0 1.5px, transparent 1.5px 6px), ${base}`;
  } else if (throne) {
    background = `linear-gradient(180deg, color-mix(in srgb, white 12%, ${base}), color-mix(in srgb, black 10%, ${base}))`;
  }

  const hasTarget = isValidMove && piecesHere.length > 0;

  return (
    <div
      className="relative flex items-center justify-center select-none"
      style={{
        width: cellSize,
        height: cellSize,
        minWidth: cellSize,
        minHeight: cellSize,
        background,
        boxShadow: throne
          ? undefined
          : barrier
            ? `inset 0 0 0 1px ${territoryTheme.barrierBorder}`
            : 'inset 0 0 0 0.5px rgba(0,0,0,0.22)',
        WebkitTapHighlightColor: 'transparent',
      }}
    >
      {throne && (
        <div aria-hidden className="absolute inset-0 pointer-events-none" style={{ background: territoryTheme.throneGlow }} />
      )}

      {isAntWing && mainPiece && !barrier && (
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `color-mix(in srgb, ${mainPiece.player === 1 ? playerThemes.p1.p1Color : playerThemes.p2.p2Color} 9%, transparent)`,
          }}
        />
      )}

      {/* Legal move: a dot on an empty square, corner brackets on a capture. */}
      {isValidMove && !hasTarget && (
        <div aria-hidden className="absolute inset-0 flex items-center justify-center pointer-events-none z-10">
          <div
            className="zi-vm-dot"
            style={{
              width: Math.max(6, Math.round(cellSize * 0.3)),
              height: Math.max(6, Math.round(cellSize * 0.3)),
              borderRadius: '50%',
              background: viewerTheme.validMoveFill,
              boxShadow: `0 0 0 1.5px ${viewerTheme.validMoveBorder}`,
            }}
          />
        </div>
      )}
      {hasTarget && (
        <>
          <div aria-hidden className="absolute inset-0 pointer-events-none z-10" style={{ background: viewerTheme.attackFill }} />
          <svg aria-hidden className="absolute inset-0 pointer-events-none zi-vm-dot" width={cellSize} height={cellSize} viewBox="0 0 24 24" style={{ zIndex: 30 }}>
            <path
              d="M1.5 7V1.5H7M17 1.5H22.5V7M22.5 17V22.5H17M7 22.5H1.5V17"
              fill="none"
              stroke={viewerTheme.attackBorder}
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
        </>
      )}

      {mainPiece && !barrier && (
        <div key={mainPiece.id} className="z-20 flex items-center justify-center">
          <PieceDisplay
            piece={mainPiece}
            isCenter={mainPiece.type !== 'ant' || isAntCenter}
            isSelected={isSelected}
            size={cellSize}
            overlay={overlayPiece}
            bounceEffect={bounceEffect}
            wingAngle={wingAngle}
            connectors={connectors}
            flip={flip}
          />
        </div>
      )}
    </div>
  );
}

// Every prop is a primitive or a stable reference (`piecesHere` comes from
// a map memoized on `pieces`; empty cells share the frozen NO_PIECES
// array), so React.memo's shallow compare means a selection only
// re-renders the cells whose isSelected/isValidMove flipped.
const BoardCell = memo(BoardCellImpl);
export default BoardCell;

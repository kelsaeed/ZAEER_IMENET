'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GamePiece, GameState, Player } from '@/game/types';
import BoardCell from './BoardCell';
import BoardDecor from './BoardDecor';
import RotationHint from './RotationHint';
import { BOARD_SIZE, colLabel, rowLabel, squareLabel } from '@/game/constants';
import { cellKey, buildCellPieceMap, buildValidMoveSet, pickMainPiece, NO_PIECES } from '@/game/boardLayout';
import { buildIntentMap, pickTarget, unprojectTilt, type PointerKind, type TargetCell, type Tilt } from '@/game/targeting';
import { PERF_ENABLED, readCellRenderCount } from './boardRenderCount';
import { useSettings } from '@/hooks/useSettings';

// 0..BOARD_SIZE-1, built once at module load.
const CELL_INDEXES = Array.from({ length: BOARD_SIZE }, (_, i) => i);
// Reversed order for the flipped view (online player 2 sees their pieces
// at the bottom, like sitting across a physical board).
const REV_INDEXES = [...CELL_INDEXES].reverse();

/** Rim width in px for a cell size: room for the coordinate labels. */
const rimFor = (cs: number) => Math.max(10, Math.round(cs * 0.5));
const FRAME_BORDER = 1;

// Stone grain: fractal noise rendered once by the browser and tiled. It
// gives the squares and the rim a carved-stone surface at almost no cost.
const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.55 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

// Loupe: the magnified 3x3 neighbourhood shown above the finger.
const LOUPE_CELL = 44;
const LOUPE_GAP = 28; // space between the fingertip and the loupe

interface Props {
  state: GameState;
  cellSize: number;
  onCellClick: (row: number, col: number) => void;
  /** Tutorial-only: a pulsing ring on the cell a first-timer should tap. */
  tutorialHighlight?: { row: number; col: number } | null;
  /** Calmer "notice this" pulses used by callout lessons. */
  extraHighlights?: { row: number; col: number }[];
  /** Large clickable arrow on the ant pointing at the rotation controls. */
  rotationHintAt?: { row: number; col: number } | null;
  onRotationHintClick?: () => void;
  /** UI-tour only: numbered chips pinned to specific cells. */
  tourBadges?: { n: number; row: number; col: number }[];
  /** Render rotated 180° so the local player's pieces sit at the bottom
   *  (online player 2). Click coordinates stay real board coordinates. */
  flip?: boolean;
  /** Whose pieces the local player can pick up. Defaults to the side to
   *  move; online matches pass the viewer's seat. */
  actingPlayer?: Player | null;
  /** Read-only boards (replays, tours) skip the targeting UI entirely. */
  interactive?: boolean;
}

interface Press {
  pointerId: number;
  kind: PointerKind;
  clientX: number;
  clientY: number;
  target: TargetCell | null;
  /** Cell committed on pointer-down (a piece picked up), if any. */
  committedAt: string | null;
}

export default function GameBoard({
  state, cellSize, onCellClick, tutorialHighlight, extraHighlights,
  rotationHintAt, onRotationHintClick, tourBadges, flip = false,
  actingPlayer, interactive = true,
}: Props) {
  const { pieces, selectedPieceId, validMoves, bounceEffect } = state;
  const { theme, hapticsEnabled, smartTouch, boardTilt } = useSettings();

  const order = flip ? REV_INDEXES : CELL_INDEXES;
  const dispIndex = (i: number) => (flip ? BOARD_SIZE - 1 - i : i);
  const rim = rimFor(cellSize);
  const fieldPx = cellSize * BOARD_SIZE;
  const framePx = fieldPx + rim * 2 + FRAME_BORDER * 2;
  const labelSize = Math.max(9, Math.min(13, Math.round(cellSize * 0.24)));
  // Labels on all four sides when there is room, like a real board;
  // phones keep the left and bottom ones only.
  const allSides = cellSize >= 30;
  // Tabletop lean. Skipped on tiny cells, where every pixel of the far
  // rows matters more than the look.
  const tilt: Tilt | null = boardTilt && interactive && cellSize >= 28
    ? { angle: 20, perspective: framePx * 2.4, scale: 0.93 }
    : null;
  // The leaning frame takes less height than the flat one: measure how far
  // its near and far edges reach from the centre, and size the layout box
  // to that so no empty band is left above and below the board.
  const box = useMemo(() => {
    if (!tilt) return { height: framePx, centerY: framePx / 2 };
    const a = (tilt.angle * Math.PI) / 180;
    const h = (framePx / 2) * tilt.scale;
    const p = tilt.perspective;
    const up = (h * Math.cos(a) * p) / (p + h * Math.sin(a));
    const down = (h * Math.cos(a) * p) / (p - h * Math.sin(a));
    const pad = 4;
    return { height: Math.ceil(up + down + pad * 2), centerY: pad + up };
  }, [tilt?.angle, tilt?.perspective, tilt?.scale, framePx]); // eslint-disable-line react-hooks/exhaustive-deps

  const cellPieceMap = useMemo(() => buildCellPieceMap(pieces), [pieces]);
  const validMoveSet = useMemo(() => buildValidMoveSet(validMoves), [validMoves]);
  const intents = useMemo(
    () => buildIntentMap(state, actingPlayer ?? state.currentPlayer),
    // Intents only depend on these; listing `state` would rebuild on every
    // unrelated field change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pieces, selectedPieceId, validMoves, state.currentPlayer, actingPlayer],
  );

  // Latest values for the pointer handlers, so they keep a stable identity
  // and always see the state after a pick-up re-render.
  const live = useRef({ intents, onCellClick, flip, cellSize, smartTouch, hapticsEnabled, tilt, framePx, rim, centerY: box.centerY });
  live.current = { intents, onCellClick, flip, cellSize, smartTouch, hapticsEnabled, tilt, framePx, rim, centerY: box.centerY };

  // The wrapper is never transformed. With the lean on it is shorter than
  // the frame, which sits centred on box.centerY inside it.
  const wrapRef = useRef<HTMLDivElement>(null);
  const pressRef = useRef<Press | null>(null);
  const [press, setPress] = useState<Press | null>(null);
  const [hover, setHover] = useState<TargetCell | null>(null);

  const locate = useCallback((clientX: number, clientY: number, kind: PointerKind): TargetCell | null => {
    const el = wrapRef.current;
    if (!el) return null;
    const { intents: map, flip: fl, cellSize: cs, smartTouch: smart, tilt: tl, framePx: fp, rim: rm, centerY: cy } = live.current;
    const rect = el.getBoundingClientRect();
    let px = clientX - (rect.left + rect.width / 2);
    let py = clientY - (rect.top + cy);
    if (tl) ({ x: px, y: py } = unprojectTilt(px, py, tl));
    const inset = FRAME_BORDER + rm;
    const x = (px + fp / 2 - inset) / cs;
    const y = (py + fp / 2 - inset) / cs;
    if (!smart) {
      if (x < 0 || y < 0 || x >= BOARD_SIZE || y >= BOARD_SIZE) return null;
      const r = fl ? BOARD_SIZE - 1 - Math.floor(y) : Math.floor(y);
      const c = fl ? BOARD_SIZE - 1 - Math.floor(x) : Math.floor(x);
      return { row: r, col: c, intent: map.at(r, c) };
    }
    return pickTarget(x, y, kind, map, fl);
  }, []);

  const commit = useCallback((t: TargetCell) => {
    const dest = live.current.intents.clickCellFor(t.row, t.col);
    live.current.onCellClick(dest.row, dest.col);
  }, []);

  const tick = useCallback(() => {
    if (!live.current.hapticsEnabled) return;
    try { navigator.vibrate?.(6); } catch { /* unsupported */ }
  }, []);

  const keyOf = (t: TargetCell | null) => (t ? `${t.row},${t.col}` : '');

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (!interactive) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const kind = (e.pointerType || 'mouse') as PointerKind;
    const target = locate(e.clientX, e.clientY, kind);
    if (!target) return;
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
    // Picking up one of your pieces happens on press, so its moves light up
    // while the finger is still down and the player can drag straight to a
    // destination. Everything else commits on release.
    let committedAt: string | null = null;
    if (target.intent === 'own') {
      commit(target);
      committedAt = keyOf(target);
    }
    const next: Press = { pointerId: e.pointerId, kind, clientX: e.clientX, clientY: e.clientY, target, committedAt };
    pressRef.current = next;
    setPress(next);
    setHover(null);
  }, [interactive, locate, commit]);

  const frame = useRef(0);
  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!interactive) return;
    const kind = (e.pointerType || 'mouse') as PointerKind;
    const { clientX, clientY, pointerId } = e;
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const p = pressRef.current;
      if (p && p.pointerId === pointerId) {
        const target = locate(clientX, clientY, kind);
        if (keyOf(target) !== keyOf(p.target) && kind !== 'mouse') tick();
        const next = { ...p, clientX, clientY, target };
        pressRef.current = next;
        setPress(next);
      } else if (!p && kind === 'mouse') {
        const target = locate(clientX, clientY, kind);
        setHover(prev => (keyOf(prev) === keyOf(target) ? prev : target));
      }
    });
  }, [interactive, locate, tick]);

  const endPress = useCallback((e: React.PointerEvent, cancelled: boolean) => {
    const p = pressRef.current;
    if (!p || p.pointerId !== e.pointerId) return;
    pressRef.current = null;
    setPress(null);
    if (cancelled) return;
    const target = locate(e.clientX, e.clientY, p.kind) ?? p.target;
    if (!target) return;
    // Released where the piece was picked up: the pick-up was the action.
    if (p.committedAt && keyOf(target) === p.committedAt) return;
    commit(target);
    if (p.kind === 'mouse') setHover(target);
  }, [locate, commit]);

  useEffect(() => () => { if (frame.current) cancelAnimationFrame(frame.current); }, []);

  // Dev-only: log how many BoardCells actually re-rendered this commit.
  const renderNo = useRef(0);
  renderNo.current += 1;
  const prevCellRenders = useRef(0);
  useEffect(() => {
    if (!PERF_ENABLED) return;
    const total = readCellRenderCount();
    const delta = total - prevCellRenders.current;
    prevCellRenders.current = total;
    // eslint-disable-next-line no-console
    console.debug(`[board] commit #${renderNo.current}: ${delta} / ${BOARD_SIZE * BOARD_SIZE} cells rendered`);
  });

  const aim = press?.target ?? hover;
  const aimRing = aim && interactive ? (
    <div
      aria-hidden
      className="absolute pointer-events-none"
      style={{
        top: dispIndex(aim.row) * cellSize,
        left: dispIndex(aim.col) * cellSize,
        width: cellSize,
        height: cellSize,
        zIndex: 40,
        borderRadius: Math.max(3, cellSize * 0.12),
        boxShadow: aim.intent === 'none'
          ? 'inset 0 0 0 1.5px rgba(239,233,222,0.45)'
          : `inset 0 0 0 2px ${theme.selectedRing}, 0 0 0 1px rgba(0,0,0,0.45)`,
        transition: 'top 90ms var(--zi-ease), left 90ms var(--zi-ease)',
      }}
    />
  ) : null;

  const throneTop = Math.min(dispIndex(7), dispIndex(8)) * cellSize;
  const throneLeft = Math.min(dispIndex(7), dispIndex(8)) * cellSize;
  const labelStyle: React.CSSProperties = {
    position: 'absolute',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: labelSize,
    lineHeight: 1,
    color: 'rgba(226,190,120,0.62)',
    pointerEvents: 'none',
  };
  const colLabels = (edge: 'top' | 'bottom') => order.map((c, i) => (
    <div
      key={`${edge}-${c}`}
      className="font-mono"
      style={{ ...labelStyle, [edge]: FRAME_BORDER, left: FRAME_BORDER + rim + i * cellSize, width: cellSize, height: rim }}
    >
      {colLabel(c)}
    </div>
  ));
  const rowLabels = (edge: 'left' | 'right') => order.map((r, i) => (
    <div
      key={`${edge}-${r}`}
      className="font-mono"
      style={{ ...labelStyle, [edge]: FRAME_BORDER, top: FRAME_BORDER + rim + i * cellSize, width: rim, height: cellSize }}
    >
      {rowLabel(r)}
    </div>
  ));

  return (
    // The board is a coordinate grid (A..P / 16..1) and never mirrors in
    // RTL; only the page around it follows the locale direction.
    <div dir="ltr" ref={wrapRef} style={{ width: framePx, height: box.height, position: 'relative', flexShrink: 0 }}>
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={e => endPress(e, false)}
        onPointerCancel={e => endPress(e, true)}
        onPointerLeave={() => { if (!pressRef.current) setHover(null); }}
        style={{
          position: 'absolute',
          left: 0,
          top: box.centerY - framePx / 2,
          width: framePx,
          height: framePx,
          borderRadius: Math.max(10, Math.round(rim * 0.8)),
          border: `${FRAME_BORDER}px solid rgba(0,0,0,0.6)`,
          // Carved basalt rim: a single-hue tone shift plus the stone grain.
          background: `${GRAIN}, linear-gradient(180deg, #2e2924 0%, #221e1a 100%)`,
          boxShadow: [
            'inset 0 1px 0 rgba(255,240,215,0.08)',
            'inset 0 -2px 0 rgba(0,0,0,0.35)',
            tilt ? '0 40px 60px -20px rgba(0,0,0,0.7)' : '0 18px 44px rgba(0,0,0,0.55)',
          ].join(', '),
          transform: tilt ? `perspective(${tilt.perspective}px) rotateX(${tilt.angle}deg) scale(${tilt.scale})` : undefined,
          transformOrigin: '50% 50%',
          // The board owns all touch gestures: no scroll or zoom while a
          // finger is on it. The page around it still scrolls normally.
          touchAction: 'none',
          WebkitUserSelect: 'none',
          userSelect: 'none',
          cursor: interactive ? 'pointer' : 'default',
        }}
      >
        {colLabels('bottom')}
        {rowLabels('left')}
        {allSides && colLabels('top')}
        {allSides && rowLabels('right')}

        <div
          style={{
            position: 'absolute',
            top: FRAME_BORDER + rim,
            left: FRAME_BORDER + rim,
            width: fieldPx,
            height: fieldPx,
            overflow: 'hidden',
            borderRadius: 2,
            // Gilded inlay line where the squares meet the rim.
            boxShadow: `0 0 0 1px ${theme.boardBorder}, 0 0 0 3px rgba(0,0,0,0.35)`,
          }}
        >
          {order.map(row => (
            <div key={row} className="flex">
              {order.map(col => {
                const key = cellKey(row, col);
                const piecesHere = cellPieceMap.get(key) ?? NO_PIECES;
                const mainPiece = pickMainPiece(piecesHere);
                return (
                  <BoardCell
                    key={`${row}-${col}`}
                    row={row}
                    col={col}
                    piecesHere={piecesHere}
                    isSelected={mainPiece != null && mainPiece.id === selectedPieceId}
                    isValidMove={validMoveSet.has(key)}
                    bounceEffect={bounceEffect}
                    cellSize={cellSize}
                    flip={flip}
                  />
                );
              })}
            </div>
          ))}

          {/* Stone grain over the squares, under the pieces. */}
          <div
            aria-hidden
            className="absolute inset-0 pointer-events-none"
            style={{ background: GRAIN, opacity: 0.5, mixBlendMode: 'multiply', zIndex: 1 }}
          />

          <div
            aria-hidden
            className="absolute pointer-events-none"
            style={{
              top: throneTop,
              left: throneLeft,
              width: cellSize * 2,
              height: cellSize * 2,
              boxShadow: `inset 0 0 0 1.5px ${theme.throneBorder}, 0 0 0 1px rgba(0,0,0,0.4)`,
              borderRadius: 3,
              zIndex: 5,
            }}
          >
            <svg viewBox="0 0 24 24" width="100%" height="100%" style={{ opacity: 0.35 }}>
              <path d="M12 3.5L19.4 7.75V16.25L12 20.5L4.6 16.25V7.75Z" fill="none" stroke={theme.throneBorder} strokeWidth={0.9} />
            </svg>
          </div>

          <BoardDecor cellSize={cellSize} flip={flip} />

          {extraHighlights?.map(h => (
            <div
              key={`xh-${h.row}-${h.col}`}
              aria-hidden
              className="absolute pointer-events-none rounded-md zi-tutorial-pulse"
              style={{
                top: dispIndex(h.row) * cellSize,
                left: dispIndex(h.col) * cellSize,
                width: cellSize,
                height: cellSize,
                boxSizing: 'border-box',
                border: `2px dashed ${theme.p2Color}`,
                zIndex: 4,
              }}
            />
          ))}

          {tutorialHighlight && (
            <div
              aria-hidden
              className="absolute pointer-events-none rounded-md zi-tutorial-pulse"
              style={{
                top: dispIndex(tutorialHighlight.row) * cellSize,
                left: dispIndex(tutorialHighlight.col) * cellSize,
                width: cellSize,
                height: cellSize,
                boxSizing: 'border-box',
                border: `2px solid ${theme.selectedRing}`,
                zIndex: 45,
              }}
            />
          )}

          {tourBadges?.map(b => {
            const left = Math.max(2, Math.min(dispIndex(b.col) * cellSize + cellSize / 2 - 11, fieldPx - 24));
            const top = Math.max(2, Math.min(dispIndex(b.row) * cellSize + cellSize / 2 - 11, fieldPx - 24));
            return (
              <div
                key={`tb-${b.n}`}
                aria-hidden
                className="absolute z-20 rounded-full flex items-center justify-center font-mono pointer-events-none"
                style={{
                  top, left, width: 22, height: 22, fontSize: 12, fontWeight: 600, zIndex: 46,
                  background: theme.selectedRing, color: '#1a1714', boxShadow: '0 1px 3px rgba(0,0,0,0.5)',
                }}
              >
                {b.n}
              </div>
            );
          })}

          {aimRing}

          {rotationHintAt && onRotationHintClick && (
            <RotationHint
              visible
              cellSize={cellSize}
              antRow={dispIndex(rotationHintAt.row)}
              antCol={dispIndex(rotationHintAt.col)}
              onClick={onRotationHintClick}
            />
          )}
        </div>
      </div>

      {press && press.kind !== 'mouse' && press.target && (
        <Loupe
          press={press}
          target={press.target}
          flip={flip}
          cellPieceMap={cellPieceMap}
          validMoveSet={validMoveSet}
          selectedPieceId={selectedPieceId}
        />
      )}
    </div>
  );
}

// ─── Loupe ──────────────────────────────────────────────────────────────────
// A fingertip covers two or three cells, so while a finger is down this
// shows the 3x3 squares around the snapped target, magnified, above the
// finger. Slide to adjust; lift to commit. Rendered in a portal so no
// ancestor overflow can clip it.

function Loupe({
  press, target, flip, cellPieceMap, validMoveSet, selectedPieceId,
}: {
  press: Press;
  target: TargetCell;
  flip: boolean;
  cellPieceMap: Map<string, GamePiece[]>;
  validMoveSet: Set<string>;
  selectedPieceId: string | null;
}) {
  const { theme, t } = useSettings();
  if (typeof document === 'undefined') return null;
  const size = LOUPE_CELL * 3 + 8;
  const vw = window.innerWidth;
  let left = press.clientX - size / 2;
  left = Math.max(8, Math.min(vw - size - 8, left));
  let top = press.clientY - size - LOUPE_GAP - 24;
  if (top < 8) top = press.clientY + LOUPE_GAP + 24; // no room above: show below

  const step = flip ? -1 : 1;
  const rows = [-1, 0, 1].map(d => target.row + d * step);
  const cols = [-1, 0, 1].map(d => target.col + d * step);
  const label = squareLabel(target.row, target.col);
  const intentText = t(
    target.intent === 'move' ? 'board.aim.move'
    : target.intent === 'own' ? 'board.aim.pickUp'
    : target.intent === 'selected' ? 'board.aim.selected'
    : 'board.aim.empty',
  );

  return createPortal(
    <div
      aria-hidden
      style={{
        position: 'fixed',
        left,
        top,
        width: size,
        zIndex: 1000,
        pointerEvents: 'none',
        background: 'var(--zi-surface)',
        border: '1px solid var(--zi-line-strong)',
        borderRadius: 14,
        padding: 4,
        boxShadow: '0 12px 32px rgba(0,0,0,0.55)',
      }}
    >
      <div dir="ltr" style={{ borderRadius: 10, overflow: 'hidden', position: 'relative' }}>
        {rows.map(r => (
          <div key={r} style={{ display: 'flex' }}>
            {cols.map(c => {
              if (r < 0 || c < 0 || r >= BOARD_SIZE || c >= BOARD_SIZE) {
                return <div key={c} style={{ width: LOUPE_CELL, height: LOUPE_CELL, background: 'var(--zi-bg-deep)' }} />;
              }
              const key = cellKey(r, c);
              const here = cellPieceMap.get(key) ?? NO_PIECES;
              const main = pickMainPiece(here);
              return (
                <BoardCell
                  key={c}
                  row={r}
                  col={c}
                  piecesHere={here}
                  isSelected={main != null && main.id === selectedPieceId}
                  isValidMove={validMoveSet.has(key)}
                  cellSize={LOUPE_CELL}
                  flip={flip}
                />
              );
            })}
          </div>
        ))}
        <div
          style={{
            position: 'absolute',
            left: LOUPE_CELL,
            top: LOUPE_CELL,
            width: LOUPE_CELL,
            height: LOUPE_CELL,
            borderRadius: 6,
            boxShadow: target.intent === 'none'
              ? 'inset 0 0 0 2px rgba(239,233,222,0.6)'
              : `inset 0 0 0 2.5px ${theme.selectedRing}`,
            zIndex: 50,
          }}
        />
      </div>
      <div className="flex items-center justify-between font-ui" style={{ padding: '6px 6px 2px', fontSize: 12, lineHeight: '16px' }}>
        <span style={{ color: 'var(--zi-text)' }}>{intentText}</span>
        <span className="font-mono" style={{ color: 'var(--zi-text-3)' }}>{label}</span>
      </div>
    </div>,
    document.body,
  );
}

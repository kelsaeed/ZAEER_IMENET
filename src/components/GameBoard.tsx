'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GamePiece, GameState, Player } from '@/game/types';
import BoardCell from './BoardCell';
import BoardDecor from './BoardDecor';
import LastMoveMark from './LastMoveMark';
import RotationHint from './RotationHint';
import { BOARD_SIZE, colLabel, rowLabel, squareLabel } from '@/game/constants';
import { cellKey, buildCellPieceMap, buildValidMoveSet, pickMainPiece, NO_PIECES } from '@/game/boardLayout';
import { buildIntentMap, pickTarget, type PointerKind, type TargetCell } from '@/game/targeting';
import {
  DEFAULT_BOARD_VIEW, TILT_MAX, ZOOM_MAX, ZOOM_MIN, clampView, isDefaultView, unprojectView, viewTransform, zoomAt,
  type BoardView,
} from '@/game/boardView';
import { FRAME_BORDER, boardPx, rimFor } from '@/game/gameLayout';
import { Check, Move3d, Rotate3d, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { PERF_ENABLED, readCellRenderCount } from './boardRenderCount';
import { luminance } from '@/game/themes';
import { useSettings } from '@/hooks/useSettings';

// 0..BOARD_SIZE-1, built once at module load.
const CELL_INDEXES = Array.from({ length: BOARD_SIZE }, (_, i) => i);
// Reversed order for the flipped view (online player 2 sees their pieces
// at the bottom, like sitting across a physical board).
const REV_INDEXES = [...CELL_INDEXES].reverse();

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
  const { theme, hapticsEnabled, smartTouch, boardView, setBoardView } = useSettings();

  const order = flip ? REV_INDEXES : CELL_INDEXES;
  const dispIndex = (i: number) => (flip ? BOARD_SIZE - 1 - i : i);
  const rim = rimFor(cellSize);
  const fieldPx = cellSize * BOARD_SIZE;
  const framePx = boardPx(cellSize);
  const labelSize = Math.max(9, Math.min(13, Math.round(cellSize * 0.24)));
  // Labels on all four sides when there is room, like a real board;
  // phones keep the left and bottom ones only.
  const allSides = cellSize >= 30;
  // The player's own camera: lean, zoom and pan, saved with their
  // settings. Read-only boards (previews, tours) always show it flat.
  // While a gesture runs the view lives here and is saved once it settles,
  // so the 256 cells reading settings don't re-render every frame.
  const [liveView, setLiveView] = useState<BoardView>(boardView);
  useEffect(() => { setLiveView(boardView); }, [boardView]);
  const view = interactive ? liveView : DEFAULT_BOARD_VIEW;
  const [viewMode, setViewMode] = useState(false);
  useEffect(() => {
    if (!interactive) return;
    const id = window.setTimeout(() => {
      if (JSON.stringify(liveView) !== JSON.stringify(boardView)) setBoardView(liveView);
    }, 350);
    return () => window.clearTimeout(id);
  }, [liveView, boardView, setBoardView, interactive]);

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
  const live = useRef({ intents, onCellClick, flip, cellSize, smartTouch, hapticsEnabled, view, framePx, rim });
  live.current = { intents, onCellClick, flip, cellSize, smartTouch, hapticsEnabled, view, framePx, rim };

  // The wrapper is never transformed; the frame inside it carries the view.
  const wrapRef = useRef<HTMLDivElement>(null);
  const pressRef = useRef<Press | null>(null);
  const [press, setPress] = useState<Press | null>(null);
  const [hover, setHover] = useState<TargetCell | null>(null);

  const locate = useCallback((clientX: number, clientY: number, kind: PointerKind): TargetCell | null => {
    const el = wrapRef.current;
    if (!el) return null;
    const { intents: map, flip: fl, cellSize: cs, smartTouch: smart, view: v, framePx: fp, rim: rm } = live.current;
    const rect = el.getBoundingClientRect();
    const { x: px, y: py } = unprojectView(
      clientX - (rect.left + rect.width / 2),
      clientY - (rect.top + rect.height / 2),
      v, fp,
    );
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

  // ── View mode gestures ────────────────────────────────────────────────
  // One finger or the mouse drags the board around, two fingers pinch to
  // zoom, the wheel zooms at the cursor, and a right- or shift-drag leans
  // it. Taps do nothing to the game while view mode is on.
  const viewRef = useRef(view);
  viewRef.current = view;
  const viewModeRef = useRef(viewMode);
  viewModeRef.current = viewMode;
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const tiltDrag = useRef(false);
  const viewFrame = useRef(0);
  const pushView = useCallback((next: BoardView) => {
    viewRef.current = clampView(next);
    if (viewFrame.current) return;
    viewFrame.current = requestAnimationFrame(() => {
      viewFrame.current = 0;
      setLiveView(viewRef.current);
    });
  }, []);

  const centreOf = useCallback((clientX: number, clientY: number) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: clientX - (rect.left + rect.width / 2), y: clientY - (rect.top + rect.height / 2) };
  }, []);

  const viewDown = useCallback((e: React.PointerEvent) => {
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    tiltDrag.current = e.pointerType === 'mouse' && (e.button === 2 || e.shiftKey);
  }, []);

  const viewMove = useCallback((e: React.PointerEvent) => {
    const prev = pts.current.get(e.pointerId);
    if (!prev) return;
    const fp = live.current.framePx;
    const v = viewRef.current;
    let other: { x: number; y: number } | undefined;
    pts.current.forEach((p, id) => { if (id !== e.pointerId) other = p; });
    if (other) {
      // Pinch: zoom by the change in finger spread around their midpoint,
      // and follow the midpoint as it moves.
      const mx0 = (other.x + prev.x) / 2;
      const my0 = (other.y + prev.y) / 2;
      const mx1 = (other.x + e.clientX) / 2;
      const my1 = (other.y + e.clientY) / 2;
      const d0 = Math.hypot(other.x - prev.x, other.y - prev.y);
      const d1 = Math.hypot(other.x - e.clientX, other.y - e.clientY);
      const c = centreOf(mx1, my1);
      const zoomed = d0 > 4 ? zoomAt(v, d1 / d0, c.x, c.y, fp) : v;
      pushView({ ...zoomed, panX: zoomed.panX + (mx1 - mx0) / fp, panY: zoomed.panY + (my1 - my0) / fp });
    } else if (tiltDrag.current) {
      pushView({ ...v, tilt: v.tilt - (e.clientY - prev.y) * 0.25 });
    } else {
      pushView({ ...v, panX: v.panX + (e.clientX - prev.x) / fp, panY: v.panY + (e.clientY - prev.y) / fp });
    }
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }, [centreOf, pushView]);

  const viewUp = useCallback((e: React.PointerEvent) => {
    pts.current.delete(e.pointerId);
    if (pts.current.size === 0) tiltDrag.current = false;
  }, []);

  // Wheel / trackpad pinch. A native listener, since React's is passive and
  // can't stop the page from scrolling. Outside view mode only a pinch
  // (ctrl + wheel) zooms, so plain scrolling still moves the page.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || !interactive) return;
    const onWheel = (e: WheelEvent) => {
      if (!viewMode && !e.ctrlKey) return;
      e.preventDefault();
      const c = centreOf(e.clientX, e.clientY);
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      pushView(zoomAt(viewRef.current, factor, c.x, c.y, live.current.framePx));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [viewMode, interactive, pushView, centreOf]);

  useEffect(() => () => { if (viewFrame.current) cancelAnimationFrame(viewFrame.current); }, []);
  // Leaving view mode drops any half-finished gesture.
  useEffect(() => { if (!viewMode) { pts.current.clear(); tiltDrag.current = false; } }, [viewMode]);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (!interactive) return;
    if (viewModeRef.current) { viewDown(e); return; }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const kind = (e.pointerType || 'mouse') as PointerKind;
    const target = locate(e.clientX, e.clientY, kind);
    if (!target) return;
    try { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); } catch { /* ignore */ }
    // Picking up one of your pieces happens on press, so its moves light up
    // while the finger is still down. Placing it always takes a second tap:
    // no drag-to-move, a finger that slips while lifting never plays a move.
    // Everything else commits on release.
    let committedAt: string | null = null;
    if (target.intent === 'own') {
      commit(target);
      committedAt = keyOf(target);
    }
    const next: Press = { pointerId: e.pointerId, kind, clientX: e.clientX, clientY: e.clientY, target, committedAt };
    pressRef.current = next;
    setPress(next);
    setHover(null);
  }, [interactive, locate, commit, viewDown]);

  const frame = useRef(0);
  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!interactive) return;
    if (viewModeRef.current) { viewMove(e); return; }
    const kind = (e.pointerType || 'mouse') as PointerKind;
    const { clientX, clientY, pointerId } = e;
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const p = pressRef.current;
      if (p && p.pointerId === pointerId) {
        // A pick-up stays aimed at the piece: sliding off it does nothing.
        if (p.committedAt) return;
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
  }, [interactive, locate, tick, viewMove]);

  const endPress = useCallback((e: React.PointerEvent, cancelled: boolean) => {
    if (viewModeRef.current) { viewUp(e); return; }
    const p = pressRef.current;
    if (!p || p.pointerId !== e.pointerId) return;
    pressRef.current = null;
    setPress(null);
    if (cancelled) return;
    const target = locate(e.clientX, e.clientY, p.kind) ?? p.target;
    if (!target) return;
    // A press that picked up a piece was the whole action, wherever it lifts.
    if (p.committedAt) return;
    commit(target);
    if (p.kind === 'mouse') setHover(target);
  }, [locate, commit, viewUp]);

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
  const aimRing = aim && interactive && !viewMode ? (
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
    <div
      dir="ltr"
      ref={wrapRef}
      style={{
        width: framePx,
        height: framePx,
        position: 'relative',
        flexShrink: 0,
        // Keep the board's layers (view button z 60, aim ring z 40) inside
        // it, so no modal or menu ever ends up underneath them.
        isolation: 'isolate',
        // Zoomed in, the board is cropped to its own box so it never
        // spills over the panels around it.
        overflow: view.zoom > 1 ? 'hidden' : undefined,
        borderRadius: view.zoom > 1 ? Math.max(10, Math.round(rim * 0.8)) : undefined,
      }}
    >
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={e => endPress(e, false)}
        onPointerCancel={e => endPress(e, true)}
        onPointerLeave={() => { if (!pressRef.current) setHover(null); }}
        onContextMenu={viewMode ? e => e.preventDefault() : undefined}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          width: framePx,
          height: framePx,
          borderRadius: Math.max(10, Math.round(rim * 0.8)),
          border: `${FRAME_BORDER}px solid rgba(0,0,0,0.6)`,
          // Carved basalt rim: a single-hue tone shift plus the stone grain.
          background: `${GRAIN}, linear-gradient(180deg, #2e2924 0%, #221e1a 100%)`,
          boxShadow: [
            'inset 0 1px 0 rgba(255,240,215,0.08)',
            'inset 0 -2px 0 rgba(0,0,0,0.35)',
            view.tilt > 0 ? '0 40px 60px -20px rgba(0,0,0,0.7)' : '0 18px 44px rgba(0,0,0,0.55)',
          ].join(', '),
          transform: viewTransform(view, framePx),
          transformOrigin: '50% 50%',
          // The board owns all touch gestures: no scroll or zoom while a
          // finger is on it. The page around it still scrolls normally.
          touchAction: 'none',
          WebkitUserSelect: 'none',
          userSelect: 'none',
          cursor: !interactive ? 'default' : viewMode ? 'grab' : 'pointer',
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

          {/* Stone grain over the squares, under the pieces. On white
              squares the full grain reads as dirt, so they get a trace.
              The grain is black, so a plain overlay draws the same pixels
              as 'multiply' without the browser keeping a blend layer. */}
          <div
            aria-hidden
            className="absolute inset-0 pointer-events-none"
            style={{ background: GRAIN, opacity: (luminance(theme.cellLight) ?? 0) > 0.6 ? 0.1 : 0.5, zIndex: 1 }}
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

          <LastMoveMark state={state} cellSize={cellSize} flip={flip} />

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
              isBusy={(r, c) => {
                const key = cellKey(dispIndex(r), dispIndex(c));
                return validMoveSet.has(key) || cellPieceMap.has(key);
              }}
            />
          )}
        </div>
      </div>

      {interactive && (
        <ViewControls
          view={view}
          viewMode={viewMode}
          rim={rim}
          framePx={framePx}
          onToggle={() => setViewMode(m => !m)}
          onChange={next => { viewRef.current = clampView(next); setLiveView(viewRef.current); }}
        />
      )}
      {viewMode && (
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none"
          style={{ borderRadius: Math.max(10, Math.round(rim * 0.8)), boxShadow: 'inset 0 0 0 2px var(--zi-gold)', zIndex: 55 }}
        />
      )}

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

// ─── View controls ──────────────────────────────────────────────────────────
// A small button on the board's top-right corner opens view mode: drag to
// move the board, pinch or scroll to zoom, a slider (or right-drag) to
// lean it back. The view is the player's own and is kept between games.

function ViewControls({
  view, viewMode, rim, framePx, onToggle, onChange,
}: {
  view: BoardView;
  viewMode: boolean;
  rim: number;
  framePx: number;
  onToggle: () => void;
  onChange: (next: BoardView) => void;
}) {
  const { t } = useSettings();
  const size = Math.max(26, Math.min(34, rim + 8));
  const btn = 'zi-focus inline-flex items-center justify-center rounded-md text-zi-text hover:bg-zi-raised2 disabled:opacity-40 disabled:hover:bg-transparent';
  const zoomBy = (f: number) => onChange(zoomAt(view, f, 0, 0, framePx));
  const changed = !isDefaultView(view);

  if (!viewMode) {
    return (
      <button
        type="button"
        onClick={onToggle}
        aria-label={t('board.view.adjust')}
        title={t('board.view.adjust')}
        className="zi-focus absolute flex items-center justify-center rounded-full bg-zi-surface text-zi-text2 hover:text-zi-text"
        style={{
          top: Math.round((rim - size) / 2) + FRAME_BORDER,
          right: Math.round((rim - size) / 2) + FRAME_BORDER,
          width: size,
          height: size,
          zIndex: 60,
          border: '1px solid var(--zi-line-strong)',
          boxShadow: '0 2px 6px rgba(0,0,0,0.5)',
        }}
      >
        <Move3d size={Math.round(size * 0.52)} strokeWidth={1.9} aria-hidden />
        {changed && (
          <span aria-hidden className="absolute rounded-full bg-zi-gold" style={{ width: 6, height: 6, top: 2, right: 2 }} />
        )}
      </button>
    );
  }

  // Phones get one tight row with no hint; the toolbar sits on the near
  // edge, where thumbs reach and the player's own pieces are.
  const compact = framePx < 520;
  return (
    <div
      role="toolbar"
      aria-label={t('board.view.adjust')}
      className="absolute flex flex-col-reverse items-center gap-1 pointer-events-none"
      style={{ bottom: 8, left: 6, right: 6, zIndex: 60 }}
    >
      <div
        className="pointer-events-auto flex items-center gap-0.5 rounded-xl bg-zi-surface p-1"
        style={{ border: '1px solid var(--zi-line-strong)', boxShadow: '0 8px 24px rgba(0,0,0,0.55)' }}
      >
        <button type="button" className={`${btn} w-9 h-9`} onClick={() => zoomBy(1 / 1.25)} disabled={view.zoom <= ZOOM_MIN} aria-label={t('board.view.zoomOut')} title={t('board.view.zoomOut')}>
          <ZoomOut size={18} strokeWidth={1.9} aria-hidden />
        </button>
        {!compact && <span className="font-mono text-xs text-zi-text2 w-10 text-center tabular-nums">{Math.round(view.zoom * 100)}%</span>}
        <button type="button" className={`${btn} w-9 h-9`} onClick={() => zoomBy(1.25)} disabled={view.zoom >= ZOOM_MAX} aria-label={t('board.view.zoomIn')} title={t('board.view.zoomIn')}>
          <ZoomIn size={18} strokeWidth={1.9} aria-hidden />
        </button>
        <span aria-hidden className="h-5 w-px bg-zi-lineStrong mx-1" />
        <label className="flex items-center gap-1.5 px-1 text-zi-text2" title={t('board.view.tilt')}>
          <Rotate3d size={17} strokeWidth={1.9} aria-hidden />
          <span className="sr-only">{t('board.view.tilt')}</span>
          <input
            type="range"
            min={0}
            max={TILT_MAX}
            step={1}
            value={Math.round(view.tilt)}
            onChange={e => onChange({ ...view, tilt: Number(e.target.value) })}
            className={`${compact ? 'w-16' : 'w-24'} accent-[var(--zi-gold)]`}
          />
        </label>
        <span aria-hidden className="h-5 w-px bg-zi-lineStrong mx-1" />
        <button type="button" className={`${btn} w-9 h-9`} onClick={() => onChange(DEFAULT_BOARD_VIEW)} disabled={!changed} aria-label={t('board.view.reset')} title={t('board.view.reset')}>
          <RotateCcw size={17} strokeWidth={1.9} aria-hidden />
        </button>
        <button
          type="button"
          onClick={onToggle}
          className="zi-focus inline-flex items-center gap-1.5 h-9 px-3 ms-1 rounded-md bg-zi-bone text-zi-ink text-sm font-medium"
        >
          <Check size={16} strokeWidth={2.2} aria-hidden />
          {t('board.view.done')}
        </button>
      </div>
      {!compact && (
        <span className="rounded-md px-2 py-0.5 text-[11px] text-zi-text2 text-center" style={{ background: 'rgba(20,19,17,0.85)' }}>
          {t('board.view.hint')}
        </span>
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

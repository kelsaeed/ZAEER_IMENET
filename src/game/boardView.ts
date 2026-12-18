// The player's own camera on the board: how far it leans back, how close
// it is, and where it is panned to. Flat, whole-board and centred by
// default; each player tunes it from the board's view control and it is
// saved with their other preferences.

import { projectTilt, unprojectTilt, type Tilt } from './targeting';

export interface BoardView {
  /** Lean in degrees, 0 = flat (seen from above). */
  tilt: number;
  /** 1 = the whole board fits its box. */
  zoom: number;
  /** Pan as a fraction of the board's width/height, 0 = centred. */
  panX: number;
  panY: number;
}

export const DEFAULT_BOARD_VIEW: BoardView = { tilt: 0, zoom: 1, panX: 0, panY: 0 };

export const TILT_MAX = 40;
export const ZOOM_MIN = 1;
export const ZOOM_MAX = 3;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** How far the board may pan at a zoom: far enough to bring any edge to
 *  the middle of the box, never so far that the board leaves the box. */
export function panLimit(zoom: number): number {
  return (zoom - 1) / 2 + 0.08 * Math.min(1, zoom - 1);
}

export function clampView(v: Partial<BoardView> | null | undefined): BoardView {
  const n = (x: unknown, d: number) => (typeof x === 'number' && Number.isFinite(x) ? x : d);
  const zoom = clamp(n(v?.zoom, 1), ZOOM_MIN, ZOOM_MAX);
  const lim = panLimit(zoom);
  return {
    tilt: clamp(n(v?.tilt, 0), 0, TILT_MAX),
    zoom,
    panX: clamp(n(v?.panX, 0), -lim, lim),
    panY: clamp(n(v?.panY, 0), -lim, lim),
  };
}

export function isDefaultView(v: BoardView): boolean {
  return v.tilt === 0 && v.zoom === 1 && v.panX === 0 && v.panY === 0;
}

/** The lean for a view on a board `framePx` wide. The leaning board is
 *  scaled down a little so its widened near edge still fits. */
export function tiltFor(v: BoardView, framePx: number): Tilt {
  const lean = v.tilt / TILT_MAX;
  return { angle: v.tilt, perspective: framePx * 2.4, scale: v.zoom * (1 - 0.08 * lean) };
}

/** CSS transform for the board frame (origin at its centre). */
export function viewTransform(v: BoardView, framePx: number): string | undefined {
  if (isDefaultView(v)) return undefined;
  const t = tiltFor(v, framePx);
  const tx = v.panX * framePx;
  const ty = v.panY * framePx;
  return `translate(${tx}px, ${ty}px) perspective(${t.perspective}px) rotateX(${t.angle}deg) scale(${t.scale})`;
}

/** Screen point (px from the box centre) -> flat board point (px from the
 *  board centre). Inverse of what viewTransform draws. */
export function unprojectView(X: number, Y: number, v: BoardView, framePx: number) {
  return unprojectTilt(X - v.panX * framePx, Y - v.panY * framePx, tiltFor(v, framePx));
}

/** Flat board point -> screen point; the forward map, for tests and for
 *  keeping a point under the fingers while zooming. */
export function projectView(x: number, y: number, v: BoardView, framePx: number) {
  const s = projectTilt(x, y, tiltFor(v, framePx));
  return { x: s.x + v.panX * framePx, y: s.y + v.panY * framePx };
}

/** Zoom by `factor` keeping the screen point (X, Y) (px from the box
 *  centre) fixed, like pinching a photo. Exact on a flat board, close
 *  enough when leaning. */
export function zoomAt(v: BoardView, factor: number, X: number, Y: number, framePx: number): BoardView {
  const zoom = clamp(v.zoom * factor, ZOOM_MIN, ZOOM_MAX);
  const k = zoom / v.zoom;
  const ox = v.panX * framePx;
  const oy = v.panY * framePx;
  return clampView({
    ...v,
    zoom,
    panX: (X - (X - ox) * k) / framePx,
    panY: (Y - (Y - oy) * k) / framePx,
  });
}

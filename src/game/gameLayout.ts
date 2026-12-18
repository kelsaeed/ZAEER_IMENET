import { BOARD_SPAN_CELLS, TILT_HEIGHT } from './constants';

/** How the match screen is arranged at the current window size.
 *  - split: a rail either side of the board (players left, play right)
 *  - side:  one rail to the right of the board
 *  - stack: the HUD stacks under the board (phones, small tablets) */
export type GameLayoutMode = 'split' | 'side' | 'stack';

export interface GameLayout {
  mode: GameLayoutMode;
  cellSize: number;
  /** Rail width in px for split/side; unused when stacked. */
  railWidth: number;
}

const TOP_BAR = 56;
const GAP = 24;

/** Pure sizing so it can be tested and shared by the offline and online
 *  match pages. The board takes all the height it can; whatever width is
 *  left over goes to the rails, so wide screens don't end up with empty
 *  bands either side. */
export function computeGameLayout(
  vw: number,
  vh: number,
  opts: { tilt: boolean; extraY?: number },
): GameLayout {
  const extraY = opts.extraY ?? 0;
  if (vw < 1024) return stackLayout(vw, vh, extraY);
  const side = desktopLayout('side', vw, vh, opts.tilt, extraY);
  if (vw < 1280) return side;
  // Two rails eat width. When the window is short on width for its height
  // (1280x720 and similar), one rail gives a visibly bigger board, so use it.
  const split = desktopLayout('split', vw, vh, opts.tilt, extraY);
  return side.cellSize - split.cellSize >= 4 ? side : split;
}

function stackLayout(vw: number, vh: number, extraY: number): GameLayout {
  // On phones the board stays flat-sized to be safe.
  const padX = vw < 380 ? 8 : vw < 640 ? 12 : 20;
  const fromW = Math.floor((vw - padX * 2) / BOARD_SPAN_CELLS);
  const fromH = Math.floor((vh - TOP_BAR - 16 - extraY) / BOARD_SPAN_CELLS);
  const minCell = vw < 360 ? 14 : 16;
  return { mode: 'stack', cellSize: Math.max(minCell, Math.min(60, fromW, fromH)), railWidth: 0 };
}

function desktopLayout(
  mode: 'split' | 'side',
  vw: number,
  vh: number,
  tilt: boolean,
  extraY: number,
): GameLayout {
  const spanY = BOARD_SPAN_CELLS * (tilt ? TILT_HEIGHT : 1);
  const padX = 24;
  const rails = mode === 'split' ? 2 : 1;
  const minRail = mode === 'split' ? 288 : 304;
  const maxRail = 420;
  const fromH = Math.floor((vh - TOP_BAR - 24 - extraY) / spanY);
  const fromW = Math.floor((vw - padX * 2 - (minRail + GAP) * rails) / BOARD_SPAN_CELLS);
  const cellSize = Math.max(20, Math.min(124, fromH, fromW));
  const boardPx = cellSize * BOARD_SPAN_CELLS;
  const spare = (vw - padX * 2 - boardPx - GAP * rails) / rails;
  const railWidth = Math.round(Math.max(minRail, Math.min(maxRail, spare)));
  return { mode, cellSize, railWidth };
}

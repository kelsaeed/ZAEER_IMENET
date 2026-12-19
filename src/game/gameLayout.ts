import { BOARD_SIZE } from './constants';

/** How the match screen is arranged at the current window size.
 *  - split: a rail either side of the board (players left, play right)
 *  - side:  one rail to the right of the board
 *  - stack: the top bar, the board, then the HUD under it (portrait)
 *  With rails, the top bar's contents sit at the top of the rails, so the
 *  board gets the full height of the screen. */
export type GameLayoutMode = 'split' | 'side' | 'stack';

export interface GameLayout {
  mode: GameLayoutMode;
  cellSize: number;
  /** Rail width in px for split/side; 0 when stacked. */
  railWidth: number;
  /** Space between the board and its rails, and at the screen's sides. */
  gap: number;
  padX: number;
}

/** Rim width in px for a cell size: room for the coordinate labels. */
export const rimFor = (cellSize: number) => Math.max(10, Math.round(cellSize * 0.5));
export const FRAME_BORDER = 1;

/** The drawn board's full width and height, frame included. */
export const boardPx = (cellSize: number) =>
  cellSize * BOARD_SIZE + rimFor(cellSize) * 2 + FRAME_BORDER * 2;

/** Space above and below the board when it has the full height. */
export const BOARD_PAD_Y = 6;

const TOP_BAR = 56;
const STACK_PAD_X = 7;
const MIN_CELL = 14;
const MAX_CELL = 124;

/** The biggest cell whose whole board fits in `px`. */
function cellFor(px: number): number {
  let cell = MAX_CELL;
  while (cell > MIN_CELL && boardPx(cell) > px) cell--;
  return cell;
}

export interface LayoutOptions {
  /** Height to keep free above the board when stacked (lesson text). */
  above?: number;
}

/** Pure sizing so it can be tested and shared by the offline and online
 *  match pages. The board takes all the height it can; whatever width is
 *  left over goes to the rails. */
export function computeGameLayout(vw: number, vh: number, { above = 0 }: LayoutOptions = {}): GameLayout {
  const stack = stackLayout(vw, vh - above);
  if (vh >= vw) return stack;
  const side = railLayout('side', vw, vh);
  // Landscape phones and tablets: a rail whenever it doesn't cost board size.
  if (vw < 1024) return side.cellSize >= stack.cellSize ? side : stack;
  if (vw < 1280) return side;
  // Two rails eat width. When the window is short on width for its height
  // (1280x720 and similar), one rail gives a visibly bigger board, so use it.
  const split = railLayout('split', vw, vh);
  return side.cellSize - split.cellSize >= 4 ? side : split;
}

function stackLayout(vw: number, vh: number): GameLayout {
  const cellSize = cellFor(Math.min(vw - STACK_PAD_X * 2, vh - TOP_BAR - 8));
  return { mode: 'stack', cellSize, railWidth: 0, gap: 16, padX: 4 };
}

function railLayout(mode: 'split' | 'side', vw: number, vh: number): GameLayout {
  const small = vw < 1024;
  const padX = small ? 8 : 24;
  const gap = small ? 12 : 24;
  const rails = mode === 'split' ? 2 : 1;
  const minRail = mode === 'split' || small ? 288 : 304;
  const maxRail = 420;
  const cellSize = cellFor(Math.min(vh - BOARD_PAD_Y * 2, vw - padX * 2 - (minRail + gap) * rails));
  const spare = (vw - padX * 2 - boardPx(cellSize) - gap * rails) / rails;
  // Never wider than what is left, so a tiny window can't overflow.
  const railWidth = Math.floor(Math.min(maxRail, spare));
  return { mode, cellSize, railWidth, gap, padX };
}

// Smart touch targeting for the 16x16 board.
//
// On a phone a cell is ~22px, smaller than a fingertip, so a tap that lands
// half a cell off misses. This works like a phone keyboard: every cell gets
// a prior ("how likely is it the player meant this cell right now?") from
// the game state, and the touch point is scored against each nearby cell
// centre with a Gaussian falloff. The best score wins, so a tap that lands
// on an empty square next to a legal move snaps to the move, and a tap
// next to one of your pieces picks the piece.
//
// The board shows the snapped cell while the finger is down (ring + loupe)
// and commits on release, so the player can slide to correct before it
// counts. Pure and DOM-free so it can be unit-tested.

import { BOARD_SIZE } from './constants';
import { getAntCells } from './logic';
import type { GameState, Player, Position } from './types';

export type PointerKind = 'mouse' | 'touch' | 'pen';

/** What a cell means for the player right now. Ordered by priority. */
export type CellIntent = 'move' | 'own' | 'selected' | 'none';

export const INTENT_PRIOR: Record<CellIntent, number> = {
  move: 1,
  own: 0.72,
  selected: 0.5,
  none: 0.06,
};

/** Gaussian spread (sigma, in cells) and search radius per pointer type.
 *  Touch is generous because the finger hides the target; a mouse is
 *  precise, so it only gets help with near-misses on small cells. */
const SPREAD: Record<PointerKind, { sigma: number; radius: number }> = {
  touch: { sigma: 0.55, radius: 1.6 },
  pen: { sigma: 0.42, radius: 1.25 },
  mouse: { sigma: 0.3, radius: 0.9 },
};

export interface TargetCell {
  row: number;
  col: number;
  intent: CellIntent;
}

export interface IntentMap {
  /** Intent for a board cell. */
  at(row: number, col: number): CellIntent;
  /** Board cell the click should be sent to. An ant is selected through its
   *  centre cell, so a tap on either wing is redirected there. */
  clickCellFor(row: number, col: number): Position;
}

const key = (r: number, c: number) => r * BOARD_SIZE + c;

/** Build the intent map from the game state for the acting player. */
export function buildIntentMap(state: GameState, actingPlayer: Player): IntentMap {
  const intents = new Map<number, CellIntent>();
  const redirect = new Map<number, Position>();

  const selected = state.selectedPieceId
    ? state.pieces.find(p => p.id === state.selectedPieceId) ?? null
    : null;

  for (const p of state.pieces) {
    if (p.player !== actingPlayer) continue;
    const cells = p.type === 'ant' && p.orientation
      ? getAntCells(p.row, p.col, p.orientation)
      : [{ row: p.row, col: p.col }];
    const intent: CellIntent = selected?.id === p.id ? 'selected' : 'own';
    for (const c of cells) {
      const k = key(c.row, c.col);
      // A shielded stack shares one cell; the stronger intent wins.
      if (intents.get(k) !== 'own') intents.set(k, intent);
      if (c.row !== p.row || c.col !== p.col) redirect.set(k, { row: p.row, col: p.col });
    }
  }

  // Legal moves outrank everything: they are the reason the player
  // selected a piece. Set last so a capture on an enemy cell wins.
  for (const m of state.validMoves) {
    intents.set(key(m.row, m.col), 'move');
    redirect.delete(key(m.row, m.col));
  }

  return {
    at: (r, c) => intents.get(key(r, c)) ?? 'none',
    clickCellFor: (r, c) => redirect.get(key(r, c)) ?? { row: r, col: c },
  };
}

/**
 * Pick the cell the player most likely meant.
 *
 * `x` and `y` are the pointer position in on-screen cell units, measured
 * from the top-left of the grid (so the centre of the top-left cell is
 * 0.5, 0.5). `flip` mirrors the board for an online player 2. Returns
 * null when the pointer is well outside the board.
 */
export function pickTarget(
  x: number,
  y: number,
  pointer: PointerKind,
  intents: IntentMap,
  flip = false,
): TargetCell | null {
  const { sigma, radius } = SPREAD[pointer];
  if (x < -radius || y < -radius || x > BOARD_SIZE + radius || y > BOARD_SIZE + radius) return null;

  const toBoard = (i: number) => (flip ? BOARD_SIZE - 1 - i : i);
  const twoSigmaSq = 2 * sigma * sigma;

  // The cell under the pointer is always a candidate, so a tap on an
  // empty area still deselects. Clamp so a touch on the rim counts.
  const rawDc = Math.min(BOARD_SIZE - 1, Math.max(0, Math.floor(x)));
  const rawDr = Math.min(BOARD_SIZE - 1, Math.max(0, Math.floor(y)));
  let best: TargetCell = {
    row: toBoard(rawDr),
    col: toBoard(rawDc),
    intent: intents.at(toBoard(rawDr), toBoard(rawDc)),
  };
  let bestScore = -1;

  const span = Math.ceil(radius);
  for (let dr = rawDr - span; dr <= rawDr + span; dr++) {
    if (dr < 0 || dr >= BOARD_SIZE) continue;
    for (let dc = rawDc - span; dc <= rawDc + span; dc++) {
      if (dc < 0 || dc >= BOARD_SIZE) continue;
      const ddx = dc + 0.5 - x;
      const ddy = dr + 0.5 - y;
      const distSq = ddx * ddx + ddy * ddy;
      const isRaw = dr === rawDr && dc === rawDc;
      if (!isRaw && distSq > radius * radius) continue;
      const row = toBoard(dr);
      const col = toBoard(dc);
      const intent = intents.at(row, col);
      const score = INTENT_PRIOR[intent] * Math.exp(-distSq / twoSigmaSq);
      if (score > bestScore) {
        bestScore = score;
        best = { row, col, intent };
      }
    }
  }
  return best;
}

// ─── Tabletop tilt ──────────────────────────────────────────────────────────
// The board can lean back like a real table: CSS
// `perspective(p) rotateX(θ) scale(k)` around its centre. To keep taps exact,
// a screen point is mapped back onto the flat board by inverting that
// projection. Coordinates are px relative to the board's centre.

export interface Tilt {
  /** Lean angle in degrees; 0 = flat. */
  angle: number;
  /** CSS perspective distance in px. */
  perspective: number;
  /** Uniform scale applied before the lean, so the widened near edge fits. */
  scale: number;
}

/** Flat board point -> screen point (what the browser draws). */
export function projectTilt(x: number, y: number, t: Tilt): { x: number; y: number } {
  const a = (t.angle * Math.PI) / 180;
  const xs = x * t.scale;
  const ys = y * t.scale;
  const s = t.perspective / (t.perspective - ys * Math.sin(a));
  return { x: xs * s, y: ys * Math.cos(a) * s };
}

/** Screen point -> flat board point (where on the board the finger is). */
export function unprojectTilt(X: number, Y: number, t: Tilt): { x: number; y: number } {
  const a = (t.angle * Math.PI) / 180;
  const p = t.perspective;
  const ys = (Y * p) / (p * Math.cos(a) + Y * Math.sin(a));
  const s = p / (p - ys * Math.sin(a));
  return { x: X / s / t.scale, y: ys / t.scale };
}

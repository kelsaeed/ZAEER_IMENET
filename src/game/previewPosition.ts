import { createInitialState } from './initialState';
import { reduceCellClick } from './interactions';
import type { GameState, Position } from './types';

// A few opening moves played through the real rules, used as the start
// screen's board preview. Each step names a piece and the square we would
// like it to reach; the nearest legal square wins, so the preview stays a
// legal position whatever the rules do next.

const SCRIPT: { id: string; toward: Position }[] = [
  { id: 'monkey_p1_1',    toward: { row: 11, col: 4 } },
  { id: 'monkey_p2_2',    toward: { row: 4,  col: 11 } },
  { id: 'elephant_p1_1',  toward: { row: 9,  col: 0 } },
  { id: 'bat_p2_1',       toward: { row: 4,  col: 7 } },
  { id: 'butterfly_p1_2', toward: { row: 12, col: 11 } },
  { id: 'elephant_p2_2',  toward: { row: 5,  col: 15 } },
  { id: 'lion_p1_2',      toward: { row: 14, col: 14 } },
  { id: 'lion_p2_1',      toward: { row: 1,  col: 1 } },
];
/** Selected at the end so the preview shows the gold move markers. */
const SHOWCASE = 'monkey_p1_1';

const dist = (a: Position, b: Position) => Math.abs(a.row - b.row) + Math.abs(a.col - b.col);

export function previewPosition(): GameState {
  let s: GameState = { ...createInitialState(), phase: 'playing' };
  for (const step of SCRIPT) {
    const piece = s.pieces.find(p => p.id === step.id);
    if (!piece || piece.player !== s.currentPlayer) continue;
    const picked = reduceCellClick(s, piece.row, piece.col);
    if (picked.selectedPieceId !== step.id || picked.validMoves.length === 0) continue;
    const target = [...picked.validMoves].sort((a, b) => dist(a, step.toward) - dist(b, step.toward))[0];
    s = reduceCellClick(picked, target.row, target.col);
  }
  const show = s.pieces.find(p => p.id === SHOWCASE);
  if (show && show.player === s.currentPlayer) s = reduceCellClick(s, show.row, show.col);
  return s;
}

// Works out what the last turn did, so the board can point at it: where the
// piece came from, where it stands now, and what it hit. Read from the move
// history, which every mode already keeps (offline, online, puzzles, review).

import type { GamePiece, GameState, PieceType, Player, Position } from './types';
import { getAntCells } from './logic';

export interface LastMove {
  player: Player;
  type: PieceType;
  /** Squares the piece left. Empty when it struck without moving. */
  from: Position[];
  /** Squares the piece stands on now. */
  to: Position[];
  /** Where an enemy was hit, when the attacker didn't end up there. */
  hit: Position[];
  /** Centre to centre, when the piece travelled. */
  path: { from: Position; to: Position } | null;
  /** What it did on the way, in the order worth telling. */
  did: { what: 'took' | 'damaged' | 'froze' | 'shielded'; type: PieceType }[];
}

const cellsOf = (p: GamePiece): Position[] =>
  p.type === 'ant' && p.orientation ? getAntCells(p.row, p.col, p.orientation) : [{ row: p.row, col: p.col }];
const same = (a: Position, b: Position) => a.row === b.row && a.col === b.col;
const without = (cells: Position[], taken: Position[]) => cells.filter(c => !taken.some(t => same(c, t)));
const changed = (a: GamePiece, b: GamePiece) => !same(a, b) || a.orientation !== b.orientation;

function compare(before: GamePiece[], after: GamePiece[], player: Player, movedId?: string): LastMove | null {
  const old = new Map(before.map(p => [p.id, p]));
  // Games saved before the history kept the mover fall back to whoever moved.
  const now = after.find(p => p.id === movedId)
    ?? after.find(p => p.player === player && old.has(p.id) && changed(old.get(p.id)!, p));
  const was = now && old.get(now.id);
  if (!now || !was) return null;

  const left = new Map(after.map(p => [p.id, p]));
  const to = cellsOf(now);
  const hit = without(
    before.filter(p => p.player !== player && (left.get(p.id)?.hp ?? 0) < p.hp).map(p => ({ row: p.row, col: p.col })),
    to,
  );
  if (!changed(was, now) && !hit.length) return null;

  const did: LastMove['did'] = [];
  for (const p of before) {
    if (p.player === player) continue;
    const q = left.get(p.id);
    if (!q) did.push({ what: 'took', type: p.type });
    else if (q.hp < p.hp) did.push({ what: 'damaged', type: p.type });
    else if (now.paralyzing === p.id && was.paralyzing !== p.id) did.push({ what: 'froze', type: p.type });
  }
  const friend = now.shielding && now.shielding !== was.shielding ? left.get(now.shielding) : undefined;
  if (friend) did.push({ what: 'shielded', type: friend.type });

  return {
    player,
    type: now.type,
    from: without(cellsOf(was), to),
    to,
    hit,
    path: same(was, now) ? null : { from: { row: was.row, col: was.col }, to: { row: now.row, col: now.col } },
    did,
  };
}

export function lastMove({ history, pieces }: Pick<GameState, 'history' | 'pieces'>): LastMove | null {
  /** The snapshot the turn ending at `i` started from. An ant can take two
   *  steps (move, then End Turn) before the turn passes. */
  const startOf = (i: number) => {
    let s = i - 1;
    while (s > 0 && history[s - 1].currentPlayer === history[s].currentPlayer) s--;
    return s;
  };
  let end = history.length - 1;
  if (end < 1) return null;

  // The turn didn't pass: a winning move, or an ant that may still turn (or
  // be taken back), so compare with the pieces as they stand.
  if (history[end].currentPlayer === history[end - 1].currentPlayer) {
    const start = startOf(end);
    const move = compare(history[start].pieces, pieces, history[start].currentPlayer, history[end].movedId);
    if (move) return move;
    end = start;
    if (end < 1) return null;
  }
  const start = startOf(end);
  return compare(history[start].pieces, history[end].pieces, history[start].currentPlayer, history[end].movedId);
}

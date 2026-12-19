// What the game's creator has taught the bots. A rating is stored against a
// position and the position the bot's turn led to, so it also covers other
// ways of playing the same turn.

import type { AiLevel, HistorySnapshot } from './types';
import type { PuzzleMove } from './puzzleTypes';
import { Pos, generateMoves, play, posFromPieces, toPuzzleMove } from './fastEngine';
import { positionKey } from './search';

export type BotRating = 'good' | 'weak';

export interface BotLesson {
  level: AiLevel;
  /** positionKey before and after the bot's turn. */
  before: string;
  after: string;
  rating: BotRating;
}

const STRENGTH: Record<AiLevel, number> = { butterfly: 0, monkey: 1, lion: 2 };

/** The lessons that matter to this level here. A move too weak for one level
 *  is too weak for the stronger ones; a good one is only copied by the level
 *  that played it, or Easy would pick up Hard's moves. */
export function lessonsFor(lessons: readonly BotLesson[], level: AiLevel, before: string) {
  const good = new Set<string>(), weak = new Set<string>();
  for (const l of lessons) {
    if (l.before !== before) continue;
    if (l.rating === 'weak' && STRENGTH[l.level] <= STRENGTH[level]) weak.add(l.after);
    if (l.rating === 'good' && l.level === level) good.add(l.after);
  }
  // The level's own rating wins when two levels were rated differently.
  for (const key of Array.from(good)) weak.delete(key);
  return { good, weak };
}

export interface BotTurn {
  before: HistorySnapshot;
  after: HistorySnapshot;
  move: PuzzleMove;
  beforeKey: string;
  afterKey: string;
}

/** The bot's (player 2's) latest finished turn at or before a history entry. */
export function botTurnAt(history: readonly HistorySnapshot[], index: number): BotTurn | null {
  for (let end = Math.min(index, history.length - 1); end > 0; end--) {
    if (history[end - 1].currentPlayer !== 2) continue;
    // An ant's move and the end of its turn are separate entries.
    let start = end - 1;
    while (start > 0 && history[start - 1].currentPlayer === 2) start--;
    const turn = turnBetween(history[start], history[end]);
    if (turn) return turn;
  }
  return null;
}

function turnBetween(before: HistorySnapshot, after: HistorySnapshot): BotTurn | null {
  const root = posFromPieces(before.pieces, before.currentPlayer);
  const end = posFromPieces(after.pieces, after.currentPlayer);
  const afterKey = positionKey(end);
  const moves = new Int32Array(2048), child = new Pos();
  const n = generateMoves(root, moves, 'all');
  for (let i = 0; i < n; i++) {
    child.copyFrom(root);
    play(child, moves[i]);
    if (child.winner < 0 && child.side !== end.side) continue;
    const childKey = positionKey(child);
    child.side = end.side; // a winning move ends the game before the turn passes
    if (positionKey(child) !== afterKey) continue;
    return {
      before, after, afterKey: childKey, beforeKey: positionKey(root),
      move: toPuzzleMove(before.pieces.map(p => p.id), moves[i]),
    };
  }
  return null;
}

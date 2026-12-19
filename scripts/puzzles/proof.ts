// Proves a puzzle with the real rules in src/game: the right move, then every
// legal reply and how it loses. The fast solver only suggests the moves.

import type { GameState } from '../../src/game/types';
import { puzzleSnapshotToState, type PuzzleMove, type PuzzleSnapshotV1, type SolutionNode, movesEqual } from '../../src/game/puzzleTypes';
import { enumerateLegalMoves, isLegalMove, movesToWin, simulatePuzzleMove, type PrincipalPly } from '../../src/game/puzzleValidator';
import { posFromPieces, toPuzzleMove } from '../../src/game/fastEngine';
import { distance, winningMoves } from './solver';

export interface PackPuzzle {
  /** Player 1 wins in this many of their own moves. */
  moves: number;
  difficulty: 1 | 2 | 3 | 4 | 5;
  title: { en: string; ar: string };
  flavour: { en: string; ar: string };
  position: PuzzleSnapshotV1;
  /** Both sides' moves, starting with player 1. */
  line: PuzzleMove[];
}

export interface Proof { tree: SolutionNode; principal: PrincipalPly[] }

const posOf = (s: GameState) => posFromPieces(s.pieces, s.currentPlayer);

export function prove(p: PackPuzzle): Proof {
  const start = puzzleSnapshotToState(p.position);
  const tree = attackerNode(start, p.moves, p.line);
  if (movesToWin(tree) !== p.moves) throw new Error('the longest defence is not the main line');
  return { tree, principal: p.line.map((move, i) => ({ side: i % 2 ? 'defender' as const : 'attacker' as const, move })) };
}

function attackerNode(state: GameState, left: number, line: PuzzleMove[]): SolutionNode {
  const ids = state.pieces.map(q => q.id);
  const pos = posOf(state);
  const need = distance(pos, left);
  if (!need) throw new Error(`no win within ${left}`);
  const right = winningMoves(pos, line.length ? left : need).map(m => toPuzzleMove(ids, m));
  if (line.length) {
    // On the main line the player must find this exact move, so it has to be
    // the only one that works.
    if (need !== left || right.length !== 1 || !movesEqual(right[0], line[0])) throw new Error('the main line is not the only answer');
  }
  const move = right[0];
  if (!isLegalMove(state, state.currentPlayer, move)) throw new Error('illegal move');
  const next = simulatePuzzleMove(state, move);
  if (next.phase === 'won') {
    if (next.winner !== state.currentPlayer) throw new Error('wrong winner');
    return { type: 'attacker', move, defenderBranches: [{ reply: null, next: { type: 'kill' } }] };
  }
  const replies = enumerateLegalMoves(next, next.currentPlayer);
  if (!replies.length) throw new Error('stalemate');
  const branches = replies.map(reply => {
    const onLine = line.length > 1 && movesEqual(reply, line[1]);
    const after = simulatePuzzleMove(next, reply);
    if (after.phase === 'won') throw new Error('the defender wins');
    return { reply, next: attackerNode(after, left - 1, onLine ? line.slice(2) : []), onLine };
  });
  if (line.length > 1 && !branches.some(b => b.onLine)) throw new Error('the main line has an illegal reply');
  // The game always answers with the first branch.
  branches.sort((a, b) => Number(b.onLine) - Number(a.onLine) || movesToWin(b.next) - movesToWin(a.next));
  return { type: 'attacker', move, defenderBranches: branches.map(({ reply, next: n }) => ({ reply, next: n })) };
}

/** The same proof without the side branches. The game only ever walks the
 *  first one, and a full tree can run to megabytes loaded on every move. */
export function mainBranch(node: SolutionNode): SolutionNode {
  if (node.type === 'kill') return node;
  const [first] = node.defenderBranches;
  return { ...node, defenderBranches: [{ reply: first.reply, next: mainBranch(first.next) }] };
}

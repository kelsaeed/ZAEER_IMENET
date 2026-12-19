// AI safety tests. Node's built-in runner; run with:
//
//   npx tsx --test src/game/ai.test.ts
//
// The bots vary their play on purpose, so these tests only name a move when
// the position has one clear answer. Otherwise they check the contract the
// game relies on: a real, legal turn, never out of turn, and no blunder a
// beginner would spot.

import { test } from 'node:test';
import { strict as assert } from 'node:assert';

import { chooseAiMove } from './ai';
import { enumerateLegalMoves, isLegalMove, simulatePuzzleMove } from './puzzleValidator';
import { createInitialState } from './initialState';
import { posFromPieces } from './fastEngine';
import { evaluate } from './search';
import type { GamePiece, GameState, AiLevel } from './types';
import type { PuzzleMove } from './puzzleTypes';
import { piece, makeState } from './testHelpers';

const LEVELS: AiLevel[] = ['butterfly', 'monkey', 'lion'];

/** A fresh full-army game with player 2 (the AI side) to move. */
function aiToMove(): GameState {
  return { ...createInitialState(), phase: 'playing', currentPlayer: 2 };
}

function assertLegal(state: GameState, move: PuzzleMove) {
  assert.ok(isLegalMove(state, state.currentPlayer, move), `not legal: ${JSON.stringify(move)}`);
}

test('every difficulty returns a legal, well-formed move on the opening', () => {
  for (const level of LEVELS) {
    const state = aiToMove();
    const move = chooseAiMove(state, 2, level);
    assert.ok(move, `${level} returned no move on a fresh board`);
    assertLegal(state, move!);
  }
});

test('AI returns null for a finished game', () => {
  const won: GameState = { ...aiToMove(), phase: 'won', winner: 2 };
  for (const level of LEVELS) {
    assert.equal(chooseAiMove(won, 2, level), null);
  }
});

test('AI returns null when it is not its turn', () => {
  const oppToMove: GameState = { ...aiToMove(), currentPlayer: 1 };
  for (const level of LEVELS) {
    assert.equal(chooseAiMove(oppToMove, 2, level), null);
  }
});

test('AI takes an obvious immediate win (lion onto the throne)', () => {
  // p2 lion one orthogonal step from a throne cell. Moving onto it wins, so
  // every level must pick it.
  const state = makeState([
    piece({ id: 'L2', type: 'lion', player: 2, row: 7, col: 6 }),
    piece({ id: 'L1', type: 'lion', player: 1, row: 15, col: 1 }),
  ], 2);
  for (const level of LEVELS) {
    const move = chooseAiMove(state, 2, level);
    assert.ok(move, `${level} found no move`);
    assert.equal(move!.pieceId, 'L2', `${level} did not move the lion`);
    assert.deepEqual(move!.target, { row: 7, col: 7 }, `${level} did not step onto the throne`);
  }
});

test('the chosen move is always legal across many random opening picks', () => {
  for (let i = 0; i < 10; i++) {
    const state = aiToMove();
    const move = chooseAiMove(state, 2, 'butterfly');
    assert.ok(move, 'no move on the opening');
    assertLegal(state, move!);
  }
});

/** A quiet far-off piece each, so nobody is out of moves. */
const spare: GamePiece[] = [
  piece({ id: 'spare1', type: 'monkey', player: 1, row: 15, col: 15 }),
  piece({ id: 'spare2', type: 'monkey', player: 2, row: 0, col: 15 }),
];

test('every level saves its last lion from capture', () => {
  // The elephant reaches the lion along the open row.
  const state = makeState([
    piece({ id: 'L2', type: 'lion', player: 2, row: 2, col: 2 }),
    piece({ id: 'E1', type: 'elephant', player: 1, row: 2, col: 6 }),
    piece({ id: 'L1', type: 'lion', player: 1, row: 14, col: 1 }),
    ...spare,
  ], 2);
  for (const level of LEVELS) {
    for (let i = 0; i < 5; i++) {
      const after = simulatePuzzleMove(state, chooseAiMove(state, 2, level)!);
      const lost = enumerateLegalMoves(after, 1).some(m => simulatePuzzleMove(after, m).phase === 'won');
      assert.ok(!lost, `${level} let its lion be taken`);
    }
  }
});

test('every level stops a lion that is one step from the throne', () => {
  // Only by capturing it: the bot's lion stands next to it.
  const state = makeState([
    piece({ id: 'L1', type: 'lion', player: 1, row: 8, col: 5 }),
    piece({ id: 'L2', type: 'lion', player: 2, row: 8, col: 4 }),
    ...spare,
  ], 2);
  for (const level of LEVELS) {
    const move = chooseAiMove(state, 2, level)!;
    assert.deepEqual([move.pieceId, move.target], ['L2', { row: 8, col: 5 }], level);
  }
});

test('medium and hard protect the second lion too', () => {
  // The first lion in the list is safe in its corner; the other one is under
  // attack and can simply step away.
  const state = makeState([
    piece({ id: 'L2a', type: 'lion', player: 2, row: 0, col: 1 }),
    piece({ id: 'L2b', type: 'lion', player: 2, row: 3, col: 10 }),
    piece({ id: 'E1', type: 'elephant', player: 1, row: 3, col: 14 }),
    piece({ id: 'L1', type: 'lion', player: 1, row: 14, col: 1 }),
    ...spare,
  ], 2);
  for (const level of ['monkey', 'lion'] as const) {
    const after = simulatePuzzleMove(state, chooseAiMove(state, 2, level)!);
    for (const reply of enumerateLegalMoves(after, 1)) {
      const end = simulatePuzzleMove(after, reply);
      assert.equal(end.pieces.filter(p => p.type === 'lion' && p.player === 2).length, 2, level);
    }
  }
});

test('an elephant gains nothing by charging into the enemy back rows at the start', () => {
  const start = aiToMove();
  const worth = (row: number) =>
    -evaluate(posFromPieces(start.pieces.map(p => (p.id === 'elephant_p2_1' ? { ...p, row } : p)), 1));
  for (const row of [13, 14]) assert.ok(worth(row) <= worth(9), `row ${row}`);
});

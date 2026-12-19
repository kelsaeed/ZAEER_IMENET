// The creator's ratings: finding the bot's turn in a game's history, and
// what each level does with a move rated good or weak.

import { test } from 'node:test';
import { strict as assert } from 'node:assert';

import { chooseAiMove } from './ai';
import { botTurnAt, lessonsFor, type BotLesson } from './botLessons';
import { posFromPieces } from './fastEngine';
import { positionKey } from './search';
import { createInitialState } from './initialState';
import { enumerateLegalMoves, simulatePuzzleMove } from './puzzleValidator';
import { piece, makeState } from './testHelpers';
import type { GameState } from './types';
import type { PuzzleMove } from './puzzleTypes';

const keyOf = (s: GameState) => positionKey(posFromPieces(s.pieces, s.currentPlayer));

/** Repeatable "random" picks. */
function picker(seed: number) {
  let x = seed * 7919 + 1;
  return <T>(list: T[]): T => list[(x = (x * 48271) % 2147483647) % list.length];
}

test('every bot turn is found in the history, ant turns and wins included', () => {
  let turns = 0, wins = 0, antTurns = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const pick = picker(seed);
    let state: GameState = { ...createInitialState(), phase: 'playing' };
    // Few pieces and lions near the throne in half the games, so some end.
    if (seed % 2) {
      state = makeState([
        piece({ id: 'L2', type: 'lion', player: 2, row: 7, col: 6 }),
        piece({ id: 'A2', type: 'ant', player: 2, row: 3, col: 3, orientation: 'vertical' }),
        piece({ id: 'E1', type: 'elephant', player: 1, row: 12, col: 12 }),
        piece({ id: 'L1', type: 'lion', player: 1, row: 15, col: 1 }),
      ], 1);
      state = { ...state, history: [{ pieces: state.pieces, currentPlayer: 1, lastAction: state.lastAction, turn: state.turn }] };
    }
    for (let ply = 0; ply < 40 && state.phase === 'playing'; ply++) {
      const bot = state.currentPlayer === 2;
      const before = state;
      const moves = enumerateLegalMoves(state, state.currentPlayer);
      // Bots take a win when they see one; let this one look in some games.
      const win = bot && seed % 4 === 1 ? moves.find(m => simulatePuzzleMove(before, m).phase === 'won') : undefined;
      const move: PuzzleMove = win ?? pick(moves);
      state = simulatePuzzleMove(state, move);
      if (!bot) continue;
      const turn = botTurnAt(state.history, state.history.length - 1);
      assert.ok(turn, `seed ${seed}: lost the turn ${JSON.stringify(move)}`);
      assert.equal(turn.beforeKey, keyOf(before));
      assert.deepEqual(simulatePuzzleMove(before, turn.move).pieces, state.pieces);
      turns++;
      if (state.phase === 'won') wins++;
      if (before.pieces.find(p => p.id === move.pieceId)!.type === 'ant') antTurns++;
    }
  }
  assert.ok(turns > 100 && wins > 0 && antTurns > 5, `${turns} turns, ${wins} wins, ${antTurns} ant turns`);
});

test('while the bot thinks, or a human move is on the board, its previous turn is the one to rate', () => {
  const pick = picker(5);
  let state: GameState = { ...createInitialState(), phase: 'playing' };
  assert.equal(botTurnAt(state.history, 0), null);
  const step = () => { state = simulatePuzzleMove(state, pick(enumerateLegalMoves(state, state.currentPlayer).filter(m => !m.rotateOnly))); };
  step();
  assert.equal(botTurnAt(state.history, state.history.length - 1), null);
  step();
  const own = botTurnAt(state.history, state.history.length - 1);
  step();
  assert.equal(botTurnAt(state.history, state.history.length - 1)?.afterKey, own!.afterKey);
});

test('weak counts for that level and up, good only for its own level', () => {
  const lesson = (level: BotLesson['level'], rating: BotLesson['rating']): BotLesson => ({ level, rating, before: 'a', after: `${level}-${rating}` });
  const all = [lesson('butterfly', 'weak'), lesson('monkey', 'good'), lesson('lion', 'weak')];
  assert.deepEqual(Array.from(lessonsFor(all, 'butterfly', 'a').weak), ['butterfly-weak']);
  assert.deepEqual(Array.from(lessonsFor(all, 'monkey', 'a').good), ['monkey-good']);
  assert.deepEqual(Array.from(lessonsFor(all, 'lion', 'a').weak), ['butterfly-weak', 'lion-weak']);
  assert.equal(lessonsFor(all, 'lion', 'a').good.size, 0);
  assert.equal(lessonsFor(all, 'lion', 'elsewhere').weak.size, 0);
});

test('a bot drops a move rated weak and plays one rated good', () => {
  const state: GameState = { ...createInitialState(), phase: 'playing', currentPlayer: 2 };
  const before = keyOf(state);
  const lessons: BotLesson[] = [];
  for (let i = 0; i < 6; i++) {
    const after = keyOf(simulatePuzzleMove(state, chooseAiMove(state, 2, 'butterfly', lessons)!));
    assert.ok(!lessons.some(l => l.after === after), 'played a move rated weak');
    lessons.push({ level: 'butterfly', before, after, rating: 'weak' });
  }
  const odd = enumerateLegalMoves(state, 2).filter(m => !m.rotateOnly)[0];
  const after = keyOf(simulatePuzzleMove(state, odd));
  const taught: BotLesson[] = [{ level: 'butterfly', before, after, rating: 'good' }];
  assert.equal(keyOf(simulatePuzzleMove(state, chooseAiMove(state, 2, 'butterfly', taught)!)), after);
});

test('ratings never cost a bot the game', () => {
  // One step from the throne: it wins, even if that was rated weak and
  // something else good.
  const winning = makeState([
    piece({ id: 'L2', type: 'lion', player: 2, row: 7, col: 6 }),
    piece({ id: 'L1', type: 'lion', player: 1, row: 15, col: 1 }),
  ], 2);
  const before = keyOf(winning);
  const lessons = enumerateLegalMoves(winning, 2).map((m): BotLesson => {
    const end = simulatePuzzleMove(winning, m);
    return { level: 'butterfly', before, after: keyOf({ ...end, currentPlayer: end.phase === 'won' ? 2 : 1 }), rating: end.phase === 'won' ? 'weak' : 'good' };
  });
  for (const level of ['butterfly', 'monkey', 'lion'] as const) {
    assert.equal(simulatePuzzleMove(winning, chooseAiMove(winning, 2, level, lessons)!).winner, 2, level);
  }

  // The only move that doesn't lose was rated weak: it is played anyway.
  const threatened = makeState([
    piece({ id: 'L1', type: 'lion', player: 1, row: 8, col: 5 }),
    piece({ id: 'L2', type: 'lion', player: 2, row: 8, col: 4 }),
    piece({ id: 's1', type: 'monkey', player: 1, row: 15, col: 15 }),
    piece({ id: 's2', type: 'monkey', player: 2, row: 0, col: 15 }),
    piece({ id: 'L1b', type: 'lion', player: 1, row: 15, col: 1 }),
  ], 2);
  const save = enumerateLegalMoves(threatened, 2).find(m => m.pieceId === 'L2' && m.target.col === 5)!;
  const taught: BotLesson[] = [{ level: 'butterfly', before: keyOf(threatened), after: keyOf(simulatePuzzleMove(threatened, save)), rating: 'weak' }];
  const played = chooseAiMove(threatened, 2, 'lion', taught)!;
  assert.deepEqual([played.pieceId, played.target], ['L2', { row: 8, col: 5 }]);
});

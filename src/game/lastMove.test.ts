import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lastMove } from './lastMove';
import { applyMove } from './logic';
import { historyReviewState, reduceCellClick, reduceEndTurn, reduceRotateAntTo } from './interactions';
import { makeState, piece } from './testHelpers';
import type { GameState } from './types';

const lions = () => [
  piece({ id: 'L1', type: 'lion', player: 1, row: 15, col: 0 }),
  piece({ id: 'L2', type: 'lion', player: 2, row: 0, col: 15 }),
];
const at = (row: number, col: number) => ({ row, col });

test('nothing to show before the first move', () => {
  assert.equal(lastMove(makeState(lions())), null);
});

test('a move shows where it came from and where it went', () => {
  assert.deepEqual(lastMove(applyMove(makeState(lions()), 'L1', 14, 0)), {
    player: 1, type: 'lion', did: [], from: [at(15, 0)], to: [at(14, 0)], hit: [], path: { from: at(15, 0), to: at(14, 0) },
  });
});

test('it stays up while the other player picks a piece', () => {
  const moved = applyMove(makeState(lions()), 'L1', 14, 0);
  assert.deepEqual(lastMove(reduceCellClick(moved, 0, 15)), lastMove(moved));
});

test('reviewing an older move shows that move, not the newest', () => {
  const one = applyMove(makeState(lions()), 'L1', 14, 0);
  const two = applyMove(one, 'L2', 1, 15);
  assert.equal(lastMove(two)?.player, 2);
  assert.deepEqual(lastMove(historyReviewState(two, 1)), lastMove(one));
  assert.equal(lastMove(historyReviewState(two, 0)), null);
});

test('taking a piece ends on its square', () => {
  const s = makeState([...lions(), piece({ id: 'E1', type: 'elephant', player: 1, row: 5, col: 2 }), piece({ id: 'M2', type: 'monkey', player: 2, row: 5, col: 9 })]);
  const m = lastMove(applyMove(s, 'E1', 5, 9));
  assert.deepEqual([m?.from, m?.to, m?.hit], [[at(5, 2)], [at(5, 9)], []]);
});

test('a hit that leaves the target alive marks the target too, even from next door', () => {
  const s = makeState([
    ...lions(),
    piece({ id: 'E1', type: 'elephant', player: 1, row: 5, col: 2 }),
    piece({ id: 'E2', type: 'elephant', player: 2, row: 5, col: 9 }),
  ]);
  const far = lastMove(applyMove(s, 'E1', 5, 9));
  assert.deepEqual([far?.from, far?.to, far?.hit], [[at(5, 2)], [at(5, 8)], [at(5, 9)]]);

  const close = makeState(s.pieces.map(p => (p.id === 'E1' ? { ...p, col: 8 } : p)));
  const near = lastMove(applyMove(close, 'E1', 5, 9));
  assert.deepEqual([near?.from, near?.to, near?.hit, near?.path], [[], [at(5, 8)], [at(5, 9)], null]);
});

test('a winning move is shown, though the turn never passes', () => {
  const s = makeState([...lions(), piece({ id: 'E1', type: 'elephant', player: 1, row: 0, col: 3 })]);
  const before = applyMove(applyMove(s, 'L1', 14, 0), 'L2', 0, 14);
  const won = applyMove(before, 'E1', 0, 14);
  assert.equal(won.phase, 'won');
  assert.deepEqual([lastMove(won)?.player, lastMove(won)?.from], [1, [at(0, 3)]]);
});

const withAnt = () => {
  const s = makeState([...lions(), piece({ id: 'A1', type: 'ant', player: 1, row: 12, col: 5, orientation: 'horizontal' })], 2);
  return applyMove(s, 'L2', 1, 15);
};
const firstAntStep = (s: GameState) => {
  const picked = reduceCellClick(s, 12, 5);
  const target = picked.validMoves[0];
  return { target, moved: reduceCellClick(picked, target.row, target.col) };
};

test('an ant counts as one move: step, turn, then End Turn', () => {
  const { target, moved } = firstAntStep(withAnt());
  assert.deepEqual(lastMove(moved)?.path, { from: at(12, 5), to: target });
  const turned = reduceRotateAntTo(moved, moved.validRotations[0]);
  const done = lastMove(reduceEndTurn(turned));
  assert.equal(done?.player, 1);
  assert.deepEqual(done?.path, { from: at(12, 5), to: target });
  assert.equal(done?.to.length, 3);
});

test('an ant that only turns shows its new squares', () => {
  const picked = reduceCellClick(withAnt(), 12, 5);
  const done = lastMove(reduceEndTurn(reduceRotateAntTo(picked, 'vertical')));
  assert.equal(done?.path, null);
  assert.deepEqual([done?.from.length, done?.to.length], [2, 3]);
});

test('taking an ant step back brings back the move before it', () => {
  const start = withAnt();
  const { moved } = firstAntStep(start);
  const back = reduceCellClick(moved, 7, 0);
  assert.equal(back.antMovedThisTurn, false);
  assert.deepEqual(lastMove(back), lastMove(start));
});

test('it tells what the piece did: took, damaged, paralysed, shielded', () => {
  const s = makeState([
    ...lions(),
    piece({ id: 'E1', type: 'elephant', player: 1, row: 5, col: 2 }),
    piece({ id: 'B1', type: 'bat', player: 1, row: 12, col: 12 }),
    piece({ id: 'U1', type: 'butterfly', player: 1, row: 13, col: 2 }),
    piece({ id: 'M2', type: 'monkey', player: 2, row: 5, col: 9 }),
    piece({ id: 'E2', type: 'elephant', player: 2, row: 11, col: 2 }),
    piece({ id: 'A2', type: 'monkey', player: 2, row: 10, col: 10 }),
  ]);
  const did = (id: string, r: number, c: number) => lastMove(applyMove(s, id, r, c))?.did;
  assert.deepEqual(did('E1', 5, 9), [{ what: 'took', type: 'monkey' }]);
  assert.deepEqual(did('E1', 11, 2), [{ what: 'damaged', type: 'elephant' }]);
  assert.deepEqual(did('B1', 10, 10), [{ what: 'froze', type: 'monkey' }]);
  assert.deepEqual(did('U1', 15, 0), [{ what: 'shielded', type: 'lion' }]);
});

test('a quiet move after a capture does not repeat the capture', () => {
  const s = makeState([...lions(), piece({ id: 'E1', type: 'elephant', player: 1, row: 5, col: 2 }), piece({ id: 'M2', type: 'monkey', player: 2, row: 5, col: 9 })]);
  const took = applyMove(s, 'E1', 5, 9);
  assert.equal(took.lastAction.key, 'action.eliminated');
  const quiet = applyMove(took, 'L2', 1, 15);
  assert.equal(quiet.lastAction.key, 'action.moved');
  assert.deepEqual(lastMove(quiet)?.did, []);
});

test('games saved before the mover was recorded still work', () => {
  const moved = applyMove(makeState(lions()), 'L1', 14, 0);
  const old = { ...moved, history: moved.history.map(({ movedId: _, ...h }) => h) };
  assert.deepEqual(lastMove(old), lastMove(moved));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cursorAfterMoves, resolveSubmission } from '../../src/lib/puzzles/session';
import { parsePuzzleSnapshot, puzzleSnapshotToState, type PuzzleMove } from '../../src/game/puzzleTypes';
import { simulatePuzzleMove } from '../../src/game/puzzleValidator';
import pack from './pack.json';
import { mainBranch, prove, type PackPuzzle } from './proof';
import { budget } from './solver';

const puzzles = pack as PackPuzzle[];

test('every puzzle has one answer, and no defence gets out of it', () => {
  budget(Infinity, true); // look at every move, not only the threatening ones
  for (const p of puzzles) assert.doesNotThrow(() => prove(p), p.title.en);
});

test('playing the answer the way the site does solves the puzzle', () => {
  for (const p of puzzles) {
    const tree = mainBranch(prove(p).tree);
    let state = puzzleSnapshotToState(parsePuzzleSnapshot(p.position));
    const played: PuzzleMove[] = [];
    let solved = false;
    for (let i = 0; i < p.line.length; i += 2) {
      const result = resolveSubmission(cursorAfterMoves(tree, played), p.line[i]);
      assert.ok(result.correct, p.title.en);
      played.push(p.line[i]);
      state = simulatePuzzleMove(state, p.line[i]);
      if (result.defenderReply) state = simulatePuzzleMove(state, result.defenderReply);
      solved = !!result.solved;
    }
    assert.ok(solved && state.phase === 'won' && state.winner === 1, p.title.en);
    assert.equal(played.length, p.moves);
  }
});

test('titles and hints are there in both languages, and no puzzle repeats', () => {
  for (const p of puzzles) for (const s of [p.title.en, p.title.ar, p.flavour.en, p.flavour.ar]) assert.ok(s.trim());
  assert.equal(new Set(puzzles.map(p => JSON.stringify(p.position))).size, puzzles.length);
});

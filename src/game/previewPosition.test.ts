// Start-screen board preview. Run with: npx tsx --test src/game/previewPosition.test.ts
//
// The preview is played through the real rules; if a rule change makes a
// scripted move illegal the script skips it, but the board should still
// look like a game in progress with a piece in hand.

import { test } from 'node:test';
import { strict as assert } from 'node:assert';

import { createInitialState } from './initialState';
import { previewPosition } from './previewPosition';

test('preview plays the opening and leaves the monkey selected with moves', () => {
  const s = previewPosition();
  const start = createInitialState();
  const moved = s.pieces.filter(p => {
    const orig = start.pieces.find(o => o.id === p.id)!;
    return orig.row !== p.row || orig.col !== p.col;
  });
  assert.ok(moved.length >= 6, `only ${moved.length} pieces moved`);
  assert.ok(s.turn >= 6, `turn is ${s.turn}`);
  assert.equal(s.selectedPieceId, 'monkey_p1_1');
  assert.ok(s.validMoves.length > 0);
  assert.equal(s.phase, 'playing');
});

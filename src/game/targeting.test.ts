// Smart touch targeting. Run with: npx tsx --test src/game/targeting.test.ts
//
// Pins the behaviour players rely on: a near-miss snaps to the cell they
// meant, an exact tap is never overridden, a tap far from anything still
// lands where it fell (so deselecting works), ant wings route to the
// ant's centre, and the flipped board maps back to real coordinates.

import { test } from 'node:test';
import { strict as assert } from 'node:assert';

import { buildIntentMap, pickTarget } from './targeting';
import { piece, makeState } from './testHelpers';

const lions = () => [
  piece({ id: 'L1', type: 'lion', player: 1, row: 15, col: 0 }),
  piece({ id: 'L2', type: 'lion', player: 2, row: 0, col: 15 }),
];

// Centre of display cell (r, c) in cell units.
const at = (r: number, c: number, dx = 0, dy = 0) => [c + 0.5 + dx, r + 0.5 + dy] as const;

test('touch near your own piece picks the piece, not the empty cell under the finger', () => {
  const state = makeState([...lions(), piece({ id: 'M1', type: 'monkey', player: 1, row: 10, col: 5 })]);
  const map = buildIntentMap(state, 1);
  // Finger lands in the empty cell to the right of the monkey, near its edge.
  const [x, y] = at(10, 6, -0.3, 0);
  const hit = pickTarget(x, y, 'touch', map);
  assert.deepEqual([hit?.row, hit?.col, hit?.intent], [10, 5, 'own']);
});

test('with a piece selected, a near-miss snaps to the legal move', () => {
  const base = makeState([...lions(), piece({ id: 'M1', type: 'monkey', player: 1, row: 10, col: 5 })]);
  const state = { ...base, selectedPieceId: 'M1', validMoves: [{ row: 8, col: 5 }] };
  const map = buildIntentMap(state, 1);
  const [x, y] = at(8, 6, -0.25, 0.2); // empty neighbour of the target
  const hit = pickTarget(x, y, 'touch', map);
  assert.deepEqual([hit?.row, hit?.col, hit?.intent], [8, 5, 'move']);
});

test('an exact tap on a legal move is never pulled to a neighbour', () => {
  const base = makeState([...lions(), piece({ id: 'M1', type: 'monkey', player: 1, row: 10, col: 5 })]);
  const state = { ...base, selectedPieceId: 'M1', validMoves: [{ row: 9, col: 5 }, { row: 9, col: 6 }] };
  const map = buildIntentMap(state, 1);
  const [x, y] = at(9, 6, 0.05, 0);
  const hit = pickTarget(x, y, 'touch', map);
  assert.deepEqual([hit?.row, hit?.col], [9, 6]);
});

test('a tap far from anything stays on the cell under the finger', () => {
  const state = makeState(lions());
  const map = buildIntentMap(state, 1);
  const [x, y] = at(7, 3);
  const hit = pickTarget(x, y, 'touch', map);
  assert.deepEqual([hit?.row, hit?.col, hit?.intent], [7, 3, 'none']);
});

test('the opponent pieces do not attract taps', () => {
  const state = makeState([...lions(), piece({ id: 'B2', type: 'bat', player: 2, row: 4, col: 4 })]);
  const map = buildIntentMap(state, 1);
  const [x, y] = at(4, 5, -0.3, 0);
  const hit = pickTarget(x, y, 'touch', map);
  assert.deepEqual([hit?.row, hit?.col], [4, 5]);
});

test('a mouse only snaps on a near-miss, not from a full cell away', () => {
  const state = makeState([...lions(), piece({ id: 'M1', type: 'monkey', player: 1, row: 10, col: 5 })]);
  const map = buildIntentMap(state, 1);
  const [x, y] = at(10, 7); // two cells away
  assert.deepEqual([pickTarget(x, y, 'mouse', map)?.col], [7]);
  const [nx, ny] = at(10, 6, -0.42, 0); // just past the monkey's edge
  assert.deepEqual([pickTarget(nx, ny, 'mouse', map)?.col], [5]);
});

test('an ant wing routes the click to the ant centre', () => {
  const ant = piece({ id: 'A1', type: 'ant', player: 1, row: 12, col: 6, orientation: 'horizontal' });
  const state = makeState([...lions(), ant]);
  const map = buildIntentMap(state, 1);
  assert.equal(map.at(12, 7), 'own');
  assert.deepEqual(map.clickCellFor(12, 7), { row: 12, col: 6 });
  assert.deepEqual(map.clickCellFor(3, 3), { row: 3, col: 3 });
});

test('the flipped board maps the screen back to real coordinates', () => {
  const state = makeState([...lions(), piece({ id: 'M2', type: 'monkey', player: 2, row: 2, col: 3 })], 2);
  const map = buildIntentMap(state, 2);
  // Flipped: board (2,3) is drawn at display (13,12).
  const [x, y] = at(13, 12, 0.1, -0.1);
  const hit = pickTarget(x, y, 'touch', map, true);
  assert.deepEqual([hit?.row, hit?.col, hit?.intent], [2, 3, 'own']);
});

test('the pointer well outside the board picks nothing', () => {
  const map = buildIntentMap(makeState(lions()), 1);
  assert.equal(pickTarget(-5, 3, 'touch', map), null);
});

import { projectTilt, unprojectTilt } from './targeting';

test('the tilt inverse puts every screen point back on the flat board', () => {
  const tilt = { angle: 22, perspective: 1800, scale: 0.93 };
  for (const [x, y] of [[0, 0], [-400, -400], [400, 400], [-380, 390], [123, -77]]) {
    const s = projectTilt(x, y, tilt);
    const back = unprojectTilt(s.x, s.y, tilt);
    assert.ok(Math.abs(back.x - x) < 1e-6 && Math.abs(back.y - y) < 1e-6, `${x},${y}`);
  }
  // The far edge is drawn narrower than the near edge, as on a real table.
  const far = projectTilt(400, -400, tilt).x;
  const near = projectTilt(400, 400, tilt).x;
  assert.ok(far < near);
});

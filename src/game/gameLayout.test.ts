import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeGameLayout } from './gameLayout';
import { BOARD_SPAN_CELLS, TILT_HEIGHT } from './constants';

test('wide desktop splits the HUD into two rails and fills the height', () => {
  const l = computeGameLayout(1917, 877, { tilt: true });
  assert.equal(l.mode, 'split');
  // The board is height-bound: its leaned height fits under the top bar.
  assert.ok(l.cellSize * BOARD_SPAN_CELLS * TILT_HEIGHT <= 877 - 56 - 24);
  assert.ok(l.cellSize >= 50, `cell ${l.cellSize} should be at least 50 on a 1917x877 window`);
  // Leftover width goes to the rails, within their bounds.
  assert.ok(l.railWidth >= 288 && l.railWidth <= 420);
});

test('everything fits across the width on desktop layouts', () => {
  for (const [w, h] of [[1280, 720], [1366, 768], [1440, 900], [1920, 1080], [2560, 1440]]) {
    const l = computeGameLayout(w, h, { tilt: true });
    const rails = l.mode === 'split' ? 2 : 1;
    const used = 24 * 2 + l.cellSize * BOARD_SPAN_CELLS + (l.railWidth + 24) * rails;
    assert.ok(used <= w + 1, `${w}x${h}: ${used} > ${w}`);
  }
});

test('the lean buys a bigger board in the same height', () => {
  const flat = computeGameLayout(1600, 900, { tilt: false });
  const lean = computeGameLayout(1600, 900, { tilt: true });
  assert.ok(lean.cellSize > flat.cellSize);
});

test('laptops get one rail, phones stack', () => {
  assert.equal(computeGameLayout(1100, 800, { tilt: true }).mode, 'side');
  const phone = computeGameLayout(390, 844, { tilt: true });
  assert.equal(phone.mode, 'stack');
  assert.ok(phone.cellSize * BOARD_SPAN_CELLS <= 390);
});

test('short-wide laptops trade the second rail for a bigger board', () => {
  const l = computeGameLayout(1280, 720, { tilt: true });
  assert.equal(l.mode, 'side');
  assert.ok(l.cellSize >= 40);
});

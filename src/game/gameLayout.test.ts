import { test } from 'node:test';
import assert from 'node:assert/strict';
import { boardPx, computeGameLayout } from './gameLayout';

test('landscape screens give the board the full height', () => {
  for (const [w, h] of [[1280, 720], [1366, 650], [1440, 900], [1536, 695], [1917, 877], [2560, 1440], [844, 390], [740, 360]]) {
    const l = computeGameLayout(w, h);
    assert.notEqual(l.mode, 'stack', `${w}x${h}`);
    const used = boardPx(l.cellSize);
    // One more pixel per cell is 17px of board, so this is as full as whole
    // cells allow.
    assert.ok(used <= h - 12 && used > h - 12 - 18, `${w}x${h}: board ${used}`);
  }
});

test('portrait screens give the board the full width', () => {
  for (const [w, h] of [[320, 568], [360, 740], [375, 667], [390, 844], [430, 932], [768, 1024], [1024, 1366]]) {
    const l = computeGameLayout(w, h);
    assert.equal(l.mode, 'stack', `${w}x${h}`);
    const used = boardPx(l.cellSize);
    assert.ok(used <= w - 14 && used > w - 14 - 18, `${w}x${h}: board ${used}`);
  }
});

test('the board and its rails always fit across the window', () => {
  for (let w = 560; w <= 3440; w += 40) {
    for (let h = 320; h < w; h += 40) {
      const l = computeGameLayout(w, h);
      const rails = l.mode === 'split' ? 2 : l.mode === 'side' ? 1 : 0;
      const used = l.padX * 2 + boardPx(l.cellSize) + (l.railWidth + l.gap) * rails;
      assert.ok(used <= w, `${w}x${h}: ${used}`);
      if (rails) assert.ok(l.railWidth >= 280 && l.railWidth <= 420, `${w}x${h}: rail ${l.railWidth}`);
    }
  }
});

test('wide windows get two rails, laptops short on width get one', () => {
  assert.equal(computeGameLayout(1917, 877).mode, 'split');
  assert.equal(computeGameLayout(1280, 720).mode, 'side');
  assert.equal(computeGameLayout(1100, 800).mode, 'side');
});

test('lessons keep their text and the whole board on a phone screen', () => {
  for (const [w, h] of [[390, 844], [390, 664], [820, 1180]]) {
    const l = computeGameLayout(w, h, { above: 190 });
    assert.equal(l.mode, 'stack');
    assert.ok(boardPx(l.cellSize) + 56 + 190 <= h, `${w}x${h}`);
  }
});

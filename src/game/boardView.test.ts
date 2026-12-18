// The player's board camera. Run with: npx tsx --test src/game/boardView.test.ts
//
// A tap must land on the square drawn under it however the board is
// leaned, zoomed and panned, and a saved view must never be able to push
// the board out of its box.

import { test } from 'node:test';
import { strict as assert } from 'node:assert';

import { clampView, DEFAULT_BOARD_VIEW, projectView, unprojectView, viewTransform, zoomAt, ZOOM_MAX } from './boardView';

const FRAME = 640;

test('a tap maps back onto the flat board under any view', () => {
  const views = [
    DEFAULT_BOARD_VIEW,
    { tilt: 25, zoom: 1, panX: 0, panY: 0 },
    { tilt: 0, zoom: 2.2, panX: 0.3, panY: -0.4 },
    { tilt: 38, zoom: 1.6, panX: -0.2, panY: 0.25 },
  ];
  for (const v of views) {
    for (const [x, y] of [[0, 0], [-300, -300], [300, 300], [-280, 290], [123, -77]]) {
      const s = projectView(x, y, v, FRAME);
      const back = unprojectView(s.x, s.y, v, FRAME);
      assert.ok(Math.abs(back.x - x) < 1e-6 && Math.abs(back.y - y) < 1e-6, `${JSON.stringify(v)} ${x},${y}`);
    }
  }
});

test('the default view is flat and untransformed', () => {
  assert.equal(viewTransform(DEFAULT_BOARD_VIEW, FRAME), undefined);
  assert.deepEqual(clampView(undefined), DEFAULT_BOARD_VIEW);
});

test('saved views are clamped: no zoom past the limits, no pan off the board', () => {
  const v = clampView({ tilt: 90, zoom: 9, panX: 5, panY: -5 });
  assert.equal(v.zoom, ZOOM_MAX);
  assert.ok(v.tilt <= 40);
  assert.ok(Math.abs(v.panX) < 1.2 && Math.abs(v.panY) < 1.2);
  // At zoom 1 the board cannot be panned at all.
  assert.deepEqual(clampView({ zoom: 1, panX: 0.4, panY: 0.4 }), DEFAULT_BOARD_VIEW);
  // Junk from storage falls back to the default.
  assert.deepEqual(clampView({ zoom: Number.NaN, tilt: 'x' as unknown as number }), DEFAULT_BOARD_VIEW);
});

test('zooming keeps the point under the fingers where it was', () => {
  const v = zoomAt(DEFAULT_BOARD_VIEW, 2, 120, -80, FRAME);
  const before = unprojectView(120, -80, DEFAULT_BOARD_VIEW, FRAME);
  const after = unprojectView(120, -80, v, FRAME);
  assert.ok(Math.abs(before.x - after.x) < 1e-6 && Math.abs(before.y - after.y) < 1e-6);
});

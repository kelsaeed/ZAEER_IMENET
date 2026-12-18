import { test } from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, buildCustomTheme, DEFAULT_CUSTOM_COLORS } from './themes';
import { distance, hueGap, over, paletteIssues } from './palette';

test('every built-in theme follows the palette rules', () => {
  for (const t of THEMES) assert.deepEqual(paletteIssues(t), [], t.id);
});

test('the default custom colours follow the palette rules too', () => {
  const t = buildCustomTheme(DEFAULT_CUSTOM_COLORS);
  assert.deepEqual(paletteIssues({ ...t, validMoveFill: undefined }), []);
});

test('a side painted in the board hue is caught', () => {
  const t = THEMES.find(x => x.id === 'navy')!;
  const issues = paletteIssues({ ...t, cellLight: '#5a1212', cellDark: '#1a0205', p2Color: '#7c0a0a' });
  assert.ok(issues.includes('p2-on-cell'));
});

test('colour helpers', () => {
  assert.equal(hueGap(350, 10), 20);
  assert.equal(over('rgba(255,255,255,0.5)', '#000000'), '#808080');
  assert.ok(distance('#ffffff', '#000000') > 0.99);
  assert.equal(distance('#123456', '#123456'), 0);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHROME, THEMES, buildCustomTheme, chromeFor, luminance, DEFAULT_CUSTOM_COLORS } from './themes';
import { distance, hueGap, lch, logoColor, over, paletteIssues } from './palette';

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

const contrastOnPage = (c: string) => (luminance(c)! + 0.05) / (luminance(CHROME.bg)! + 0.05);
const customLogo = (bg: string) => chromeFor(buildCustomTheme({ ...DEFAULT_CUSTOM_COLORS, bg })).logoColor!;

test('the logo reads on the page in every theme', () => {
  for (const t of THEMES) assert.ok(contrastOnPage(chromeFor(t).logoColor!) >= 4, t.id);
});

test('the logo follows the custom background colour', () => {
  for (const bg of ['#0107bc', '#8a0000', '#02bb40', '#3a0a52', '#000000', '#ffffff', '#141311']) {
    const logo = customLogo(bg);
    assert.ok(contrastOnPage(logo) >= 4, `${bg} -> ${logo}`);
    if (lch(bg)!.C > 0.05) assert.ok(hueGap(lch(logo)!.h, lch(bg)!.h) < 8, `${bg} -> ${logo}`);
  }
  // Bright enough already: used exactly as picked.
  assert.equal(customLogo('#ffb020'), '#ffb020');
  assert.equal(logoColor('not a colour'), undefined);
});

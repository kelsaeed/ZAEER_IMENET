// Color themes for Zaeer Imenet. Each theme defines every visible color so
// switching themes recolors the whole game without touching component code.
//
// Every theme follows the colour rules in ./palette (triadic or split
// complementary hues for board / player 1 / player 2, a muted board, pieces
// that stand clear of both squares). palette.test.ts checks them all, so a
// new theme that breaks one fails the tests.

import { ACCENT_GAP, distance, logoColor } from './palette';

export interface Theme {
  id: string;
  name: string;
  // Page / chrome
  bgGradient: string;
  textPrimary: string;
  textMuted: string;
  // Board
  boardBorder: string;
  boardBg: string;
  cellLight: string;         // even cells (clearly brighter)
  cellDark: string;          // odd cells (clearly darker)
  // Special cells
  throneBg: string;
  throneBorder: string;
  throneGlow: string;
  barrierBg: string;
  barrierBorder: string;
  // Indicators
  validMoveFill: string;
  validMoveBorder: string;
  attackFill: string;
  attackBorder: string;
  // Players
  p1Color: string;
  p1Bg: string;
  p1BgSelected: string;
  p1Border: string;
  p1Glow: string;
  p1AccentBg: string;
  p1AccentBorder: string;
  p2Color: string;
  p2Bg: string;
  p2BgSelected: string;
  p2Border: string;
  p2Glow: string;
  p2AccentBg: string;
  p2AccentBorder: string;
  // HUD
  panelBg: string;
  panelBorder: string;
  inputBg: string;           // <input>/<select> readable bg (solid, not translucent)
  inputText: string;         // text inside <input>/<select>/<option>
  buttonBg: string;
  buttonBorder: string;
  buttonRotateBg: string;
  buttonRotateBorder: string;
  buttonRotateText: string;
  buttonEndTurnBg: string;
  buttonEndTurnBorder: string;
  buttonEndTurnText: string;
  buttonSwitchBg: string;
  buttonSwitchBorder: string;
  buttonSwitchText: string;
  selectedRing: string;
  /** The logo, derived from the theme's own background by chromeFor(). */
  logoColor?: string;
}

export const THEMES: Theme[] = [
  {
    // Default look, chosen by the game's creator: a white and black table,
    // green barriers and a red throne, gold against red. The squares stop just
    // short of pure white and black, which would glare. The id stays 'navy'
    // because the database grants and defaults to that id.
    id: 'navy',
    name: 'Classic',
    bgGradient: '#009463',
    textPrimary: '#efe9de',
    textMuted: '#aaa398',
    boardBorder: 'rgba(60,179,128,0.55)',
    boardBg: '#0b3b2a',
    cellLight: '#f4f2ec',
    cellDark: '#17181a',
    throneBg: '#9c1020',
    throneBorder: 'rgba(255,214,120,0.75)',
    throneGlow: 'radial-gradient(circle at 50% 40%, rgba(255,150,130,0.20), transparent 70%)',
    barrierBg: '#0a7350',
    barrierBorder: 'rgba(6,52,36,0.75)',
    validMoveFill: 'rgba(18,170,116,0.92)',
    validMoveBorder: 'rgba(8,46,32,0.7)',
    attackFill: 'rgba(18,170,116,0.26)',
    attackBorder: '#12b47a',
    p1Color: '#f5bd00',
    p1Bg: 'rgba(245,189,0,0.24)',
    p1BgSelected: 'rgba(245,189,0,0.55)',
    p1Border: '#ffd75e',
    p1Glow: '0 0 0 2px #12b47a',
    p1AccentBg: 'rgba(245,189,0,0.10)',
    p1AccentBorder: 'rgba(245,189,0,0.40)',
    p2Color: '#e8242c',
    p2Bg: 'rgba(232,36,44,0.24)',
    p2BgSelected: 'rgba(232,36,44,0.55)',
    p2Border: '#f2625f',
    p2Glow: '0 0 0 2px #12b47a',
    p2AccentBg: 'rgba(232,36,44,0.12)',
    p2AccentBorder: 'rgba(232,36,44,0.45)',
    panelBg: '#1c1a18',
    panelBorder: 'rgba(239,233,222,0.08)',
    inputBg: '#262421',
    inputText: '#efe9de',
    buttonBg: '#262421',
    buttonBorder: 'rgba(239,233,222,0.10)',
    buttonRotateBg: '#262421',
    buttonRotateBorder: 'rgba(239,233,222,0.12)',
    buttonRotateText: '#efe9de',
    buttonEndTurnBg: '#e8ddc6',
    buttonEndTurnBorder: '#e8ddc6',
    buttonEndTurnText: '#1a1714',
    buttonSwitchBg: '#262421',
    buttonSwitchBorder: 'rgba(239,233,222,0.12)',
    buttonSwitchText: '#efe9de',
    selectedRing: '#12b47a',
  },
  {
    id: 'aurora',
    name: 'Aurora Nights',
    bgGradient: 'radial-gradient(ellipse at top, #2d1a52 0%, #0e1a3a 50%, #050a1c 100%)',
    textPrimary: '#fdf4ff',
    textMuted: 'rgba(253,244,255,0.7)',
    boardBorder: 'rgba(192,132,252,0.55)',
    boardBg: 'rgba(20,10,50,0.55)',
    cellLight: '#3b3966',
    cellDark: '#161731',
    throneBg: '#e2d8f8',
    throneBorder: 'rgba(235,228,250,0.85)',
    throneGlow: 'radial-gradient(ellipse at center, rgba(238,232,251,0.4) 0%, transparent 70%)',
    barrierBg: '#22063a',
    barrierBorder: 'rgba(192,132,252,0.6)',
    validMoveFill: 'rgba(165,243,252,0.55)',         // ice-cyan
    validMoveBorder: 'rgba(165,243,252,0.95)',
    attackFill: 'rgba(244,114,182,0.5)',
    attackBorder: 'rgba(244,114,182,0.9)',
    p1Color: '#ffa988',
    p1Bg: 'rgba(255,169,136,0.24)',
    p1BgSelected: 'rgba(255,169,136,0.55)',
    p1Border: '#ffbea6',
    p1Glow: '0 0 14px 5px rgba(255,169,136,0.6)',
    p1AccentBg: 'rgba(255,169,136,0.12)',
    p1AccentBorder: 'rgba(255,169,136,0.45)',
    p2Color: '#30c78d',
    p2Bg: 'rgba(48,199,141,0.24)',
    p2BgSelected: 'rgba(48,199,141,0.55)',
    p2Border: '#64d5aa',
    p2Glow: '0 0 14px 5px rgba(48,199,141,0.6)',
    p2AccentBg: 'rgba(48,199,141,0.12)',
    p2AccentBorder: 'rgba(48,199,141,0.45)',
    panelBg: 'linear-gradient(135deg, rgba(240,171,252,0.08), rgba(52,211,153,0.06))',
    panelBorder: 'rgba(192,132,252,0.3)',
    inputBg: '#170a35',
    inputText: '#fdf4ff',
    buttonBg: 'rgba(192,132,252,0.1)',
    buttonBorder: 'rgba(192,132,252,0.3)',
    buttonRotateBg: 'rgba(240,171,252,0.28)',
    buttonRotateBorder: 'rgba(240,171,252,0.55)',
    buttonRotateText: '#fbcfe8',
    buttonEndTurnBg: 'rgba(244,114,182,0.28)',
    buttonEndTurnBorder: 'rgba(244,114,182,0.6)',
    buttonEndTurnText: '#fbcfe8',
    buttonSwitchBg: 'rgba(52,211,153,0.28)',
    buttonSwitchBorder: 'rgba(52,211,153,0.6)',
    buttonSwitchText: '#a7f3d0',
    selectedRing: '#def6ff',
  },
  {
    id: 'mono',
    name: 'Black & White',
    bgGradient: 'linear-gradient(135deg, #000 0%, #181818 50%, #000 100%)',
    textPrimary: '#ffffff',
    textMuted: 'rgba(255,255,255,0.65)',
    boardBorder: 'rgba(255,255,255,0.5)',
    boardBg: 'rgba(0,0,0,0.5)',
    cellLight: '#949494',
    cellDark: '#636363',
    throneBg: '#bebebe',
    throneBorder: 'rgba(210,210,210,0.85)',
    throneGlow: 'radial-gradient(ellipse at center, rgba(216,216,216,0.35) 0%, transparent 70%)',
    barrierBg: '#3a3a3a',
    barrierBorder: 'rgba(255,255,255,0.45)',
    validMoveFill: 'rgba(255,255,255,0.6)',
    validMoveBorder: 'rgba(255,255,255,0.85)',
    attackFill: 'rgba(255,255,255,0.55)',
    attackBorder: 'rgba(255,255,255,0.95)',
    p1Color: '#ffffff',                 // bright white
    p1Bg: 'rgba(255,255,255,0.18)',
    p1BgSelected: 'rgba(255,255,255,0.42)',
    p1Border: 'rgba(255,255,255,0.85)',
    p1Glow: '0 0 14px 5px rgba(255,255,255,0.6)',
    p1AccentBg: 'linear-gradient(135deg, rgba(255,255,255,0.22), rgba(255,255,255,0.05))',
    p1AccentBorder: 'rgba(255,255,255,0.5)',
    p2Color: '#262626',
    p2Bg: 'rgba(38,38,38,0.24)',
    p2BgSelected: 'rgba(38,38,38,0.55)',
    p2Border: '#9a9a9a',
    p2Glow: '0 0 14px 5px rgba(255,255,255,0.35)',
    p2AccentBg: 'rgba(38,38,38,0.12)',
    p2AccentBorder: 'rgba(38,38,38,0.45)',
    panelBg: 'rgba(255,255,255,0.06)',
    panelBorder: 'rgba(255,255,255,0.25)',
    inputBg: '#1a1a1a',
    inputText: '#ffffff',
    buttonBg: 'rgba(255,255,255,0.08)',
    buttonBorder: 'rgba(255,255,255,0.25)',
    buttonRotateBg: 'rgba(255,255,255,0.18)',
    buttonRotateBorder: 'rgba(255,255,255,0.45)',
    buttonRotateText: '#ffffff',
    buttonEndTurnBg: 'rgba(255,255,255,0.22)',
    buttonEndTurnBorder: 'rgba(255,255,255,0.55)',
    buttonEndTurnText: '#ffffff',
    buttonSwitchBg: 'rgba(255,255,255,0.14)',
    buttonSwitchBorder: 'rgba(255,255,255,0.4)',
    buttonSwitchText: '#ffffff',
    selectedRing: '#cacaca',
  },
  {
    id: 'olive',
    name: 'Olive Battlefield',
    bgGradient: 'linear-gradient(135deg, #1a1f0d 0%, #303818 50%, #1a1f0d 100%)',
    textPrimary: '#fafaf0',
    textMuted: 'rgba(250,250,240,0.65)',
    boardBorder: 'rgba(189,183,107,0.5)',
    boardBg: 'rgba(20,30,10,0.45)',
    cellLight: '#53613b',
    cellDark: '#2b341a',
    throneBg: '#a37734',
    throneBorder: 'rgba(191,160,113,0.85)',
    throneGlow: 'radial-gradient(ellipse at center, rgba(200,173,133,0.4) 0%, transparent 70%)',
    barrierBg: '#0a1a02',
    barrierBorder: 'rgba(132,170,60,0.65)',
    validMoveFill: 'rgba(248,242,220,0.7)',
    validMoveBorder: 'rgba(248,242,220,0.95)',
    attackFill: 'rgba(220,80,40,0.4)',
    attackBorder: 'rgba(220,80,40,0.8)',
    p1Color: '#ffb066',
    p1Bg: 'rgba(255,176,102,0.24)',
    p1BgSelected: 'rgba(255,176,102,0.55)',
    p1Border: '#ffc48c',
    p1Glow: '0 0 14px 5px rgba(255,176,102,0.6)',
    p1AccentBg: 'rgba(255,176,102,0.12)',
    p1AccentBorder: 'rgba(255,176,102,0.45)',
    p2Color: '#67a2d2',
    p2Bg: 'rgba(103,162,210,0.24)',
    p2BgSelected: 'rgba(103,162,210,0.55)',
    p2Border: '#8db9dd',
    p2Glow: '0 0 14px 5px rgba(103,162,210,0.6)',
    p2AccentBg: 'rgba(103,162,210,0.12)',
    p2AccentBorder: 'rgba(103,162,210,0.45)',
    panelBg: 'rgba(60,75,30,0.45)',
    panelBorder: 'rgba(189,183,107,0.3)',
    inputBg: '#262e15',
    inputText: '#fafaf0',
    buttonBg: 'rgba(189,183,107,0.13)',
    buttonBorder: 'rgba(189,183,107,0.35)',
    buttonRotateBg: 'rgba(253,224,71,0.28)',
    buttonRotateBorder: 'rgba(253,224,71,0.5)',
    buttonRotateText: '#fde68a',
    buttonEndTurnBg: 'rgba(220,80,40,0.25)',
    buttonEndTurnBorder: 'rgba(220,80,40,0.55)',
    buttonEndTurnText: '#fda4af',
    buttonSwitchBg: 'rgba(132,204,22,0.25)',
    buttonSwitchBorder: 'rgba(132,204,22,0.55)',
    buttonSwitchText: '#bef264',
    selectedRing: '#f8f2dc',
  },
  {
    id: 'crimson',
    name: 'Crimson Empire',
    bgGradient: 'linear-gradient(135deg, #18020a 0%, #36050d 50%, #18020a 100%)',
    textPrimary: '#fff0f0',
    textMuted: 'rgba(255,240,240,0.65)',
    boardBorder: 'rgba(252,165,165,0.55)',
    boardBg: 'rgba(60,5,10,0.55)',
    cellLight: '#5c2323',
    cellDark: '#290b0d',
    throneBg: '#f0e7d2',
    throneBorder: 'rgba(244,238,224,0.85)',
    throneGlow: 'radial-gradient(ellipse at center, rgba(246,241,228,0.4) 0%, transparent 70%)',
    barrierBg: '#0a0102',
    barrierBorder: 'rgba(248,113,113,0.7)',
    validMoveFill: 'rgba(240,231,210,0.7)',
    validMoveBorder: 'rgba(240,231,210,0.95)',
    attackFill: 'rgba(248,113,113,0.5)',
    attackBorder: 'rgba(248,113,113,0.9)',
    p1Color: '#fbc031',
    p1Bg: 'rgba(251,192,49,0.24)',
    p1BgSelected: 'rgba(251,192,49,0.55)',
    p1Border: '#fcd064',
    p1Glow: '0 0 14px 5px rgba(251,192,49,0.6)',
    p1AccentBg: 'rgba(251,192,49,0.12)',
    p1AccentBorder: 'rgba(251,192,49,0.45)',
    p2Color: '#66abe5',
    p2Bg: 'rgba(102,171,229,0.24)',
    p2BgSelected: 'rgba(102,171,229,0.55)',
    p2Border: '#8cc0ec',
    p2Glow: '0 0 14px 5px rgba(102,171,229,0.6)',
    p2AccentBg: 'rgba(102,171,229,0.12)',
    p2AccentBorder: 'rgba(102,171,229,0.45)',
    panelBg: 'rgba(70,15,15,0.55)',
    panelBorder: 'rgba(248,113,113,0.3)',
    inputBg: '#2a0808',
    inputText: '#fff0f0',
    buttonBg: 'rgba(220,38,38,0.15)',
    buttonBorder: 'rgba(220,38,38,0.35)',
    buttonRotateBg: 'rgba(251,191,36,0.3)',
    buttonRotateBorder: 'rgba(251,191,36,0.55)',
    buttonRotateText: '#fde68a',
    buttonEndTurnBg: 'rgba(220,38,38,0.3)',
    buttonEndTurnBorder: 'rgba(220,38,38,0.6)',
    buttonEndTurnText: '#fecaca',
    buttonSwitchBg: 'rgba(252,165,165,0.25)',
    buttonSwitchBorder: 'rgba(252,165,165,0.55)',
    buttonSwitchText: '#fecaca',
    selectedRing: '#ffffff',
  },
  {
    id: 'forest',
    name: 'Emerald Forest',
    bgGradient: 'linear-gradient(135deg, #02160d 0%, #053a25 50%, #02160d 100%)',
    textPrimary: '#ecfdf5',
    textMuted: 'rgba(236,253,245,0.65)',
    boardBorder: 'rgba(16,185,129,0.55)',
    boardBg: 'rgba(0,30,15,0.55)',
    cellLight: '#2d5b3f',
    cellDark: '#0b2819',
    throneBg: '#ad4216',
    throneBorder: 'rgba(198,123,92,0.85)',
    throneGlow: 'radial-gradient(ellipse at center, rgba(206,142,115,0.45) 0%, transparent 70%)',
    barrierBg: '#011008',
    barrierBorder: 'rgba(34,197,94,0.6)',
    validMoveFill: 'rgba(234,250,236,0.7)',
    validMoveBorder: 'rgba(234,250,236,0.95)',
    attackFill: 'rgba(244,63,94,0.45)',
    attackBorder: 'rgba(244,63,94,0.85)',
    p1Color: '#febf32',
    p1Bg: 'rgba(254,191,50,0.24)',
    p1BgSelected: 'rgba(254,191,50,0.55)',
    p1Border: '#fecf65',
    p1Glow: '0 0 14px 5px rgba(254,191,50,0.6)',
    p1AccentBg: 'rgba(254,191,50,0.12)',
    p1AccentBorder: 'rgba(254,191,50,0.45)',
    p2Color: '#be8edb',
    p2Bg: 'rgba(190,142,219,0.24)',
    p2BgSelected: 'rgba(190,142,219,0.55)',
    p2Border: '#ceaae4',
    p2Glow: '0 0 14px 5px rgba(190,142,219,0.6)',
    p2AccentBg: 'rgba(190,142,219,0.12)',
    p2AccentBorder: 'rgba(190,142,219,0.45)',
    panelBg: 'rgba(15,55,30,0.5)',
    panelBorder: 'rgba(16,185,129,0.3)',
    inputBg: '#0e2a1c',
    inputText: '#ecfdf5',
    buttonBg: 'rgba(16,185,129,0.13)',
    buttonBorder: 'rgba(16,185,129,0.35)',
    buttonRotateBg: 'rgba(251,191,36,0.3)',
    buttonRotateBorder: 'rgba(251,191,36,0.55)',
    buttonRotateText: '#fde68a',
    buttonEndTurnBg: 'rgba(244,63,94,0.25)',
    buttonEndTurnBorder: 'rgba(244,63,94,0.55)',
    buttonEndTurnText: '#fda4af',
    buttonSwitchBg: 'rgba(125,211,252,0.22)',
    buttonSwitchBorder: 'rgba(125,211,252,0.5)',
    buttonSwitchText: '#bae6fd',
    selectedRing: '#eafaec',
  },
  {
    // ─── Premium light theme — paired with <ThemeDecor/> for animated
    //     sparkles, sliding ribbons, top bloom and an aurora curtain.
    //     This is the only LIGHT theme in the catalog (every other
    //     theme runs a dark gradient) so it should immediately feel
    //     different the moment it loads. The decor overlay is gated
    //     to `themeId === 'celestial'` and renders nothing for the
    //     other six. Glows are dialled noticeably stronger than the
    //     rest of the catalog so pieces still pop on a light board.
    id: 'celestial',
    name: 'Celestial Glow',
    bgGradient: 'radial-gradient(ellipse at top, #fff5e1 0%, #ffd9e8 32%, #e9d5ff 64%, #c7e9ff 100%)',
    textPrimary: '#2a0f3f',
    textMuted: 'rgba(42,15,63,0.65)',
    boardBorder: 'rgba(217,119,6,0.85)',                    // rose-gold rim
    boardBg: 'rgba(255,250,250,0.45)',
    cellLight: '#fff8f3',                                    // cream pearl
    cellDark: '#e6ccd9',
    throneBg: '#d97706',                                     // amber sun
    throneBorder: 'rgba(217,119,6,0.95)',
    throneGlow: 'radial-gradient(ellipse at center, rgba(253,224,71,0.75) 0%, rgba(244,114,182,0.35) 35%, rgba(167,139,250,0.2) 60%, transparent 80%)',
    barrierBg: '#cba8e0',                                    // dusky lavender
    barrierBorder: 'rgba(139,92,246,0.7)',
    validMoveFill: 'rgba(16,185,129,0.75)',                  // mint
    validMoveBorder: 'rgba(5,150,105,0.95)',
    attackFill: 'rgba(236,72,153,0.45)',                     // rose
    attackBorder: 'rgba(190,18,60,0.9)',
    // Player accents are used both for piece colours AND for text on
    // the HUD panel ("Player 1 Pieces", "Player 2 Pieces"). On a
    // light theme the tone has to be dark enough for the text to pass
    // WCAG AA contrast against the cream-rose panel background. The
    // amber-700 / violet-700 originals failed Lighthouse's contrast
    // audit; amber-800 (#92400e) and violet-800 (#5b21b6) clear it
    // comfortably while still reading as distinct, premium accents
    // on the board.
    p1Color: '#92400e',                                      // deep amber
    p1Bg: 'rgba(251,191,36,0.32)',
    p1BgSelected: 'rgba(251,191,36,0.62)',
    p1Border: 'rgba(146,64,14,0.95)',
    // Double-stack glow — outer halo + inner core — so pieces look
    // like they're emitting light rather than being lit by it.
    p1Glow: '0 0 22px 8px rgba(251,191,36,0.85), 0 0 8px 2px rgba(146,64,14,0.65)',
    p1AccentBg: 'linear-gradient(135deg, rgba(251,191,36,0.55), rgba(146,64,14,0.18))',
    p1AccentBorder: 'rgba(146,64,14,0.75)',
    p2Color: '#491993',
    p2Bg: 'rgba(167,139,250,0.32)',
    p2BgSelected: 'rgba(167,139,250,0.62)',
    p2Border: 'rgba(73,25,147,0.95)',
    p2Glow: '0 0 22px 8px rgba(167,139,250,0.85), 0 0 8px 2px rgba(91,33,182,0.65)',
    p2AccentBg: 'linear-gradient(135deg, rgba(167,139,250,0.55), rgba(91,33,182,0.18))',
    p2AccentBorder: 'rgba(91,33,182,0.75)',
    // Near-solid panel surface so colored label text (Player 1/2
    // Pieces, hud.rotateTo etc.) doesn't have to fight the
    // translucent compositing path. Lighthouse computes contrast
    // against the rendered surface, which on a 0.7-alpha panel over
    // a light page meant amber-800 / violet-800 was borderline AA.
    // 0.95 alpha keeps a hint of the page bg showing through but
    // gets us a deterministic light surface for contrast.
    panelBg: 'linear-gradient(135deg, rgba(255,255,255,0.95), rgba(255,242,247,0.95))',
    panelBorder: 'rgba(146,64,14,0.4)',
    inputBg: '#fff8f3',
    inputText: '#2a0f3f',
    buttonBg: 'rgba(255,255,255,0.7)',
    buttonBorder: 'rgba(91,33,182,0.4)',
    // Near-solid amber surface. Earlier passes at 0.4 then 0.55
    // alpha kept failing AA on the win-screen "Main Menu" button —
    // the win screen panel underneath is also light, so even 0.55
    // amber composited too pale for #7c2d12 text. 0.9 alpha gives
    // a determinedly-amber surface with a hint of translucency.
    buttonRotateBg: 'rgba(251,191,36,0.9)',
    buttonRotateBorder: 'rgba(146,64,14,0.85)',
    buttonRotateText: '#5c1a08',
    buttonEndTurnBg: 'rgba(244,114,182,0.5)',
    buttonEndTurnBorder: 'rgba(190,18,60,0.7)',
    buttonEndTurnText: '#9f1239',
    buttonSwitchBg: 'rgba(167,139,250,0.55)',
    buttonSwitchBorder: 'rgba(91,33,182,0.75)',
    buttonSwitchText: '#4c1d95',
    selectedRing: '#00736a',
  },
  {
    id: 'royal',
    name: 'Royal Purple',
    bgGradient: 'linear-gradient(135deg, #14091f 0%, #2c1845 50%, #14091f 100%)',
    textPrimary: '#f5f3ff',
    textMuted: 'rgba(245,243,255,0.65)',
    boardBorder: 'rgba(168,85,247,0.55)',
    boardBg: 'rgba(20,9,40,0.55)',
    cellLight: '#40305e',
    cellDark: '#191029',
    throneBg: '#a454d7',
    throneBorder: 'rgba(191,135,227,0.85)',
    throneGlow: 'radial-gradient(ellipse at center, rgba(200,152,231,0.45) 0%, transparent 70%)',
    barrierBg: '#070114',
    barrierBorder: 'rgba(168,85,247,0.6)',
    validMoveFill: 'rgba(247,242,255,0.7)',
    validMoveBorder: 'rgba(247,242,255,0.95)',
    attackFill: 'rgba(244,114,182,0.45)',
    attackBorder: 'rgba(244,114,182,0.85)',
    p1Color: '#fbc031',
    p1Bg: 'rgba(251,192,49,0.24)',
    p1BgSelected: 'rgba(251,192,49,0.55)',
    p1Border: '#fcd064',
    p1Glow: '0 0 14px 5px rgba(251,192,49,0.6)',
    p1AccentBg: 'rgba(251,192,49,0.12)',
    p1AccentBorder: 'rgba(251,192,49,0.45)',
    p2Color: '#43c1b8',
    p2Bg: 'rgba(67,193,184,0.24)',
    p2BgSelected: 'rgba(67,193,184,0.55)',
    p2Border: '#72d1ca',
    p2Glow: '0 0 14px 5px rgba(67,193,184,0.6)',
    p2AccentBg: 'rgba(67,193,184,0.12)',
    p2AccentBorder: 'rgba(67,193,184,0.45)',
    panelBg: 'rgba(40,20,60,0.5)',
    panelBorder: 'rgba(168,85,247,0.3)',
    inputBg: '#1d0f33',
    inputText: '#f5f3ff',
    buttonBg: 'rgba(168,85,247,0.13)',
    buttonBorder: 'rgba(168,85,247,0.35)',
    buttonRotateBg: 'rgba(251,191,36,0.3)',
    buttonRotateBorder: 'rgba(251,191,36,0.55)',
    buttonRotateText: '#fde68a',
    buttonEndTurnBg: 'rgba(244,114,182,0.25)',
    buttonEndTurnBorder: 'rgba(244,114,182,0.55)',
    buttonEndTurnText: '#f9a8d4',
    buttonSwitchBg: 'rgba(216,180,254,0.22)',
    buttonSwitchBorder: 'rgba(216,180,254,0.5)',
    buttonSwitchText: '#e9d5ff',
    selectedRing: '#f7f2ff',
  },
];

export const DEFAULT_THEME_ID = 'navy';

/** Resolve a built-in theme by id. Returns null for ids the registry
 *  doesn't know about (incl. 'custom', which is handled separately
 *  via buildCustomTheme). The split-board theming uses this to look
 *  up each player's preferred theme by the string id stored on
 *  profiles.theme_id. */
export function getThemeById(id: string | null | undefined): Theme | null {
  if (!id) return null;
  const found = THEMES.find(t => t.id === id);
  return found ? chromeFor(found) : null;
}

// ─── Custom Theme Builder ────────────────────────────────────────────────────
//
// The user picks 6 primary colors from the Settings panel. From those we
// derive the 40+ fields a full Theme requires using simple color math, so
// the user never has to edit translucent rgba strings or remember which
// border goes with which background.

export interface CustomThemeColors {
  bg: string;           // page background base (deepest tone)
  cellLight: string;    // brighter checkerboard square
  cellDark: string;     // darker checkerboard square
  throne: string;       // throne cell colour
  p1: string;           // player 1 primary colour
  p2: string;           // player 2 primary colour
}

/** The custom editor starts from the default look. */
export const DEFAULT_CUSTOM_COLORS: CustomThemeColors = {
  bg:        '#009463',
  cellLight: '#f4f2ec',
  cellDark:  '#17181a',
  throne:    '#9c1020',
  p1:        '#f5bd00',
  p2:        '#e8242c',
};

/** mix colour `c` with `over` at `pct%`. Output is a string the browser parses. */
function mix(c: string, over: string, pct: number): string {
  return `color-mix(in srgb, ${over} ${pct}%, ${c})`;
}
function withAlpha(c: string, a: number): string {
  return `color-mix(in srgb, ${c} ${Math.round(a * 100)}%, transparent)`;
}

/** Build a complete Theme object from 6 user-chosen colours. */
export function buildCustomTheme(c: CustomThemeColors): Theme {
  return {
    id: 'custom',
    name: 'Custom',
    bgGradient: `radial-gradient(ellipse at top, ${mix(c.bg, 'white', 12)} 0%, ${c.bg} 55%, ${mix(c.bg, 'black', 35)} 100%)`,
    textPrimary: '#f5f7ff',
    textMuted: 'rgba(245,247,255,0.7)',
    boardBorder: withAlpha(c.throne, 0.55),
    boardBg: withAlpha(c.bg, 0.55),
    cellLight: c.cellLight,
    cellDark: c.cellDark,
    throneBg: c.throne,
    throneBorder: withAlpha(mix(c.throne, 'white', 30), 0.95),
    throneGlow: `radial-gradient(ellipse at center, ${withAlpha(c.throne, 0.55)} 0%, ${withAlpha(c.throne, 0.25)} 35%, transparent 75%)`,
    barrierBg: mix(c.bg, 'black', 30),
    barrierBorder: withAlpha(mix(c.bg, 'white', 35), 0.55),
    validMoveFill: withAlpha('#6ee7b7', 0.55),
    validMoveBorder: withAlpha('#6ee7b7', 0.95),
    attackFill: withAlpha('#f472b6', 0.5),
    attackBorder: withAlpha('#f472b6', 0.9),
    p1Color: c.p1,
    p1Bg: withAlpha(c.p1, 0.24),
    p1BgSelected: withAlpha(c.p1, 0.55),
    p1Border: withAlpha(c.p1, 0.9),
    p1Glow: `0 0 18px 6px ${withAlpha(c.p1, 0.7)}`,
    p1AccentBg: `linear-gradient(135deg, ${withAlpha(c.p1, 0.4)}, ${withAlpha(c.p1, 0.1)})`,
    p1AccentBorder: withAlpha(c.p1, 0.65),
    p2Color: c.p2,
    p2Bg: withAlpha(c.p2, 0.24),
    p2BgSelected: withAlpha(c.p2, 0.55),
    p2Border: withAlpha(c.p2, 0.9),
    p2Glow: `0 0 18px 6px ${withAlpha(c.p2, 0.7)}`,
    p2AccentBg: `linear-gradient(135deg, ${withAlpha(c.p2, 0.4)}, ${withAlpha(c.p2, 0.1)})`,
    p2AccentBorder: withAlpha(c.p2, 0.65),
    panelBg: `linear-gradient(135deg, ${withAlpha(c.p1, 0.08)}, ${withAlpha(c.p2, 0.06)})`,
    panelBorder: withAlpha(c.p1, 0.25),
    inputBg: mix(c.bg, 'white', 8),
    inputText: '#f5f7ff',
    buttonBg: 'rgba(255,255,255,0.07)',
    buttonBorder: 'rgba(255,255,255,0.2)',
    buttonRotateBg: withAlpha(c.p1, 0.3),
    buttonRotateBorder: withAlpha(c.p1, 0.55),
    buttonRotateText: mix(c.p1, 'white', 30),
    buttonEndTurnBg: 'rgba(244,114,182,0.28)',
    buttonEndTurnBorder: 'rgba(244,114,182,0.6)',
    buttonEndTurnText: '#fbcfe8',
    buttonSwitchBg: withAlpha(c.p2, 0.28),
    buttonSwitchBorder: withAlpha(c.p2, 0.6),
    buttonSwitchText: mix(c.p2, 'white', 30),
    selectedRing: ringFor(c.p1, c.p2),
  };
}

/** A selection ring that stands apart from both sides' colours. */
function ringFor(p1: string, p2: string): string {
  const options = ['#ffffff', '#e2b553', '#22d3ee'];
  return options.find(o => distance(o, p1) >= ACCENT_GAP && distance(o, p2) >= ACCENT_GAP) ?? options[0];
}

// ─── Interface chrome ────────────────────────────────────────────────────────
//
// Themes are board-and-piece skins. The interface around the board (page,
// panels, buttons, text) is one quiet warm-stone ramp for every theme, so a
// bright store theme can never turn the menus into a light show. chromeFor()
// keeps a theme's board and piece colours and swaps every chrome field for
// the shared ramp. The ramp also lives in globals.css as --zi-* variables.

export const CHROME = {
  bgDeep: '#100f0d',
  bg: '#141311',
  surface: '#1c1a18',
  raised: '#262421',
  raised2: '#302d29',
  line: 'rgba(239,233,222,0.08)',
  lineStrong: 'rgba(239,233,222,0.14)',
  text: '#efe9de',
  text2: '#aaa398',
  text3: '#8a847a',
  gold: '#e2b553',
  bone: '#e8ddc6',
  ember: '#b8382e',
  ink: '#1a1714',
  positive: '#4cc38a',
  negative: '#e5484d',
} as const;

/** Relative luminance (0..1) of a #rgb / #rrggbb colour; null for anything else. */
export function luminance(color: string): number | null {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split('').map(ch => ch + ch).join('');
  const ch = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}

/** Ink for a glyph drawn on top of `fill`: dark on light fills, bone on dark ones. */
export function inkOn(fill: string): string {
  const l = luminance(fill);
  return l !== null && l < 0.22 ? CHROME.text : CHROME.ink;
}

/** A version of a player colour that reads as text on the dark chrome. */
export function readableOnChrome(color: string): string {
  const l = luminance(color);
  if (l === null || l >= 0.18) return color;
  return `color-mix(in srgb, ${color} 45%, ${CHROME.text})`;
}

export function chromeFor(t: Theme): Theme {
  const p1 = readableOnChrome(t.p1Color);
  const p2 = readableOnChrome(t.p2Color);
  return {
    ...t,
    logoColor: logoColor(t.bgGradient),
    bgGradient: CHROME.bg,
    textPrimary: CHROME.text,
    textMuted: CHROME.text2,
    p1AccentBg: `color-mix(in srgb, ${p1} 10%, ${CHROME.surface})`,
    p1AccentBorder: `color-mix(in srgb, ${p1} 38%, ${CHROME.surface})`,
    p2AccentBg: `color-mix(in srgb, ${p2} 10%, ${CHROME.surface})`,
    p2AccentBorder: `color-mix(in srgb, ${p2} 38%, ${CHROME.surface})`,
    panelBg: CHROME.surface,
    panelBorder: CHROME.line,
    inputBg: CHROME.raised,
    inputText: CHROME.text,
    buttonBg: CHROME.raised,
    buttonBorder: CHROME.line,
    buttonRotateBg: CHROME.raised,
    buttonRotateBorder: CHROME.lineStrong,
    buttonRotateText: CHROME.text,
    buttonEndTurnBg: CHROME.bone,
    buttonEndTurnBorder: CHROME.bone,
    buttonEndTurnText: CHROME.ink,
    buttonSwitchBg: CHROME.raised,
    buttonSwitchBorder: CHROME.lineStrong,
    buttonSwitchText: CHROME.text,
  };
}

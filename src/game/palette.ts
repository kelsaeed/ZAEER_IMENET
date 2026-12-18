// Colour rules every board theme follows, so pieces never melt into the
// board and the two sides never look alike.
//
// The scheme is triadic or split complementary: the board takes one hue,
// each player takes another, and the three sit far apart on the colour
// wheel (120 degrees each for a triad; 150 / 150 / 60 for a split
// complementary). Either one leaves at least 60 degrees between any two,
// which is what `hueGap` checks. A colour with almost no chroma (bone,
// white, black, grey stone) has no hue to clash with, so it is judged on
// lightness instead.
//
// On top of the hues:
//   - the board is calm: both squares share a hue and stay muted, so the
//     vivid pieces are what the eye finds first;
//   - every piece colour stands clear of both square colours;
//   - the two sides differ in lightness as well as hue, for colour-blind
//     players;
//   - the throne and the selection ring don't match either side;
//   - a legal-move dot shows up on both squares.
//
// Distances are in OKLab, where equal steps look about equally different.

import type { Theme } from './themes';

type Rgb = [number, number, number];
type Lab = { L: number; a: number; b: number };
export type Lch = { L: number; C: number; h: number };

/** Minimum OKLab distance between a piece colour and a square colour. */
export const PIECE_ON_CELL = 0.2;
/** Minimum OKLab distance between the two sides. */
export const SIDE_GAP = 0.2;
/** Minimum lightness gap between the two sides. */
export const SIDE_LIGHTNESS_GAP = 0.06;
/** Minimum hue angle between board, player 1 and player 2. */
export const HUE_GAP = 60;
/** Below this chroma a colour counts as neutral (no hue). */
export const NEUTRAL_CHROMA = 0.045;
/** Board squares stay muted. */
export const CELL_MAX_CHROMA = 0.09;
/** The two squares share a hue within this many degrees. */
export const CELL_HUE_SPREAD = 30;
/** Minimum lightness gap between the two squares. */
export const CELL_LIGHTNESS_GAP = 0.08;
/** Throne / selection ring vs either side. */
export const ACCENT_GAP = 0.12;
/** A legal-move dot vs the square it sits on. */
export const MOVE_ON_CELL = 0.15;

/** Parse #rgb, #rrggbb or rgba()/rgb(). Alpha is returned separately. */
export function parseColor(input: string): { rgb: Rgb; alpha: number } | null {
  const s = input.trim();
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h.split('').map(ch => ch + ch).join('');
    return { rgb: [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) as Rgb, alpha: 1 };
  }
  const fn = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i.exec(s);
  if (fn) {
    return { rgb: [+fn[1], +fn[2], +fn[3]], alpha: fn[4] === undefined ? 1 : +fn[4] };
  }
  return null;
}

/** `top` with its alpha laid over an opaque `under`. */
export function over(top: string, under: string): string | null {
  const t = parseColor(top);
  const u = parseColor(under);
  if (!t || !u) return null;
  const mixed = t.rgb.map((v, i) => Math.round(v * t.alpha + u.rgb[i] * (1 - t.alpha)));
  return '#' + mixed.map(v => v.toString(16).padStart(2, '0')).join('');
}

function toLab([r, g, b]: Rgb): Lab {
  const lin = (v: number) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const R = lin(r), G = lin(g), B = lin(b);
  const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
  const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
  const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

function lab(color: string): Lab | null {
  const p = parseColor(color);
  return p ? toLab(p.rgb) : null;
}

export function lch(color: string): Lch | null {
  const c = lab(color);
  if (!c) return null;
  const h = (Math.atan2(c.b, c.a) * 180) / Math.PI;
  return { L: c.L, C: Math.hypot(c.a, c.b), h: (h + 360) % 360 };
}

/** OKLab distance; Infinity when either colour can't be read. */
export function distance(x: string, y: string): number {
  const a = lab(x);
  const b = lab(y);
  if (!a || !b) return Infinity;
  return Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b);
}

/** Angle between two hues, 0..180. */
export function hueGap(h1: number, h2: number): number {
  const d = Math.abs(h1 - h2) % 360;
  return d > 180 ? 360 - d : d;
}

export type PaletteIssue =
  | 'cells-too-bright'
  | 'cells-mixed-hues'
  | 'cells-too-close'
  | 'p1-on-cell'
  | 'p2-on-cell'
  | 'sides-too-close'
  | 'sides-same-lightness'
  | 'hue-board-p1'
  | 'hue-board-p2'
  | 'hue-p1-p2'
  | 'throne-matches-side'
  | 'ring-matches-side'
  | 'moves-hard-to-see';

type Board = Pick<Theme, 'cellLight' | 'cellDark' | 'p1Color' | 'p2Color' | 'throneBg' | 'selectedRing'>
  & Partial<Pick<Theme, 'validMoveFill'>>;

/** Every rule a theme breaks. Empty means the palette is fine. Colours the
 *  checker can't read (gradients, color-mix) are skipped, not failed. */
export function paletteIssues(t: Board): PaletteIssue[] {
  const out: PaletteIssue[] = [];
  const light = lch(t.cellLight);
  const dark = lch(t.cellDark);
  const p1 = lch(t.p1Color);
  const p2 = lch(t.p2Color);
  if (!light || !dark || !p1 || !p2) return out;

  if (light.C > CELL_MAX_CHROMA || dark.C > CELL_MAX_CHROMA) out.push('cells-too-bright');
  if (light.C >= NEUTRAL_CHROMA && dark.C >= NEUTRAL_CHROMA && hueGap(light.h, dark.h) > CELL_HUE_SPREAD) {
    out.push('cells-mixed-hues');
  }
  if (Math.abs(light.L - dark.L) < CELL_LIGHTNESS_GAP) out.push('cells-too-close');

  const cells = [t.cellLight, t.cellDark];
  if (cells.some(c => distance(t.p1Color, c) < PIECE_ON_CELL)) out.push('p1-on-cell');
  if (cells.some(c => distance(t.p2Color, c) < PIECE_ON_CELL)) out.push('p2-on-cell');
  if (distance(t.p1Color, t.p2Color) < SIDE_GAP) out.push('sides-too-close');
  if (Math.abs(p1.L - p2.L) < SIDE_LIGHTNESS_GAP) out.push('sides-same-lightness');

  // The board's hue is the more colourful of its two squares.
  const board = light.C >= dark.C ? light : dark;
  const hued = (c: Lch) => c.C >= NEUTRAL_CHROMA;
  if (hued(board) && hued(p1) && hueGap(board.h, p1.h) < HUE_GAP) out.push('hue-board-p1');
  if (hued(board) && hued(p2) && hueGap(board.h, p2.h) < HUE_GAP) out.push('hue-board-p2');
  if (hued(p1) && hued(p2) && hueGap(p1.h, p2.h) < HUE_GAP) out.push('hue-p1-p2');

  const sides = [t.p1Color, t.p2Color];
  if (sides.some(s => distance(t.throneBg, s) < ACCENT_GAP)) out.push('throne-matches-side');
  if (sides.some(s => distance(t.selectedRing, s) < ACCENT_GAP)) out.push('ring-matches-side');
  const dot = t.validMoveFill;
  if (dot && cells.some(c => distance(over(dot, c) ?? c, c) < MOVE_ON_CELL)) out.push('moves-hard-to-see');
  return out;
}

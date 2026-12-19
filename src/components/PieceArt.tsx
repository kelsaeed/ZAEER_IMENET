// Piece art, in two skins the player picks in settings:
//
//   carved   free-standing animals in the owner's colour (pieceArtCarved)
//   classic  the original bold glyphs on hexagonal tokens (this file)
//   relief, heraldic, statue, emblem
//            image skins: sprites of masks built from artwork sheets by
//            scripts/build-piece-skins.py, tinted with the owner's colour
//
// <PieceGlyph>  the animal alone (UI lists, HUD, cards)
// <PieceToken>  the animal as a board piece
// <AntSegment>  an ant's wing cell
//
// These are pure: the skin is a prop (default carved). Client code uses
// the wrappers in ./Pieces, which fill it in from settings; server code
// (the OG image) imports these directly.
//
// Classic glyphs: one drawing language on a 24-unit grid, filled in a
// single ink, with "cutouts" painted in the token colour.

import type { CSSProperties, ReactNode } from 'react';
import type { PieceType } from '@/game/types';
import { CARVED, antSegment, type CarvedGlyph, type CarvedPalette } from './pieceArtCarved';
import { PIECE_SPRITE_VERSIONS } from './pieceSpriteVersions';
import { LION_PATH } from './lionPath';

/** carved / classic are drawn here as SVG; the rest are image skins. */
export type Skin = 'carved' | 'classic' | ImageSkin;
export type ImageSkin = 'relief' | 'heraldic' | 'statue' | 'emblem';
export const IMAGE_SKINS: readonly ImageSkin[] = ['relief', 'heraldic', 'statue', 'emblem'];
const isImageSkin = (s: Skin): s is ImageSkin => (IMAGE_SKINS as readonly string[]).includes(s);

type GlyphProps = { ink: string; cut: string };

function Lion({ ink, cut }: GlyphProps) {
  // Heraldic lion mask: a ten-point sunburst mane around a shield face.
  const pts: string[] = [];
  for (let i = 0; i < 20; i++) {
    const r = i % 2 === 0 ? 11.2 : 8.4;
    const a = (Math.PI * 2 * i) / 20 - Math.PI / 2;
    pts.push(`${(12 + r * Math.cos(a)).toFixed(2)},${(12.2 + r * Math.sin(a)).toFixed(2)}`);
  }
  return (
    <>
      <polygon points={pts.join(' ')} fill={ink} strokeLinejoin="round" stroke={ink} strokeWidth={0.6} />
      <path d="M12 5.6C15.5 5.6 17.3 8.1 17.3 11.2C17.3 14.6 15 17.5 12 19.1C9 17.5 6.7 14.6 6.7 11.2C6.7 8.1 8.5 5.6 12 5.6Z" fill={cut} />
      <path d="M8.3 10L11.2 10.9L8.7 12.1Z" fill={ink} />
      <path d="M15.7 10L12.8 10.9L15.3 12.1Z" fill={ink} />
      <path d="M10.1 13.4H13.9L12 15.6Z" fill={ink} />
      <path d="M12 15.4V16.4M12 16.4C11.2 17.3 10.3 17.3 9.7 16.7M12 16.4C12.8 17.3 13.7 17.3 14.3 16.7" stroke={ink} strokeWidth={1} strokeLinecap="round" fill="none" />
    </>
  );
}

function Elephant({ ink, cut }: GlyphProps) {
  return (
    <>
      <ellipse cx={5.4} cy={10.8} rx={4.3} ry={5.4} fill={ink} />
      <ellipse cx={18.6} cy={10.8} rx={4.3} ry={5.4} fill={ink} />
      <ellipse cx={12} cy={9.8} rx={5.3} ry={5.8} fill={ink} stroke={cut} strokeWidth={1.3} />
      <path d="M10.3 13.2C10.2 16.4 10.5 18.6 11.3 20C11.9 21 13.5 21.2 14.2 20.2L14.5 19.5C13.5 19.4 13.2 18.5 13.3 17.4C13.4 15.7 13.8 14.5 13.8 13.2Z" fill={ink} stroke={cut} strokeWidth={1.1} strokeLinejoin="round" />
      <path d="M9.3 14.4C8.4 15.9 8.6 17.4 9.7 18.1M14.9 14.4C15.7 15.6 15.8 16.9 15.2 17.8" stroke={cut} strokeWidth={1.3} strokeLinecap="round" fill="none" />
      <circle cx={9.6} cy={10.1} r={0.95} fill={cut} />
      <circle cx={14.4} cy={10.1} r={0.95} fill={cut} />
    </>
  );
}

function Monkey({ ink, cut }: GlyphProps) {
  return (
    <>
      <circle cx={4.3} cy={12} r={3} fill={ink} />
      <circle cx={19.7} cy={12} r={3} fill={ink} />
      <circle cx={4.3} cy={12} r={1.4} fill={cut} />
      <circle cx={19.7} cy={12} r={1.4} fill={cut} />
      <circle cx={12} cy={12} r={7.8} fill={ink} stroke={cut} strokeWidth={1.2} />
      <path d="M9.6 4.6C10.8 3.2 13 3 14.6 4C13.4 4.1 12.6 4.6 12.2 5.3Z" fill={ink} />
      <circle cx={9.6} cy={10.9} r={3} fill={cut} />
      <circle cx={14.4} cy={10.9} r={3} fill={cut} />
      <ellipse cx={12} cy={15.5} rx={4.5} ry={3.4} fill={cut} />
      <circle cx={9.8} cy={11.1} r={1.1} fill={ink} />
      <circle cx={14.2} cy={11.1} r={1.1} fill={ink} />
      <circle cx={11.2} cy={14.5} r={0.5} fill={ink} />
      <circle cx={12.8} cy={14.5} r={0.5} fill={ink} />
      <path d="M10.2 16.5Q12 17.7 13.8 16.5" stroke={ink} strokeWidth={0.95} strokeLinecap="round" fill="none" />
    </>
  );
}

function Bat({ ink, cut }: GlyphProps) {
  return (
    <>
      <path
        d="M12 8.6L13.1 6L13.9 8.7C16 7.8 19.2 7.1 23 5.6C21.7 8.6 21.3 11.2 21.8 14.3C20.2 13.1 18.5 13.2 17.3 14.5C16.3 13.5 14.7 13.7 13.7 15.9L12 18.8L10.3 15.9C9.3 13.7 7.7 13.5 6.7 14.5C5.5 13.2 3.8 13.1 2.2 14.3C2.7 11.2 2.3 8.6 1 5.6C4.8 7.1 8 7.8 10.1 8.7L10.9 6Z"
        fill={ink}
        strokeLinejoin="round"
        stroke={ink}
        strokeWidth={0.5}
      />
      <circle cx={11.1} cy={9.9} r={0.6} fill={cut} />
      <circle cx={12.9} cy={9.9} r={0.6} fill={cut} />
    </>
  );
}

function Butterfly({ ink, cut }: GlyphProps) {
  return (
    <>
      <path d="M13.3 10.8C14 6.5 16.8 3.7 20.3 3.9C22.5 4.1 22.6 7 21.2 9.2C19.8 11.3 16.6 12.2 13.3 11.9Z" fill={ink} />
      <path d="M10.7 10.8C10 6.5 7.2 3.7 3.7 3.9C1.5 4.1 1.4 7 2.8 9.2C4.2 11.3 7.4 12.2 10.7 11.9Z" fill={ink} />
      <path d="M13.3 12.8C16.4 12.6 19.2 13.8 19.6 16.4C19.9 18.7 17.8 20.3 15.8 19.1C14.2 18.1 13.4 15.7 13.3 12.8Z" fill={ink} />
      <path d="M10.7 12.8C7.6 12.6 4.8 13.8 4.4 16.4C4.1 18.7 6.2 20.3 8.2 19.1C9.8 18.1 10.6 15.7 10.7 12.8Z" fill={ink} />
      <rect x={11.2} y={7.6} width={1.6} height={11.8} rx={0.8} fill={ink} />
      <circle cx={12} cy={6.7} r={1.15} fill={ink} />
      <path d="M11.6 6C11 4.4 10 3.4 8.7 3M12.4 6C13 4.4 14 3.4 15.3 3" stroke={ink} strokeWidth={0.85} strokeLinecap="round" fill="none" />
      <circle cx={18.3} cy={7.3} r={1.15} fill={cut} />
      <circle cx={5.7} cy={7.3} r={1.15} fill={cut} />
    </>
  );
}

function Ant({ ink }: GlyphProps) {
  // Top view, head up. Rotated on the board to match the ant's orientation.
  return (
    <>
      <path
        d="M10.4 9.4L7.3 7.5L6.2 5M10.2 10.9L6.6 11L4.9 9.6M10.4 12.1L7.4 14.5L6.4 17.2M13.6 9.4L16.7 7.5L17.8 5M13.8 10.9L17.4 11L19.1 9.6M13.6 12.1L16.6 14.5L17.6 17.2M11 3.7L9.7 1.9L8.2 1.7M13 3.7L14.3 1.9L15.8 1.7"
        stroke={ink}
        strokeWidth={1.15}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
      <ellipse cx={12} cy={5.3} rx={2.5} ry={2.2} fill={ink} />
      <ellipse cx={12} cy={10.6} rx={2} ry={2.5} fill={ink} />
      <circle cx={12} cy={13.7} r={0.95} fill={ink} />
      <ellipse cx={12} cy={18} rx={3.4} ry={4.1} fill={ink} />
    </>
  );
}

const GLYPHS: Record<PieceType, (p: GlyphProps) => ReactNode> = {
  lion: Lion,
  elephant: Elephant,
  monkey: Monkey,
  bat: Bat,
  butterfly: Butterfly,
  ant: Ant,
};

/** The animal alone, for UI. `cut` is the colour behind it (eyes, gaps). */
export function PieceGlyph({
  type, size = 20, ink = 'currentColor', cut = 'var(--zi-surface)', rotate = 0, className, style, title, skin = 'carved',
}: {
  type: PieceType;
  skin?: Skin;
  size?: number | string;
  ink?: string;
  cut?: string;
  rotate?: number;
  className?: string;
  style?: CSSProperties;
  title?: string;
}) {
  if (isImageSkin(skin) && typeof size === 'number') {
    return (
      <span
        role={title ? 'img' : undefined}
        aria-label={title}
        aria-hidden={title ? undefined : true}
        className={className}
        style={{ display: 'inline-block', width: size, height: size, flexShrink: 0, transform: rotate ? `rotate(${rotate}deg)` : undefined, ...style }}
      >
        <ImagePiece skin={skin} type={type} height={size} fill={ink} />
      </span>
    );
  }
  const G = GLYPHS[type];
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      style={style}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <g transform={rotate ? `rotate(${rotate} 12 12)` : undefined}>
        {skin === 'carved' ? (
          <g transform="scale(0.375)">
            {CARVED[type].paint({ A: ink, S: ink, L: cut, B: cut, D: ink, fine: typeof size !== 'number' || size >= 40 })}
          </g>
        ) : (
          <G ink={ink} cut={cut} />
        )}
      </g>
    </svg>
  );
}

// Pointy-top hexagon centred on (12, 12).
function hexPath(r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    pts.push(`${(12 + r * Math.cos(a)).toFixed(3)},${(12 + r * Math.sin(a)).toFixed(3)}`);
  }
  return `M${pts.join('L')}Z`;
}
/** Centre-to-cell-edge distance in token units (the cell edge sits 13 units
 *  from the centre), longer on diagonals so the bar reaches the corner. */
function connectorLength(angleDeg: number): number {
  const diagonal = Math.abs(Math.round(angleDeg) % 90) === 45;
  return diagonal ? 18.9 : 13.4;
}

const HEX_OUTER = hexPath(11.6);
const HEX_INNER = hexPath(10.6);
const HEX_RING = hexPath(12.7);

/** The animal on its hexagonal token. `fill` is the owner's colour, `ink`
 *  the glyph colour that reads on it. The token is drawn in a 24-unit box,
 *  scaled to `size` px. */
export function PieceToken({
  type, size, fill, ink, selected = false, ring = '#e2b553', dimmed = false, glyphRotate = 0, glyphScale = 0.76,
  connectors, skin = 'carved', facing = 'up',
}: {
  type: PieceType;
  skin?: Skin;
  /** Image skins: which way the ant's head points across the board. */
  facing?: 'up' | 'down';
  size: number;
  fill: string;
  ink: string;
  selected?: boolean;
  ring?: string;
  dimmed?: boolean;
  glyphRotate?: number;
  glyphScale?: number;
  /** Ant only: angles (deg, 0 = right) of bars joining the centre token to
   *  its wing cells. */
  connectors?: number[];
}) {
  if (isImageSkin(skin)) {
    return (
      <ImageToken skin={skin} type={type} size={size} fill={fill} selected={selected} ring={ring}
        dimmed={dimmed} rotate={glyphRotate} connectors={connectors} facing={facing} />
    );
  }
  if (skin === 'carved') {
    return (
      <CarvedToken glyph={CARVED[type]} size={size} fill={fill} selected={selected} ring={ring}
        dimmed={dimmed} rotate={glyphRotate} connectors={connectors} />
    );
  }
  const G = GLYPHS[type];
  const top = `color-mix(in srgb, white 14%, ${fill})`;
  const bottom = `color-mix(in srgb, black 16%, ${fill})`;
  const edge = `color-mix(in srgb, black 42%, ${fill})`;
  const gid = `zi-tok-${fill.replace(/[^a-z0-9]/gi, '')}`;
  const off = 12 - 12 * glyphScale;
  return (
    <svg
      viewBox="-1 -1 26 26"
      width={size}
      height={size}
      aria-hidden
      style={{
        overflow: 'visible',
        filter: dimmed ? 'saturate(0.35) brightness(0.8)' : undefined,
        display: 'block',
      }}
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="1" stopColor={bottom} />
        </linearGradient>
      </defs>
      {connectors?.map(a => (
        <rect
          key={a}
          x={12}
          y={9.6}
          width={connectorLength(a)}
          height={4.8}
          rx={1.2}
          fill={fill}
          stroke={edge}
          strokeWidth={0.6}
          transform={`rotate(${a} 12 12)`}
        />
      ))}
      {selected && <path d={HEX_RING} fill="none" stroke={ring} strokeWidth={1.6} strokeLinejoin="round" />}
      {/* Contact shadow: a darker hex offset down, reads as weight on the board. */}
      <path d={HEX_OUTER} fill="rgba(0,0,0,0.45)" transform="translate(0 1.1)" />
      <path d={HEX_OUTER} fill={fill} style={{ fill: `url(#${gid})` }} stroke={edge} strokeWidth={0.7} strokeLinejoin="round" />
      {size >= 36 && <path d={HEX_INNER} fill="none" stroke={edge} strokeOpacity={0.4} strokeWidth={0.5} strokeLinejoin="round" />}
      <g transform={`translate(${off} ${off}) scale(${glyphScale})${glyphRotate ? ` rotate(${glyphRotate} 12 12)` : ''}`}>
        <G ink={ink} cut={fill} />
      </g>
    </svg>
  );
}

/** The body segment drawn on each of an ant's two wing cells: a smaller
 *  token with chevrons pointing away from the centre, so the three cells
 *  read as one long creature. `angle` points from the wing toward the
 *  centre cell, in degrees (0 = toward the right). */
export function AntSegment({
  size, fill, ink, angle, dimmed = false, skin = 'carved',
}: { size: number; fill: string; ink: string; angle: number; dimmed?: boolean; skin?: Skin }) {
  // Image skins draw the whole ant from its centre cell; wings stay empty.
  if (isImageSkin(skin)) return <div aria-hidden style={{ width: size, height: size }} />;
  if (skin === 'carved') {
    return <CarvedToken glyph={antSegment} size={size} fill={fill} dimmed={dimmed} axis={angle} />;
  }
  const edge = `color-mix(in srgb, black 42%, ${fill})`;
  return (
    <svg
      viewBox="-1 -1 26 26"
      width={size}
      height={size}
      aria-hidden
      style={{ overflow: 'visible', display: 'block', filter: dimmed ? 'saturate(0.35) brightness(0.8)' : undefined }}
    >
      <g transform={`rotate(${angle} 12 12)`}>
        {/* Connector toward the centre cell, under the segment. */}
        <rect x={12} y={9.6} width={connectorLength(angle)} height={4.8} rx={1.2} fill={fill} stroke={edge} strokeWidth={0.6} />
        <path d={hexPath(9.4)} fill="rgba(0,0,0,0.4)" transform="translate(0 1)" />
        <path d={hexPath(9.4)} fill={fill} stroke={edge} strokeWidth={0.7} strokeLinejoin="round" />
        {/* Body bands across the axis, like the ringed abdomen of the ant. */}
        <path d="M8.6 7.6V16.4M12 6.6V17.4M15.4 7.6V16.4" stroke={ink} strokeWidth={1.7} strokeLinecap="round" fill="none" />
      </g>
    </svg>
  );
}

// ─── Carved board piece ─────────────────────────────────────────────────────

/** The owner's palette for a carved piece: body in their colour with a
 *  soft top-lit gradient, darker shaded planes, paler inlays, and dark
 *  carved lines that match the outline. */
function carvedPalette(fill: string, gradId: string, fine: boolean): CarvedPalette & { edge: string } {
  const edge = `color-mix(in srgb, black 62%, ${fill})`;
  return {
    A: `url(#${gradId})`,
    S: `color-mix(in srgb, black 24%, ${fill})`,
    L: `color-mix(in srgb, white 55%, ${fill})`,
    B: edge,
    D: edge,
    fine,
    edge,
  };
}

function CarvedToken({
  glyph, size, fill, selected = false, ring = '#e2b553', dimmed = false, rotate = 0, connectors, axis,
}: {
  glyph: CarvedGlyph;
  size: number;
  fill: string;
  selected?: boolean;
  ring?: string;
  dimmed?: boolean;
  /** Turn the animal (degrees, about its centre). */
  rotate?: number;
  /** Ant centre: bars toward its wing cells (deg, 0 = right). */
  connectors?: number[];
  /** Ant wing: the segment's axis and the bar toward the centre cell. */
  axis?: number;
}) {
  const gid = `zi-cv-${fill.replace(/[^a-z0-9]/gi, '')}`;
  const pal = carvedPalette(fill, gid, size >= 40);
  const turn = axis ?? rotate;
  const bars = axis !== undefined ? [axis] : connectors ?? [];
  // The art spans 64 units; 0.375 maps it onto the 24-unit token box.
  const art = `scale(0.375)${turn ? ` rotate(${turn} 32 32)` : ''}`;
  return (
    <svg
      viewBox="-1 -1 26 26"
      width={size}
      height={size}
      aria-hidden
      style={{
        overflow: 'visible',
        display: 'block',
        filter: dimmed ? 'saturate(0.35) brightness(0.8)' : undefined,
      }}
    >
      <defs>
        <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1="0" y1="4" x2="0" y2="60">
          <stop offset="0" stopColor={`color-mix(in srgb, white 16%, ${fill})`} />
          <stop offset="1" stopColor={`color-mix(in srgb, black 14%, ${fill})`} />
        </linearGradient>
      </defs>
      {/* Ant bars: a thin waist joining the cells, under the body. */}
      {bars.map(a => (
        <rect
          key={a}
          x={12}
          y={10.9}
          width={connectorLength(a)}
          height={2.2}
          rx={1.1}
          fill={fill}
          stroke={pal.edge}
          strokeWidth={0.6}
          transform={`rotate(${a} 12 12)`}
        />
      ))}
      <g transform={art}>
        {selected && glyph.body(ring, 9)}
        {/* Contact shadow, then the outline, then the animal. */}
        <g opacity={0.5} transform="translate(0 2.2)">{glyph.body('#000', 4.4)}</g>
        {glyph.body(pal.edge, 4.4)}
        {glyph.paint(pal)}
      </g>
    </svg>
  );
}

/** The brand mark: a lion's face cut into a hexagon, in one gold. The
 *  cuts are see-through, so it sits on any background. */
export function LionMark({ size = 22, color = '#e2b553', className }: { size?: number; color?: string; className?: string }) {
  return (
    <svg viewBox="0 0 256 256" width={size} height={size} className={className} aria-hidden>
      <path d={LION_PATH} fill={color} fillRule="evenodd" />
    </svg>
  );
}

// ─── Image skins ────────────────────────────────────────────────────────────
// One sprite per skin, alpha only (public/pieces/<skin>.webp): a 256px
// slot per animal plus a 3:1 slot for the ant's three-square body, in
// four rows: body, shading, outline, selection halo. Each row is a CSS
// mask over a plain colour, so the owner's colour (any theme, any custom
// colour) tints the art and one small image serves every piece.

const SLOT = 256;
const SPRITE_W = SLOT * 6 + SLOT * 3;
const SPRITE_H = SLOT * 4;
const SLOT_X: Record<PieceType, number> = { lion: 0, elephant: 1, monkey: 2, bat: 3, butterfly: 4, ant: 5 };
type Row = 0 | 1 | 2 | 3;

function maskStyle(skin: ImageSkin, slotX: number, row: Row, h: number): CSSProperties {
  const k = h / SLOT;
  const url = `url(/pieces/${skin}.webp?v=${PIECE_SPRITE_VERSIONS[skin]})`;
  const size = `${SPRITE_W * k}px ${SPRITE_H * k}px`;
  const pos = `${-slotX * k}px ${-row * SLOT * k}px`;
  return {
    position: 'absolute',
    inset: 0,
    maskImage: url, WebkitMaskImage: url,
    maskSize: size, WebkitMaskSize: size,
    maskPosition: pos, WebkitMaskPosition: pos,
    maskRepeat: 'no-repeat', WebkitMaskRepeat: 'no-repeat',
  };
}

/** The masked layers of one animal, `height` px tall. `long` is the ant's
 *  3:1 body. With `board` it also gets an outline, a contact shadow and,
 *  when selected, a halo, so it stands on any square. */
function ImagePiece({
  skin, type, height, fill, long = false, board = false, selected = false, ring = '#e2b553',
}: {
  skin: ImageSkin;
  type: PieceType;
  height: number;
  fill: string;
  long?: boolean;
  board?: boolean;
  selected?: boolean;
  ring?: string;
}) {
  const x = long ? SLOT * 6 : SLOT_X[type] * SLOT;
  const m = (row: Row) => maskStyle(skin, x, row, height);
  const edge = `color-mix(in srgb, black 62%, ${fill})`;
  return (
    <span aria-hidden style={{ position: 'relative', display: 'block', width: long ? height * 3 : height, height }}>
      {board && selected && <span style={{ ...m(3), background: ring }} />}
      {board && <span style={{ ...m(2), background: 'rgba(0,0,0,0.45)', transform: `translateY(${Math.max(1, height * 0.03)}px)` }} />}
      {board && <span style={{ ...m(2), background: edge }} />}
      <span
        style={{
          ...m(0),
          background: board
            ? `linear-gradient(180deg, color-mix(in srgb, white 16%, ${fill}), color-mix(in srgb, black 12%, ${fill}))`
            : fill,
        }}
      />
      <span style={{ ...m(1), background: 'rgba(0,0,0,0.85)' }} />
    </span>
  );
}

function ImageToken({
  skin, type, size, fill, selected, ring, dimmed, rotate, connectors, facing,
}: {
  skin: ImageSkin;
  type: PieceType;
  size: number;
  fill: string;
  selected: boolean;
  ring: string;
  dimmed: boolean;
  rotate: number;
  connectors?: number[];
  facing: 'up' | 'down';
}) {
  const filter = dimmed ? 'saturate(0.35) brightness(0.8)' : undefined;
  // The ant's centre cell draws its whole body along the axis of its three
  // cells: head on one wing, the thorax with all six legs on this square
  // (the part that acts), the abdomen on the other wing, the waists on the
  // square edges. The art's head is at its left end; of the two turns that
  // lay the body on the axis, take the one pointing the head at the
  // opponent (`facing`). Lying across the board, the bottom player's ant
  // looks right and the top player's left, as across a real table.
  if (type === 'ant' && connectors?.length) {
    let axis = connectors[0];
    const headX = -Math.cos((axis * Math.PI) / 180);
    const headY = -Math.sin((axis * Math.PI) / 180);
    const wrong = Math.abs(headY) > 0.3
      ? (facing === 'up') !== (headY < 0)
      : (facing === 'up') !== (headX > 0);
    if (wrong) axis += 180;
    const diagonal = Math.abs(Math.round(axis) % 90) === 45;
    // A cell is the token plus its 2px gap; a diagonal run is longer.
    const cell = size + 2;
    const h = cell * (diagonal ? 1.25 : 1);
    return (
      <div style={{ position: 'relative', width: size, height: size, filter }}>
        <div
          style={{
            position: 'absolute',
            left: size / 2 - h * 1.5,
            top: size / 2 - h / 2,
            transform: `rotate(${axis}deg)`,
          }}
        >
          <ImagePiece skin={skin} type="ant" long height={h} fill={fill} board selected={selected} ring={ring} />
        </div>
      </div>
    );
  }
  return (
    <div style={{ width: size, height: size, filter, transform: rotate && type !== 'ant' ? `rotate(${rotate}deg)` : undefined }}>
      <ImagePiece skin={skin} type={type} height={size} fill={fill} board selected={selected} ring={ring} />
    </div>
  );
}

'use client';
import type { PieceType } from '@/game/types';
import { PieceGlyph } from './PieceArt';

const ORDER: PieceType[] = ['lion', 'elephant', 'ant', 'butterfly', 'bat', 'monkey'];

interface Props {
  /** Pixel size of each glyph. */
  size?: number;
  /** Gap between glyphs. */
  gap?: number;
  /** Optional label rendered after the glyphs. */
  label?: string;
}

/** Loading indicator: the six piece glyphs brighten one after another.
 *  Opacity only (zi-glyph-wave in globals.css), so it runs on the
 *  compositor and never restarts on a parent re-render. */
export default function LoadingGlyphs({ size = 18, gap = 4, label }: Props) {
  return (
    <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      <span style={{ display: 'inline-flex', gap, color: 'var(--zi-text-2)' }} aria-hidden>
        {ORDER.map((type, i) => (
          <span key={type} className="zi-glyph-wave" style={{ animationDelay: `${i * 0.14}s`, lineHeight: 0 }}>
            <PieceGlyph type={type} size={size} />
          </span>
        ))}
      </span>
      {label && <span className="text-sm text-zi-text2">{label}</span>}
    </span>
  );
}

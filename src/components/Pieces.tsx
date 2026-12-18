'use client';
// The piece art in the player's chosen skin. Same props as ./PieceArt,
// with the skin filled in from settings; pass `skin` to pin one (the logo
// is always carved).

import type { ComponentProps } from 'react';
import { useSettings } from '@/hooks/useSettings';
import {
  AntSegment as AntSegmentArt, PieceGlyph as PieceGlyphArt, PieceToken as PieceTokenArt,
} from './PieceArt';

export function PieceGlyph(props: ComponentProps<typeof PieceGlyphArt>) {
  const { pieceSkin } = useSettings();
  return <PieceGlyphArt skin={pieceSkin} {...props} />;
}

export function PieceToken(props: ComponentProps<typeof PieceTokenArt>) {
  const { pieceSkin } = useSettings();
  return <PieceTokenArt skin={pieceSkin} {...props} />;
}

export function AntSegment(props: ComponentProps<typeof AntSegmentArt>) {
  const { pieceSkin } = useSettings();
  return <AntSegmentArt skin={pieceSkin} {...props} />;
}

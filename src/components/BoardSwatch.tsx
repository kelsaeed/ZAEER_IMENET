'use client';
import { inkOn, type Theme } from '@/game/themes';
import type { PieceType } from '@/game/types';
import { PieceToken } from './Pieces';

// One character per square: `T` throne, `#` barrier, `.` plain, and a
// piece letter (capital for player 1, small for player 2).
const LAYOUTS = {
  /** A 7x3 corner of the table, for store cards. */
  strip: ['.L.....', '..#T#..', '.....l.'],
  /** A fuller table, for watching colours change while you pick them. */
  table: ['.e.l..m.', '..####..', 'b..TT...', '...TT..B', '..####..', '.M..L.E.'],
};
const PIECES: Record<string, PieceType> = { l: 'lion', e: 'elephant', m: 'monkey', b: 'bat' };

/** A bit of a theme's board: stone cells, the throne, barriers and pieces
 *  from both sides, so a theme shows as the table itself rather than
 *  loose colour swatches. */
export default function BoardSwatch({
  theme, layout = 'strip', pieceSize = 26,
}: { theme: Theme; layout?: keyof typeof LAYOUTS; pieceSize?: number }) {
  const rows = LAYOUTS[layout];
  return (
    <div
      aria-hidden
      className="grid gap-px p-1 rounded-lg"
      style={{ gridTemplateColumns: `repeat(${rows[0].length}, 1fr)`, background: theme.boardBg, border: `1px solid ${theme.boardBorder}` }}
    >
      {rows.flatMap((row, r) => Array.from(row, (ch, c) => {
        const bg = ch === 'T' ? theme.throneBg : ch === '#' ? theme.barrierBg : (r + c) % 2 === 0 ? theme.cellLight : theme.cellDark;
        const piece = PIECES[ch.toLowerCase()];
        const fill = ch === ch.toUpperCase() ? theme.p1Color : theme.p2Color;
        return (
          <div key={`${r}-${c}`} className="aspect-square min-w-0 rounded-[2px] flex items-center justify-center" style={{ background: bg }}>
            {piece && <PieceToken type={piece} size={pieceSize} fill={fill} ink={inkOn(fill)} />}
          </div>
        );
      }))}
    </div>
  );
}

import { ImageResponse } from 'next/og';
import { getSupabaseServer } from '@/lib/supabase/server';
import { BOARD_SIZE, isBarrier, isThrone } from '@/game/constants';
import { parsePuzzleSnapshot } from '@/game/puzzleTypes';
import type { GamePiece } from '@/game/types';
import { CHROME, THEMES, inkOn } from '@/game/themes';
import { PieceGlyph } from '@/components/PieceArt';

// Open Graph card for /puzzle. Next.js auto-routes this file to
// /puzzle/opengraph-image and surfaces it via the `og:image` meta on
// the puzzle page when generateMetadata in layout.tsx isn't overriding.
//
// The card is generated on the server with the live position of
// today's puzzle so a friend who lands on a shared link sees the
// actual board they're being challenged with — not a generic
// branded thumbnail.

export const runtime = 'nodejs';
// Render per-request, never at build time. The OG image embeds the
// live puzzle position so static generation would either bake in a
// snapshot from the build moment or — when the build server has no
// supabase env / no puzzle for today — feed `undefined` into the
// satori renderer, which fails with "Cannot read properties of
// undefined (reading 'trim')". `force-dynamic` makes Vercel call the
// handler on every request.
export const dynamic = 'force-dynamic';
export const alt = 'Zaeer Imenet daily puzzle';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

// The default Basalt table: carved stone cells, a gilded throne, bone and
// red-lacquer tokens. Pulled from the theme so the card matches the game.
const BASALT = THEMES[0];
const PALETTE = {
  bg:        CHROME.bg,
  frame:     BASALT.boardBg,
  cellLight: BASALT.cellLight,
  cellDark:  BASALT.cellDark,
  throneBg:  BASALT.throneBg,
  barrier:   BASALT.barrierBg,
  line:      CHROME.lineStrong,
  text:      CHROME.text,
  muted:     CHROME.text2,
  accent:    CHROME.gold,
  p1:        BASALT.p1Color,
  p2:        BASALT.p2Color,
};

interface PuzzleRow {
  id: string;
  puzzle_date: string;
  position: unknown;
  side_to_move: 1 | 2;
  difficulty: number;
  title_en: string | null;
}

export default async function OpenGraphImage() {
  // Try to render today's actual puzzle. Anything that goes wrong —
  // no puzzle, parse failure, supabase down — falls through to a
  // generic branded card so the OG image is never broken.
  let puzzle: PuzzleRow | null = null;
  let pieces: GamePiece[] = [];
  try {
    const supabase = getSupabaseServer();
    const today = new Date().toISOString().slice(0, 10);
    const { data } = await supabase
      .from('daily_puzzles')
      .select('id, puzzle_date, position, side_to_move, difficulty, title_en')
      .eq('status', 'published')
      .eq('puzzle_date', today)
      .maybeSingle();
    if (data) {
      puzzle = data as unknown as PuzzleRow;
      const snap = parsePuzzleSnapshot(puzzle.position);
      pieces = snap.pieces;
    }
  } catch {
    /* fall through to generic card */
  }

  const cell = 30; // px: 16 cells x 30 = 480 px board
  const boardSize = cell * BOARD_SIZE;

  const date = puzzle?.puzzle_date ?? new Date().toISOString().slice(0, 10);

  return new ImageResponse(
    (
      <div
        style={{
          width: 1200,
          height: 630,
          display: 'flex',
          background: PALETTE.bg,
          color: PALETTE.text,
          padding: 64,
          gap: 64,
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        {/* Board */}
        <div
          style={{
            width: boardSize + 16,
            height: boardSize + 16,
            padding: 8,
            borderRadius: 12,
            background: PALETTE.frame,
            border: `1px solid ${PALETTE.line}`,
            display: 'flex',
            flexDirection: 'column',
            alignSelf: 'center',
          }}
        >
          {Array.from({ length: BOARD_SIZE }).map((_, row) => (
            <div key={row} style={{ display: 'flex' }}>
              {Array.from({ length: BOARD_SIZE }).map((_, col) => {
                const isEven = (row + col) % 2 === 0;
                let bg = isEven ? PALETTE.cellLight : PALETTE.cellDark;
                if (isThrone(row, col)) bg = PALETTE.throneBg;
                if (isBarrier(row, col)) bg = PALETTE.barrier;
                const piece = pieces.find(p => p.row === row && p.col === col);
                const fill = piece ? (piece.player === 1 ? PALETTE.p1 : PALETTE.p2) : null;
                return (
                  <div
                    key={col}
                    style={{
                      width: cell,
                      height: cell,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      background: bg,
                    }}
                  >
                    {piece && fill ? (
                      <div
                        style={{
                          width: cell - 4,
                          height: cell - 4,
                          borderRadius: 999,
                          background: fill,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <PieceGlyph type={piece.type} size={cell - 10} ink={inkOn(fill)} cut={fill} />
                      </div>
                    ) : (
                      // Satori needs a real child in every cell.
                      <div style={{ display: 'flex', width: 1, height: 1 }} />
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Copy */}
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, justifyContent: 'space-between', paddingTop: 8, paddingBottom: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <PieceGlyph type="lion" size={40} ink={PALETTE.accent} cut={PALETTE.bg} />
            <span style={{ fontSize: 30, fontWeight: 600 }}>Zaeer Imenet</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <span style={{ fontSize: 24, color: PALETTE.muted }}>Daily puzzle · {date}</span>
            <span style={{ fontSize: 52, fontWeight: 600, lineHeight: 1.1 }}>
              {puzzle?.title_en ?? "Today's puzzle"}
            </span>
            {puzzle && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginTop: 6 }}>
                <div style={{ display: 'flex', gap: 5 }}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div
                      key={i}
                      style={{
                        width: 10,
                        height: 22,
                        borderRadius: 3,
                        background: i < puzzle!.difficulty ? PALETTE.accent : CHROME.raised2,
                      }}
                    />
                  ))}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 24, color: PALETTE.muted }}>
                  <div
                    style={{
                      width: 16,
                      height: 16,
                      borderRadius: 999,
                      background: puzzle.side_to_move === 1 ? PALETTE.p1 : PALETTE.p2,
                    }}
                  />
                  {puzzle.side_to_move === 1 ? 'Player 1 to move' : 'Player 2 to move'}
                </div>
              </div>
            )}
            {!puzzle && (
              <span style={{ fontSize: 26, color: PALETTE.muted }}>
                A new position every day. Keep your streak going.
              </span>
            )}
          </div>

          <span style={{ fontSize: 22, color: PALETTE.muted }}>Play free at zaeer-imenet.vercel.app</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}

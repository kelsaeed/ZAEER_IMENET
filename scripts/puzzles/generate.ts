// Looks for puzzles: random small positions where player 1 has exactly one
// winning plan. Prints one JSON object per find.
//   npx tsx scripts/puzzles/generate.ts <seconds> <seed> [longest win]
import type { GamePiece, Orientation, PieceType, Player } from '../../src/game/types';
import { LION, SQ, TYPE, TYPES, Pos, movePiece, moveTarget, posFromPieces, toPuzzleMove, topAt, type Move } from '../../src/game/fastEngine';
import { TooHard, after, budget, distance, legalMoves, nearMisses, winningMoves, wins } from './solver';

const [secs, seed, maxWin] = [Number(process.argv[2] ?? 60), Number(process.argv[3] ?? 1), Number(process.argv[4] ?? 3)];
let x = seed * 7919 + 17;
const rnd = () => (x = (x * 48271) % 2147483647) / 2147483647;
for (let i = 0; i < 10; i++) rnd();
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const pick = <T,>(a: readonly T[]) => a[Math.floor(rnd() * a.length)];

const SUPPORT: PieceType[] = ['elephant', 'elephant', 'bat', 'bat', 'ant', 'butterfly', 'monkey'];
const ORIENTATIONS: Orientation[] = ['horizontal', 'vertical', 'diagonal', 'antidiagonal'];

function randomPieces(): GamePiece[] | null {
  const used = new Set<number>();
  const out: GamePiece[] = [];
  const add = (type: PieceType, player: Player, near: number): boolean => {
    for (let t = 0; t < 30; t++) {
      const r = int(Math.max(0, 7 - near), Math.min(15, 8 + near)), c = int(Math.max(0, 7 - near), Math.min(15, 8 + near));
      if ((r >= 7 && r <= 8 && c >= 7 && c <= 8) || ((r === 6 || r === 9) && c >= 6 && c <= 9)) continue;
      const orientation = type === 'ant' ? pick(ORIENTATIONS) : undefined;
      const cells = [[r, c]];
      if (type === 'ant') {
        if (r < 1 || r > 14 || c < 1 || c > 14) continue;
        const [dr, dc] = { horizontal: [0, 1], vertical: [1, 0], diagonal: [1, 1], antidiagonal: [1, -1] }[orientation!];
        cells.push([r + dr, c + dc], [r - dr, c - dc]);
        if (cells.some(([a, b]) => (a >= 6 && a <= 9 && b >= 6 && b <= 9))) continue;
      }
      if (cells.some(([a, b]) => used.has(a * 16 + b))) continue;
      cells.forEach(([a, b]) => used.add(a * 16 + b));
      const n = out.filter(p => p.type === type && p.player === player).length + 1;
      out.push({
        id: `${type}_p${player}_${n}`, type, player, row: r, col: c,
        hp: type === 'elephant' ? 2 : 1, isDamaged: false, isParalyzed: false,
        ...(orientation ? { orientation } : {}),
      } as GamePiece);
      return true;
    }
    return false;
  };
  const ok = [
    add('lion', 1, int(3, 7)),
    add('lion', 2, int(3, 7)),
    rnd() < 0.35 ? add('lion', 1, 7) : true,
    rnd() < 0.35 ? add('lion', 2, 7) : true,
    ...Array.from({ length: int(2, 4) }, () => add(pick(SUPPORT), 1, 7)),
    ...Array.from({ length: int(2, 5) }, () => add(pick(SUPPORT), 2, int(4, 7))),
  ];
  return ok.every(Boolean) ? out : null;
}

const captures = (pos: Pos, m: Move) => topAt(pos, moveTarget(m)) >= 0 && moveTarget(m) !== pos.d[SQ + movePiece(m)];

interface Line { moves: Move[]; misses: number[]; quiet: number; pieces: Set<number> }

/** The toughest play by both sides, if the winner has one right move at
 *  every step of it. */
function onlyLine(pos: Pos, n: number): Line | null {
  const right = winningMoves(pos, n);
  if (right.length !== 1) return null;
  const m = right[0];
  const here: Line = { moves: [m], misses: [n > 1 ? nearMisses(pos, n).length : 0], quiet: captures(pos, m) ? 0 : 1, pieces: new Set([movePiece(m)]) };
  if (n === 1) return here;
  const next = after(pos, m);
  let best: Line | null = null, bestWorth = -1;
  for (const reply of legalMoves(next)) {
    const p = after(next, reply);
    if (distance(p, n - 1) !== n - 1) continue;
    const rest = onlyLine(p, n - 1);
    if (!rest) continue;
    const worth = rest.misses.reduce((a, b) => a + b, 0) + rest.quiet * 4 + (captures(next, reply) ? 6 : 0);
    if (worth > bestWorth) { bestWorth = worth; best = { ...rest, moves: [m, reply, ...rest.moves] }; }
  }
  if (!best) return null;
  return {
    moves: best.moves, misses: [...here.misses, ...best.misses], quiet: here.quiet + best.quiet,
    pieces: new Set([...Array.from(here.pieces), ...Array.from(best.pieces)]),
  };
}

const until = Date.now() + secs * 1000;
let looked = 0;
while (Date.now() < until) {
  const pieces = randomPieces();
  if (!pieces) continue;
  looked++;
  try {
    budget(400_000);
    const pos = posFromPieces(pieces, 1);
    const n = distance(pos, maxWin);
    if (n < 2) continue;
    budget(6_000_000);
    let line = onlyLine(pos, n);
    if (!line) continue;
    const lionOnly = (l: Line) => Array.from(l.pieces).every(i => pos.d[TYPE + i] === LION);
    // A lion strolling to the throne is no puzzle.
    if (lionOnly(line) && (line.misses[0] < 4 || line.moves.length < 5)) continue;
    // Drop pieces that do nothing: the puzzle must not lose a tempting
    // mistake or change its answer without them.
    let kept = pieces;
    for (const p of pieces) {
      if (kept.length <= 7) break;
      const fewer = kept.filter(q => q !== p);
      const q = posFromPieces(fewer, 1);
      if (distance(q, n) !== n) continue;
      const l = onlyLine(q, n);
      if (!l || l.misses[0] < line.misses[0]) continue;
      kept = fewer; line = l;
    }
    const start = posFromPieces(kept, 1);
    const first = line.moves[0];
    const moved = after(start, first);
    const sq = moveTarget(first);
    // Offered: the defender could take the piece that just moved.
    const offered = legalMoves(moved).some(r => moveTarget(r) === sq && captures(moved, r));
    // Urgent: without this move, the defender would win soon.
    const idle = after(start, first);
    idle.copyFrom(start);
    idle.side = 1;
    const urgent = wins(idle, 2);
    const d = moved.d;
    const ids = kept.map(p => p.id);
    console.log(JSON.stringify({
      n, misses: line.misses, quiet: line.quiet, offered, urgent, movers: Array.from(line.pieces, i => TYPES[d[TYPE + i]]),
      score: line.misses[0] * 2 + line.misses.slice(1).reduce((a, b) => a + b, 0) + line.quiet * 5 + (offered ? 12 : 0) + (urgent ? 10 : 0) + (n - 2) * 15 + (line.pieces.size - 1) * 8,
      line: line.moves.map(m => toPuzzleMove(ids, m)), pieces: kept,
    }));
  } catch (e) {
    if (!(e instanceof TooHard)) throw e;
  }
}
console.error(`seed ${seed}: looked at ${looked}`);

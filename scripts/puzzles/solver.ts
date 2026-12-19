// Finds forced wins and checks that a puzzle has one answer. Runs on the
// fast copy of the rules; the finished puzzles are proved again with the
// real ones (see puzzlePack.test.ts).

import { Pos, generateMoves, hashInto, play, type Move } from '../../src/game/fastEngine';

const TT = 1 << 20;
const ttLo = new Int32Array(TT), ttHi = new Int32Array(TT);
/** Depth * 2 + result + 1; 0 is empty. */
const ttVal = new Int16Array(TT);
const key = new Int32Array(2);
const stack = Array.from({ length: 40 }, () => new Pos());
const buffers = Array.from({ length: 40 }, () => new Int32Array(2048));

export class TooHard extends Error {}
let nodes = 0;
let limit = Infinity;
/** Also try attacker moves that threaten nothing. Slow, and only matters
 *  when the defender would rather not move at all. */
let thorough = false;

export function budget(maxNodes: number, exhaustive = false): void {
  nodes = 0;
  limit = maxNodes;
  if (exhaustive !== thorough) ttVal.fill(0);
  thorough = exhaustive;
}

function step(ply: number, pos: Pos, m: Move): Pos {
  if (++nodes > limit) throw new TooHard();
  const next = stack[ply];
  next.copyFrom(pos);
  play(next, m);
  return next;
}

/** Can the side to move force a win within `n` of its own moves? */
export function wins(pos: Pos, n: number, ply = 0): boolean {
  if (n <= 0 || pos.winner >= 0) return false;
  hashInto(pos, key);
  const lo = key[0], hi = key[1], slot = (lo ^ (n * 0x9e3779b1)) & (TT - 1);
  if (ttVal[slot] && ttLo[slot] === lo && ttHi[slot] === hi && ttVal[slot] >> 1 === n) return (ttVal[slot] & 1) === 1;
  const buf = buffers[ply];
  const count = generateMoves(pos, buf, 'all');
  let won = false;
  for (let i = 0; i < count && !won; i++) won = step(ply, pos, buf[i]).winner === pos.side;
  for (let i = 0; i < count && !won && n > 1; i++) won = holds(pos, buf[i], n, ply);
  ttLo[slot] = lo; ttHi[slot] = hi; ttVal[slot] = n * 2 + (won ? 1 : 0);
  return won;
}

/** Does this move threaten to win within n - 1 more? */
function threatens(pos: Pos, m: Move, n: number, ply: number): boolean {
  const next = step(ply, pos, m);
  next.side = pos.side;
  return wins(next, n - 1, ply + 1);
}

/** Does this move win by force within `n` moves, itself included? */
export function holds(pos: Pos, m: Move, n: number, ply = 0): boolean {
  let next = step(ply, pos, m);
  if (next.winner >= 0) return next.winner === pos.side;
  if (n <= 1) return false;
  if (!thorough) {
    if (!threatens(pos, m, n, ply)) return false;
    next = step(ply, pos, m);
  }
  return loses(next, n - 1, ply + 1);
}

/** Every reply of the side to move runs into a win within `n` moves. */
function loses(pos: Pos, n: number, ply: number): boolean {
  const buf = buffers[ply];
  const count = generateMoves(pos, buf, 'all');
  if (count === 0) return false;
  // Cheap refutations first: a reply that wins outright.
  for (let i = 0; i < count; i++) if (step(ply, pos, buf[i]).winner >= 0) return false;
  for (let i = 0; i < count; i++) if (!wins(step(ply, pos, buf[i]), n, ply + 1)) return false;
  return true;
}

export function legalMoves(pos: Pos): Move[] {
  const buf = new Int32Array(2048);
  return Array.from(buf.subarray(0, generateMoves(pos, buf, 'all')));
}

export function after(pos: Pos, m: Move): Pos {
  const next = new Pos();
  next.copyFrom(pos);
  play(next, m);
  return next;
}

export const winningMoves = (pos: Pos, n: number) => legalMoves(pos).filter(m => holds(pos, m, n));

/** Moves that set up a win but let the defender off: the tempting mistakes. */
export const nearMisses = (pos: Pos, n: number) =>
  legalMoves(pos).filter(m => !holds(pos, m, n) && threatens(pos, m, n, 0));

/** Fewest moves to a forced win, or 0 when there is none within `max`. */
export function distance(pos: Pos, max: number): number {
  for (let n = 1; n <= max; n++) if (wins(pos, n)) return n;
  return 0;
}

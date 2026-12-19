// The rules in ./logic, rebuilt on flat number arrays so a search can look at
// hundreds of thousands of positions a second. ./logic stays the authority:
// fastEngine.test.ts plays thousands of random positions through both and
// fails on any difference in legal moves or results. Change a rule there and
// that test tells you to change it here.

import { BOARD_SIZE, canPieceKill, isBarrier, isThrone } from './constants';
import type { GamePiece, Orientation, PieceType, Player } from './types';
import type { PuzzleMove } from './puzzleTypes';

export const TYPES: PieceType[] = ['lion', 'elephant', 'ant', 'butterfly', 'bat', 'monkey'];
export const LION = 0, ELEPHANT = 1, ANT = 2, BUTTERFLY = 3, BAT = 4, MONKEY = 5;
const ORIENTATIONS: Orientation[] = ['horizontal', 'vertical', 'diagonal', 'antidiagonal'];

/** Most pieces a position may hold; a full game has 24. */
export const MAX_PIECES = 32;

// Per-piece fields, each a block of MAX_PIECES numbers in Pos.d. Links to
// other pieces are indexes, -1 for none. SQ is row * 16 + col, -1 when dead.
export const TYPE = 0;
export const OWNER = MAX_PIECES;
export const SQ = MAX_PIECES * 2;
export const HP = MAX_PIECES * 3;
export const FROZEN = MAX_PIECES * 4;
export const FROZEN_BY = MAX_PIECES * 5;
export const SHIELDED_BY = MAX_PIECES * 6;
export const SHIELDING = MAX_PIECES * 7;
export const FREEZING = MAX_PIECES * 8;
export const ORI = MAX_PIECES * 9;
export const COOLDOWN = MAX_PIECES * 10;
/** Pieces whose centre is on each square, then ant wings on each square. */
export const OCC = MAX_PIECES * 11;
export const WING = OCC + 256;
const SIZE = WING + 256;

/** KILLS[attacker * 6 + target] */
const KILLS = new Uint8Array(36);
TYPES.forEach((a, i) => TYPES.forEach((b, j) => { KILLS[i * 6 + j] = canPieceKill(a, b) ? 1 : 0; }));

export const BARRIER = new Uint8Array(256);
export const THRONE = new Uint8Array(256);
for (let s = 0; s < 256; s++) {
  if (isBarrier(s >> 4, s & 15)) BARRIER[s] = 1;
  if (isThrone(s >> 4, s & 15)) THRONE[s] = 1;
}

const WING_DR = [0, -1, -1, -1];
const WING_DC = [-1, 0, -1, 1];

// Directions as row/col steps: four straight, then four diagonal.
const DR = [-1, 1, 0, 0, -1, -1, 1, 1];
const DC = [0, 0, -1, 1, -1, 1, -1, 1];

// ─── Moves ───────────────────────────────────────────────────────────────────
// One whole turn in one number: piece, target square, and for ants the turn
// before the move, the turn after it, and whether it only turned in place.

export type Move = number;
const PRE = 1 << 13, POST = 1 << 16, TURN_ONLY = 1 << 19;

export const movePiece = (m: Move) => m & 31;
export const moveTarget = (m: Move) => (m >> 5) & 255;
const movePre = (m: Move) => (m >> 13) & 7;
const movePost = (m: Move) => (m >> 16) & 7;
const encode = (piece: number, sq: number) => piece | (sq << 5);

export class Pos {
  d = new Int16Array(SIZE);
  n = 0;
  /** 0 or 1; player 1 is 0. */
  side = 0;
  /** -1 while the game is on, else the winning side. */
  winner = -1;

  copyFrom(o: Pos): void {
    this.d.set(o.d);
    this.n = o.n;
    this.side = o.side;
    this.winner = o.winner;
  }
}

export function posFromPieces(pieces: readonly GamePiece[], currentPlayer: Player): Pos {
  if (pieces.length > MAX_PIECES) throw new Error(`fastEngine: ${pieces.length} pieces`);
  const pos = new Pos();
  const d = pos.d;
  const index = new Map(pieces.map((p, i) => [p.id, i]));
  const link = (id: string | undefined) => (id === undefined ? -1 : index.get(id) ?? -1);
  pos.n = pieces.length;
  pos.side = currentPlayer - 1;
  pieces.forEach((p, i) => {
    d[TYPE + i] = TYPES.indexOf(p.type);
    d[OWNER + i] = p.player - 1;
    d[SQ + i] = p.row * 16 + p.col;
    d[HP + i] = p.hp;
    d[FROZEN + i] = p.isParalyzed ? 1 : 0;
    d[FROZEN_BY + i] = link(p.paralyzedBy);
    d[SHIELDED_BY + i] = link(p.shieldedBy);
    d[SHIELDING + i] = link(p.shielding);
    d[FREEZING + i] = link(p.paralyzing);
    d[ORI + i] = p.orientation ? ORIENTATIONS.indexOf(p.orientation) : 0;
    d[COOLDOWN + i] = p.cooldown ?? 0;
    addToGrid(d, i, 1);
  });
  return pos;
}

export function toPuzzleMove(ids: readonly string[], m: Move): PuzzleMove {
  const i = movePiece(m), sq = moveTarget(m);
  const out: PuzzleMove = { pieceId: ids[i], target: { row: sq >> 4, col: sq & 15 } };
  if (movePre(m)) out.preRotateTo = ORIENTATIONS[movePre(m) - 1];
  if (movePost(m)) out.rotateTo = ORIENTATIONS[movePost(m) - 1];
  if (m & TURN_ONLY) out.rotateOnly = true;
  return out;
}

// ─── Grid ────────────────────────────────────────────────────────────────────

function addToGrid(d: Int16Array, i: number, by: number): void {
  const s = d[SQ + i];
  d[OCC + s] += by;
  if (d[TYPE + i] === ANT) addWings(d, s, d[ORI + i], by);
}

function addWings(d: Int16Array, s: number, ori: number, by: number): void {
  const r = s >> 4, c = s & 15, dr = WING_DR[ori], dc = WING_DC[ori];
  const r1 = r + dr, c1 = c + dc, r2 = r - dr, c2 = c - dc;
  if (r1 >= 0 && r1 < 16 && c1 >= 0 && c1 < 16) d[WING + r1 * 16 + c1] += by;
  if (r2 >= 0 && r2 < 16 && c2 >= 0 && c2 < 16) d[WING + r2 * 16 + c2] += by;
}

function moveTo(d: Int16Array, i: number, s: number): void {
  addToGrid(d, i, -1);
  d[SQ + i] = s;
  addToGrid(d, i, 1);
}

/** The piece combat happens with on a square: a shielding butterfly or a
 *  freezing bat before whatever is under it. -1 when empty. */
export function topAt(pos: Pos, s: number): number {
  const d = pos.d;
  if (d[OCC + s] === 0) return -1;
  let first = -1;
  for (let i = 0; i < pos.n; i++) {
    if (d[SQ + i] !== s) continue;
    if (d[SHIELDING + i] >= 0 || d[FREEZING + i] >= 0) return i;
    if (first < 0) first = i;
  }
  return first;
}

// ─── Move generation ─────────────────────────────────────────────────────────

/** Can a piece of this type and side take something on this enemy square? */
function canAttack(d: Int16Array, type: number, owner: number, top: number): boolean {
  const topType = d[TYPE + top];
  if (KILLS[type * 6 + topType]) return true;
  if (topType === BUTTERFLY && d[SHIELDING + top] >= 0) {
    return KILLS[type * 6 + d[TYPE + d[SHIELDING + top]]] === 1;
  }
  if (topType === BAT && d[FREEZING + top] >= 0) {
    const under = d[FREEZING + top];
    return d[OWNER + under] !== owner && KILLS[type * 6 + d[TYPE + under]] === 1;
  }
  return false;
}

/** Can it strike through its own bat at the enemy the bat is holding? */
function canLunge(pos: Pos, type: number, owner: number, s: number): boolean {
  if (type === BAT) return false;
  const d = pos.d;
  for (let i = 0; i < pos.n; i++) {
    if (d[SQ + i] !== s || d[TYPE + i] !== BAT || d[OWNER + i] !== owner || d[FREEZING + i] < 0) continue;
    const under = d[FREEZING + i];
    return d[OWNER + under] !== owner && KILLS[type * 6 + d[TYPE + under]] === 1;
  }
  return false;
}

/** Every legal turn for the side to move, written to `out`; returns how many.
 *  Ant turns multiply quickly. `antTurns` picks how much of that to list:
 *  'all' (proofs), or 'few' for search, which skips turning before a move. */
export function generateMoves(pos: Pos, out: Int32Array, antTurns: 'all' | 'few'): number {
  const d = pos.d, side = pos.side;
  let n = 0;
  for (let i = 0; i < pos.n; i++) {
    const s = d[SQ + i];
    if (s < 0 || d[OWNER + i] !== side || d[FROZEN + i]) continue;
    const type = d[TYPE + i];
    if (type === ANT) { n = antMoves(pos, i, out, n, antTurns); continue; }

    const r0 = s >> 4, c0 = s & 15;
    const from = type === LION || type === ELEPHANT || type === MONKEY ? 0 : 4;
    const to = type === LION || type === ELEPHANT ? 4 : 8;
    const reach = type === LION ? 1 : type === MONKEY ? 4 : BOARD_SIZE;
    for (let k = from; k < to; k++) {
      let r = r0, c = c0;
      for (let step = 1; step <= reach; step++) {
        r += DR[k]; c += DC[k];
        if (r < 0 || r > 15 || c < 0 || c > 15) break;
        const t = r * 16 + c;
        if (BARRIER[t] || d[WING + t]) { if (type === MONKEY) continue; break; }
        if (THRONE[t]) { if (type === LION) out[n++] = encode(i, t); continue; }
        if (d[OCC + t] === 0) { out[n++] = encode(i, t); continue; }

        const top = topAt(pos, t);
        const mine = d[OWNER + top] === side;
        let ok: boolean;
        if (type === BAT) {
          const topType = d[TYPE + top];
          ok = !mine && (topType === BUTTERFLY || (topType !== BAT && d[FROZEN_BY + top] < 0));
        } else if (type === ELEPHANT && d[COOLDOWN + i] > 0) {
          ok = false;
        } else if (mine) {
          ok = (type === BUTTERFLY && d[SHIELDED_BY + top] < 0 && d[TYPE + top] !== BUTTERFLY && d[TYPE + top] !== BAT)
            || canLunge(pos, type, side, t);
        } else {
          ok = canAttack(d, type, side, top);
        }
        if (ok) out[n++] = encode(i, t);
        if (type !== MONKEY) break; // monkeys jump over pieces
      }
    }
  }
  return n;
}

function wingSquareFree(pos: Pos, ant: number, dying: number, r: number, c: number): boolean {
  if (r < 0 || r > 15 || c < 0 || c > 15) return false;
  const s = r * 16 + c;
  if (BARRIER[s] || THRONE[s]) return false;
  const d = pos.d;
  // The ant itself is off the grid while this runs.
  if (d[OCC + s] === 0 && d[WING + s] === 0) return true;
  const shield = d[SHIELDED_BY + ant];
  for (let i = 0; i < pos.n; i++) {
    if (i === ant || i === dying || i === shield || d[SQ + i] < 0) continue;
    const p = d[SQ + i];
    if (p === s) return false;
    if (d[TYPE + i] === ANT) {
      const dr = WING_DR[d[ORI + i]], dc = WING_DC[d[ORI + i]];
      const pr = p >> 4, pc = p & 15;
      if ((pr + dr === r && pc + dc === c) || (pr - dr === r && pc - dc === c)) return false;
    }
  }
  return true;
}

/** Can the ant on `s` lie in this orientation? (It never blocks itself.) */
function canTurnTo(d: Int16Array, s: number, ori: number): boolean {
  const r = s >> 4, c = s & 15, dr = WING_DR[ori], dc = WING_DC[ori];
  for (let k = -1; k <= 1; k += 2) {
    const wr = r + dr * k, wc = c + dc * k;
    if (wr < 0 || wr > 15 || wc < 0 || wc > 15) return false;
    const w = wr * 16 + wc;
    if (BARRIER[w] || THRONE[w] || d[OCC + w] || d[WING + w]) return false;
  }
  return true;
}

const scratch = new Pos();

function antMoves(pos: Pos, ant: number, out: Int32Array, n: number, turns: 'all' | 'few'): number {
  const d = pos.d, side = pos.side;
  const s0 = d[SQ + ant], ori0 = d[ORI + ant];
  const r0 = s0 >> 4, c0 = s0 & 15;

  let canTurn = 0;
  for (let o = 0; o < 4; o++) if (o !== ori0 && canTurnTo(d, s0, o)) canTurn |= 1 << o;

  for (let pre = -1; pre < 4; pre++) {
    if (pre >= 0 && (turns === 'few' || !(canTurn & (1 << pre)))) continue;
    const ori = pre < 0 ? ori0 : pre;
    const wr = WING_DR[ori], wc = WING_DC[ori];
    const preBits = pre < 0 ? 0 : (pre + 1) * PRE;
    for (let k = 0; k < 4; k++) {
      let r = r0, c = c0;
      for (let step = 1; step <= 4; step++) {
        r += DR[k]; c += DC[k];
        if (r < 0 || r > 15 || c < 0 || c > 15) break;
        const t = r * 16 + c;
        if (BARRIER[t] || THRONE[t]) break;
        let dying = -1, attack = false;
        if (d[OCC + t] !== 0) {
          const top = topAt(pos, t);
          if (d[OWNER + top] !== side) {
            const under = d[TYPE + top] === BAT ? d[FREEZING + top] : -1;
            if (under >= 0 && d[OWNER + under] !== side) {
              if (d[TYPE + under] === ELEPHANT) { attack = true; dying = under; }
            } else if (d[TYPE + top] === ELEPHANT
              || (d[TYPE + top] === BUTTERFLY && d[SHIELDING + top] >= 0 && d[TYPE + d[SHIELDING + top]] === ELEPHANT)) {
              attack = true; dying = top;
            }
          } else if (canLunge(pos, ANT, side, t)) {
            attack = true;
            for (let i = 0; i < pos.n; i++) {
              if (d[SQ + i] === t && d[TYPE + i] === BAT && d[OWNER + i] === side && d[FREEZING + i] >= 0) { dying = d[FREEZING + i]; break; }
            }
          }
          if (!attack) break;
        }
        addToGrid(d, ant, -1);
        const fits = wingSquareFree(pos, ant, dying, r + wr, c + wc) && wingSquareFree(pos, ant, dying, r - wr, c - wc);
        addToGrid(d, ant, 1);
        if (fits) {
          const m = encode(ant, t) | preBits;
          out[n++] = m;
          // Turning after the move depends on the board it leaves behind.
          if (attack) {
            scratch.copyFrom(pos);
            applyWithoutEnding(scratch, m);
            if (scratch.winner < 0) {
              const at = scratch.d[SQ + ant];
              for (let o = 0; o < 4; o++) if (o !== ori && canTurnTo(scratch.d, at, o)) out[n++] = m | ((o + 1) * POST);
            }
          } else {
            addToGrid(d, ant, -1);
            // A butterfly on the ant travels with it, so it never blocks.
            const shield = d[SHIELDED_BY + ant];
            if (shield >= 0) d[OCC + s0]--;
            for (let o = 0; o < 4; o++) if (o !== ori && canTurnTo(d, t, o)) out[n++] = m | ((o + 1) * POST);
            if (shield >= 0) d[OCC + s0]++;
            addToGrid(d, ant, 1);
          }
        }
        if (attack) break;
      }
    }
  }
  for (let o = 0; o < 4; o++) {
    if (canTurn & (1 << o)) out[n++] = encode(ant, s0) | ((o + 1) * POST) | TURN_ONLY;
  }
  return n;
}

// ─── Playing a move ──────────────────────────────────────────────────────────

function kill(d: Int16Array, t: number): void {
  if (d[SHIELDED_BY + t] >= 0) d[SHIELDING + d[SHIELDED_BY + t]] = -1;
  if (d[SHIELDING + t] >= 0) d[SHIELDED_BY + d[SHIELDING + t]] = -1;
  if (d[FROZEN_BY + t] >= 0) d[FREEZING + d[FROZEN_BY + t]] = -1;
  if (d[FREEZING + t] >= 0) { d[FROZEN + d[FREEZING + t]] = 0; d[FROZEN_BY + d[FREEZING + t]] = -1; }
  addToGrid(d, t, -1);
  d[SQ + t] = -1;
}

/** Move the piece, and the butterfly on it. */
function place(d: Int16Array, i: number, s: number): void {
  moveTo(d, i, s);
  if (d[SHIELDED_BY + i] >= 0) moveTo(d, d[SHIELDED_BY + i], s);
}

function applyWithoutEnding(pos: Pos, m: Move): void {
  const d = pos.d, i = movePiece(m), t = moveTarget(m);
  if (movePre(m)) {
    addToGrid(d, i, -1);
    d[ORI + i] = movePre(m) - 1;
    addToGrid(d, i, 1);
  }
  const type = d[TYPE + i], me = d[OWNER + i], from = d[SQ + i];
  const dr = Math.sign((t >> 4) - (from >> 4)), dc = Math.sign((t & 15) - (from & 15));
  const before = t - dr * 16 - dc; // the square it stops on when it bounces

  if (type === BUTTERFLY && d[SHIELDING + i] >= 0) {
    d[SHIELDED_BY + d[SHIELDING + i]] = -1;
    d[SHIELDING + i] = -1;
  }
  if (type === BAT && d[FREEZING + i] >= 0) {
    d[FROZEN + d[FREEZING + i]] = 0;
    d[FROZEN_BY + d[FREEZING + i]] = -1;
    d[FREEZING + i] = -1;
  }

  const top = topAt(pos, t);
  let attacked = false;
  if (top < 0) {
    place(d, i, t);
  } else {
    const topType = d[TYPE + top];
    const under = topType === BAT ? d[FREEZING + top] : -1;
    const guarded = topType === BUTTERFLY ? d[SHIELDING + top] : -1;
    const mine = d[OWNER + top] === me;
    const strikesUnder = under >= 0 && d[OWNER + under] !== me && type !== BAT && KILLS[type * 6 + d[TYPE + under]] === 1;

    if (mine && !strikesUnder) {
      if (type === BUTTERFLY && d[SHIELDED_BY + top] < 0 && topType !== BUTTERFLY && topType !== BAT) {
        d[SHIELDING + i] = top;
        d[SHIELDED_BY + top] = i;
      }
      moveTo(d, i, t);
    } else {
      attacked = true;
      if (type === MONKEY && topType === BAT && !mine) {
        kill(d, top);
        if (under >= 0) {
          // Stops in front of the piece it freed, walking back to a free square.
          let r = (t >> 4) - dr, c = (t & 15) - dc;
          for (let back = 1; back < BOARD_SIZE; back++) {
            const s = r * 16 + c;
            const others = d[OCC + s] - (s === from ? 1 : 0);
            if (!BARRIER[s] && !THRONE[s] && !d[WING + s] && others === 0) break;
            const nr = r - dr, nc = c - dc;
            if (nr < 0 || nr > 15 || nc < 0 || nc > 15) break;
            r = nr; c = nc;
          }
          place(d, i, r * 16 + c);
        } else {
          place(d, i, t);
        }
      } else if (strikesUnder) {
        if (d[TYPE + under] === ELEPHANT && d[HP + under] > 1) d[HP + under]--;
        else kill(d, under);
        place(d, i, before);
      } else if (type === BAT) {
        if (topType === BUTTERFLY) {
          kill(d, top);
          if (guarded >= 0 && d[FROZEN_BY + guarded] < 0) freeze(d, i, guarded);
        } else if (topType !== BAT && d[FROZEN_BY + top] < 0) {
          freeze(d, i, top);
        }
        place(d, i, t);
      } else if (guarded >= 0) {
        kill(d, top);
        place(d, i, before);
      } else if (topType === ELEPHANT && d[HP + top] > 1) {
        d[HP + top]--;
        place(d, i, before);
      } else {
        kill(d, top);
        place(d, i, t);
      }
    }
  }
  if (type === ELEPHANT && attacked) d[COOLDOWN + i] = 2;

  if (type === LION && THRONE[d[SQ + i]]) { pos.winner = me; return; }
  for (let p = 0; p < pos.n; p++) {
    if (d[TYPE + p] === LION && d[OWNER + p] !== me && d[SQ + p] >= 0) return;
  }
  pos.winner = me;
}

function freeze(d: Int16Array, bat: number, target: number): void {
  d[FROZEN + target] = 1;
  d[FROZEN_BY + target] = bat;
  d[FREEZING + bat] = target;
}

/** Play a whole turn on `pos`, in place. Only for moves from generateMoves. */
export function play(pos: Pos, m: Move): void {
  const d = pos.d, i = movePiece(m);
  if (!(m & TURN_ONLY)) applyWithoutEnding(pos, m);
  if (pos.winner >= 0) return;
  if (movePost(m)) {
    addToGrid(d, i, -1);
    d[ORI + i] = movePost(m) - 1;
    addToGrid(d, i, 1);
  }
  for (let p = 0; p < pos.n; p++) {
    if (d[OWNER + p] === pos.side && d[COOLDOWN + p] > 0) d[COOLDOWN + p]--;
  }
  pos.side ^= 1;
}

// ─── Hash ────────────────────────────────────────────────────────────────────

/** Two 32-bit halves of a position's key, written to `key`. */
export function hashInto(pos: Pos, key: Int32Array): void {
  const d = pos.d;
  let a = pos.side ? 0x3c6ef372 : 0, b = pos.side ? 0x1b873593 : 0;
  for (let i = 0; i < pos.n; i++) {
    const s = d[SQ + i];
    if (s < 0) continue;
    const overlay = d[SHIELDING + i] >= 0 || d[FREEZING + i] >= 0 ? 1 : 0;
    let x = s | (d[TYPE + i] << 8) | (d[OWNER + i] << 11) | (d[ORI + i] << 12) | (d[HP + i] << 14)
      | (d[FROZEN + i] << 16) | (d[COOLDOWN + i] << 17) | (overlay << 19) | (1 << 20);
    x = Math.imul(x ^ (x >>> 15), 0x85ebca6b);
    x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
    a ^= x ^ (x >>> 16);
    x = Math.imul(x ^ (x >>> 14), 0x27d4eb2f);
    b ^= x ^ (x >>> 15);
  }
  key[0] = a; key[1] = b;
}

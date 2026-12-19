// Move search for the bots: iterative-deepening alpha-beta over fastEngine,
// with a transposition table, move ordering, null-move and late-move
// reductions, and a capture search at the leaves so it never stops to judge
// a position in the middle of an exchange.

import {
  ANT, BAT, BUTTERFLY, COOLDOWN, ELEPHANT, FREEZING, FROZEN, HP, LION, MONKEY, OCC, OWNER, Pos,
  SHIELDED_BY, SHIELDING, SQ, THRONE, TYPE, WING, BARRIER,
  generateMoves, hashInto, movePiece, moveTarget, play, topAt, type Move,
} from './fastEngine';

/** Scores at or past this are a forced win; WIN minus plies to reach it. */
export const WIN = 30000;
export const WIN_SOON = WIN - 200;
const MAX_PLY = 40;

// ─── Evaluation ──────────────────────────────────────────────────────────────

/** Lion steps to the throne from every square. The barriers leave only the
 *  two sides open, so this is longer than the straight-line distance. */
export const THRONE_STEPS = new Uint8Array(256).fill(99);
{
  let ring: number[] = [];
  for (let s = 0; s < 256; s++) if (THRONE[s]) { THRONE_STEPS[s] = 0; ring.push(s); }
  for (let dist = 1; ring.length; dist++) {
    const next: number[] = [];
    for (const s of ring) {
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const r = (s >> 4) + dr, c = (s & 15) + dc;
        if (r < 0 || r > 15 || c < 0 || c > 15) continue;
        const t = r * 16 + c;
        if (BARRIER[t] || THRONE_STEPS[t] !== 99) continue;
        THRONE_STEPS[t] = dist;
        next.push(t);
      }
    }
    ring = next;
  }
}

// Centipawn-like values by type: lion, elephant, ant, butterfly, bat, monkey.
// A side has two lions and only loses with the last one, so the first is
// worth about a couple of good pieces and the last is priced separately.
const VALUE = [700, 480, 280, 260, 340, 260];
const LAST_LION = 500;
/** Bonus by steps left to the throne, whoever is in the way. */
const APPROACH = Array.from({ length: 100 }, (_, s) =>
  s >= 20 ? 0 : s <= 1 ? 170 : s === 2 ? 110 : s === 3 ? 80 : s === 4 ? 60 : Math.max(0, 50 - (s - 5) * 5));


/** How dangerous a lion on its way to the throne is. Only elephants and lions
 *  can take it and only a bat can hold it, so it counts for most when none of
 *  those is close enough to stop it. */
const RUNNER = [0, 900, 760, 600, 460, 340, 250, 180, 120, 80, 40];
function runner(pos: Pos, i: number, steps: number): number {
  if (steps > 10) return 0;
  const d = pos.d, s = d[SQ + i], r = s >> 4, c = s & 15, o = d[OWNER + i];
  // Where it will be stopped, if at all: half way between it and the throne.
  const mr = (r * 2 + 15) / 4, mc = (c * 2 + 15) / 4;
  let guard = 0;
  for (let k = 0; k < pos.n; k++) {
    if (d[SQ + k] < 0 || d[OWNER + k] === o || d[FROZEN + k]) continue;
    const type = d[TYPE + k];
    if (type !== ELEPHANT && type !== BAT && type !== LION) continue;
    const far = Math.max(Math.abs((d[SQ + k] >> 4) - mr), Math.abs((d[SQ + k] & 15) - mc));
    if (type === LION) { if (far <= steps) guard += 0.45; }
    else if (type === ELEPHANT) guard += far <= 4 ? 0.5 : far <= 8 ? 0.3 : 0.1;
    else if (d[FREEZING + k] < 0) guard += far <= 4 ? 0.35 : far <= 8 ? 0.2 : 0.05;
  }
  return RUNNER[steps] * Math.max(0.12, 1 - guard);
}

const lionAt = [new Int32Array(2), new Int32Array(2)];
const lions = new Int32Array(2);

/** How good the position is for the side to move. */
export function evaluate(pos: Pos): number {
  const d = pos.d;
  lions[0] = lions[1] = 0;
  let score = 0; // from side 0
  for (let i = 0; i < pos.n; i++) {
    if (d[TYPE + i] !== LION || d[SQ + i] < 0) continue;
    const o = d[OWNER + i];
    if (lions[o] < 2) lionAt[o][lions[o]] = i;
    lions[o]++;
  }
  // A race only counts when a lion can really run: the closest one per side.
  const best = [99, 99];
  for (let i = 0; i < pos.n; i++) {
    const s = d[SQ + i];
    if (s < 0) continue;
    const type = d[TYPE + i], o = d[OWNER + i];
    let v = VALUE[type];
    const r = s >> 4, c = s & 15;

    if (type === LION) {
      if (lions[o] === 1) v += LAST_LION;
      const steps = THRONE_STEPS[s];
      if (!d[FROZEN + i]) {
        v += APPROACH[steps] + runner(pos, i, steps);
        if (steps < best[o]) best[o] = steps;
      } else {
        // A held lion is a target: any elephant or lion can come and take it.
        v -= lions[o] === 1 ? 420 : 240;
      }
      if (d[SHIELDED_BY + i] >= 0) v += 45;
    } else {
      if (d[FROZEN + i]) v -= VALUE[type] * 0.4;
      if (type === ELEPHANT) {
        if (d[HP + i] < 2) v -= 130;
        if (d[COOLDOWN + i] > 0) v -= 25;
        v += reachOf(d, r, c, 0) * 4;
        v += hunting(pos, o ^ 1, r, c, 10);
      } else if (type === BAT) {
        if (d[FREEZING + i] < 0) {
          v += reachOf(d, r, c, 4) * 5;
          v += hunting(pos, o ^ 1, r, c, 8);
        }
      } else if (type === BUTTERFLY) {
        if (d[SHIELDING + i] < 0) v += reachOf(d, r, c, 4) * 2;
        else v += 15;
      } else {
        // Ants and monkeys do their work in the middle of the board.
        const off = Math.max(Math.abs(r * 2 - 15), Math.abs(c * 2 - 15)) >> 1;
        v += (7 - off) * (type === ANT ? 6 : 5);
      }
    }
    score += o === 0 ? v : -v;
  }
  // Nearest to the throne, with the move counted as half a step.
  if (best[0] < 12 || best[1] < 12) {
    const lead = (best[1] - best[0]) * 2 + (pos.side === 0 ? 1 : -1);
    score += Math.max(-8, Math.min(8, lead)) * 12;
  }
  return (pos.side === 0 ? score : -score) | 0;
}

const DR = [-1, 1, 0, 0, -1, -1, 1, 1];
const DC = [0, 0, -1, 1, -1, 1, -1, 1];

/** Open squares along four lines, up to 5 each. */
function reachOf(d: Int16Array, r0: number, c0: number, from: number): number {
  let n = 0;
  for (let k = from; k < from + 4; k++) {
    let r = r0 + DR[k], c = c0 + DC[k];
    for (let step = 0; step < 5; step++) {
      if (r < 0 || r > 15 || c < 0 || c > 15) break;
      const t = r * 16 + c;
      if (d[OCC + t] || d[WING + t] || BARRIER[t]) break;
      n++;
      r += DR[k]; c += DC[k];
    }
  }
  return n;
}

/** Closeness of a hunter to the nearest lion it wants. Six squares is close
 *  enough to threaten it; paying for more sent elephants charging into the
 *  enemy's back rows on the first move. */
function hunting(pos: Pos, prey: number, r: number, c: number, weight: number): number {
  let near = 99;
  for (let k = 0; k < Math.min(2, lions[prey]); k++) {
    const s = pos.d[SQ + lionAt[prey][k]];
    near = Math.min(near, Math.max(Math.abs((s >> 4) - r), Math.abs((s & 15) - c)));
  }
  return near >= 10 ? 0 : (10 - Math.max(near, 6)) * weight * 0.5;
}

// ─── Search ──────────────────────────────────────────────────────────────────

const TT_BITS = 18;
const TT_SIZE = 1 << TT_BITS;
const EXACT = 1, LOWER = 2, UPPER = 3;
let ttKey: Int32Array, ttMove: Int32Array, ttScore: Int16Array, ttDepth: Int8Array, ttFlag: Uint8Array;

const stack: Pos[] = [];
const moveBuf: Int32Array[] = [];
const scoreBuf: Int32Array[] = [];
const killers = new Int32Array(MAX_PLY * 2 + 4);
const quiet = new Int32Array(32 * 256);
const key = new Int32Array(2);
const pathKeys = new Int32Array(MAX_PLY * 2 + 8);

let nodes = 0;
let nodeLimit = Infinity;
let deadline = Infinity;
let stopped = false;
let seen: Set<string> = new Set();

const now = () => performance.now();

function setUp(): void {
  if (!stack.length) {
    ttKey = new Int32Array(TT_SIZE); ttMove = new Int32Array(TT_SIZE); ttScore = new Int16Array(TT_SIZE);
    ttDepth = new Int8Array(TT_SIZE); ttFlag = new Uint8Array(TT_SIZE);
    for (let i = 0; i < MAX_PLY + 2; i++) {
      stack.push(new Pos()); moveBuf.push(new Int32Array(1024)); scoreBuf.push(new Int32Array(1024));
    }
  } else {
    ttFlag.fill(0);
    quiet.fill(0);
  }
  killers.fill(-1);
  nodes = 0;
  stopped = false;
}

/** Does this side step onto the throne next, if left alone? */
export function threatensThrone(pos: Pos, side: number): boolean {
  const d = pos.d;
  for (let i = 0; i < pos.n; i++) {
    if (d[TYPE + i] === LION && d[OWNER + i] === side && d[SQ + i] >= 0 && !d[FROZEN + i] && THRONE_STEPS[d[SQ + i]] === 1) return true;
  }
  return false;
}

/** Rough worth of the fight a move starts; 0 when it starts none. */
function fightValue(pos: Pos, m: Move): number {
  const d = pos.d, i = movePiece(m), t = moveTarget(m);
  if (t === d[SQ + i] || d[OCC + t] === 0) return 0;
  const top = topAt(pos, t), type = d[TYPE + i], topType = d[TYPE + top];
  const mine = d[OWNER + top] === pos.side;
  if (mine && type === BUTTERFLY && d[FREEZING + top] < 0) return 0; // shielding
  let gain: number;
  const under = topType === BAT ? d[FREEZING + top] : -1;
  if (under >= 0 && type !== BAT && (mine || type !== MONKEY)) {
    gain = VALUE[d[TYPE + under]];
    if (d[TYPE + under] === ELEPHANT && d[HP + under] > 1) gain >>= 1;
  } else {
    gain = VALUE[topType];
    if (type === BAT && topType !== BUTTERFLY) gain = (gain >> 1) + 60;
    else if (topType === ELEPHANT && d[HP + top] > 1) gain >>= 2;
    if (under >= 0) gain += VALUE[d[TYPE + under]] >> 1; // frees a friend
  }
  return gain + 1;
}

function pickNext(moves: Int32Array, scores: Int32Array, from: number, n: number): number {
  let best = from;
  for (let i = from + 1; i < n; i++) if (scores[i] > scores[best]) best = i;
  const m = moves[best], s = scores[best];
  moves[best] = moves[from]; scores[best] = scores[from];
  moves[from] = m; scores[from] = s;
  return m;
}

function outOfTime(): boolean {
  if (stopped) return true;
  if (nodes >= nodeLimit || ((nodes & 1023) === 0 && now() > deadline)) stopped = true;
  return stopped;
}

/** Only fights, until the position is calm. */
function settle(pos: Pos, alpha: number, beta: number, ply: number, left: number): number {
  nodes++;
  if (outOfTime()) return 0;
  if (pos.winner >= 0) return -(WIN - ply);
  if (threatensThrone(pos, pos.side)) return WIN - ply - 1;
  let best = evaluate(pos);
  if (left === 0 || ply >= MAX_PLY || best >= beta) return best;
  if (best > alpha) alpha = best;

  const moves = moveBuf[ply], scores = scoreBuf[ply];
  const all = generateMoves(pos, moves, 'few');
  let n = 0;
  for (let i = 0; i < all; i++) {
    const v = fightValue(pos, moves[i]);
    if (v > 0) { moves[n] = moves[i]; scores[n++] = v * 8 - VALUE[pos.d[TYPE + movePiece(moves[i])]] / 16; }
  }
  const next = stack[ply + 1];
  for (let i = 0; i < n; i++) {
    const m = pickNext(moves, scores, i, n);
    next.copyFrom(pos);
    play(next, m);
    const v = -settle(next, -beta, -alpha, ply + 1, left - 1);
    if (stopped) return 0;
    if (v > best) {
      best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
  }
  return best;
}

function search(pos: Pos, depth: number, alpha: number, beta: number, ply: number, mayPass: boolean): number {
  if (pos.winner >= 0) { nodes++; return -(WIN - ply); }
  if (threatensThrone(pos, pos.side)) { nodes++; return WIN - ply - 1; }
  const danger = threatensThrone(pos, pos.side ^ 1);
  if (danger && ply < 24) depth++; // never stop looking one move before a loss
  if (depth <= 0) return settle(pos, alpha, beta, ply, 8);
  nodes++;
  if (outOfTime() || ply >= MAX_PLY) return 0;

  // No forced win can beat one already found closer to the root.
  if (alpha < -(WIN - ply)) alpha = -(WIN - ply);
  if (beta > WIN - ply - 1) beta = WIN - ply - 1;
  if (alpha >= beta) return alpha;

  hashInto(pos, key);
  const lo = key[0], hi = key[1];
  // Going round in circles gains nothing.
  for (let p = ply - 2; p >= 0; p -= 2) if (pathKeys[p * 2] === lo && pathKeys[p * 2 + 1] === hi) return 0;
  if (ply <= 2 && seen.size && seen.has(`${lo},${hi}`)) return 0;
  pathKeys[ply * 2] = lo; pathKeys[ply * 2 + 1] = hi;

  const slot = lo & (TT_SIZE - 1);
  let ttBest = -1;
  if (ttFlag[slot] && ttKey[slot] === hi) {
    ttBest = ttMove[slot];
    if (ttDepth[slot] >= depth && ply > 0) {
      let v = ttScore[slot];
      if (v > WIN_SOON) v -= ply; else if (v < -WIN_SOON) v += ply;
      const f = ttFlag[slot];
      if (f === EXACT || (f === LOWER && v >= beta) || (f === UPPER && v <= alpha)) return v;
    }
  }

  const next = stack[ply + 1];
  // If doing nothing is already good enough, a real move will be too.
  if (mayPass && !danger && depth >= 3 && beta < WIN_SOON && beta > -WIN_SOON && evaluate(pos) >= beta) {
    next.copyFrom(pos);
    next.side ^= 1;
    const v = -search(next, depth - 3 - (depth > 6 ? 1 : 0), -beta, -beta + 1, ply + 1, false);
    if (stopped) return 0;
    if (v >= beta && v < WIN_SOON) return v;
  }

  const moves = moveBuf[ply], scores = scoreBuf[ply];
  const n = generateMoves(pos, moves, 'few');
  if (n === 0) return evaluate(pos);
  const d = pos.d, k1 = killers[ply * 2], k2 = killers[ply * 2 + 1];
  for (let i = 0; i < n; i++) {
    const m = moves[i], p = movePiece(m), t = moveTarget(m);
    const fight = fightValue(pos, m);
    let s: number;
    if (m === ttBest) s = 1e9;
    else if (fight > 0) s = 1e7 + fight * 8 - (VALUE[d[TYPE + p]] >> 4);
    else if (m === k1) s = 9e6;
    else if (m === k2) s = 8e6;
    else {
      s = quiet[p * 256 + t];
      if (d[TYPE + p] === LION) s += (THRONE_STEPS[d[SQ + p]] - THRONE_STEPS[t]) * 40;
    }
    scores[i] = s;
  }

  const startAlpha = alpha;
  let best = -WIN, bestMove = -1;
  for (let i = 0; i < n; i++) {
    const m = pickNext(moves, scores, i, n);
    const calm = scores[i] < 8e6;
    next.copyFrom(pos);
    play(next, m);
    let v: number;
    if (i === 0) {
      v = -search(next, depth - 1, -beta, -alpha, ply + 1, true);
    } else {
      // Later, quieter moves get a shallower look first.
      let cut = 0;
      if (calm && depth >= 2 && i >= 4 && !danger) {
        cut = 1 + (i >= 14 ? 1 : 0) + (depth >= 5 && i >= 30 ? 1 : 0);
        if (THRONE_STEPS[next.d[SQ + movePiece(m)]] <= 3 && d[TYPE + movePiece(m)] === LION) cut = 0;
      }
      v = -search(next, depth - 1 - cut, -alpha - 1, -alpha, ply + 1, true);
      if (!stopped && v > alpha && cut) v = -search(next, depth - 1, -alpha - 1, -alpha, ply + 1, true);
      if (!stopped && v > alpha && v < beta) v = -search(next, depth - 1, -beta, -alpha, ply + 1, true);
    }
    if (stopped) return 0;
    if (v > best) {
      best = v; bestMove = m;
      if (v > alpha) alpha = v;
      if (alpha >= beta) {
        if (calm) {
          if (k1 !== m) { killers[ply * 2 + 1] = k1; killers[ply * 2] = m; }
          const h = movePiece(m) * 256 + moveTarget(m);
          quiet[h] = Math.min(quiet[h] + depth * depth, 1e6);
        }
        break;
      }
    }
  }

  ttKey[slot] = hi; ttMove[slot] = bestMove; ttDepth[slot] = depth;
  ttScore[slot] = best > WIN_SOON ? best + ply : best < -WIN_SOON ? best - ply : best;
  ttFlag[slot] = best >= beta ? LOWER : best > startAlpha ? EXACT : UPPER;
  return best;
}

// ─── Root ────────────────────────────────────────────────────────────────────

export interface RankedMove {
  move: Move;
  score: number;
  /** positionKey of the position it leads to. */
  key: string;
}

export interface SearchLimits {
  maxDepth: number;
  ms: number;
  /** Stop after this many positions (repeatable tests and matches). */
  nodes?: number;
  /** Moves scoring within this of the best keep exact scores, so a bot can
   *  choose among them. 0 finds only the best move, fastest. */
  window?: number;
  /** Keys of positions already played, so the bot doesn't repeat them. */
  seen?: Set<string>;
  /** Keys of positions not to move into, unless that wins or nothing else is left. */
  avoid?: Set<string>;
}

export function positionKey(pos: Pos): string {
  hashInto(pos, key);
  return `${key[0]},${key[1]}`;
}

/** Best moves first, with the depth they were searched to. */
export function rankMoves(root: Pos, limits: SearchLimits): { ranked: RankedMove[]; depth: number; nodes: number } {
  setUp();
  deadline = now() + limits.ms;
  nodeLimit = limits.nodes ?? Infinity;
  seen = limits.seen ?? new Set();
  const window = limits.window ?? 0;

  const buf = new Int32Array(2048);
  const n = generateMoves(root, buf, 'all');
  let ranked: RankedMove[] = Array.from(buf.slice(0, n), move => ({ move, score: 0, key: '' }));
  if (n === 0) return { ranked, depth: 0, nodes };

  // Different ways of turning an ant can end in the same position.
  const children = new Map<string, RankedMove>();
  const child = stack[1];
  for (const r of ranked) {
    child.copyFrom(root);
    play(child, r.move);
    r.key = positionKey(child);
    if (!children.has(r.key)) children.set(r.key, r);
    r.score = child.winner >= 0 ? WIN : -evaluate(child);
  }
  ranked = Array.from(children.values());
  const allowed = limits.avoid?.size ? ranked.filter(r => r.score === WIN || !limits.avoid!.has(r.key)) : ranked;
  if (allowed.length) ranked = allowed;
  ranked.sort((a, b) => b.score - a.score);
  hashInto(root, key);
  pathKeys[0] = key[0]; pathKeys[1] = key[1];

  let done = 0;
  for (let depth = 1; depth <= Math.min(limits.maxDepth, MAX_PLY - 10); depth++) {
    const round: RankedMove[] = [];
    let alpha = -WIN;
    for (const { move, key: leadsTo } of ranked) {
      child.copyFrom(root);
      play(child, move);
      let v: number;
      const floor = Math.max(-WIN, alpha - window);
      if (round.length === 0) v = -search(child, depth - 1, -WIN, WIN, 1, true);
      else {
        v = -search(child, depth - 1, -floor - 1, -floor, 1, true);
        if (!stopped && v > floor) v = -search(child, depth - 1, -WIN, -floor, 1, true);
      }
      if (stopped) break;
      round.push({ move, score: v, key: leadsTo });
      if (v > alpha) alpha = v;
    }
    // Cut short: what was finished still counts, since the previous best
    // move is always looked at first.
    if (stopped) {
      if (round.length) {
        const looked = new Set(round.map(r => r.move));
        const cutoff = Math.max(...round.map(r => r.score));
        ranked = [...round.sort((a, b) => b.score - a.score),
          ...ranked.filter(r => !looked.has(r.move)).map(r => ({ ...r, score: Math.min(r.score, cutoff - 1 - window) }))];
      }
      break;
    }
    ranked = round.sort((a, b) => b.score - a.score);
    done = depth;
    if (Math.abs(ranked[0].score) > WIN_SOON) break;
    if (ranked.length === 1) break;
    // The next depth costs several times this one; don't start what can't finish.
    if (now() > deadline - limits.ms * 0.45) break;
  }
  return { ranked, depth: done, nodes };
}

// The fast engine must agree with ./logic exactly: same legal turns, same
// result of each. Plays random games from the opening and from scrambled
// positions, comparing every turn at every step.

import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { createInitialState } from './initialState';
import { isBarrier, isThrone } from './constants';
import { enumerateLegalMoves, simulatePuzzleMove } from './puzzleValidator';
import { ANT, Pos, generateMoves, play, posFromPieces, toPuzzleMove, COOLDOWN, FREEZING, FROZEN, FROZEN_BY, HP, OCC, ORI, SHIELDED_BY, SHIELDING, SQ, TYPE, WING } from './fastEngine';
import type { GamePiece, GameState, PieceType, Player } from './types';

/** Small repeatable random numbers, so a failure can be replayed. */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fresh = (s: GameState): GameState => ({ ...s, history: [], bounceEffect: undefined });

/** A position as text, pieces named by id, for comparing the two engines. */
function describeReal(s: GameState): string {
  if (s.phase === 'won') return `won by ${s.winner}`;
  return [s.currentPlayer, ...s.pieces.map(p => [
    p.id, p.row, p.col, p.hp, p.isParalyzed ? 1 : 0, p.paralyzedBy ?? '-', p.shieldedBy ?? '-', p.shielding ?? '-',
    p.paralyzing ?? '-', p.orientation ?? '-', p.cooldown ?? 0,
  ].join(',')).sort()].join(' ');
}
const ORI_NAMES = ['horizontal', 'vertical', 'diagonal', 'antidiagonal'];
function describeFast(pos: Pos, ids: string[]): string {
  if (pos.winner >= 0) return `won by ${pos.winner + 1}`;
  const d = pos.d, rows: string[] = [];
  const name = (i: number) => (i < 0 ? '-' : ids[i]);
  for (let i = 0; i < pos.n; i++) {
    if (d[SQ + i] < 0) continue;
    rows.push([ids[i], d[SQ + i] >> 4, d[SQ + i] & 15, d[HP + i], d[FROZEN + i], name(d[FROZEN_BY + i]), name(d[SHIELDED_BY + i]),
      name(d[SHIELDING + i]), name(d[FREEZING + i]), d[TYPE + i] === ANT ? ORI_NAMES[d[ORI + i]] : '-', d[COOLDOWN + i]].join(','));
  }
  return [pos.side + 1, ...rows.sort()].join(' ');
}

const out = new Int32Array(2048);

/** Compare every legal turn of one position. Returns the legal turns. */
function compare(state: GameState, label: string) {
  const ids = state.pieces.map(p => p.id);
  const pos = posFromPieces(state.pieces, state.currentPlayer);
  const real = enumerateLegalMoves(state, state.currentPlayer);
  const n = generateMoves(pos, out, 'all');
  const fast = Array.from(out.slice(0, n));
  const key = (m: object) => JSON.stringify(Object.entries(m).sort());
  const byKey = new Map(fast.map(m => [key(toPuzzleMove(ids, m)), m]));
  assert.deepEqual(Array.from(byKey.keys()).sort(), real.map(key).sort(), `${label}: legal turns differ`);
  for (const m of real) {
    const next = new Pos();
    next.copyFrom(pos);
    play(next, byKey.get(key(m))!);
    assert.equal(describeFast(next, ids), describeReal(simulatePuzzleMove(state, m)), `${label}: ${JSON.stringify(m)}\nfrom ${describeReal(state)}`);
    if (next.winner < 0) {
      const alive = Array.from({ length: next.n }, (_, i) => i).filter(i => next.d[SQ + i] >= 0);
      assert.equal(next.d.slice(OCC, OCC + 256).reduce((a, b) => a + b), alive.length, 'square counts drifted');
      assert.ok(next.d.slice(WING, WING + 256).every(v => v >= 0), 'wing counts drifted');
    }
  }
  return real;
}

function playRandomGame(start: GameState, random: () => number, plies: number, label: string) {
  let state = fresh(start);
  for (let ply = 0; ply < plies && state.phase === 'playing'; ply++) {
    const moves = compare(state, `${label} ply ${ply}`);
    if (moves.length === 0) return;
    // Lean towards contact, where the rules are.
    const fights = moves.filter(m => state.pieces.some(p => p.id !== m.pieceId && p.row === m.target.row && p.col === m.target.col));
    const pool = fights.length && random() < 0.5 ? fights : moves;
    state = fresh(simulatePuzzleMove(state, pool[Math.floor(random() * pool.length)]));
  }
}

/** Pieces dropped close together around the middle. */
function scrambled(random: () => number): GameState {
  const base = createInitialState();
  const taken = new Set<string>();
  const free = (r: number, c: number) => r >= 0 && r < 16 && c >= 0 && c < 16 && !isBarrier(r, c) && !isThrone(r, c) && !taken.has(`${r},${c}`);
  const pieces: GamePiece[] = [];
  for (const p of base.pieces) {
    if (p.type !== 'lion' && random() < 0.25) continue;
    for (let tries = 0; tries < 60; tries++) {
      const r = 3 + Math.floor(random() * 10), c = 3 + Math.floor(random() * 10);
      const cells = p.type === 'ant' ? [[r, c - 1], [r, c], [r, c + 1]] : [[r, c]];
      if (!cells.every(([a, b]) => free(a, b))) continue;
      cells.forEach(([a, b]) => taken.add(`${a},${b}`));
      pieces.push({ ...p, row: r, col: c });
      break;
    }
  }
  for (const player of [1, 2] as Player[]) {
    if (!pieces.some(p => p.player === player && p.type === ('lion' as PieceType))) return scrambled(random);
  }
  return { ...base, phase: 'playing', pieces, currentPlayer: random() < 0.5 ? 1 : 2 };
}

const GAMES = Number(process.env.FAST_ENGINE_GAMES ?? 8);
const SEED = Number(process.env.FAST_ENGINE_SEED ?? 1);

test('random games from the opening match the rules engine', () => {
  for (let g = 0; g < Math.ceil(GAMES / 4); g++) {
    playRandomGame({ ...createInitialState(), phase: 'playing' }, rng(SEED * 1000 + g), 40, `game ${g}`);
  }
});

test('crowded random positions match the rules engine', () => {
  for (let g = 0; g < GAMES; g++) {
    const random = rng(SEED * 5000 + g);
    playRandomGame(scrambled(random), random, 20, `crowd ${g}`);
  }
});

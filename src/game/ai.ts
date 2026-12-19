// Local AI for vs-bot games and for showing the best reply in puzzles.
// The levels share one search (search.ts) and one idea of what is good, so
// every bot guards its lions, hunts yours and races for the throne. They
// differ in how far ahead they look and how often they settle for less than
// the best move.

import type { GameState, Player, AiLevel } from './types';
import type { PuzzleMove } from './puzzleTypes';
import { posFromPieces, toPuzzleMove } from './fastEngine';
import { positionKey, rankMoves, WIN_SOON, type RankedMove, type SearchLimits } from './search';

/** A whole turn, including turning an ant before or after it moves. */
export type AiMove = PuzzleMove;

interface Level {
  limits: SearchLimits;
  /** Picks at random among moves this close to the best (a monkey is worth
   *  260). Scoring the runners-up exactly costs about two moves of depth, so
   *  only the easy bot does it all game. */
  slack: number;
  /** How often it looks no further than its first impression: one move deep,
   *  with no thought for the reply. Those are the mistakes you can punish. */
  careless: number;
}

const LEVELS: Record<AiLevel, Level> = {
  butterfly: { limits: { maxDepth: 2, ms: 400 }, slack: 70, careless: 0.2 },
  monkey: { limits: { maxDepth: 4, ms: 900 }, slack: 0, careless: 0 },
  lion: { limits: { maxDepth: 30, ms: 1800 }, slack: 0, careless: 0 },
};

/** Every bot varies its first few turns, or each game would open the same. */
const OPENING_TURNS = 6;
const OPENING_SLACK = 12;

export function chooseAiMove(state: GameState, player: Player, level: AiLevel): AiMove | null {
  if (state.phase !== 'playing' || state.currentPlayer !== player) return null;

  const { limits, slack: usual, careless } = LEVELS[level];
  const slack = state.turn < OPENING_TURNS ? Math.max(usual, OPENING_SLACK) : usual;
  const pos = posFromPieces(state.pieces, player);
  // Every bot takes a win and dodges a loss it can see, careless or not.
  const { ranked } = rankMoves(pos, { ...limits, window: slack, seen: playedPositions(state) });
  if (ranked.length === 0) return null;

  let options = withinSlack(ranked, slack);
  if (careless > 0 && Math.abs(ranked[0].score) < WIN_SOON && Math.random() < careless) {
    const safe = new Set(ranked.filter(r => r.score > -WIN_SOON).map(r => r.move));
    const glance = rankMoves(pos, { maxDepth: 1, ms: 100, window: slack }).ranked.filter(r => safe.has(r.move));
    if (glance.length) options = withinSlack(glance, slack);
  }
  const pick = options[Math.floor(Math.random() * options.length)];
  return toPuzzleMove(state.pieces.map(p => p.id), pick.move);
}

function withinSlack(ranked: RankedMove[], slack: number): RankedMove[] {
  const best = ranked[0].score;
  if (slack === 0 || Math.abs(best) > WIN_SOON) return [ranked[0]];
  return ranked.filter(r => r.score >= best - slack);
}

/** Positions already on the board this game, so a bot that is ahead makes
 *  progress instead of shuffling back and forth. */
function playedPositions(state: GameState): Set<string> {
  return new Set(state.history.map(h => positionKey(posFromPieces(h.pieces, h.currentPlayer))));
}

/** Display metadata for each bot. The `personalityKey` is a locale
 *  prefix (`bot.<key>.name` / `bot.<key>.tagline`) so flavour text
 *  can be edited per-locale without touching this file. The `label`
 *  retains the difficulty word for places that still need it (the
 *  AI_LEVEL_META consumers in tests, etc.) — UI surfaces should
 *  prefer the personality `name`. */
export const AI_LEVEL_META: Record<AiLevel, {
  /** The bot's emblem: the piece it is named after (AiLevel is a PieceType). */
  piece: AiLevel;
  difficulty: 'easy' | 'medium' | 'hard';
  label: string;
  personalityKey: 'butterflyDrift' | 'monkeyTrickster' | 'lionElder';
}> = {
  butterfly: { piece: 'butterfly', difficulty: 'easy',   label: 'Easy',   personalityKey: 'butterflyDrift'  },
  monkey:    { piece: 'monkey',    difficulty: 'medium', label: 'Medium', personalityKey: 'monkeyTrickster' },
  lion:      { piece: 'lion',      difficulty: 'hard',   label: 'Hard',   personalityKey: 'lionElder'       },
};

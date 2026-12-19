// Local AI for vs-bot games and for showing the best reply in puzzles.
// The levels share one search (search.ts) and one idea of what is good, so
// every bot guards its lions, hunts yours and races for the throne. They
// differ in how far ahead they look and how often they play in a hurry.

import type { GameState, Player, AiLevel } from './types';
import type { PuzzleMove } from './puzzleTypes';
import { Pos, play, posFromPieces, toPuzzleMove, type Move } from './fastEngine';
import { positionKey, rankMoves, WIN_SOON, type RankedMove, type SearchLimits } from './search';
import { lessonsFor, type BotLesson } from './botLessons';

/** A whole turn, including turning an ant before or after it moves. */
export type AiMove = PuzzleMove;

interface Level {
  limits: SearchLimits;
  /** Now and then it plays in a hurry: it looks only this deep and settles
   *  for any move within `slack` of the best it sees there (a monkey is worth
   *  260). Those are the mistakes you can punish, but never a gift: captures
   *  are still followed to the end, and it won't hand over the game. */
  hurry?: { chance: number; depth: number; slack: number };
}

// Tuned in matches between the levels, so that each one beats the level below
// about nine games in ten. Easy and Medium are limited by depth, with time to
// spare, so they play the same on a slow phone as on a fast computer.
const LEVELS: Record<AiLevel, Level> = {
  butterfly: { limits: { maxDepth: 2, ms: 1000 }, hurry: { chance: 0.35, depth: 1, slack: 60 } },
  monkey: { limits: { maxDepth: 3, ms: 1500 }, hurry: { chance: 0.35, depth: 2, slack: 0 } },
  lion: { limits: { maxDepth: 30, ms: 1800 } },
};

/** Every bot varies its first few turns, or each game would open the same. */
const OPENING_TURNS = 6;
const OPENING_SLACK = 12;

export function chooseAiMove(
  state: GameState, player: Player, level: AiLevel, lessons: readonly BotLesson[] = [],
): AiMove | null {
  if (state.phase !== 'playing' || state.currentPlayer !== player) return null;

  const { limits, hurry } = LEVELS[level];
  const slack = state.turn < OPENING_TURNS ? OPENING_SLACK : 0;
  const pos = posFromPieces(state.pieces, player);
  const ids = state.pieces.map(p => p.id);
  const { good, weak } = lessonsFor(lessons, level, positionKey(pos));
  const seen = playedPositions(state);
  const look = (avoid?: Set<string>) => rankMoves(pos, { ...limits, window: slack, seen, avoid }).ranked;
  // Every bot takes a win and dodges a loss it can see, in a hurry or not.
  let ranked = look(weak);
  if (ranked.length === 0) return null;
  // Better a move rated weak than a lost game.
  const avoid = weak.size && ranked[0].score < -WIN_SOON ? undefined : weak;
  if (avoid !== weak) ranked = look();

  if (good.size && ranked[0].score < WIN_SOON) {
    const praised = ranked.filter(r => good.has(r.key) && !seen.has(r.key));
    if (praised.length) return toPuzzleMove(ids, praised[Math.floor(Math.random() * praised.length)].move);
  }

  let options = withinSlack(ranked, slack);
  if (hurry && Math.abs(ranked[0].score) < WIN_SOON && Math.random() < hurry.chance) {
    const glance = rankMoves(pos, { maxDepth: hurry.depth, ms: 300, window: hurry.slack, seen, avoid }).ranked;
    const fair = withinSlack(glance, hurry.slack).filter(r => !losesAtOnce(pos, r.move));
    if (fair.length) options = fair;
  }
  const pick = options[Math.floor(Math.random() * options.length)];
  return toPuzzleMove(ids, pick.move);
}

/** Can the other side win straight after this move? */
function losesAtOnce(pos: Pos, move: Move): boolean {
  const next = new Pos();
  next.copyFrom(pos);
  play(next, move);
  return next.winner < 0 && rankMoves(next, { maxDepth: 1, ms: 100 }).ranked[0]?.score > WIN_SOON;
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

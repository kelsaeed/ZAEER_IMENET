'use client';
import type { AiLevel, HistorySnapshot } from '@/game/types';
import type { BotLesson, BotRating, BotTurn } from '@/game/botLessons';
import { getSupabaseBrowser } from './client';

/** What the bots have been taught, once loaded. Replaced, never changed in
 *  place, so React can compare it. */
let lessons: readonly BotLesson[] = [];
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

export const currentLessons = () => lessons;

export function onLessonsChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function setLessons(next: readonly BotLesson[]): void {
  lessons = next;
  listeners.forEach(l => l());
}

const sameTurn = (a: BotLesson, b: Omit<BotLesson, 'rating'>) =>
  a.level === b.level && a.before === b.before && a.after === b.after;

/** Fetch the lessons once per visit. The bots play fine without them, so a
 *  failure is silent and the next game tries again. */
export function loadLessons(): Promise<void> {
  loading ??= (async () => {
    try {
      const { data, error } = await getSupabaseBrowser().rpc('bot_lessons');
      if (error || !Array.isArray(data)) { loading = null; return; }
      const fetched = data as BotLesson[];
      // Keep anything rated while this was on its way.
      setLessons([...fetched.filter(f => !lessons.some(l => sameTurn(l, f))), ...lessons]);
    } catch {
      loading = null;
    }
  })();
  return loading;
}

/** Save the creator's rating of a bot's turn, or clear it with null. The
 *  database refuses anyone who isn't an admin. Throws when it isn't saved. */
export async function rateBotTurn(level: AiLevel, turn: BotTurn, rating: BotRating | null): Promise<void> {
  const table = getSupabaseBrowser().from('bot_move_ratings');
  const key = { level, before: turn.beforeKey, after: turn.afterKey };
  const { error } = rating
    ? await table.upsert({
        level, before_key: key.before, after_key: key.after, rating,
        position: positionOf(turn.before), move: turn.move,
      }, { onConflict: 'level,before_key,after_key' })
    : await table.delete().match({ level, before_key: key.before, after_key: key.after });
  if (error) throw error;
  const rest = lessons.filter(l => !sameTurn(l, key));
  setLessons(rating ? [...rest, { ...key, rating }] : rest);
}

const positionOf = (s: HistorySnapshot) => ({ v: 1, sideToMove: s.currentPlayer, pieces: s.pieces });

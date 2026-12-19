'use client';
import { useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import type { AiLevel, HistorySnapshot } from '@/game/types';
import { botTurnAt, type BotRating as Rating } from '@/game/botLessons';
import { squareLabel } from '@/game/constants';
import { format } from '@/game/locales';
import { useSettings } from '@/hooks/useSettings';
import { currentLessons, onLessonsChange, rateBotTurn } from '@/lib/supabase/botLessons';

/** For the game's creator only: rate the bot's latest move, or any earlier
 *  one while replaying. The bots avoid weak moves and repeat good ones. */
export default function BotRating({ level, history, index }: {
  level: AiLevel;
  history: HistorySnapshot[];
  /** The history entry on the board. */
  index: number;
}) {
  const { t } = useSettings();
  const lessons = useSyncExternalStore(onLessonsChange, currentLessons, currentLessons);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const turn = useMemo(() => botTurnAt(history, index), [history, index]);
  if (!turn) return null;

  const mine = lessons.filter(l => l.level === level);
  const current = mine.find(l => l.before === turn.beforeKey && l.after === turn.afterKey)?.rating ?? null;
  const good = mine.filter(l => l.rating === 'good').length;

  const piece = turn.before.pieces.find(p => p.id === turn.move.pieceId)!;
  const name = t(`piece.${piece.type}`);
  const from = squareLabel(piece.row, piece.col);
  const to = squareLabel(turn.move.target.row, turn.move.target.col);

  const rate = async (rating: Rating) => {
    setSaving(true);
    setError(null);
    try {
      await rateBotTurn(level, turn, rating === current ? null : rating);
    } catch (e) {
      const code = (e as { code?: string } | null)?.code;
      setError(t(code === 'PGRST205' || code === '42P01' ? 'rate.notReady' : 'rate.failed'));
    } finally {
      setSaving(false);
    }
  };

  const button = (rating: Rating, icon: ReactNode) => (
    <button
      type="button"
      aria-pressed={current === rating}
      disabled={saving}
      onClick={() => void rate(rating)}
      className="h-10 px-3 rounded-lg inline-flex items-center justify-center gap-2 text-[13px] font-medium transition-colors border border-zi-line text-zi-text2 hover:bg-zi-raised hover:text-zi-text disabled:opacity-60 aria-pressed:bg-zi-raised2 aria-pressed:border-zi-lineStrong aria-pressed:text-zi-text min-w-0"
    >
      <span className="shrink-0" style={{ color: current === rating ? `var(--zi-${rating === 'good' ? 'positive' : 'negative'})` : undefined }}>{icon}</span>
      <span className="truncate">{t(`rate.${rating}`)}</span>
    </button>
  );

  return (
    <section className="rounded-xl bg-zi-surface border border-zi-line px-4 py-3 flex flex-col gap-3">
      <div>
        <div className="flex items-baseline justify-between gap-3 text-xs text-zi-text3 mb-1">
          <span>{t('rate.title')}</span>
          <span className="tabular-nums">{format(t('rate.count'), { good, weak: mine.length - good })}</span>
        </div>
        <div className="text-zi-text2 leading-5">
          {name} <span dir="ltr" className="font-mono text-xs">{turn.move.rotateOnly ? from : `${from} → ${to}`}</span>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {button('good', <ThumbsUp size={16} strokeWidth={1.75} aria-hidden />)}
        {button('weak', <ThumbsDown size={16} strokeWidth={1.75} aria-hidden />)}
      </div>
      <p role="status" className="text-xs leading-5 text-zi-text3">
        {error ?? t(current ? `rate.${current}Note` : 'rate.hint')}
      </p>
    </section>
  );
}

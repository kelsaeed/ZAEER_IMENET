'use client';
import { rankFor } from '@/game/ranks';
import { RankIcon } from './Icons';

/** Profile card: the player's rank tier and progress toward the next one. */
export default function RankCard({
  rating, wins, losses, draws,
}: { rating: number; wins: number; losses: number; draws: number }) {
  const { tier, next, progress, toNext } = rankFor(rating);
  const total = wins + losses + draws;
  const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;

  return (
    <div className="rounded-xl p-5 mb-5 bg-zi-surface border border-zi-line">
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-lg bg-zi-raised inline-flex items-center justify-center shrink-0 text-zi-gold">
          <RankIcon icon={tier.icon} size={22} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-lg font-medium truncate">{tier.label}</div>
          <div className="font-mono text-xs text-zi-text3 tabular-nums truncate">
            {rating} rating · {total} {total === 1 ? 'game' : 'games'}{total > 0 ? ` · ${winRate}% won` : ''}
          </div>
        </div>
      </div>

      {next ? (
        <div className="mt-4">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="text-zi-text3">{tier.label}</span>
            <span className="text-zi-text2 inline-flex items-center gap-1.5">
              <span className="font-mono tabular-nums">{toNext}</span> to {next.label}
            </span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden bg-zi-raised2">
            <div
              className="h-full rounded-full bg-zi-gold transition-transform duration-700 origin-left rtl:origin-right"
              style={{ transform: `scaleX(${Math.max(0.02, progress)})`, transitionTimingFunction: 'var(--zi-ease)' }}
            />
          </div>
        </div>
      ) : (
        <div className="mt-4 text-sm text-zi-text2">Top rank reached</div>
      )}
    </div>
  );
}

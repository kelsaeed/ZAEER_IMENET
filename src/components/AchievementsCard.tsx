'use client';
import { useEffect, useState } from 'react';
import { AchievementIcon } from './Icons';
import { ACHIEVEMENTS } from '@/game/achievements';
import { getUnlocked, type UnlockedMap } from '@/lib/achievements';
import { syncAchievements } from '@/lib/supabase/achievements';

/** Profile section listing every achievement with its unlocked/locked state.
 *  Reads after mount to avoid an SSR/CSR hydration mismatch. When a `userId`
 *  is given it syncs with the database (cross-device); otherwise it shows the
 *  local set only. */
export default function AchievementsCard({ userId }: { userId?: string }) {
  const [unlocked, setUnlocked] = useState<UnlockedMap>({});
  useEffect(() => {
    if (userId) {
      let mounted = true;
      void syncAchievements(userId).then((m) => { if (mounted) setUnlocked(m); });
      return () => { mounted = false; };
    }
    setUnlocked(getUnlocked());
  }, [userId]);

  const count = Object.keys(unlocked).length;
  const total = ACHIEVEMENTS.length;

  return (
    <div className="rounded-xl p-5 mb-5 bg-zi-surface border border-zi-line">
      <div className="flex items-center justify-between mb-4">
        <span className="text-base font-medium">Achievements</span>
        <span className="font-mono text-xs text-zi-text3 tabular-nums">{count} / {total}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {ACHIEVEMENTS.map((a) => {
          const isUnlocked = !!unlocked[a.id];
          return (
            <div
              key={a.id}
              title={a.description}
              className={`flex items-center gap-3 rounded-lg p-3 ${isUnlocked ? 'bg-zi-raised' : 'bg-transparent border border-zi-line'}`}
            >
              <span className={`w-8 h-8 rounded-md inline-flex items-center justify-center shrink-0 ${isUnlocked ? 'bg-zi-bg text-zi-gold' : 'bg-zi-raised text-zi-text3'}`}>
                <AchievementIcon icon={a.icon} size={16} />
              </span>
              <div className="min-w-0">
                <div className={`text-sm font-medium truncate ${isUnlocked ? 'text-zi-text' : 'text-zi-text3'}`}>{a.title}</div>
                <div className="text-xs text-zi-text3 truncate">{isUnlocked ? a.description : 'Locked'}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

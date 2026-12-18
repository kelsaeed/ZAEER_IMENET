'use client';
import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AchievementIcon } from './Icons';
import { ACHIEVEMENTS, type Achievement } from '@/game/achievements';

const BY_ID = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

/** Resolve achievement ids to their definitions, dropping unknown ids. */
export function achievementsById(ids: string[]): Achievement[] {
  return ids.map((id) => BY_ID.get(id)).filter((a): a is Achievement => !!a);
}

/** Floating toast that celebrates freshly-unlocked achievements. Auto-dismisses
 *  after a few seconds. Centred via a flex wrapper (not a transform) so
 *  framer-motion's y animation can't fight the horizontal centring. */
export default function AchievementToast({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const items = achievementsById(ids);

  useEffect(() => {
    if (items.length === 0) return;
    const t = setTimeout(onDone, 4200);
    return () => clearTimeout(t);
  }, [ids, items.length, onDone]);

  return (
    <AnimatePresence>
      {items.length > 0 && (
        <div className="fixed bottom-6 inset-x-0 z-40 flex justify-center px-3 pointer-events-none">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            onClick={onDone}
            className="pointer-events-auto cursor-pointer rounded-xl p-4 bg-zi-surface border border-zi-lineStrong text-zi-text shadow-[0_16px_40px_rgba(0,0,0,0.5)]"
            style={{ maxWidth: 'min(100vw - 24px, 22rem)' }}
            role="status"
          >
            <div className="text-xs text-zi-text3 mb-3">
              {items.length === 1 ? 'Achievement unlocked' : `${items.length} achievements unlocked`}
            </div>
            <div className="flex flex-col gap-3">
              {items.map((a) => (
                <div key={a.id} className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-lg bg-zi-raised inline-flex items-center justify-center shrink-0 text-zi-gold">
                    <AchievementIcon icon={a.icon} size={18} />
                  </span>
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">{a.title}</div>
                    <div className="text-xs text-zi-text2 truncate">{a.description}</div>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

'use client';
import { History } from 'lucide-react';
import { useSettings } from '@/hooks/useSettings';

/** Floats over the top of the board while stepping through past turns. */
export default function ReviewChip({ turn, total }: { turn: number; total: number }) {
  const { t } = useSettings();
  return (
    <div className="absolute top-2 left-1/2 -translate-x-1/2 z-20 h-8 px-3 rounded-lg inline-flex items-center gap-2 text-xs font-medium pointer-events-none bg-zi-surface border border-zi-lineStrong text-zi-text shadow-[0_8px_24px_rgba(0,0,0,0.45)]">
      <History size={14} strokeWidth={1.75} className="text-zi-gold" aria-hidden />
      {t('hud.review')}
      <span className="font-mono text-zi-text2 tabular-nums">{turn} / {total}</span>
    </div>
  );
}

'use client';
import { useLayoutEffect, useState } from 'react';
import { computeGameLayout, type GameLayout, type LayoutOptions } from '@/game/gameLayout';

export type { GameLayout, GameLayoutMode } from '@/game/gameLayout';

export function useGameLayout({ above = 0 }: LayoutOptions = {}): GameLayout {
  const [layout, setLayout] = useState<GameLayout>(() => computeGameLayout(390, 844, { above }));

  useLayoutEffect(() => {
    function calc() {
      const next = computeGameLayout(window.innerWidth, window.innerHeight, { above });
      setLayout(prev =>
        prev.mode === next.mode && prev.cellSize === next.cellSize && prev.railWidth === next.railWidth && prev.gap === next.gap ? prev : next,
      );
    }
    // RAF-throttle resizes: one measure per frame, not one per event.
    let raf = 0;
    const schedule = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; calc(); });
    };
    calc();
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('orientationchange', schedule);
    };
  }, [above]);

  return layout;
}

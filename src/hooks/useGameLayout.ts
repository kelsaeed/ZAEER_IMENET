'use client';
import { useLayoutEffect, useState } from 'react';
import { computeGameLayout, type GameLayout } from '@/game/gameLayout';

export type { GameLayout, GameLayoutMode } from '@/game/gameLayout';

export function useGameLayout(opts: { tilt: boolean; extraY?: number }): GameLayout {
  const [layout, setLayout] = useState<GameLayout>({ mode: 'stack', cellSize: 42, railWidth: 0 });
  const { tilt, extraY } = opts;

  useLayoutEffect(() => {
    function calc() {
      const next = computeGameLayout(window.innerWidth, window.innerHeight, { tilt, extraY });
      setLayout(prev =>
        prev.mode === next.mode && prev.cellSize === next.cellSize && prev.railWidth === next.railWidth ? prev : next,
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
  }, [tilt, extraY]);

  return layout;
}

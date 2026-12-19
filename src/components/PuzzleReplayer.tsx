'use client';
import { useEffect, useMemo, useState } from 'react';
import { useSettings } from '@/hooks/useSettings';
import { ChevronsLeft, ChevronLeft, ChevronRight, Play, Pause } from 'lucide-react';
import { puzzleSnapshotToState, type PuzzleSnapshot, type PuzzleMove } from '@/game/puzzleTypes';
import { simulatePuzzleMove } from '@/game/puzzleValidator';
import type { GameState } from '@/game/types';

/** A single ply from the principal_line as the validator emits it. The
 *  shape matches PrincipalPly in puzzleValidator.ts but we accept any
 *  object so a malformed payload from the server doesn't crash the UI. */
export interface ReplayPly {
  side?: 'attacker' | 'defender';
  move?: PuzzleMove;
}

export interface Replay {
  /** The position at the current step; null when there is no line to show. */
  state: GameState | null;
  step: number;
  lastStep: number;
  playing: boolean;
  setStep: (step: number) => void;
  setPlaying: (playing: boolean) => void;
}

/** Milliseconds between moves while playing. */
const INTERVAL_MS = 900;

/** Steppable replay of the principal line. Every intermediate GameState is
 *  computed up front (the snapshot at step 0, then one ply per step) so
 *  scrubbing is instant. It starts playing by itself as soon as there is a
 *  line. */
export function usePuzzleReplay(snapshot: PuzzleSnapshot, line: ReplayPly[] | null): Replay {
  // Pre-compute every snapshot. Defensive: if a ply doesn't simulate
  // (e.g. server returned garbage), we stop building further states
  // rather than throwing.
  const states = useMemo<GameState[]>(() => {
    if (!line || line.length === 0) return [];
    const acc: GameState[] = [puzzleSnapshotToState(snapshot)];
    for (const ply of line) {
      if (!ply?.move) break;
      try {
        acc.push(simulatePuzzleMove(acc[acc.length - 1], ply.move));
      } catch {
        break;
      }
    }
    return acc;
  }, [snapshot, line]);

  const lastStep = Math.max(0, states.length - 1);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  // A new line starts from the beginning.
  useEffect(() => {
    setStep(0);
    setPlaying(states.length > 1);
  }, [states]);

  // Stops at the last step rather than wrapping.
  useEffect(() => {
    if (!playing) return;
    if (step >= lastStep) { setPlaying(false); return; }
    const id = window.setTimeout(() => setStep(step + 1), INTERVAL_MS);
    return () => window.clearTimeout(id);
  }, [playing, step, lastStep]);

  return { state: states[Math.min(step, lastStep)] ?? null, step, lastStep, playing, setStep, setPlaying };
}

/** Back to start, previous, play/pause, next. */
export function ReplayControls({ replay }: { replay: Replay }) {
  const { t } = useSettings();
  const { step, lastStep, playing, setStep, setPlaying } = replay;
  const goTo = (next: number) => { setStep(next); setPlaying(false); };
  return (
    <div className="flex items-center gap-1">
      <button aria-label={t('replay.start')} onClick={() => goTo(0)} disabled={step === 0 && !playing} className={BTN}>
        <ChevronsLeft size={16} strokeWidth={1.75} aria-hidden className="rtl:-scale-x-100" />
      </button>
      <button aria-label={t('replay.previous')} onClick={() => goTo(Math.max(0, step - 1))} disabled={step === 0} className={BTN}>
        <ChevronLeft size={16} strokeWidth={1.75} aria-hidden className="rtl:-scale-x-100" />
      </button>
      <button
        aria-label={playing ? t('replay.pause') : t('replay.play')}
        onClick={() => {
          if (step >= lastStep) setStep(0);
          setPlaying(!playing);
        }}
        className="zi-focus w-9 h-9 rounded-lg inline-flex items-center justify-center bg-zi-bone text-zi-ink hover:bg-zi-text transition-colors"
      >
        {playing ? <Pause size={16} strokeWidth={1.75} aria-hidden /> : <Play size={16} strokeWidth={1.75} aria-hidden className="rtl:-scale-x-100" />}
      </button>
      <button aria-label={t('replay.next')} onClick={() => goTo(Math.min(lastStep, step + 1))} disabled={step >= lastStep} className={BTN}>
        <ChevronRight size={16} strokeWidth={1.75} aria-hidden className="rtl:-scale-x-100" />
      </button>
      <span className="px-2 font-mono text-xs text-zi-text3 tabular-nums">{step}/{lastStep}</span>
    </div>
  );
}

const BTN = 'zi-focus w-9 h-9 rounded-lg inline-flex items-center justify-center text-zi-text2 hover:bg-zi-raised hover:text-zi-text disabled:opacity-40 disabled:hover:bg-transparent transition-colors';

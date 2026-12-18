'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useUser } from '@/hooks/useUser';
import { useSettings } from '@/hooks/useSettings';
import LoadingGlyphs from '@/components/LoadingGlyphs';
import TopBar from '@/components/TopBar';
import { DifficultyPips } from '@/components/Icons';
import { ArrowLeft, CircleCheck, Flag, Circle, ChevronRight, TriangleAlert } from 'lucide-react';

interface ArchivePuzzle {
  id: string;
  puzzle_date: string;
  difficulty: number;
  theme: string | null;
  title_en: string | null;
  title_ar: string | null;
  available: boolean;
  status: 'solved' | 'gave-up' | 'unsolved';
  wrong_moves: number;
}

export default function PuzzleArchivePage() {
  const { user, loading: userLoading } = useUser();
  const { isRTL, t, localeId } = useSettings();
  const [puzzles, setPuzzles] = useState<ArchivePuzzle[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  const fetchPage = useCallback(async (from: number) => {
    const res = await fetch(`/api/puzzles/archive?offset=${from}&limit=30`);
    if (res.status === 401) throw new Error('unauthorized');
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body?.error ?? `HTTP ${res.status}`);
    }
    return res.json() as Promise<{ puzzles: ArchivePuzzle[]; hasMore: boolean; nextOffset: number }>;
  }, []);

  useEffect(() => {
    if (userLoading) return;
    if (!user) { setPuzzles([]); return; }
    let mounted = true;
    fetchPage(0)
      .then(data => {
        if (!mounted) return;
        setPuzzles(data.puzzles);
        setHasMore(data.hasMore);
        setOffset(data.nextOffset);
      })
      .catch(e => { if (mounted) setError(e instanceof Error ? e.message : 'Could not load the archive'); });
    return () => { mounted = false; };
  }, [user, userLoading, fetchPage]);

  const onLoadMore = useCallback(async () => {
    setLoadingMore(true);
    try {
      const data = await fetchPage(offset);
      setPuzzles(prev => [...(prev ?? []), ...data.puzzles]);
      setHasMore(data.hasMore);
      setOffset(data.nextOffset);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load more');
    } finally {
      setLoadingMore(false);
    }
  }, [fetchPage, offset]);

  const statusMeta = (status: ArchivePuzzle['status']) => {
    switch (status) {
      case 'solved': return { Icon: CircleCheck, label: t('puzzle.archive.solved'), cls: 'text-zi-gold' };
      case 'gave-up': return { Icon: Flag, label: t('puzzle.archive.gaveUp'), cls: 'text-zi-text2' };
      default: return { Icon: Circle, label: t('puzzle.archive.unsolved'), cls: 'text-zi-text3' };
    }
  };

  return (
    <main dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-zi-bg text-zi-text">
      <TopBar
        context={
          <Link href="/puzzle" className="zi-focus inline-flex items-center gap-1 rounded-md hover:text-zi-text transition-colors">
            <ArrowLeft size={14} strokeWidth={1.75} aria-hidden className="rtl:-scale-x-100" />
            {t('app.dailyPuzzle')}
          </Link>
        }
      />

      <div className="max-w-2xl mx-auto px-4 pt-8 pb-16 zi-fade-in">
        <h1 className="font-display text-3xl sm:text-4xl">{t('puzzle.archive.title')}</h1>
        <p className="text-sm text-zi-text2 mt-2 mb-8">{t('puzzle.archive.subtitle')}</p>

        {error && (
          <div className="flex items-start gap-2 text-sm rounded-lg px-3 py-2 mb-4 bg-zi-raised text-zi-negative">
            <TriangleAlert size={16} strokeWidth={1.75} aria-hidden className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        {!userLoading && !user ? (
          <div className="rounded-xl p-6 flex flex-col items-center gap-4 text-center bg-zi-surface border border-zi-line">
            <p className="text-sm text-zi-text2">{t('puzzle.signInToPlay')}</p>
            <Link
              href="/login"
              className="zi-focus h-10 px-4 inline-flex items-center rounded-lg text-sm font-medium bg-zi-bone text-zi-ink hover:bg-zi-text transition-colors"
            >
              {t('puzzle.signIn')}
            </Link>
          </div>
        ) : puzzles === null ? (
          <div className="flex items-center justify-center py-16"><LoadingGlyphs size={24} /></div>
        ) : puzzles.length === 0 ? (
          <div className="text-sm text-zi-text3 py-12 text-center">{t('puzzle.archive.empty')}</div>
        ) : (
          <>
            <ol className="rounded-xl bg-zi-surface border border-zi-line divide-y divide-zi-line overflow-hidden">
              {puzzles.map(p => {
                const meta = statusMeta(p.status);
                const title = localeId === 'ar' && p.title_ar ? p.title_ar : (p.title_en ?? '');
                const isToday = p.puzzle_date === today;
                const row = (
                  <>
                    <meta.Icon size={18} strokeWidth={1.75} aria-label={meta.label} className={`shrink-0 ${meta.cls}`} />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate flex items-center gap-2">
                        <span className="truncate">{title || p.puzzle_date}</span>
                        {isToday && <span className="text-xs text-zi-gold shrink-0">{t('puzzle.archive.today')}</span>}
                      </div>
                      <div className="text-xs text-zi-text3 truncate flex items-center gap-2 font-mono tabular-nums">
                        <span>{p.puzzle_date}</span>
                        <DifficultyPips n={p.difficulty} />
                        {p.theme && <span className="font-ui truncate">{p.theme}</span>}
                      </div>
                    </div>
                    <span className={`text-xs shrink-0 ${p.available ? meta.cls : 'text-zi-text3'}`}>
                      {p.available ? meta.label : t('puzzle.archive.unavailable')}
                    </span>
                    {p.available && <ChevronRight size={16} strokeWidth={1.75} aria-hidden className="text-zi-text3 shrink-0 rtl:-scale-x-100" />}
                  </>
                );
                return (
                  <li key={p.id}>
                    {p.available ? (
                      <Link href={`/puzzle/${p.id}`} className="zi-focus h-16 px-4 flex items-center gap-3 hover:bg-zi-raised transition-colors">
                        {row}
                      </Link>
                    ) : (
                      <div className="h-16 px-4 flex items-center gap-3 opacity-50 cursor-not-allowed">{row}</div>
                    )}
                  </li>
                );
              })}
            </ol>

            {hasMore && (
              <div className="flex justify-center mt-6">
                <button
                  onClick={onLoadMore}
                  disabled={loadingMore}
                  className="zi-focus h-10 px-4 inline-flex items-center gap-2 rounded-lg text-sm font-medium bg-zi-raised hover:bg-zi-raised2 disabled:opacity-50 transition-colors"
                >
                  {loadingMore ? <LoadingGlyphs size={12} gap={2} /> : t('puzzle.archive.loadMore')}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}

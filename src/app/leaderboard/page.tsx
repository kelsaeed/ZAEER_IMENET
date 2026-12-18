'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useUser } from '@/hooks/useUser';
import { useSettings } from '@/hooks/useSettings';
import { listFriendsLeaderboard, type LeaderboardRow } from '@/lib/supabase/leaderboard';
import LoadingGlyphs from '@/components/LoadingGlyphs';
import Avatar from '@/components/Avatar';
import TopBar from '@/components/TopBar';
import { TriangleAlert, Users } from 'lucide-react';

const PRIMARY =
  'zi-focus h-10 px-4 inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium bg-zi-bone text-zi-ink hover:bg-zi-text transition-colors';

export default function LeaderboardPage() {
  const { user, loading: userLoading } = useUser();
  const { isRTL, t } = useSettings();
  const [rows, setRows] = useState<LeaderboardRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userLoading) return;
    if (!user) { setRows([]); return; }
    let mounted = true;
    listFriendsLeaderboard(user.id)
      .then((r) => { if (mounted) setRows(r); })
      .catch((e) => { if (mounted) setError(e instanceof Error ? e.message : 'Could not load the leaderboard'); });
    return () => { mounted = false; };
  }, [user, userLoading]);

  // Everyone in the board except me, i.e. how many friends actually show up.
  const friendCount = (rows ?? []).filter((r) => r.id !== user?.id).length;

  return (
    <main dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-zi-bg text-zi-text">
      <TopBar />

      <div className="max-w-2xl mx-auto px-4 pt-8 pb-16 zi-fade-in">
        <h1 className="font-display text-3xl sm:text-4xl">{t('app.leaderboard')}</h1>
        <p className="text-sm text-zi-text2 mt-2 mb-8">You and your friends, ranked by rating</p>

        {error && (
          <div className="flex items-start gap-2 text-sm rounded-lg px-3 py-2 mb-4 bg-zi-raised text-zi-negative">
            <TriangleAlert size={16} strokeWidth={1.75} aria-hidden className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        {!userLoading && !user ? (
          <EmptyCard
            body="Sign in to see how you rank against your friends"
            href="/login"
            cta={t('auth.signIn')}
          />
        ) : rows === null ? (
          <div className="flex items-center justify-center py-16"><LoadingGlyphs size={24} /></div>
        ) : (
          <>
            <ol className="rounded-xl bg-zi-surface border border-zi-line overflow-hidden divide-y divide-zi-line">
              {rows.map((r, i) => {
                const isMe = user?.id === r.id;
                const rank = i + 1;
                return (
                  <li key={r.id}>
                    <Link
                      href={`/u/${r.username}`}
                      className={`zi-focus h-16 px-4 flex items-center gap-3 transition-colors ${isMe ? 'bg-zi-raised' : 'hover:bg-zi-raised'}`}
                    >
                      <span
                        className={`w-6 text-sm font-mono tabular-nums shrink-0 ${rank <= 3 ? 'text-zi-gold' : 'text-zi-text3'}`}
                      >
                        {rank}
                      </span>
                      <Avatar url={r.avatar_url} name={r.display_name} size={36} />
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium truncate flex items-center gap-2">
                          <span className="truncate">{r.display_name}</span>
                          {isMe && <span className="text-xs text-zi-gold shrink-0">You</span>}
                        </div>
                        <div className="text-xs text-zi-text3 truncate tabular-nums">
                          @{r.username} · {r.wins}W {r.losses}L{r.draws ? ` ${r.draws}D` : ''}
                        </div>
                      </div>
                      <span className="text-base font-mono tabular-nums shrink-0">{r.rating}</span>
                    </Link>
                  </li>
                );
              })}
            </ol>

            {friendCount === 0 && (
              <div className="mt-4">
                <EmptyCard body="Add friends to see them on your leaderboard" href="/play" cta="Find friends" />
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}

function EmptyCard({ body, href, cta }: { body: string; href: string; cta: string }) {
  return (
    <div className="rounded-xl p-6 flex flex-col items-center gap-4 text-center bg-zi-surface border border-zi-line">
      <Users size={20} strokeWidth={1.75} aria-hidden className="text-zi-text3" />
      <p className="text-sm text-zi-text2">{body}</p>
      <Link href={href} className={PRIMARY}>{cta}</Link>
    </div>
  );
}

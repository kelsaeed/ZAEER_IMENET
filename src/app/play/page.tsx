'use client';
import { useEffect, useState, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useUser } from '@/hooks/useUser';
import { useSettings } from '@/hooks/useSettings';
import { createOnlineGame, quickMatch, GameMode } from '@/lib/supabase/games';
import type { TimeControl } from '@/game/types';
import OnlineCreateModal from '@/components/OnlineCreateModal';
import TopBar from '@/components/TopBar';
import { TriangleAlert } from 'lucide-react';
import { PlayTab } from './PlayTab';
import { FriendsTab } from './FriendsTab';

type LobbyTab = 'play' | 'friends';

export default function LobbyPage() {
  const router = useRouter();
  const search = useSearchParams();
  const { user, profile, loading: userLoading } = useUser();
  const { isRTL, t } = useSettings();
  // Initial tab respects ?tab=friends so the profile page's "Back to
  // friends" button lands the user where they came from.
  const [tab, setTab] = useState<LobbyTab>(() => (search?.get('tab') === 'friends' ? 'friends' : 'play'));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // The single "Create / Match" modal handles mode + timer + which button
  // (Quick Match / public / private). The lobby just holds open state.
  const [createOpen, setCreateOpen] = useState(false);

  // Bounce unauthenticated visitors.
  useEffect(() => {
    if (!userLoading && !user) router.replace('/login?next=/play');
  }, [userLoading, user, router]);

  // ── Modal callbacks ────────────────────────────────────────────────────
  const handleQuickMatch = useCallback(async (opts: { mode: GameMode; timeControl: TimeControl }) => {
    if (!user || busy) return;
    setError(null);
    setBusy('quick');
    setCreateOpen(false);
    try {
      const { gameId } = await quickMatch({ userId: user.id, mode: opts.mode, timeControl: opts.timeControl });
      router.push(`/play/${gameId}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not start a quick match');
      setBusy(null);
    }
  }, [user, busy, router]);

  const handleCreate = useCallback(async (opts: { mode: GameMode; timeControl: TimeControl; isPublic: boolean }) => {
    if (!user || busy) return;
    setError(null);
    setBusy(opts.isPublic ? 'public' : 'private');
    setCreateOpen(false);
    try {
      const game = await createOnlineGame({
        userId: user.id,
        isPublic: opts.isPublic,
        mode: opts.mode,
        timeControl: opts.timeControl,
      });
      router.push(`/play/${game.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not create the game');
      setBusy(null);
    }
  }, [user, busy, router]);

  return (
    <main dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-zi-bg text-zi-text">
      <TopBar />

      <div className="max-w-3xl mx-auto px-4 pt-8 pb-16 zi-fade-in">
        <h1 className="font-display text-3xl sm:text-4xl">{t('app.onlineGame')}</h1>
        <p className="text-sm text-zi-text2 mt-2 mb-6">
          Find a match in seconds, play a friend, or join an open room
        </p>

        {/* Tabs */}
        <div role="tablist" className="flex gap-6 border-b border-zi-line mb-6">
          <TabBtn label="Play" active={tab === 'play'} onClick={() => setTab('play')} />
          <TabBtn label="Friends" active={tab === 'friends'} onClick={() => setTab('friends')} />
        </div>

        {error && (
          <div className="flex items-start gap-2 text-sm rounded-lg px-3 py-2 mb-4 bg-zi-raised text-zi-negative">
            <TriangleAlert size={16} strokeWidth={1.75} aria-hidden className="mt-0.5 shrink-0" />
            {error}
          </div>
        )}

        {tab === 'play' && (
          <PlayTab
            busy={busy}
            onOpenCreate={() => setCreateOpen(true)}
            setBusy={setBusy}
            setError={setError}
            user={user}
            router={router}
          />
        )}

        {tab === 'friends' && (
          <FriendsTab
            user={user}
            setError={setError}
            onChallenge={() => setCreateOpen(true)}
          />
        )}

        {profile && (
          <div className="text-xs text-zi-text3 mt-10 text-center">
            Signed in as @{profile.username}
          </div>
        )}
      </div>

      <OnlineCreateModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onQuickMatch={handleQuickMatch}
        onCreate={handleCreate}
      />
    </main>
  );
}

function TabBtn({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`zi-focus relative h-10 text-sm transition-colors ${active ? 'text-zi-text font-medium' : 'text-zi-text2 hover:text-zi-text'}`}
    >
      {label}
      {active && <span aria-hidden className="absolute inset-x-0 -bottom-px h-0.5 bg-zi-gold rounded-full" />}
    </button>
  );
}

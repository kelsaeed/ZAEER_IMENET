'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@/hooks/useUser';
import { useSettings } from '@/hooks/useSettings';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import {
  joinOnlineGame,
  findGameByInviteCode,
  listMyActiveGames,
  listAsyncOpenRooms,
  ActiveGame,
  AsyncOpenRoom,
} from '@/lib/supabase/games';
import { formatClockShort } from '@/game/timeControl';
import type { TimeControl } from '@/game/types';
import LoadingGlyphs from '@/components/LoadingGlyphs';
import { Search, Ticket, Mail, Zap, Timer, ArrowUpRight, ChevronDown } from 'lucide-react';
import Avatar from '@/components/Avatar';

export interface PublicGame {
  id: string;
  player1_id: string;
  time_control: TimeControl;
  player1: { username: string; display_name: string; avatar_url: string | null } | null;
}

export function PlayTab({
  busy, onOpenCreate, setBusy, setError, user, router,
}: {
  busy: string | null;
  onOpenCreate: () => void;
  setBusy: (b: string | null) => void;
  setError: (e: string | null) => void;
  user: ReturnType<typeof useUser>['user'];
  router: ReturnType<typeof useRouter>;
}) {
  const { t } = useSettings();
  const [joinCode, setJoinCode] = useState('');
  const [games, setGames] = useState<PublicGame[]>([]);
  const [gamesLoading, setGamesLoading] = useState(true);
  // Open async (correspondence) rooms — separate panel so live players
  // looking for an instant match don't trip into a turn-a-day game.
  const [asyncRooms, setAsyncRooms] = useState<AsyncOpenRoom[]>([]);
  const [asyncLoading, setAsyncLoading] = useState(true);
  // Caller's in-progress games — surfaced at the top so a player who hit
  // Main Menu mid-match can hop right back in.
  const [active, setActive] = useState<ActiveGame[] | null>(null);

  useEffect(() => {
    if (!user) return;
    let mounted = true;
    listMyActiveGames(user.id)
      .then(list => { if (mounted) setActive(list); })
      .catch(() => { if (mounted) setActive([]); });
    return () => { mounted = false; };
  }, [user]);

  // Live list of public open games (small section, collapsed). One channel
  // covers both the live and async lists — every games-table change just
  // re-runs both fetches.
  useEffect(() => {
    if (!user) return;
    const supabase = getSupabaseBrowser();
    let mounted = true;
    async function refresh() {
      const [{ data: liveData }, asyncList] = await Promise.all([
        supabase
          .from('games')
          .select('id, player1_id, time_control, player1:profiles!games_player1_id_fkey(username, display_name, avatar_url)')
          .eq('status', 'waiting')
          .eq('is_public', true)
          .eq('mode', 'live')
          .neq('player1_id', user!.id)
          .order('created_at', { ascending: false })
          .limit(20),
        listAsyncOpenRooms({ userId: user!.id }),
      ]);
      if (!mounted) return;
      setGames((liveData as unknown as PublicGame[]) ?? []);
      setGamesLoading(false);
      setAsyncRooms(asyncList);
      setAsyncLoading(false);
    }
    refresh();
    const ch = supabase
      .channel('lobby-public')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'games' }, () => refresh())
      .subscribe();
    return () => { mounted = false; supabase.removeChannel(ch); };
  }, [user]);

  async function handleJoinByCode() {
    if (!user || !joinCode.trim()) return;
    setError(null);
    setBusy('code');
    try {
      const code = joinCode.trim().toUpperCase();
      const found = await findGameByInviteCode(code);
      if (!found) throw new Error('No game with that code');
      if (found.player2_id && found.player2_id !== user.id) throw new Error('That game is already full');
      if (found.player1_id === user.id) {
        router.push(`/play/${found.id}`);
        return;
      }
      if (found.status === 'waiting') {
        await joinOnlineGame({ userId: user.id, gameId: found.id });
      }
      router.push(`/play/${found.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not join with that code');
      setBusy(null);
    }
  }

  async function handleJoinPublic(g: PublicGame) {
    if (!user) return;
    setError(null);
    setBusy(g.id);
    try {
      await joinOnlineGame({ userId: user.id, gameId: g.id });
      router.push(`/play/${g.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not join');
      setBusy(null);
    }
  }

  async function handleJoinAsync(g: AsyncOpenRoom) {
    if (!user) return;
    setError(null);
    setBusy(g.id);
    try {
      await joinOnlineGame({ userId: user.id, gameId: g.id });
      router.push(`/play/${g.id}`);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not join');
      setBusy(null);
    }
  }

  const finding = busy === 'quick' || busy === 'public' || busy === 'private';

  return (
    <>
      {/* Resume strip first, so a returning player sees their games
          before anything else. */}
      {active && active.length > 0 && <ResumeGames games={active} router={router} />}

      {/* Two actions: the create modal (quick match, rooms, live or async,
          timer) and joining by code. */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
        <button
          type="button"
          onClick={onOpenCreate}
          disabled={finding}
          className="zi-focus group rounded-xl p-5 text-start bg-zi-bone text-zi-ink hover:bg-zi-text transition-colors disabled:opacity-60 flex flex-col gap-3 min-h-[128px]"
        >
          <Search size={20} strokeWidth={1.75} aria-hidden />
          <div className="mt-auto">
            <div className="text-base font-medium flex items-center gap-2">
              Find a match
              {finding && <LoadingGlyphs size={12} gap={2} />}
            </div>
            <div className="text-sm opacity-70 mt-1">Quick match or a room of your own, with any time control</div>
          </div>
        </button>

        <div className="rounded-xl p-5 bg-zi-surface border border-zi-line flex flex-col gap-3 min-h-[128px]">
          <Ticket size={20} strokeWidth={1.75} aria-hidden className="text-zi-text2" />
          <div className="mt-auto">
            <label htmlFor="join-code" className="text-base font-medium block mb-2">Join with code</label>
            <div className="flex gap-2">
              <input
                id="join-code"
                type="text"
                value={joinCode}
                onChange={e => setJoinCode(e.target.value.toUpperCase().replace(/\s+/g, ''))}
                onKeyDown={e => { if (e.key === 'Enter') handleJoinByCode(); }}
                placeholder="ABC123"
                maxLength={6}
                className="h-10 rounded-lg px-3 text-sm flex-1 min-w-0 tracking-[0.2em] font-mono bg-zi-deep border border-zi-line text-zi-text placeholder:text-zi-text3 focus:outline-none focus:border-zi-gold"
              />
              <button
                onClick={handleJoinByCode}
                disabled={!joinCode.trim() || busy === 'code'}
                className="zi-focus h-10 rounded-lg px-4 text-sm font-medium bg-zi-raised hover:bg-zi-raised2 disabled:opacity-50 inline-flex items-center justify-center min-w-[56px] transition-colors"
              >
                {busy === 'code' ? <LoadingGlyphs size={12} gap={2} /> : 'Join'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Turn-based rooms that don't need both players online at once.
          Open by default; the live list below churns fast, so it starts
          collapsed. */}
      <RoomSection
        icon={Mail}
        title="Play anytime"
        count={asyncLoading ? null : asyncRooms.length}
        defaultOpen
      >
        {asyncLoading ? (
          <div className="flex items-center justify-center py-6"><LoadingGlyphs size={20} /></div>
        ) : asyncRooms.length === 0 ? (
          <Empty>No open turn-based rooms right now</Empty>
        ) : (
          asyncRooms.map(g => (
            <RoomRow
              key={g.id}
              avatarUrl={g.player1?.avatar_url ?? null}
              name={g.player1?.display_name ?? 'Anonymous'}
              meta={`@${g.player1?.username ?? '?'}${g.player1?.rating != null ? ` · ${g.player1.rating}` : ''}`}
              busy={busy === g.id}
              onJoin={() => handleJoinAsync(g)}
            />
          ))
        )}
      </RoomSection>

      <RoomSection icon={Zap} title="Play now" count={gamesLoading ? null : games.length}>
        {gamesLoading ? (
          <div className="flex items-center justify-center py-6"><LoadingGlyphs size={20} /></div>
        ) : games.length === 0 ? (
          <Empty>Nobody is looking for a live game right now</Empty>
        ) : (
          games.map(g => (
            <RoomRow
              key={g.id}
              avatarUrl={g.player1?.avatar_url ?? null}
              name={g.player1?.display_name ?? 'Anonymous'}
              meta={`@${g.player1?.username ?? '?'}`}
              chip={<TimeControlChip tc={g.time_control} t={t} />}
              busy={busy === g.id}
              onJoin={() => handleJoinPublic(g)}
            />
          ))
        )}
      </RoomSection>
    </>
  );
}

function RoomSection({
  icon: Icon, title, count, defaultOpen, children,
}: {
  icon: typeof Mail;
  title: string;
  count: number | null;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <details className="group mb-4" open={defaultOpen}>
      <summary className="zi-focus list-none cursor-pointer h-10 flex items-center gap-2 rounded-lg px-1 text-sm text-zi-text2 hover:text-zi-text transition-colors [&::-webkit-details-marker]:hidden">
        <Icon size={16} strokeWidth={1.75} aria-hidden />
        <span className="font-medium">{title}</span>
        <span className="font-mono text-xs text-zi-text3 tabular-nums">{count ?? ''}</span>
        <ChevronDown size={16} strokeWidth={1.75} aria-hidden className="ms-auto transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-2 rounded-xl bg-zi-surface border border-zi-line divide-y divide-zi-line overflow-hidden">
        {children}
      </div>
    </details>
  );
}

function RoomRow({
  avatarUrl, name, meta, chip, busy, onJoin,
}: {
  avatarUrl: string | null;
  name: string;
  meta: string;
  chip?: React.ReactNode;
  busy: boolean;
  onJoin: () => void;
}) {
  return (
    <div className="h-16 px-4 flex items-center gap-3">
      <Avatar url={avatarUrl} name={name} size={36} accent="p2" />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate flex items-center gap-2">
          <span className="truncate">{name}</span>
          {chip}
        </div>
        <div className="text-xs text-zi-text3 truncate tabular-nums">{meta}</div>
      </div>
      <button
        onClick={onJoin}
        disabled={busy}
        className="zi-focus h-9 rounded-lg px-4 text-sm font-medium bg-zi-raised hover:bg-zi-raised2 disabled:opacity-50 inline-flex items-center justify-center min-w-[64px] transition-colors"
      >
        {busy ? <LoadingGlyphs size={12} gap={2} /> : 'Join'}
      </button>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="text-sm text-zi-text3 py-6 px-4 text-center">{children}</div>;
}

/** A room's time control on lobby rows, like chess's "10+0", so a player
 *  can tell a bullet game from a long one without opening the room. */
function TimeControlChip({ tc, t }: { tc: TimeControl; t: (k: string, v?: Record<string, string | number>) => string }) {
  const isClock = tc.kind === 'clock';
  const label = isClock ? formatClockShort(tc) : t('timer.untimed');
  return (
    <span className="text-xs font-mono text-zi-text2 shrink-0 inline-flex items-center gap-1">
      {isClock && <Timer size={12} strokeWidth={1.75} aria-hidden />}
      {label}
    </span>
  );
}

/** Tiny relative-time helper used by the resume strip. Same idea as the
 *  one inside NotificationBell, kept local to avoid a shared util file
 *  for two places. */
function lobbyRel(iso: string | null): string | null {
  if (!iso) return null;
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 45 * 1000) return 'just now';
  const m = Math.floor(ms / 60_000);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

function ResumeGames({
  games, router,
}: {
  games: ActiveGame[];
  router: ReturnType<typeof useRouter>;
}) {
  return (
    <section className="mb-8">
      <h2 className="text-sm text-zi-text2 mb-2 flex items-center gap-2">
        <span className="font-medium">Your games</span>
        <span className="font-mono text-xs text-zi-text3 tabular-nums">{games.length}</span>
      </h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {games.map(g => {
          const oppName = g.opponent?.display_name ?? (g.status === 'waiting' ? 'Waiting' : 'Opponent');
          const accent = g.myPlayer === 1 ? 'p1' : 'p2';
          return (
            <button
              key={g.id}
              onClick={() => router.push(`/play/${g.id}`)}
              className={`zi-focus relative rounded-xl h-16 px-4 flex items-center gap-3 text-start transition-colors border ${
                g.myTurn ? 'bg-zi-raised border-zi-lineStrong' : 'bg-zi-surface border-zi-line hover:bg-zi-raised'
              }`}
            >
              {g.myTurn && <span aria-hidden className="absolute inset-y-3 start-0 w-0.5 rounded-full bg-zi-gold" />}
              <Avatar
                url={g.opponent?.avatar_url ?? null}
                name={g.opponent?.display_name ?? null}
                size={36}
                accent={accent}
              />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">vs {oppName}</div>
                <div className="text-xs text-zi-text3 truncate">
                  {g.status === 'waiting' ? (
                    <>Waiting for an opponent</>
                  ) : g.myTurn ? (
                    <span className="text-zi-gold">Your turn</span>
                  ) : g.mode === 'async' && g.last_move_at ? (
                    <>Opponent moved {lobbyRel(g.last_move_at)}</>
                  ) : (
                    <>Turn {g.current_turn}</>
                  )}
                  {g.mode === 'async' && <> · Anytime</>}
                </div>
              </div>
              <ArrowUpRight size={16} strokeWidth={1.75} aria-hidden className="text-zi-text3 rtl:-scale-x-100" />
            </button>
          );
        })}
      </div>
    </section>
  );
}

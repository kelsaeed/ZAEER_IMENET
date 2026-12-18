'use client';
import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useUser } from '@/hooks/useUser';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import {
  listFriendships,
  removeFriendship,
  acceptFriendRequest,
  sendFriendRequest,
  searchProfiles,
  FriendProfile,
} from '@/lib/supabase/friends';
import LoadingGlyphs from '@/components/LoadingGlyphs';
import Avatar from '@/components/Avatar';
import FriendDm from '@/components/FriendDm';
import { Search, MessageCircle, Swords, UserPlus } from 'lucide-react';

interface SearchResult {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  rating: number;
}

export function FriendsTab({
  user, setError, onChallenge,
}: {
  user: ReturnType<typeof useUser>['user'];
  setError: (e: string | null) => void;
  /** Pop the lobby's create modal so the user can pick mode + timer for
   *  the friend match. (We share the same modal instance to keep choices
   *  in one place — no duplicated UI for friend-specific settings.) */
  onChallenge: () => void;
}) {
  const [friends, setFriends] = useState<FriendProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const [dmFriend, setDmFriend] = useState<FriendProfile | null>(null);

  const refresh = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const list = await listFriendships(user.id);
      setFriends(list);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not load friends');
    } finally {
      setLoading(false);
    }
  }, [user, setError]);

  useEffect(() => { refresh(); }, [refresh]);

  // Realtime: refresh on any friendships change.
  useEffect(() => {
    if (!user) return;
    const supabase = getSupabaseBrowser();
    const ch = supabase
      .channel('friendships-watch')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships' }, () => refresh())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, refresh]);

  // Debounced fuzzy search — runs ~300ms after typing stops.
  useEffect(() => {
    const q = searchQuery.trim();
    if (!user || q.length < 2) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const results = await searchProfiles(q, user.id);
        setSearchResults(results as SearchResult[]);
      } catch {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [searchQuery, user]);

  async function handleAddFromSearch(p: SearchResult) {
    if (!user) return;
    setError(null);
    setActionBusy(`add-${p.id}`);
    try {
      await sendFriendRequest({ myId: user.id, addresseeId: p.id });
      setSearchQuery('');
      setSearchResults([]);
      await refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not send request');
    } finally {
      setActionBusy(null);
    }
  }

  async function handleAccept(f: FriendProfile) {
    setActionBusy(`accept-${f.friendshipId}`);
    try {
      await acceptFriendRequest(f.friendshipId);
      await refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not accept');
    } finally {
      setActionBusy(null);
    }
  }

  async function handleRemove(f: FriendProfile) {
    if (!confirm(f.status === 'accepted' ? `Remove @${f.username}?` : 'Cancel request?')) return;
    setActionBusy(`remove-${f.friendshipId}`);
    try {
      await removeFriendship(f.friendshipId);
      await refresh();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not remove');
    } finally {
      setActionBusy(null);
    }
  }

  function handleChallenge(_f: FriendProfile) {
    // Punt over to the lobby's create modal so the user gets the same
    // mode + timer picker. After they pick "Create private", they'll get
    // an invite code to send the friend.
    setError(null);
    onChallenge();
  }

  const incoming = friends.filter(f => f.status === 'pending' && !f.outgoing);
  const outgoing = friends.filter(f => f.status === 'pending' && f.outgoing);
  const accepted = friends.filter(f => f.status === 'accepted');

  // Filter out users already in our friendships list (any status) so the
  // search results show people we haven't already requested / friended.
  const knownIds = new Set(friends.map(f => f.id));
  const visibleResults = searchResults.filter(r => !knownIds.has(r.id));

  return (
    <div>
      {/* Add friend: fuzzy search */}
      <div className="relative mb-6">
        <Search size={16} strokeWidth={1.75} aria-hidden className="absolute top-1/2 -translate-y-1/2 start-3 text-zi-text3 pointer-events-none" />
        <input
          type="search"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Find friends by name"
          aria-label="Find friends"
          className="w-full h-11 rounded-lg ps-10 pe-3 text-sm bg-zi-surface border border-zi-line text-zi-text placeholder:text-zi-text3 focus:outline-none focus:border-zi-gold"
        />
      </div>
      {(searching || searchQuery.trim().length >= 2) && (
        <div className="-mt-4 mb-6">
          {searching ? (
            <div className="flex items-center justify-center py-4"><LoadingGlyphs size={14} gap={2} /></div>
          ) : visibleResults.length === 0 ? (
            <div className="text-sm text-zi-text3 py-4 text-center">No matching players</div>
          ) : (
            <div className="rounded-xl bg-zi-surface border border-zi-line divide-y divide-zi-line overflow-hidden">
              {visibleResults.map(r => (
                <div key={r.id} className="h-16 px-4 flex items-center gap-3">
                  <Avatar url={r.avatar_url} name={r.display_name} size={36} accent="p2" />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{r.display_name}</div>
                    <div className="text-xs text-zi-text3 truncate tabular-nums">@{r.username} · {r.rating}</div>
                  </div>
                  <Link
                    href={`/u/${r.username}?from=friends`}
                    className="zi-focus h-9 px-3 inline-flex items-center rounded-lg text-sm text-zi-text2 hover:bg-zi-raised hover:text-zi-text transition-colors"
                  >
                    View
                  </Link>
                  <button
                    onClick={() => handleAddFromSearch(r)}
                    disabled={actionBusy === `add-${r.id}`}
                    className={`${BTN_SOLID} min-w-[80px]`}
                  >
                    {actionBusy === `add-${r.id}` ? <LoadingGlyphs size={12} gap={2} /> : <><UserPlus size={14} strokeWidth={1.75} aria-hidden />Add</>}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-10"><LoadingGlyphs size={22} /></div>
      ) : (
        <>
          {incoming.length > 0 && (
            <Section title="Requests" count={incoming.length}>
              {incoming.map(f => (
                <FriendRow
                  key={f.friendshipId}
                  friend={f}
                  busy={actionBusy}
                  primary={{ label: 'Accept', onClick: () => handleAccept(f), busyKey: `accept-${f.friendshipId}` }}
                  secondary={{ label: 'Decline', onClick: () => handleRemove(f), busyKey: `remove-${f.friendshipId}` }}
                />
              ))}
            </Section>
          )}

          {outgoing.length > 0 && (
            <Section title="Sent" count={outgoing.length}>
              {outgoing.map(f => (
                <FriendRow
                  key={f.friendshipId}
                  friend={f}
                  busy={actionBusy}
                  badge="Pending"
                  secondary={{ label: 'Cancel', onClick: () => handleRemove(f), busyKey: `remove-${f.friendshipId}` }}
                />
              ))}
            </Section>
          )}

          <Section title="Friends" count={accepted.length}>
            {accepted.length === 0 ? (
              <div className="text-sm text-zi-text3 py-6 px-4 text-center">
                No friends yet. Search above to find someone you know.
              </div>
            ) : (
              accepted.map(f => (
                <FriendRow
                  key={f.friendshipId}
                  friend={f}
                  busy={actionBusy}
                  chat={() => setDmFriend(f)}
                  primary={{ label: 'Challenge', icon: true, onClick: () => handleChallenge(f), busyKey: `challenge-${f.friendshipId}` }}
                  secondary={{ label: 'Remove', onClick: () => handleRemove(f), busyKey: `remove-${f.friendshipId}` }}
                />
              ))
            )}
          </Section>
        </>
      )}

      {/* DM modal */}
      {dmFriend && (
        <FriendDm
          friendId={dmFriend.id}
          friendName={dmFriend.display_name}
          friendAvatarUrl={dmFriend.avatar_url}
          onClose={() => setDmFriend(null)}
        />
      )}
    </div>
  );
}

const BTN_SOLID =
  'zi-focus h-9 rounded-lg px-3 text-sm font-medium bg-zi-raised hover:bg-zi-raised2 disabled:opacity-50 inline-flex items-center justify-center gap-2 transition-colors';
const BTN_QUIET =
  'zi-focus h-9 rounded-lg px-3 text-sm text-zi-text2 hover:bg-zi-raised hover:text-zi-text disabled:opacity-40 inline-flex items-center justify-center transition-colors';

function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="text-sm text-zi-text2 mb-2 flex items-center gap-2">
        <span className="font-medium">{title}</span>
        <span className="font-mono text-xs text-zi-text3 tabular-nums">{count}</span>
      </h2>
      <div className="rounded-xl bg-zi-surface border border-zi-line divide-y divide-zi-line overflow-hidden">
        {children}
      </div>
    </section>
  );
}

function FriendRow({
  friend, busy, primary, secondary, badge, chat,
}: {
  friend: FriendProfile;
  busy: string | null;
  primary?: { label: string; icon?: boolean; onClick: () => void; busyKey: string };
  secondary?: { label: string; onClick: () => void; busyKey: string };
  badge?: string;
  chat?: () => void;
}) {
  return (
    <div className="min-h-16 py-3 px-4 flex flex-wrap items-center gap-x-3 gap-y-2">
      <Link href={`/u/${friend.username}?from=friends`} className="zi-focus rounded-full shrink-0">
        <Avatar url={friend.avatar_url} name={friend.display_name} size={36} />
      </Link>
      <div className="flex-1 min-w-[120px]">
        <Link href={`/u/${friend.username}?from=friends`} className="text-sm font-medium truncate block hover:underline underline-offset-2">
          {friend.display_name}
        </Link>
        <div className="text-xs text-zi-text3 truncate tabular-nums">@{friend.username} · {friend.rating}</div>
      </div>
      <div className="flex items-center gap-1 ms-auto">
        {badge && <span className="text-xs text-zi-text3 px-2">{badge}</span>}
        {chat && (
          <button onClick={chat} aria-label="Chat" title="Chat" className="zi-icon-btn zi-focus text-zi-text2">
            <MessageCircle size={16} strokeWidth={1.75} aria-hidden />
          </button>
        )}
        {secondary && (
          <button onClick={secondary.onClick} disabled={busy === secondary.busyKey} className={BTN_QUIET}>
            {busy === secondary.busyKey ? <LoadingGlyphs size={12} gap={2} /> : secondary.label}
          </button>
        )}
        {primary && (
          <button onClick={primary.onClick} disabled={busy === primary.busyKey} className={`${BTN_SOLID} min-w-[88px]`}>
            {busy === primary.busyKey ? (
              <LoadingGlyphs size={12} gap={2} />
            ) : (
              <>
                {primary.icon && <Swords size={14} strokeWidth={1.75} aria-hidden />}
                {primary.label}
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

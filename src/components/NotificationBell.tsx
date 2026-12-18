'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowUpRight, Bell, Inbox, Puzzle, X } from 'lucide-react';
import { useUser } from '@/hooks/useUser';
import { useSettings } from '@/hooks/useSettings';
import { useNotifications, UnreadDmThread } from '@/hooks/useNotifications';
import { format } from '@/game/locales';
import { acceptFriendRequest, removeFriendship, FriendProfile } from '@/lib/supabase/friends';
import LoadingGlyphs from './LoadingGlyphs';
import Avatar from './Avatar';
import FriendDm from './FriendDm';

/** Compact relative-time label — "now", "2m", "3h", "1d". The bell prefers
 *  short labels so the row stays single-line on narrow screens. */
function relTime(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (ms < 45 * 1000) return 'now';
  const m = Math.floor(ms / 60_000);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  return `${d}d`;
}

/** Top-bar notification bell. Shows a red badge with the total unread
 *  count, opens a dropdown with grouped notifications (friend requests
 *  + unread DMs), and lets the user act inline (Accept / Decline /
 *  open chat). Real-time updates via the useNotifications hook. */
export default function NotificationBell() {
  const { user } = useUser();
  const { theme, t, localeId } = useSettings();
  const {
    loading, friendRequests, unreadDms, yourTurnGames, newPuzzles,
    totalUnread, unseenCount, markSeen, refresh,
  } = useNotifications();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  // Opening the bell = "I've seen what's here". Clears the red badge and
  // consumes the passive pings; actionable items stay in the list.
  useEffect(() => {
    if (open) void markSeen();
  }, [open, markSeen]);
  const [busy, setBusy] = useState<string | null>(null);
  const [dmTarget, setDmTarget] = useState<UnreadDmThread['friend'] | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  // Outside click closes the dropdown.
  useEffect(() => {
    if (!open) return;
    function handle(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [open]);

  if (!user) return null;

  async function handleAccept(f: FriendProfile) {
    setBusy(`accept-${f.friendshipId}`);
    try {
      await acceptFriendRequest(f.friendshipId);
      await refresh();
    } finally {
      setBusy(null);
    }
  }

  async function handleDecline(f: FriendProfile) {
    setBusy(`decline-${f.friendshipId}`);
    try {
      await removeFriendship(f.friendshipId);
      await refresh();
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <div className="relative" ref={wrapperRef}>
        <button
          onClick={() => setOpen(o => !o)}
          aria-label="Notifications"
          className="zi-icon-btn relative"
        >
          <Bell size={18} strokeWidth={1.75} aria-hidden />
          {unseenCount > 0 && (
            <span
              className="absolute top-1 end-1 rounded-full font-mono text-[10px] font-medium px-1 min-w-[16px] h-4 inline-flex items-center justify-center select-none bg-zi-gold text-zi-ink"
            >
              {unseenCount > 99 ? '99+' : unseenCount}
            </span>
          )}
        </button>

        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              className="absolute end-0 mt-2 rounded-xl overflow-hidden z-40"
              style={{
                width: 340,
                maxWidth: 'calc(100vw - 24px)',
                background: theme.bgGradient,
                border: `1px solid ${theme.panelBorder}`,
                color: theme.textPrimary,
                boxShadow: '0 20px 60px rgba(0,0,0,0.55)',
              }}
            >
              <div
                className="px-4 py-3 flex items-center justify-between border-b"
                style={{ borderColor: theme.panelBorder }}
              >
                <span className="font-medium">Notifications</span>
                {totalUnread > 0 && (
                  <span
                    className="font-mono text-xs text-zi-text3"
                  >
                    {totalUnread} new
                  </span>
                )}
              </div>

              <div className="max-h-[60vh] overflow-y-auto">
                {loading ? (
                  <div className="flex items-center justify-center py-10">
                    <LoadingGlyphs size={22} gap={4} />
                  </div>
                ) : totalUnread === 0 ? (
                  <div className="text-center py-10 px-4">
                    <Inbox size={20} strokeWidth={1.5} className="mx-auto mb-3 text-zi-text3" aria-hidden />
                    <div className="font-medium">Nothing new</div>
                    <div className="text-xs text-zi-text3 mt-1">Moves, friend requests and messages show up here</div>
                  </div>
                ) : (
                  <>
                    {newPuzzles.length > 0 && (() => {
                      // Newest unread "today's puzzle is up" ping —
                      // shown as a single prominent row that links to
                      // /puzzle. Older unread rows (yesterday's still
                      // unread, etc.) are hidden because the daily
                      // puzzle page only shows today's anyway, so
                      // listing past dates would just clutter the bell.
                      const np = newPuzzles[0];
                      const title = (localeId === 'ar' && np.titleAr)
                        ? np.titleAr
                        : (np.titleEn ?? t('puzzle.title'));
                      return (
                        <div>
                          <div
                            className="px-4 py-2 text-xs text-zi-text3"
                            style={{ borderBottom: `1px solid ${theme.panelBorder}` }}
                          >
                            {t('puzzle.newPuzzleHeader')}
                          </div>
                          <Link
                            href="/puzzle"
                            onClick={() => setOpen(false)}
                            className="px-4 py-3 flex items-center gap-3 w-full transition-colors hover:bg-zi-raised"
                            style={{ borderBottom: `1px solid ${theme.panelBorder}` }}
                          >
                            <div
                              className="shrink-0 rounded-full inline-flex items-center justify-center"
                              style={{
                                width: 36, height: 36,
                                background: 'var(--zi-raised)',
                                color: 'var(--zi-gold)',
                              }}
                              aria-hidden
                            >
                              <Puzzle size={18} strokeWidth={1.75} />
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm truncate">
                                  {title}
                                </span>
                                <span className="text-xs text-zi-gold shrink-0">New</span>
                              </div>
                              <div className="text-xs opacity-70 truncate">
                                {np.puzzleDate
                                  ? format('{date} · {sub}', {
                                      date: np.puzzleDate,
                                      sub: t('puzzle.newPuzzleSubtitle'),
                                    })
                                  : t('puzzle.newPuzzleSubtitle')}
                              </div>
                            </div>
                            <ArrowUpRight size={16} strokeWidth={1.75} className="text-zi-text3 shrink-0 rtl:-scale-x-100" aria-hidden />
                          </Link>
                        </div>
                      );
                    })()}

                    {yourTurnGames.length > 0 && (
                      <div>
                        <div
                          className="px-4 py-2 text-xs text-zi-text3"
                          style={{ borderBottom: `1px solid ${theme.panelBorder}` }}
                        >
                          Your move · {yourTurnGames.length}
                        </div>
                        {yourTurnGames.map(yt => (
                          <button
                            key={yt.id}
                            onClick={() => {
                              setOpen(false);
                              router.push(`/play/${yt.gameId}`);
                            }}
                            className="px-4 py-3 flex items-center gap-3 w-full text-start transition-colors hover:bg-zi-raised"
                            style={{ borderBottom: `1px solid ${theme.panelBorder}` }}
                          >
                            <Avatar
                              url={yt.actor?.avatar_url ?? null}
                              name={yt.actor?.display_name ?? null}
                              size={36}
                              accent="p1"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm truncate">
                                  vs {yt.actor?.display_name ?? 'Opponent'}
                                </span>
                                <span className="text-xs text-zi-gold shrink-0">Your turn</span>
                              </div>
                              <div className="text-xs opacity-70 truncate">
                                @{yt.actor?.username ?? '?'} moved {relTime(yt.createdAt)} ago
                              </div>
                            </div>
                            <ArrowUpRight size={16} strokeWidth={1.75} className="text-zi-text3 shrink-0 rtl:-scale-x-100" aria-hidden />
                          </button>
                        ))}
                      </div>
                    )}

                    {friendRequests.length > 0 && (
                      <div>
                        <div
                          className="px-4 py-2 text-xs text-zi-text3"
                          style={{ borderBottom: `1px solid ${theme.panelBorder}` }}
                        >
                          Friend requests · {friendRequests.length}
                        </div>
                        {friendRequests.map(f => (
                          <div
                            key={f.friendshipId}
                            className="px-4 py-3 flex items-center gap-3"
                            style={{ borderBottom: `1px solid ${theme.panelBorder}` }}
                          >
                            <Link
                              href={`/u/${f.username}`}
                              onClick={() => setOpen(false)}
                              className="shrink-0"
                            >
                              <Avatar url={f.avatar_url} name={f.display_name} size={36} />
                            </Link>
                            <div className="flex-1 min-w-0">
                              <Link
                                href={`/u/${f.username}`}
                                onClick={() => setOpen(false)}
                                className="font-bold text-sm truncate block hover:underline"
                              >
                                {f.display_name}
                              </Link>
                              <div className="text-xs opacity-60 truncate">
                                @{f.username} · wants to be friends
                              </div>
                            </div>
                            <button
                              onClick={() => handleAccept(f)}
                              disabled={busy !== null}
                              className="rounded-lg px-3 py-1.5 text-xs font-bold disabled:opacity-50 inline-flex items-center justify-center min-w-[60px]"
                              style={{
                                background: theme.buttonRotateBg,
                                border: `1px solid ${theme.buttonRotateBorder}`,
                                color: theme.buttonRotateText,
                              }}
                            >
                              {busy === `accept-${f.friendshipId}`
                                ? <LoadingGlyphs size={10} gap={2} />
                                : 'Accept'}
                            </button>
                            <button
                              onClick={() => handleDecline(f)}
                              disabled={busy !== null}
                              aria-label="Decline"
                              className="rounded-lg w-8 h-8 inline-flex items-center justify-center text-zi-text2 hover:bg-zi-raised hover:text-zi-text disabled:opacity-30 transition-colors"
                            >
                              <X size={16} strokeWidth={1.75} aria-hidden />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {unreadDms.length > 0 && (
                      <div>
                        <div
                          className="px-4 py-2 text-xs text-zi-text3"
                          style={{ borderBottom: `1px solid ${theme.panelBorder}` }}
                        >
                          Unread messages · {unreadDms.reduce((s, d) => s + d.unreadCount, 0)}
                        </div>
                        {unreadDms.map(dm => (
                          <button
                            key={dm.friend.id}
                            onClick={() => {
                              setOpen(false);
                              setDmTarget(dm.friend);
                            }}
                            className="px-4 py-3 flex items-center gap-3 w-full text-start transition-colors hover:bg-zi-raised"
                            style={{ borderBottom: `1px solid ${theme.panelBorder}` }}
                          >
                            <Avatar
                              url={dm.friend.avatar_url}
                              name={dm.friend.display_name}
                              size={36}
                              accent="p2"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm truncate">
                                  {dm.friend.display_name}
                                </span>
                                <span
                                  className="font-mono text-[11px] text-zi-gold shrink-0"
                                >
                                  {dm.unreadCount}
                                </span>
                              </div>
                              <div className="text-xs opacity-70 truncate">
                                {dm.lastBody}
                              </div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div
                className="px-3 py-2 border-t flex justify-between items-center"
                style={{ borderColor: theme.panelBorder }}
              >
                <Link
                  href="/play"
                  onClick={() => setOpen(false)}
                  className="text-xs opacity-70 hover:opacity-100"
                  style={{ color: theme.p1Color }}
                >
                  Open lobby
                </Link>
                <Link
                  href="/profile"
                  onClick={() => setOpen(false)}
                  className="text-xs opacity-60 hover:opacity-100"
                >
                  Profile
                </Link>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Inline DM modal (opens when user taps an unread thread). */}
      {dmTarget && (
        <FriendDm
          friendId={dmTarget.id}
          friendName={dmTarget.display_name}
          friendAvatarUrl={dmTarget.avatar_url}
          onClose={() => {
            setDmTarget(null);
            // Mark-as-read happens inside FriendDm; this just refreshes the bell.
            refresh();
          }}
        />
      )}
    </>
  );
}

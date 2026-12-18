'use client';
import { useEffect, useMemo, useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useUser } from '@/hooks/useUser';
import { useSettings } from '@/hooks/useSettings';
import { findProfileByUsername, sendFriendRequest, listFriendships } from '@/lib/supabase/friends';
import LoadingGlyphs from '@/components/LoadingGlyphs';
import Avatar from '@/components/Avatar';
import TopBar from '@/components/TopBar';
import { ArrowLeft, ShieldCheck, PenLine, Swords, UserPlus, Inbox, Clock, UserX, CircleCheck } from 'lucide-react';

interface PublicProfile {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  bio: string | null;
  is_admin: boolean;
  rating: number;
  wins: number;
  losses: number;
  draws: number;
}

export default function PublicProfilePage() {
  const params = useParams<{ username: string }>();
  const username = params?.username ?? '';
  const router = useRouter();
  const search = useSearchParams();
  const { user } = useUser();
  const { isRTL, t } = useSettings();

  // Context-aware "back" button. The caller passes ?from=match&gameId=X
  // (from the in-match opponent menu, opens in a new tab) or ?from=friends
  // (from the Friends tab in the lobby). Anything else falls back to home.
  const back = useMemo(() => {
    const from = search?.get('from');
    const gameId = search?.get('gameId');
    if (from === 'match' && gameId) {
      return { label: 'Back to game', href: `/play/${gameId}` };
    }
    if (from === 'friends') {
      return { label: 'Back to friends', href: '/play?tab=friends' };
    }
    return { label: 'Home', href: '/' };
  }, [search]);
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [friendStatus, setFriendStatus] = useState<'none' | 'pending-out' | 'pending-in' | 'friends' | 'self'>('none');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    findProfileByUsername(username)
      .then(p => {
        if (!mounted) return;
        if (!p) {
          setError(`No player called @${username}`);
        } else {
          setProfile(p as PublicProfile);
        }
        setLoading(false);
      })
      .catch(() => {
        if (mounted) {
          setError('Could not load this profile');
          setLoading(false);
        }
      });
    return () => { mounted = false; };
  }, [username]);

  // Resolve current friendship state.
  useEffect(() => {
    if (!user || !profile) return;
    if (user.id === profile.id) {
      setFriendStatus('self');
      return;
    }
    listFriendships(user.id).then(list => {
      const match = list.find(f => f.id === profile.id);
      if (!match) setFriendStatus('none');
      else if (match.status === 'accepted') setFriendStatus('friends');
      else if (match.outgoing) setFriendStatus('pending-out');
      else setFriendStatus('pending-in');
    });
  }, [user, profile]);

  async function handleAddFriend() {
    if (!user || !profile) return;
    setBusy(true); setMsg(null);
    try {
      await sendFriendRequest({ myId: user.id, addresseeId: profile.id });
      setFriendStatus('pending-out');
      setMsg('Friend request sent');
    } catch (e: unknown) {
      setMsg(e instanceof Error ? e.message : 'Could not send the request');
    } finally {
      setBusy(false);
    }
  }

  const backLink = (
    <Link href={back.href} className="zi-focus inline-flex items-center gap-1 rounded-md hover:text-zi-text transition-colors">
      <ArrowLeft size={14} strokeWidth={1.75} aria-hidden className="rtl:-scale-x-100" />
      {back.label}
    </Link>
  );

  if (loading) {
    return (
      <main dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen flex flex-col bg-zi-bg text-zi-text">
        <TopBar context={backLink} />
        <div className="flex-1 flex items-center justify-center"><LoadingGlyphs size={24} /></div>
      </main>
    );
  }
  if (error || !profile) {
    return (
      <main dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen flex flex-col bg-zi-bg text-zi-text">
        <TopBar context={backLink} />
        <div className="flex-1 flex items-center justify-center px-4">
          <div className="rounded-xl p-6 max-w-sm w-full flex flex-col items-center gap-4 text-center bg-zi-surface border border-zi-line">
            <UserX size={20} strokeWidth={1.75} aria-hidden className="text-zi-text3" />
            <div className="text-sm text-zi-text2">{error}</div>
            <Link href={back.href} className={PRIMARY}>{back.label}</Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-zi-bg text-zi-text">
      <TopBar context={backLink} />

      <div className="max-w-xl mx-auto px-4 pt-8 pb-16 zi-fade-in">
        <div className="flex items-center gap-4">
          <Avatar url={profile.avatar_url} name={profile.display_name} size={72} ring />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-3xl truncate">{profile.display_name}</h1>
            <div className="text-sm text-zi-text3 truncate mt-1 flex items-center gap-2">
              <span>@{profile.username}</span>
              {profile.is_admin && (
                <span className="inline-flex items-center gap-1 text-zi-gold">
                  <ShieldCheck size={14} strokeWidth={1.75} aria-hidden />
                  {t('auth.admin')}
                </span>
              )}
            </div>
          </div>
        </div>

        {profile.bio && <p className="text-sm text-zi-text2 mt-6 whitespace-pre-line leading-relaxed">{profile.bio}</p>}

        <dl className="grid grid-cols-3 gap-px mt-6 rounded-xl overflow-hidden border border-zi-line bg-zi-line">
          <Stat label="Rating" value={profile.rating} />
          <Stat label="Wins" value={profile.wins} />
          <Stat label="Losses" value={profile.losses} />
        </dl>

        {msg && (
          <div className="mt-6 flex items-center gap-2 text-sm text-zi-text2">
            <CircleCheck size={16} strokeWidth={1.75} aria-hidden className="text-zi-positive" />
            {msg}
          </div>
        )}

        <div className="mt-6">
          {!user ? (
            <Link href={`/login?next=/u/${profile.username}`} className={`${PRIMARY} w-full`}>
              Sign in to add a friend
            </Link>
          ) : friendStatus === 'self' ? (
            <Link href="/profile" className={`${SECONDARY} w-full`}>
              <PenLine {...ICON16} />
              Edit your profile
            </Link>
          ) : friendStatus === 'friends' ? (
            <button onClick={() => router.push('/play')} className={`${PRIMARY} w-full`}>
              <Swords {...ICON16} />
              Play together
            </button>
          ) : friendStatus === 'pending-out' ? (
            <div className="h-11 flex items-center justify-center gap-2 text-sm text-zi-text3">
              <Clock {...ICON16} />
              Request sent, waiting for them to accept
            </div>
          ) : friendStatus === 'pending-in' ? (
            <Link href="/play?tab=friends" className={`${PRIMARY} w-full`}>
              <Inbox {...ICON16} />
              They sent you a request. Accept it in Friends
            </Link>
          ) : (
            <button onClick={handleAddFriend} disabled={busy} className={`${PRIMARY} w-full`}>
              {busy ? <LoadingGlyphs size={14} gap={2} /> : <><UserPlus {...ICON16} />Add friend</>}
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

const ICON16 = { size: 16, strokeWidth: 1.75, 'aria-hidden': true } as const;
const PRIMARY =
  'zi-focus h-11 px-4 inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium bg-zi-bone text-zi-ink hover:bg-zi-text disabled:opacity-50 transition-colors';
const SECONDARY =
  'zi-focus h-11 px-4 inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium bg-zi-raised hover:bg-zi-raised2 transition-colors';

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-zi-surface px-4 py-3">
      <dt className="text-xs text-zi-text3">{label}</dt>
      <dd className="text-xl font-mono tabular-nums mt-1">{value}</dd>
    </div>
  );
}

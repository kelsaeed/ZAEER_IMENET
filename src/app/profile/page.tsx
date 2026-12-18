'use client';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useSettings } from '@/hooks/useSettings';
import { FriendProfile } from '@/lib/supabase/friends';
import LoadingGlyphs from '@/components/LoadingGlyphs';
import Avatar from '@/components/Avatar';
import TopBar from '@/components/TopBar';
import { RankIcon } from '@/components/Icons';
import AchievementsCard from '@/components/AchievementsCard';
import RankCard from '@/components/RankCard';
import { rankFor } from '@/game/ranks';
import { useProfileForm } from './useProfileForm';
import { ArrowUpRight, Camera, Check, CircleCheck, Copy, KeyRound, Link2, PenLine, TriangleAlert, UserPlus } from 'lucide-react';

// Stable framer-motion targets — see PieceDisplay / BoardCell.
const CARD_INITIAL = { opacity: 0, y: 12 };
const CARD_ANIMATE = { opacity: 1, y: 0 };

export default function ProfilePage() {
  const {
    user, profile, loading,
    username, setUsername,
    displayName, setDisplayName,
    bio, setBio,
    newPassword, setNewPassword,
    savingProfile, savingPassword, uploadingAvatar, shareCopied,
    friends, fileInputRef,
    msg, err, isDirty,
    saveProfile, changePassword, handleAvatarPick, handleAvatarChange, copyShareLink,
  } = useProfileForm();
  const { t, isRTL } = useSettings();

  if (loading || !user) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-zi-bg" style={{ minHeight: '100dvh' }}>
        <LoadingGlyphs size={20} />
      </main>
    );
  }

  const rating = profile?.rating ?? 1000;
  const wins = profile?.wins ?? 0;
  const losses = profile?.losses ?? 0;
  const draws = profile?.draws ?? 0;
  const totalGames = wins + losses + draws;
  const winRate = totalGames > 0 ? Math.round((wins / totalGames) * 100) : 0;
  const rank = rankFor(rating).tier;

  return (
    <div dir={isRTL ? 'rtl' : 'ltr'} className="min-h-screen bg-zi-bg text-zi-text" style={{ minHeight: '100dvh' }}>
      <TopBar context={t('auth.profile')} />
      <main className="max-w-2xl mx-auto px-4 pt-4 pb-16">
        {/* Who you are: avatar, name, handle, rank. */}
        <motion.section
          initial={CARD_INITIAL}
          animate={CARD_ANIMATE}
          transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          className="flex items-center gap-5 py-6"
        >
          <button
            onClick={handleAvatarPick}
            disabled={uploadingAvatar}
            aria-label="Change avatar"
            className="zi-focus relative shrink-0 group rounded-full"
          >
            <Avatar url={profile?.avatar_url} name={profile?.display_name} email={user.email} size={88} />
            <span className="absolute inset-0 rounded-full flex flex-col items-center justify-center gap-1 text-xs font-medium opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity bg-black/60 text-zi-text">
              {uploadingAvatar ? <LoadingGlyphs size={12} gap={2} /> : <><Camera size={18} strokeWidth={1.75} />Upload</>}
            </span>
          </button>
          <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarChange} />

          <div className="min-w-0 flex-1">
            <h1 className="font-display text-3xl leading-tight truncate">{profile?.display_name ?? '—'}</h1>
            <div className="mt-1 font-mono text-sm text-zi-text3 truncate" dir="ltr">@{profile?.username ?? '…'}</div>
            <div className="mt-3 inline-flex items-center gap-2 h-7 px-2.5 rounded-md bg-zi-surface border border-zi-line text-xs text-zi-text2">
              <RankIcon icon={rank.icon} size={14} className="text-zi-gold" />
              {rank.label}
              <span className="font-mono tabular-nums text-zi-text3">{rating}</span>
              {profile?.is_admin && <span className="text-zi-text3">· {t('auth.admin')}</span>}
            </div>
          </div>
        </motion.section>

        {/* Record: four figures, then the win rate. */}
        <section className="rounded-xl bg-zi-surface border border-zi-line mb-5">
          <dl className="grid grid-cols-2 sm:grid-cols-4 divide-zi-line sm:divide-x rtl:sm:divide-x-reverse">
            <Stat label="Rating" value={rating} />
            <Stat label="Wins" value={wins} />
            <Stat label="Losses" value={losses} />
            <Stat label="Draws" value={draws} />
          </dl>
          {totalGames > 0 && (
            <div className="px-5 pb-5">
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="text-zi-text3">Win rate</span>
                <span className="font-mono tabular-nums text-zi-text2">{winRate}% of {totalGames} {totalGames === 1 ? 'game' : 'games'}</span>
              </div>
              <div className="h-1.5 rounded-full overflow-hidden bg-zi-raised2">
                <div className="h-full rounded-full bg-zi-gold" style={{ width: `${winRate}%` }} />
              </div>
            </div>
          )}
        </section>

        {profile?.username && (
          <section className="rounded-xl p-4 mb-5 flex items-center gap-3 bg-zi-surface border border-zi-line">
            <span className="w-9 h-9 rounded-lg bg-zi-raised inline-flex items-center justify-center shrink-0 text-zi-text3">
              <Link2 size={18} strokeWidth={1.75} />
            </span>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium">Share your profile</div>
              <div className="font-mono text-xs text-zi-text3 truncate" dir="ltr" title={`/u/${profile.username}`}>/u/{profile.username}</div>
            </div>
            <button
              onClick={copyShareLink}
              className="zi-focus h-9 px-3 rounded-lg inline-flex items-center gap-2 text-sm font-medium transition-colors bg-zi-raised text-zi-text hover:bg-zi-raised2 shrink-0"
            >
              {shareCopied ? <Check size={16} strokeWidth={1.75} className="text-zi-positive" /> : <Copy size={16} strokeWidth={1.75} />}
              {shareCopied ? 'Copied' : 'Copy'}
            </button>
          </section>
        )}

        <RankCard rating={rating} wins={wins} losses={losses} draws={draws} />
        <AchievementsCard userId={user.id} />
        <FriendsCard friends={friends} />

        <section className="rounded-xl p-5 bg-zi-surface border border-zi-line">
          {(msg || err) && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              role="status"
              className={`text-sm rounded-lg px-3 py-2 mb-5 flex items-center gap-2 bg-zi-raised ${err ? 'text-zi-negative' : 'text-zi-positive'}`}
            >
              {err ? <TriangleAlert size={16} strokeWidth={1.75} className="shrink-0" /> : <CircleCheck size={16} strokeWidth={1.75} className="shrink-0" />}
              {err ?? msg}
            </motion.div>
          )}

          <SectionHeader icon={<PenLine size={16} strokeWidth={1.75} />} title="Edit profile" />
          <div className="flex flex-col gap-4 mb-8">
            <Field label="Username" hint="3–20 letters, digits or underscore">
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value.replace(/\s+/g, ''))}
                maxLength={20}
                className={inputCls}
              />
            </Field>
            <Field label="Display name">
              <input type="text" value={displayName} onChange={e => setDisplayName(e.target.value)} maxLength={50} className={inputCls} />
            </Field>
            <Field label="Bio" hint={`${bio.length}/280`}>
              <textarea
                value={bio}
                onChange={e => setBio(e.target.value)}
                placeholder="A short line about you"
                maxLength={280}
                rows={3}
                className={`${inputCls} h-auto py-2 resize-y`}
              />
            </Field>
            <button
              onClick={saveProfile}
              disabled={savingProfile || !isDirty}
              className="zi-focus self-start h-10 px-5 rounded-lg inline-flex items-center justify-center gap-2 text-sm font-medium min-w-[140px] transition-[background-color,transform] bg-zi-bone text-zi-ink hover:bg-zi-text active:scale-[0.98] disabled:bg-zi-raised disabled:text-zi-text3"
            >
              {savingProfile ? <LoadingGlyphs size={14} gap={2} /> : 'Save profile'}
            </button>
          </div>

          <SectionHeader icon={<KeyRound size={16} strokeWidth={1.75} />} title="Change password" />
          <div className="flex flex-col gap-4">
            <input
              type="password"
              autoComplete="new-password"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              placeholder="New password, 10 characters or more"
              className={inputCls}
            />
            <button
              onClick={changePassword}
              disabled={savingPassword || newPassword.length < 10}
              className="zi-focus self-start h-10 px-5 rounded-lg inline-flex items-center justify-center gap-2 text-sm font-medium min-w-[160px] transition-colors bg-zi-raised text-zi-text hover:bg-zi-raised2 disabled:text-zi-text3 disabled:hover:bg-zi-raised"
            >
              {savingPassword ? <LoadingGlyphs size={14} gap={2} /> : 'Update password'}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}

const inputCls = 'zi-focus h-10 rounded-lg px-3 w-full text-sm bg-zi-raised text-zi-text border border-zi-line placeholder:text-zi-text3 outline-none focus:border-zi-gold';

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="px-5 py-4">
      <dt className="text-xs text-zi-text3">{label}</dt>
      <dd className="mt-1 font-mono text-2xl tabular-nums text-zi-text">{value}</dd>
    </div>
  );
}

function SectionHeader({ icon, title }: { icon: React.ReactNode; title: string }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      <span aria-hidden className="text-zi-text3">{icon}</span>
      <h2 className="text-base font-medium">{title}</h2>
    </div>
  );
}

function FriendsCard({ friends }: { friends: FriendProfile[] | null }) {
  const accepted = friends?.filter(f => f.status === 'accepted') ?? [];
  const pending = friends?.filter(f => f.status === 'pending' && !f.outgoing) ?? [];
  const previewLimit = 6;
  const preview = accepted.slice(0, previewLimit);
  const moreCount = Math.max(0, accepted.length - previewLimit);

  return (
    <section className="rounded-xl p-5 mb-5 bg-zi-surface border border-zi-line">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-baseline gap-3">
          <span className="text-base font-medium">Friends</span>
          <span className="font-mono text-xs text-zi-text3 tabular-nums">{friends === null ? '…' : accepted.length}</span>
          {pending.length > 0 && (
            <span className="text-xs text-zi-gold" title={`${pending.length} incoming friend request${pending.length > 1 ? 's' : ''}`}>
              {pending.length} {pending.length === 1 ? 'request' : 'requests'}
            </span>
          )}
        </div>
        <Link href="/play" className="zi-focus h-8 px-2 rounded-lg inline-flex items-center gap-1 text-xs text-zi-text2 transition-colors hover:bg-zi-raised hover:text-zi-text">
          Open
          <ArrowUpRight size={14} strokeWidth={1.75} className="rtl:-scale-x-100" />
        </Link>
      </div>

      {friends === null ? (
        <div className="flex items-center justify-center py-3"><LoadingGlyphs size={14} gap={3} /></div>
      ) : accepted.length === 0 ? (
        <div className="text-center py-4">
          <div className="text-sm text-zi-text2">No friends yet</div>
          <Link
            href="/play"
            className="zi-focus mt-3 h-9 px-3 rounded-lg inline-flex items-center gap-2 text-sm font-medium transition-colors bg-zi-raised text-zi-text hover:bg-zi-raised2"
          >
            <UserPlus size={16} strokeWidth={1.75} />
            Find someone to play with
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {preview.map(f => (
            <Link key={f.id} href={`/u/${f.username}`} className="zi-focus flex items-center gap-2 rounded-lg p-2 transition-colors bg-zi-raised hover:bg-zi-raised2">
              <Avatar url={f.avatar_url} name={f.display_name} size={32} />
              <div className="flex-1 min-w-0">
                <div className="text-sm font-medium truncate">{f.display_name}</div>
                <div className="text-xs text-zi-text3 truncate">@{f.username}</div>
              </div>
            </Link>
          ))}
          {moreCount > 0 && (
            <Link href="/play" className="zi-focus flex items-center justify-center rounded-lg p-2 text-sm text-zi-text2 border border-dashed border-zi-lineStrong transition-colors hover:bg-zi-raised hover:text-zi-text">
              {moreCount} more
            </Link>
          )}
        </div>
      )}
    </section>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <span className="text-sm text-zi-text2">{label}</span>
        {hint && <span className="text-xs text-zi-text3">{hint}</span>}
      </div>
      {children}
    </label>
  );
}

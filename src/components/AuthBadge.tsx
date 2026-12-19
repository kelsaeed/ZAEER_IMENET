'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useUser } from '@/hooks/useUser';
import { useSettings } from '@/hooks/useSettings';
import LoadingGlyphs from './LoadingGlyphs';
import Avatar from './Avatar';
import { UserRound } from 'lucide-react';

interface Props {
  /** Render position. The page positions us absolutely; we just need the side. */
  side: 'left' | 'right';
  /** Icon or picture only, no name. */
  compact?: boolean;
}

export default function AuthBadge({ side, compact = false }: Props) {
  const { user, profile, signOut, loading } = useUser();
  const { t } = useSettings();
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  // Close the dropdown when clicking outside it.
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

  // While the user state is loading, show the looping emoji animation in
  // the badge slot so the user knows we're working — never render blank.
  if (loading) {
    return (
      <div className="h-10 px-2 inline-flex items-center" aria-label="Loading account">
        <LoadingGlyphs size={12} gap={2} />
      </div>
    );
  }

  // Not signed in — single "Sign in" button.
  if (!user) {
    return (
      <Link
        href="/login"
        className="zi-focus rounded-lg px-3 h-10 inline-flex items-center gap-2 font-medium text-sm transition-colors text-zi-text2 hover:bg-zi-raised hover:text-zi-text"
        aria-label={t('auth.signIn')}
      >
        <UserRound size={18} strokeWidth={1.75} aria-hidden />
        {!compact && <span className="hidden sm:inline">{t('auth.signIn')}</span>}
      </Link>
    );
  }

  // Signed in — avatar/initial + dropdown.
  return (
    <div className="relative" ref={wrapperRef}>
      <button
        onClick={() => setOpen(o => !o)}
        className="zi-focus rounded-lg h-10 px-1.5 inline-flex items-center gap-2 font-medium text-sm transition-colors text-zi-text hover:bg-zi-raised"
      >
        <Avatar url={profile?.avatar_url} name={profile?.display_name} email={user.email} size={28} />
        {!compact && <span className="hidden sm:inline pe-1.5 max-w-[140px] truncate">{profile?.display_name ?? user.email}</span>}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="absolute mt-2 rounded-xl p-1 min-w-[220px] z-40 bg-zi-surface border border-zi-lineStrong text-zi-text shadow-[0_16px_40px_rgba(0,0,0,0.5)]"
            style={{ [side]: 0 } as React.CSSProperties}
          >
            <div className="px-3 py-2 mb-1 border-b border-zi-line">
              <div className="font-medium text-sm truncate">{profile?.display_name}</div>
              <div className="text-xs text-zi-text3 truncate">@{profile?.username}{profile?.is_admin ? ` · ${t('auth.admin')}` : ''}</div>
            </div>
            <Link
              href="/profile"
              onClick={() => setOpen(false)}
              className="block px-3 h-9 leading-9 rounded-lg text-sm text-zi-text2 transition-colors hover:bg-zi-raised hover:text-zi-text"
            >
              {t('auth.profile')}
            </Link>
            <Link
              href="/store"
              onClick={() => setOpen(false)}
              className="block px-3 h-9 leading-9 rounded-lg text-sm text-zi-text2 transition-colors hover:bg-zi-raised hover:text-zi-text"
            >
              {t('app.themeStore')}
            </Link>
            {profile?.is_admin && (
              <Link
                href="/admin/themes"
                onClick={() => setOpen(false)}
                className="block px-3 h-9 leading-9 rounded-lg text-sm text-zi-text2 transition-colors hover:bg-zi-raised hover:text-zi-text"
              >
                {t('admin.themes.openCta')}
              </Link>
            )}
            {profile?.is_admin && (
              <Link
                href="/admin/puzzles"
                onClick={() => setOpen(false)}
                className="block px-3 h-9 leading-9 rounded-lg text-sm text-zi-text2 transition-colors hover:bg-zi-raised hover:text-zi-text"
              >
                {t('admin.puzzles.openCta')}
              </Link>
            )}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                // Fire-and-forget: signOut clears local state synchronously
                // before awaiting Supabase, so the UI flips to "Sign in"
                // immediately even if the network request lags.
                signOut();
              }}
              className="w-full text-start px-3 h-9 rounded-lg text-sm text-zi-text2 transition-colors hover:bg-zi-raised hover:text-zi-text cursor-pointer"
            >
              {t('auth.signOut')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

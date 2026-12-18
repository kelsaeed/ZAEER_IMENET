'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import { useUser } from '@/hooks/useUser';
import LoadingGlyphs from '@/components/LoadingGlyphs';
import { LockKeyhole, TriangleAlert, CircleCheck, ArrowLeft } from 'lucide-react';
import { PieceParade, IconInput } from '@/components/AuthDecor';

const CARD_INITIAL = { opacity: 0, y: 8 };
const CARD_ANIMATE = { opacity: 1, y: 0 };
const CARD_TRANSITION = { duration: 0.3, ease: [0.22, 1, 0.36, 1] as const };

/** Step 2 of the forgot-password flow. The user clicks the magic link in
 *  their email → /auth/callback exchanges the code for a session → they
 *  land here. We just need to call updateUser({ password }) and bounce
 *  them to their profile.
 *
 *  This page intentionally does NOT redirect unauthenticated visitors:
 *  the previous flow targeted /profile, whose login redirect raced the
 *  freshly-set cookie and threw the user back to the sign-in screen. If
 *  the session truly didn't take, we let updateUser fail loudly so the
 *  user gets a useful error rather than a silent kick to login. */
export default function ResetPasswordPage() {
  const router = useRouter();
  const { user, loading: userLoading } = useUser();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  // Some Supabase email templates still hand us a hash-style token
  // (`#access_token=…&refresh_token=…&type=recovery`) instead of the PKCE
  // `?code=…` that /auth/callback consumes. Catch that variant here and
  // promote it into a real session so updateUser works either way.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.location.hash) return;
    const params = new URLSearchParams(window.location.hash.slice(1));
    const access_token = params.get('access_token');
    const refresh_token = params.get('refresh_token');
    if (access_token && refresh_token) {
      const supabase = getSupabaseBrowser();
      void supabase.auth.setSession({ access_token, refresh_token }).then(() => {
        // Strip the sensitive tokens from the URL.
        history.replaceState(null, '', window.location.pathname);
      });
    }
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 10) {
      setError('Password must be at least 10 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords don’t match.');
      return;
    }
    setBusy(true);
    const supabase = getSupabaseBrowser();
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setError(error.message);
      return;
    }
    setDone(true);
    // Send them to their profile so they land somewhere useful.
    setTimeout(() => router.replace('/profile'), 1200);
  }

  if (done) {
    return (
      <main
        className="min-h-screen flex items-center justify-center px-4 bg-zi-bg text-zi-text"
      >
        <motion.div
          initial={CARD_INITIAL}
          animate={CARD_ANIMATE}
          transition={CARD_TRANSITION}
          className="max-w-md w-full rounded-2xl p-7 text-center bg-zi-surface border border-zi-line"
        >
          <CircleCheck size={40} strokeWidth={1.5} className="mx-auto mb-4 text-zi-gold" aria-hidden />
          <h1 className="font-display text-2xl mb-2">
            Password updated
          </h1>
          <p className="text-sm text-zi-text2">Sending you to your profile…</p>
        </motion.div>
      </main>
    );
  }

  return (
    <main
      className="min-h-screen flex items-center justify-center px-4 py-10 bg-zi-bg text-zi-text"
    >
      <motion.div
        initial={CARD_INITIAL}
        animate={CARD_ANIMATE}
        transition={CARD_TRANSITION}
        className="w-full max-w-md rounded-2xl p-7 bg-zi-surface border border-zi-line text-zi-text"
      >
        <PieceParade />

        <h1 className="font-display text-3xl text-center mb-2 text-zi-text">
          Set a new password
        </h1>
        <p className="text-sm text-zi-text2 mb-6 text-center">
          {userLoading ? 'Verifying your link…' : user ? `Signed in as ${user.email}` : 'Pick something at least 10 characters long.'}
        </p>

        <form onSubmit={submit} className="flex flex-col gap-3">
          <IconInput
            icon={<LockKeyhole size={18} strokeWidth={1.75} />}
            type="password"
            required
            autoComplete="new-password"
            placeholder="New password"
            value={password}
            onChange={e => setPassword(e.target.value)}
          />
          <IconInput
            icon={<LockKeyhole size={18} strokeWidth={1.75} />}
            type="password"
            required
            autoComplete="new-password"
            placeholder="Confirm password"
            value={confirm}
            onChange={e => setConfirm(e.target.value)}
          />
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-sm rounded-lg px-3 py-2 flex items-center gap-2"
              style={{ background: 'var(--zi-raised)', color: 'var(--zi-negative)' }}
            >
              <TriangleAlert size={16} strokeWidth={1.75} className="shrink-0" aria-hidden />
              {error}
            </motion.div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="zi-focus mt-1 h-12 rounded-lg font-medium text-[15px] flex items-center justify-center gap-2 transition-[background-color,transform] bg-zi-bone text-zi-ink hover:bg-zi-text active:scale-[0.98] disabled:opacity-70"
          >
            {busy ? <LoadingGlyphs size={20} gap={3} /> : 'Update password'}
          </button>
        </form>

        <div className="text-sm mt-5 text-center">
          <Link
            href="/login"
            className="hover:underline underline-offset-2 font-medium text-zi-text inline-flex items-center gap-1"
          >
            <ArrowLeft size={14} strokeWidth={1.75} aria-hidden className="rtl:-scale-x-100" />
            Back to sign in
          </Link>
        </div>
      </motion.div>
    </main>
  );
}

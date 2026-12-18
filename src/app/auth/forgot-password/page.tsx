'use client';
import { useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { getSupabaseBrowser } from '@/lib/supabase/client';
import { useSettings } from '@/hooks/useSettings';
import LoadingGlyphs from '@/components/LoadingGlyphs';
import { Mail, TriangleAlert, MailCheck, ArrowLeft } from 'lucide-react';
import { PieceParade, IconInput } from '@/components/AuthDecor';

const CARD_INITIAL = { opacity: 0, y: 8 };
const CARD_ANIMATE = { opacity: 1, y: 0 };
const CARD_TRANSITION = { duration: 0.3, ease: [0.22, 1, 0.36, 1] as const };

export default function ForgotPasswordPage() {
  const { t } = useSettings();
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  async function sendResetLink(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const supabase = getSupabaseBrowser();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      // After Supabase verifies the recovery code we drop the user on the
      // dedicated /auth/reset-password page rather than /profile. The
      // profile route bounces unauthenticated visitors to /login, which
      // raced against the freshly-set cookie and made the previous flow
      // dump the user straight back at the sign-in screen.
      redirectTo: `${window.location.origin}/auth/callback?next=/auth/reset-password`,
    });
    setLoading(false);
    if (error) {
      setError(error.message);
      return;
    }
    setSent(true);
  }

  if (sent) {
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
          <MailCheck size={40} strokeWidth={1.5} className="mx-auto mb-4 text-zi-gold" aria-hidden />
          <h1 className="font-display text-2xl mb-2">
            Check your inbox
          </h1>
          <p className="text-sm text-zi-text2 mb-6">
            If an account exists for <span className="font-mono">{email}</span>, you&apos;ll get a
            password-reset link in a moment. The link signs you in straight to your profile
            so you can pick a new password.
          </p>
          <Link
            href="/login"
            className="zi-focus h-10 px-4 inline-flex items-center gap-2 rounded-lg text-sm font-medium bg-zi-bone text-zi-ink hover:bg-zi-text transition-colors"
          >
            <ArrowLeft size={14} strokeWidth={1.75} aria-hidden className="rtl:-scale-x-100" />
            Back to sign in
          </Link>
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
          Reset password
        </h1>
        <p className="text-sm text-zi-text2 mb-6 text-center">
          Tell us your email and we&apos;ll send a one-time link to set a new password.
        </p>

        <form onSubmit={sendResetLink} className="flex flex-col gap-3">
          <IconInput
            icon={<Mail size={18} strokeWidth={1.75} />}
            type="email"
            required
            autoComplete="email"
            placeholder={t('auth.email')}
            value={email}
            onChange={e => setEmail(e.target.value)}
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
            disabled={loading}
            className="zi-focus mt-1 h-12 rounded-lg font-medium text-[15px] flex items-center justify-center gap-2 transition-[background-color,transform] bg-zi-bone text-zi-ink hover:bg-zi-text active:scale-[0.98] disabled:opacity-70"
          >
            {loading ? <LoadingGlyphs size={20} gap={3} /> : 'Send reset link'}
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

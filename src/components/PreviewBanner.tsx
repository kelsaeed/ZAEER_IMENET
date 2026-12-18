'use client';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import { useSettings } from '@/hooks/useSettings';
import { useUser } from '@/hooks/useUser';
import { Eye, X } from 'lucide-react';

/** Floating bar that appears whenever the user is previewing a theme
 *  from the store. Lets them stop the preview (revert to their saved
 *  theme) or equip the previewed theme outright. The actual equip
 *  decision (claim free vs. owned vs. paid) happens on the store page
 *  itself — this banner just routes back there. Mounted once at the
 *  layout level so the preview signal follows the user across pages. */
export default function PreviewBanner() {
  const { previewThemeId, setPreviewThemeId, themeId, setThemeId, t, themes, isRTL } = useSettings();
  const { profile, ownedThemeIds } = useUser();
  const isAdmin = !!profile?.is_admin;

  if (!previewThemeId) return null;
  // Don't show the banner when the preview matches the saved theme —
  // there's nothing to revert to.
  if (previewThemeId === themeId) return null;

  const previewing = themes.find(t => t.id === previewThemeId);
  const previewName = previewing?.name ?? previewThemeId;
  const canEquipDirectly = isAdmin || ownedThemeIds.has(previewThemeId);

  function stop() {
    setPreviewThemeId(null);
  }

  function equipNow() {
    if (!canEquipDirectly) return;
    setThemeId(previewThemeId!);
    setPreviewThemeId(null);
  }

  return (
    <AnimatePresence>
      <motion.div
        key="preview-banner"
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        transition={{ duration: 0.22 }}
        dir={isRTL ? 'rtl' : 'ltr'}
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex items-center gap-2 ps-4 pe-2 py-2 rounded-xl text-sm bg-zi-surface border border-zi-lineStrong text-zi-text shadow-[0_16px_40px_rgba(0,0,0,0.5)]"
        style={{ maxWidth: 'calc(100vw - 24px)' }}
      >
        <Eye size={16} strokeWidth={1.75} aria-hidden className="text-zi-text2 shrink-0" />
        <span className="whitespace-nowrap truncate">
          <span className="text-zi-text2">{t('preview.label')}</span> <span className="font-medium">{previewName}</span>
        </span>
        {canEquipDirectly ? (
          <button
            onClick={equipNow}
            className="zi-focus h-8 inline-flex items-center rounded-lg px-3 text-xs font-medium bg-zi-bone text-zi-ink hover:bg-zi-text transition-colors"
          >
            {t('preview.equip')}
          </button>
        ) : (
          <Link
            href="/store"
            className="zi-focus h-8 inline-flex items-center rounded-lg px-3 text-xs font-medium bg-zi-bone text-zi-ink hover:bg-zi-text transition-colors"
          >
            {t('preview.openStore')}
          </Link>
        )}
        <button
          onClick={stop}
          className="zi-focus w-8 h-8 rounded-lg inline-flex items-center justify-center text-zi-text2 hover:bg-zi-raised transition-colors"
          aria-label={t('preview.stop')}
          title={t('preview.stop')}
        >
          <X size={16} strokeWidth={1.75} aria-hidden />
        </button>
      </motion.div>
    </AnimatePresence>
  );
}

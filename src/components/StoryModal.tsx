'use client';
import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSettings } from '@/hooks/useSettings';
import { SkipForward } from 'lucide-react';

interface Props {
  open: boolean;
  onClose: () => void;
  driveFileId?: string;
}

export default function StoryModal({
  open,
  onClose,
  driveFileId = '1IL-Kor_lWIrD--w3vT4tp9CZxXwYadJU',
}: Props) {
  const { t, isRTL } = useSettings();

  const [shouldPreload, setShouldPreload] = useState(false);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const ric = (window as unknown as { requestIdleCallback?: typeof window.requestIdleCallback })
      .requestIdleCallback;
    let handle: number;
    if (ric) {
      handle = ric(() => setShouldPreload(true), { timeout: 2000 }) as unknown as number;
    } else {
      handle = window.setTimeout(() => setShouldPreload(true), 600);
    }
    return () => {
      const cancel = (window as unknown as { cancelIdleCallback?: (h: number) => void })
        .cancelIdleCallback;
      if (cancel) cancel(handle);
      else window.clearTimeout(handle);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [open]);

  const skipLabel = (() => {
    const v = t('story.skip');
    return v && v !== 'story.skip' ? v : 'Skip Story';
  })();

  const embedSrc = `https://drive.google.com/file/d/${driveFileId}/preview?autoplay=1`;

  return (
    <>
      {shouldPreload && !open && (
        <div
          aria-hidden
          style={{
            position: 'fixed',
            width: 1,
            height: 1,
            opacity: 0,
            pointerEvents: 'none',
            overflow: 'hidden',
            top: -9999,
            left: -9999,
          }}
        >
          <iframe
            src={`https://drive.google.com/file/d/${driveFileId}/preview`}
            title="Story preload"
            tabIndex={-1}
            className="w-full h-full"
            style={{ border: 0 }}
          />
        </div>
      )}

      <AnimatePresence>
        {open && (
          <motion.div
            key="story-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-[100] flex items-center justify-center px-3 py-4 sm:p-6"
            style={{
              background: 'rgba(10,9,8,0.85)',
              minHeight: '100dvh',
            }}
            onClick={onClose}
            dir={isRTL ? 'rtl' : 'ltr'}
          >
            <motion.div
              key="story-card"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="relative flex flex-col items-stretch"
              style={{
                width: 'min(92vw, 80vh, 520px)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="relative rounded-2xl overflow-hidden bg-zi-surface border border-zi-lineStrong shadow-[0_24px_64px_rgba(0,0,0,0.6)]"
                style={{ aspectRatio: '1 / 1', padding: 4 }}
              >
                <div
                  className="relative w-full h-full rounded-xl overflow-hidden"
                  style={{ background: '#000' }}
                >
                  <iframe
                    src={embedSrc}
                    title="Story video"
                    allow="autoplay; encrypted-media; fullscreen"
                    allowFullScreen
                    className="absolute inset-0 w-full h-full"
                    style={{ border: 0, background: '#000' }}
                  />

                  <div
                    aria-hidden
                    className="absolute top-0 left-0 right-0 z-10 pointer-events-none"
                    style={{
                      height: 56,
                      background:
                        'linear-gradient(180deg, #000 0%, rgba(0,0,0,0.85) 60%, rgba(0,0,0,0) 100%)',
                    }}
                  />
                </div>

              </div>

              <div className="mt-3 sm:mt-4 flex justify-center">
                <button
                  type="button"
                  onClick={onClose}
                  className="zi-focus h-11 min-w-[200px] px-6 inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium bg-zi-bone text-zi-ink hover:bg-zi-text active:scale-[0.98] transition-[background-color,transform]"
                >
                  <SkipForward size={16} strokeWidth={1.75} aria-hidden className="rtl:-scale-x-100" />
                  {skipLabel}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
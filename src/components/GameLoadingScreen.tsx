'use client';
import { motion } from 'framer-motion';
import { useSettings } from '@/hooks/useSettings';
import LoadingGlyphs from './LoadingGlyphs';
import { LionMark } from './PieceArt';
import { logoColor } from '@/game/palette';

interface Props {
  /** Optional small line of text under the glyphs, e.g. "Loading lobby". */
  message?: string;
  /** Override the title. Default: the app title. */
  title?: string;
  /** Hide the title and show only the glyphs. */
  compact?: boolean;
}

/** Full-screen splash for route transitions and matchmaking. */
export default function GameLoadingScreen({ message, title, compact }: Props) {
  const { t, theme } = useSettings();
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-5 px-6 bg-zi-bg text-zi-text">
      {!compact && <LionMark size={64} color={logoColor(theme.cellLight)} />}
      {!compact && (
        <motion.h1
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
          className="font-display text-3xl"
        >
          {title ?? t('app.title')}
        </motion.h1>
      )}
      <LoadingGlyphs size={20} gap={6} />
      {message && <p className="text-sm text-zi-text2">{message}</p>}
    </div>
  );
}

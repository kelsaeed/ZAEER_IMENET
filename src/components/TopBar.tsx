'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useSettings } from '@/hooks/useSettings';
import SettingsButton from './SettingsButton';
import NotificationBell from './NotificationBell';
import AuthBadge from './AuthBadge';
import { LionMark } from './PieceArt';
import { logoColor } from '@/game/palette';

/** The one top bar for the home and match screens: the wordmark and an
 *  optional context line (game mode, match code) on the start side;
 *  settings, notifications and the account on the end side. It sits in
 *  the page flow, so nothing it holds can ever cover the board. */
export default function TopBar({
  context,
  actions,
  brandHref = '/',
  className = '',
}: {
  context?: ReactNode;
  /** Screen-specific controls, placed before settings on the end side. */
  actions?: ReactNode;
  /** Where the wordmark links. Pass null in a live match so a stray tap
   *  on the logo can't throw the game away. */
  brandHref?: string | null;
  className?: string;
}) {
  const { t, isRTL, theme } = useSettings();
  const brand = (
    <span className="inline-flex items-center gap-2">
      <LionMark size={28} color={logoColor(theme.cellLight)} />
      <span className="font-display text-lg leading-none text-zi-text whitespace-nowrap">{t('app.title')}</span>
    </span>
  );

  return (
    <header className={`relative z-30 w-full h-14 shrink-0 flex items-center gap-3 px-3 sm:px-4 ${className}`}>
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {brandHref ? (
          <Link href={brandHref} className="zi-focus rounded-md px-1 py-1 -mx-1">{brand}</Link>
        ) : (
          <span className="px-1 -mx-1">{brand}</span>
        )}
        {context && (
          <>
            <span aria-hidden className="h-4 w-px bg-zi-lineStrong shrink-0" />
            <span className="text-sm text-zi-text2 truncate min-w-0">{context}</span>
          </>
        )}
      </div>
      <div className="flex items-center gap-1 shrink-0">
        {actions}
        <SettingsButton variant="inline" />
        <NotificationBell />
        <AuthBadge side={isRTL ? 'left' : 'right'} />
      </div>
    </header>
  );
}

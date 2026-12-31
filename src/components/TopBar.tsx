'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useSettings } from '@/hooks/useSettings';
import SettingsButton from './SettingsButton';
import NotificationBell from './NotificationBell';
import AuthBadge from './AuthBadge';
import { LionMark } from './PieceArt';

/** The logo, the name and an optional context line (game mode, match code). */
export function TopBarBrand({
  brandHref = '/', context, showName = true,
}: {
  /** Where the wordmark links. Pass null in a live match so a stray tap
   *  on the logo can't throw the game away. */
  brandHref?: string | null;
  context?: ReactNode;
  showName?: boolean;
}) {
  const { t, theme } = useSettings();
  const brand = (
    <span className="inline-flex items-center gap-2.5">
      <LionMark size={36} color={theme.logoColor} />
      <span className={showName ? 'font-display text-xl leading-none text-zi-text whitespace-nowrap' : 'sr-only'}>{t('app.title')}</span>
    </span>
  );
  return (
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
  );
}

/** Settings, notifications and the account. */
export function TopBarActions({
  actions, compact = false,
}: {
  /** Screen-specific controls, placed before settings. */
  actions?: ReactNode;
  /** Icons only, for narrow spots. */
  compact?: boolean;
}) {
  const { isRTL } = useSettings();
  return (
    <div className="flex items-center gap-1 shrink-0">
      {actions}
      <SettingsButton variant="inline" />
      <NotificationBell />
      <AuthBadge side={isRTL ? 'left' : 'right'} compact={compact} />
    </div>
  );
}

/** The one top bar: the brand on the start side, the controls on the end
 *  side. It sits in the page flow, so nothing it holds can ever cover the
 *  board. Landscape matches place the two halves over the rails instead
 *  (see BoardLayout). */
export default function TopBar({
  context, actions, brandHref, className = '',
}: {
  context?: ReactNode;
  actions?: ReactNode;
  brandHref?: string | null;
  className?: string;
}) {
  return (
    <header className={`relative z-30 w-full h-14 shrink-0 flex items-center gap-3 px-3 sm:px-4 ${className}`}>
      <TopBarBrand brandHref={brandHref} context={context} />
      <TopBarActions actions={actions} />
    </header>
  );
}

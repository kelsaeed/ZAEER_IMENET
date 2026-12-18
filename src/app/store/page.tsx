'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSettings } from '@/hooks/useSettings';
import { useUser } from '@/hooks/useUser';
import TopBar from '@/components/TopBar';
import { PieceToken } from '@/components/PieceArt';
import { inkOn } from '@/game/themes';
import { ShieldCheck, Ticket, Eye, X, Check, Gift, Percent, Sparkles, Lock } from 'lucide-react';
import {
  listThemeCatalog,
  acquireFreeTheme,
  redeemThemeCode,
  effectivePriceCents,
  isCurrentlyFree,
  type ThemeCatalogRow,
} from '@/lib/supabase/themeStore';

/** Cosmetic theme storefront. Lists every published row from
 *  themes_catalog, lets signed-in users claim free themes (or themes
 *  inside a free_until window / 100%-off discount), gates paid ones
 *  behind a "Coming soon" pill until Stripe is wired up, and lets
 *  anyone redeem a one-time code for free ownership. Admins see
 *  Equip on every card regardless of ownership.
 *
 *  Preview: every card has a "Try it" button that flips the entire
 *  site to that theme via setPreviewThemeId. The PreviewBanner
 *  follows the user across pages until they stop or equip. */
export default function ThemeStorePage() {
  const {
    themeId, setThemeId, isRTL, t, locale,
    previewThemeId, setPreviewThemeId,
  } = useSettings();
  const { user, profile, ownedThemeIds, reloadOwnership } = useUser();
  const isArabic = locale.dir === 'rtl';
  const isAdmin = !!profile?.is_admin;

  const [catalog, setCatalog] = useState<ThemeCatalogRow[] | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [errorId, setErrorId] = useState<string | null>(null);
  const [redeemInput, setRedeemInput] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [redeemMsg, setRedeemMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Re-render every minute so countdown labels (free until / discount
  // ends in) refresh without the user having to reload the page.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let mounted = true;
    void listThemeCatalog().then(rows => {
      if (mounted) setCatalog(rows);
    });
    return () => { mounted = false; };
  }, []);

  async function handleClaim(row: ThemeCatalogRow) {
    if (!user) return;
    setErrorId(null);
    setPendingId(row.id);
    const ok = await acquireFreeTheme(row.id);
    if (!ok) {
      setErrorId(row.id);
      setPendingId(null);
      return;
    }
    await reloadOwnership();
    setThemeId(row.id);
    setPreviewThemeId(null);
    setPendingId(null);
  }

  function handleEquip(row: ThemeCatalogRow) {
    setThemeId(row.id);
    setPreviewThemeId(null);
  }

  function handlePreview(row: ThemeCatalogRow) {
    // Toggle: clicking preview on the same card stops the preview.
    setPreviewThemeId(previewThemeId === row.id ? null : row.id);
  }

  async function handleRedeem() {
    if (!user) {
      setRedeemMsg({ kind: 'err', text: t('store.redeemSignIn') });
      return;
    }
    if (!redeemInput.trim()) return;
    setRedeeming(true);
    setRedeemMsg(null);
    const ok = await redeemThemeCode(redeemInput);
    setRedeeming(false);
    if (!ok) {
      setRedeemMsg({ kind: 'err', text: t('store.redeemError') });
      return;
    }
    setRedeemInput('');
    setRedeemMsg({ kind: 'ok', text: t('store.redeemOk') });
    await reloadOwnership();
  }

  return (
    <main
      dir={isRTL ? 'rtl' : 'ltr'}
      className="min-h-screen w-full bg-zi-bg text-zi-text"
      style={{ minHeight: '100dvh' }}
    >
      <TopBar
        actions={isAdmin ? (
          <Link
            href="/admin/themes"
            className="zi-focus h-9 px-3 hidden sm:inline-flex items-center gap-2 rounded-lg text-sm text-zi-text2 hover:bg-zi-raised hover:text-zi-text transition-colors"
          >
            <ShieldCheck {...ICON16} />
            {t('admin.themes.openCta')}
          </Link>
        ) : null}
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 pb-24 zi-fade-in">
        <div className="flex flex-col lg:flex-row lg:items-end gap-6 mb-8">
          <div className="flex-1">
            <h1 className="font-display text-3xl sm:text-4xl">{t('store.title')}</h1>
            <p className="text-sm text-zi-text2 mt-2">{t('store.subtitle')}</p>
          </div>

          {/* Redeem a code: visible to everyone, useful once signed in
              (the RPC needs auth.uid()). */}
          <div className="lg:w-96">
            <label htmlFor="redeem" className="text-xs text-zi-text3 flex items-center gap-2 mb-2">
              <Ticket size={14} strokeWidth={1.75} aria-hidden />
              {t('store.redeemTitle')}
            </label>
            <div className="flex gap-2">
              <input
                id="redeem"
                value={redeemInput}
                onChange={e => setRedeemInput(e.target.value.toUpperCase())}
                onKeyDown={e => { if (e.key === 'Enter') handleRedeem(); }}
                placeholder={t('store.redeemPlaceholder')}
                className="flex-1 min-w-0 h-10 rounded-lg px-3 text-sm font-mono tracking-[0.08em] bg-zi-surface border border-zi-line text-zi-text placeholder:text-zi-text3 focus:outline-none focus:border-zi-gold"
                maxLength={32}
              />
              <button
                onClick={handleRedeem}
                disabled={redeeming || !redeemInput.trim()}
                className="zi-focus h-10 px-4 rounded-lg text-sm font-medium bg-zi-raised hover:bg-zi-raised2 disabled:opacity-50 transition-colors"
              >
                {redeeming ? t('store.redeemBusy') : t('store.redeemCta')}
              </button>
            </div>
            {redeemMsg && (
              <div className={`text-xs mt-2 ${redeemMsg.kind === 'ok' ? 'text-zi-positive' : 'text-zi-negative'}`}>
                {redeemMsg.text}
              </div>
            )}
          </div>
        </div>

        {!user && (
          <div className="mb-6 rounded-xl px-4 py-3 text-sm flex flex-wrap items-center gap-3 bg-zi-surface border border-zi-line">
            <span className="flex-1 min-w-[12rem] text-zi-text2">{t('store.signInPrompt')}</span>
            <Link href="/login" className={`${BTN} bg-zi-bone text-zi-ink hover:bg-zi-text`}>
              {t('store.signInCta')}
            </Link>
          </div>
        )}

        {catalog === null && (
          <div className="text-center py-12 text-sm text-zi-text3">{t('store.loading')}</div>
        )}

        {catalog !== null && catalog.length === 0 && (
          <div className="rounded-xl p-6 text-center text-sm text-zi-text2 bg-zi-surface border border-zi-line">
            {t('store.empty')}
          </div>
        )}

        {catalog !== null && catalog.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {catalog.map(row => (
              <ThemeCard
                key={row.id}
                row={row}
                now={now}
                isArabic={isArabic}
                isEquipped={themeId === row.id}
                isPreviewing={previewThemeId === row.id}
                isOwned={ownedThemeIds.has(row.id) || isAdmin}
                isAdmin={isAdmin}
                isSignedIn={!!user}
                isPending={pendingId === row.id}
                hasError={errorId === row.id}
                onClaim={() => handleClaim(row)}
                onEquip={() => handleEquip(row)}
                onPreview={() => handlePreview(row)}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

const ICON16 = { size: 16, strokeWidth: 1.75, 'aria-hidden': true } as const;
const BTN =
  'zi-focus h-9 px-3 inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50';

// ─── Card ────────────────────────────────────────────────────────────────

interface CardProps {
  row: ThemeCatalogRow;
  now: Date;
  isArabic: boolean;
  isEquipped: boolean;
  isPreviewing: boolean;
  isOwned: boolean;
  isAdmin: boolean;
  isSignedIn: boolean;
  isPending: boolean;
  hasError: boolean;
  onClaim: () => void;
  onEquip: () => void;
  onPreview: () => void;
}

/** A 7x3 corner of the theme's board: stone cells, the throne, a barrier,
 *  and one token per side, so a card shows the table itself rather than
 *  loose colour swatches. */
function BoardSwatch({ preview }: { preview: ReturnType<typeof useSettings>['theme'] }) {
  const COLS = 7, ROWS = 3;
  return (
    <div
      aria-hidden
      className="grid gap-px p-1 rounded-lg"
      style={{ gridTemplateColumns: `repeat(${COLS}, 1fr)`, background: preview.boardBg, border: `1px solid ${preview.boardBorder}` }}
    >
      {Array.from({ length: ROWS * COLS }, (_, i) => {
        const r = Math.floor(i / COLS), c = i % COLS;
        const throne = r === 1 && c === 3;
        const barrier = r === 1 && (c === 2 || c === 4);
        const bg = throne ? preview.throneBg : barrier ? preview.barrierBg : (r + c) % 2 === 0 ? preview.cellLight : preview.cellDark;
        const token = r === 0 && c === 1 ? 1 : r === 2 && c === 5 ? 2 : 0;
        const fill = token === 1 ? preview.p1Color : preview.p2Color;
        return (
          <div key={i} className="aspect-square rounded-[2px] flex items-center justify-center" style={{ background: bg }}>
            {token > 0 && <PieceToken type="lion" size={26} fill={fill} ink={inkOn(fill)} />}
          </div>
        );
      })}
    </div>
  );
}

function ThemeCard({
  row, now, isArabic, isEquipped, isPreviewing, isOwned, isAdmin, isSignedIn,
  isPending, hasError, onClaim, onEquip, onPreview,
}: CardProps) {
  const { theme: hostTheme, t, resolveThemeById } = useSettings();
  const preview = useMemo(() => resolveThemeById(row.id) ?? hostTheme, [row.id, hostTheme, resolveThemeById]);

  const effective = effectivePriceCents(row, now);
  const isFreeNow = isCurrentlyFree(row, now);
  const isDiscounted = effective < row.price_cents && row.price_cents > 0;
  const isFreeWindow = row.free_until && new Date(row.free_until) > now;

  const displayName = isArabic && row.display_name_ar ? row.display_name_ar : row.display_name;
  const description = isArabic && row.description_ar ? row.description_ar : row.description;

  const priceLabel = isFreeNow
    ? t('store.priceFree')
    : `$${(effective / 100).toFixed(2)}`;

  return (
    <div
      className={`rounded-xl flex flex-col bg-zi-surface border transition-colors ${
        isEquipped || isPreviewing ? 'border-zi-gold' : 'border-zi-line'
      }`}
    >
      <div className="p-4 pb-0">
        <BoardSwatch preview={preview} />
      </div>

      <div className="p-4 flex flex-col gap-3 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-base font-medium truncate">{displayName}</div>
            <div className="text-xs text-zi-text3 mt-1 flex items-center gap-2 flex-wrap">
              {row.is_premium && (
                <span className="inline-flex items-center gap-1 text-zi-gold">
                  <Sparkles size={12} strokeWidth={1.75} aria-hidden />
                  {t('store.premiumPill')}
                </span>
              )}
              {isFreeWindow ? (
                <span className="inline-flex items-center gap-1">
                  <Gift size={12} strokeWidth={1.75} aria-hidden />
                  {t('store.freeUntilLabel')} {formatDate(row.free_until!, isArabic)}
                </span>
              ) : isDiscounted ? (
                <span className="inline-flex items-center gap-1">
                  <Percent size={12} strokeWidth={1.75} aria-hidden />
                  {row.discount_pct}% {t('store.discountLabel')}
                  {row.discount_ends_at && <> · {t('store.endsOnLabel')} {formatDate(row.discount_ends_at, isArabic)}</>}
                </span>
              ) : null}
            </div>
          </div>
          <div className="text-end shrink-0">
            <div className="text-sm font-mono tabular-nums">{priceLabel}</div>
            {isDiscounted && (
              <div className="text-xs font-mono tabular-nums line-through text-zi-text3">
                ${(row.price_cents / 100).toFixed(2)}
              </div>
            )}
          </div>
        </div>

        {description && <p className="text-sm text-zi-text2 flex-1">{description}</p>}

        <div className="flex items-center gap-2 mt-auto pt-1">
          <button
            onClick={onPreview}
            className={`${BTN} ${isPreviewing ? 'bg-zi-raised text-zi-text' : 'text-zi-text2 hover:bg-zi-raised hover:text-zi-text'}`}
          >
            {isPreviewing ? <X {...ICON16} /> : <Eye {...ICON16} />}
            {isPreviewing ? t('store.previewStop') : t('store.previewCta')}
          </button>
          <div className="ms-auto">
            <CardCta
              isFree={isFreeNow}
              isOwned={isOwned}
              isEquipped={isEquipped}
              isAdmin={isAdmin}
              isSignedIn={isSignedIn}
              isPending={isPending}
              onClaim={onClaim}
              onEquip={onEquip}
            />
          </div>
        </div>

        {hasError && <div className="text-xs text-zi-negative">{t('store.claimError')}</div>}
      </div>
    </div>
  );
}

// ─── CTA button ──────────────────────────────────────────────────────────

interface CtaProps {
  isFree: boolean;
  isOwned: boolean;
  isEquipped: boolean;
  isAdmin: boolean;
  isSignedIn: boolean;
  isPending: boolean;
  onClaim: () => void;
  onEquip: () => void;
}

function CardCta({ isFree, isOwned, isEquipped, isAdmin, isSignedIn, isPending, onClaim, onEquip }: CtaProps) {
  const { t } = useSettings();

  if (isOwned && isEquipped) {
    return (
      <span className="h-9 px-3 inline-flex items-center gap-2 text-sm text-zi-gold">
        <Check {...ICON16} />
        {t('store.activePill')}
      </span>
    );
  }

  if (isOwned && !isEquipped) {
    return (
      <button onClick={onEquip} className={`${BTN} bg-zi-bone text-zi-ink hover:bg-zi-text`}>
        {isAdmin && <ShieldCheck {...ICON16} />}
        {t('store.equip')}
      </button>
    );
  }

  if (!isFree) {
    return (
      <span className="h-9 px-3 inline-flex items-center gap-2 text-sm text-zi-text3">
        <Lock size={14} strokeWidth={1.75} aria-hidden />
        {t('store.comingSoon')}
      </span>
    );
  }

  if (!isSignedIn) {
    return (
      <Link href="/login" className={`${BTN} bg-zi-raised hover:bg-zi-raised2`}>
        {t('store.signInToClaim')}
      </Link>
    );
  }

  return (
    <button onClick={onClaim} disabled={isPending} className={`${BTN} bg-zi-bone text-zi-ink hover:bg-zi-text disabled:cursor-wait`}>
      {isPending ? t('store.claiming') : t('store.claimFree')}
    </button>
  );
}

function formatDate(iso: string, isArabic: boolean): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(isArabic ? 'ar' : 'en', { month: 'short', day: 'numeric' });
}

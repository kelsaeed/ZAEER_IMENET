'use client';
import { motion, AnimatePresence } from 'framer-motion';
import { useState, useMemo, useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { Check, Lock, Plus, RotateCcw, Store, X } from 'lucide-react';
import { useSettings, PIECE_SKINS, type PieceSkin } from '@/hooks/useSettings';
import { DEFAULT_BOARD_VIEW, isDefaultView } from '@/game/boardView';
import { CHROME, buildCustomTheme } from '@/game/themes';
import { paletteIssues } from '@/game/palette';
import { useUser } from '@/hooks/useUser';
import { builtInLocale } from '@/game/locales';
import { inkOn } from '@/game/themes';
import type { Theme } from '@/game/themes';
import Switch from './Switch';
import BoardSwatch from './BoardSwatch';
import { PieceToken } from './Pieces';
import { LionMark, PieceToken as PieceTokenArt } from './PieceArt';

interface Props {
  onClose: () => void;
}

type Tab = 'theme' | 'play' | 'language' | 'translations';

const inputCls = 'zi-focus h-9 rounded-lg px-3 text-sm bg-zi-raised text-zi-text border border-zi-line placeholder:text-zi-text3';

export default function SettingsPanel({ onClose }: Props) {
  const {
    themeId, themes, setThemeId,
    customColors, setCustomColor, resetCustomColors,
    locale, locales, setLocaleId, isRTL,
    t, addCustomLocale, removeCustomLocale, isBuiltIn,
    setTranslation, resetTranslation,
    soundEnabled, setSoundEnabled,
    musicEnabled, setMusicEnabled,
    hapticsEnabled, setHapticsEnabled,
    smartTouch, setSmartTouch,
    boardView, setBoardView,
    pieceSkin, setPieceSkin,
    theme, resolveThemeById,
  } = useSettings();
  const customTheme = resolveThemeById('custom')!;
  const customClash = useMemo(
    () => paletteIssues({ ...buildCustomTheme(customColors), validMoveFill: undefined }).length > 0,
    [customColors],
  );
  // Adding languages and editing translations write shared content to
  // Supabase, so only admins see those. Signed-out players skip the theme
  // lock (they can try every palette); admins own everything implicitly.
  const { profile, user, ownedThemeIds } = useUser();
  const isAdmin = !!profile?.is_admin;
  const gateThemes = !!user && !isAdmin;

  const [tab, setTab] = useState<Tab>('theme');
  useEffect(() => {
    if (!isAdmin && tab === 'translations') setTab('theme');
  }, [isAdmin, tab]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Custom-language form. Flags are no longer shown anywhere, but the
  // locale record still carries the field, so new locales store ''.
  const [newId, setNewId] = useState('');
  const [newName, setNewName] = useState('');
  const [newBase, setNewBase] = useState('en');
  const [newDir, setNewDir] = useState<'ltr' | 'rtl'>('ltr');

  // Translation editor
  const [editLocaleId, setEditLocaleId] = useState(locale.id);
  const [search, setSearch] = useState('');
  const editLocale = locales.find(l => l.id === editLocaleId) ?? locale;

  // Keys come from English (canonical source), plus whatever the locale has.
  const allKeys = useMemo(() => {
    const en = builtInLocale('en');
    const set = new Set<string>(en ? Object.keys(en.strings) : []);
    Object.keys(editLocale.strings).forEach(k => set.add(k));
    return Array.from(set).sort();
  }, [editLocale]);

  const filteredKeys = useMemo(() => {
    if (!search.trim()) return allKeys;
    const q = search.toLowerCase();
    return allKeys.filter(k =>
      k.toLowerCase().includes(q) ||
      (editLocale.strings[k] ?? '').toLowerCase().includes(q)
    );
  }, [allKeys, search, editLocale]);

  const tabs: [Tab, string][] = [
    ['theme', t('settings.theme')],
    ['play', t('settings.play')],
    ['language', t('settings.language')],
    ...(isAdmin ? [['translations', t('settings.editTranslations')] as [Tab, string]] : []),
  ];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.15 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-3"
        style={{ background: 'rgba(10,9,8,0.7)' }}
        onClick={onClose}
      >
        <motion.div
          dir={isRTL ? 'rtl' : 'ltr'}
          role="dialog"
          aria-modal="true"
          aria-labelledby="zi-settings-title"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 4 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          onClick={e => e.stopPropagation()}
          className="w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden rounded-2xl bg-zi-surface border border-zi-lineStrong text-zi-text shadow-[0_24px_64px_rgba(0,0,0,0.6)]"
        >
          <div className="flex items-center justify-between ps-5 pe-2 h-14 shrink-0">
            <h2 id="zi-settings-title" className="text-lg font-medium">{t('settings.title')}</h2>
            <button onClick={onClose} aria-label={t('settings.close')} className="zi-icon-btn">
              <X size={18} strokeWidth={1.75} />
            </button>
          </div>

          <div role="tablist" className="flex gap-1 px-5 border-b border-zi-line shrink-0 overflow-x-auto">
            {tabs.map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`zi-focus relative h-10 px-3 text-sm whitespace-nowrap transition-colors ${
                  tab === id ? 'text-zi-text' : 'text-zi-text2 hover:text-zi-text'
                }`}
              >
                {label}
                {tab === id && <span aria-hidden className="absolute inset-x-3 -bottom-px h-0.5 rounded-full bg-zi-gold" />}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-5">
            {tab === 'theme' && (
              <div className="flex flex-col gap-5">
                <Group title={t('settings.pieceGroup')}>
                  <div role="radiogroup" aria-label={t('settings.pieceGroup')} className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2">
                    {PIECE_SKINS.map(skin => (
                      <SkinCard
                        key={skin}
                        skin={skin}
                        name={t(`settings.skin.${skin}`)}
                        hint={t(`settings.skin.${skin}Hint`)}
                        active={pieceSkin === skin}
                        p1={theme.p1Color}
                        p2={theme.p2Color}
                        onPick={() => setPieceSkin(skin)}
                      />
                    ))}
                  </div>
                </Group>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {themes.map(th => {
                    const locked = gateThemes && !ownedThemeIds.has(th.id);
                    const card = <ThemeCard theme={th} active={themeId === th.id} locked={locked} />;
                    // A locked card routes to the store; closing first keeps
                    // the modal from sitting over /store on back-navigation.
                    return locked ? (
                      <Link key={th.id} href="/store" onClick={onClose} className="zi-focus rounded-xl">{card}</Link>
                    ) : (
                      <button key={th.id} onClick={() => setThemeId(th.id)} className="zi-focus rounded-xl text-start">{card}</button>
                    );
                  })}

                  {/* Custom theme: never locked, colours live in localStorage. */}
                  <button onClick={() => setThemeId('custom')} className="zi-focus rounded-xl text-start">
                    <ThemeCard
                      name={t('settings.customTheme')}
                      cells={[customColors.cellLight, customColors.cellDark, customColors.throne, customColors.bg]}
                      p1={customColors.p1}
                      p2={customColors.p2}
                      active={themeId === 'custom'}
                    />
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/store"
                    onClick={onClose}
                    className="zi-focus h-9 px-3 rounded-lg inline-flex items-center gap-2 text-sm font-medium transition-colors bg-zi-raised text-zi-text hover:bg-zi-raised2"
                  >
                    <Store size={16} strokeWidth={1.75} className="text-zi-text3" />
                    {t('settings.openStore')}
                  </Link>
                  {gateThemes && themes.some(th => !ownedThemeIds.has(th.id)) && (
                    <span className="text-xs text-zi-text3">{t('settings.lockedNotice')}</span>
                  )}
                </div>

                {themeId === 'custom' && (
                  <Group
                    title={t('settings.customizeColors')}
                    action={
                      <button
                        onClick={resetCustomColors}
                        className="zi-focus h-8 px-2 rounded-lg inline-flex items-center gap-1.5 text-xs text-zi-text2 transition-colors hover:bg-zi-raised hover:text-zi-text"
                      >
                        <RotateCcw size={14} strokeWidth={1.75} />
                        {t('settings.resetCustom')}
                      </button>
                    }
                  >
                    <div className="grid sm:grid-cols-2 gap-3 p-3">
                      {/* The panel covers the board, so the colours show here as you pick them. */}
                      <div className="flex flex-col gap-3 self-center" data-testid="custom-preview">
                        <span className="flex items-center justify-center gap-2">
                          <LionMark size={28} color={customTheme.logoColor} />
                          <span className="font-display text-lg leading-none">{t('app.title')}</span>
                        </span>
                        <BoardSwatch theme={customTheme} layout="table" pieceSize={30} />
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-1 gap-2">
                        {([
                          ['bg', t('settings.customBg')],
                          ['cellLight', t('settings.customCellLight')],
                          ['cellDark', t('settings.customCellDark')],
                          ['throne', t('settings.customThrone')],
                          ['p1', t('settings.customP1')],
                          ['p2', t('settings.customP2')],
                        ] as const).map(([key, label]) => (
                          <label key={key} className="flex items-center gap-3 rounded-lg p-2 bg-zi-raised">
                            <input
                              type="color"
                              value={customColors[key]}
                              onChange={e => setCustomColor(key, e.target.value)}
                              className="rounded-md cursor-pointer shrink-0"
                              style={{ width: 32, height: 32, padding: 0, border: 'none', background: 'transparent' }}
                            />
                            <span className="flex-1 min-w-0">
                              <span className="text-xs text-zi-text2 block truncate">{label}</span>
                              <input
                                type="text"
                                value={customColors[key]}
                                onChange={e => setCustomColor(key, e.target.value)}
                                dir="ltr"
                                className="w-full font-mono text-xs bg-transparent text-zi-text outline-none rtl:text-right"
                              />
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                    {customClash && (
                      <p className="px-4 pb-3 -mt-1 text-xs text-zi-text2">{t('settings.customClash')}</p>
                    )}
                  </Group>
                )}
              </div>
            )}

            {tab === 'play' && (
              <div className="flex flex-col gap-5">
                <Group title={t('settings.boardGroup')}>
                  <ToggleRow label={t('settings.smartTouch')} hint={t('settings.smartTouchHint')} checked={smartTouch} onChange={setSmartTouch} />
                  <div className="flex items-center gap-4 px-4 py-3">
                    <span className="flex-1 min-w-0">
                      <span className="text-sm text-zi-text block">{t('settings.boardView')}</span>
                      <span className="text-xs leading-5 text-zi-text3 block mt-0.5">{t('settings.boardViewHint')}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setBoardView(DEFAULT_BOARD_VIEW)}
                      disabled={isDefaultView(boardView)}
                      className="zi-focus inline-flex items-center gap-1.5 h-8 px-3 rounded-lg bg-zi-raised text-sm text-zi-text border border-zi-line disabled:opacity-40"
                    >
                      <RotateCcw size={14} strokeWidth={1.9} aria-hidden />
                      {t('settings.boardViewReset')}
                    </button>
                  </div>
                </Group>
                <Group title={t('settings.audio')}>
                  <ToggleRow label={t('settings.soundEffects')} checked={soundEnabled} onChange={setSoundEnabled} />
                  <ToggleRow label={t('settings.backgroundMusic')} hint={t('settings.musicHint')} checked={musicEnabled} onChange={setMusicEnabled} />
                  <ToggleRow label={t('settings.haptics')} hint={t('settings.hapticsHint')} checked={hapticsEnabled} onChange={setHapticsEnabled} />
                </Group>
              </div>
            )}

            {tab === 'language' && (
              <div className="flex flex-col gap-5">
                <div>
                  <div className="text-xs text-zi-text3 mb-2">{t('settings.activeLanguage')}</div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {locales.map(l => {
                      const active = locale.id === l.id;
                      return (
                        <div
                          key={l.id}
                          className={`relative flex items-center rounded-xl border transition-colors ${
                            active ? 'bg-zi-raised border-zi-lineStrong' : 'border-zi-line hover:bg-zi-raised'
                          }`}
                        >
                          <button
                            onClick={() => setLocaleId(l.id)}
                            aria-pressed={active}
                            className="zi-focus flex-1 min-w-0 h-12 px-3 rounded-xl flex items-center gap-3 text-start"
                          >
                            <span className="font-mono text-[11px] uppercase w-7 text-zi-text3 shrink-0">{l.id.slice(0, 3)}</span>
                            <span className="text-sm flex-1 truncate">{l.name}</span>
                            {active && <Check size={16} strokeWidth={1.75} className="text-zi-gold shrink-0" />}
                          </button>
                          {/* Custom locales are shared by every player, so
                              only admins can delete them. */}
                          {!isBuiltIn(l.id) && isAdmin && (
                            <button
                              onClick={() => removeCustomLocale(l.id)}
                              aria-label={`${t('settings.remove')} ${l.name}`}
                              title={t('settings.remove')}
                              className="zi-icon-btn w-8 h-8 me-1"
                            >
                              <X size={14} strokeWidth={1.75} />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {isAdmin && (
                  <Group title={t('settings.addLanguage')}>
                    <div className="grid grid-cols-2 gap-2 p-3">
                      <input placeholder={t('settings.langName')} value={newName} onChange={e => setNewName(e.target.value)} className={`${inputCls} col-span-2`} />
                      <input placeholder={t('settings.langId')} value={newId} onChange={e => setNewId(e.target.value.replace(/\s+/g, '').toLowerCase())} className={inputCls} />
                      <select value={newDir} onChange={e => setNewDir(e.target.value as 'ltr' | 'rtl')} className={inputCls} aria-label={t('settings.langDir')}>
                        <option value="ltr">LTR</option>
                        <option value="rtl">RTL</option>
                      </select>
                      <select value={newBase} onChange={e => setNewBase(e.target.value)} className={`${inputCls} col-span-2`}>
                        <option value="en">{t('settings.langBase')}: English</option>
                        <option value="ar">{t('settings.langBase')}: العربية</option>
                      </select>
                      <button
                        onClick={() => {
                          if (!newId || !newName) return;
                          addCustomLocale(newId, newName, '', newBase, newDir);
                          setNewId(''); setNewName('');
                        }}
                        className="zi-focus col-span-2 h-9 rounded-lg inline-flex items-center justify-center gap-2 text-sm font-medium transition-colors bg-zi-bone text-zi-ink hover:bg-zi-text"
                      >
                        <Plus size={16} strokeWidth={2} />
                        {t('settings.add')}
                      </button>
                    </div>
                  </Group>
                )}
              </div>
            )}

            {tab === 'translations' && isAdmin && (
              <div className="flex flex-col gap-3">
                <div className="flex gap-2 items-center flex-wrap">
                  <select value={editLocaleId} onChange={e => setEditLocaleId(e.target.value)} className={inputCls}>
                    {locales.map(l => (
                      <option key={l.id} value={l.id}>{l.name} ({l.id})</option>
                    ))}
                  </select>
                  <input placeholder={t('settings.searchKeys')} value={search} onChange={e => setSearch(e.target.value)} className={`${inputCls} flex-1 min-w-[150px]`} />
                </div>
                {isBuiltIn(editLocaleId) && (
                  <div className="text-xs text-zi-text3">{t('settings.builtInNotice')}</div>
                )}
                <div className="flex flex-col gap-2">
                  {filteredKeys.map(key => {
                    const en = builtInLocale('en')?.strings[key] ?? '';
                    return (
                      <div key={key} className="rounded-xl p-3 bg-zi-bg border border-zi-line">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <code className="font-mono text-xs text-zi-text2 truncate">{key}</code>
                          <button
                            onClick={() => resetTranslation(editLocaleId, key)}
                            className="zi-focus h-7 px-2 rounded-md inline-flex items-center gap-1 text-xs text-zi-text3 transition-colors hover:bg-zi-raised hover:text-zi-text"
                          >
                            <RotateCcw size={12} strokeWidth={1.75} />
                            {t('settings.resetKey')}
                          </button>
                        </div>
                        <div className="text-xs text-zi-text3 mb-2">EN: {en}</div>
                        <input
                          type="text"
                          value={t(key)}
                          onChange={e => setTranslation(editLocaleId, key, e.target.value)}
                          className={`${inputCls} w-full`}
                          dir="auto"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

// ─── Pieces ──────────────────────────────────────────────────────────────

/** A titled block of rows on a slightly deeper surface. */
function Group({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section>
      <div className="flex items-center justify-between mb-2 min-h-8">
        <h3 className="text-xs text-zi-text3">{title}</h3>
        {action}
      </div>
      <div className="rounded-xl bg-zi-bg border border-zi-line divide-y divide-zi-line overflow-hidden">{children}</div>
    </section>
  );
}

/** A theme as a little piece of its board: four cells, then both sides'
 *  tokens. Pass a Theme, or the custom colours directly. */
function ThemeCard({
  theme, name, cells, p1, p2, active, locked = false,
}: {
  theme?: Theme;
  name?: string;
  cells?: [string, string, string, string];
  p1?: string;
  p2?: string;
  active: boolean;
  locked?: boolean;
}) {
  const sw = cells ?? [theme!.cellLight, theme!.cellDark, theme!.throneBg, theme!.barrierBg];
  const c1 = p1 ?? theme!.p1Color;
  const c2 = p2 ?? theme!.p2Color;
  return (
    <span
      className={`flex items-center gap-3 p-3 rounded-xl border transition-colors ${
        active ? 'bg-zi-raised border-zi-gold' : 'bg-zi-bg border-zi-line hover:bg-zi-raised'
      }`}
      style={{ opacity: locked ? 0.7 : 1 }}
    >
      <span className="grid grid-cols-2 w-9 h-9 rounded-md overflow-hidden shrink-0" aria-hidden>
        {sw.map((c, i) => <span key={i} style={{ background: c }} />)}
      </span>
      <span className="flex-1 min-w-0 text-sm font-medium truncate">{name ?? theme!.name}</span>
      <span className="flex items-center -space-x-1 shrink-0 rtl:space-x-reverse" aria-hidden>
        <PieceToken type="lion" size={22} fill={c1} ink={inkOn(c1)} />
        <PieceToken type="lion" size={22} fill={c2} ink={inkOn(c2)} />
      </span>
      {locked
        ? <Lock size={14} strokeWidth={1.75} className="text-zi-text3 shrink-0" aria-label="Locked" />
        : active && <Check size={16} strokeWidth={1.75} className="text-zi-gold shrink-0" />}
    </span>
  );
}

/** A piece style, shown as three of its animals in both players' colours. */
function SkinCard({
  skin, name, hint, active, p1, p2, onPick,
}: { skin: PieceSkin; name: string; hint: string; active: boolean; p1: string; p2: string; onPick: () => void }) {
  const sample = [
    { type: 'lion' as const, fill: p1 },
    { type: 'elephant' as const, fill: p2 },
    { type: 'butterfly' as const, fill: p1 },
  ];
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onPick}
      className={`zi-focus flex flex-col gap-2 p-3 rounded-xl border text-start transition-colors ${
        active ? 'bg-zi-raised border-zi-gold' : 'bg-zi-surface border-zi-line hover:bg-zi-raised'
      }`}
    >
      <span className="flex items-center justify-center gap-2 h-14 rounded-lg" style={{ background: CHROME.raised2 }} aria-hidden>
        {sample.map(s => (
          <PieceTokenArt key={s.type} skin={skin} type={s.type} size={40} fill={s.fill} ink={inkOn(s.fill)} />
        ))}
      </span>
      <span className="flex items-center gap-2">
        <span className="flex-1 text-sm font-medium text-zi-text">{name}</span>
        {active && <Check size={16} strokeWidth={1.75} className="text-zi-gold shrink-0" aria-hidden />}
      </span>
      <span className="text-xs leading-5 text-zi-text3">{hint}</span>
    </button>
  );
}

function ToggleRow({
  label, hint, checked, onChange,
}: { label: string; hint?: string; checked: boolean; onChange: (next: boolean) => void }) {
  return (
    <label className="flex items-center gap-4 px-4 py-3 cursor-pointer">
      <span className="flex-1 min-w-0">
        <span className="text-sm text-zi-text block">{label}</span>
        {hint && <span className="text-xs leading-5 text-zi-text3 block mt-0.5">{hint}</span>}
      </span>
      <Switch checked={checked} onChange={onChange} label={label} />
    </label>
  );
}

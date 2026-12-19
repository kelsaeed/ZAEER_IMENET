'use client';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Check, ChevronLeft, ChevronRight, ChevronsLeft, Compass, HeartCrack, Home, Hourglass,
  Flag, Lock, MousePointerClick, Repeat2, RotateCcw, Shield,
} from 'lucide-react';
import type { GameState, Orientation, PieceType, Player } from '@/game/types';
import { squareLabel } from '@/game/constants';
import { lastMove, type LastMove } from '@/game/lastMove';
import { useSettings } from '@/hooks/useSettings';
import { usePlayerThemes } from '@/hooks/usePlayerThemes';
import { inkOn } from '@/game/themes';
import { format } from '@/game/locales';
import { formatClockMmSs } from '@/game/timeControl';
import { PieceGlyph, PieceToken } from './Pieces';

// The in-game sidebar. One column of quiet stone panels: who is to move
// (with clocks and what each side has left), the piece in hand and what it
// can do, the last move, replay, the life cycle, and the way out.
// Colour lives on the board; here only the active player and the selected
// piece carry it.

interface Props {
  state: GameState;
  reviewing: boolean;
  historyIndex: number | null;
  historyLength: number;
  onMainMenu: () => void;
  onRestartMatch: () => void;
  onRotateTo: (orientation: Orientation) => void;
  onEndTurn: () => void;
  onSwitchToShieldedPiece: () => void;
  onSwitchToShieldingButterfly: () => void;
  onHistoryBack: () => void;
  onHistoryForward: () => void;
  onHistoryToLive: () => void;
  onHistoryJumpTo: (index: number) => void;
  /** Display names. Online passes both players; offline vs AI passes the
   *  bot's name as p2Name. Unset names fall back to "Player N". */
  p1Name?: string;
  p2Name?: string;
  /** The local viewer's slot, so the headline can read "Your turn". */
  viewerPlayer?: Player | null;
  /** The bot is computing its move: the active row says so. */
  thinking?: boolean;
  /** Footer labels. Online uses "Lobby" and a resign action in place of a
   *  restart; 'none' hides the second button (spectators, finished games). */
  exitLabel?: string;
  restartKind?: 'restart' | 'resign' | 'none';
  /** Which half to draw. Wide screens split the HUD into two rails either
   *  side of the board: 'match' (players, clocks, life cycle, exit) and
   *  'play' (the piece in hand, last move, replay). 'all' is one column. */
  part?: 'all' | 'match' | 'play';
  /** Width in px of the rail it fills (from useGameLayout); unset when stacked. */
  width?: number;
  /** Put the piece in hand at the top of the column (short screens). */
  pieceFirst?: boolean;
}

/** Life-cycle order: each animal takes the next one. */
const CYCLE: PieceType[] = ['monkey', 'bat', 'butterfly', 'ant', 'elephant', 'lion'];
const ARROW_FLIP = 'rtl:-scale-x-100';

/** "Elephant A14 to P14", with the piece in its player's colour and, below,
 *  what it took or hit. */
function MoveLine({ move, won, big }: { move: LastMove; won: string; big: boolean }) {
  const { t } = useSettings();
  const themes = usePlayerThemes();
  const fill = move.player === 1 ? themes.p1.p1Color : themes.p2.p2Color;
  const piece = t(`piece.${move.type}`);
  const square = (p: { row: number; col: number }) => squareLabel(p.row, p.col);
  // The middle square: an ant stands on three.
  const at = square(move.to[move.to.length >> 1]);
  const line = move.path
    ? format(t('move.went'), { piece, from: square(move.path.from), to: square(move.path.to) })
    : format(t(move.from.length ? 'move.turned' : 'move.stayed'), { piece, at });
  return (
    <div className="flex items-center gap-3" data-last-move-text>
      <PieceToken type={move.type} size={big ? 36 : 28} fill={fill} ink={inkOn(fill)} />
      <div className="min-w-0 leading-5">
        <div className="text-zi-text">{line}</div>
        {move.did.map((d, i) => (
          <div key={i} className="text-sm text-zi-text2">{format(t(`move.${d.what}`), { name: t(`piece.${d.type}`) })}</div>
        ))}
        {won && <div className="text-sm text-zi-text2">{won}</div>}
      </div>
    </div>
  );
}

export default function GameHUD({
  state, reviewing, historyIndex, historyLength,
  onMainMenu, onRestartMatch, onRotateTo, onEndTurn,
  onSwitchToShieldedPiece, onSwitchToShieldingButterfly,
  onHistoryBack, onHistoryForward, onHistoryToLive, onHistoryJumpTo,
  p1Name, p2Name, viewerPlayer, thinking = false, exitLabel, restartKind = 'restart', part = 'all', width, pieceFirst = false,
}: Props) {
  const { t } = useSettings();
  const { pieces, currentPlayer, selectedPieceId, turn, lastAction } = state;
  // Wide rails (split, or one rail past 380px) sit beside a big board: larger
  // type and tokens so they read at the same distance as the board.
  const big = part !== 'all' || (width ?? 0) >= 380;

  const nameOf = (p: Player) => (p === 1 ? p1Name : p2Name) ?? t(p === 1 ? 'hud.clockP1' : 'hud.clockP2');
  const headline =
    viewerPlayer != null && viewerPlayer === currentPlayer
      ? t('hud.yourTurn')
      : (currentPlayer === 1 ? p1Name : p2Name)
        ? format(t('hud.playerTurnNamed'), { name: nameOf(currentPlayer) })
        : format(t('hud.playerTurn'), { n: currentPlayer });

  // One pass over the pieces for both sides' totals and per-type counts.
  const counts: Record<Player, { total: number; byType: Partial<Record<PieceType, number>> }> = {
    1: { total: 0, byType: {} },
    2: { total: 0, byType: {} },
  };
  for (const p of pieces) {
    counts[p.player].total += 1;
    counts[p.player].byType[p.type] = (counts[p.player].byType[p.type] ?? 0) + 1;
  }

  const selected = selectedPieceId ? pieces.find(p => p.id === selectedPieceId) ?? null : null;

  const { history } = state;
  const move = useMemo(() => lastMove({ history, pieces }), [history, pieces]);
  // Before anyone has moved there is only a message, and the opening
  // 'Player 1 to move' line only repeats the headline.
  const message = !lastAction?.key || ['action.gameReady', 'action.player1Turn', 'action.moved'].includes(lastAction.key)
    ? ''
    : format(t(lastAction.key), lastAction.vars ?? {});
  const ended = state.phase === 'won' && !reviewing && /^action\.(lionWins|timeout)/.test(lastAction?.key ?? '');

  const turnPanel = (
      <Panel tourId="turn">
        <div className="flex items-baseline justify-between gap-3 px-4 pt-3 pb-2">
          <h2 className={`${big ? 'text-base' : 'text-[15px]'} font-medium leading-6 truncate`}>{headline}</h2>
          <span className="font-mono text-xs text-zi-text3 tabular-nums shrink-0">
            {format(t('hud.turnCounter'), { n: turn })}
          </span>
        </div>
        <div className="flex flex-col pb-2">
          {([1, 2] as const).map(p => (
            <PlayerRow
              key={p}
              player={p}
              name={nameOf(p)}
              active={state.phase === 'playing' && currentPlayer === p}
              thinking={thinking && currentPlayer === p}
              total={counts[p].total}
              byType={counts[p].byType}
              state={state}
              big={big}
            />
          ))}
        </div>
      </Panel>
  );
  const selectedPanel = (
    <>
      {selected && (
        <SelectedPanel
          state={state}
          selectedId={selected.id}
          onRotateTo={onRotateTo}
          onEndTurn={onEndTurn}
          onSwitchToShieldedPiece={onSwitchToShieldedPiece}
          onSwitchToShieldingButterfly={onSwitchToShieldingButterfly}
          big={big}
        />
      )}
    </>
  );
  const lastPanel = (
    <>
      {(move || message) && (
        <Panel>
          <div className="px-4 py-3">
            <div className="text-xs text-zi-text3 mb-1">{t('hud.lastMove')}</div>
            {move ? <MoveLine move={move} won={ended ? message : ''} big={big} />
              : <div className="text-zi-text2 leading-5">{message}</div>}
          </div>
        </Panel>
      )}
    </>
  );
  const historyPanel = (
    <>
      {historyLength > 1 && (
        <Panel tourId="history">
          <div className="px-4 py-3 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-zi-text3">{t('hud.review')}</span>
              <span className="font-mono text-xs text-zi-text2 tabular-nums">
                {(historyIndex ?? historyLength - 1) + 1} / {historyLength}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <IconButton label={t('hud.reviewStart')} disabled={historyIndex === 0} onClick={() => onHistoryJumpTo(0)}>
                <ChevronsLeft size={16} strokeWidth={1.75} className={ARROW_FLIP} />
              </IconButton>
              <IconButton label={t('hud.reviewBack')} disabled={historyIndex === 0} onClick={onHistoryBack}>
                <ChevronLeft size={16} strokeWidth={1.75} className={ARROW_FLIP} />
              </IconButton>
              <IconButton label={t('hud.reviewForward')} disabled={!reviewing} onClick={onHistoryForward}>
                <ChevronRight size={16} strokeWidth={1.75} className={ARROW_FLIP} />
              </IconButton>
              <button
                type="button"
                onClick={onHistoryToLive}
                disabled={!reviewing}
                className="ms-auto h-8 px-3 rounded-lg inline-flex items-center gap-2 text-xs font-medium transition-colors bg-zi-raised hover:bg-zi-raised2 text-zi-text disabled:bg-transparent disabled:text-zi-text3"
              >
                <span
                  aria-hidden
                  className="w-1.5 h-1.5 rounded-full"
                  style={{ background: reviewing ? 'var(--zi-text-3)' : 'var(--zi-positive)' }}
                />
                {t('hud.reviewLive')}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={historyLength - 1}
              value={historyIndex ?? historyLength - 1}
              onChange={e => onHistoryJumpTo(Number(e.target.value))}
              className="zi-range w-full"
              aria-label={t('hud.reviewSlider')}
              title={t('hud.reviewSlider')}
            />
          </div>
        </Panel>
      )}
    </>
  );
  const cyclePanel = (
      <Panel tourId="killcycle">
        <div className="px-4 py-3">
          <div className="text-xs text-zi-text3 mb-2">{t('hud.killCycle')}</div>
          <div className="flex items-center justify-between text-zi-text2" dir="ltr">
            {CYCLE.map((type, i) => (
              <span key={type} className="flex items-center">
                <PieceGlyph type={type} size={big ? 24 : 20} title={t(`piece.${type}`)} cut="var(--zi-surface)" />
                {i < CYCLE.length - 1 && <ChevronRight size={12} strokeWidth={1.75} className="text-zi-text3 ms-1" aria-hidden />}
              </span>
            ))}
          </div>
          <p className="mt-2 text-xs leading-5 text-zi-text3">
            {t('hud.killCycleAll')}. {t('hud.killCycleNote')}
          </p>
        </div>
      </Panel>
  );
  const actions = (
      <div className={`grid gap-2 ${restartKind === 'none' ? 'grid-cols-1' : 'grid-cols-2'}`}>
        <ActionButton onClick={onMainMenu} icon={<Home size={16} strokeWidth={1.75} />}>
          {exitLabel ?? t('hud.mainMenu')}
        </ActionButton>
        {restartKind !== 'none' && (
          <ActionButton
            onClick={onRestartMatch}
            icon={restartKind === 'resign' ? <Flag size={16} strokeWidth={1.75} /> : <RotateCcw size={16} strokeWidth={1.75} />}
          >
            {t(restartKind === 'resign' ? 'hud.resign' : 'hud.restartMatch')}
          </ActionButton>
        )}
      </div>
  );
  // An empty right rail at the start of a turn would leave a hole beside
  // the board, so it says what to do instead.
  const pickHint = !selected && state.phase === 'playing' && !reviewing ? (
    <Panel>
      <div className="px-4 py-4 flex items-center gap-3 text-zi-text2">
        <MousePointerClick size={18} strokeWidth={1.75} aria-hidden className="text-zi-text3 shrink-0" />
        <span className="leading-5">{t('hud.pickPiece')}</span>
      </div>
    </Panel>
  ) : null;

  const cls = `zi-hud flex flex-col gap-3 w-full max-w-md mx-auto lg:mx-0 lg:max-w-none min-w-0 shrink-0 pb-safe text-zi-text ${big ? 'text-sm' : 'text-sm lg:text-[13px]'}`;

  const railStyle = width ? { width: '100%', minWidth: 0, maxWidth: 'none' } : undefined;

  if (part === 'match') {
    return (
      <aside className={`${cls} zi-rail`} style={railStyle}>
        {turnPanel}
        {cyclePanel}
        {actions}
      </aside>
    );
  }
  if (part === 'play') {
    return (
      <aside className={`${cls} zi-rail`} style={railStyle}>
        {selected ? selectedPanel : pickHint}
        {lastPanel}
        {historyPanel}
      </aside>
    );
  }

  // One column: the way out sits right under the players so it never
  // falls below the fold on a laptop.
  return (
    <aside className={cls} style={railStyle}>
      {pieceFirst && selectedPanel}
      {turnPanel}
      {actions}
      {!pieceFirst && selectedPanel}
      {lastPanel}
      {historyPanel}
      {cyclePanel}
    </aside>
  );
}

// ─── Pieces ──────────────────────────────────────────────────────────────

function Panel({ children, tourId }: { children: ReactNode; tourId?: string }) {
  return (
    <section data-tour-id={tourId} className="rounded-xl bg-zi-surface border border-zi-line">
      {children}
    </section>
  );
}

function IconButton({
  label, disabled, onClick, children,
}: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="w-8 h-8 rounded-lg inline-flex items-center justify-center transition-colors text-zi-text2 hover:bg-zi-raised hover:text-zi-text disabled:opacity-35 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

function ActionButton({ onClick, icon, children }: { onClick: () => void; icon: ReactNode; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-10 px-3 rounded-lg inline-flex items-center justify-center gap-2 text-[13px] font-medium transition-[background-color,transform] bg-zi-surface border border-zi-line text-zi-text2 hover:bg-zi-raised hover:text-zi-text active:scale-[0.98] min-w-0"
    >
      <span className="shrink-0 text-zi-text3">{icon}</span>
      <span className="truncate">{children}</span>
    </button>
  );
}

/** One side of the table: a lion token in the player's colour, their name,
 *  what is going on with them, their clock, and what they have left. */
function PlayerRow({
  player, name, active, thinking, total, byType, state, big = false,
}: {
  big?: boolean;
  player: Player;
  name: string;
  active: boolean;
  thinking: boolean;
  total: number;
  byType: Partial<Record<PieceType, number>>;
  state: GameState;
}) {
  const { t } = useSettings();
  const themes = usePlayerThemes();
  const fill = player === 1 ? themes.p1.p1Color : themes.p2.p2Color;
  const status = thinking ? t('hud.thinking') : active ? t('hud.toMove') : format(t('hud.piecesLeft'), { n: total });
  const hasClock = state.timeControl?.kind === 'clock' && !!state.clocks;

  return (
    <div
      className="relative mx-2 px-2 py-2 rounded-lg transition-colors"
      style={{ background: active ? 'var(--zi-raised)' : 'transparent' }}
    >
      {active && (
        <span aria-hidden className="absolute inset-y-2 start-0 w-0.5 rounded-full bg-zi-gold" />
      )}
      <div className="flex items-center gap-3 ps-1">
        <PieceToken type="lion" size={big ? 36 : 28} fill={fill} ink={inkOn(fill)} />
        <div className="min-w-0 flex-1">
          <div className={`font-medium truncate leading-5 ${big ? 'text-[15px]' : ''}`}>{name}</div>
          <div className={`${big ? 'text-[13px] leading-5' : 'text-xs leading-4'} truncate ${active ? 'text-zi-gold' : 'text-zi-text3'}`}>{status}</div>
        </div>
        {hasClock && <Clock player={player} state={state} big={big} />}
      </div>
      <div className={`flex items-center mt-2 ps-1 text-zi-text3 ${big ? 'justify-between pe-1' : 'gap-3'}`} aria-label={format(t('hud.piecesLeft'), { n: total })}>
        {CYCLE.map(type => {
          const n = byType[type] ?? 0;
          return (
            <span key={type} className="inline-flex items-center gap-1" style={{ opacity: n === 0 ? 0.35 : 1 }}>
              <PieceGlyph type={type} size={big ? 18 : 14} cut={active ? 'var(--zi-raised)' : 'var(--zi-surface)'} title={t(`piece.${type}`)} />
              <span className={`font-mono ${big ? 'text-[13px]' : 'text-[11px]'} tabular-nums text-zi-text2`}>{n}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** A player's match clock. Only the running side ticks (a 250ms local
 *  redraw); state.clocks itself only changes when the turn flips. */
function Clock({ player, state, big = false }: { player: Player; state: GameState; big?: boolean }) {
  const [, setTick] = useState(0);
  const running = state.phase === 'playing' && state.currentPlayer === player;

  useEffect(() => {
    if (!running || !state.clocks) return;
    const id = setInterval(() => setTick(n => n + 1), 250);
    return () => clearInterval(id);
  }, [running, state.clocks?.startedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!state.clocks) return null;
  const base = player === 1 ? state.clocks.p1Seconds : state.clocks.p2Seconds;
  const elapsed = running ? Math.max(0, (Date.now() - new Date(state.clocks.startedAt).getTime()) / 1000) : 0;
  const seconds = Math.max(0, base - elapsed);
  const low = running && seconds < 10;

  return (
    <span
      className={`font-mono ${big ? 'text-xl h-9 px-3' : 'text-base h-7 px-2'} tabular-nums inline-flex items-center rounded-md transition-colors shrink-0`}
      style={{
        color: low ? 'var(--zi-negative)' : running ? 'var(--zi-text)' : 'var(--zi-text-3)',
        background: running ? 'var(--zi-bg)' : 'transparent',
      }}
    >
      {formatClockMmSs(seconds)}
    </span>
  );
}

function SelectedPanel({
  state, selectedId, onRotateTo, onEndTurn, onSwitchToShieldedPiece, onSwitchToShieldingButterfly, big = false,
}: {
  big?: boolean;
  state: GameState;
  selectedId: string;
  onRotateTo: (o: Orientation) => void;
  onEndTurn: () => void;
  onSwitchToShieldedPiece: () => void;
  onSwitchToShieldingButterfly: () => void;
}) {
  const { t } = useSettings();
  const themes = usePlayerThemes();
  const { pieces, validRotations, antHasRotated, antMovedThisTurn } = state;
  const piece = pieces.find(p => p.id === selectedId);
  if (!piece) return null;

  const fill = piece.player === 1 ? themes.p1.p1Color : themes.p2.p2Color;
  const isAnt = piece.type === 'ant';
  const shielded = piece.type === 'butterfly' && piece.shielding ? pieces.find(p => p.id === piece.shielding) : null;
  const guardian = piece.shieldedBy ? pieces.find(p => p.id === piece.shieldedBy) : null;
  const showEndTurn = isAnt && (antHasRotated || antMovedThisTurn);
  const cooling = piece.type === 'elephant' && (piece.cooldown ?? 0) > 0;

  const notes: { icon: ReactNode; text: string; tone?: string }[] = [];
  if (piece.isDamaged) notes.push({ icon: <HeartCrack size={14} strokeWidth={1.75} />, text: t('hud.brokenHeart'), tone: 'var(--zi-negative)' });
  if (piece.isParalyzed) notes.push({ icon: <Lock size={14} strokeWidth={1.75} />, text: t('hud.paralyzed'), tone: '#9d86d9' });
  if (piece.shieldedBy) notes.push({ icon: <Shield size={14} strokeWidth={1.75} />, text: t('hud.shieldedBy') });
  if (cooling) notes.push({ icon: <Hourglass size={14} strokeWidth={1.75} />, text: t('hud.cooldown') });
  if (piece.orientation) {
    notes.push({
      icon: <Compass size={14} strokeWidth={1.75} />,
      text: format(t('hud.orientation'), { o: t(`orientation.${piece.orientation}`) }),
    });
  }

  return (
    <section className="rounded-xl bg-zi-surface border border-zi-lineStrong zi-fade-in">
      <div className="flex items-center gap-3 px-4 pt-4">
        <PieceToken type={piece.type} size={big ? 52 : 40} fill={fill} ink={inkOn(fill)} />
        <div className="min-w-0">
          <div className={`${big ? 'text-lg' : 'text-[15px]'} font-medium leading-6 truncate`}>{t(`piece.${piece.type}`)}</div>
          <div className="font-mono text-xs text-zi-text3">
            {format(t('hud.position'), { n: piece.player, sq: squareLabel(piece.row, piece.col) })}
          </div>
        </div>
      </div>

      <PieceRules type={piece.type} big={big} />

      {notes.length > 0 && (
        <ul className="flex flex-col gap-1 px-4 pt-3">
          {notes.map(n => (
            <li key={n.text} className="flex items-center gap-2 text-xs leading-5 text-zi-text2">
              <span className="shrink-0" style={{ color: n.tone ?? 'var(--zi-text-3)' }}>{n.icon}</span>
              {n.text}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col gap-2 p-4 pt-3">
        {guardian && (
          <SecondaryAction onClick={onSwitchToShieldingButterfly}>
            {format(t('hud.moveButterflyAlone'), { name: t(`piece.${piece.type}`) })}
          </SecondaryAction>
        )}
        {shielded && (
          <SecondaryAction onClick={onSwitchToShieldedPiece}>
            {format(t('hud.moveShielded'), { name: t(`piece.${shielded.type}`) })}
          </SecondaryAction>
        )}

        {isAnt && (
          <div id="zi-ant-rotation-section" className="flex flex-col gap-2">
            <div className="text-xs text-zi-text3">{t('hud.rotateTo')}</div>
            {(validRotations ?? []).length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {(validRotations ?? []).map(ori => (
                  <button
                    key={ori}
                    type="button"
                    onClick={() => onRotateTo(ori)}
                    className="h-8 px-3 rounded-lg text-xs font-medium transition-colors bg-zi-raised text-zi-text hover:bg-zi-raised2 active:scale-[0.98]"
                  >
                    {t(`orientation.${ori}`)}
                  </button>
                ))}
              </div>
            ) : (
              <div className="text-xs text-zi-text3">{t('hud.noValidRotation')}</div>
            )}
            {showEndTurn && (
              <button
                type="button"
                onClick={onEndTurn}
                className="h-10 mt-1 rounded-lg inline-flex items-center justify-center gap-2 text-[13px] font-medium transition-[background-color,transform] bg-zi-bone text-zi-ink hover:bg-zi-text active:scale-[0.98]"
              >
                <Check size={16} strokeWidth={2} />
                {t('hud.endTurn')}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

/** What the piece in hand does, and the two links of the life cycle it
 *  sits between: what it takes and what takes it. */
function PieceRules({ type, big }: { type: PieceType; big: boolean }) {
  const { t } = useSettings();
  const i = CYCLE.indexOf(type);
  const isLion = type === 'lion';
  // Each animal takes the next in the cycle; the lion takes anything and
  // the elephant is the one that takes the lion.
  const prey: PieceType[] = isLion ? CYCLE.filter(c => c !== 'lion') : [CYCLE[i + 1]];
  const hunters: PieceType[] = isLion ? ['elephant'] : i === 0 ? ['lion'] : [CYCLE[i - 1], 'lion'];
  const g = big ? 18 : 16;
  const row = (label: string, list: PieceType[]) => (
    <div className="flex items-center gap-2">
      <span className="w-16 shrink-0 text-xs text-zi-text3">{label}</span>
      <span className="flex items-center gap-2 text-zi-text2">
        {list.map(p => <PieceGlyph key={p} type={p} size={g} title={t(`piece.${p}`)} cut="var(--zi-surface)" />)}
      </span>
    </div>
  );
  return (
    <div className="px-4 pt-3 flex flex-col gap-2">
      <p className={`${big ? 'text-[13px] leading-5' : 'text-xs leading-5'} text-zi-text2`}>{t(`desc.${type}`)}</p>
      {row(t('hud.takes'), prey)}
      {row(t('hud.takenBy'), hunters)}
    </div>
  );
}

function SecondaryAction({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-9 px-3 rounded-lg inline-flex items-center gap-2 text-xs font-medium text-start transition-colors bg-zi-raised text-zi-text hover:bg-zi-raised2 active:scale-[0.98]"
    >
      <Repeat2 size={14} strokeWidth={1.75} className="shrink-0 text-zi-text3" />
      <span className="truncate">{children}</span>
    </button>
  );
}

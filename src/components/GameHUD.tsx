'use client';
import { useEffect, useState, type ReactNode } from 'react';
import {
  Check, ChevronLeft, ChevronRight, ChevronsLeft, Compass, HeartCrack, Home, Hourglass,
  Flag, Lock, Repeat2, RotateCcw, Shield,
} from 'lucide-react';
import type { GameState, Orientation, PieceType, Player } from '@/game/types';
import { squareLabel } from '@/game/constants';
import { useSettings } from '@/hooks/useSettings';
import { usePlayerThemes } from '@/hooks/usePlayerThemes';
import { inkOn } from '@/game/themes';
import { format } from '@/game/locales';
import { formatClockMmSs } from '@/game/timeControl';
import { PieceGlyph, PieceToken } from './PieceArt';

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
}

/** Life-cycle order: each animal takes the next one. */
const CYCLE: PieceType[] = ['monkey', 'bat', 'butterfly', 'ant', 'elephant', 'lion'];
const ARROW_FLIP = 'rtl:-scale-x-100';

export default function GameHUD({
  state, reviewing, historyIndex, historyLength,
  onMainMenu, onRestartMatch, onRotateTo, onEndTurn,
  onSwitchToShieldedPiece, onSwitchToShieldingButterfly,
  onHistoryBack, onHistoryForward, onHistoryToLive, onHistoryJumpTo,
  p1Name, p2Name, viewerPlayer, thinking = false, exitLabel, restartKind = 'restart',
}: Props) {
  const { t } = useSettings();
  const { pieces, currentPlayer, selectedPieceId, turn, lastAction } = state;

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

  let lastMove = '';
  // The opening 'Player 1 to move' line only repeats the headline.
  if (lastAction?.key && lastAction.key !== 'action.gameReady' && lastAction.key !== 'action.player1Turn') {
    const vars: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(lastAction.vars ?? {})) {
      vars[k] = typeof v === 'string' && k.toLowerCase().endsWith('name') ? t(`piece.${v}`) : v;
    }
    lastMove = format(t(lastAction.key), vars);
  }

  return (
    <aside className="zi-hud flex flex-col gap-3 w-full max-w-md mx-auto lg:mx-0 lg:max-w-none min-w-0 shrink-0 pb-safe text-zi-text text-sm lg:text-[13px]">
      <Panel tourId="turn">
        <div className="flex items-baseline justify-between gap-3 px-4 pt-3 pb-2">
          <h2 className="text-[15px] font-medium leading-6 truncate">{headline}</h2>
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
            />
          ))}
        </div>
      </Panel>

      {selected && (
        <SelectedPanel
          state={state}
          selectedId={selected.id}
          onRotateTo={onRotateTo}
          onEndTurn={onEndTurn}
          onSwitchToShieldedPiece={onSwitchToShieldedPiece}
          onSwitchToShieldingButterfly={onSwitchToShieldingButterfly}
        />
      )}

      {lastMove && (
        <Panel>
          <div className="px-4 py-3">
            <div className="text-xs text-zi-text3 mb-1">{t('hud.lastMove')}</div>
            <div className="text-zi-text2 leading-5">{lastMove}</div>
          </div>
        </Panel>
      )}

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

      <Panel tourId="killcycle">
        <div className="px-4 py-3">
          <div className="text-xs text-zi-text3 mb-2">{t('hud.killCycle')}</div>
          <div className="flex items-center justify-between text-zi-text2" dir="ltr">
            {CYCLE.map((type, i) => (
              <span key={type} className="flex items-center">
                <PieceGlyph type={type} size={20} title={t(`piece.${type}`)} cut="var(--zi-surface)" />
                {i < CYCLE.length - 1 && <ChevronRight size={12} strokeWidth={1.75} className="text-zi-text3 ms-1" aria-hidden />}
              </span>
            ))}
          </div>
          <p className="mt-2 text-xs leading-5 text-zi-text3">
            {t('hud.killCycleAll')}. {t('hud.killCycleNote')}
          </p>
        </div>
      </Panel>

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
  player, name, active, thinking, total, byType, state,
}: {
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
        <PieceToken type="lion" size={28} fill={fill} ink={inkOn(fill)} />
        <div className="min-w-0 flex-1">
          <div className="font-medium truncate leading-5">{name}</div>
          <div className={`text-xs leading-4 truncate ${active ? 'text-zi-gold' : 'text-zi-text3'}`}>{status}</div>
        </div>
        {hasClock && <Clock player={player} state={state} />}
      </div>
      <div className="flex items-center gap-3 mt-2 ps-1 text-zi-text3" aria-label={format(t('hud.piecesLeft'), { n: total })}>
        {CYCLE.map(type => {
          const n = byType[type] ?? 0;
          return (
            <span key={type} className="inline-flex items-center gap-1" style={{ opacity: n === 0 ? 0.35 : 1 }}>
              <PieceGlyph type={type} size={14} cut={active ? 'var(--zi-raised)' : 'var(--zi-surface)'} title={t(`piece.${type}`)} />
              <span className="font-mono text-[11px] tabular-nums text-zi-text2">{n}</span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** A player's match clock. Only the running side ticks (a 250ms local
 *  redraw); state.clocks itself only changes when the turn flips. */
function Clock({ player, state }: { player: Player; state: GameState }) {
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
      className="font-mono text-base tabular-nums px-2 h-7 inline-flex items-center rounded-md transition-colors shrink-0"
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
  state, selectedId, onRotateTo, onEndTurn, onSwitchToShieldedPiece, onSwitchToShieldingButterfly,
}: {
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
        <PieceToken type={piece.type} size={40} fill={fill} ink={inkOn(fill)} />
        <div className="min-w-0">
          <div className="text-[15px] font-medium leading-6 truncate">{t(`piece.${piece.type}`)}</div>
          <div className="font-mono text-xs text-zi-text3">
            {format(t('hud.position'), { n: piece.player, sq: squareLabel(piece.row, piece.col) })}
          </div>
        </div>
      </div>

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

'use client';
import { HeartCrack, Hourglass, Lock } from 'lucide-react';
import { GamePiece, BounceEffect } from '@/game/types';
import { inkOn } from '@/game/themes';
import { useSettings } from '@/hooks/useSettings';
import { usePlayerThemes } from '@/hooks/usePlayerThemes';
import { AntSegment, PieceToken } from './Pieces';

// A piece on the board: the owner's hexagonal token with the animal glyph
// (see PieceArt). Status is carried by small pips on the token's corners:
// a cracked heart for a damaged elephant, an hourglass for its attack
// cooldown, a lock for a paralysed piece. A butterfly shielding the piece,
// or a bat stacked on it, shows as a small token on the top corner.
//
// The only animation is the attack lunge (pure CSS, zi-piece-bounce): it
// explains what happened. Selection is a static gold ring, no pulse.

interface Props {
  piece: GamePiece;
  isCenter: boolean;
  isSelected: boolean;
  size: number;
  overlay?: GamePiece;
  bounceEffect?: BounceEffect;
  /** Ant wing cells: on-screen angle (deg, 0 = right) toward the centre. */
  wingAngle?: number;
  /** Ant centre cell: on-screen angles toward both wings. */
  connectors?: number[];
  /** Board drawn rotated (online player 2): who sits at the bottom. */
  flip?: boolean;
}

const PARALYSIS = '#9d86d9';

export default function PieceDisplay({
  piece, isCenter, isSelected, size, overlay, bounceEffect, wingAngle, connectors, flip = false,
}: Props) {
  const { theme: viewerTheme } = useSettings();
  const playerThemes = usePlayerThemes();
  // The OWNER's theme colours the token, so a themed player's pieces wear
  // their skin wherever they stand and whoever is watching.
  const ownerTheme = piece.player === 1 ? playerThemes.p1 : playerThemes.p2;
  const fill = piece.player === 1 ? ownerTheme.p1Color : ownerTheme.p2Color;
  const ink = inkOn(fill);
  const hasBounce = bounceEffect?.pieceId === piece.id;
  const onCooldown = piece.type === 'elephant' && (piece.cooldown ?? 0) > 0;
  const tokenSize = Math.max(14, size - 2);

  const bounceVars = hasBounce
    ? ({
        ['--zi-bx' as string]: `${bounceEffect!.dc * size * 0.9}px`,
        ['--zi-by' as string]: `${bounceEffect!.dr * size * 0.9}px`,
      } as React.CSSProperties)
    : undefined;

  if (piece.type === 'ant' && !isCenter) {
    return (
      <div className={hasBounce ? 'zi-piece-bounce' : undefined} style={{ ...bounceVars, width: tokenSize, height: tokenSize }}>
        <AntSegment size={tokenSize} fill={fill} ink={ink} angle={wingAngle ?? 0} dimmed={piece.isParalyzed} />
      </div>
    );
  }

  // The ant glyph is drawn head-up; turn it so its body runs along the axis.
  const glyphRotate = piece.type === 'ant' && connectors?.length ? connectors[0] + 90 : 0;
  const pip = Math.max(10, Math.round(size * 0.38));
  const pipIcon = Math.max(7, Math.round(pip * 0.62));

  return (
    <div
      className={hasBounce ? 'zi-piece-bounce' : undefined}
      style={{
        ...bounceVars,
        position: 'relative',
        width: tokenSize,
        height: tokenSize,
        transform: isSelected ? 'translateY(-1px)' : undefined,
        transition: 'transform 160ms var(--zi-ease)',
      }}
    >
      <PieceToken
        type={piece.type}
        size={tokenSize}
        fill={fill}
        ink={ink}
        selected={isSelected}
        ring={viewerTheme.selectedRing}
        dimmed={piece.isParalyzed}
        glyphRotate={glyphRotate}
        connectors={piece.type === 'ant' ? connectors : undefined}
        // The ant's head faces the opponent: up for the side at the bottom.
        facing={(piece.player === 1) !== flip ? 'up' : 'down'}
      />

      {piece.isDamaged && piece.type === 'elephant' && (
        <Pip size={pip} corner="top-end" color={viewerTheme.attackBorder} label="Damaged, 1 HP left">
          <HeartCrack size={pipIcon} strokeWidth={2.25} color="#e5484d" />
        </Pip>
      )}
      {onCooldown && (
        <Pip size={pip} corner="bottom-start" label="Attack on cooldown">
          <Hourglass size={pipIcon} strokeWidth={2.25} color="#efe9de" />
        </Pip>
      )}
      {piece.isParalyzed && (
        <Pip size={pip} corner="top-start" label="Paralysed">
          <Lock size={pipIcon} strokeWidth={2.25} color={PARALYSIS} />
        </Pip>
      )}

      {overlay && (() => {
        const oTheme = overlay.player === 1 ? playerThemes.p1 : playerThemes.p2;
        const oFill = overlay.player === 1 ? oTheme.p1Color : oTheme.p2Color;
        const oSize = Math.max(10, Math.round(size * 0.5));
        return (
          <div
            style={{ position: 'absolute', top: -oSize * 0.32, left: -oSize * 0.28, width: oSize, height: oSize }}
            aria-label={overlay.type === 'butterfly' ? 'Shielded by a butterfly' : 'Bat on top'}
          >
            <PieceToken type={overlay.type} size={oSize} fill={oFill} ink={inkOn(oFill)} glyphScale={0.82} />
          </div>
        );
      })()}
    </div>
  );
}

function Pip({
  size, corner, children, label,
}: {
  size: number;
  corner: 'top-start' | 'top-end' | 'bottom-start';
  children: React.ReactNode;
  label: string;
  color?: string;
}) {
  const pos: React.CSSProperties =
    corner === 'top-end' ? { top: -size * 0.3, right: -size * 0.3 }
    : corner === 'top-start' ? { top: -size * 0.3, left: -size * 0.3 }
    : { bottom: -size * 0.3, left: -size * 0.3 };
  return (
    <span
      title={label}
      aria-label={label}
      style={{
        position: 'absolute',
        ...pos,
        width: size,
        height: size,
        borderRadius: '50%',
        background: '#141311',
        border: '1px solid rgba(239,233,222,0.18)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 1px 2px rgba(0,0,0,0.5)',
      }}
    >
      {children}
    </span>
  );
}

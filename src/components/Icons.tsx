'use client';
// Every icon that stands in for something the app used to draw as an emoji:
// chat reactions, achievements, rank tiers. One line-icon set (lucide) at
// one stroke, plus the piece glyphs for anything that is an animal.

import {
  Angry, Archive, Bomb, Crown, Flame, Frown, Ghost, Globe, HandMetal, Heart, Laugh, Medal,
  Music, PartyPopper, Puzzle, Shield, Skull, Smile, Sprout, Swords, Target, ThumbsUp, Zap,
  type LucideIcon,
} from 'lucide-react';
import type { AchievementIconKey } from '@/game/achievements';
import type { RankTier } from '@/game/ranks';
import { PieceGlyph } from './PieceArt';

type IconProps = { size?: number; className?: string };

// ─── Chat reactions ──────────────────────────────────────────────────────
// Reactions travel over Realtime as their original emoji ids, so older
// clients and newer ones stay compatible. Only the drawing changed.

const REACTIONS: Record<string, { Icon: LucideIcon; label: string }> = {
  '🔥': { Icon: Flame, label: 'Fire' },
  '🎉': { Icon: PartyPopper, label: 'Celebrate' },
  '🤣': { Icon: Laugh, label: 'Laugh' },
  '👏': { Icon: ThumbsUp, label: 'Nice' },
  '💀': { Icon: Skull, label: 'Dead' },
  '🤘': { Icon: HandMetal, label: 'Rock on' },
  '😀': { Icon: Smile, label: 'Happy' },
  '😢': { Icon: Frown, label: 'Sad' },
  '😱': { Icon: Ghost, label: 'Scared' },
  '😡': { Icon: Angry, label: 'Angry' },
  '❤️': { Icon: Heart, label: 'Love' },
  '💣': { Icon: Bomb, label: 'Bomb' },
  '🎵': { Icon: Music, label: 'Music' },
  // Older ids that now share a drawing with one above; still accepted.
  '💃': { Icon: Music, label: 'Dance' },
  '😍': { Icon: Heart, label: 'Love' },
  '😘': { Icon: Heart, label: 'Kiss' },
  '🤬': { Icon: Angry, label: 'Furious' },
};

/** The reactions offered in the bar: one per drawing. */
export const REACTION_BAR = ['🔥', '🎉', '🤣', '👏', '🤘', '😀', '😢', '😱', '😡', '❤️', '💀', '💣', '🎵'] as const;

export function reactionLabel(id: string): string {
  return REACTIONS[id]?.label ?? 'Reaction';
}

export function ReactionIcon({ id, size = 20, className }: IconProps & { id: string }) {
  const Icon = REACTIONS[id]?.Icon ?? Smile;
  return <Icon size={size} strokeWidth={1.75} className={className} aria-hidden />;
}

// ─── Achievements and ranks ──────────────────────────────────────────────

const ACHIEVEMENT_ICONS: Record<Exclude<AchievementIconKey, 'butterfly' | 'monkey' | 'lion'>, LucideIcon> = {
  medal: Medal, crown: Crown, swords: Swords, shield: Shield, zap: Zap,
  puzzle: Puzzle, target: Target, archive: Archive, globe: Globe,
};

export function AchievementIcon({ icon, size = 20, className }: IconProps & { icon: AchievementIconKey }) {
  if (icon === 'butterfly' || icon === 'monkey' || icon === 'lion') {
    return <PieceGlyph type={icon} size={size} className={className} />;
  }
  const Icon = ACHIEVEMENT_ICONS[icon];
  return <Icon size={size} strokeWidth={1.75} className={className} aria-hidden />;
}

const RANK_ICONS: Record<Exclude<RankTier['icon'], 'lion'>, LucideIcon> = {
  sprout: Sprout, shield: Shield, swords: Swords, crown: Crown,
};

export function RankIcon({ icon, size = 18, className }: IconProps & { icon: RankTier['icon'] }) {
  if (icon === 'lion') return <PieceGlyph type="lion" size={size} className={className} />;
  const Icon = RANK_ICONS[icon];
  return <Icon size={size} strokeWidth={1.75} className={className} aria-hidden />;
}

/** Puzzle difficulty as five short bars, the filled ones in gold. Replaces
 *  the old row of star characters. */
export function DifficultyPips({ n, max = 5, className = '' }: { n: number; max?: number; className?: string }) {
  return (
    <span role="img" aria-label={`Difficulty ${n} of ${max}`} className={`inline-flex items-center gap-0.5 ${className}`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} aria-hidden className={`w-1.5 h-3 rounded-[2px] ${i < n ? 'bg-zi-gold' : 'bg-zi-raised2'}`} />
      ))}
    </span>
  );
}

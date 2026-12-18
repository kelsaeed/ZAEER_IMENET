'use client';
import { REACTION_BAR, ReactionIcon, reactionLabel } from './Icons';

interface Props {
  /** Fires with the reaction's wire id (its original emoji). */
  onReact: (id: string) => void;
  /** Disabled while spectating, throttled, etc. */
  disabled?: boolean;
}

/** Row of reaction buttons under the match chat. Wraps to fit the panel. */
export default function EmojiReactionBar({ onReact, disabled }: Props) {
  return (
    <div className="px-2 py-2 border-t border-zi-line flex flex-wrap gap-1 justify-center">
      {REACTION_BAR.map(id => (
        <button
          key={id}
          type="button"
          onClick={() => onReact(id)}
          disabled={disabled}
          aria-label={reactionLabel(id)}
          title={reactionLabel(id)}
          className="zi-focus w-9 h-9 rounded-lg inline-flex items-center justify-center text-zi-text2 transition-[background-color,color,transform] hover:bg-zi-raised hover:text-zi-text active:scale-95 disabled:opacity-40"
        >
          <ReactionIcon id={id} size={18} />
        </button>
      ))}
    </div>
  );
}

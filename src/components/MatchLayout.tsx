'use client';
import dynamic from 'next/dynamic';
import type { ComponentProps, ReactNode } from 'react';
import type { GameLayout } from '@/game/gameLayout';
import BoardLayout from './BoardLayout';
import type GameHUDType from './GameHUD';

const GameHUD = dynamic(() => import('./GameHUD'), { ssr: false });

/** The match screen, shared by offline and online play: the board with the
 *  HUD split over the rails, or under the board in portrait. */
export default function MatchLayout({
  layout, hud, ...shell
}: {
  layout: GameLayout;
  board: ReactNode;
  hud: Omit<ComponentProps<typeof GameHUDType>, 'part' | 'width' | 'pieceFirst'>;
  context: ReactNode;
  brandHref: string | null;
  wideContext?: boolean;
  chatRoom?: boolean;
}) {
  const { cellSize, railWidth } = layout;
  return (
    <BoardLayout
      layout={layout}
      {...shell}
      start={<GameHUD part="match" width={railWidth} {...hud} />}
      end={<GameHUD part="play" width={railWidth} {...hud} />}
      // Short screens lead with the piece in hand, so its controls are in
      // view without scrolling.
      side={<GameHUD part="all" width={railWidth} pieceFirst={cellSize < 30} {...hud} />}
      stackBelow={<GameHUD part="all" {...hud} />}
    />
  );
}

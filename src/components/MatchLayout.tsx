'use client';
import dynamic from 'next/dynamic';
import type { ComponentProps, ReactNode } from 'react';
import { BOARD_PAD_Y, boardPx, type GameLayout } from '@/game/gameLayout';
import TopBar, { TopBarActions, TopBarBrand } from './TopBar';
import type GameHUDType from './GameHUD';

const GameHUD = dynamic(() => import('./GameHUD'), { ssr: false });

/** The match screen, shared by offline and online play. Portrait stacks the
 *  top bar, the board and the HUD. Landscape puts the top bar's two halves
 *  at the top of the rails instead, so nothing sits above the board and it
 *  takes the full height of the screen. */
export default function MatchLayout({
  layout, board, hud, context, brandHref, wideContext = false, chatRoom = false,
}: {
  layout: GameLayout;
  board: ReactNode;
  hud: Omit<ComponentProps<typeof GameHUDType>, 'part' | 'width' | 'pieceFirst'>;
  context: ReactNode;
  brandHref: string | null;
  /** The context line needs the room, so rails show the mark without the name. */
  wideContext?: boolean;
  /** Keep the bottom of the page clear for the floating chat button. */
  chatRoom?: boolean;
}) {
  const { mode, cellSize, railWidth, gap, padX } = layout;
  const size = boardPx(cellSize);
  const stack = mode === 'stack';
  const roomForChat = chatRoom ? 'pb-20' : '';

  const rail = (header: ReactNode, body: ReactNode, className = '') => (
    <div className="flex flex-col min-w-0" style={{ width: railWidth, height: `calc(100dvh - ${BOARD_PAD_Y * 2}px)` }}>
      <div className="relative z-30 h-14 shrink-0 flex items-center gap-2">{header}</div>
      {/* A long rail scrolls by itself; the board never moves. */}
      <div className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain -mx-1 px-1 ${className}`}>{body}</div>
    </div>
  );

  return (
    <>
      {stack && <TopBar brandHref={brandHref} context={context} />}
      <div
        className={`w-full flex justify-center ${stack ? `flex-1 flex-col items-center pt-1 ${chatRoom ? 'pb-24' : 'pb-4'}` : 'items-start'}`}
        style={{
          gap,
          paddingInline: `max(${padX}px, env(safe-area-inset-left), env(safe-area-inset-right))`,
          paddingBlock: stack ? undefined : BOARD_PAD_Y,
        }}
      >
        {mode === 'split' && rail(
          <TopBarBrand brandHref={brandHref} context={context} showName={!wideContext} />,
          <GameHUD part="match" width={railWidth} {...hud} />,
        )}
        {/* Sized up front so the page doesn't shift when the board loads. */}
        <div
          className="relative shrink-0"
          style={{
            width: size,
            height: size,
            // Share the last few spare pixels between top and bottom.
            marginTop: stack ? undefined : `clamp(0px, calc((100dvh - ${BOARD_PAD_Y * 2 + size}px) / 2), 9px)`,
          }}
        >
          {board}
        </div>
        {stack ? (
          <div className="w-full px-1 sm:px-2"><GameHUD part="all" {...hud} /></div>
        ) : mode === 'split' ? rail(
          <span className="ms-auto"><TopBarActions /></span>,
          <GameHUD part="play" width={railWidth} {...hud} />,
          roomForChat,
        ) : rail(
          <>
            <TopBarBrand brandHref={brandHref} context={context} showName={false} />
            <TopBarActions compact />
          </>,
          // Short screens lead with the piece in hand, so its controls are
          // in view without scrolling.
          <GameHUD part="all" width={railWidth} pieceFirst={cellSize < 30} {...hud} />,
          roomForChat,
        )}
      </div>
    </>
  );
}

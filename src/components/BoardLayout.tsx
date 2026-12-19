'use client';
import type { ReactNode } from 'react';
import { BOARD_PAD_Y, boardPx, type GameLayout } from '@/game/gameLayout';
import TopBar, { TopBarActions, TopBarBrand } from './TopBar';

/** The one screen shape for anything played on the board: matches, puzzles
 *  and lessons. Portrait stacks the top bar, the board and the panels.
 *  Landscape puts the top bar's two halves at the top of the rails instead,
 *  so nothing sits above the board and it takes the full height. */
export default function BoardLayout({
  layout, board, start, end, side, stackAbove, stackBelow, footer,
  context, actions, brandHref, wideContext = false, chatRoom = false,
}: {
  layout: GameLayout;
  board: ReactNode;
  /** Two rails: what goes before the board, and after it. */
  start?: ReactNode;
  end?: ReactNode;
  /** One rail: everything. */
  side: ReactNode;
  /** Stacked: above and below the board. */
  stackAbove?: ReactNode;
  stackBelow?: ReactNode;
  /** Stays in view at the bottom of the last rail, however long it is. */
  footer?: ReactNode;
  context: ReactNode;
  actions?: ReactNode;
  brandHref?: string | null;
  /** The context line needs the room, so rails show the mark without the name. */
  wideContext?: boolean;
  /** Keep the bottom of the page clear for the floating chat button. */
  chatRoom?: boolean;
}) {
  const { mode, cellSize, railWidth, gap, padX } = layout;
  const size = boardPx(cellSize);
  const stack = mode === 'stack';

  const rail = (header: ReactNode, body: ReactNode, last: boolean) => (
    <div className="flex flex-col min-w-0" style={{ width: railWidth, height: `calc(100dvh - ${BOARD_PAD_Y * 2}px)` }}>
      <div className="relative z-30 h-14 shrink-0 flex items-center gap-2">{header}</div>
      {/* A long rail scrolls by itself; the board never moves. */}
      <div className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain -mx-1 px-1 ${last && chatRoom ? 'pb-20' : ''}`}>{body}</div>
      {last && footer && <div className="shrink-0 pt-3 pb-1">{footer}</div>}
    </div>
  );

  return (
    <>
      {stack && <TopBar brandHref={brandHref} context={context} actions={actions} />}
      <div
        className={`w-full flex justify-center ${stack ? `flex-1 flex-col items-center pt-1 ${chatRoom ? 'pb-24' : 'pb-4'}` : 'items-start'}`}
        style={{
          gap,
          paddingInline: `max(${padX}px, env(safe-area-inset-left), env(safe-area-inset-right))`,
          paddingBlock: stack ? undefined : BOARD_PAD_Y,
        }}
      >
        {stack && stackAbove && <div className="w-full px-1 sm:px-2">{stackAbove}</div>}
        {mode === 'split' && rail(
          <TopBarBrand brandHref={brandHref} context={context} showName={!wideContext} />,
          start,
          false,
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
          <div className="w-full px-1 sm:px-2">{stackBelow}{footer}</div>
        ) : mode === 'split' ? rail(
          <span className="ms-auto"><TopBarActions actions={actions} /></span>,
          end,
          true,
        ) : rail(
          <>
            <TopBarBrand brandHref={brandHref} context={context} showName={false} />
            <TopBarActions actions={actions} compact />
          </>,
          side,
          true,
        )}
      </div>
    </>
  );
}

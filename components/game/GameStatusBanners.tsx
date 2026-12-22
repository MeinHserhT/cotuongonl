'use client';

import React from 'react';

export interface GameStatusBannersProps {
  toastMsg: string | null;
  boardAnnouncement?: string | null;
}

export const GameStatusBanners: React.FC<GameStatusBannersProps> = React.memo(
  function GameStatusBanners({ toastMsg, boardAnnouncement = null }) {
    return (
      <>
        <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {toastMsg ?? ''}
        </div>
        <div role="status" aria-live="polite" aria-atomic="true" className="sr-only">
          {boardAnnouncement ?? ''}
        </div>
        {toastMsg && (
          <div
            aria-hidden="true"
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 w-full flex justify-center"
          >
            <div className="xq-toast-in max-w-[min(92dvw,420px)] bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--text-primary)] px-4 py-2.5 rounded-lg text-[13px] sm:text-sm font-semibold shadow-[var(--shadow-surface)] text-center leading-snug">
              {toastMsg}
            </div>
          </div>
        )}
      </>
    );
  }
);

GameStatusBanners.displayName = 'GameStatusBanners';

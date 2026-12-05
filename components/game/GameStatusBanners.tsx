'use client';

import React from 'react';

export interface GameStatusBannersProps {
  toastMsg: string | null;
}

export const GameStatusBanners: React.FC<GameStatusBannersProps> = React.memo(
  function GameStatusBanners({ toastMsg }) {
    if (!toastMsg) return null;

    return (
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 w-full flex justify-center">
        <div
          role="status"
          aria-live="polite"
          className="xq-toast-in max-w-[min(92vw,420px)] bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--text-primary)] px-4 py-2.5 rounded-lg text-[13px] sm:text-sm font-semibold shadow-[var(--shadow-surface)] text-center leading-snug"
        >
          {toastMsg}
        </div>
      </div>
    );
  }
);

GameStatusBanners.displayName = 'GameStatusBanners';

'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Swords, Check, X } from 'lucide-react';
import type { IncomingChallenge } from '@/lib/multiplayer-types';

export interface ChallengeToastProps {
  challenge: IncomingChallenge | null;
  onRespond: (challengeId: string, accept: boolean) => void;
  onDismiss: () => void;
}

export function ChallengeToast({
  challenge,
  onRespond,
  onDismiss
}: ChallengeToastProps) {
  const [secondsLeft, setSecondsLeft] = useState<number>(0);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!challenge) return;

    const updateRemaining = () => {
      const diffMs = challenge.expiresAt - Date.now();
      if (diffMs <= 0) {
        setSecondsLeft(0);
        onDismiss();
        return;
      }
      setSecondsLeft(Math.ceil(diffMs / 1000));
    };

    updateRemaining();
    const timer = setInterval(updateRemaining, 250);
    return () => clearInterval(timer);
  }, [challenge, onDismiss]);

  // Promote into browser top layer when supported so incoming challenges remain clickable over open <dialog> drawers.
  useEffect(() => {
    const el = popoverRef.current;
    if (!el || !challenge) return;
    const popEl = el as HTMLDivElement & { showPopover?: () => void; hidePopover?: () => void };
    if (typeof popEl.showPopover === 'function') {
      try {
        popEl.showPopover();
      } catch {
        // Fallback to fixed z-50 positioning if popover API rejects
      }
    }
    return () => {
      if (typeof popEl.hidePopover === 'function') {
        try {
          popEl.hidePopover();
        } catch {
          // Ignore if already hidden
        }
      }
    };
  }, [challenge]);

  const variantLabel = challenge?.variant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa';

  return (
    <>
      <div className="sr-only" role="alert" aria-live="assertive" aria-atomic="true">
        {challenge
          ? `Lời thách đấu mới từ ${challenge.fromName}, Elo ${challenge.fromElo}, thể loại ${variantLabel}.`
          : ''}
      </div>
      {challenge && (
        <div
          ref={popoverRef}
          popover="manual"
          role="region"
          aria-label="Lời thách đấu mới"
          className="fixed top-4 right-4 left-auto bottom-auto m-0 z-50 w-[min(360px,calc(100%-2rem))] rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-surface)] p-4 space-y-3"
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-full bg-[var(--accent)] text-[var(--text-inverse)] flex items-center justify-center shrink-0">
                <Swords className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-semibold text-[var(--text-accent)]">
                  Lời thách đấu mới
                </p>
                <p className="text-sm font-bold truncate text-[var(--text-primary)]">
                  {challenge.fromName}
                </p>
                <div className="flex items-center gap-1.5 text-[13px] text-[var(--text-secondary)] tabular-nums">
                  <span>Elo {challenge.fromElo}</span>
                  <span>·</span>
                  <span className="font-semibold text-[var(--text-primary)]">{variantLabel}</span>
                </div>
              </div>
            </div>

            <span
              aria-label={`Còn ${secondsLeft} giây`}
              className="px-2 py-0.5 rounded-md bg-[var(--bg-surface-active)] border border-[var(--border-interactive)] text-[13px] font-bold tabular-nums text-[var(--text-accent)] shrink-0"
            >
              {secondsLeft}s
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onRespond(challenge.challengeId, true)}
              className="ui-ease flex-1 min-h-[44px] px-3 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] text-[13px] font-bold flex items-center justify-center gap-1.5 whitespace-nowrap transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
            >
              <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Chấp nhận</span>
            </button>
            <button
              type="button"
              onClick={() => onRespond(challenge.challengeId, false)}
              className="ui-ease flex-1 min-h-[44px] px-3 py-2 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] text-[13px] font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
            >
              <X className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Từ chối</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}

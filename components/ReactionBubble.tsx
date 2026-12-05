'use client';

import React from 'react';
import type { ActiveReactionDisplay } from '@/components/game/useMatchReactions';

export interface ReactionBubbleProps {
  activeReaction: ActiveReactionDisplay | null;
  orientation: 'horizontal' | 'vertical';
  slot: 'top' | 'bottom';
}

export const ReactionBubble = React.memo(function ReactionBubble({
  activeReaction,
  orientation,
  slot
}: ReactionBubbleProps) {
  if (!activeReaction) return null;

  const { reaction, senderName } = activeReaction;
  const isTaunt = reaction.category === 'taunt';

  const borderClass = isTaunt
    ? 'border-[var(--border-strong)]'
    : 'border-[var(--border-interactive)]';

  const isVertical = orientation === 'vertical';

  // Position cleanly inside viewport bounds without horizontal overflow:
  // - Portrait top block opens downward toward the board; bottom block opens upward.
  // - Landscape left rail expands rightward; right rail expands leftward right beneath avatar/name.
  const positionClass = isVertical
    ? slot === 'top'
      ? 'top-[132px] left-0 origin-top-left w-max max-w-[208px]'
      : 'top-[132px] right-0 origin-top-right w-max max-w-[208px]'
    : slot === 'top'
    ? 'top-full mt-1.5 left-2 origin-top-left max-w-[min(272px,calc(100%-16px))]'
    : 'bottom-full mb-1.5 left-2 origin-bottom-left max-w-[min(272px,calc(100%-16px))]';

  const directionAttr = isVertical || slot === 'top' ? 'down' : 'up';

  return (
    <div
      key={activeReaction.key}
      role="status"
      aria-live="polite"
      aria-atomic="true"
      data-testid={`reaction-bubble-${slot}`}
      data-reaction-id={reaction.id}
      data-reaction-category={reaction.category}
      data-direction={directionAttr}
      className={`xq-reaction-bubble pointer-events-none absolute z-40 rounded-xl border-[1.5px] bg-[var(--bg-surface-elevated)] px-3 py-2 shadow-[var(--shadow-surface)] ${borderClass} ${positionClass}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span
          aria-hidden="true"
          className="xq-emoji text-[20px] leading-none shrink-0 select-none"
        >
          {reaction.emoji}
        </span>
        <span className="text-[13px] font-semibold leading-snug text-[var(--text-primary)] line-clamp-2 break-words">
          <span className="sr-only">{senderName}: </span>
          {reaction.shortText}
        </span>
      </div>
    </div>
  );
});

ReactionBubble.displayName = 'ReactionBubble';

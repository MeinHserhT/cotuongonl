'use client';

import React, { useCallback, useId, useRef, useState } from 'react';
import {
  RotateCcw,
  Flag,
  Swords,
  SlidersHorizontal,
  FileText,
  Handshake,
  MessageSquare,
  LogOut,
  Smile
} from 'lucide-react';
import { ReactionPickerPopover } from '@/components/ReactionPickerPopover';

export interface InGameActionBarProps {
  isOnlineGame: boolean;
  isSpectator?: boolean;
  isGameOver: boolean;
  onUndo: () => void;
  canUndo: boolean;
  onResign: () => void;
  canResign: boolean;
  onNewGame: () => void;
  onChangeMode: () => void;
  drawOfferedByOpponent?: boolean;
  onOfferDraw?: () => void;
  onAcceptDraw?: () => void;
  onRequestRematch?: () => void;
  rematchRequestedByOpponent?: boolean;
  myRematchRequested?: boolean;
  onLeaveRoom?: () => void;
  onOpenMoves: () => void;
  onOpenChat?: () => void;
  moveCount: number;
  isInspecting?: boolean;
  unreadChatCount?: number;
  activeDrawerTab?: 'moves' | 'chat' | null;
  onSendReaction?: (reactionId: string) => void;
  isReactionOnCooldown?: boolean;
  muteOpponentReactions?: boolean;
  onToggleMuteOpponentReactions?: () => void;
  colorMode?: 'dark' | 'light';
  glassSurface?: boolean;
}

export const InGameActionBar: React.FC<InGameActionBarProps> = React.memo(
  function InGameActionBar({
    isOnlineGame,
    isSpectator = false,
    isGameOver,
    onUndo,
    canUndo,
    onResign,
    canResign,
    onNewGame,
    onChangeMode,
    drawOfferedByOpponent = false,
    onOfferDraw,
    onAcceptDraw,
    onRequestRematch,
    rematchRequestedByOpponent = false,
    myRematchRequested = false,
    onLeaveRoom,
    onOpenMoves,
    onOpenChat,
    moveCount,
    isInspecting = false,
    unreadChatCount = 0,
    activeDrawerTab = null,
    onSendReaction,
    isReactionOnCooldown = false,
    muteOpponentReactions = false,
    onToggleMuteOpponentReactions,
    colorMode = 'dark'
  }) {
    const isDark = colorMode !== 'light';
    const [isReactionPickerOpen, setIsReactionPickerOpen] = useState(false);
    const reactionTriggerRef = useRef<HTMLButtonElement | null>(null);
    const reactionPopoverId = useId();

    const canUseReactions = !isSpectator && Boolean(onSendReaction);
    const showReactionPopover = canUseReactions && isReactionPickerOpen;

    const handleCloseReactionPicker = useCallback((restoreFocus = false) => {
      setIsReactionPickerOpen(false);
      if (restoreFocus) {
        window.requestAnimationFrame(() => {
          reactionTriggerRef.current?.focus({ preventScroll: true });
        });
      }
    }, []);

    const handleToggleReactionPicker = useCallback(() => {
      setIsReactionPickerOpen((prev) => !prev);
    }, []);

    const baseBtnClass =
      'xq-action-btn ui-ease relative min-h-[44px] rounded-lg border font-semibold transition-[color,background-color,border-color,transform] duration-150 ease-[var(--ease-out-smooth)] touch-manipulation disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[var(--border-focus)] focus-visible:outline-offset-2';

    const neutralBtnClass =
      'border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] hover:border-[var(--border-interactive)]';

    const activeTabBtnClass =
      'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)] ring-1 ring-[var(--border-strong)]/40';

    const destructiveBtnClass = isDark
      ? 'border-red-400/60 bg-[#2C1414] text-[#FCA5A5] hover:bg-[#3A1919] hover:border-red-400'
      : 'border-red-400 bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2] hover:border-red-500';

    const primaryBtnClass =
      'border-transparent bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold';

    const acceptDrawBtnClass =
      'border-transparent bg-[#047857] hover:bg-[#065F46] text-white font-bold';

    const isMovesOpen = activeDrawerTab === 'moves';
    const isChatOpen = activeDrawerTab === 'chat';
    const safeUnreadCount = Math.max(0, unreadChatCount);

    const emojiButton = canUseReactions ? (
      <button
        ref={reactionTriggerRef}
        type="button"
        onClick={handleToggleReactionPicker}
        aria-expanded={showReactionPopover}
        aria-haspopup="dialog"
        aria-controls={showReactionPopover ? reactionPopoverId : undefined}
        aria-label="Mở bảng biểu cảm khiêu khích hoặc cầu xin"
        title="Gửi biểu cảm khiêu khích hoặc cầu xin"
        className={`${baseBtnClass} ${showReactionPopover ? activeTabBtnClass : neutralBtnClass}`}
      >
        <Smile
          className={`w-4 h-4 shrink-0 ${
            showReactionPopover ? 'text-[var(--text-accent)]' : 'text-[var(--text-secondary)]'
          }`}
          aria-hidden="true"
        />
        <span className="max-w-full whitespace-nowrap leading-[1.35]">Emoji</span>
      </button>
    ) : null;

    const movesButton = (
      <button
        type="button"
        onClick={onOpenMoves}
        aria-pressed={isMovesOpen}
        aria-label={
          isInspecting
            ? `Biên bản ván đấu (đang xem lại, ${moveCount} nước)`
            : moveCount > 0
            ? `Biên bản ván đấu (${moveCount} nước)`
            : 'Biên bản ván đấu'
        }
        title={isInspecting ? 'Đang xem lại nước đi · Mở biên bản' : 'Mở biên bản ván đấu'}
        className={`${baseBtnClass} ${isMovesOpen ? activeTabBtnClass : neutralBtnClass}`}
      >
        <span className="inline-flex items-center justify-center gap-1">
          <FileText
            className={`w-4 h-4 shrink-0 ${
              isMovesOpen ? 'text-[var(--text-accent)]' : 'text-[var(--text-secondary)]'
            }`}
            aria-hidden="true"
          />
          {isInspecting ? (
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full bg-[var(--accent)] shrink-0"
            />
          ) : moveCount > 0 ? (
            <span
              aria-hidden="true"
              className={`tabular-nums text-[13px] font-bold leading-none ${
                isMovesOpen ? 'text-[var(--text-accent)]' : 'text-[var(--text-secondary)]'
              }`}
            >
              {moveCount > 99 ? '99+' : moveCount}
            </span>
          ) : null}
        </span>
        <span className="max-w-full whitespace-nowrap leading-[1.35]">Biên bản</span>
      </button>
    );

    const chatButton = (
      <button
        type="button"
        onClick={onOpenChat}
        aria-pressed={isChatOpen}
        aria-label={
          safeUnreadCount > 0
            ? `Trò chuyện phòng đấu (${safeUnreadCount} tin nhắn mới)`
            : 'Trò chuyện phòng đấu'
        }
        title="Mở trò chuyện phòng đấu"
        className={`${baseBtnClass} ${isChatOpen ? activeTabBtnClass : neutralBtnClass}`}
      >
        <span className="inline-flex items-center justify-center gap-1">
          <MessageSquare
            className={`w-4 h-4 shrink-0 ${
              isChatOpen ? 'text-[var(--text-accent)]' : 'text-[var(--text-secondary)]'
            }`}
            aria-hidden="true"
          />
          {safeUnreadCount > 0 && (
            <span
              aria-hidden="true"
              className="px-1.5 py-0.5 rounded-md bg-[#B91C1C] text-white tabular-nums text-[13px] font-bold leading-none"
            >
              {safeUnreadCount > 9 ? '9+' : safeUnreadCount}
            </span>
          )}
        </span>
        <span className="max-w-full whitespace-nowrap leading-[1.35]">Chat</span>
      </button>
    );

    const leaveRoomButton = (
      <button
        type="button"
        onClick={onLeaveRoom}
        aria-label="Rời phòng đấu"
        title="Rời khỏi phòng đấu"
        className={`${baseBtnClass} ${neutralBtnClass}`}
      >
        <LogOut className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
        <span className="max-w-full whitespace-nowrap leading-[1.35]">Rời bàn</span>
      </button>
    );

    return (
      <div className={`xq-action-bar-anchor ${showReactionPopover ? 'z-[48]' : 'z-35'}`}>
        <nav
          aria-label="Điều khiển ván đấu"
          data-pond-solid="true"
          className="xq-action-bar rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-[background-color,border-color,color] duration-150 ease-[var(--ease-out-smooth)] select-none"
        >
          {!isOnlineGame ? (
            <>
              <button
                type="button"
                onClick={onUndo}
                disabled={!canUndo}
                aria-label="Hoãn nước đi vừa đánh"
                title="Hoãn nước đi vừa đánh"
                className={`${baseBtnClass} ${neutralBtnClass}`}
              >
                <RotateCcw className="w-4 h-4 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
                <span className="max-w-full whitespace-nowrap leading-[1.35]">Đi lại</span>
              </button>

              <button
                type="button"
                onClick={onResign}
                disabled={!canResign}
                aria-label="Xin thua"
                title="Xin thua ván hiện tại"
                className={`${baseBtnClass} ${destructiveBtnClass}`}
              >
                <Flag className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="max-w-full whitespace-nowrap leading-[1.35]">Xin thua</span>
              </button>

              <button
                type="button"
                onClick={onNewGame}
                aria-label="Ván mới"
                title="Bắt đầu ván mới"
                className={`${baseBtnClass} ${primaryBtnClass}`}
              >
                <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="max-w-full whitespace-nowrap leading-[1.35]">Ván mới</span>
              </button>

              <button
                type="button"
                onClick={onChangeMode}
                aria-label="Đổi chế độ chơi"
                title="Đổi chế độ chơi"
                className={`${baseBtnClass} ${neutralBtnClass}`}
              >
                <SlidersHorizontal
                  className="w-4 h-4 shrink-0 text-[var(--text-secondary)]"
                  aria-hidden="true"
                />
                <span className="max-w-full whitespace-nowrap leading-[1.35]">Chế độ</span>
              </button>

              {emojiButton}
              {movesButton}
            </>
          ) : isSpectator ? (
            <>
              {movesButton}
              {chatButton}
              {leaveRoomButton}
            </>
          ) : (
            <>
              {!isGameOver ? (
                <>
                  {drawOfferedByOpponent ? (
                    <button
                      type="button"
                      onClick={onAcceptDraw}
                      aria-label="Đồng ý hòa"
                      title="Chấp nhận lời cầu hòa của đối thủ"
                      className={`${baseBtnClass} ${acceptDrawBtnClass}`}
                    >
                      <Handshake className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="max-w-full whitespace-nowrap leading-[1.35]">Nhận hòa</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onOfferDraw}
                      aria-label="Cầu hòa"
                      title="Đề nghị hòa ván đấu"
                      className={`${baseBtnClass} ${neutralBtnClass}`}
                    >
                      <Handshake
                        className="w-4 h-4 shrink-0 text-[var(--text-accent)]"
                        aria-hidden="true"
                      />
                      <span className="max-w-full whitespace-nowrap leading-[1.35]">Cầu hòa</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onResign}
                    disabled={!canResign}
                    aria-label="Xin thua"
                    title="Xin thua ván hiện tại"
                    className={`${baseBtnClass} ${destructiveBtnClass}`}
                  >
                    <Flag className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="max-w-full whitespace-nowrap leading-[1.35]">Xin thua</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onRequestRematch}
                  disabled={myRematchRequested}
                  aria-label={rematchRequestedByOpponent ? 'Chấp nhận đấu lại' : 'Đấu lại'}
                  title={
                    rematchRequestedByOpponent
                      ? 'Chấp nhận lời mời đấu lại'
                      : myRematchRequested
                      ? 'Đã gửi lời mời đấu lại'
                      : 'Mời đối thủ đấu lại'
                  }
                  className={`${baseBtnClass} ${primaryBtnClass}`}
                >
                  <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="max-w-full whitespace-nowrap leading-[1.35]">
                    {rematchRequestedByOpponent ? 'Đồng ý' : 'Đấu lại'}
                  </span>
                </button>
              )}

              {emojiButton}
              {movesButton}
              {chatButton}
              {leaveRoomButton}
            </>
          )}
        </nav>

        {canUseReactions && onSendReaction && (
          <ReactionPickerPopover
            id={reactionPopoverId}
            isOpen={showReactionPopover}
            onClose={handleCloseReactionPicker}
            onSelectReaction={onSendReaction}
            isOnCooldown={isReactionOnCooldown}
            muteOpponentReactions={muteOpponentReactions}
            onToggleMuteOpponentReactions={onToggleMuteOpponentReactions ?? (() => {})}
            triggerRef={reactionTriggerRef}
          />
        )}
      </div>
    );
  }
);

InGameActionBar.displayName = 'InGameActionBar';

'use client';

import React from 'react';
import {
  RotateCcw,
  Flag,
  Swords,
  SlidersHorizontal,
  FileText,
  Handshake,
  MessageSquare,
  LogOut
} from 'lucide-react';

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
    colorMode = 'dark',
    glassSurface = false
  }) {
    const isDark = colorMode !== 'light';

    const surfaceClass = glassSurface
      ? isDark
        ? 'bg-[#1B1510]/84 border-[#4A3A2B]/80 text-[#EFE6D5] backdrop-blur-md shadow-[0_10px_30px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.06)]'
        : 'bg-white/84 border-[#B9D1C9]/85 text-[#132226] backdrop-blur-md shadow-[0_10px_28px_rgba(12,48,38,0.14),inset_0_1px_0_rgba(255,255,255,0.65)]'
      : isDark
      ? 'bg-[#1F1812] border-[#36291E] text-[#EFE6D5]'
      : 'bg-[#FFFFFF] border-[#D5DFDB] text-[#132226] shadow-2xs';

    const baseBtnClass =
      'xq-action-btn relative min-h-[44px] rounded-lg border font-semibold transition-colors touch-manipulation disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[var(--border-focus)] focus-visible:outline-offset-1';

    const neutralBtnClass =
      'border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] hover:border-[var(--border-interactive)]';

    const activeTabBtnClass = isDark
      ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)] ring-1 ring-[var(--border-strong)]/40'
      : 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)] ring-1 ring-[var(--border-strong)]/30';

    const destructiveBtnClass = isDark
      ? 'border-red-500/45 bg-red-950/40 text-red-200 hover:bg-red-950/75 hover:border-red-400/70'
      : 'border-red-300 bg-red-50 text-[#991B1B] hover:bg-red-100 hover:border-red-400';

    const primaryBtnClass =
      'border-transparent bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold shadow-2xs';

    const acceptDrawBtnClass =
      'border-transparent bg-[#047857] hover:bg-[#065F46] text-white font-bold shadow-2xs';

    const isMovesOpen = activeDrawerTab === 'moves';
    const isChatOpen = activeDrawerTab === 'chat';
    const safeUnreadCount = Math.max(0, unreadChatCount);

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
        <FileText
          className={`w-4 h-4 shrink-0 ${
            isMovesOpen ? 'text-[var(--text-accent)]' : 'text-[var(--text-secondary)]'
          }`}
          aria-hidden="true"
        />
        <span className="max-w-full truncate leading-[1.35]">Biên bản</span>
        {isInspecting ? (
          <span
            aria-hidden="true"
            className="absolute top-1 right-1 w-2 h-2 rounded-full bg-[var(--accent)] ring-2 ring-[var(--bg-surface)]"
          />
        ) : moveCount > 0 ? (
          <span
            aria-hidden="true"
            className={`absolute top-0.5 right-0.5 min-w-[16px] h-[15px] px-1 rounded-full font-mono tabular-nums text-[9.5px] font-bold leading-none flex items-center justify-center ${
              isMovesOpen
                ? 'bg-[var(--accent)] text-[var(--text-inverse)]'
                : 'bg-[var(--bg-surface-active)] text-[var(--text-secondary)] border border-[var(--border-default)]'
            }`}
          >
            {moveCount > 99 ? '99+' : moveCount}
          </span>
        ) : null}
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
        <MessageSquare
          className={`w-4 h-4 shrink-0 ${
            isChatOpen ? 'text-[var(--text-accent)]' : 'text-[var(--text-secondary)]'
          }`}
          aria-hidden="true"
        />
        <span className="max-w-full truncate leading-[1.35]">Chat</span>
        {safeUnreadCount > 0 && (
          <span
            aria-hidden="true"
            className="absolute top-0.5 right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#DC2626] text-white font-mono tabular-nums text-[9.5px] font-bold leading-none flex items-center justify-center shadow-2xs ring-1 ring-[var(--bg-surface)]"
          >
            {safeUnreadCount > 9 ? '9+' : safeUnreadCount}
          </span>
        )}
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
        <span className="max-w-full truncate leading-[1.35]">Rời phòng</span>
      </button>
    );

    return (
      <nav
        aria-label="Điều khiển ván đấu"
        data-pond-solid="true"
        className={`xq-action-bar rounded-xl border transition-colors select-none ${surfaceClass}`}
      >
        {!isOnlineGame ? (
          <>
            <button
              type="button"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label="Hoãn nước"
              title="Hoãn nước đi vừa đánh"
              className={`${baseBtnClass} ${neutralBtnClass}`}
            >
              <RotateCcw className="w-4 h-4 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
              <span className="max-w-full truncate leading-[1.35]">Hoãn nước</span>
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
              <span className="max-w-full truncate leading-[1.35]">Xin thua</span>
            </button>

            <button
              type="button"
              onClick={onNewGame}
              aria-label="Ván mới"
              title="Bắt đầu ván mới"
              className={`${baseBtnClass} ${primaryBtnClass}`}
            >
              <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="max-w-full truncate leading-[1.35]">Ván mới</span>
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
              <span className="max-w-full truncate leading-[1.35]">Chế độ</span>
            </button>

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
                    <span className="max-w-full truncate leading-[1.35]">Đồng ý hòa</span>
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
                    <span className="max-w-full truncate leading-[1.35]">Cầu hòa</span>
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
                  <span className="max-w-full truncate leading-[1.35]">Xin thua</span>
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
                <span className="max-w-full truncate leading-[1.35]">
                  {rematchRequestedByOpponent ? 'Chấp nhận' : 'Đấu lại'}
                </span>
              </button>
            )}

            {movesButton}
            {chatButton}
            {leaveRoomButton}
          </>
        )}
      </nav>
    );
  }
);

InGameActionBar.displayName = 'InGameActionBar';

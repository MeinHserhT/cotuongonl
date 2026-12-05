'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  MessageSquare,
  ChevronRight,
  ChevronLeft,
  Copy,
  Check,
  X
} from 'lucide-react';
import { MoveRecord, getRankTier } from '@/lib/xiangqi-types';
import type { ChatMessage } from '@/lib/multiplayer-types';
import { useSlideDirection } from '@/hooks/useSlideDirection';

export interface UnifiedGameConsoleProps {
  isOpen: boolean;
  activeTab: 'moves' | 'chat';
  onChangeTab: (tab: 'moves' | 'chat') => void;
  onClose: () => void;
  variant?: 'standard' | 'jieqi';
  eloStandard?: number;
  eloJieqi?: number;
  isOnlineGame: boolean;
  moveHistory: MoveRecord[];
  inspectMoveIndex: number | null;
  onSelectMove: (index: number) => void;
  onExitInspect: () => void;
  onCopyFen: () => void;
  copiedFen: boolean;
  chatMessages?: ChatMessage[];
  onSendMessage?: (text: string, isQuick?: boolean) => void;
  spectatorCount?: number;
  roomCode?: string;
  colorMode?: 'dark' | 'light';
  glassSurface?: boolean;
}

export function UnifiedGameConsole({
  isOpen,
  activeTab,
  onChangeTab,
  onClose,
  variant = 'standard',
  eloStandard = 1200,
  eloJieqi = 1200,
  isOnlineGame,
  moveHistory,
  inspectMoveIndex,
  onSelectMove,
  onExitInspect,
  onCopyFen,
  copiedFen,
  chatMessages = [],
  onSendMessage,
  spectatorCount = 0,
  roomCode,
  colorMode = 'dark',
  glassSurface = false
}: UnifiedGameConsoleProps) {
  const isDark = colorMode !== 'light';
  const resolvedTab: 'moves' | 'chat' = isOnlineGame ? activeTab : 'moves';
  const slideClass = useSlideDirection(['moves', 'chat'].indexOf(resolvedTab));
  const [notationMode, setNotationMode] = useState<'full' | 'short'>('full');
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const movesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen && resolvedTab === 'chat' && chatMessages.length > 0) {
      chatEndRef.current?.scrollIntoView({ block: 'end' });
    }
  }, [isOpen, resolvedTab, chatMessages.length]);

  useEffect(() => {
    if (isOpen && resolvedTab === 'moves' && inspectMoveIndex === null && moveHistory.length > 0) {
      movesEndRef.current?.scrollIntoView({ block: 'end' });
    }
  }, [isOpen, resolvedTab, inspectMoveIndex, moveHistory.length]);

  if (!isOpen) return null;

  const pairedMoves: { index: number; red?: MoveRecord; black?: MoveRecord }[] = [];
  for (let i = 0; i < moveHistory.length; i += 2) {
    pairedMoves.push({
      index: Math.floor(i / 2) + 1,
      red: moveHistory[i],
      black: moveHistory[i + 1]
    });
  }

  const currentIndex = inspectMoveIndex !== null ? inspectMoveIndex : moveHistory.length - 1;

  const eloStd = eloStandard || 1200;
  const eloJq = eloJieqi || 1200;
  const tierStd = getRankTier(eloStd, isDark);
  const tierJq = getRankTier(eloJq, isDark);

  const handleSendChat = (e?: React.FormEvent) => {
    e?.preventDefault();
    const txt = chatInput.trim();
    if (!txt || !onSendMessage) return;
    onSendMessage(txt, false);
    setChatInput('');
  };

  const canStepPrev = moveHistory.length > 0 && currentIndex > 0;
  const canStepNext =
    moveHistory.length > 0 && inspectMoveIndex !== null && inspectMoveIndex < moveHistory.length - 1;

  const handleStepPrev = () => {
    if (!canStepPrev) return;
    onSelectMove(Math.max(0, currentIndex - 1));
  };

  const handleStepNext = () => {
    if (inspectMoveIndex === null) return;
    if (inspectMoveIndex + 1 >= moveHistory.length - 1) {
      onExitInspect();
    } else {
      onSelectMove(inspectMoveIndex + 1);
    }
  };

  const surfaceClass = glassSurface
    ? isDark
      ? 'border-[#4A3A2B]/80 bg-[#1B1510]/92 backdrop-blur-md shadow-[0_12px_34px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.06)]'
      : 'border-[#B9D1C9]/85 bg-white/92 backdrop-blur-md shadow-[0_12px_30px_rgba(12,48,38,0.18),inset_0_1px_0_rgba(255,255,255,0.65)]'
    : `border-[var(--border-default)] bg-[var(--bg-surface)] ${!isDark ? 'shadow-lg' : 'shadow-2xl'}`;

  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] xq-modal-backdrop"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label={resolvedTab === 'chat' ? 'Trò chuyện phòng đấu' : 'Biên bản ván đấu'}
        className="fixed top-0 bottom-0 right-0 z-50 w-[min(92vw,380px)] p-2 sm:p-3 flex flex-col xq-drawer-panel"
      >
        <div
          data-pond-solid="true"
          className={`w-full h-full min-h-0 rounded-xl border text-[var(--text-primary)] flex flex-col select-none overflow-hidden ${surfaceClass}`}
        >
          {/* Drawer Header */}
          <div className="px-3 py-2 border-b border-[var(--border-default)] flex items-center justify-between shrink-0 gap-2">
            {!isOnlineGame ? (
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[var(--text-primary)] truncate">Biên bản</h2>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono tabular-nums font-semibold border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] shrink-0">
                  {moveHistory.length} nước
                </span>
              </div>
            ) : (
              <div
                role="tablist"
                aria-label="Mục biên bản và trò chuyện"
                className="flex items-center p-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-xs font-semibold"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={resolvedTab === 'moves'}
                  onClick={() => onChangeTab('moves')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    resolvedTab === 'moves'
                      ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-bold shadow-2xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Biên bản</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={resolvedTab === 'chat'}
                  onClick={() => onChangeTab('chat')}
                  className={`min-h-[38px] px-3 py-1.5 rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    resolvedTab === 'chat'
                      ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-bold shadow-2xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Chat</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              title="Đóng (Esc)"
              className="min-h-[44px] min-w-[44px] rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-colors flex items-center justify-center shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Drawer Content */}
          <div
            key={resolvedTab}
            className={`flex-1 min-h-0 flex flex-col p-3 sm:p-3.5 overflow-hidden ${slideClass}`}
          >
            {resolvedTab === 'moves' && (
              <div className="flex-1 min-h-0 flex flex-col gap-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="font-semibold text-[var(--text-primary)] whitespace-nowrap">
                      Lịch sử ({moveHistory.length} nước)
                    </span>
                    {inspectMoveIndex !== null && (
                      <button
                        type="button"
                        onClick={onExitInspect}
                        className="min-h-[36px] text-xs px-2.5 py-1 rounded-lg font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] transition-colors whitespace-nowrap"
                      >
                        Về hiện tại
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleStepPrev}
                      disabled={!canStepPrev}
                      aria-label="Xem nước đi trước (Mũi tên trái)"
                      title="Nước trước (←)"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] disabled:opacity-40 transition-colors"
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={handleStepNext}
                      disabled={!canStepNext && inspectMoveIndex === null}
                      aria-label="Xem nước đi tiếp theo (Mũi tên phải)"
                      title="Nước sau (→)"
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] disabled:opacity-40 transition-colors"
                    >
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>

                    <div className="flex items-center rounded-lg p-0.5 text-[11px] border border-[var(--border-default)] bg-[var(--bg-surface-subtle)]">
                      <button
                        type="button"
                        aria-pressed={notationMode === 'full'}
                        onClick={() => setNotationMode('full')}
                        className={`min-h-[36px] px-2 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                          notationMode === 'full'
                            ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-bold shadow-2xs'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        Đầy đủ
                      </button>
                      <button
                        type="button"
                        aria-pressed={notationMode === 'short'}
                        onClick={() => setNotationMode('short')}
                        className={`min-h-[36px] px-2 py-1 rounded-md font-medium transition-colors whitespace-nowrap ${
                          notationMode === 'short'
                            ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-bold shadow-2xs'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        Ngắn
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={onCopyFen}
                      aria-label={copiedFen ? 'Đã sao chép chuỗi FEN' : 'Sao chép chuỗi FEN'}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-colors"
                      title="Sao chép FEN"
                    >
                      {copiedFen ? (
                        <Check className="xq-pop w-3.5 h-3.5 text-[var(--text-success)]" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-1.5 font-mono tabular-nums text-xs divide-y divide-[var(--border-subtle)] scrollbar-thin">
                  {pairedMoves.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center p-4 text-center gap-2">
                      <div className="text-xs font-sans font-semibold text-[var(--text-primary)]">
                        {variant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa'}
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono tabular-nums">
                          {variant === 'jieqi' ? eloJq : eloStd} Elo
                        </span>
                        <span aria-hidden="true"> · </span>
                        <span>{variant === 'jieqi' ? tierJq.tier : tierStd.tier}</span>
                      </div>
                      <p className="text-xs font-sans text-[var(--text-secondary)]">
                        Chưa có nước đi nào. Chọn quân cờ trên bàn để khai cuộc.
                      </p>
                    </div>
                  ) : (
                    <>
                      {pairedMoves.map((pair) => {
                        const redIdx = (pair.index - 1) * 2;
                        const blackIdx = redIdx + 1;
                        const isRedActive = currentIndex === redIdx;
                        const isBlackActive = currentIndex === blackIdx;

                        return (
                          <div
                            key={pair.index}
                            className="flex items-center py-1 px-2 hover:bg-[var(--bg-surface)]"
                          >
                            <span className="w-8 shrink-0 text-xs tabular-nums text-[var(--text-muted)]">
                              {pair.index}.
                            </span>

                            <button
                              type="button"
                              onClick={() => onSelectMove(redIdx)}
                              className={`flex-1 min-h-[34px] text-left px-2 py-1 rounded transition-colors truncate ${
                                isRedActive
                                  ? isDark
                                    ? 'bg-red-950/70 text-red-200 font-semibold'
                                    : 'bg-red-100 text-[#991B1B] font-semibold'
                                  : 'text-[var(--text-danger)] hover:bg-[var(--bg-surface-active)]'
                              }`}
                            >
                              {pair.red
                                ? notationMode === 'full'
                                  ? pair.red.notation.vn
                                  : pair.red.notation.vnShort
                                : '-'}
                            </button>

                            <button
                              type="button"
                              onClick={() => pair.black && onSelectMove(blackIdx)}
                              disabled={!pair.black}
                              className={`flex-1 min-h-[34px] text-left px-2 py-1 rounded transition-colors truncate ${
                                pair.black
                                  ? isBlackActive
                                    ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-semibold'
                                    : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                                  : 'text-[var(--text-muted)]'
                              }`}
                            >
                              {pair.black
                                ? notationMode === 'full'
                                  ? pair.black.notation.vn
                                  : pair.black.notation.vnShort
                                : ''}
                            </button>
                          </div>
                        );
                      })}
                      <div ref={movesEndRef} />
                    </>
                  )}
                </div>
              </div>
            )}

            {resolvedTab === 'chat' && isOnlineGame && (
              <div className="flex-1 min-h-0 flex flex-col gap-2">
                {(roomCode || spectatorCount > 0) && (
                  <div className="px-2.5 py-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] flex items-center gap-2 text-xs shrink-0">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                    <div className="min-w-0 truncate">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {roomCode ? `Phòng #${roomCode}` : 'Phòng trực tuyến'}
                      </span>
                      {spectatorCount > 0 && (
                        <span className="text-[var(--text-secondary)]">
                          {' '}
                          · Khán giả: <span className="tabular-nums font-medium">{spectatorCount}</span>
                        </span>
                      )}
                    </div>
                  </div>
                )}

                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-2.5 space-y-2 text-xs scrollbar-thin select-text">
                  {chatMessages.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-center p-3 text-[var(--text-secondary)]">
                      Chưa có tin nhắn trong phòng. Hãy gửi lời chào đến đối thủ.
                    </div>
                  ) : (
                    <>
                      {chatMessages.map((msg) => (
                        <div key={msg.id} className="flex flex-col text-xs">
                          <span className="font-semibold text-[11px] text-[var(--text-accent)]">
                            {msg.senderName}
                          </span>
                          <span className="text-[var(--text-primary)] break-words">{msg.text}</span>
                        </div>
                      ))}
                      <div ref={chatEndRef} />
                    </>
                  )}
                </div>

                <form onSubmit={handleSendChat} className="flex gap-1.5 pt-1 shrink-0">
                  <label htmlFor="room-chat-input" className="sr-only">
                    Tin nhắn phòng đấu
                  </label>
                  <input
                    id="room-chat-input"
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Nhập tin nhắn..."
                    className="flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] text-xs"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim() || !onSendMessage}
                    className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-xs transition-colors whitespace-nowrap disabled:opacity-45"
                  >
                    Gửi
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

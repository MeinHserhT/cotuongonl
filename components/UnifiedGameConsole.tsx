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
import { BEG_REACTIONS, TAUNT_REACTIONS } from '@/lib/game-reactions';
import { useSlideDirection } from '@/hooks/useSlideDirection';
import { ModalShell } from '@/components/ui/ModalShell';

export interface UnifiedGameConsoleProps {
  isOpen: boolean;
  activeTab: 'moves' | 'chat';
  onChangeTab: (tab: 'moves' | 'chat') => void;
  onClose: () => void;
  variant?: 'standard' | 'jieqi';
  eloStandard?: number;
  eloJieqi?: number;
  isOnlineGame: boolean;
  isSpectator?: boolean;
  moveHistory: MoveRecord[];
  inspectMoveIndex: number | null;
  onSelectMove: (index: number) => void;
  onExitInspect: () => void;
  onCopyFen: () => void;
  copiedFen: boolean;
  chatMessages?: ChatMessage[];
  onSendMessage?: (text: string, isQuick?: boolean) => void;
  onSendReaction?: (reactionId: string) => void;
  isReactionOnCooldown?: boolean;
  spectatorCount?: number;
  roomCode?: string;
  colorMode?: 'dark' | 'light';
}

const QUICK_GREETINGS = [
  'Chào bạn, chúc ván cờ vui vẻ!',
  'Nước đi hay quá!'
] as const;

const QUICK_CHAT_REACTIONS = [
  TAUNT_REACTIONS[0],
  TAUNT_REACTIONS[1],
  TAUNT_REACTIONS[4],
  BEG_REACTIONS[0],
  BEG_REACTIONS[2],
  BEG_REACTIONS[5]
];

export function UnifiedGameConsole({
  isOpen,
  activeTab,
  onChangeTab,
  onClose,
  variant = 'standard',
  eloStandard = 1200,
  eloJieqi = 1200,
  isOnlineGame,
  isSpectator = false,
  moveHistory,
  inspectMoveIndex,
  onSelectMove,
  onExitInspect,
  onCopyFen,
  copiedFen,
  chatMessages = [],
  onSendMessage,
  onSendReaction,
  isReactionOnCooldown = false,
  spectatorCount = 0,
  roomCode,
  colorMode = 'dark'
}: UnifiedGameConsoleProps) {
  const isDark = colorMode !== 'light';
  const resolvedTab: 'moves' | 'chat' = isOnlineGame ? activeTab : 'moves';
  const slideClass = useSlideDirection(['moves', 'chat'].indexOf(resolvedTab));
  const [notationMode, setNotationMode] = useState<'full' | 'short'>('full');
  const [chatInput, setChatInput] = useState('');
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const movesEndRef = useRef<HTMLDivElement | null>(null);
  const movesTabRef = useRef<HTMLButtonElement | null>(null);
  const chatTabRef = useRef<HTMLButtonElement | null>(null);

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

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      const nextTab: 'moves' | 'chat' = resolvedTab === 'moves' ? 'chat' : 'moves';
      onChangeTab(nextTab);
      if (nextTab === 'chat') {
        chatTabRef.current?.focus({ preventScroll: true });
      } else {
        movesTabRef.current?.focus({ preventScroll: true });
      }
    } else if (e.key === 'Home') {
      e.preventDefault();
      e.stopPropagation();
      onChangeTab('moves');
      movesTabRef.current?.focus({ preventScroll: true });
    } else if (e.key === 'End') {
      e.preventDefault();
      e.stopPropagation();
      onChangeTab('chat');
      chatTabRef.current?.focus({ preventScroll: true });
    }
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

  const controlTransition =
    'ui-ease transition-[color,background-color,border-color,transform] duration-150 ease-[var(--ease-out-smooth)]';

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      variant="drawer"
      ariaLabel={resolvedTab === 'chat' ? 'Trò chuyện phòng đấu' : 'Biên bản ván đấu'}
      backdropClassName="bg-black/50"
      panelClassName="p-2 sm:p-3 flex flex-col"
      panelStyle={{ maxWidth: 'min(92dvw, 396px)' }}
    >
      <div
        data-pond-solid="true"
        className="w-full h-full min-h-0 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] shadow-[var(--shadow-surface)] text-[var(--text-primary)] flex flex-col select-none overflow-hidden"
      >
          <div className="px-3 py-2 border-b border-[var(--border-default)] flex items-center justify-between shrink-0 gap-2">
            {!isOnlineGame ? (
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="w-4 h-4 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
                <h2 className="text-sm font-bold text-[var(--text-primary)]">Biên bản</h2>
                <span className="text-[13px] tabular-nums font-medium text-[var(--text-secondary)] shrink-0">
                  · {moveHistory.length} nước
                </span>
              </div>
            ) : (
              <div
                role="tablist"
                aria-label="Mục biên bản và trò chuyện"
                className="flex items-center p-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[13px] font-semibold"
              >
                <button
                  ref={movesTabRef}
                  id="console-tab-moves"
                  type="button"
                  role="tab"
                  tabIndex={resolvedTab === 'moves' ? 0 : -1}
                  aria-selected={resolvedTab === 'moves'}
                  aria-controls="console-panel-moves"
                  onKeyDown={handleTabKeyDown}
                  onClick={() => onChangeTab('moves')}
                  className={`min-h-[44px] px-3 py-1.5 rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0 ${controlTransition} ${
                    resolvedTab === 'moves'
                      ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-bold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Biên bản</span>
                </button>

                <button
                  ref={chatTabRef}
                  id="console-tab-chat"
                  type="button"
                  role="tab"
                  tabIndex={resolvedTab === 'chat' ? 0 : -1}
                  aria-selected={resolvedTab === 'chat'}
                  aria-controls="console-panel-chat"
                  onKeyDown={handleTabKeyDown}
                  onClick={() => onChangeTab('chat')}
                  className={`min-h-[44px] px-3 py-1.5 rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0 ${controlTransition} ${
                    resolvedTab === 'chat'
                      ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-bold'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Chat</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng bảng biên bản và trò chuyện"
              title="Đóng (Esc)"
              className={`min-h-[44px] min-w-[44px] rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] flex items-center justify-center shrink-0 ${controlTransition}`}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 min-h-0 flex flex-col p-3 sm:p-3.5 overflow-hidden">
            <div
              id="console-panel-moves"
              role={isOnlineGame ? 'tabpanel' : undefined}
              aria-labelledby={isOnlineGame ? 'console-tab-moves' : undefined}
              hidden={resolvedTab !== 'moves'}
              className={`flex-1 min-h-0 flex flex-col gap-2.5 ${resolvedTab === 'moves' ? slideClass : ''}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold text-[var(--text-primary)] whitespace-nowrap tabular-nums">
                    Lịch sử ({moveHistory.length} nước)
                  </span>
                  {inspectMoveIndex !== null && (
                    <button
                      type="button"
                      onClick={onExitInspect}
                      className={`min-h-[44px] text-[13px] px-3 py-1.5 rounded-lg font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] whitespace-nowrap ${controlTransition}`}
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
                    title="Nước trước (Mũi tên trái)"
                    className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] disabled:opacity-40 ${controlTransition}`}
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleStepNext}
                    disabled={!canStepNext && inspectMoveIndex === null}
                    aria-label="Xem nước đi tiếp theo (Mũi tên phải)"
                    title="Nước sau (Mũi tên phải)"
                    className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] disabled:opacity-40 ${controlTransition}`}
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <div
                    role="group"
                    aria-label="Kiểu ký hiệu nước đi"
                    className="flex items-center rounded-lg p-0.5 text-[13px] border border-[var(--border-default)] bg-[var(--bg-surface-subtle)]"
                  >
                    <button
                      type="button"
                      aria-pressed={notationMode === 'full'}
                      onClick={() => setNotationMode('full')}
                      className={`min-h-[44px] px-2.5 py-1 rounded-md font-medium whitespace-nowrap ${controlTransition} ${
                        notationMode === 'full'
                          ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-bold'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      Đầy đủ
                    </button>
                    <button
                      type="button"
                      aria-pressed={notationMode === 'short'}
                      onClick={() => setNotationMode('short')}
                      className={`min-h-[44px] px-2.5 py-1 rounded-md font-medium whitespace-nowrap ${controlTransition} ${
                        notationMode === 'short'
                          ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-bold'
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
                    className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] ${controlTransition}`}
                    title="Sao chép FEN"
                  >
                    {copiedFen ? (
                      <Check className="xq-pop w-4 h-4 text-[var(--text-success)]" aria-hidden="true" />
                    ) : (
                      <Copy className="w-4 h-4 text-[var(--text-secondary)]" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-1.5 tabular-nums text-[13px] divide-y divide-[var(--border-subtle)] scrollbar-thin">
                {pairedMoves.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center p-5 text-center gap-3">
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      {variant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa'}
                      <span aria-hidden="true"> · </span>
                      <span className="tabular-nums">
                        {variant === 'jieqi' ? eloJq : eloStd} Elo
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{variant === 'jieqi' ? tierJq.tier : tierStd.tier}</span>
                    </div>
                    <p className="text-[13px] text-[var(--text-secondary)] max-w-[30ch] leading-relaxed">
                      Ván đấu chưa có nước đi nào được ghi lại. Hãy chọn một quân cờ trên bàn để đi nước khai cuộc đầu tiên.
                    </p>
                    <button
                      type="button"
                      onClick={onClose}
                      className={`min-h-[44px] px-4 py-2 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] text-[13px] font-semibold ${controlTransition}`}
                    >
                      Quay lại bàn cờ
                    </button>
                  </div>
                ) : (
                  <>
                    {pairedMoves.map((pair) => {
                      const redIdx = (pair.index - 1) * 2;
                      const blackIdx = redIdx + 1;
                      const isRedActive = currentIndex === redIdx;
                      const isBlackActive = currentIndex === blackIdx;
                      const redLabel = pair.red
                        ? notationMode === 'full'
                          ? pair.red.notation.vn
                          : pair.red.notation.vnShort
                        : '-';
                      const blackLabel = pair.black
                        ? notationMode === 'full'
                          ? pair.black.notation.vn
                          : pair.black.notation.vnShort
                        : '';
                      const notationCellLayout =
                        notationMode === 'full'
                          ? 'min-w-0 leading-snug whitespace-normal break-words'
                          : 'min-w-0 truncate';

                      return (
                        <div
                          key={pair.index}
                          className="flex items-center py-0.5 px-1.5 hover:bg-[var(--bg-surface)]"
                        >
                          <span className="w-8 shrink-0 text-[13px] tabular-nums text-[var(--text-muted)]">
                            {pair.index}.
                          </span>

                          <button
                            type="button"
                            onClick={() => onSelectMove(redIdx)}
                            title={pair.red?.notation.vn}
                            className={`flex-1 min-h-[44px] text-left px-2 py-1 rounded-md ${notationCellLayout} ${controlTransition} ${
                              isRedActive
                                ? isDark
                                  ? 'bg-[#3A1919] text-[#FCA5A5] font-semibold'
                                  : 'bg-[#FEE2E2] text-[#991B1B] font-semibold'
                                : 'text-[var(--text-danger)] hover:bg-[var(--bg-surface-active)]'
                            }`}
                          >
                            {redLabel}
                          </button>

                          <button
                            type="button"
                            onClick={() => pair.black && onSelectMove(blackIdx)}
                            disabled={!pair.black}
                            title={pair.black?.notation.vn}
                            className={`flex-1 min-h-[44px] text-left px-2 py-1 rounded-md ${notationCellLayout} ${controlTransition} ${
                              pair.black
                                ? isBlackActive
                                  ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-semibold'
                                  : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                                : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {blackLabel}
                          </button>
                        </div>
                      );
                    })}
                    <div ref={movesEndRef} />
                  </>
                )}
              </div>
            </div>

            {isOnlineGame && (
              <div
                id="console-panel-chat"
                role="tabpanel"
                aria-labelledby="console-tab-chat"
                hidden={resolvedTab !== 'chat'}
                className={`flex-1 min-h-0 flex flex-col gap-2 ${resolvedTab === 'chat' ? slideClass : ''}`}
              >
                {(roomCode || spectatorCount > 0) && (
                  <div className="px-3 py-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] flex items-center justify-between gap-2 text-[13px] shrink-0">
                    <span className="font-semibold text-[var(--text-primary)] truncate tabular-nums">
                      {roomCode ? (
                        <>
                          Phòng <span className="font-mono">#{roomCode}</span>
                        </>
                      ) : (
                        'Phòng trực tuyến'
                      )}
                    </span>
                    {spectatorCount > 0 && (
                      <span className="text-[var(--text-secondary)] shrink-0">
                        Khán giả: <span className="tabular-nums font-semibold">{spectatorCount}</span>
                      </span>
                    )}
                  </div>
                )}

                <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-3 space-y-2.5 text-sm scrollbar-thin select-text">
                  {chatMessages.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center p-4 gap-3">
                      <p className="text-[13px] text-[var(--text-secondary)] max-w-[30ch] leading-relaxed">
                        {onSendMessage
                          ? 'Phòng đấu chưa có tin nhắn nào. Hãy nhập lời chào ở ô bên dưới hoặc chọn câu chào nhanh.'
                          : 'Phòng đấu hiện chưa có tin nhắn nào và tính năng trò chuyện đang tạm khóa.'}
                      </p>
                      {onSendMessage && (
                        <div className="flex flex-col w-full gap-1.5">
                          {QUICK_GREETINGS.map((greeting) => (
                            <button
                              key={greeting}
                              type="button"
                              onClick={() => onSendMessage(greeting, true)}
                              className={`min-h-[44px] px-3 py-2 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] text-[13px] font-medium ${controlTransition}`}
                            >
                              {greeting}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      {chatMessages.map((msg) => (
                        <div key={msg.id} className="flex flex-col gap-0.5 min-w-0">
                          <span className="font-semibold text-[13px] text-[var(--text-accent)] min-w-0 [overflow-wrap:anywhere]">
                            {msg.senderName}
                          </span>
                          <span className="text-sm text-[var(--text-primary)] min-w-0 [overflow-wrap:anywhere] leading-snug">
                            {msg.text}
                          </span>
                        </div>
                      ))}
                      <div ref={chatEndRef} />
                    </>
                  )}
                </div>

                {!isSpectator && onSendReaction && (
                  <div
                    role="group"
                    aria-label="Biểu cảm nhanh trong phòng đấu"
                    className="flex items-center justify-between gap-1.5 shrink-0"
                  >
                    {QUICK_CHAT_REACTIONS.map((reaction) => (
                      <button
                        key={reaction.id}
                        type="button"
                        disabled={isReactionOnCooldown}
                        onClick={() => onSendReaction(reaction.id)}
                        aria-label={`Gửi biểu cảm ${
                          reaction.category === 'taunt' ? 'khiêu khích' : 'cầu xin'
                        }: ${reaction.label}`}
                        title={`${reaction.label}: ${reaction.shortText}`}
                        className={`flex-1 min-w-[44px] min-h-[44px] rounded-lg border bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)] flex items-center justify-center text-[18px] leading-none disabled:opacity-45 ${
                          reaction.category === 'taunt'
                            ? 'border-[var(--border-default)] hover:border-[var(--border-strong)]'
                            : 'border-[var(--border-default)] hover:border-[var(--border-interactive)]'
                        } ${controlTransition}`}
                      >
                        <span aria-hidden="true" className="xq-emoji">
                          {reaction.emoji}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                <form onSubmit={handleSendChat} className="flex gap-2 pt-1 shrink-0">
                  <label htmlFor="room-chat-input" className="sr-only">
                    Tin nhắn phòng đấu
                  </label>
                  <input
                    id="room-chat-input"
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    disabled={!onSendMessage}
                    placeholder="Nhập tin nhắn..."
                    className="flex-1 min-w-0 min-h-[44px] px-3 py-2 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] text-sm disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim() || !onSendMessage}
                    className={`min-h-[44px] px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-sm whitespace-nowrap disabled:opacity-45 ${controlTransition}`}
                  >
                    Gửi
                  </button>
                </form>
              </div>
            )}
          </div>
      </div>
    </ModalShell>
  );
}

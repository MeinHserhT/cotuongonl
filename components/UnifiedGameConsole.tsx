'use client';

import React, { useState } from 'react';
import {
  FileText,
  SlidersHorizontal,
  MessageSquare,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  Flag,
  Handshake,
  Swords,
  PlusCircle,
  LogOut,
  Copy,
  Check
} from 'lucide-react';
import { BotDifficulty, BoardTheme, MoveRecord, getRankTier } from '@/lib/xiangqi-types';
import type { ChatMessage } from '@/lib/multiplayer-types';
import { ModeVariantSelector, VariantEloStats } from './ModeVariantSelector';
import { useSlideDirection } from '@/hooks/useSlideDirection';

export type { VariantEloStats };

export interface UnifiedGameConsoleProps {
  variant?: 'standard' | 'jieqi';
  onChangeVariant?: (variant: 'standard' | 'jieqi') => void;

  eloStandard?: number;
  eloJieqi?: number;
  statsStandard?: VariantEloStats;
  statsJieqi?: VariantEloStats;
  onOpenProfile?: () => void;
  onOpenLeaderboard?: () => void;

  gameMode: 'pve-red' | 'pve-black' | 'pvp' | 'online' | null;
  onChangeGameMode: (mode: 'pve-red' | 'pve-black' | 'pvp' | 'online') => void;
  difficulty: BotDifficulty;
  onChangeDifficulty: (diff: BotDifficulty) => void;
  timeLimit?: number;
  onChangeTimeLimit?: (limit: number) => void;
  autoFlip?: boolean;
  onToggleAutoFlip?: (checked: boolean) => void;
  onUndo: () => void;
  canUndo: boolean;
  onResign: () => void;
  canResign: boolean;
  onNewGame: () => void;

  isOnlineGame: boolean;
  isGameOver: boolean;
  drawOfferedByOpponent?: boolean;
  onOfferDraw?: () => void;
  onAcceptDraw?: () => void;
  onLeaveRoom?: () => void;
  onRequestRematch?: () => void;
  rematchRequestedByOpponent?: boolean;
  myRematchRequested?: boolean;
  onCreateOnlineRoom?: () => void;

  moveHistory: MoveRecord[];
  inspectMoveIndex: number | null;
  onSelectMove: (index: number) => void;
  onExitInspect: () => void;
  theme?: BoardTheme;
  fenString?: string;
  onCopyFen: () => void;
  copiedFen: boolean;

  chatMessages?: ChatMessage[];
  onSendMessage?: (text: string, isQuick?: boolean) => void;
  spectatorCount?: number;
  isSpectator?: boolean;

  colorMode?: 'dark' | 'light';
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  isHiddenBeforeDock?: boolean;
  glassSurface?: boolean;
}

export function UnifiedGameConsole({
  variant = 'standard',
  onChangeVariant,
  eloStandard = 1200,
  eloJieqi = 1200,
  statsStandard,
  statsJieqi,
  onOpenProfile,
  onOpenLeaderboard,
  gameMode,
  onChangeGameMode,
  difficulty,
  onChangeDifficulty,
  onUndo,
  canUndo,
  onResign,
  canResign,
  onNewGame,
  isOnlineGame,
  isGameOver,
  drawOfferedByOpponent,
  onOfferDraw,
  onAcceptDraw,
  onLeaveRoom,
  onRequestRematch,
  rematchRequestedByOpponent = false,
  myRematchRequested = false,
  onCreateOnlineRoom,
  moveHistory,
  inspectMoveIndex,
  onSelectMove,
  onExitInspect,
  onCopyFen,
  copiedFen,
  chatMessages = [],
  onSendMessage,
  spectatorCount = 0,
  isSpectator = false,
  colorMode = 'dark',
  isCollapsed = false,
  onToggleCollapse,
  isHiddenBeforeDock = false,
  glassSurface = false
}: UnifiedGameConsoleProps) {
  const isDark = colorMode !== 'light';
  const [activeTab, setActiveTab] = useState<'moves' | 'controls' | 'chat'>('controls');
  const slideClass = useSlideDirection(['controls', 'moves', 'chat'].indexOf(activeTab));
  const [notationMode, setNotationMode] = useState<'full' | 'short'>('full');
  const [chatInput, setChatInput] = useState('');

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
  const canStepNext = moveHistory.length > 0 && inspectMoveIndex !== null && inspectMoveIndex < moveHistory.length - 1;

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
      ? 'border-[#4A3A2B]/80 bg-[#1B1510]/84 backdrop-blur-md shadow-[0_12px_34px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.06)]'
      : 'border-[#B9D1C9]/85 bg-white/84 backdrop-blur-md shadow-[0_12px_30px_rgba(12,48,38,0.15),inset_0_1px_0_rgba(255,255,255,0.65)]'
    : `border-[var(--border-default)] bg-[var(--bg-surface)] ${!isDark ? 'shadow-xs' : ''}`;

  return (
    <div
      data-pond-solid="true"
      className={`relative mx-auto rounded-xl border text-[var(--text-primary)] flex flex-col transition-[opacity,transform] duration-200 ease-out select-none overflow-hidden shrink-0 w-full ${surfaceClass} ${
        isCollapsed
          ? 'xq-console-panel-collapsed'
          : 'xq-console-panel-expanded'
      } ${
        isHiddenBeforeDock
          ? 'opacity-0 invisible pointer-events-none scale-[0.97]'
          : 'opacity-100 visible scale-100'
      }`}
    >
      {isCollapsed ? (
        <div className="w-full h-full flex items-center xq-console-rail">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Mở rộng bảng điều khiển"
            className="min-h-[44px] min-w-[44px] px-2 rounded-lg transition-colors flex items-center justify-center gap-1.5 hover:bg-[var(--bg-surface-active)] text-[var(--text-accent)]"
            title="Mở rộng bảng điều khiển"
          >
            <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            <span className="text-xs font-semibold xq-only-portrait">Mở bảng điều khiển</span>
          </button>

          <div className="flex items-center gap-1.5 xq-console-rail-icons">
            <button
              type="button"
              onClick={() => {
                setActiveTab('moves');
                onToggleCollapse?.();
              }}
              aria-label="Mở biên bản ván đấu"
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg transition-colors ${
                activeTab === 'moves'
                  ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
              }`}
              title="Biên bản ván đấu"
            >
              <FileText className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('controls');
                onToggleCollapse?.();
              }}
              aria-label="Mở thao tác và cài đặt"
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg transition-colors ${
                activeTab === 'controls'
                  ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
              }`}
              title="Thao tác & Cài đặt"
            >
              <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            </button>

            {isOnlineGame && (
              <button
                type="button"
                onClick={() => {
                  setActiveTab('chat');
                  onToggleCollapse?.();
                }}
                aria-label="Mở trò chuyện phòng đấu"
                className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg relative transition-colors ${
                  activeTab === 'chat'
                    ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                }`}
                title="Trò chuyện"
              >
                <MessageSquare className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="w-full h-full min-h-0 flex flex-col">
          <div className="px-3 py-2 border-b border-[var(--border-default)] flex items-center justify-between shrink-0 gap-2">
            <div
              role="tablist"
              aria-label="Mục bảng điều khiển"
              className="flex items-center p-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-xs font-semibold overflow-x-auto scrollbar-none"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'controls'}
                onClick={() => setActiveTab('controls')}
                className={`min-h-[38px] px-2.5 py-1.5 rounded-sm transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeTab === 'controls'
                    ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-bold shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Điều khiển</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'moves'}
                onClick={() => setActiveTab('moves')}
                className={`min-h-[38px] px-2.5 py-1.5 rounded-sm transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  activeTab === 'moves'
                    ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-bold shadow-2xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Biên bản</span>
              </button>

              {isOnlineGame && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'chat'}
                  onClick={() => setActiveTab('chat')}
                  className={`min-h-[38px] px-2.5 py-1.5 rounded-sm transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                    activeTab === 'chat'
                      ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-bold shadow-2xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Chat</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {onToggleCollapse && (
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  aria-label="Thu gọn bảng điều khiển"
                  className="min-h-[44px] min-w-[44px] rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-colors flex items-center justify-center"
                  title="Thu gọn bảng điều khiển"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>

          <div
            className={`px-3 py-2 border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] shrink-0 ${
              isOnlineGame
                ? 'flex items-center justify-between gap-2'
                : 'grid grid-cols-3 gap-2'
            }`}
          >
            {isOnlineGame ? (
              isSpectator ? (
                <div className="w-full flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <span className="w-2 h-2 rounded-full bg-[var(--accent)] shrink-0" />
                    <span>Chế độ Khán giả</span>
                  </span>
                  {onLeaveRoom && (
                    <button
                      type="button"
                      onClick={onLeaveRoom}
                      className="min-h-[44px] py-1.5 px-3 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Rời phòng</span>
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {drawOfferedByOpponent ? (
                    <button
                      type="button"
                      onClick={onAcceptDraw}
                      className="flex-1 min-h-[44px] py-2 px-3 rounded-lg bg-[#047857] hover:bg-[#065F46] text-white font-bold text-xs transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      <Handshake className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Đồng ý hòa</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onOfferDraw}
                      disabled={isGameOver}
                      className="flex-1 min-h-[44px] py-2 px-3 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40"
                    >
                      <Handshake className="w-3.5 h-3.5 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
                      <span>Cầu hòa</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onResign}
                    disabled={!canResign}
                    className={`flex-1 min-h-[44px] py-2 px-3 rounded-lg border text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40 ${
                      isDark
                        ? 'border-red-500/50 bg-red-950/40 text-red-200 hover:bg-red-950/70'
                        : 'border-red-300 bg-red-50 text-[#991B1B] hover:bg-red-100'
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Xin thua</span>
                  </button>

                  {isGameOver && (
                    <button
                      type="button"
                      onClick={onRequestRematch}
                      disabled={myRematchRequested}
                      className="flex-1 min-h-[44px] py-2 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-xs transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40"
                    >
                      <Swords className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">
                        {rematchRequestedByOpponent ? 'Chấp nhận đấu lại' : 'Đấu lại'}
                      </span>
                    </button>
                  )}
                </>
              )
            ) : (
              <>
                <button
                  type="button"
                  onClick={onUndo}
                  disabled={!canUndo}
                  className="w-full min-h-[44px] py-2 px-2 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] text-xs font-semibold disabled:opacity-40 transition-colors flex items-center justify-center gap-1 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
                  <span className="truncate">Hoãn nước</span>
                </button>

                <button
                  type="button"
                  onClick={onResign}
                  disabled={!canResign}
                  className={`w-full min-h-[44px] py-2 px-2 rounded-lg border text-xs font-semibold disabled:opacity-40 transition-colors flex items-center justify-center gap-1 whitespace-nowrap shrink-0 ${
                    isDark
                      ? 'border-red-500/50 bg-red-950/40 text-red-200 hover:bg-red-950/70'
                      : 'border-red-300 bg-red-50 text-[#991B1B] hover:bg-red-100'
                  }`}
                >
                  <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Xin thua</span>
                </button>

                <button
                  type="button"
                  onClick={onNewGame}
                  className="w-full min-h-[44px] py-2 px-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-xs transition-colors flex items-center justify-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Swords className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">Ván mới</span>
                </button>
              </>
            )}
          </div>

          <div key={activeTab} className={`flex-1 min-h-0 flex flex-col p-3.5 overflow-y-auto overscroll-contain ${slideClass}`}>
            {activeTab === 'moves' && (
              <div className="flex flex-col space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-[var(--text-primary)]">
                      Lịch sử ({moveHistory.length} nước)
                    </span>
                    {inspectMoveIndex !== null && (
                      <button
                        type="button"
                        onClick={onExitInspect}
                        className="min-h-[36px] text-xs px-2.5 py-1 rounded-lg font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] transition-colors"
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
                        className={`min-h-[36px] px-2 py-1 rounded-md font-medium transition-colors ${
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
                        className={`min-h-[36px] px-2 py-1 rounded-md font-medium transition-colors ${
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

                <div className="h-[300px] sm:h-[340px] overflow-y-auto rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-1.5 font-mono tabular-nums text-xs divide-y divide-[var(--border-subtle)] scrollbar-thin">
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
                    pairedMoves.map((pair) => {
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
                            className={`flex-1 text-left px-2 py-0.5 rounded transition-colors truncate ${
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
                            className={`flex-1 text-left px-2 py-0.5 rounded transition-colors truncate ${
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
                    })
                  )}
                </div>
              </div>
            )}

            {activeTab === 'controls' && (
              <div className="flex flex-col gap-3 select-none">
                {isOnlineGame && (
                  <div className="p-2.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] flex items-center justify-between gap-2 shrink-0">
                    <div className="min-w-0 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
                      <div className="truncate text-xs">
                        <span className="font-semibold">Phòng trực tuyến</span>
                        {spectatorCount > 0 && (
                          <span className="text-[var(--text-secondary)]">
                            {' '}
                            · Khán giả: {spectatorCount}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-1.5 shrink-0">
                      {onCreateOnlineRoom && (
                        <button
                          type="button"
                          onClick={onCreateOnlineRoom}
                          className="py-1.5 px-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-xs transition-colors flex items-center gap-1 whitespace-nowrap"
                        >
                          <PlusCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Tạo phòng</span>
                        </button>
                      )}
                      {onLeaveRoom && (
                        <button
                          type="button"
                          onClick={onLeaveRoom}
                          className="py-1.5 px-2.5 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] text-xs font-medium transition-colors flex items-center gap-1 whitespace-nowrap"
                        >
                          <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Rời phòng</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <ModeVariantSelector
                  variant={variant}
                  onChangeVariant={onChangeVariant}
                  gameMode={gameMode}
                  onSelectOnline={() => onChangeGameMode('online')}
                  onSelectPvP={() => onChangeGameMode('pvp')}
                  onSelectPvE={(side) => onChangeGameMode(side)}
                  difficulty={difficulty}
                  onChangeDifficulty={onChangeDifficulty}
                  eloStandard={eloStandard}
                  eloJieqi={eloJieqi}
                  statsStandard={statsStandard}
                  statsJieqi={statsJieqi}
                  onOpenProfile={onOpenProfile}
                  onOpenLeaderboard={onOpenLeaderboard}
                  hideModeButtons={isOnlineGame}
                  colorMode={colorMode}
                />
              </div>
            )}

            {activeTab === 'chat' && isOnlineGame && (
              <div className="flex flex-col space-y-2">
                <div className="h-[280px] sm:h-[320px] overflow-y-auto rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] p-2.5 space-y-2 text-xs scrollbar-thin">
                  {chatMessages.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-xs text-center p-3 text-[var(--text-secondary)]">
                      Chưa có tin nhắn trong phòng. Hãy gửi lời chào đến đối thủ.
                    </div>
                  ) : (
                    chatMessages.map((msg) => (
                      <div key={msg.id} className="flex flex-col text-xs">
                        <span className="font-semibold text-[11px] text-[var(--text-accent)]">
                          {msg.senderName}
                        </span>
                        <span className="text-[var(--text-primary)]">{msg.text}</span>
                      </div>
                    ))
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
                    className="flex-1 px-3 py-2 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] text-xs"
                  />
                  <button
                    type="submit"
                    className="px-3.5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-xs transition-colors whitespace-nowrap"
                  >
                    Gửi
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}


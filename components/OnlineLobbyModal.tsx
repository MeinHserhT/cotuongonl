'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Swords,
  Copy,
  Check,
  RefreshCw,
  Users,
  PlusCircle,
  KeyRound,
  Share2,
  Clock,
  ShieldAlert,
  Loader2,
  Trophy,
  Flame,
  Eye,
  Layers,
  WifiOff
} from 'lucide-react';
import { PublicRoomSummary, RoomState, LeaderboardEntry } from '@/lib/multiplayer-types';
import { PieceColor, BoardTheme, getRankTier, GameVariant } from '@/lib/xiangqi-types';
import { ModalShell } from './ui/ModalShell';

interface OnlineLobbyModalProps {
  isOpen: boolean;
  onClose: () => void;
  publicRooms: PublicRoomSummary[];
  leaderboard: LeaderboardEntry[];
  isLoadingRooms: boolean;
  isLoadingLeaderboard: boolean;
  onRefreshRooms: () => void;
  onRefreshLeaderboard: () => void;
  onCreateRoom: (hostName: string, hostColor: 'r' | 'b' | 'random', timeLimit: number, isPublic: boolean, isRanked?: boolean, playerElo?: number, variant?: GameVariant, matchmake?: boolean) => void;
  onJoinRoom: (roomCode: string, playerName: string, asSpectator?: boolean, playerElo?: number) => void;
  onLeaveRoom: () => void;
  roomState: RoomState | null;
  myColor: PieceColor | null;
  errorMessage: string | null;
  onClearError: () => void;
  isConnected?: boolean;
  onReconnect?: () => void;
  theme?: BoardTheme;
  userElo?: number;
  eloStandard?: number;
  eloJieqi?: number;
  defaultVariant?: GameVariant;
  initialTab?: 'lobby' | 'ranked' | 'create' | 'leaderboard' | 'code';
  initialRoomCode?: string;
  colorMode?: 'dark' | 'light';
}

export function OnlineLobbyModal({
  isOpen,
  onClose,
  publicRooms,
  leaderboard,
  isLoadingRooms,
  isLoadingLeaderboard,
  onRefreshRooms,
  onRefreshLeaderboard,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  roomState,
  myColor,
  errorMessage,
  onClearError,
  isConnected = true,
  onReconnect,
  theme = 'imperial',
  userElo,
  eloStandard,
  eloJieqi,
  defaultVariant = 'standard',
  initialTab,
  initialRoomCode,
  colorMode = 'dark'
}: OnlineLobbyModalProps) {
  const isDark = colorMode !== 'light';
  const [activeTab, setActiveTab] = useState<'lobby' | 'ranked' | 'create' | 'leaderboard' | 'code'>(() => initialTab || 'ranked');
  const [inputCode, setInputCode] = useState(() => initialRoomCode || '');
  const [prevIsOpen, setPrevIsOpen] = useState(isOpen);
  if (isOpen !== prevIsOpen) {
    setPrevIsOpen(isOpen);
    if (isOpen) {
      setActiveTab(initialTab || 'ranked');
      if (initialRoomCode) {
        setInputCode(initialRoomCode);
      }
    }
  }
  const [isJoining, setIsJoining] = useState(false);
  const [playerName, setPlayerName] = useState('Kỳ Thủ Lạc Hồng');
  const [playerElo, setPlayerElo] = useState<number>(1200);

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const savedName = localStorage.getItem('xq_player_name');
        if (savedName) setPlayerName(savedName);
        const savedElo = localStorage.getItem('xq_player_elo');
        if (savedElo) setPlayerElo(parseInt(savedElo, 10));
      } catch {
        // ignore
      }
    });
  }, []);

  const currentEloStd = eloStandard ?? userElo ?? playerElo;
  const currentEloJq = eloJieqi ?? 1200;
  const rankStd = getRankTier(currentEloStd, isDark);
  const rankJq = getRankTier(currentEloJq, isDark);

  const [rankedVariant, setRankedVariant] = useState<GameVariant>(() => defaultVariant || 'standard');
  const [leaderboardVariant, setLeaderboardVariant] = useState<GameVariant>(() => defaultVariant || 'standard');
  const [selectedVariant, setSelectedVariant] = useState<GameVariant>(() => defaultVariant || 'standard');

  const activeRankedElo = rankedVariant === 'jieqi' ? currentEloJq : currentEloStd;
  const currentElo = activeRankedElo;
  const myRank = rankedVariant === 'jieqi' ? rankJq : rankStd;

  const [hostColor, setHostColor] = useState<'r' | 'b' | 'random'>('random');
  const [timeLimit, setTimeLimit] = useState<number>(900);
  const [isPublic, setIsPublic] = useState(true);
  const [isRanked, setIsRanked] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [isSearchingMatch, setIsSearchingMatch] = useState(false);
  const [searchSeconds, setSearchSeconds] = useState(0);

  const isZen = theme === 'zen';
  const isWaitingRoom = roomState !== null && !roomState.isGameStarted && !roomState.isGameOver;
  const isRankedSearching = isSearchingMatch || (activeTab === 'ranked' && isWaitingRoom);

  useEffect(() => {
    if (errorMessage || roomState) {
      const timer = setTimeout(() => setIsJoining(false), 0);
      return () => clearTimeout(timer);
    }
  }, [errorMessage, roomState]);

  useEffect(() => {
    if (!isOpen || errorMessage || roomState?.isGameStarted) {
      const timer = setTimeout(() => {
        setIsSearchingMatch(false);
        setSearchSeconds(0);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [isOpen, errorMessage, roomState?.isGameStarted]);

  useEffect(() => {
    if (!isRankedSearching) return;
    const interval = setInterval(() => {
      setSearchSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isRankedSearching]);

  const handleNameChange = (val: string) => {
    setPlayerName(val);
    try {
      localStorage.setItem('xq_player_name', val);
    } catch {
      // ignore
    }
  };

  const handleCodeChange = (raw: string) => {
    const match = raw.match(/room=([A-Za-z0-9]{6})/i);
    if (match) {
      setInputCode(match[1].toUpperCase());
      return;
    }
    const cleaned = raw.replace(/[^A-Za-z0-9]/g, '').slice(0, 6).toUpperCase();
    setInputCode(cleaned);
  };

  const handleJoin = (asSpectator = false) => {
    const code = inputCode.trim().toUpperCase();
    if (code.length !== 6 || isJoining) return;
    setIsJoining(true);
    onClearError();
    onJoinRoom(code, playerName, asSpectator, currentElo);
    setTimeout(() => setIsJoining(false), 5000);
  };

  const copyTextSafe = (text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    } else if (typeof document !== 'undefined') {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {}
    }
  };

  const handleCopyCode = (code: string) => {
    copyTextSafe(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyLink = (code: string) => {
    const url = `${window.location.origin}${window.location.pathname}?room=${code}`;
    copyTextSafe(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
    if (typeof navigator !== 'undefined' && navigator.share && window.matchMedia('(max-width: 767px)').matches) {
      navigator.share({
        title: 'Cờ Tướng - Xiangqi Master',
        text: `Mời bạn vào bàn cờ #${code} đấu Cờ Tướng cùng mình!`,
        url
      }).catch(() => {});
    }
  };

  const formatSearchTimer = (secs: number) => {
    const mins = Math.floor(secs / 60).toString().padStart(2, '0');
    const rem = (secs % 60).toString().padStart(2, '0');
    return `${mins}:${rem}`;
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      titleId="online-lobby-title"
      panelClassName="rounded-xl border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl flex flex-col max-h-[90dvh] overscroll-contain"
    >
      <div className="px-5 py-3.5 border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-accent)]">
            <Swords className="w-4 h-4" aria-hidden="true" />
          </div>
          <h2
            id="online-lobby-title"
            className="text-base sm:text-lg font-heading font-bold tracking-wide text-[var(--text-primary)]"
          >
            Đấu Cờ Tướng Trực Tuyến
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng sảnh đấu trực tuyến"
          className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-colors"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {!isConnected && (
        <div
          role="alert"
          className="mx-5 mt-2.5 p-2.5 rounded-xl bg-amber-950/90 border border-amber-500/70 text-xs text-amber-100 flex items-center justify-between gap-2 shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            <WifiOff className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            <span>Mất kết nối máy chủ trực tuyến. Một số thao tác có thể không phản hồi.</span>
          </div>
          {onReconnect && (
            <button
              type="button"
              onClick={onReconnect}
              className="px-3 py-1.5 rounded-lg bg-[#D97706] hover:bg-[#F59E0B] text-[#120E0A] font-bold text-xs shrink-0 transition-colors"
            >
              Kết nối lại
            </button>
          )}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mx-5 mt-2.5 p-2.5 rounded-xl bg-red-950/90 border border-red-500/70 text-xs text-red-100 flex items-center justify-between gap-2 shrink-0"
        >
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-300 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={onClearError}
            aria-label="Đóng thông báo lỗi"
            className="p-1 rounded text-red-200 hover:text-white font-bold"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {isWaitingRoom && activeTab !== 'ranked' ? (
        <div className="p-6 flex-1 flex flex-col items-center justify-center text-center space-y-5">
          <div className="w-14 h-14 rounded-full border-2 border-dashed border-[var(--border-strong)] flex items-center justify-center animate-spin text-[var(--text-accent)]">
            <Loader2 className="w-7 h-7" aria-hidden="true" />
          </div>

          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-heading font-bold text-[var(--text-primary)]">
              Đang chờ đối thủ vào bàn...
            </h3>
            <p className="text-xs max-w-sm text-[var(--text-secondary)]">
              Hãy chia sẻ mã phòng hoặc gửi link mời cho bạn bè để bắt đầu trận đấu.
            </p>
          </div>

          <div className="w-full max-w-sm p-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] flex flex-col items-center gap-2.5">
            <span className="text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">
              Mã phòng của bạn
            </span>
            <div className="text-3xl sm:text-4xl font-mono font-black tracking-widest text-[var(--text-accent)]">
              {roomState.roomCode}
            </div>

            <div className="flex items-center gap-2 w-full pt-1">
              <button
                type="button"
                onClick={() => handleCopyCode(roomState.roomCode)}
                className="flex-1 py-2 px-3 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] text-xs font-bold transition-all flex items-center justify-center gap-1.5"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-[var(--text-success)]" aria-hidden="true" /> : <Copy className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{copiedCode ? 'Đã sao chép' : 'Sao chép mã'}</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopyLink(roomState.roomCode)}
                className="flex-1 py-2 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] text-xs font-bold transition-all flex items-center justify-center gap-1.5"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5" aria-hidden="true" /> : <Share2 className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>{copiedLink ? 'Đã chép link' : 'Gửi link mời'}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-[var(--text-secondary)]">
            <span className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[var(--text-accent)]" aria-hidden="true" />
              Thời gian: <strong className="text-[var(--text-primary)]">15 phút cố định (60s/nước)</strong>
            </span>
            <span>·</span>
            <span>
              Cầm quân: <strong className={myColor === 'r' ? 'text-[var(--text-danger)]' : 'text-[var(--text-primary)]'}>{myColor === 'r' ? 'Quân Đỏ' : 'Quân Đen'}</strong>
            </span>
          </div>

          <button
            type="button"
            onClick={onLeaveRoom}
            className={`py-2 px-6 rounded-lg border text-xs font-semibold transition-colors ${
              isDark
                ? 'border-red-500/60 bg-red-950/50 hover:bg-red-900/60 text-red-200'
                : 'border-red-300 bg-red-50 hover:bg-red-100 text-[#991B1B]'
            }`}
          >
            Hủy phòng chờ
          </button>
        </div>
      ) : (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div
            role="tablist"
            aria-label="Các mục sảnh trực tuyến"
            className="px-3 sm:px-4 pt-2.5 pb-2 border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] grid grid-cols-5 gap-1 sm:gap-1.5 shrink-0 w-full"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ranked'}
              onClick={() => setActiveTab('ranked')}
              className={`py-2 px-1 sm:px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 sm:gap-1.5 w-full text-center ${
                activeTab === 'ranked'
                  ? 'bg-[var(--accent)] text-[var(--text-inverse)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] border border-[var(--border-default)] bg-[var(--bg-surface)]'
              }`}
            >
              <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Xếp Hạng</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'create'}
              onClick={() => setActiveTab('create')}
              className={`py-2 px-1 sm:px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 sm:gap-1.5 w-full text-center ${
                activeTab === 'create'
                  ? 'bg-[var(--accent)] text-[var(--text-inverse)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] border border-[var(--border-default)] bg-[var(--bg-surface)]'
              }`}
            >
              <PlusCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Tạo phòng</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'lobby'}
              onClick={() => setActiveTab('lobby')}
              className={`py-2 px-1 sm:px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 sm:gap-1.5 w-full text-center ${
                activeTab === 'lobby'
                  ? 'bg-[var(--accent)] text-[var(--text-inverse)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] border border-[var(--border-default)] bg-[var(--bg-surface)]'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Phòng chờ</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'leaderboard'}
              onClick={() => {
                setActiveTab('leaderboard');
                onRefreshLeaderboard();
              }}
              className={`py-2 px-1 sm:px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 sm:gap-1.5 w-full text-center ${
                activeTab === 'leaderboard'
                  ? 'bg-[var(--accent)] text-[var(--text-inverse)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] border border-[var(--border-default)] bg-[var(--bg-surface)]'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">BXH</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'code'}
              onClick={() => setActiveTab('code')}
              className={`py-2 px-1 sm:px-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1 sm:gap-1.5 w-full text-center ${
                activeTab === 'code'
                  ? 'bg-[var(--accent)] text-[var(--text-inverse)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] border border-[var(--border-default)] bg-[var(--bg-surface)]'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Nhập mã</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {activeTab === 'lobby' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span>Các bàn cờ đang mở tìm đối thủ hoặc đang thi đấu:</span>
                  <button
                    type="button"
                    onClick={onRefreshRooms}
                    disabled={isLoadingRooms}
                    className="flex items-center gap-1 text-[var(--text-accent)] hover:underline font-semibold disabled:opacity-50 shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingRooms ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>Làm mới</span>
                  </button>
                </div>

                {isLoadingRooms ? (
                  <div className="py-12 flex flex-col items-center justify-center text-center space-y-2 text-[var(--text-muted)] text-xs" role="status" aria-live="polite">
                    <Loader2 className="w-6 h-6 animate-spin text-[var(--text-accent)]" aria-hidden="true" />
                    <span>Đang tải danh sách phòng chờ...</span>
                  </div>
                ) : publicRooms.length > 0 ? (
                  <div className="space-y-2.5">
                    {publicRooms.map((room) => {
                      const isFull = room.openSide === null;
                      return (
                        <div
                          key={room.roomCode}
                          className="p-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-elevated)] hover:border-[var(--border-strong)] transition-all flex items-center justify-between gap-3"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center flex-wrap gap-1.5">
                              <span className="font-bold text-sm truncate text-[var(--text-primary)]">
                                {room.hostName}
                              </span>
                              <span className="text-[11px] px-1.5 py-0.5 rounded font-semibold border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]">
                                {room.variant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa'}
                              </span>
                              <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[var(--text-accent)] font-bold">
                                {room.hostElo} Elo
                              </span>
                              {room.isRanked && (
                                <span className="text-[11px] px-1.5 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-semibold">
                                  Xếp Hạng
                                </span>
                              )}
                            </div>
                            <div className="flex items-center flex-wrap gap-2 text-xs text-[var(--text-muted)]">
                              <span className="flex items-center gap-1 font-mono tabular-nums text-[var(--text-secondary)] font-semibold">
                                <Clock className="w-3 h-3 text-[var(--text-accent)]" aria-hidden="true" />
                                15 phút · 60s/nước
                              </span>
                              <span>·</span>
                              {isFull ? (
                                <span className="text-[var(--text-success)] font-semibold">
                                  Đang thi đấu
                                </span>
                              ) : (
                                <span className="text-[var(--text-secondary)] font-medium">
                                  Bốc thăm màu quân (50/50)
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {!isFull && (
                              <button
                                type="button"
                                disabled={isJoining}
                                onClick={() => {
                                  setIsJoining(true);
                                  onClearError();
                                  onJoinRoom(room.roomCode, playerName, false, currentElo);
                                  setTimeout(() => setIsJoining(false), 5000);
                                }}
                                className="py-2 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-xs transition-colors shadow-sm disabled:opacity-50"
                              >
                                Vào chơi
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={isJoining}
                              onClick={() => {
                                setIsJoining(true);
                                onClearError();
                                onJoinRoom(room.roomCode, playerName, true, currentElo);
                                setTimeout(() => setIsJoining(false), 5000);
                              }}
                              aria-label={`Xem trận đấu của ${room.hostName}`}
                              className="py-2 px-2.5 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] text-xs font-semibold flex items-center gap-1 transition-colors"
                              title="Vào xem trận đấu với tư cách khán giả"
                            >
                              <Eye className="w-3.5 h-3.5 text-[var(--text-accent)]" aria-hidden="true" />
                              <span className="hidden sm:inline">Xem</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="py-10 flex flex-col items-center justify-center text-center space-y-3">
                    <div className="w-12 h-12 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] flex items-center justify-center">
                      <Users className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <div className="space-y-1">
                      <p className="text-sm font-bold text-[var(--text-primary)]">Chưa có phòng công khai nào</p>
                      <p className="text-xs max-w-xs text-[var(--text-secondary)]">
                        Tạo bàn cờ mới hoặc vào hàng chờ Xếp Hạng để ghép trận ngay.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('create')}
                      className="py-2 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)] text-xs font-bold transition-colors hover:bg-[var(--bg-surface-subtle)]"
                    >
                      Tạo bàn cờ ngay
                    </button>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'ranked' && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-accent)]">
                    <Flame className="w-4 h-4" aria-hidden="true" />
                    <span>Chọn Thể Loại Đấu Xếp Hạng & Điểm Elo Riêng</span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      aria-pressed={rankedVariant === 'standard'}
                      onClick={() => setRankedVariant('standard')}
                      className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden ${
                        rankedVariant === 'standard'
                          ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] ring-1 ring-[var(--border-strong)]'
                          : 'border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold flex items-center gap-1.5 text-[var(--text-accent)]">
                          <Swords className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Cờ Ngửa</span>
                        </span>
                        {rankedVariant === 'standard' ? (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--accent)] text-[var(--text-inverse)] uppercase tracking-wide">
                            Đang chọn
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold underline text-[var(--text-secondary)]">
                            Chọn đấu
                          </span>
                        )}
                      </div>

                      <div className="flex items-baseline justify-between mb-1">
                        <div className="flex items-baseline gap-1">
                          <span className="text-2xl font-black font-mono tabular-nums leading-none text-[var(--text-primary)]">
                            {currentEloStd}
                          </span>
                          <span className="text-xs text-[var(--text-muted)]">Elo</span>
                        </div>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border flex items-center gap-1 ${rankStd.colorClass}`}>
                          <span>{rankStd.badge}</span>
                          <span>{rankStd.tier}</span>
                        </span>
                      </div>

                      <div className="space-y-0.5">
                        <div className="flex justify-between text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                          <span>Tiến trình</span>
                          <span>{currentEloStd} / {rankStd.nextThreshold}</span>
                        </div>
                        <div className="h-1.5 rounded-full overflow-hidden bg-[var(--bg-surface)]">
                          <div
                            className="h-full bg-[var(--accent)] rounded-full transition-all duration-300"
                            style={{ width: `${rankStd.progressPercent}%` }}
                          />
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      aria-pressed={rankedVariant === 'jieqi'}
                      onClick={() => setRankedVariant('jieqi')}
                      className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden ${
                        rankedVariant === 'jieqi'
                          ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] ring-1 ring-[var(--border-strong)]'
                          : 'border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-bold flex items-center gap-1.5 text-[var(--text-accent)]">
                          <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Cờ Úp</span>
                        </span>
                        {rankedVariant === 'jieqi' ? (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[var(--accent)] text-[var(--text-inverse)] uppercase tracking-wide">
                            Đang chọn
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold underline text-[var(--text-secondary)]">
                            Chọn đấu
                          </span>
                        )}
                      </div>

                      <div className="flex items-baseline justify-between mb-1">
                        <div className="flex items-baseline gap-1">
                          <span className="text-2xl font-black font-mono tabular-nums leading-none text-[var(--text-primary)]">
                            {currentEloJq}
                          </span>
                          <span className="text-xs text-[var(--text-muted)]">Elo</span>
                        </div>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border flex items-center gap-1 ${rankJq.colorClass}`}>
                          <span>{rankJq.badge}</span>
                          <span>{rankJq.tier}</span>
                        </span>
                      </div>

                      <div className="space-y-0.5">
                        <div className="flex justify-between text-[11px] text-[var(--text-muted)] font-mono tabular-nums">
                          <span>Tiến trình</span>
                          <span>{currentEloJq} / {rankJq.nextThreshold}</span>
                        </div>
                        <div className="h-1.5 rounded-full overflow-hidden bg-[var(--bg-surface)]">
                          <div
                            className="h-full bg-[var(--accent)] rounded-full transition-all duration-300"
                            style={{ width: `${rankJq.progressPercent}%` }}
                          />
                        </div>
                      </div>
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="lobby-ranked-player-name"
                    className="block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Tên hiển thị thi đấu
                  </label>
                  <input
                    id="lobby-ranked-player-name"
                    type="text"
                    value={playerName}
                    onChange={(e) => handleNameChange(e.target.value)}
                    maxLength={24}
                    className="w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface-elevated)] border border-[var(--border-interactive)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] transition-colors"
                    placeholder="Nhập tên..."
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (isRankedSearching) {
                      setIsSearchingMatch(false);
                      setSearchSeconds(0);
                      onLeaveRoom();
                    } else {
                      onClearError();
                      setSearchSeconds(0);
                      setIsSearchingMatch(true);
                      onCreateRoom(playerName, 'random', 900, true, true, activeRankedElo, rankedVariant, true);
                    }
                  }}
                  className="relative overflow-hidden w-full py-3.5 px-4 rounded-lg font-bold text-sm transition-all flex flex-col items-center justify-center gap-1 shadow-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)]"
                >
                  {isRankedSearching ? (
                    <>
                      <span className="flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>
                          {`Đang Tìm Đối Thủ ${rankedVariant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa'}... (${formatSearchTimer(searchSeconds)})`}
                        </span>
                      </span>
                      <span className="text-xs font-medium opacity-90">
                        {roomState?.roomCode
                          ? `Bàn chờ #${roomState.roomCode} · Đang ghép đối thủ trên máy chủ (Nhấn để Hủy)`
                          : 'Đang phát tín hiệu lên máy chủ ghép trận... (Nhấn để Hủy)'}
                      </span>
                    </>
                  ) : (
                    <span className="flex items-center justify-center gap-2">
                      <Flame className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {rankedVariant === 'jieqi'
                          ? `Tìm Trận Đấu Xếp Hạng Cờ Úp (${currentEloJq} Elo)`
                          : `Tìm Trận Đấu Xếp Hạng Cờ Ngửa (${currentEloStd} Elo)`}
                      </span>
                    </span>
                  )}
                </button>

                {isRankedSearching && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="p-3.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] text-xs space-y-2.5 transition-all"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-bold text-[var(--text-success)]">
                        <span>
                          {roomState?.roomCode
                            ? `Hàng chờ máy chủ hoạt động · Mã bàn: #${roomState.roomCode}`
                            : 'Đang đồng bộ hàng chờ máy chủ...'}
                        </span>
                      </div>
                      {roomState?.roomCode && (
                        <button
                          type="button"
                          onClick={() => handleCopyCode(roomState.roomCode)}
                          className="px-2.5 py-1.5 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] text-xs font-bold flex items-center gap-1"
                        >
                          {copiedCode ? <Check className="w-3 h-3 text-[var(--text-success)]" aria-hidden="true" /> : <Copy className="w-3 h-3" aria-hidden="true" />}
                          <span>{copiedCode ? 'Đã chép mã' : `Chép mã #${roomState.roomCode}`}</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'create' && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="lobby-create-player-name"
                    className="block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Tên của bạn
                  </label>
                  <input
                    id="lobby-create-player-name"
                    type="text"
                    value={playerName}
                    onChange={(e) => handleNameChange(e.target.value)}
                    maxLength={24}
                    className="w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface-elevated)] border border-[var(--border-interactive)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] transition-colors"
                    placeholder="Nhập tên..."
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Thể loại cờ
                  </span>
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)]">
                    <button
                      type="button"
                      aria-pressed={selectedVariant === 'standard'}
                      onClick={() => setSelectedVariant('standard')}
                      className={`py-2 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                        selectedVariant === 'standard'
                          ? 'bg-[var(--accent)] text-[var(--text-inverse)] shadow-xs'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                      }`}
                    >
                      <Swords className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Cờ Ngửa</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={selectedVariant === 'jieqi'}
                      onClick={() => setSelectedVariant('jieqi')}
                      className={`py-2 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                        selectedVariant === 'jieqi'
                          ? 'bg-[var(--accent)] text-[var(--text-inverse)] shadow-xs'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Cờ Úp</span>
                    </button>
                  </div>
                </div>

                <label
                  htmlFor="lobby-room-public"
                  className="flex items-center justify-between p-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] cursor-pointer"
                >
                  <div className="space-y-0.5">
                    <span className="text-xs font-semibold text-[var(--text-primary)] block">Phòng công khai</span>
                    <span className="text-xs text-[var(--text-muted)] block">Hiển thị trong sảnh chờ trực tuyến</span>
                  </div>
                  <input
                    id="lobby-room-public"
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                    className="w-4 h-4 rounded accent-[var(--accent)] cursor-pointer"
                  />
                </label>

                <button
                  type="button"
                  onClick={() => onCreateRoom(playerName, 'random', 900, isPublic, true, currentElo, selectedVariant)}
                  className="w-full py-2.5 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-sm transition-colors flex items-center justify-center gap-2"
                >
                  <Swords className="w-4 h-4" aria-hidden="true" />
                  <span>{selectedVariant === 'jieqi' ? 'Tạo phòng Cờ Úp (15 phút, 60s/nước)' : 'Tạo phòng Cờ Ngửa (15 phút, 60s/nước)'}</span>
                </button>
              </div>
            )}

            {activeTab === 'leaderboard' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)]">
                  <button
                    type="button"
                    aria-pressed={leaderboardVariant === 'standard'}
                    onClick={() => setLeaderboardVariant('standard')}
                    className={`py-2 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                      leaderboardVariant === 'standard'
                        ? 'bg-[var(--accent)] text-[var(--text-inverse)] shadow-sm'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                    }`}
                  >
                    <Swords className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>BXH Cờ Ngửa ({currentEloStd})</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={leaderboardVariant === 'jieqi'}
                    onClick={() => setLeaderboardVariant('jieqi')}
                    className={`py-2 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-all ${
                      leaderboardVariant === 'jieqi'
                        ? 'bg-[var(--accent)] text-[var(--text-inverse)] shadow-sm'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>BXH Cờ Úp ({currentEloJq})</span>
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
                  <span className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
                    <Trophy className="w-3.5 h-3.5 text-[var(--text-accent)]" aria-hidden="true" />
                    <span>
                      {leaderboardVariant === 'jieqi'
                        ? 'Bảng vàng Cao Thủ Cờ Úp Toàn Server'
                        : 'Bảng vàng Cao Thủ Cờ Ngửa Toàn Server'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={onRefreshLeaderboard}
                    disabled={isLoadingLeaderboard}
                    className="flex items-center gap-1 font-bold disabled:opacity-50 text-[var(--text-accent)] hover:underline shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLeaderboard ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>Làm mới</span>
                  </button>
                </div>

                <div className="border border-[var(--border-default)] rounded-xl overflow-hidden bg-[var(--bg-surface-elevated)]">
                  <div className="grid grid-cols-[44px_1fr_80px_76px] py-2 px-3 text-[11px] font-bold uppercase tracking-wider border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]">
                    <span className="text-center">Hạng</span>
                    <span>Kỳ thủ</span>
                    <span className="text-center">Điểm Elo</span>
                    <span className="text-right">Thắng/Bại</span>
                  </div>

                  <div className="max-h-64 overflow-y-auto divide-y divide-[var(--border-subtle)] text-xs">
                    {isLoadingLeaderboard ? (
                      <div className="py-10 flex flex-col items-center justify-center text-center space-y-2 text-[var(--text-muted)]" role="status" aria-live="polite">
                        <Loader2 className="w-6 h-6 animate-spin text-[var(--text-accent)]" aria-hidden="true" />
                        <span>Đang tải bảng xếp hạng...</span>
                      </div>
                    ) : (() => {
                      const filtered = leaderboard.filter((item) => {
                        if (item.variant) return item.variant === leaderboardVariant;
                        return leaderboardVariant === 'standard';
                      });

                      if (filtered.length === 0) {
                        return (
                          <div className="py-10 px-4 text-center space-y-2 text-[var(--text-secondary)]">
                            <Trophy className="w-7 h-7 mx-auto text-[var(--text-muted)]" aria-hidden="true" />
                            <p className="font-semibold text-[var(--text-primary)]">
                              Chưa có kỳ thủ xếp hạng ({leaderboardVariant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa'}).
                            </p>
                            <p className="text-xs text-[var(--text-muted)]">
                              Hãy đấu 1 trận Xếp Hạng để ghi tên lên bảng vàng.
                            </p>
                          </div>
                        );
                      }

                      return filtered.map((item, idx) => {
                        const rankInfo = getRankTier(item.elo, isDark);
                        return (
                          <div
                            key={`${item.name}-${idx}`}
                            className="grid grid-cols-[44px_1fr_80px_76px] py-2.5 px-3 items-center hover:bg-[var(--bg-surface-active)] transition-colors"
                          >
                            <span className="text-center font-bold font-mono tabular-nums text-[var(--text-primary)]">
                              #{idx + 1}
                            </span>
                            <div className="truncate pr-2">
                              <span className="font-semibold truncate text-[var(--text-primary)] block">{item.name}</span>
                              <span className="block text-[11px] text-[var(--text-muted)]">
                                {rankInfo.tier} · {item.winRate}% thắng
                              </span>
                            </div>
                            <span className="text-center font-mono tabular-nums font-bold text-[var(--text-accent)]">
                              {item.elo}
                            </span>
                            <span className="text-right font-mono tabular-nums text-xs text-[var(--text-muted)]">
                              <span className="text-[var(--text-success)] font-semibold">{item.wins}</span>/<span className="text-[var(--text-danger)] font-semibold">{item.losses}</span>
                            </span>
                          </div>
                        );
                      });
                    })()}
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'code' && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="lobby-code-player-name"
                    className="block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Tên của bạn
                  </label>
                  <input
                    id="lobby-code-player-name"
                    type="text"
                    value={playerName}
                    onChange={(e) => handleNameChange(e.target.value)}
                    maxLength={24}
                    className="w-full px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface-elevated)] border border-[var(--border-interactive)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] transition-colors"
                    placeholder="Nhập tên..."
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="lobby-room-code"
                    className="block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Mã phòng (6 ký tự)
                  </label>
                  <input
                    id="lobby-room-code"
                    type="text"
                    value={inputCode}
                    onChange={(e) => handleCodeChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && inputCode.length === 6 && !isJoining) {
                        handleJoin(false);
                      }
                    }}
                    className="w-full px-4 py-3 rounded-lg font-mono text-2xl font-bold tracking-widest text-center uppercase bg-[var(--bg-surface-elevated)] border-2 border-[var(--border-interactive)] text-[var(--text-accent)] focus:border-[var(--border-focus)] placeholder:text-[var(--text-muted)] transition-colors"
                    placeholder="ABC123"
                  />
                  <p className="text-xs text-center text-[var(--text-muted)]">
                    Nhập mã 6 ký tự hoặc dán trực tiếp đường link mời
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={inputCode.length !== 6 || isJoining}
                    onClick={() => handleJoin(false)}
                    className="py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-xs shadow-sm disabled:opacity-40 transition-colors"
                  >
                    {isJoining ? 'Đang vào...' : 'Vào thi đấu'}
                  </button>
                  <button
                    type="button"
                    disabled={inputCode.length !== 6 || isJoining}
                    onClick={() => handleJoin(true)}
                    className="py-2.5 rounded-lg font-bold text-xs shadow-sm disabled:opacity-40 flex items-center justify-center gap-1.5 bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] border border-[var(--border-interactive)] transition-colors"
                  >
                    <Eye className="w-3.5 h-3.5 text-[var(--text-accent)]" aria-hidden="true" />
                    <span>Vào xem trận</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </ModalShell>
  );
}


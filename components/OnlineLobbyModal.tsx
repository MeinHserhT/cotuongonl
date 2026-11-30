'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Swords,
  Users,
  PlusCircle,
  KeyRound,
  ShieldAlert,
  Trophy,
  Flame,
  WifiOff,
} from 'lucide-react';
import { PublicRoomSummary, RoomState, LeaderboardEntry } from '@/lib/multiplayer-types';
import { PieceColor, BoardTheme, GameVariant } from '@/lib/xiangqi-types';
import { ModalShell } from './ui/ModalShell';
import { WaitingRoomView } from './lobby/WaitingRoomView';
import { PublicRoomsTab } from './lobby/PublicRoomsTab';
import { RankedMatchTab } from './lobby/RankedMatchTab';
import { CreateRoomTab } from './lobby/CreateRoomTab';
import { LeaderboardTab } from './lobby/LeaderboardTab';
import { RoomCodeTab } from './lobby/RoomCodeTab';

interface OnlineLobbyModalProps {
  isOpen: boolean;
  onClose: () => void;
  publicRooms: PublicRoomSummary[];
  leaderboard: LeaderboardEntry[];
  isLoadingRooms: boolean;
  isLoadingLeaderboard: boolean;
  onRefreshRooms: () => void;
  onRefreshLeaderboard: () => void;
  onCreateRoom: (
    hostName: string,
    hostColor: 'r' | 'b' | 'random',
    timeLimit: number,
    isPublic: boolean,
    isRanked?: boolean,
    playerElo?: number,
    variant?: GameVariant,
    matchmake?: boolean
  ) => void;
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
  userElo,
  eloStandard,
  eloJieqi,
  defaultVariant = 'standard',
  initialTab,
  initialRoomCode,
  colorMode = 'dark',
}: OnlineLobbyModalProps) {
  const isDark = colorMode !== 'light';
  const [activeTab, setActiveTab] = useState<'lobby' | 'ranked' | 'create' | 'leaderboard' | 'code'>(
    () => initialTab || 'ranked'
  );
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
        if (savedElo) {
          const parsed = parseInt(savedElo, 10);
          if (Number.isFinite(parsed) && parsed >= 800 && parsed <= 4000) {
            setPlayerElo(parsed);
          }
        }
      } catch {
        // ignore
      }
    });
  }, []);

  const currentEloStd = eloStandard ?? userElo ?? playerElo;
  const currentEloJq = eloJieqi ?? 1200;

  const [rankedVariant, setRankedVariant] = useState<GameVariant>(() => defaultVariant || 'standard');
  const [leaderboardVariant, setLeaderboardVariant] = useState<GameVariant>(() => defaultVariant || 'standard');
  const [selectedVariant, setSelectedVariant] = useState<GameVariant>(() => defaultVariant || 'standard');

  const activeRankedElo = rankedVariant === 'jieqi' ? currentEloJq : currentEloStd;
  const createRoomElo = selectedVariant === 'jieqi' ? currentEloJq : currentEloStd;

  const [isPublic, setIsPublic] = useState(true);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const [isSearchingMatch, setIsSearchingMatch] = useState(false);
  const [searchSeconds, setSearchSeconds] = useState(0);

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

  const handleJoinCode = (asSpectator = false) => {
    const code = inputCode.trim().toUpperCase();
    if (code.length !== 6 || isJoining) return;
    setIsJoining(true);
    onClearError();
    onJoinRoom(code, playerName, asSpectator, activeRankedElo);
    setTimeout(() => setIsJoining(false), 5000);
  };

  const handleJoinPublicRoom = (roomCode: string, asSpectator: boolean) => {
    if (isJoining) return;
    setIsJoining(true);
    onClearError();
    onJoinRoom(roomCode, playerName, asSpectator, activeRankedElo);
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
        url,
      }).catch(() => {});
    }
  };

  const formatSearchTimer = (secs: number) => {
    const mins = Math.floor(secs / 60).toString().padStart(2, '0');
    const rem = (secs % 60).toString().padStart(2, '0');
    return `${mins}:${rem}`;
  };

  const tabs: Array<{
    id: 'ranked' | 'create' | 'lobby' | 'leaderboard' | 'code';
    label: string;
    icon: typeof Flame;
  }> = [
    { id: 'ranked', label: 'Xếp Hạng', icon: Flame },
    { id: 'create', label: 'Tạo phòng', icon: PlusCircle },
    { id: 'lobby', label: 'Phòng chờ', icon: Users },
    { id: 'leaderboard', label: 'BXH', icon: Trophy },
    { id: 'code', label: 'Nhập mã', icon: KeyRound },
  ];

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      titleId="online-lobby-title"
      panelClassName="rounded-xl border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-2xl flex flex-col max-h-[90dvh] overscroll-contain"
    >
      <div className="px-4 sm:px-5 py-3 border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] flex items-center justify-between shrink-0 gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg flex items-center justify-center border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-accent)] shrink-0">
            <Swords className="w-4 h-4" aria-hidden="true" />
          </div>
          <h2
            id="online-lobby-title"
            className="text-base sm:text-lg font-heading font-bold tracking-wide text-[var(--text-primary)] truncate"
          >
            Đấu Cờ Tướng Trực Tuyến
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng sảnh đấu trực tuyến"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-colors shrink-0"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {!isConnected && (
        <div
          role="alert"
          className="mx-4 sm:mx-5 mt-2.5 p-2.5 rounded-xl bg-amber-950/90 border border-amber-500/70 text-xs text-amber-100 flex items-center justify-between gap-2 shrink-0"
        >
          <div className="flex items-center gap-2 min-w-0">
            <WifiOff className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            <span>Mất kết nối máy chủ trực tuyến. Một số thao tác có thể không phản hồi.</span>
          </div>
          {onReconnect && (
            <button
              type="button"
              onClick={onReconnect}
              className="min-h-[44px] px-3 py-1.5 rounded-lg bg-[#D97706] hover:bg-[#F59E0B] text-[#120E0A] font-bold text-xs shrink-0 transition-colors"
            >
              Kết nối lại
            </button>
          )}
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="mx-4 sm:mx-5 mt-2.5 p-2.5 rounded-xl bg-red-950/90 border border-red-500/70 text-xs text-red-100 flex items-center justify-between gap-2 shrink-0"
        >
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-red-300 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={onClearError}
            aria-label="Đóng thông báo lỗi"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-red-200 hover:text-white font-bold shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {isWaitingRoom && activeTab !== 'ranked' ? (
        <WaitingRoomView
          roomCode={roomState.roomCode}
          myColor={myColor}
          isDark={isDark}
          copiedCode={copiedCode}
          copiedLink={copiedLink}
          onCopyCode={handleCopyCode}
          onCopyLink={handleCopyLink}
          onLeaveRoom={onLeaveRoom}
        />
      ) : (
        <div className="flex-1 flex flex-col overflow-hidden">
          <div
            role="tablist"
            aria-label="Các mục sảnh trực tuyến"
            className="px-3 sm:px-4 pt-2.5 pb-2 border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] flex overflow-x-auto scrollbar-none gap-1.5 sm:grid sm:grid-cols-5 shrink-0 w-full"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setActiveTab(tab.id);
                    if (tab.id === 'leaderboard') {
                      onRefreshLeaderboard();
                    }
                  }}
                  className={`min-h-[44px] py-2 px-3 sm:px-2 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap sm:w-full text-center ${
                    isSelected
                      ? 'bg-[var(--accent)] text-[var(--text-inverse)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] border border-[var(--border-default)] bg-[var(--bg-surface)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-5">
            {activeTab === 'lobby' && (
              <PublicRoomsTab
                publicRooms={publicRooms}
                isLoadingRooms={isLoadingRooms}
                isJoining={isJoining}
                onRefreshRooms={onRefreshRooms}
                onJoinPublicRoom={handleJoinPublicRoom}
                onSwitchToCreate={() => setActiveTab('create')}
              />
            )}

            {activeTab === 'ranked' && (
              <RankedMatchTab
                rankedVariant={rankedVariant}
                onSelectRankedVariant={setRankedVariant}
                eloStandard={currentEloStd}
                eloJieqi={currentEloJq}
                isDark={isDark}
                playerName={playerName}
                onNameChange={handleNameChange}
                isRankedSearching={isRankedSearching}
                searchTimerLabel={formatSearchTimer(searchSeconds)}
                waitingRoomCode={roomState?.roomCode}
                copiedCode={copiedCode}
                onCopyCode={handleCopyCode}
                onToggleRankedSearch={() => {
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
              />
            )}

            {activeTab === 'create' && (
              <CreateRoomTab
                playerName={playerName}
                onNameChange={handleNameChange}
                selectedVariant={selectedVariant}
                onSelectVariant={setSelectedVariant}
                isPublic={isPublic}
                onChangeIsPublic={setIsPublic}
                onCreate={() =>
                  onCreateRoom(playerName, 'random', 900, isPublic, true, createRoomElo, selectedVariant)
                }
              />
            )}

            {activeTab === 'leaderboard' && (
              <LeaderboardTab
                leaderboard={leaderboard}
                isLoadingLeaderboard={isLoadingLeaderboard}
                leaderboardVariant={leaderboardVariant}
                onSelectLeaderboardVariant={setLeaderboardVariant}
                eloStandard={currentEloStd}
                eloJieqi={currentEloJq}
                isDark={isDark}
                onRefreshLeaderboard={onRefreshLeaderboard}
              />
            )}

            {activeTab === 'code' && (
              <RoomCodeTab
                playerName={playerName}
                onNameChange={handleNameChange}
                inputCode={inputCode}
                onCodeChange={handleCodeChange}
                isJoining={isJoining}
                onJoin={handleJoinCode}
              />
            )}
          </div>
        </div>
      )}
    </ModalShell>
  );
}

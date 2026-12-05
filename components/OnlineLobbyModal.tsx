'use client';

import React, { useState, useEffect } from 'react';
import {
  X,
  Users,
  PlusCircle,
  KeyRound,
  ShieldAlert,
  Trophy,
  Flame,
  WifiOff,
} from 'lucide-react';
import type { PublicRoomSummary, RoomState, LeaderboardEntry } from '@/lib/multiplayer-types';
import { PieceColor, BoardTheme, GameVariant } from '@/lib/xiangqi-types';
import { copyToClipboard } from '@/lib/clipboard';
import { ModalShell } from './ui/ModalShell';
import { WaitingRoomView } from './lobby/WaitingRoomView';
import { PublicRoomsTab } from './lobby/PublicRoomsTab';
import { RankedMatchTab } from './lobby/RankedMatchTab';
import { CreateRoomTab } from './lobby/CreateRoomTab';
import { LeaderboardTab } from './lobby/LeaderboardTab';
import { RoomCodeTab } from './lobby/RoomCodeTab';
import { useSlideDirection } from '@/hooks/useSlideDirection';

export interface OnlineLobbyModalProps {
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

  const handleCopyCode = (code: string) => {
    void copyToClipboard(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleCopyLink = (code: string) => {
    const url = `${window.location.origin}${window.location.pathname}?room=${code}`;
    void copyToClipboard(url);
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
    { id: 'ranked', label: 'Xếp hạng', icon: Flame },
    { id: 'create', label: 'Tạo phòng', icon: PlusCircle },
    { id: 'lobby', label: 'Phòng chờ', icon: Users },
    { id: 'leaderboard', label: 'BXH', icon: Trophy },
    { id: 'code', label: 'Nhập mã', icon: KeyRound },
  ];

  const slideClass = useSlideDirection(tabs.findIndex((t) => t.id === activeTab));

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      titleId="online-lobby-title"
      panelClassName="rounded-xl border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-surface)] flex flex-col max-h-[90dvh] overscroll-contain"
    >
      <div className="px-4 sm:px-5 py-3 border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] flex items-center justify-between shrink-0 gap-2">
        <h2
          id="online-lobby-title"
          className="text-lg font-heading font-bold text-[var(--text-primary)] truncate"
        >
          Phòng đấu trực tuyến
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng sảnh đấu trực tuyến"
          className="ui-ease min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {!isConnected && (
        <div
          role="alert"
          className="mx-4 sm:mx-5 mt-3 p-3 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--text-warning)] text-[13px] text-[var(--text-primary)] flex flex-wrap items-center justify-between gap-2.5 shrink-0"
        >
          <div className="flex items-start gap-2 min-w-0 flex-1">
            <WifiOff className="w-4 h-4 text-[var(--text-warning)] shrink-0 mt-0.5" aria-hidden="true" />
            <span className="leading-relaxed">
              Mất kết nối máy chủ trực tuyến. Bấm kết nối lại để tiếp tục tìm phòng.
            </span>
          </div>
          {onReconnect && (
            <button
              type="button"
              onClick={onReconnect}
              className="ui-ease min-h-[44px] px-3.5 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-[13px] shrink-0 transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
            >
              Kết nối lại
            </button>
          )}
        </div>
      )}

      {errorMessage && (
        <div
          key={errorMessage}
          role="alert"
          className="xq-shake mx-4 sm:mx-5 mt-3 p-3 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--text-danger-strong)] text-[13px] text-[var(--text-primary)] flex items-center justify-between gap-2.5 shrink-0"
        >
          <div className="flex items-start gap-2 min-w-0">
            <ShieldAlert className="w-4 h-4 text-[var(--text-danger)] shrink-0 mt-0.5" aria-hidden="true" />
            <span className="leading-relaxed">{errorMessage}</span>
          </div>
          <button
            type="button"
            onClick={onClearError}
            aria-label="Đóng thông báo lỗi"
            className="ui-ease min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-[color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] shrink-0"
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
          <div className="px-3 sm:px-4 py-2.5 border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] shrink-0">
            <div
              role="tablist"
              aria-label="Các mục sảnh trực tuyến"
              className="flex overflow-x-auto scrollbar-none gap-1 p-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] sm:grid sm:grid-cols-5 w-full"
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
                    className={`ui-ease min-h-[44px] py-2 px-3 sm:px-2 rounded-lg border text-[13px] font-semibold transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] flex items-center justify-center gap-1.5 shrink-0 whitespace-nowrap sm:w-full text-center ${
                      isSelected
                        ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
                        : 'border-transparent bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            key={activeTab}
            role="tabpanel"
            className={`flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 ${slideClass}`}
          >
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

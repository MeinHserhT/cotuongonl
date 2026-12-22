'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { BotDifficulty, GameVariant } from '@/lib/xiangqi-types';
import { normalizeSetupTimeLimit, type GameModeOption } from './game-helpers';

export type LobbyTabId = 'lobby' | 'ranked' | 'create' | 'leaderboard' | 'code';

export function useGamePageState() {
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMsg(msg);
    toastTimeoutRef.current = setTimeout(() => setToastMsg(null), 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  const [startMenuOpen, setStartMenuOpen] = useState<boolean>(false);
  const [hasSelectedMode, setHasSelectedMode] = useState<boolean>(true);
  const [isBoardVisible, setIsBoardVisible] = useState<boolean>(false);
  const [drawerTab, setDrawerTab] = useState<'moves' | 'chat' | null>(null);
  const [lastSeenChatCount, setLastSeenChatCount] = useState<number>(0);

  // Draft setup values stay decoupled from the live board until confirmed.
  const [draftVariant, setDraftVariant] = useState<GameVariant>('standard');
  const [draftGameMode, setDraftGameMode] = useState<GameModeOption>('pve-red');
  const [draftDifficulty, setDraftDifficulty] = useState<BotDifficulty>('medium');
  const [draftTimeLimit, setDraftTimeLimit] = useState<number>(600);
  const [draftAutoFlip, setDraftAutoFlip] = useState<boolean>(false);

  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [userDrawerOpen, setUserDrawerOpen] = useState<boolean>(false);
  const [saveGameModalOpen, setSaveGameModalOpen] = useState<boolean>(false);
  const [refreshProfileTrigger, setRefreshProfileTrigger] = useState<number>(0);
  const [openingBookModalOpen, setOpeningBookModalOpen] = useState<boolean>(false);
  const [rulesOpen, setRulesOpen] = useState<boolean>(false);
  const [resignModalOpen, setResignModalOpen] = useState<boolean>(false);
  const [leaveRoomModalOpen, setLeaveRoomModalOpen] = useState<boolean>(false);
  const [isOnlineModalOpen, setIsOnlineModalOpen] = useState<boolean>(false);
  const [lobbyInitialTab, setLobbyInitialTab] = useState<LobbyTabId>('ranked');
  const [initialRoomCode, setInitialRoomCode] = useState<string>('');
  const [settingsModalOpen, setSettingsModalOpen] = useState<boolean>(false);

  const bumpProfileRefreshTrigger = useCallback(() => {
    setRefreshProfileTrigger((prev) => prev + 1);
  }, []);

  const openStartMenuFromGame = useCallback(
    (current: {
      variant: GameVariant;
      gameMode: GameModeOption;
      difficulty: BotDifficulty;
      timeLimit: number;
      autoFlip: boolean;
    }) => {
      setDraftVariant(current.variant);
      setDraftGameMode(current.gameMode);
      setDraftDifficulty(current.difficulty);
      setDraftTimeLimit(normalizeSetupTimeLimit(current.timeLimit));
      setDraftAutoFlip(current.autoFlip);
      setDrawerTab(null);
      setStartMenuOpen(true);
    },
    []
  );

  const handleOnlineGameStarted = useCallback(() => {
    setHasSelectedMode(true);
    setIsBoardVisible(true);
    setStartMenuOpen(false);
    setIsOnlineModalOpen(false);
  }, []);

  const handlePrepareLoadedBoard = useCallback(() => {
    setStartMenuOpen(false);
    setDrawerTab(null);
    setHasSelectedMode(true);
    setIsBoardVisible(true);
  }, []);

  const handleChangeDraftGameMode = useCallback((mode: GameModeOption) => {
    setHasSelectedMode(true);
    if (mode === 'online') {
      setDraftGameMode('online');
      setStartMenuOpen(false);
      setLobbyInitialTab('ranked');
      setIsOnlineModalOpen(true);
    } else {
      setDraftGameMode(mode);
    }
  }, []);

  const handleOpenLeaderboard = useCallback(() => {
    setLobbyInitialTab('leaderboard');
    setIsOnlineModalOpen(true);
  }, []);

  const handleCloseDrawer = useCallback(() => setDrawerTab(null), []);
  const handleOpenAuthModal = useCallback(() => setAuthModalOpen(true), []);
  const handleOpenProfileDrawer = useCallback(() => setUserDrawerOpen(true), []);
  const handleCloseProfileDrawer = useCallback(() => setUserDrawerOpen(false), []);
  const handleOpenSettingsMenu = useCallback(() => setSettingsModalOpen(true), []);

  return {
    toastMsg,
    showToast,
    startMenuOpen,
    setStartMenuOpen,
    hasSelectedMode,
    setHasSelectedMode,
    isBoardVisible,
    setIsBoardVisible,
    drawerTab,
    setDrawerTab,
    lastSeenChatCount,
    setLastSeenChatCount,
    draftVariant,
    setDraftVariant,
    draftGameMode,
    draftDifficulty,
    setDraftDifficulty,
    draftTimeLimit,
    setDraftTimeLimit,
    draftAutoFlip,
    setDraftAutoFlip,
    authModalOpen,
    setAuthModalOpen,
    userDrawerOpen,
    saveGameModalOpen,
    setSaveGameModalOpen,
    refreshProfileTrigger,
    bumpProfileRefreshTrigger,
    openingBookModalOpen,
    setOpeningBookModalOpen,
    rulesOpen,
    setRulesOpen,
    resignModalOpen,
    setResignModalOpen,
    leaveRoomModalOpen,
    setLeaveRoomModalOpen,
    isOnlineModalOpen,
    setIsOnlineModalOpen,
    lobbyInitialTab,
    setLobbyInitialTab,
    initialRoomCode,
    setInitialRoomCode,
    settingsModalOpen,
    setSettingsModalOpen,
    openStartMenuFromGame,
    handleOnlineGameStarted,
    handlePrepareLoadedBoard,
    handleChangeDraftGameMode,
    handleOpenLeaderboard,
    handleCloseDrawer,
    handleOpenAuthModal,
    handleOpenProfileDrawer,
    handleCloseProfileDrawer,
    handleOpenSettingsMenu
  };
}

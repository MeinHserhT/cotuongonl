'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import dynamic from 'next/dynamic';
import { PieceColor, Move, MoveNotation } from '@/lib/xiangqi-types';
import {
  summarizeGameReview,
  type GameReviewSummary,
  type MoveReviewItem
} from '@/lib/game-review';
import { evaluatePositionAsync, reviewGameAsync } from '@/lib/ai-worker-client';
import { sendFriendRequest } from '@/lib/firebase';
import { useAuth } from '@/hooks/useAuth';
import type { UseXiangqiSocketReturn } from '@/hooks/useXiangqiSocket';
import { useLazyXiangqiSocket } from '@/hooks/useLazyXiangqiSocket';
import { useXiangqiGame } from '@/hooks/useXiangqiGame';
import { useScreenWakeLock } from '@/lib/mobile-ergonomics';
import { GameHeader } from '@/components/GameHeader';
import {
  DIFFICULTY_LABELS,
  buildModeBadgeLabel,
  buildPlayerDisplayState,
  buildVariantStats
} from '@/components/game/game-helpers';
import { useGameAudio } from '@/components/game/useGameAudio';
import { useColorMode } from '@/components/game/useColorMode';
import { useKoiPond } from '@/components/game/useKoiPond';
import { useGamePageState } from '@/components/game/useGamePageState';
import { useOnlineMatchSync } from '@/components/game/useOnlineMatchSync';
import { useGamePersistence } from '@/components/game/useGamePersistence';
import { useMatchReactions } from '@/components/game/useMatchReactions';
import { GameStageLayout } from '@/components/game/GameStageLayout';
import { GameModalsHost } from '@/components/game/GameModalsHost';
import { GameStatusBanners } from '@/components/game/GameStatusBanners';

const KoiPondBackground = dynamic(
  () => import('@/components/KoiPondBackground').then((m) => m.KoiPondBackground),
  { ssr: false }
);

export function XiangqiClientPage() {
  const { audioRef, soundMuted, handleToggleMute } = useGameAudio();
  const { colorMode, handleToggleColorMode } = useColorMode();
  const ui = useGamePageState();
  const {
    showToast,
    setStartMenuOpen,
    setHasSelectedMode,
    setIsBoardVisible,
    setDrawerTab,
    setLastSeenChatCount,
    setDraftVariant,
    setResignModalOpen,
    setIsOnlineModalOpen,
    setLobbyInitialTab,
    setInitialRoomCode,
    openStartMenuFromGame,
    bumpProfileRefreshTrigger
  } = ui;

  const socketRef = useRef<UseXiangqiSocketReturn | null>(null);
  const handleLocalMove = useCallback((m: Move) => {
    if (socketRef.current?.roomState?.isGameStarted && !socketRef.current.isSpectator) {
      socketRef.current.makeMove(m);
    }
  }, []);

  const handleWrongTurnClick = useCallback(
    (clickedColor: PieceColor, currentTurn: PieceColor) => {
      if (currentTurn === 'r' && clickedColor === 'b') {
        showToast('Bên Đỏ đi trước. Hãy chọn quân Đỏ.');
      } else if (currentTurn === 'b' && clickedColor === 'r') {
        showToast('Đến lượt bên Đen. Hãy chọn quân Đen.');
      }
    },
    [showToast]
  );

  const handlePerpetualCheckWarning = useCallback(
    (count: number, color: PieceColor) => {
      showToast(
        `Cảnh báo: Bên ${color === 'r' ? 'Đỏ' : 'Đen'} đã lặp lại thế chiếu lần thứ ${count}. Lặp lại lần thứ 3 sẽ bị xử thua.`
      );
    },
    [showToast]
  );

  const boardStageRef = useRef<HTMLDivElement>(null);
  const boardContainerRef = useRef<HTMLDivElement>(null);
  const {
    pondControllerRef,
    enableKoiPond,
    hydrateKoiPondFromStorage,
    handleToggleKoiPond,
    handleBoardImpact,
    createPondPointerHandler
  } = useKoiPond({ boardContainerRef });

  const recordMatchOutcomeRef = useRef<((result: 'win' | 'loss' | 'draw', turnsCount: number) => void) | null>(null);
  const handleLocalGameEnd = useCallback((result: 'win' | 'loss' | 'draw', turnsCount: number) => {
    recordMatchOutcomeRef.current?.(result, turnsCount);
  }, []);

  const game = useXiangqiGame(audioRef, {
    isPaused: ui.startMenuOpen || !ui.hasSelectedMode || !ui.isBoardVisible,
    onMove: handleLocalMove,
    onWrongTurnClick: handleWrongTurnClick,
    onPerpetualCheckWarning: handlePerpetualCheckWarning,
    onGameEnd: handleLocalGameEnd,
    onBoardImpact: handleBoardImpact
  });

  const handleOpenStartMenu = useCallback(() => {
    openStartMenuFromGame({
      variant: game.variant,
      gameMode: game.gameMode,
      difficulty: game.difficulty,
      timeLimit: game.timeLimit,
      autoFlip: game.autoFlip
    });
  }, [openStartMenuFromGame, game.variant, game.gameMode, game.difficulty, game.timeLimit, game.autoFlip]);

  useScreenWakeLock(game.enableWakeLock, !game.isGameOver && ui.hasSelectedMode && ui.isBoardVisible);

  const {
    user,
    profile,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    signInGuest,
    signOutUser,
    resetPassword,
    refreshProfile
  } = useAuth();

  const selectOpeningRef = useRef<((openingId: string) => Promise<void>) | null>(null);
  const hydratedRef = useRef<boolean>(false);

  const {
    applyAuthoritativeMove,
    getCapturedPiecesForViewer,
    setCannonJumpAnim,
    setChariotChargeAnim,
    setHorseKickAnim,
    setInspectMoveIndex
  } = game;

  const handleRemoteMove = useCallback(
    (
      m: Move,
      _notation: MoveNotation,
      finalBoard: (string | null)[][],
      capturedPiece: string | null,
      revealedPiece?: string | null,
      _capturedActualPiece?: string | null,
      byColor?: PieceColor
    ) => {
      applyAuthoritativeMove(m, finalBoard, capturedPiece, revealedPiece, byColor);
    },
    [applyAuthoritativeMove]
  );

  const getAuthToken = useMemo(() => (user ? () => user.getIdToken() : undefined), [user]);
  const handleEloPersisted = useCallback(() => {
    if (user) {
      void refreshProfile();
      bumpProfileRefreshTrigger();
    }
  }, [user, refreshProfile, bumpProfileRefreshTrigger]);

  const onlineSocketEnabled =
    game.gameMode === 'online' ||
    ui.isOnlineModalOpen ||
    ui.userDrawerOpen ||
    Boolean(user && !user.isAnonymous);
  const { socket, shouldMountBridge, handleBridgeSync } = useLazyXiangqiSocket(onlineSocketEnabled);

  useEffect(() => {
    socketRef.current = socket;
  }, [socket]);

  const gameRef = useRef(game);
  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  const scrollToBoard = useCallback(() => {
    setTimeout(() => {
      if (typeof window === 'undefined') return;
      const stage = boardStageRef.current;
      if (stage) {
        const rect = stage.getBoundingClientRect();
        if (rect.top >= 0 && rect.bottom <= window.innerHeight) {
          if (window.scrollY > 0) {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
          return;
        }
        if (window.scrollY > 0) {
          window.scrollTo({ top: 0, behavior: 'smooth' });
          return;
        }
        stage.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else if (window.scrollY > 0) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 60);
  }, []);

  const {
    localEloStandard,
    localEloJieqi,
    localStatsStandard,
    localStatsJieqi,
    hydrateLocalStatsFromStorage,
    recordMatchOutcome,
    markOnlineModalDismissed,
    resetMatchStartClock
  } = useOnlineMatchSync({
    game,
    gameRef,
    socket,
    audioRef,
    user,
    profile,
    refreshProfile,
    onProfileRefreshTick: bumpProfileRefreshTrigger,
    onOnlineGameStarted: ui.handleOnlineGameStarted,
    scrollToBoard
  });

  useEffect(() => {
    recordMatchOutcomeRef.current = recordMatchOutcome;
  }, [recordMatchOutcome]);

  // Sync persisted Koi Pond, local Elo/stats, and URL deep-links (?room, ?opening, ?variant).
  useEffect(() => {
    if (hydratedRef.current) return;
    hydratedRef.current = true;

    queueMicrotask(() => {
      try {
        hydrateKoiPondFromStorage();
        hydrateLocalStatsFromStorage();

        const params = new URLSearchParams(window.location.search);
        const rawRoom = params.get('room');
        const rawOpening = params.get('opening');
        const rawVariant = params.get('variant');
        if (rawRoom) {
          const cleanCode = rawRoom.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
          if (cleanCode) {
            setInitialRoomCode(cleanCode);
            setLobbyInitialTab('code');
          }
          setStartMenuOpen(false);
          setIsOnlineModalOpen(true);
        } else if (rawOpening) {
          const cleanOpening = rawOpening.replace(/[^a-z0-9-]/gi, '').toLowerCase().slice(0, 48);
          if (cleanOpening) {
            void selectOpeningRef.current?.(cleanOpening);
          }
        } else if (rawVariant === 'jieqi') {
          setStartMenuOpen(false);
          setHasSelectedMode(true);
          setIsBoardVisible(true);
          setDraftVariant('jieqi');
          gameRef.current.startNewGame('pve-red', 'jieqi');
        }
      } catch {}
    });
  }, [
    hydrateKoiPondFromStorage,
    hydrateLocalStatsFromStorage,
    setInitialRoomCode,
    setLobbyInitialTab,
    setStartMenuOpen,
    setIsOnlineModalOpen,
    setHasSelectedMode,
    setIsBoardVisible,
    setDraftVariant
  ]);

  const capturedViewer: PieceColor | 'spectator' =
    game.gameMode === 'online'
      ? socket.isSpectator
        ? 'spectator'
        : socket.myColor ?? 'r'
      : game.gameMode === 'pve-black'
      ? 'b'
      : 'r';

  const { redPieces: displayedCapturedRed, blackPieces: displayedCapturedBlack } = useMemo(
    () => getCapturedPiecesForViewer(capturedViewer),
    [getCapturedPiecesForViewer, capturedViewer]
  );

  const isOnlineGame = game.gameMode === 'online';

  useEffect(() => {
    if (ui.drawerTab === 'chat' || !isOnlineGame) {
      const count = socket.chatMessages.length;
      queueMicrotask(() => {
        setLastSeenChatCount(count);
        if (!isOnlineGame && ui.drawerTab === 'chat') {
          setDrawerTab('moves');
        }
      });
    }
  }, [ui.drawerTab, isOnlineGame, socket.chatMessages.length, setLastSeenChatCount, setDrawerTab]);

  const unreadChatCount =
    isOnlineGame && ui.drawerTab !== 'chat'
      ? Math.max(0, socket.chatMessages.length - ui.lastSeenChatCount)
      : 0;

  const modeBadgeLabel = useMemo(
    () => buildModeBadgeLabel(game.variant, game.gameMode, game.difficulty, socket.roomState?.roomCode),
    [game.variant, game.gameMode, game.difficulty, socket.roomState?.roomCode]
  );

  const anyOverlayOpen =
    ui.startMenuOpen ||
    ui.authModalOpen ||
    ui.userDrawerOpen ||
    ui.saveGameModalOpen ||
    ui.openingBookModalOpen ||
    ui.rulesOpen ||
    ui.resignModalOpen ||
    ui.isOnlineModalOpen ||
    ui.settingsModalOpen ||
    Boolean(game.modalData) ||
    Boolean(socket.incomingDrawOffer && !socket.isSpectator);

  const {
    copiedFen,
    handleCopyFen,
    copiedShareLink,
    handleShareRoom,
    handleSaveGame,
    handleResumeSavedGame,
    handleSelectOpeningForNewGame
  } = useGamePersistence({
    game,
    socket,
    user,
    displayedCapturedRed,
    displayedCapturedBlack,
    drawerTab: ui.drawerTab,
    anyOverlayOpen,
    onCloseDrawer: ui.handleCloseDrawer,
    onOpenAuthModal: ui.handleOpenAuthModal,
    onCloseProfileDrawer: ui.handleCloseProfileDrawer,
    onPrepareLoadedBoard: ui.handlePrepareLoadedBoard,
    onProfileRefreshTick: bumpProfileRefreshTrigger,
    resetMatchStartClock,
    scrollToBoard,
    showToast
  });

  useEffect(() => {
    selectOpeningRef.current = handleSelectOpeningForNewGame;
  }, [handleSelectOpeningForNewGame]);

  const { eloStd, eloJq, statsStandardData, statsJieqiData } = useMemo(
    () =>
      buildVariantStats(
        profile,
        localEloStandard,
        localEloJieqi,
        localStatsStandard,
        localStatsJieqi
      ),
    [profile, localEloStandard, localEloJieqi, localStatsStandard, localStatsJieqi]
  );

  const activeUserElo = game.variant === 'jieqi' ? eloJq : eloStd;

  const playerDisplay = useMemo(
    () =>
      buildPlayerDisplayState({
        gameMode: game.gameMode,
        difficulty: game.difficulty,
        isFlipped: game.isFlipped,
        userDisplayName: user?.displayName,
        activeUserElo,
        localTopTimer: game.topTimer,
        localBottomTimer: game.bottomTimer,
        onlineRedTimer: socket.redTimer,
        onlineBlackTimer: socket.blackTimer,
        roomState: socket.roomState,
        myColor: socket.myColor,
        isSpectator: socket.isSpectator
      }),
    [
      game.gameMode,
      game.difficulty,
      game.isFlipped,
      user?.displayName,
      activeUserElo,
      game.topTimer,
      game.bottomTimer,
      socket.redTimer,
      socket.blackTimer,
      socket.roomState,
      socket.myColor,
      socket.isSpectator
    ]
  );

  const {
    topReaction,
    bottomReaction,
    isOnCooldown: isReactionOnCooldown,
    muteOpponentReactions,
    sendReaction,
    toggleMuteOpponentReactions,
    clearReactions
  } = useMatchReactions({
    gameMode: game.gameMode,
    turn: game.turn,
    isCheck: game.isCheck,
    isRedAtBottom: playerDisplay.isRedAtBottom,
    isBottomAi: playerDisplay.isBottomAi,
    topPlayerName: playerDisplay.topPlayerName,
    bottomPlayerName: playerDisplay.bottomPlayerName,
    isOnlineGame,
    isSpectator: socket.isSpectator,
    myColor: socket.myColor,
    roomCode: socket.roomState?.roomCode,
    latestReaction: socket.latestReaction,
    sendOnlineReaction: socket.sendReaction,
    audioRef
  });

  const [isReviewOpen, setIsReviewOpen] = useState<boolean>(false);
  const [isReviewing, setIsReviewing] = useState<boolean>(false);
  const [reviewProgress, setReviewProgress] = useState<{ completed: number; total: number }>({
    completed: 0,
    total: 0
  });
  const [reviewSummary, setReviewSummary] = useState<GameReviewSummary | null>(null);
  const [liveEvalCp, setLiveEvalCp] = useState<number | null>(null);
  const [isLiveEvalLoading, setIsLiveEvalLoading] = useState<boolean>(false);
  const reviewAbortRef = useRef<AbortController | null>(null);
  const liveEvalSeqRef = useRef<number>(0);

  const resetReviewState = useCallback(() => {
    reviewAbortRef.current?.abort();
    reviewAbortRef.current = null;
    liveEvalSeqRef.current += 1;
    setIsReviewOpen(false);
    setIsReviewing(false);
    setReviewProgress({ completed: 0, total: 0 });
    setReviewSummary(null);
    setLiveEvalCp(null);
    setIsLiveEvalLoading(false);
  }, []);

  useEffect(() => {
    return () => {
      reviewAbortRef.current?.abort();
      reviewAbortRef.current = null;
    };
  }, []);

  useEffect(() => {
    reviewAbortRef.current?.abort();
    reviewAbortRef.current = null;
    liveEvalSeqRef.current += 1;
    queueMicrotask(() => {
      setIsReviewOpen(false);
      setIsReviewing(false);
      setReviewProgress({ completed: 0, total: 0 });
      setReviewSummary(null);
      setLiveEvalCp(null);
      setIsLiveEvalLoading(false);
    });
  }, [game.gameMode, game.variant]);

  useEffect(() => {
    if (!game.isGameOver && isReviewOpen) {
      reviewAbortRef.current?.abort();
      reviewAbortRef.current = null;
      queueMicrotask(() => {
        setIsReviewOpen(false);
        setIsReviewing(false);
        setReviewProgress({ completed: 0, total: 0 });
        setReviewSummary(null);
      });
    }
  }, [game.isGameOver, isReviewOpen]);

  // Strict Anti-Cheat Rule:
  // - Live Eval Bar ONLY runs for Standard local games (never during Online matches).
  // - During active Online matches (gameMode === 'online' && !isGameOver), Eval Bar & bestMoveArrow are strictly disabled.
  const isActiveOnlineMatch = game.gameMode === 'online' && !game.isGameOver;
  const canRunLiveEval =
    ui.isBoardVisible &&
    game.variant === 'standard' &&
    game.showEvalBar &&
    game.gameMode !== 'online' &&
    !isReviewOpen;

  useEffect(() => {
    if (!canRunLiveEval) {
      liveEvalSeqRef.current += 1;
      queueMicrotask(() => {
        setIsLiveEvalLoading(false);
        if (isActiveOnlineMatch || game.variant !== 'standard' || !game.showEvalBar) {
          setLiveEvalCp(null);
        }
      });
      return;
    }

    if (game.animatingPiece) {
      return;
    }

    let cancelled = false;
    const reqSeq = ++liveEvalSeqRef.current;
    const evalTurn: PieceColor =
      game.inspectMoveIndex !== null
        ? game.inspectMoveIndex % 2 === 0
          ? 'b'
          : 'r'
        : game.turn;

    const timer = setTimeout(() => {
      if (cancelled || liveEvalSeqRef.current !== reqSeq) return;
      setIsLiveEvalLoading(true);
      void evaluatePositionAsync(game.displayBoard, evalTurn, 140)
        .then((res) => {
          if (cancelled || liveEvalSeqRef.current !== reqSeq) return;
          setLiveEvalCp(res.scoreCp);
          setIsLiveEvalLoading(false);
        })
        .catch(() => {
          if (cancelled || liveEvalSeqRef.current !== reqSeq) return;
          setIsLiveEvalLoading(false);
        });
    }, 100);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    canRunLiveEval,
    isActiveOnlineMatch,
    game.variant,
    game.showEvalBar,
    game.animatingPiece,
    game.displayBoard,
    game.inspectMoveIndex,
    game.turn
  ]);

  const canStartPostGameReview =
    game.variant === 'standard' && game.isGameOver && game.moveHistory.length > 0;

  const handleStartReview = useCallback(() => {
    if (game.variant !== 'standard' || !game.isGameOver || game.moveHistory.length === 0) {
      return;
    }
    markOnlineModalDismissed(socket.roomState);
    game.setModalData(null);

    reviewAbortRef.current?.abort();
    const controller = new AbortController();
    reviewAbortRef.current = controller;

    const movesSnapshot = [...game.moveHistory];
    const streamedItems: MoveReviewItem[] = [];

    setIsReviewOpen(true);
    setIsReviewing(true);
    setReviewSummary(null);
    setReviewProgress({ completed: 0, total: movesSnapshot.length });

    void reviewGameAsync({
      moveHistory: movesSnapshot,
      onProgress: (ev) => {
        if (controller.signal.aborted) return;
        streamedItems.push(ev.item);
        setReviewProgress({ completed: ev.completed, total: ev.total });
        setReviewSummary(summarizeGameReview([...streamedItems]));
      },
      signal: controller.signal
    })
      .then((summary) => {
        if (controller.signal.aborted) return;
        if (summary) {
          setReviewSummary(summary);
        }
        setIsReviewing(false);
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setIsReviewing(false);
      });
  }, [game, markOnlineModalDismissed, socket.roomState]);

  const handleCloseReview = useCallback(() => {
    reviewAbortRef.current?.abort();
    reviewAbortRef.current = null;
    setIsReviewOpen(false);
    setIsReviewing(false);
    setInspectMoveIndex(null);
  }, [setInspectMoveIndex]);

  const handleSelectReviewPly = useCallback(
    (ply: number) => {
      if (game.moveHistory.length === 0) return;
      const clampedIdx = Math.max(0, Math.min(game.moveHistory.length - 1, ply - 1));
      setInspectMoveIndex(clampedIdx);
    },
    [game.moveHistory.length, setInspectMoveIndex]
  );

  const activeReviewPly =
    isReviewOpen && game.inspectMoveIndex !== null ? game.inspectMoveIndex + 1 : null;

  const activeReviewItem = useMemo(() => {
    if (!isReviewOpen || !reviewSummary || activeReviewPly === null) return null;
    return reviewSummary.items.find((it) => it.ply === activeReviewPly) ?? null;
  }, [isReviewOpen, reviewSummary, activeReviewPly]);

  const showEvalBarVisible =
    !isActiveOnlineMatch &&
    game.variant === 'standard' &&
    ((game.showEvalBar && game.gameMode !== 'online') || (isReviewOpen && game.isGameOver));

  const evalScoreCp = useMemo(() => {
    if (isActiveOnlineMatch) return null;
    if (isReviewOpen) {
      if (activeReviewItem) return activeReviewItem.evalAfterCp;
      if (reviewSummary && reviewSummary.items.length > 0) {
        return reviewSummary.items[reviewSummary.items.length - 1].evalAfterCp;
      }
      return null;
    }
    return liveEvalCp;
  }, [isActiveOnlineMatch, isReviewOpen, activeReviewItem, reviewSummary, liveEvalCp]);

  const isEvalLoading = isActiveOnlineMatch
    ? false
    : isReviewOpen
    ? isReviewing
    : isLiveEvalLoading;

  const bestMoveArrow = useMemo<Move | null>(() => {
    if (isActiveOnlineMatch) return null;
    if (!isReviewOpen || game.variant !== 'standard' || !game.isGameOver) return null;
    if (!activeReviewItem) return null;
    if (activeReviewItem.classification === 'best' || !activeReviewItem.bestMove) return null;
    return activeReviewItem.bestMove;
  }, [isActiveOnlineMatch, isReviewOpen, game.variant, game.isGameOver, activeReviewItem]);

  const handleCloseGameOverModal = useCallback(() => {
    markOnlineModalDismissed(socket.roomState);
    game.setModalData(null);
  }, [markOnlineModalDismissed, socket.roomState, game]);

  const handleGameOverNewGame = useCallback(() => {
    resetReviewState();
    clearReactions();
    if (socket.roomState) {
      markOnlineModalDismissed(socket.roomState);
      socket.leaveRoom();
    }
    game.setModalData(null);
    setDrawerTab(null);

    if (game.gameMode === 'online') {
      game.setGameMode('pve-red');
      game.startNewGame('pve-red');
      showToast('Đã bắt đầu ván mới với máy');
    } else {
      game.startNewGame();
      showToast('Đã bắt đầu ván mới');
    }
    scrollToBoard();
  }, [resetReviewState, clearReactions, markOnlineModalDismissed, socket, game, setDrawerTab, showToast, scrollToBoard]);

  const handleGameOverRematch = useCallback(() => {
    if (socket.isSpectator) return;
    resetReviewState();
    clearReactions();
    markOnlineModalDismissed(socket.roomState);
    socket.requestRematch();
    showToast('Đã gửi lời mời đấu lại');
  }, [resetReviewState, clearReactions, markOnlineModalDismissed, socket, showToast]);

  const handleCreateOnlineRoom = useCallback(() => {
    resetReviewState();
    clearReactions();
    if (socket.roomState) {
      markOnlineModalDismissed(socket.roomState);
      socket.leaveRoom();
    }
    game.setModalData(null);
    setDrawerTab(null);
    setDraftVariant(game.variant);
    game.startNewGame('online');
    setLobbyInitialTab('create');
    setIsOnlineModalOpen(true);
  }, [
    resetReviewState,
    clearReactions,
    markOnlineModalDismissed,
    socket,
    game,
    setDrawerTab,
    setDraftVariant,
    setLobbyInitialTab,
    setIsOnlineModalOpen
  ]);

  const handleLeaveOnlineRoom = useCallback(() => {
    resetReviewState();
    clearReactions();
    socket.leaveRoom();
    setDrawerTab(null);
    game.setGameMode('pve-red');
    game.startNewGame('pve-red');
  }, [resetReviewState, clearReactions, socket, game, setDrawerTab]);

  const handleConfirmResign = useCallback(() => {
    if (isOnlineGame) {
      socket.resign();
    } else {
      game.setIsGameOver(true);
      audioRef.current?.playDefeat();
      game.setModalData({
        title: 'Đầu Hàng',
        desc: `Bên ${game.turn === 'r' ? 'Đỏ' : 'Đen'} đã xin hàng.`,
        resultType: 'defeat'
      });
      if (game.moveHistory.length > 0) {
        void recordMatchOutcome('loss', Math.ceil(game.moveHistory.length / 2));
      }
    }
    setResignModalOpen(false);
  }, [isOnlineGame, socket, game, audioRef, recordMatchOutcome, setResignModalOpen]);

  const handleStartConfiguredGame = useCallback(() => {
    if (!ui.hasSelectedMode) {
      showToast('Hãy chọn chế độ chơi trước khi bắt đầu.');
      return;
    }
    resetReviewState();
    clearReactions();
    setDrawerTab(null);
    if (ui.draftGameMode === 'online') {
      setStartMenuOpen(false);
      setLobbyInitialTab('ranked');
      setIsOnlineModalOpen(true);
      return;
    }
    if (socket.roomState) socket.leaveRoom();
    setIsBoardVisible(true);
    setStartMenuOpen(false);
    game.setDifficulty(ui.draftDifficulty);
    game.setAutoFlip(ui.draftAutoFlip);
    game.startNewGame(ui.draftGameMode, ui.draftVariant, ui.draftTimeLimit);
    showToast(
      `Ván mới: ${ui.draftVariant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa'} · ${
        ui.draftGameMode === 'pvp' ? '2 người' : `Máy ${DIFFICULTY_LABELS[ui.draftDifficulty]}`
      }`
    );
    scrollToBoard();
  }, [
    ui.hasSelectedMode,
    ui.draftGameMode,
    ui.draftDifficulty,
    ui.draftAutoFlip,
    ui.draftVariant,
    ui.draftTimeLimit,
    resetReviewState,
    clearReactions,
    setDrawerTab,
    setStartMenuOpen,
    setLobbyInitialTab,
    setIsOnlineModalOpen,
    setIsBoardVisible,
    socket,
    game,
    showToast,
    scrollToBoard
  ]);

  const handleResumeSavedGameWithReset = useCallback(
    async (savedGame: Parameters<typeof handleResumeSavedGame>[0]) => {
      resetReviewState();
      clearReactions();
      await handleResumeSavedGame(savedGame);
    },
    [resetReviewState, clearReactions, handleResumeSavedGame]
  );

  const handleSelectOpeningWithReset = useCallback(
    async (openingId: string) => {
      resetReviewState();
      clearReactions();
      await handleSelectOpeningForNewGame(openingId);
    },
    [resetReviewState, clearReactions, handleSelectOpeningForNewGame]
  );

  const rematchRequested = socket.roomState?.rematchRequested || null;
  const rematchRequestedByOpponent =
    !socket.isSpectator && !!(rematchRequested && rematchRequested !== socket.myColor);
  const myRematchRequested =
    !socket.isSpectator && !!(rematchRequested && rematchRequested === socket.myColor);

  const handleCannonComplete = useCallback(() => setCannonJumpAnim(null), [setCannonJumpAnim]);
  const handleChariotComplete = useCallback(() => setChariotChargeAnim(null), [setChariotChargeAnim]);
  const handleHorseComplete = useCallback(() => setHorseKickAnim(null), [setHorseKickAnim]);
  const handleExitInspect = useCallback(() => setInspectMoveIndex(null), [setInspectMoveIndex]);

  const handleOpenResignModal = useCallback(() => {
    if (isOnlineGame && socket.isSpectator) return;
    setResignModalOpen(true);
  }, [isOnlineGame, socket.isSpectator, setResignModalOpen]);

  const handleToggleMovesDrawer = useCallback(() => {
    setDrawerTab((prev) => (prev === 'moves' ? null : 'moves'));
  }, [setDrawerTab]);

  const handleToggleChatDrawer = useCallback(() => {
    setLastSeenChatCount(socket.chatMessages.length);
    setDrawerTab((prev) => (prev === 'chat' ? null : 'chat'));
  }, [socket.chatMessages.length, setLastSeenChatCount, setDrawerTab]);

  const handleChangeDrawerTab = useCallback(
    (tab: 'moves' | 'chat') => {
      if (tab === 'chat') setLastSeenChatCount(socket.chatMessages.length);
      setDrawerTab(tab);
    },
    [socket.chatMessages.length, setLastSeenChatCount, setDrawerTab]
  );

  const handlePondPointerDown = useMemo(
    () => createPondPointerHandler(anyOverlayOpen || ui.drawerTab !== null),
    [createPondPointerHandler, anyOverlayOpen, ui.drawerTab]
  );

  const opponentPlayer = useMemo(() => {
    if (!isOnlineGame || socket.isSpectator || !socket.roomState || !socket.myColor) return null;
    return socket.myColor === 'r' ? socket.roomState.blackPlayer : socket.roomState.redPlayer;
  }, [isOnlineGame, socket.isSpectator, socket.roomState, socket.myColor]);

  const opponentUid = opponentPlayer?.uid ?? null;
  const opponentName = opponentPlayer?.name ?? 'Đối thủ';

  const handleAddFriendFromMatch = useCallback(
    async (targetUid: string, targetName: string) => {
      if (!user || user.isAnonymous) {
        showToast('Vui lòng đăng nhập bằng Google hoặc Email để kết bạn.');
        ui.handleOpenAuthModal();
        throw new Error('auth-required');
      }
      const res = await sendFriendRequest(
        {
          uid: user.uid,
          displayName: profile?.displayName || user.displayName || 'Kỳ thủ',
          photoURL: profile?.photoURL ?? user.photoURL ?? null
        },
        targetUid,
        targetName
      );
      if (res.ok) {
        showToast(`Đã gửi lời mời kết bạn tới ${targetName}`);
      } else {
        showToast(res.error || 'Không thể gửi lời mời kết bạn.');
        throw new Error(res.error || 'friend-request-failed');
      }
    },
    [user, profile, showToast, ui]
  );

  return (
    <div
      id="top"
      suppressHydrationWarning
      onPointerDown={handlePondPointerDown}
      className="relative isolate min-h-screen min-h-[100dvh] flex flex-col pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] xq-page-shell sm:p-4 select-none overflow-x-clip font-sans transition-[background-color,color] duration-200 ease-[var(--ease-out-smooth)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
    >
      {enableKoiPond && (
        <KoiPondBackground colorMode={colorMode} controllerRef={pondControllerRef} />
      )}

      <GameHeader
        colorMode={colorMode}
        onShareRoom={handleShareRoom}
        copiedShareLink={copiedShareLink}
        onOpenAuthModal={ui.handleOpenAuthModal}
        onOpenProfileDrawer={ui.handleOpenProfileDrawer}
        onOpenMenu={ui.handleOpenSettingsMenu}
        modeBadgeLabel={ui.isBoardVisible ? modeBadgeLabel : undefined}
        onOpenModeModal={handleOpenStartMenu}
        user={user}
        userElo={activeUserElo}
        userName={user?.displayName || profile?.displayName || 'Kỳ Thủ'}
        isOnlineGame={isOnlineGame}
      />

      <GameStageLayout
        isBoardVisible={ui.isBoardVisible}
        startMenuOpen={ui.startMenuOpen}
        isOnlineModalOpen={ui.isOnlineModalOpen}
        isOnlineGame={isOnlineGame}
        colorMode={colorMode}
        game={game}
        socket={socket}
        playerDisplay={playerDisplay}
        displayedCapturedRed={displayedCapturedRed}
        displayedCapturedBlack={displayedCapturedBlack}
        drawerTab={ui.drawerTab}
        unreadChatCount={unreadChatCount}
        rematchRequestedByOpponent={rematchRequestedByOpponent}
        myRematchRequested={myRematchRequested}
        topReaction={topReaction}
        bottomReaction={bottomReaction}
        isReactionOnCooldown={isReactionOnCooldown}
        muteOpponentReactions={muteOpponentReactions}
        onSendReaction={sendReaction}
        onToggleMuteOpponentReactions={toggleMuteOpponentReactions}
        boardStageRef={boardStageRef}
        boardContainerRef={boardContainerRef}
        onOpenStartMenu={handleOpenStartMenu}
        onExitInspect={handleExitInspect}
        onCannonComplete={handleCannonComplete}
        onChariotComplete={handleChariotComplete}
        onHorseComplete={handleHorseComplete}
        onOpenResignModal={handleOpenResignModal}
        onNewGame={handleGameOverNewGame}
        onRequestRematch={handleGameOverRematch}
        onLeaveRoom={handleLeaveOnlineRoom}
        onToggleMovesDrawer={handleToggleMovesDrawer}
        onToggleChatDrawer={handleToggleChatDrawer}
        showEvalBarVisible={showEvalBarVisible}
        evalScoreCp={evalScoreCp}
        isEvalLoading={isEvalLoading}
        bestMoveArrow={bestMoveArrow}
        isReviewOpen={isReviewOpen}
        isReviewing={isReviewing}
        reviewProgress={reviewProgress}
        reviewSummary={reviewSummary}
        activeReviewPly={activeReviewPly}
        onSelectReviewPly={handleSelectReviewPly}
        onCloseReview={handleCloseReview}
        onStartReview={handleStartReview}
      />

      <GameModalsHost
        game={game}
        socket={socket}
        shouldMountBridge={shouldMountBridge}
        onlineSocketEnabled={onlineSocketEnabled}
        handleBridgeSync={handleBridgeSync}
        handleRemoteMove={handleRemoteMove}
        getAuthToken={getAuthToken}
        onEloPersisted={handleEloPersisted}
        user={user}
        profile={profile}
        signInWithEmail={signInWithEmail}
        signUpWithEmail={signUpWithEmail}
        signInWithGoogle={signInWithGoogle}
        signInGuest={signInGuest}
        signOutUser={signOutUser}
        resetPassword={resetPassword}
        refreshProfile={refreshProfile}
        refreshProfileTrigger={ui.refreshProfileTrigger}
        isBoardVisible={ui.isBoardVisible}
        isOnlineGame={isOnlineGame}
        drawerTab={ui.drawerTab}
        onChangeDrawerTab={handleChangeDrawerTab}
        onCloseDrawer={ui.handleCloseDrawer}
        copiedFen={copiedFen}
        onCopyFen={handleCopyFen}
        startMenuOpen={ui.startMenuOpen}
        onCloseStartMenu={() => setStartMenuOpen(false)}
        hasSelectedMode={ui.hasSelectedMode}
        draftVariant={ui.draftVariant}
        draftGameMode={ui.draftGameMode}
        draftDifficulty={ui.draftDifficulty}
        draftTimeLimit={ui.draftTimeLimit}
        draftAutoFlip={ui.draftAutoFlip}
        onChangeDraftVariant={setDraftVariant}
        onChangeDraftGameMode={ui.handleChangeDraftGameMode}
        onChangeDraftDifficulty={ui.setDraftDifficulty}
        onChangeDraftTimeLimit={ui.setDraftTimeLimit}
        onToggleDraftAutoFlip={() => ui.setDraftAutoFlip((prev) => !prev)}
        onStartConfiguredGame={handleStartConfiguredGame}
        eloStd={eloStd}
        eloJq={eloJq}
        activeUserElo={activeUserElo}
        statsStandardData={statsStandardData}
        statsJieqiData={statsJieqiData}
        rematchRequestedByOpponent={rematchRequestedByOpponent}
        myRematchRequested={myRematchRequested}
        onCloseGameOverModal={handleCloseGameOverModal}
        onGameOverNewGame={handleGameOverNewGame}
        onGameOverRematch={handleGameOverRematch}
        onCreateOnlineRoom={handleCreateOnlineRoom}
        rulesOpen={ui.rulesOpen}
        onOpenRules={() => ui.setRulesOpen(true)}
        onCloseRules={() => ui.setRulesOpen(false)}
        resignModalOpen={ui.resignModalOpen}
        onConfirmResign={handleConfirmResign}
        onCancelResign={() => setResignModalOpen(false)}
        isOnlineModalOpen={ui.isOnlineModalOpen}
        onOpenLeaderboard={ui.handleOpenLeaderboard}
        onCloseOnlineModal={() => setIsOnlineModalOpen(false)}
        lobbyInitialTab={ui.lobbyInitialTab}
        initialRoomCode={ui.initialRoomCode}
        onLeaveOnlineRoom={handleLeaveOnlineRoom}
        authModalOpen={ui.authModalOpen}
        onOpenAuthModal={ui.handleOpenAuthModal}
        onCloseAuthModal={() => ui.setAuthModalOpen(false)}
        userDrawerOpen={ui.userDrawerOpen}
        onOpenProfileDrawer={ui.handleOpenProfileDrawer}
        onCloseProfileDrawer={ui.handleCloseProfileDrawer}
        onSaveGame={handleSaveGame}
        onResumeSavedGame={handleResumeSavedGameWithReset}
        saveGameModalOpen={ui.saveGameModalOpen}
        onOpenSaveGameModal={() => ui.setSaveGameModalOpen(true)}
        onCloseSaveGameModal={() => ui.setSaveGameModalOpen(false)}
        openingBookModalOpen={ui.openingBookModalOpen}
        onOpenOpeningBook={() => ui.setOpeningBookModalOpen(true)}
        onCloseOpeningBook={() => ui.setOpeningBookModalOpen(false)}
        onSelectOpeningForNewGame={handleSelectOpeningWithReset}
        settingsModalOpen={ui.settingsModalOpen}
        onCloseSettingsModal={() => ui.setSettingsModalOpen(false)}
        soundMuted={soundMuted}
        onToggleMute={handleToggleMute}
        enableKoiPond={enableKoiPond}
        onToggleKoiPond={handleToggleKoiPond}
        colorMode={colorMode}
        onToggleColorMode={handleToggleColorMode}
        showToast={showToast}
        onSendReaction={sendReaction}
        isReactionOnCooldown={isReactionOnCooldown}
        onStartReview={canStartPostGameReview ? handleStartReview : undefined}
        opponentUid={opponentUid}
        opponentName={opponentName}
        onAddFriend={handleAddFriendFromMatch}
      />

      <GameStatusBanners toastMsg={ui.toastMsg} />
    </div>
  );
}

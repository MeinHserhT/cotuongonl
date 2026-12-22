'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { BotDifficulty, GameVariant, boardToFen } from '@/lib/xiangqi-types';
import { copyToClipboard } from '@/lib/clipboard';
import type { SavedGameData } from '@/lib/firebase';
import type { UseXiangqiSocketReturn } from '@/hooks/useXiangqiSocket';
import type { useXiangqiGame } from '@/hooks/useXiangqiGame';
import { buildOpeningPresetState } from './game-helpers';

type XiangqiGameController = ReturnType<typeof useXiangqiGame>;

export interface UseGamePersistenceParams {
  game: XiangqiGameController;
  socket: UseXiangqiSocketReturn;
  user: User | null;
  displayedCapturedRed: string[];
  displayedCapturedBlack: string[];
  drawerTab: 'moves' | 'chat' | null;
  anyOverlayOpen: boolean;
  onCloseDrawer: () => void;
  onOpenAuthModal: () => void;
  onCloseProfileDrawer: () => void;
  onPrepareLoadedBoard: () => void;
  onProfileRefreshTick: () => void;
  resetMatchStartClock: () => void;
  scrollToBoard: () => void;
  showToast: (msg: string) => void;
}

export function useGamePersistence({
  game,
  socket,
  user,
  displayedCapturedRed,
  displayedCapturedBlack,
  drawerTab,
  anyOverlayOpen,
  onCloseDrawer,
  onOpenAuthModal,
  onCloseProfileDrawer,
  onPrepareLoadedBoard,
  onProfileRefreshTick,
  resetMatchStartClock,
  scrollToBoard,
  showToast
}: UseGamePersistenceParams) {
  const gameRef = useRef<XiangqiGameController>(game);
  useEffect(() => {
    gameRef.current = game;
  }, [game]);

  const [copiedFen, setCopiedFen] = useState<boolean>(false);
  const currentFen = useMemo(
    () => boardToFen(game.displayBoard, game.turn),
    [game.displayBoard, game.turn]
  );

  const handleCopyFen = useCallback(() => {
    void copyToClipboard(currentFen);
    setCopiedFen(true);
    showToast('Đã sao chép FEN');
    setTimeout(() => setCopiedFen(false), 2000);
  }, [currentFen, showToast]);

  const [copiedShareLink, setCopiedShareLink] = useState<boolean>(false);
  const handleShareRoom = useCallback(() => {
    if (typeof window !== 'undefined' && socket.roomState?.roomCode) {
      const shareUrl = `${window.location.origin}?room=${socket.roomState.roomCode}`;
      void copyToClipboard(shareUrl);
      setCopiedShareLink(true);
      showToast('Đã sao chép link mời');
      setTimeout(() => setCopiedShareLink(false), 2500);
      if (
        typeof navigator !== 'undefined' &&
        navigator.share &&
        window.matchMedia('(max-width: 767px)').matches
      ) {
        navigator
          .share({
            title: 'Cờ Tướng - Xiangqi Master',
            text: `Mời bạn vào bàn cờ #${socket.roomState.roomCode} đấu Cờ Tướng cùng mình!`,
            url: shareUrl
          })
          .catch(() => {});
      }
    }
  }, [socket.roomState, showToast]);

  const handleSaveGame = useCallback(
    async (name: string) => {
      if (!user) {
        onOpenAuthModal();
        throw new Error('Vui lòng đăng nhập để lưu ván cờ.');
      }
      const [{ saveGameState }, { serializeMovesCompact }] = await Promise.all([
        import('@/lib/firebase'),
        import('@/lib/game-serialization')
      ]);
      await saveGameState(user.uid, {
        name,
        gameMode: game.gameMode,
        variant: game.variant,
        turn: game.turn,
        boardJson: JSON.stringify(game.board),
        hiddenBoardJson: game.variant === 'jieqi' ? JSON.stringify(game.hiddenBoard) : null,
        movesJson: serializeMovesCompact(game.moveHistory),
        capturedRed: displayedCapturedRed,
        capturedBlack: displayedCapturedBlack,
        difficulty: game.difficulty,
        timeLimit: game.timeLimit
      });
      onProfileRefreshTick();
      showToast(`Đã lưu ván "${name}"`);
    },
    [
      user,
      onOpenAuthModal,
      game.gameMode,
      game.variant,
      game.turn,
      game.board,
      game.hiddenBoard,
      game.moveHistory,
      game.difficulty,
      game.timeLimit,
      displayedCapturedRed,
      displayedCapturedBlack,
      onProfileRefreshTick,
      showToast
    ]
  );

  const handleResumeSavedGame = useCallback(
    async (savedGame: SavedGameData) => {
      try {
        const { replaySavedGame } = await import('@/lib/game-serialization');
        const savedVariant: GameVariant = savedGame.variant === 'jieqi' ? 'jieqi' : 'standard';
        const parsedBoard = savedGame.boardJson
          ? (JSON.parse(savedGame.boardJson) as (string | null)[][])
          : null;
        const parsedHidden = savedGame.hiddenBoardJson
          ? (JSON.parse(savedGame.hiddenBoardJson) as (string | null)[][])
          : null;

        const replayed = replaySavedGame(
          savedGame.movesJson || '[]',
          savedVariant,
          parsedHidden,
          parsedBoard
        );

        const validModes = ['pve-red', 'pve-black', 'pvp'] as const;
        const restoredMode: 'pve-red' | 'pve-black' | 'pvp' = validModes.includes(
          savedGame.gameMode as (typeof validModes)[number]
        )
          ? (savedGame.gameMode as 'pve-red' | 'pve-black' | 'pvp')
          : 'pve-red';

        const validDiffs: BotDifficulty[] = ['easy', 'medium', 'hard', 'master'];
        const restoredDiff = validDiffs.includes(savedGame.difficulty as BotDifficulty)
          ? (savedGame.difficulty as BotDifficulty)
          : undefined;

        if (socket.roomState) {
          socket.leaveRoom();
        }

        onPrepareLoadedBoard();
        game.restoreSavedGameState({
          board: replayed.moveHistory.length > 0 ? replayed.board : parsedBoard || replayed.board,
          hiddenBoard: replayed.hiddenBoard,
          variant: savedVariant,
          turn: savedGame.turn || replayed.turn,
          moveHistory: replayed.moveHistory,
          capturedRecords: replayed.capturedRecords,
          undoSnapshots: replayed.undoSnapshots,
          gameMode: restoredMode,
          difficulty: restoredDiff,
          timeLimit: typeof savedGame.timeLimit === 'number' ? savedGame.timeLimit : undefined
        });
        resetMatchStartClock();
        onCloseProfileDrawer();
        showToast(`Đã mở ván "${savedGame.name}"`);
        scrollToBoard();
      } catch (err) {
        console.error('Lỗi nạp ván cờ:', err);
        showToast('Không thể nạp ván cờ đã lưu.');
      }
    },
    [
      socket,
      game,
      onPrepareLoadedBoard,
      resetMatchStartClock,
      onCloseProfileDrawer,
      showToast,
      scrollToBoard
    ]
  );

  const handleSelectOpeningForNewGame = useCallback(
    async (openingId: string) => {
      const presetState = await buildOpeningPresetState(openingId);
      if (socket.roomState) {
        socket.leaveRoom();
      }
      onPrepareLoadedBoard();
      game.restoreSavedGameState({
        board: presetState.workingBoard,
        hiddenBoard: presetState.emptyHidden,
        variant: 'standard',
        turn: presetState.currentSide,
        moveHistory: presetState.presetRecords,
        capturedRecords: [],
        undoSnapshots: presetState.presetUndoSnapshots,
        gameMode: presetState.mode
      });
      resetMatchStartClock();
      showToast(`Đã bày thế ${presetState.openingName} (bạn cầm ${presetState.sideLabel}).`);
      scrollToBoard();
    },
    [socket, game, onPrepareLoadedBoard, resetMatchStartClock, showToast, scrollToBoard]
  );

  // Global move-history stepping (ArrowLeft/ArrowRight) when focus is outside form fields and the board grid.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (anyOverlayOpen) return;

      if (e.key === 'Escape' && drawerTab !== null) {
        e.preventDefault();
        onCloseDrawer();
        return;
      }

      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (drawerTab !== null) return;
      const currentGame = gameRef.current;
      const total = currentGame.moveHistory.length;
      if (total === 0) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          target.closest('[role="grid"], [role="slider"], [role="tablist"], [role="radiogroup"], [role="listbox"], dialog'))
      ) {
        return;
      }

      e.preventDefault();
      const curIdx =
        currentGame.inspectMoveIndex !== null ? currentGame.inspectMoveIndex : total - 1;
      if (e.key === 'ArrowLeft') {
        if (curIdx > 0) {
          currentGame.setInspectMoveIndex(curIdx - 1);
        }
      } else if (e.key === 'ArrowRight' && currentGame.inspectMoveIndex !== null) {
        if (currentGame.inspectMoveIndex + 1 >= total - 1) {
          currentGame.setInspectMoveIndex(null);
        } else {
          currentGame.setInspectMoveIndex(currentGame.inspectMoveIndex + 1);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [anyOverlayOpen, drawerTab, onCloseDrawer]);

  return {
    copiedFen,
    handleCopyFen,
    copiedShareLink,
    handleShareRoom,
    handleSaveGame,
    handleResumeSavedGame,
    handleSelectOpeningForNewGame
  };
}

'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { XiangqiBoard } from '@/components/XiangqiBoard';
import { BoardSideTray } from '@/components/BoardSideTray';
import { PlayerBlock } from '@/components/PlayerBlock';
import { InGameActionBar } from '@/components/InGameActionBar';
import { EvalBar } from '@/components/EvalBar';
import { GameReviewPanel } from '@/components/GameReviewPanel';
import type { Move } from '@/lib/xiangqi-types';
import type { GameReviewSummary } from '@/lib/game-review';
import type { UseXiangqiSocketReturn } from '@/hooks/useXiangqiSocket';
import type { useXiangqiGame } from '@/hooks/useXiangqiGame';
import { formatClockSeconds, type PlayerDisplayState } from './game-helpers';
import type { ColorMode } from './useColorMode';
import type { ActiveReactionDisplay } from './useMatchReactions';

type XiangqiGameController = ReturnType<typeof useXiangqiGame>;

export interface GameStageLayoutProps {
  isBoardVisible: boolean;
  startMenuOpen: boolean;
  isOnlineModalOpen: boolean;
  isOnlineGame: boolean;
  colorMode: ColorMode;
  game: XiangqiGameController;
  socket: UseXiangqiSocketReturn;
  playerDisplay: PlayerDisplayState;
  displayedCapturedRed: string[];
  displayedCapturedBlack: string[];
  drawerTab: 'moves' | 'chat' | null;
  unreadChatCount: number;
  rematchRequestedByOpponent: boolean;
  myRematchRequested: boolean;
  topReaction: ActiveReactionDisplay | null;
  bottomReaction: ActiveReactionDisplay | null;
  isReactionOnCooldown: boolean;
  muteOpponentReactions: boolean;
  onSendReaction: (reactionId: string) => void;
  onToggleMuteOpponentReactions: () => void;
  boardStageRef: React.RefObject<HTMLDivElement | null>;
  boardContainerRef: React.RefObject<HTMLDivElement | null>;
  onOpenStartMenu: () => void;
  onExitInspect: () => void;
  onCannonComplete: () => void;
  onChariotComplete: () => void;
  onHorseComplete: () => void;
  onOpenResignModal: () => void;
  onNewGame: () => void;
  onRequestRematch: () => void;
  onLeaveRoom: () => void;
  onToggleMovesDrawer: () => void;
  onToggleChatDrawer: () => void;
  showEvalBarVisible: boolean;
  evalScoreCp: number | null;
  isEvalLoading: boolean;
  bestMoveArrow: Move | null;
  isReviewOpen: boolean;
  isReviewing: boolean;
  reviewProgress: { completed: number; total: number };
  reviewSummary: GameReviewSummary | null;
  reviewError?: string | null;
  activeReviewPly: number | null;
  onSelectReviewPly: (ply: number) => void;
  onCloseReview: () => void;
  onStartReview: () => void;
}

const PAGE_H1_TITLE = 'Cờ Tướng - Xiangqi Master: Chơi Cờ Tướng và Cờ Úp Trực Tuyến';

export const GameStageLayout = React.memo(function GameStageLayout({
  isBoardVisible,
  startMenuOpen,
  isOnlineModalOpen,
  isOnlineGame,
  colorMode,
  game,
  socket,
  playerDisplay,
  displayedCapturedRed,
  displayedCapturedBlack,
  drawerTab,
  unreadChatCount,
  rematchRequestedByOpponent,
  myRematchRequested,
  topReaction,
  bottomReaction,
  isReactionOnCooldown,
  muteOpponentReactions,
  onSendReaction,
  onToggleMuteOpponentReactions,
  boardStageRef,
  boardContainerRef,
  onOpenStartMenu,
  onExitInspect,
  onCannonComplete,
  onChariotComplete,
  onHorseComplete,
  onOpenResignModal,
  onNewGame,
  onRequestRematch,
  onLeaveRoom,
  onToggleMovesDrawer,
  onToggleChatDrawer,
  showEvalBarVisible,
  evalScoreCp,
  isEvalLoading,
  bestMoveArrow,
  isReviewOpen,
  isReviewing,
  reviewProgress,
  reviewSummary,
  reviewError = null,
  activeReviewPly,
  onSelectReviewPly,
  onCloseReview,
  onStartReview
}: GameStageLayoutProps) {
  const [mountedOrientation, setMountedOrientation] = useState<'portrait' | 'landscape' | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(orientation: landscape)');
    const syncOrientation = () => setMountedOrientation(mq.matches ? 'landscape' : 'portrait');
    syncOrientation();
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', syncOrientation);
      return () => mq.removeEventListener('change', syncOrientation);
    }
    mq.addListener(syncOrientation);
    return () => mq.removeListener(syncOrientation);
  }, []);

  const { respondDraw } = socket;
  const handleAcceptDraw = useCallback(() => {
    respondDraw(true);
  }, [respondDraw]);

  if (!isBoardVisible) {
    return (
      <main
        id="main-content"
        tabIndex={-1}
        className="relative z-10 flex-1 w-full flex items-center justify-center p-4 pointer-events-none"
      >
        <h1 className="sr-only">{PAGE_H1_TITLE}</h1>
        {!startMenuOpen && !isOnlineModalOpen && (
          <button
            type="button"
            data-pond-solid="true"
            onClick={onOpenStartMenu}
            className="pointer-events-auto min-h-[48px] px-6 py-3 rounded-lg border border-transparent bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-sm flex items-center gap-2 shadow-[var(--shadow-surface)] ui-ease transition-[color,background-color,transform] duration-150 ease-[var(--ease-out-smooth)]"
          >
            <Play className="w-4 h-4 fill-current shrink-0" aria-hidden="true" />
            <span>Chọn chế độ chơi</span>
          </button>
        )}
      </main>
    );
  }

  const {
    isRedAtBottom,
    isTopAi,
    isBottomAi,
    topPlayerName,
    bottomPlayerName,
    topBadgeLabel,
    bottomBadgeLabel,
    topTimerValue,
    bottomTimerValue,
    topPlayerElo,
    bottomPlayerElo
  } = playerDisplay;

  const activeTimeLimit = isOnlineGame ? socket.roomState?.timeLimit || 900 : game.timeLimit;
  const isTimerRunning =
    !game.isGameOver &&
    (isOnlineGame
      ? (socket.roomState?.moveHistory?.length ?? 0) > 0
      : game.timeLimit > 0 && game.moveHistory.length > 0);
  const turnTimer = isOnlineGame ? socket.turnTimer : undefined;
  const moveTimeLimit = isOnlineGame ? socket.roomState?.moveTimeLimit || 60 : 60;

  const topCapturedPieces = isRedAtBottom ? displayedCapturedRed : displayedCapturedBlack;
  const bottomCapturedPieces = isRedAtBottom ? displayedCapturedBlack : displayedCapturedRed;

  const topPlayerProps = {
    isActive: game.turn === (isRedAtBottom ? 'b' : 'r') && !game.isGameOver,
    isRed: !isRedAtBottom,
    avatarChar: !isRedAtBottom ? '帥' : '將',
    title: topPlayerName,
    badgeLabel: topBadgeLabel,
    capturedPieces: topCapturedPieces,
    timer: topTimerValue,
    timeLimit: activeTimeLimit,
    formatSec: formatClockSeconds,
    elo: topPlayerElo,
    theme: game.theme,
    isTimerRunning,
    turnTimer,
    moveTimeLimit,
    isCheck: game.isCheck && game.turn === (isRedAtBottom ? 'b' : 'r'),
    isAiThinking: game.isAiThinking && isTopAi,
    activeReaction: topReaction,
    reactionSlot: 'top' as const,
    colorMode
  };

  const bottomPlayerProps = {
    isActive: game.turn === (isRedAtBottom ? 'r' : 'b') && !game.isGameOver,
    isRed: isRedAtBottom,
    avatarChar: isRedAtBottom ? '帥' : '將',
    title: bottomPlayerName,
    badgeLabel: bottomBadgeLabel,
    capturedPieces: bottomCapturedPieces,
    timer: bottomTimerValue,
    timeLimit: activeTimeLimit,
    formatSec: formatClockSeconds,
    elo: bottomPlayerElo,
    theme: game.theme,
    isTimerRunning,
    turnTimer,
    moveTimeLimit,
    isCheck: game.isCheck && game.turn === (isRedAtBottom ? 'r' : 'b'),
    isAiThinking: game.isAiThinking && isBottomAi,
    isInspecting: game.inspectMoveIndex !== null,
    inspectMoveIndex: game.inspectMoveIndex,
    onExitInspect: onExitInspect,
    opponentDisconnected: socket.opponentDisconnected,
    opponentGraceSeconds: socket.opponentGraceSeconds,
    activeReaction: bottomReaction,
    reactionSlot: 'bottom' as const,
    colorMode
  };

  const isBoardDisabled =
    game.isAiThinking ||
    (isOnlineGame &&
      (!socket.roomState?.isGameStarted || game.turn !== socket.myColor || socket.isSpectator));

  // Defense-in-depth anti-cheat guard: never show eval bar or best-move arrow during active online matches
  const isActiveOnlineMatch = isOnlineGame && !game.isGameOver;
  const effectiveShowEvalBar = !isActiveOnlineMatch && showEvalBarVisible;
  const effectiveBestMoveArrow = isActiveOnlineMatch ? null : bestMoveArrow;
  const effectiveShowReviewPanel = !isActiveOnlineMatch && isReviewOpen;

  // Before client hydration resolves matchMedia, render both CSS-gated branches for Zero-CLS;
  // afterwards mount only the active orientation so 1s timer ticks update 2 PlayerBlocks instead of 4.
  const shouldMountPortrait = mountedOrientation !== 'landscape';
  const shouldMountLandscape = mountedOrientation !== 'portrait';

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="relative z-10 flex-1 max-w-[1440px] w-full mx-auto flex justify-center gap-2.5 sm:gap-3 xq-main-stage xq-stage-enter"
    >
      <h1 className="sr-only">{PAGE_H1_TITLE}</h1>

      <div
        ref={boardStageRef}
        className="xq-board-column flex flex-col items-center gap-2 sm:gap-2.5"
      >
        {/* Portrait layout stacks opponent block and captured tray cleanly above the board */}
        {shouldMountPortrait && (
          <div className="xq-only-portrait xq-portrait-match-board flex-col items-center gap-2">
            <PlayerBlock {...topPlayerProps} orientation="horizontal" className="w-full" />
            <BoardSideTray
              pieces={topCapturedPieces}
              theme={game.theme}
              className="w-full"
              colorMode={colorMode}
            />
          </div>
        )}

        <div className="w-full flex items-stretch justify-center gap-1.5 xq-board-row">
          {shouldMountLandscape && (
            <div
              className={`xq-only-landscape xq-side-player-slot ${topReaction ? 'z-[45]' : ''}`}
            >
              <PlayerBlock {...topPlayerProps} orientation="vertical" />
            </div>
          )}

          {effectiveShowEvalBar && (
            <EvalBar
              scoreCp={evalScoreCp}
              isFlipped={game.isFlipped}
              isLoading={isEvalLoading}
            />
          )}

          <XiangqiBoard
            boardRef={boardContainerRef}
            board={game.displayBoard}
            theme={game.theme}
            colorMode={colorMode}
            isFlipped={game.isFlipped}
            selectedSquare={game.selectedSquare}
            validMoves={game.validMoves}
            lastMove={game.lastMove}
            bestMoveArrow={effectiveBestMoveArrow}
            turn={game.turn}
            isCheck={game.isCheck}
            isInspecting={game.inspectMoveIndex !== null}
            disabled={isBoardDisabled}
            onSquareClick={game.handleSquareClick}
            onExecuteMove={game.executeMove}
            animatingPiece={game.animatingPiece}
            animatingPieceRef={game.animatingPieceRef}
            landingEffect={game.landingEffect}
            boardShake={game.enableHaptics ? game.boardShake : null}
            cannonJumpAnim={game.cannonJumpAnim}
            onCannonComplete={onCannonComplete}
            chariotChargeAnim={game.chariotChargeAnim}
            onChariotComplete={onChariotComplete}
            horseKickAnim={game.horseKickAnim}
            onHorseComplete={onHorseComplete}
            justRevealedSquare={game.justRevealedSquare}
          />

          {shouldMountLandscape && (
            <div
              className={`xq-only-landscape xq-side-player-slot ${bottomReaction ? 'z-[45]' : ''}`}
            >
              <PlayerBlock {...bottomPlayerProps} orientation="vertical" />
            </div>
          )}
        </div>

        {/* Portrait layout places captured tray and active player block beneath the board */}
        {shouldMountPortrait && (
          <div className="xq-only-portrait xq-portrait-match-board flex-col items-center gap-2">
            <BoardSideTray
              pieces={bottomCapturedPieces}
              theme={game.theme}
              className="w-full"
              colorMode={colorMode}
            />
            <PlayerBlock {...bottomPlayerProps} orientation="horizontal" className="w-full" />
          </div>
        )}

        {effectiveShowReviewPanel && (
          <div className="w-full max-w-[560px]">
            <GameReviewPanel
              isReviewing={isReviewing}
              progress={reviewProgress}
              summary={reviewSummary}
              error={reviewError}
              activePly={activeReviewPly}
              onSelectPly={onSelectReviewPly}
              onClose={onCloseReview}
              onStartReview={onStartReview}
            />
          </div>
        )}
      </div>

      <InGameActionBar
        isOnlineGame={isOnlineGame}
        isSpectator={socket.isSpectator}
        isGameOver={game.isGameOver}
        onUndo={game.handleUndo}
        canUndo={game.moveHistory.length > 0 && !game.isAiThinking && !game.isGameOver}
        onResign={onOpenResignModal}
        canResign={!game.isGameOver && !(isOnlineGame && socket.isSpectator)}
        onNewGame={onNewGame}
        onChangeMode={onOpenStartMenu}
        drawOfferedByOpponent={socket.incomingDrawOffer}
        onOfferDraw={socket.offerDraw}
        onAcceptDraw={handleAcceptDraw}
        onRequestRematch={onRequestRematch}
        rematchRequestedByOpponent={rematchRequestedByOpponent}
        myRematchRequested={myRematchRequested}
        onLeaveRoom={onLeaveRoom}
        onOpenMoves={onToggleMovesDrawer}
        onOpenChat={onToggleChatDrawer}
        moveCount={game.moveHistory.length}
        isInspecting={game.inspectMoveIndex !== null}
        unreadChatCount={unreadChatCount}
        activeDrawerTab={drawerTab}
        onSendReaction={onSendReaction}
        isReactionOnCooldown={isReactionOnCooldown}
        muteOpponentReactions={muteOpponentReactions}
        onToggleMuteOpponentReactions={onToggleMuteOpponentReactions}
        colorMode={colorMode}
      />
    </main>
  );
});

GameStageLayout.displayName = 'GameStageLayout';

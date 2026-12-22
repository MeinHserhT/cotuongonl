'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import type { User } from 'firebase/auth';
import {
  BOARD_THEME_LABELS,
  BotDifficulty,
  GameVariant,
  Move,
  MoveNotation,
  PieceColor
} from '@/lib/xiangqi-types';
import type { SavedGameData, UserProfileData } from '@/lib/firebase';
import type { UseXiangqiSocketReturn } from '@/hooks/useXiangqiSocket';
import type { useXiangqiGame } from '@/hooks/useXiangqiGame';
import { StartGameMenuModal } from '@/components/StartGameMenuModal';
import { ChallengeToast } from '@/components/ChallengeToast';
import type { GameModeOption, VariantStatsSummary } from './game-helpers';
import type { ColorMode } from './useColorMode';

type XiangqiGameController = ReturnType<typeof useXiangqiGame>;

export type GameModalsGameSlice = Pick<
  XiangqiGameController,
  | 'variant'
  | 'moveHistory'
  | 'inspectMoveIndex'
  | 'setInspectMoveIndex'
  | 'modalData'
  | 'setModalData'
  | 'startNewGame'
  | 'theme'
  | 'setTheme'
  | 'enablePieceAnimations'
  | 'toggleEnablePieceAnimations'
  | 'enableHaptics'
  | 'toggleEnableHaptics'
  | 'enableWakeLock'
  | 'toggleEnableWakeLock'
  | 'showEvalBar'
  | 'toggleShowEvalBar'
>;

export type GameModalsSocketSlice = Pick<
  UseXiangqiSocketReturn,
  | 'isSpectator'
  | 'chatMessages'
  | 'sendChat'
  | 'roomState'
  | 'incomingDrawOffer'
  | 'respondDraw'
  | 'publicRooms'
  | 'leaderboard'
  | 'isLoadingRooms'
  | 'isLoadingLeaderboard'
  | 'fetchLobbyRooms'
  | 'fetchLeaderboard'
  | 'createRoom'
  | 'joinRoom'
  | 'myColor'
  | 'errorMessage'
  | 'clearError'
  | 'isConnected'
  | 'reconnect'
  | 'friendStatuses'
  | 'challengeNotice'
  | 'queryFriendsPresence'
  | 'sendChallenge'
  | 'clearChallengeNotice'
  | 'incomingChallenge'
  | 'respondChallenge'
  | 'clearIncomingChallenge'
>;

// Lazy-load secondary modals, drawers, and the online socket bridge to minimize initial JS payload.
const UnifiedGameConsole = dynamic(
  () => import('@/components/UnifiedGameConsole').then((m) => m.UnifiedGameConsole),
  { ssr: false }
);
const GameOverModal = dynamic(
  () => import('@/components/GameModals').then((m) => m.GameOverModal),
  { ssr: false }
);
const RulesModal = dynamic(
  () => import('@/components/GameModals').then((m) => m.RulesModal),
  { ssr: false }
);
const ResignModal = dynamic(
  () => import('@/components/GameModals').then((m) => m.ResignModal),
  { ssr: false }
);
const LeaveRoomModal = dynamic(
  () => import('@/components/GameModals').then((m) => m.LeaveRoomModal),
  { ssr: false }
);
const DrawOfferModal = dynamic(
  () => import('@/components/GameModals').then((m) => m.DrawOfferModal),
  { ssr: false }
);
const OnlineSocketBridge = dynamic(
  () => import('@/components/OnlineSocketBridge').then((m) => m.OnlineSocketBridge),
  { ssr: false }
);
const OnlineLobbyModal = dynamic(
  () => import('@/components/OnlineLobbyModal').then((m) => m.OnlineLobbyModal),
  { ssr: false }
);
const AuthModal = dynamic(
  () => import('@/components/AuthModal').then((m) => m.AuthModal),
  { ssr: false }
);
const UserProfileDrawer = dynamic(
  () => import('@/components/UserProfileDrawer').then((m) => m.UserProfileDrawer),
  { ssr: false }
);
const SaveGameModal = dynamic(
  () => import('@/components/SaveGameModal').then((m) => m.SaveGameModal),
  { ssr: false }
);
const OpeningBookModal = dynamic(
  () => import('@/components/OpeningBookModal').then((m) => m.OpeningBookModal),
  { ssr: false }
);
const SettingsMenuModal = dynamic(
  () => import('@/components/SettingsMenuModal').then((m) => m.SettingsMenuModal),
  { ssr: false }
);

export interface GameModalsHostProps {
  game: GameModalsGameSlice;
  socket: GameModalsSocketSlice;
  shouldMountBridge: boolean;
  onlineSocketEnabled: boolean;
  handleBridgeSync: (nextSocket: UseXiangqiSocketReturn) => void;
  handleRemoteMove: (
    m: Move,
    notation: MoveNotation,
    finalBoard: (string | null)[][],
    capturedPiece: string | null,
    revealedPiece?: string | null,
    capturedActualPiece?: string | null,
    byColor?: PieceColor
  ) => void;
  getAuthToken: (() => Promise<string>) | undefined;
  onEloPersisted: () => void;
  user: User | null;
  profile: UserProfileData | null;
  signInWithEmail: (email: string, password: string) => Promise<User>;
  signUpWithEmail: (email: string, password: string, displayName: string) => Promise<User>;
  signInWithGoogle: () => Promise<User>;
  signInGuest: () => Promise<User>;
  signOutUser: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  deleteAccountAndData: () => Promise<'full' | 'client' | 'local'>;
  refreshProfile: (currUser?: User | null) => Promise<void>;
  refreshProfileTrigger: number;
  isBoardVisible: boolean;
  isOnlineGame: boolean;
  drawerTab: 'moves' | 'chat' | null;
  onChangeDrawerTab: (tab: 'moves' | 'chat') => void;
  onCloseDrawer: () => void;
  copiedFen: boolean;
  onCopyFen: () => void;
  startMenuOpen: boolean;
  onCloseStartMenu: () => void;
  hasSelectedMode: boolean;
  draftVariant: GameVariant;
  draftGameMode: GameModeOption;
  draftDifficulty: BotDifficulty;
  draftTimeLimit: number;
  draftAutoFlip: boolean;
  onChangeDraftVariant: (v: GameVariant) => void;
  onChangeDraftGameMode: (m: GameModeOption) => void;
  onChangeDraftDifficulty: (d: BotDifficulty) => void;
  onChangeDraftTimeLimit: (t: number) => void;
  onToggleDraftAutoFlip: () => void;
  onStartConfiguredGame: () => void;
  eloStd: number;
  eloJq: number;
  activeUserElo: number;
  statsStandardData: VariantStatsSummary;
  statsJieqiData: VariantStatsSummary;
  rematchRequestedByOpponent: boolean;
  myRematchRequested: boolean;
  onCloseGameOverModal: () => void;
  onGameOverNewGame: () => void;
  onGameOverRematch: () => void;
  onCreateOnlineRoom: () => void;
  rulesOpen: boolean;
  onOpenRules: () => void;
  onCloseRules: () => void;
  resignModalOpen: boolean;
  onConfirmResign: () => void;
  onCancelResign: () => void;
  leaveRoomModalOpen: boolean;
  onConfirmLeaveRoom: () => void;
  onCancelLeaveRoom: () => void;
  isOnlineModalOpen: boolean;
  onOpenLeaderboard: () => void;
  onCloseOnlineModal: () => void;
  lobbyInitialTab: 'lobby' | 'ranked' | 'create' | 'leaderboard' | 'code';
  initialRoomCode: string;
  onLeaveOnlineRoom: () => void;
  authModalOpen: boolean;
  onOpenAuthModal: () => void;
  onCloseAuthModal: () => void;
  userDrawerOpen: boolean;
  onOpenProfileDrawer: () => void;
  onCloseProfileDrawer: () => void;
  onSaveGame: (name: string) => Promise<void>;
  onResumeSavedGame: (savedGame: SavedGameData) => Promise<void>;
  saveGameModalOpen: boolean;
  onOpenSaveGameModal: () => void;
  onCloseSaveGameModal: () => void;
  openingBookModalOpen: boolean;
  onOpenOpeningBook: () => void;
  onCloseOpeningBook: () => void;
  onSelectOpeningForNewGame: (openingId: string) => Promise<void>;
  settingsModalOpen: boolean;
  onCloseSettingsModal: () => void;
  soundMuted: boolean;
  onToggleMute: () => void;
  enableKoiPond: boolean;
  onToggleKoiPond: () => void;
  colorMode: ColorMode;
  onToggleColorMode: (event?: React.MouseEvent<HTMLElement>) => void;
  showToast: (msg: string) => void;
  onSendReaction: (reactionId: string) => void;
  isReactionOnCooldown: boolean;
  onStartReview?: () => void;
  opponentUid?: string | null;
  opponentName?: string;
  onAddFriend?: (uid: string, name: string) => Promise<void> | void;
}

export const GameModalsHost = React.memo(function GameModalsHost({
  game,
  socket,
  shouldMountBridge,
  onlineSocketEnabled,
  handleBridgeSync,
  handleRemoteMove,
  getAuthToken,
  onEloPersisted,
  user,
  profile,
  signInWithEmail,
  signUpWithEmail,
  signInWithGoogle,
  signInGuest,
  signOutUser,
  resetPassword,
  deleteAccountAndData,
  refreshProfile,
  refreshProfileTrigger,
  isBoardVisible,
  isOnlineGame,
  drawerTab,
  onChangeDrawerTab,
  onCloseDrawer,
  copiedFen,
  onCopyFen,
  startMenuOpen,
  onCloseStartMenu,
  hasSelectedMode,
  draftVariant,
  draftGameMode,
  draftDifficulty,
  draftTimeLimit,
  draftAutoFlip,
  onChangeDraftVariant,
  onChangeDraftGameMode,
  onChangeDraftDifficulty,
  onChangeDraftTimeLimit,
  onToggleDraftAutoFlip,
  onStartConfiguredGame,
  eloStd,
  eloJq,
  activeUserElo,
  statsStandardData,
  statsJieqiData,
  rematchRequestedByOpponent,
  myRematchRequested,
  onCloseGameOverModal,
  onGameOverNewGame,
  onGameOverRematch,
  onCreateOnlineRoom,
  rulesOpen,
  onOpenRules,
  onCloseRules,
  resignModalOpen,
  onConfirmResign,
  onCancelResign,
  leaveRoomModalOpen,
  onConfirmLeaveRoom,
  onCancelLeaveRoom,
  isOnlineModalOpen,
  onOpenLeaderboard,
  onCloseOnlineModal,
  lobbyInitialTab,
  initialRoomCode,
  onLeaveOnlineRoom,
  authModalOpen,
  onOpenAuthModal,
  onCloseAuthModal,
  userDrawerOpen,
  onOpenProfileDrawer,
  onCloseProfileDrawer,
  onSaveGame,
  onResumeSavedGame,
  saveGameModalOpen,
  onOpenSaveGameModal,
  onCloseSaveGameModal,
  openingBookModalOpen,
  onOpenOpeningBook,
  onCloseOpeningBook,
  onSelectOpeningForNewGame,
  settingsModalOpen,
  onCloseSettingsModal,
  soundMuted,
  onToggleMute,
  enableKoiPond,
  onToggleKoiPond,
  colorMode,
  onToggleColorMode,
  showToast,
  onSendReaction,
  isReactionOnCooldown,
  onStartReview,
  opponentUid,
  opponentName,
  onAddFriend
}: GameModalsHostProps) {
  return (
    <>
      {isBoardVisible && drawerTab !== null && (
        <UnifiedGameConsole
          isOpen={drawerTab !== null}
          activeTab={drawerTab ?? 'moves'}
          onChangeTab={onChangeDrawerTab}
          onClose={onCloseDrawer}
          variant={game.variant}
          eloStandard={eloStd}
          eloJieqi={eloJq}
          isOnlineGame={isOnlineGame}
          isSpectator={socket.isSpectator}
          moveHistory={game.moveHistory}
          inspectMoveIndex={game.inspectMoveIndex}
          onSelectMove={(idx) => game.setInspectMoveIndex(idx)}
          onExitInspect={() => game.setInspectMoveIndex(null)}
          onCopyFen={onCopyFen}
          copiedFen={copiedFen}
          chatMessages={socket.chatMessages}
          onSendMessage={(txt, isQuick) => socket.sendChat(txt, isQuick)}
          onSendReaction={onSendReaction}
          isReactionOnCooldown={isReactionOnCooldown}
          spectatorCount={socket.roomState?.spectators.length}
          roomCode={socket.roomState?.roomCode}
          colorMode={colorMode}
        />
      )}

      <StartGameMenuModal
        isOpen={startMenuOpen}
        onClose={onCloseStartMenu}
        variant={draftVariant}
        onChangeVariant={onChangeDraftVariant}
        gameMode={hasSelectedMode ? draftGameMode : null}
        onChangeGameMode={onChangeDraftGameMode}
        difficulty={draftDifficulty}
        onChangeDifficulty={onChangeDraftDifficulty}
        timeLimit={draftTimeLimit}
        onChangeTimeLimit={onChangeDraftTimeLimit}
        autoFlip={draftAutoFlip}
        onToggleAutoFlip={onToggleDraftAutoFlip}
        isMatchActive={isBoardVisible}
        eloStandard={eloStd}
        eloJieqi={eloJq}
        statsStandard={statsStandardData}
        statsJieqi={statsJieqiData}
        onOpenProfile={onOpenProfileDrawer}
        onOpenLeaderboard={onOpenLeaderboard}
        onStartGame={onStartConfiguredGame}
        colorMode={colorMode}
      />

      {game.modalData && (
        <GameOverModal
          modalData={game.modalData}
          isOnline={isOnlineGame}
          isSpectator={socket.isSpectator}
          onClose={onCloseGameOverModal}
          onNewGame={onGameOverNewGame}
          onRematch={socket.isSpectator ? undefined : onGameOverRematch}
          rematchRequestedByOpponent={rematchRequestedByOpponent}
          myRematchRequested={myRematchRequested}
          onCreateOnlineRoom={onCreateOnlineRoom}
          onStartReview={onStartReview}
          currentUserUid={user?.uid ?? null}
          opponentUid={opponentUid}
          opponentName={opponentName}
          onAddFriend={onAddFriend}
        />
      )}

      {rulesOpen && <RulesModal isOpen={rulesOpen} onClose={onCloseRules} />}

      {resignModalOpen && !(isOnlineGame && socket.isSpectator) && (
        <ResignModal
          isOpen={resignModalOpen}
          onConfirm={onConfirmResign}
          onCancel={onCancelResign}
        />
      )}

      {leaveRoomModalOpen && (
        <LeaveRoomModal
          isOpen={leaveRoomModalOpen}
          onConfirm={onConfirmLeaveRoom}
          onCancel={onCancelLeaveRoom}
        />
      )}

      {socket.incomingDrawOffer && !socket.isSpectator && (
        <DrawOfferModal
          isOpen={socket.incomingDrawOffer}
          onAccept={() => socket.respondDraw(true)}
          onDecline={() => socket.respondDraw(false)}
        />
      )}

      {shouldMountBridge && (
        <OnlineSocketBridge
          enabled={onlineSocketEnabled}
          onRemoteMove={handleRemoteMove}
          getAuthToken={getAuthToken}
          authUid={user?.uid ?? null}
          onEloPersisted={onEloPersisted}
          onSync={handleBridgeSync}
        />
      )}

      {isOnlineModalOpen && (
        <OnlineLobbyModal
          isOpen={isOnlineModalOpen}
          onClose={onCloseOnlineModal}
          publicRooms={socket.publicRooms}
          leaderboard={socket.leaderboard}
          isLoadingRooms={socket.isLoadingRooms}
          isLoadingLeaderboard={socket.isLoadingLeaderboard}
          onRefreshRooms={socket.fetchLobbyRooms}
          onRefreshLeaderboard={socket.fetchLeaderboard}
          userElo={activeUserElo}
          eloStandard={eloStd}
          eloJieqi={eloJq}
          defaultVariant={draftVariant}
          initialTab={lobbyInitialTab}
          initialRoomCode={initialRoomCode}
          onCreateRoom={(
            hostName,
            _hostColor,
            limit,
            isPub,
            _isRk,
            playerElo,
            onlineVariant,
            matchmake
          ) => {
            game.setModalData(null);
            const effectiveElo = playerElo || (onlineVariant === 'jieqi' ? eloJq : eloStd);
            socket.createRoom(
              hostName,
              'random',
              limit,
              isPub,
              true,
              effectiveElo,
              onlineVariant,
              !!matchmake
            );
            game.startNewGame('online', onlineVariant, limit);
          }}
          onJoinRoom={(code, name, asSpectator, playerElo) => {
            game.setModalData(null);
            socket.joinRoom(code, name, asSpectator, playerElo || activeUserElo);
          }}
          onLeaveRoom={onLeaveOnlineRoom}
          roomState={socket.roomState}
          myColor={socket.myColor}
          errorMessage={socket.errorMessage}
          onClearError={socket.clearError}
          isConnected={socket.isConnected}
          onReconnect={socket.reconnect}
          theme={game.theme}
          colorMode={colorMode}
        />
      )}

      {authModalOpen && (
        <AuthModal
          isOpen={authModalOpen}
          onClose={onCloseAuthModal}
          signInWithEmail={signInWithEmail}
          signUpWithEmail={signUpWithEmail}
          signInWithGoogle={signInWithGoogle}
          signInGuest={signInGuest}
          resetPassword={resetPassword}
          initialTab="login"
          onSuccess={() => {
            showToast('Đã đăng nhập. Hồ sơ đã được đồng bộ.');
            void refreshProfile();
          }}
        />
      )}

      {userDrawerOpen && (
        <UserProfileDrawer
          isOpen={userDrawerOpen}
          onClose={onCloseProfileDrawer}
          profile={profile}
          statsStandard={statsStandardData}
          statsJieqi={statsJieqiData}
          onOpenAuthModal={onOpenAuthModal}
          onSignOut={() => {
            void signOutUser();
            onCloseProfileDrawer();
            showToast('Đã đăng xuất.');
          }}
          onDeleteAccount={async () => {
            const mode = await deleteAccountAndData();
            onCloseProfileDrawer();
            showToast(
              mode === 'local'
                ? 'Đã xóa toàn bộ dữ liệu cục bộ trên trình duyệt.'
                : 'Đã xóa tài khoản và dữ liệu của bạn.'
            );
            window.setTimeout(() => window.location.reload(), 600);
            return mode;
          }}
          onResumeGame={onResumeSavedGame}
          onSaveCurrentGame={() => {
            if (!user) {
              onOpenAuthModal();
              showToast('Vui lòng đăng nhập để lưu ván cờ');
              return;
            }
            onOpenSaveGameModal();
          }}
          refreshTrigger={refreshProfileTrigger}
          colorMode={colorMode}
          friendStatuses={socket.friendStatuses}
          challengeNotice={socket.challengeNotice}
          onQueryFriendsPresence={socket.queryFriendsPresence}
          onSendChallenge={socket.sendChallenge}
          onClearChallengeNotice={socket.clearChallengeNotice}
        />
      )}

      <ChallengeToast
        challenge={socket.incomingChallenge}
        onRespond={socket.respondChallenge}
        onDismiss={socket.clearIncomingChallenge}
      />

      {saveGameModalOpen && (
        <SaveGameModal
          isOpen={saveGameModalOpen}
          onClose={onCloseSaveGameModal}
          onSave={onSaveGame}
          defaultName={`Ván cờ - Nước ${game.moveHistory.length}`}
        />
      )}

      {openingBookModalOpen && (
        <OpeningBookModal
          isOpen={openingBookModalOpen}
          onClose={onCloseOpeningBook}
          onSelectOpeningForNewGame={onSelectOpeningForNewGame}
        />
      )}

      {settingsModalOpen && (
        <SettingsMenuModal
          isOpen={settingsModalOpen}
          onClose={onCloseSettingsModal}
          isMuted={soundMuted}
          onToggleMute={onToggleMute}
          enablePieceAnimations={game.enablePieceAnimations}
          onTogglePieceAnimations={game.toggleEnablePieceAnimations}
          enableHaptics={game.enableHaptics}
          onToggleHaptics={game.toggleEnableHaptics}
          enableWakeLock={game.enableWakeLock}
          onToggleWakeLock={game.toggleEnableWakeLock}
          enableKoiPond={enableKoiPond}
          onToggleKoiPond={onToggleKoiPond}
          showEvalBar={game.showEvalBar}
          onToggleShowEvalBar={game.toggleShowEvalBar}
          colorMode={colorMode}
          onToggleColorMode={onToggleColorMode}
          boardTheme={game.theme}
          onSelectBoardTheme={(t) => {
            game.setTheme(t);
            showToast(`Đã đổi bàn cờ: ${BOARD_THEME_LABELS[t]?.name || t}`);
          }}
          onOpenRules={onOpenRules}
          onOpenOpeningBook={onOpenOpeningBook}
        />
      )}
    </>
  );
});

GameModalsHost.displayName = 'GameModalsHost';

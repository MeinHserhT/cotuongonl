'use client';

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { flushSync } from 'react-dom';
import {
  PieceColor,
  Move,
  MoveNotation,
  MoveRecord,
  BotDifficulty,
  GameVariant,
  INITIAL_BOARD,
  BOARD_THEME_LABELS,
  boardToFen
} from '@/lib/xiangqi-types';
import { formatNotation, isKingInCheck } from '@/lib/xiangqi-rules';
import type { LocalUndoSnapshot } from '@/lib/game-serialization';
import { AudioEngine } from '@/lib/audio';
import { copyToClipboard } from '@/lib/clipboard';
import { useAuth } from '@/hooks/useAuth';
import type { UseXiangqiSocketReturn } from '@/hooks/useXiangqiSocket';
import { useLazyXiangqiSocket } from '@/hooks/useLazyXiangqiSocket';
import type { SavedGameData } from '@/lib/firebase';
import { useXiangqiGame } from '@/hooks/useXiangqiGame';
import { useScreenWakeLock } from '@/lib/mobile-ergonomics';

import dynamic from 'next/dynamic';
import { Play } from 'lucide-react';

import { GameHeader } from '@/components/GameHeader';
import { XiangqiBoard } from '@/components/XiangqiBoard';
import { BoardSideTray } from '@/components/BoardSideTray';
import { PlayerBlock } from '@/components/PlayerBlock';
import { StartGameMenuModal } from '@/components/StartGameMenuModal';
import { InGameActionBar } from '@/components/InGameActionBar';

const DIFFICULTY_LABELS: Record<BotDifficulty, string> = {
  easy: 'Nhập môn',
  medium: 'Cơ bản',
  hard: 'Cao thủ',
  master: 'Kiện tướng',
};

function formatClockSeconds(s: number): string {
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}

function normalizeSetupTimeLimit(limit: number): number {
  return [0, 300, 600, 900].includes(limit) ? limit : 600;
}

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
const DrawOfferModal = dynamic(
  () => import('@/components/GameModals').then((m) => m.DrawOfferModal),
  { ssr: false }
);

// Dynamic lazy-loaded modals & online socket bridge to minimize initial bundle size and boost Core Web Vitals (FCP/LCP)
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
import type { KoiPondController } from '@/components/KoiPondBackground';

const KoiPondBackground = dynamic(
  () => import('@/components/KoiPondBackground').then((m) => m.KoiPondBackground),
  { ssr: false }
);

const SettingsMenuModal = dynamic(
  () => import('@/components/SettingsMenuModal').then((m) => m.SettingsMenuModal),
  { ssr: false }
);

export function XiangqiClientPage() {
  const audio = useRef<AudioEngine | null>(null);
  const soundMutedRef = useRef<boolean>(false);

  const ensureAudioEngine = useCallback((): AudioEngine => {
    if (!audio.current) {
      const instance = new AudioEngine();
      instance.muted = soundMutedRef.current;
      audio.current = instance;
    }
    audio.current.muted = soundMutedRef.current;
    audio.current.unlock();
    return audio.current;
  }, []);

  // Synchronously unlock Web Audio Engine in capture phase across mouse, touch, and keyboard gestures
  // (touchend/pointerup/click are required on iOS Safari & Firefox; capture ensures unlock runs before React onClick)
  useEffect(() => {
    const handleGesture = () => {
      if (soundMutedRef.current) return;
      const engine = audio.current;
      if (
        !engine ||
        !engine.ctx ||
        engine.ctx.state !== 'running' ||
        (!engine.moveBuffer && !engine.loadingMove) ||
        (!engine.captureBuffer && !engine.loadingCapture)
      ) {
        ensureAudioEngine();
      }
    };
    const capturePassive: AddEventListenerOptions = { capture: true, passive: true };
    const gestureEvents = ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'click', 'keydown'] as const;
    for (const evt of gestureEvents) {
      window.addEventListener(evt, handleGesture, capturePassive);
    }
    return () => {
      for (const evt of gestureEvents) {
        window.removeEventListener(evt, handleGesture, true);
      }
    };
  }, [ensureAudioEngine]);

  const [soundMuted, setSoundMuted] = useState<boolean>(false);
  const handleToggleMute = useCallback(() => {
    const nextMuted = !soundMutedRef.current;
    soundMutedRef.current = nextMuted;
    setSoundMuted(nextMuted);
    if (nextMuted) {
      if (audio.current) {
        audio.current.muted = true;
      }
    } else {
      const engine = ensureAudioEngine();
      engine.muted = false;
    }
  }, [ensureAudioEngine]);

  // Toast Notification
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const showToast = useCallback((msg: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMsg(msg);
    toastTimeoutRef.current = setTimeout(() => setToastMsg(null), 3000);
  }, []);

  const socketRef = useRef<UseXiangqiSocketReturn | null>(null);
  const handleLocalMove = useCallback((m: Move) => {
    if (socketRef.current?.roomState?.isGameStarted && !socketRef.current.isSpectator) {
      socketRef.current.makeMove(m);
    }
  }, []);

  const handleWrongTurnClick = useCallback((clickedColor: PieceColor, currentTurn: PieceColor) => {
    if (currentTurn === 'r' && clickedColor === 'b') {
      showToast('Bên Đỏ đi trước. Hãy chọn quân Đỏ.');
    } else if (currentTurn === 'b' && clickedColor === 'r') {
      showToast('Đến lượt bên Đen. Hãy chọn quân Đen.');
    }
  }, [showToast]);

  const handlePerpetualCheckWarning = useCallback((count: number, color: PieceColor) => {
    showToast(`Cảnh báo: Bên ${color === 'r' ? 'Đỏ' : 'Đen'} đã lặp lại thế chiếu lần thứ ${count}. Lặp lại lần thứ 3 sẽ bị xử thua.`);
  }, [showToast]);

  // Start Game Mode Selection Pop-up (hide board until user chooses/starts a game mode)
  const [startMenuOpen, setStartMenuOpen] = useState<boolean>(true);
  const [hasSelectedMode, setHasSelectedMode] = useState<boolean>(true);
  const [isBoardVisible, setIsBoardVisible] = useState<boolean>(false);
  const [drawerTab, setDrawerTab] = useState<'moves' | 'chat' | null>(null);
  const [lastSeenChatCount, setLastSeenChatCount] = useState<number>(0);

  const boardContainerRef = useRef<HTMLDivElement>(null);
  const pondControllerRef = useRef<KoiPondController | null>(null);
  const [enableKoiPond, setEnableKoiPond] = useState<boolean>(true);
  const enableKoiPondRef = useRef<boolean>(true);

  const handleToggleKoiPond = useCallback(() => {
    setEnableKoiPond((prev) => {
      const next = !prev;
      enableKoiPondRef.current = next;
      try {
        localStorage.setItem('xiangqi_enable_koi_pond', String(next));
      } catch {}
      return next;
    });
  }, []);

  const handleBoardImpact = useCallback((type: 'capture' | 'check') => {
    if (!enableKoiPondRef.current) return;
    pondControllerRef.current?.triggerBoardEvent(
      type,
      boardContainerRef.current?.getBoundingClientRect() ?? null
    );
  }, []);

  const recordMatchOutcomeRef = useRef<((result: 'win' | 'loss' | 'draw', turnsCount: number) => void) | null>(null);
  const handleLocalGameEnd = useCallback((result: 'win' | 'loss' | 'draw', turnsCount: number) => {
    recordMatchOutcomeRef.current?.(result, turnsCount);
  }, []);

  // Primary Xiangqi Local Game Engine
  const game = useXiangqiGame(audio, {
    isPaused: startMenuOpen || !hasSelectedMode || !isBoardVisible,
    onMove: handleLocalMove,
    onWrongTurnClick: handleWrongTurnClick,
    onPerpetualCheckWarning: handlePerpetualCheckWarning,
    onGameEnd: handleLocalGameEnd,
    onBoardImpact: handleBoardImpact
  });

  // Setup modal draft state so changing options while a match is active does not mutate the live board until confirmed
  const [draftVariant, setDraftVariant] = useState<GameVariant>(game.variant);
  const [draftGameMode, setDraftGameMode] = useState<'pve-red' | 'pve-black' | 'pvp' | 'online'>(game.gameMode);
  const [draftDifficulty, setDraftDifficulty] = useState<BotDifficulty>(game.difficulty);
  const [draftTimeLimit, setDraftTimeLimit] = useState<number>(() =>
    normalizeSetupTimeLimit(game.timeLimit)
  );
  const [draftAutoFlip, setDraftAutoFlip] = useState<boolean>(game.autoFlip);

  const handleOpenStartMenu = useCallback(() => {
    setDraftVariant(game.variant);
    setDraftGameMode(game.gameMode);
    setDraftDifficulty(game.difficulty);
    setDraftTimeLimit(normalizeSetupTimeLimit(game.timeLimit));
    setDraftAutoFlip(game.autoFlip);
    setDrawerTab(null);
    setStartMenuOpen(true);
  }, [game.variant, game.gameMode, game.difficulty, game.timeLimit, game.autoFlip]);

  // Keep mobile screen awake during active match
  useScreenWakeLock(game.enableWakeLock, !game.isGameOver && hasSelectedMode && isBoardVisible);

  // Firebase Auth & Cloud Storage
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

  // Modals & Drawers Visibility State
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [userDrawerOpen, setUserDrawerOpen] = useState<boolean>(false);
  const [saveGameModalOpen, setSaveGameModalOpen] = useState<boolean>(false);
  const [refreshProfileTrigger, setRefreshProfileTrigger] = useState<number>(0);
  const [openingBookModalOpen, setOpeningBookModalOpen] = useState<boolean>(false);
  const [rulesOpen, setRulesOpen] = useState<boolean>(false);
  const [resignModalOpen, setResignModalOpen] = useState<boolean>(false);
  const [isOnlineModalOpen, setIsOnlineModalOpen] = useState<boolean>(false);
  const [lobbyInitialTab, setLobbyInitialTab] = useState<'lobby' | 'ranked' | 'create' | 'leaderboard' | 'code'>('ranked');
  const [initialRoomCode, setInitialRoomCode] = useState<string>('');
  const [settingsModalOpen, setSettingsModalOpen] = useState<boolean>(false);
  const [colorMode, setColorMode] = useState<'dark' | 'light'>('dark');

  // Dual Elo state for local/guest and sync
  const [localEloStandard, setLocalEloStandard] = useState<number>(1200);
  const [localEloJieqi, setLocalEloJieqi] = useState<number>(1200);
  const [localStatsStandard, setLocalStatsStandard] = useState({ games: 0, wins: 0, losses: 0, draws: 0 });
  const [localStatsJieqi, setLocalStatsJieqi] = useState({ games: 0, wins: 0, losses: 0, draws: 0 });

  const selectOpeningRef = useRef<((openingId: string) => Promise<void>) | null>(null);

  // Client-side hydration sync for saved preferences and URL query parameters
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const savedMode = localStorage.getItem('xiangqi_color_mode');
        if (savedMode === 'light' || savedMode === 'dark') {
          setColorMode(savedMode);
        }
        const savedPond = localStorage.getItem('xiangqi_enable_koi_pond');
        if (savedPond !== null) {
          const pondEnabled = savedPond === 'true';
          enableKoiPondRef.current = pondEnabled;
          setEnableKoiPond(pondEnabled);
        }
        const savedStd = localStorage.getItem('xq_player_elo_standard') || localStorage.getItem('xq_player_elo');
        if (savedStd) {
          const parsedStd = parseInt(savedStd, 10);
          if (Number.isFinite(parsedStd) && parsedStd >= 800 && parsedStd <= 4000) {
            setLocalEloStandard(parsedStd);
          }
        }
        const savedJq = localStorage.getItem('xq_player_elo_jieqi');
        if (savedJq) {
          const parsedJq = parseInt(savedJq, 10);
          if (Number.isFinite(parsedJq) && parsedJq >= 800 && parsedJq <= 4000) {
            setLocalEloJieqi(parsedJq);
          }
        }
        const statsStd = localStorage.getItem('xq_player_stats_standard');
        if (statsStd) setLocalStatsStandard(JSON.parse(statsStd));
        const statsJq = localStorage.getItem('xq_player_stats_jieqi');
        if (statsJq) setLocalStatsJieqi(JSON.parse(statsJq));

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
      } catch {
        // ignore
      }
    });
  }, []);

  // Synchronize high-contrast theme attributes to html/body elements
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.setAttribute('data-theme', colorMode);
      document.documentElement.classList.remove('dark', 'light');
      document.documentElement.classList.add(colorMode);
    }
  }, [colorMode]);

  const handleToggleColorMode = useCallback((event?: React.MouseEvent<HTMLElement>) => {
    const nextMode = colorMode === 'dark' ? 'light' : 'dark';
    const applyTheme = () => {
      setColorMode(nextMode);
      try {
        localStorage.setItem('xiangqi_color_mode', nextMode);
      } catch {}
    };

    if (typeof document === 'undefined' || typeof window === 'undefined') {
      applyTheme();
      return;
    }

    const root = document.documentElement;
    const commitTheme = () => {
      flushSync(applyTheme);
      root.setAttribute('data-theme', nextMode);
      root.classList.remove('dark', 'light');
      root.classList.add(nextMode);
    };
    // Swap every color in one frame: transitions are off while the new theme's styles resolve.
    const commitThemeInstantly = () => {
      root.classList.add('theme-switching');
      commitTheme();
      void root.offsetHeight;
      requestAnimationFrame(() => root.classList.remove('theme-switching'));
    };

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const target = event?.currentTarget;

    if (reducedMotion || !target) {
      commitThemeInstantly();
      return;
    }

    const rect = target.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const docWithVT = document as Document & {
      startViewTransition?: (callback: () => void) => {
        ready: Promise<void>;
        finished: Promise<void>;
      };
    };

    if (typeof docWithVT.startViewTransition === 'function') {
      root.classList.add('theme-switching');
      const transition = docWithVT.startViewTransition(commitTheme);

      transition.ready
        .then(() => {
          root.classList.remove('theme-switching');
          root.animate(
            {
              clipPath: [
                `circle(0px at ${x}px ${y}px)`,
                `circle(${endRadius}px at ${x}px ${y}px)`,
              ],
            },
            {
              duration: 520,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)',
            }
          );
        })
        .catch(() => {
          root.classList.remove('theme-switching');
        });
      return;
    }

    // Fallback for browsers without View Transitions API
    const overlay = document.createElement('div');
    overlay.setAttribute('aria-hidden', 'true');
    overlay.style.position = 'fixed';
    overlay.style.inset = '0';
    overlay.style.zIndex = '9999';
    overlay.style.pointerEvents = 'none';
    overlay.style.backgroundColor = nextMode === 'light' ? '#EEF2F0' : '#120E0A';
    document.body.appendChild(overlay);

    commitThemeInstantly();

    const anim = overlay.animate(
      [
        { clipPath: `circle(0px at ${x}px ${y}px)`, opacity: 0.92 },
        { clipPath: `circle(${endRadius}px at ${x}px ${y}px)`, opacity: 0.85, offset: 0.75 },
        { clipPath: `circle(${endRadius}px at ${x}px ${y}px)`, opacity: 0 },
      ],
      {
        duration: 520,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      }
    );
    anim.onfinish = () => overlay.remove();
    anim.oncancel = () => overlay.remove();
  }, [colorMode]);

  // Remote Move Handler for Multiplayer Socket (Server-Authoritative for all players & spectators)
  const { applyAuthoritativeMove, getCapturedPiecesForViewer } = game;
  const handleRemoteMove = useCallback((
    m: Move,
    _notation: MoveNotation,
    finalBoard: (string | null)[][],
    capturedPiece: string | null,
    revealedPiece?: string | null,
    _capturedActualPiece?: string | null,
    byColor?: PieceColor
  ) => {
    applyAuthoritativeMove(m, finalBoard, capturedPiece, revealedPiece, byColor);
  }, [applyAuthoritativeMove]);

  const getAuthToken = useMemo(
    () => (user ? () => user.getIdToken() : undefined),
    [user]
  );
  const handleEloPersisted = useCallback(() => {
    if (user) {
      void refreshProfile();
      setRefreshProfileTrigger(prev => prev + 1);
    }
  }, [user, refreshProfile]);

  // Online Multiplayer WebSocket Hook (code-split & mounted on-demand when online lobby/mode or session is active)
  const onlineSocketEnabled = game.gameMode === 'online' || isOnlineModalOpen;
  const { socket, shouldMountBridge, handleBridgeSync } = useLazyXiangqiSocket(onlineSocketEnabled);
  useEffect(() => {
    socketRef.current = socket;
  }, [socket]);
  const gameRef = useRef(game);
  useEffect(() => {
    gameRef.current = game;
  }, [game]);
  const prevOnlineRoomKeyRef = useRef<string | null>(null);
  const recordedOnlineMatchIdRef = useRef<string | null>(null);
  const dismissedOnlineModalMatchRef = useRef<string | null>(null);
  const playedAudioMatchKeyRef = useRef<string | null>(null);

  const capturedViewer: PieceColor | 'spectator' =
    game.gameMode === 'online'
      ? (socket.isSpectator ? 'spectator' : (socket.myColor ?? 'r'))
      : (game.gameMode === 'pve-black' ? 'b' : 'r');
  const { redPieces: displayedCapturedRed, blackPieces: displayedCapturedBlack } = useMemo(
    () => getCapturedPiecesForViewer(capturedViewer),
    [getCapturedPiecesForViewer, capturedViewer]
  );

  const isOnlineGame = game.gameMode === 'online';

  // Keep lastSeenChatCount synced when Chat drawer is open or outside online matches,
  // and ensure drawerTab never stays on 'chat' after switching to a local game
  useEffect(() => {
    if (drawerTab === 'chat' || !isOnlineGame) {
      const count = socket.chatMessages.length;
      queueMicrotask(() => {
        setLastSeenChatCount(count);
        if (!isOnlineGame && drawerTab === 'chat') {
          setDrawerTab('moves');
        }
      });
    }
  }, [drawerTab, isOnlineGame, socket.chatMessages.length]);

  const unreadChatCount =
    isOnlineGame && drawerTab !== 'chat'
      ? Math.max(0, socket.chatMessages.length - lastSeenChatCount)
      : 0;

  const modeBadgeLabel = useMemo(() => {
    const variantLabel = game.variant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa';
    if (game.gameMode === 'online') {
      const code = socket.roomState?.roomCode ? ` #${socket.roomState.roomCode}` : '';
      return `${variantLabel} · Trực tuyến${code}`;
    }
    if (game.gameMode === 'pvp') {
      return `${variantLabel} · 2 người`;
    }
    return `${variantLabel} · Máy ${DIFFICULTY_LABELS[game.difficulty]}`;
  }, [game.variant, game.gameMode, game.difficulty, socket.roomState?.roomCode]);

  // Synchronize Online Socket Room State into Game
  useEffect(() => {
    if (!socket.roomState || !socket.roomState.isGameStarted) {
      prevOnlineRoomKeyRef.current = null;
      recordedOnlineMatchIdRef.current = null;
      dismissedOnlineModalMatchRef.current = null;
      playedAudioMatchKeyRef.current = null;
      return;
    }
    const rs = socket.roomState;
    const myC = socket.myColor;
    const isSpec = socket.isSpectator;
    const g = gameRef.current;

    g.setGameMode('online');
    if (rs.variant && rs.variant !== g.variant) {
      g.setVariant(rs.variant);
    }
    queueMicrotask(() => {
      setHasSelectedMode(true);
      setIsBoardVisible(true);
      setStartMenuOpen(false);
      setIsOnlineModalOpen(false);
    });
    if (rs.moveHistory.length === 0 && !rs.isGameOver) {
      setTimeout(() => {
        if (boardStageRef.current) {
          boardStageRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 60);
    }

    const isFreshMatchOrRoom =
      (prevOnlineRoomKeyRef.current !== null && prevOnlineRoomKeyRef.current !== rs.roomCode) ||
      rs.moveHistory.length === 0;
    prevOnlineRoomKeyRef.current = rs.roomCode;
    g.syncOnlineBoard(rs.board, { force: isFreshMatchOrRoom, lastMove: rs.lastMove });

    g.setTurn(rs.turn);
    g.setMoveHistory(rs.moveHistory);
    g.setIsGameOver(rs.isGameOver);

    // Extract captured records with true identity and perspective
    const newCaps: import('@/hooks/useXiangqiGame').CapturedPieceRecord[] = [];
    for (let i = 0; i < rs.moveHistory.length; i++) {
      const rec = rs.moveHistory[i];
      if (rec.captured) {
        newCaps.push({
          id: `online_${i}_${rec.captured}`,
          actualCode: rec.capturedActual || rec.captured,
          capturedBy: (i % 2 === 0) ? 'r' : 'b',
          wasHidden: rec.captured.endsWith('_u')
        });
      }
    }
    g.setCapturedRecords(newCaps);

    if (myC) {
      g.setIsFlipped(myC === 'b');
    }

    if (rs.isGameOver && rs.winner) {
      const winner = rs.winner;
      const delta = isSpec ? undefined : (myC === 'r' ? rs.redEloDelta : rs.blackEloDelta);
      const matchKey = `${rs.roomCode}_${rs.moveHistory.length}_${winner}`;

      // Cập nhật và đồng bộ điểm Elo cho kỳ thủ tham gia trận đấu (bỏ qua khán giả)
      if (!isSpec && recordedOnlineMatchIdRef.current !== matchKey && typeof delta === 'number') {
        recordedOnlineMatchIdRef.current = matchKey;

        const matchVariant = rs.variant || g.variant;
        const isJieqi = matchVariant === 'jieqi';

        if (isJieqi) {
          const currentLocalElo = profile?.eloJieqi ?? localEloJieqi;
          const nextElo = Math.min(3000, Math.max(800, currentLocalElo + delta));
          try {
            localStorage.setItem('xq_player_elo_jieqi', nextElo.toString());
            const statsStr = localStorage.getItem('xq_player_stats_jieqi');
            const stats = statsStr ? JSON.parse(statsStr) : { games: 0, wins: 0, losses: 0, draws: 0 };
            stats.games++;
            if (winner === myC) stats.wins++;
            else if (winner === 'draw') stats.draws++;
            else stats.losses++;
            localStorage.setItem('xq_player_stats_jieqi', JSON.stringify(stats));
            queueMicrotask(() => {
              setLocalEloJieqi(nextElo);
              setLocalStatsJieqi(stats);
            });
          } catch {
            queueMicrotask(() => setLocalEloJieqi(nextElo));
          }
        } else {
          const currentLocalElo = profile?.eloStandard ?? profile?.elo ?? localEloStandard;
          const nextElo = Math.min(3000, Math.max(800, currentLocalElo + delta));
          try {
            localStorage.setItem('xq_player_elo_standard', nextElo.toString());
            localStorage.setItem('xq_player_elo', nextElo.toString());
            const statsStr = localStorage.getItem('xq_player_stats_standard');
            const stats = statsStr ? JSON.parse(statsStr) : { games: 0, wins: 0, losses: 0, draws: 0 };
            stats.games++;
            if (winner === myC) stats.wins++;
            else if (winner === 'draw') stats.draws++;
            else stats.losses++;
            localStorage.setItem('xq_player_stats_standard', JSON.stringify(stats));
            queueMicrotask(() => {
              setLocalEloStandard(nextElo);
              setLocalStatsStandard(stats);
            });
          } catch {
            queueMicrotask(() => setLocalEloStandard(nextElo));
          }
        }

        // Máy chủ firebase-admin ghi nhận Elo xếp hạng chính thức; client chỉ tải lại hồ sơ
        if (user) {
          void refreshProfile();
          queueMicrotask(() => setRefreshProfileTrigger(prev => prev + 1));
        }
      }

      // Hiển thị modal kết thúc ván nếu người xem chưa chủ động đóng popup
      if (dismissedOnlineModalMatchRef.current !== matchKey) {
        const shouldPlayAudio = playedAudioMatchKeyRef.current !== matchKey;
        if (shouldPlayAudio) {
          playedAudioMatchKeyRef.current = matchKey;
        }

        if (isSpec) {
          if (shouldPlayAudio) audio.current?.playDraw();
          g.setModalData({
            title:
              winner === 'draw'
                ? 'Hòa cờ'
                : winner === 'r'
                ? 'Bên Đỏ chiến thắng'
                : 'Bên Đen chiến thắng',
            desc:
              rs.gameOverReason ||
              (winner === 'draw'
                ? 'Trận đấu kết thúc với kết quả hòa.'
                : winner === 'r'
                ? 'Kỳ thủ cầm quân Đỏ đã giành chiến thắng.'
                : 'Kỳ thủ cầm quân Đen đã giành chiến thắng.'),
            resultType: 'draw',
            eloDelta: undefined
          });
        } else if (winner === 'draw') {
          if (shouldPlayAudio) audio.current?.playDraw();
          g.setModalData({
            title: 'Hòa Cờ',
            desc: rs.gameOverReason || 'Hai bên đã đồng ý hòa ván đấu.',
            resultType: 'draw',
            eloDelta: delta
          });
        } else if (winner === myC) {
          if (shouldPlayAudio) {
            audio.current?.playVictory();
            g.triggerBoardShake('check');
          }
          g.setModalData({
            title: 'Chiến Thắng!',
            desc: rs.gameOverReason || 'Bạn đã giành chiến thắng vẻ vang!',
            resultType: 'victory',
            eloDelta: delta
          });
        } else {
          if (shouldPlayAudio) audio.current?.playDefeat();
          g.setModalData({
            title: 'Thất Bại',
            desc: rs.gameOverReason || 'Đối thủ đã giành chiến thắng.',
            resultType: 'defeat',
            eloDelta: delta
          });
        }
      }
    } else {
      recordedOnlineMatchIdRef.current = null;
      dismissedOnlineModalMatchRef.current = null;
      playedAudioMatchKeyRef.current = null;
      g.setModalData(null);
    }
  }, [socket.roomState, socket.myColor, socket.isSpectator, user, profile?.elo, profile?.eloStandard, profile?.eloJieqi, localEloStandard, localEloJieqi, refreshProfile]);

  // FEN String & Copy State
  const [copiedFen, setCopiedFen] = useState<boolean>(false);
  const currentFen = useMemo(() => boardToFen(game.displayBoard, game.turn), [game.displayBoard, game.turn]);
  const handleCopyFen = useCallback(() => {
    void copyToClipboard(currentFen);
    setCopiedFen(true);
    showToast('Đã sao chép FEN');
    setTimeout(() => setCopiedFen(false), 2000);
  }, [currentFen, showToast]);

  // Share Room Link (Supports native mobile Web Share API + Clipboard fallback)
  const [copiedShareLink, setCopiedShareLink] = useState<boolean>(false);
  const handleShareRoom = useCallback(() => {
    if (typeof window !== 'undefined' && socket.roomState?.roomCode) {
      const shareUrl = `${window.location.origin}?room=${socket.roomState.roomCode}`;
      void copyToClipboard(shareUrl);
      setCopiedShareLink(true);
      showToast('Đã sao chép link mời');
      setTimeout(() => setCopiedShareLink(false), 2500);
      if (typeof navigator !== 'undefined' && navigator.share && window.matchMedia('(max-width: 767px)').matches) {
        navigator.share({
          title: 'Cờ Tướng - Xiangqi Master',
          text: `Mời bạn vào bàn cờ #${socket.roomState.roomCode} đấu Cờ Tướng cùng mình!`,
          url: shareUrl
        }).catch(() => {});
      }
    }
  }, [socket.roomState, showToast]);

  const matchStartedAtRef = useRef<number>(0);
  useEffect(() => {
    if (matchStartedAtRef.current === 0 || game.moveHistory.length === 0) {
      matchStartedAtRef.current = Date.now();
    }
  }, [game.moveHistory.length, game.gameMode, game.variant]);

  // Record Casual Local Match Outcome (PvE / Local PvP only; ranked online Elo is server-authoritative)
  const recordMatchOutcome = useCallback(async (result: 'win' | 'loss' | 'draw', turnsCount: number) => {
    if (game.gameMode === 'online') return;

    const oppType: 'ai' | 'pvp' = game.gameMode === 'pvp' ? 'pvp' : 'ai';
    const isJq = game.variant === 'jieqi';
    const playerColor: PieceColor = game.gameMode === 'pve-black' ? 'b' : 'r';
    const durationSeconds = matchStartedAtRef.current > 0
      ? Math.max(1, Math.round((Date.now() - matchStartedAtRef.current) / 1000))
      : 1;

    // Lưu thống kê tập luyện cục bộ tách biệt hoàn toàn khỏi điểm Elo Xếp Hạng Online
    try {
      const casualKey = isJq ? 'xq_casual_stats_jieqi' : 'xq_casual_stats_standard';
      const statsStr = localStorage.getItem(casualKey);
      const stats = statsStr ? JSON.parse(statsStr) : { games: 0, wins: 0, losses: 0, draws: 0 };
      stats.games++;
      if (result === 'win') stats.wins++;
      else if (result === 'loss') stats.losses++;
      else stats.draws++;
      localStorage.setItem(casualKey, JSON.stringify(stats));
    } catch {
      // ignore storage errors
    }

    if (!user) return;
    try {
      const { recordMatchProgress } = await import('@/lib/firebase');
      await recordMatchProgress(user.uid, {
        opponentName:
          game.gameMode === 'pvp'
            ? 'Người chơi 2'
            : `Máy (${game.difficulty})`,
        opponentType: oppType,
        difficulty: game.difficulty,
        playerColor,
        result,
        movesCount: turnsCount,
        durationSeconds,
        date: new Date().toISOString(),
        eloChange: 0,
        variant: isJq ? 'jieqi' : 'standard'
      });
      setRefreshProfileTrigger(prev => prev + 1);
    } catch (err) {
      console.error('Lỗi lưu kết quả trận đấu:', err);
    }
  }, [user, game.gameMode, game.difficulty, game.variant]);

  useEffect(() => {
    recordMatchOutcomeRef.current = recordMatchOutcome;
  }, [recordMatchOutcome]);

  // GameOverModal Action Handlers (Bảo đảm không bị đơ hoặc kẹt lặp lại)
  const handleCloseGameOverModal = useCallback(() => {
    if (socket.roomState) {
      const matchKey = `${socket.roomState.roomCode}_${socket.roomState.moveHistory.length}_${socket.roomState.winner}`;
      dismissedOnlineModalMatchRef.current = matchKey;
    }
    game.setModalData(null);
  }, [socket.roomState, game]);

  const handleGameOverNewGame = useCallback(() => {
    if (socket.roomState) {
      const matchKey = `${socket.roomState.roomCode}_${socket.roomState.moveHistory.length}_${socket.roomState.winner}`;
      dismissedOnlineModalMatchRef.current = matchKey;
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
    setTimeout(() => {
      if (boardStageRef.current) {
        boardStageRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 60);
  }, [socket, game, showToast]);

  const handleGameOverRematch = useCallback(() => {
    if (socket.isSpectator) return;
    if (socket.roomState) {
      const matchKey = `${socket.roomState.roomCode}_${socket.roomState.moveHistory.length}_${socket.roomState.winner}`;
      dismissedOnlineModalMatchRef.current = matchKey;
    }
    socket.requestRematch();
    showToast('Đã gửi lời mời đấu lại');
  }, [socket, showToast]);

  const handleCreateOnlineRoom = useCallback(() => {
    if (socket.roomState) {
      const matchKey = `${socket.roomState.roomCode}_${socket.roomState.moveHistory.length}_${socket.roomState.winner}`;
      dismissedOnlineModalMatchRef.current = matchKey;
      socket.leaveRoom();
    }
    game.setModalData(null);
    setDrawerTab(null);
    setDraftVariant(game.variant);
    game.startNewGame('online');
    setLobbyInitialTab('create');
    setIsOnlineModalOpen(true);
  }, [socket, game]);

  // Online rematch states
  const rematchRequested = socket.roomState?.rematchRequested || null;
  const rematchRequestedByOpponent =
    !socket.isSpectator && !!(rematchRequested && rematchRequested !== socket.myColor);
  const myRematchRequested =
    !socket.isSpectator && !!(rematchRequested && rematchRequested === socket.myColor);

  // Save / Resume Game Cloud Actions (compact 8-tuple movesJson + Jieqi variant/hiddenBoard)
  const handleSaveGame = async (name: string) => {
    if (!user) {
      setAuthModalOpen(true);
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
    setRefreshProfileTrigger(prev => prev + 1);
    showToast(`Đã lưu ván "${name}"`);
  };

  const handleResumeSavedGame = async (savedGame: SavedGameData) => {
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

      setStartMenuOpen(false);
      setDrawerTab(null);
      setHasSelectedMode(true);
      setIsBoardVisible(true);
      game.restoreSavedGameState({
        board: replayed.moveHistory.length > 0 ? replayed.board : (parsedBoard || replayed.board),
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
      matchStartedAtRef.current = Date.now();
      setUserDrawerOpen(false);
      showToast(`Đã mở ván "${savedGame.name}"`);
      setTimeout(() => {
        if (boardStageRef.current) {
          boardStageRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } else if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      }, 60);
    } catch (err) {
      console.error('Lỗi nạp ván cờ:', err);
      showToast('Không thể nạp ván cờ đã lưu.');
    }
  };

  const boardStageRef = useRef<HTMLDivElement>(null);

  const scrollToBoard = useCallback(() => {
    setTimeout(() => {
      if (boardStageRef.current) {
        boardStageRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }, 60);
  }, []);

  const handleSelectOpeningForNewGame = useCallback(async (openingId: string) => {
    const { OPENING_CATALOG, OPENING_PRACTICE_PRESETS } = await import('@/lib/xiangqi-openings');
    const preset = OPENING_PRACTICE_PRESETS[openingId] ?? {
      mode: 'pve-red' as const,
      moves: [{ fromR: 7, fromC: 7, toR: 7, toC: 4 }]
    };

    if (socket.roomState) {
      socket.leaveRoom();
    }

    const emptyHidden: (string | null)[][] = Array.from({ length: 10 }, () =>
      Array<string | null>(9).fill(null)
    );
    const workingBoard: (string | null)[][] = INITIAL_BOARD.map((row) => [...row]);
    const presetRecords: MoveRecord[] = [];
    const presetUndoSnapshots: LocalUndoSnapshot[] = [
      {
        board: workingBoard.map((row) => [...row]),
        hiddenBoard: emptyHidden.map((row) => [...row]),
        capturedRecords: []
      }
    ];
    let currentSide: PieceColor = 'r';

    for (const move of preset.moves) {
      const piece = workingBoard[move.fromR]?.[move.fromC];
      if (!piece) break;
      const captured = workingBoard[move.toR]?.[move.toC] ?? null;
      const boardBefore = workingBoard.map((row) => [...row]);
      workingBoard[move.toR][move.toC] = piece;
      workingBoard[move.fromR][move.fromC] = null;
      const nextSide: PieceColor = currentSide === 'r' ? 'b' : 'r';
      const inCheck = isKingInCheck(workingBoard, nextSide);
      const notation = formatNotation(boardBefore, move, inCheck);
      presetRecords.push({
        move,
        piece,
        captured,
        notation,
        boardAfter: workingBoard.map((row) => [...row])
      });
      presetUndoSnapshots.push({
        board: workingBoard.map((row) => [...row]),
        hiddenBoard: emptyHidden.map((row) => [...row]),
        capturedRecords: []
      });
      currentSide = nextSide;
    }

    setStartMenuOpen(false);
    setDrawerTab(null);
    setHasSelectedMode(true);
    setIsBoardVisible(true);
    game.restoreSavedGameState({
      board: workingBoard,
      hiddenBoard: emptyHidden,
      variant: 'standard',
      turn: currentSide,
      moveHistory: presetRecords,
      capturedRecords: [],
      undoSnapshots: presetUndoSnapshots,
      gameMode: preset.mode
    });
    matchStartedAtRef.current = Date.now();

    const openingName = OPENING_CATALOG[openingId]?.nameVn || 'khai cuộc đã chọn';
    const sideLabel = preset.mode === 'pve-black' ? 'Đen' : 'Đỏ';
    showToast(`Đã bày thế ${openingName} (bạn cầm ${sideLabel}).`);
    scrollToBoard();
  }, [socket, game, showToast, scrollToBoard]);

  useEffect(() => {
    selectOpeningRef.current = handleSelectOpeningForNewGame;
  }, [handleSelectOpeningForNewGame]);

  // Explicit Side-Owner Player Names & Badges (prevents pve-black inversion)
  const isRedAtBottom = !game.isFlipped;
  const aiLabel = `Máy · ${DIFFICULTY_LABELS[game.difficulty]}`;
  const humanDisplayName = user?.displayName || 'Bạn';

  const redOwnerName =
    game.gameMode === 'online'
      ? socket.roomState?.redPlayer?.name || (socket.myColor === 'r' && !socket.isSpectator ? 'Bạn' : 'Bên Đỏ')
      : game.gameMode === 'pvp'
      ? 'Người chơi 1 (Đỏ)'
      : game.gameMode === 'pve-black'
      ? aiLabel
      : humanDisplayName;

  const blackOwnerName =
    game.gameMode === 'online'
      ? socket.roomState?.blackPlayer?.name || (socket.myColor === 'b' && !socket.isSpectator ? 'Bạn' : 'Bên Đen')
      : game.gameMode === 'pvp'
      ? 'Người chơi 2 (Đen)'
      : game.gameMode === 'pve-red'
      ? aiLabel
      : humanDisplayName;

  const redBadgeLabel =
    game.gameMode === 'online'
      ? (socket.isSpectator ? 'Quân Đỏ' : (socket.myColor === 'r' ? 'Bạn' : 'Đối thủ'))
      : game.gameMode === 'pvp'
      ? 'P1'
      : game.gameMode === 'pve-black'
      ? aiLabel
      : 'Bạn';

  const blackBadgeLabel =
    game.gameMode === 'online'
      ? (socket.isSpectator ? 'Quân Đen' : (socket.myColor === 'b' ? 'Bạn' : 'Đối thủ'))
      : game.gameMode === 'pvp'
      ? 'P2'
      : game.gameMode === 'pve-red'
      ? aiLabel
      : 'Bạn';

  const isTopAi =
    game.gameMode === 'pve-red'
      ? isRedAtBottom
      : game.gameMode === 'pve-black'
      ? !isRedAtBottom
      : false;
  const isBottomAi =
    game.gameMode === 'pve-red'
      ? !isRedAtBottom
      : game.gameMode === 'pve-black'
      ? isRedAtBottom
      : false;

  const bottomPlayerName = isRedAtBottom ? redOwnerName : blackOwnerName;
  const topPlayerName = isRedAtBottom ? blackOwnerName : redOwnerName;
  const bottomBadgeLabel = isRedAtBottom ? redBadgeLabel : blackBadgeLabel;
  const topBadgeLabel = isRedAtBottom ? blackBadgeLabel : redBadgeLabel;

  const bottomTimerValue = game.gameMode === 'online'
    ? (isRedAtBottom ? socket.redTimer : socket.blackTimer)
    : game.bottomTimer;

  const topTimerValue = game.gameMode === 'online'
    ? (!isRedAtBottom ? socket.redTimer : socket.blackTimer)
    : game.topTimer;

  // Dual Elo calculations for Cờ Ngửa and Cờ Úp
  const eloStd = profile?.eloStandard ?? profile?.elo ?? localEloStandard;
  const eloJq = profile?.eloJieqi ?? localEloJieqi;
  const activeUserElo = game.variant === 'jieqi' ? eloJq : eloStd;

  const topPlayerElo =
    game.gameMode === 'online'
      ? (isRedAtBottom ? socket.roomState?.blackPlayer?.elo : socket.roomState?.redPlayer?.elo)
      : isTopAi || (game.gameMode === 'pvp' && isRedAtBottom)
      ? undefined
      : activeUserElo;

  const bottomPlayerElo =
    game.gameMode === 'online'
      ? (isRedAtBottom ? socket.roomState?.redPlayer?.elo : socket.roomState?.blackPlayer?.elo)
      : isBottomAi || (game.gameMode === 'pvp' && !isRedAtBottom)
      ? undefined
      : activeUserElo;

  const statsStandardData = {
    elo: eloStd,
    games: profile?.gamesPlayedStandard ?? profile?.gamesPlayed ?? localStatsStandard.games,
    wins: profile?.winsStandard ?? profile?.wins ?? localStatsStandard.wins,
    losses: profile?.lossesStandard ?? profile?.losses ?? localStatsStandard.losses,
    draws: profile?.drawsStandard ?? profile?.draws ?? localStatsStandard.draws,
    winRate: profile?.winRateStandard ?? profile?.winRate ?? ((profile?.gamesPlayedStandard ?? localStatsStandard.games) > 0 ? Math.round(((profile?.winsStandard ?? localStatsStandard.wins) / (profile?.gamesPlayedStandard ?? localStatsStandard.games)) * 100) : 0),
  };

  const statsJieqiData = {
    elo: eloJq,
    games: profile?.gamesPlayedJieqi ?? localStatsJieqi.games,
    wins: profile?.winsJieqi ?? localStatsJieqi.wins,
    losses: profile?.lossesJieqi ?? localStatsJieqi.losses,
    draws: profile?.drawsJieqi ?? localStatsJieqi.draws,
    winRate: profile?.winRateJieqi ?? ((profile?.gamesPlayedJieqi ?? localStatsJieqi.games) > 0 ? Math.round(((profile?.winsJieqi ?? localStatsJieqi.wins) / (profile?.gamesPlayedJieqi ?? localStatsJieqi.games)) * 100) : 0),
  };

  // Keyboard move-history stepping (ArrowLeft / ArrowRight) & Escape to close slide-over drawer
  const anyOverlayOpen =
    startMenuOpen ||
    authModalOpen ||
    userDrawerOpen ||
    saveGameModalOpen ||
    openingBookModalOpen ||
    rulesOpen ||
    resignModalOpen ||
    isOnlineModalOpen ||
    settingsModalOpen ||
    Boolean(game.modalData) ||
    Boolean(socket.incomingDrawOffer && !socket.isSpectator);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (anyOverlayOpen) return;

      if (e.key === 'Escape' && drawerTab !== null) {
        e.preventDefault();
        setDrawerTab(null);
        return;
      }

      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (game.moveHistory.length === 0) return;

      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          target.closest('[role="grid"]'))
      ) {
        return;
      }

      e.preventDefault();
      const total = game.moveHistory.length;
      const curIdx = game.inspectMoveIndex !== null ? game.inspectMoveIndex : total - 1;
      if (e.key === 'ArrowLeft') {
        if (curIdx > 0) {
          game.setInspectMoveIndex(curIdx - 1);
        }
      } else if (e.key === 'ArrowRight') {
        if (game.inspectMoveIndex !== null) {
          if (game.inspectMoveIndex + 1 >= total - 1) {
            game.setInspectMoveIndex(null);
          } else {
            game.setInspectMoveIndex(game.inspectMoveIndex + 1);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [anyOverlayOpen, drawerTab, game]);

  const {
    triggerBoardShake,
    setCannonJumpAnim,
    setChariotChargeAnim,
    setHorseKickAnim,
    setInspectMoveIndex
  } = game;

  const handleOpenAuthModal = useCallback(() => setAuthModalOpen(true), []);
  const handleOpenProfileDrawer = useCallback(() => setUserDrawerOpen(true), []);
  const handleOpenSettingsMenu = useCallback(() => setSettingsModalOpen(true), []);
  const handleCaptureBoardShake = useCallback(() => {
    triggerBoardShake('capture');
  }, [triggerBoardShake]);
  const handleCannonComplete = useCallback(() => setCannonJumpAnim(null), [setCannonJumpAnim]);
  const handleChariotComplete = useCallback(() => setChariotChargeAnim(null), [setChariotChargeAnim]);
  const handleHorseComplete = useCallback(() => setHorseKickAnim(null), [setHorseKickAnim]);
  const handleExitInspect = useCallback(() => setInspectMoveIndex(null), [setInspectMoveIndex]);

  const handlePondPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!enableKoiPondRef.current || anyOverlayOpen || drawerTab !== null) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          '[data-pond-solid], button, a, input, select, textarea, [role="dialog"], [role="grid"], header, aside'
        )
      ) {
        return;
      }
      pondControllerRef.current?.spawnClickRipple(e.clientX, e.clientY);
    },
    [anyOverlayOpen, drawerTab]
  );

  return (
    <div
      suppressHydrationWarning
      data-theme={colorMode}
      onPointerDown={handlePondPointerDown}
      className={`relative isolate min-h-screen min-h-[100dvh] flex flex-col pt-[max(0.5rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] xq-page-shell sm:p-4 select-none overflow-x-clip font-sans transition-colors duration-200 ${colorMode} bg-[var(--bg-canvas)] text-[var(--text-primary)]`}
    >
      {enableKoiPond && (
        <KoiPondBackground colorMode={colorMode} controllerRef={pondControllerRef} />
      )}

      <GameHeader
        colorMode={colorMode}
        onShareRoom={handleShareRoom}
        copiedShareLink={copiedShareLink}
        onOpenAuthModal={handleOpenAuthModal}
        onOpenProfileDrawer={handleOpenProfileDrawer}
        onOpenMenu={handleOpenSettingsMenu}
        modeBadgeLabel={isBoardVisible ? modeBadgeLabel : undefined}
        onOpenModeModal={handleOpenStartMenu}
        user={user}
        userElo={activeUserElo}
        userName={user?.displayName || profile?.displayName || 'Kỳ Thủ'}
        isOnlineGame={isOnlineGame}
        glassSurface={enableKoiPond}
      />

      {isBoardVisible ? (
        <main className="relative z-10 flex-1 max-w-[1440px] w-full mx-auto flex justify-center gap-2.5 sm:gap-3 xq-main-stage xq-modal-panel">
          <div
            ref={boardStageRef}
            className="xq-board-column flex flex-col items-center gap-2 sm:gap-2.5"
          >
          {/* Portrait Top Player Block & Captured Tray (matches board width when vh > vw) */}
          <div className="xq-only-portrait xq-portrait-match-board flex-col items-center gap-2">
            <PlayerBlock
              isActive={game.turn === (isRedAtBottom ? 'b' : 'r') && !game.isGameOver}
              isRed={!isRedAtBottom}
              avatarChar={!isRedAtBottom ? '帥' : '將'}
              title={topPlayerName}
              badgeLabel={topBadgeLabel}
              capturedPieces={isRedAtBottom ? displayedCapturedRed : displayedCapturedBlack}
              timer={topTimerValue}
              timeLimit={game.gameMode === 'online' ? (socket.roomState?.timeLimit || 900) : game.timeLimit}
              formatSec={formatClockSeconds}
              elo={topPlayerElo}
              theme={game.theme}
              isTimerRunning={!game.isGameOver && (game.gameMode === 'online' ? ((socket.roomState?.moveHistory?.length ?? 0) > 0) : (game.timeLimit > 0 && game.moveHistory.length > 0))}
              turnTimer={game.gameMode === 'online' ? socket.turnTimer : undefined}
              moveTimeLimit={game.gameMode === 'online' ? (socket.roomState?.moveTimeLimit || 60) : 60}
              isCheck={game.isCheck && game.turn === (isRedAtBottom ? 'b' : 'r')}
              isAiThinking={game.isAiThinking && isTopAi}
              gameMode={game.gameMode}
              otherPlayerName={bottomPlayerName}
              colorMode={colorMode}
              orientation="horizontal"
              glassSurface={enableKoiPond}
              className="w-full"
            />

            <BoardSideTray
              pieces={isRedAtBottom ? displayedCapturedRed : displayedCapturedBlack}
              theme={game.theme}
              className="w-full"
              colorMode={colorMode}
              glassSurface={enableKoiPond}
            />
          </div>

          {/* Chessboard & Landscape Side Player Panels (left/right, height = board height when vh < vw) */}
          <div className="w-full flex items-stretch justify-center xq-board-row">
            <div className="xq-only-landscape xq-side-player-slot">
              <PlayerBlock
                isActive={game.turn === (isRedAtBottom ? 'b' : 'r') && !game.isGameOver}
                isRed={!isRedAtBottom}
                avatarChar={!isRedAtBottom ? '帥' : '將'}
                title={topPlayerName}
                badgeLabel={topBadgeLabel}
                capturedPieces={isRedAtBottom ? displayedCapturedRed : displayedCapturedBlack}
                timer={topTimerValue}
                timeLimit={game.gameMode === 'online' ? (socket.roomState?.timeLimit || 900) : game.timeLimit}
                formatSec={formatClockSeconds}
                elo={topPlayerElo}
                theme={game.theme}
                isTimerRunning={!game.isGameOver && (game.gameMode === 'online' ? ((socket.roomState?.moveHistory?.length ?? 0) > 0) : (game.timeLimit > 0 && game.moveHistory.length > 0))}
                turnTimer={game.gameMode === 'online' ? socket.turnTimer : undefined}
                moveTimeLimit={game.gameMode === 'online' ? (socket.roomState?.moveTimeLimit || 60) : 60}
                isCheck={game.isCheck && game.turn === (isRedAtBottom ? 'b' : 'r')}
                isAiThinking={game.isAiThinking && isTopAi}
                gameMode={game.gameMode}
                otherPlayerName={bottomPlayerName}
                colorMode={colorMode}
                orientation="vertical"
                glassSurface={enableKoiPond}
              />
            </div>

            <XiangqiBoard
              boardRef={boardContainerRef}
              board={game.displayBoard}
              theme={game.theme}
              colorMode={colorMode}
              isFlipped={game.isFlipped}
              selectedSquare={game.selectedSquare}
              validMoves={game.validMoves}
              lastMove={game.lastMove}
              turn={game.turn}
              isCheck={game.isCheck}
              isInspecting={game.inspectMoveIndex !== null}
              disabled={
                game.isAiThinking ||
                (game.gameMode === 'online' && (
                  !socket.roomState?.isGameStarted ||
                  game.turn !== socket.myColor ||
                  socket.isSpectator
                ))
              }
              onSquareClick={game.handleSquareClick}
              onExecuteMove={game.executeMove}
              animatingPiece={game.animatingPiece}
              animatingPieceRef={game.animatingPieceRef}
              landingEffect={game.landingEffect}
              boardShake={game.enableHaptics ? game.boardShake : null}
              cannonJumpAnim={game.cannonJumpAnim}
              onCannonImpact={handleCaptureBoardShake}
              onCannonComplete={handleCannonComplete}
              chariotChargeAnim={game.chariotChargeAnim}
              onChariotImpact={handleCaptureBoardShake}
              onChariotComplete={handleChariotComplete}
              horseKickAnim={game.horseKickAnim}
              onHorseImpact={handleCaptureBoardShake}
              onHorseComplete={handleHorseComplete}
              justRevealedSquare={game.justRevealedSquare}
            />

            <div className="xq-only-landscape xq-side-player-slot">
              <PlayerBlock
                isActive={game.turn === (isRedAtBottom ? 'r' : 'b') && !game.isGameOver}
                isRed={isRedAtBottom}
                avatarChar={isRedAtBottom ? '帥' : '將'}
                title={bottomPlayerName}
                badgeLabel={bottomBadgeLabel}
                capturedPieces={isRedAtBottom ? displayedCapturedBlack : displayedCapturedRed}
                timer={bottomTimerValue}
                timeLimit={game.gameMode === 'online' ? (socket.roomState?.timeLimit || 900) : game.timeLimit}
                formatSec={formatClockSeconds}
                elo={bottomPlayerElo}
                theme={game.theme}
                isTimerRunning={!game.isGameOver && (game.gameMode === 'online' ? ((socket.roomState?.moveHistory?.length ?? 0) > 0) : (game.timeLimit > 0 && game.moveHistory.length > 0))}
                turnTimer={game.gameMode === 'online' ? socket.turnTimer : undefined}
                moveTimeLimit={game.gameMode === 'online' ? (socket.roomState?.moveTimeLimit || 60) : 60}
                isCheck={game.isCheck && game.turn === (isRedAtBottom ? 'r' : 'b')}
                isAiThinking={game.isAiThinking && isBottomAi}
                gameMode={game.gameMode}
                otherPlayerName={topPlayerName}
                isInspecting={game.inspectMoveIndex !== null}
                inspectMoveIndex={game.inspectMoveIndex}
                onExitInspect={handleExitInspect}
                opponentDisconnected={socket.opponentDisconnected}
                opponentGraceSeconds={socket.opponentGraceSeconds}
                colorMode={colorMode}
                orientation="vertical"
                glassSurface={enableKoiPond}
              />
            </div>
          </div>

          {/* Portrait Bottom Captured Tray & Player Block (matches board width when vh > vw) */}
          <div className="xq-only-portrait xq-portrait-match-board flex-col items-center gap-2">
            <BoardSideTray
              pieces={isRedAtBottom ? displayedCapturedBlack : displayedCapturedRed}
              theme={game.theme}
              className="w-full"
              colorMode={colorMode}
              glassSurface={enableKoiPond}
            />

            <PlayerBlock
              isActive={game.turn === (isRedAtBottom ? 'r' : 'b') && !game.isGameOver}
              isRed={isRedAtBottom}
              avatarChar={isRedAtBottom ? '帥' : '將'}
              title={bottomPlayerName}
              badgeLabel={bottomBadgeLabel}
              capturedPieces={isRedAtBottom ? displayedCapturedBlack : displayedCapturedRed}
              timer={bottomTimerValue}
              timeLimit={game.gameMode === 'online' ? (socket.roomState?.timeLimit || 900) : game.timeLimit}
              formatSec={formatClockSeconds}
              elo={bottomPlayerElo}
              theme={game.theme}
              isTimerRunning={!game.isGameOver && (game.gameMode === 'online' ? ((socket.roomState?.moveHistory?.length ?? 0) > 0) : (game.timeLimit > 0 && game.moveHistory.length > 0))}
              turnTimer={game.gameMode === 'online' ? socket.turnTimer : undefined}
              moveTimeLimit={game.gameMode === 'online' ? (socket.roomState?.moveTimeLimit || 60) : 60}
              isCheck={game.isCheck && game.turn === (isRedAtBottom ? 'r' : 'b')}
              isAiThinking={game.isAiThinking && isBottomAi}
              gameMode={game.gameMode}
              otherPlayerName={topPlayerName}
              isInspecting={game.inspectMoveIndex !== null}
              inspectMoveIndex={game.inspectMoveIndex}
              onExitInspect={handleExitInspect}
              opponentDisconnected={socket.opponentDisconnected}
              opponentGraceSeconds={socket.opponentGraceSeconds}
              colorMode={colorMode}
              orientation="horizontal"
              glassSurface={enableKoiPond}
              className="w-full"
            />
          </div>
        </div>

        <InGameActionBar
          isOnlineGame={isOnlineGame}
          isSpectator={socket.isSpectator}
          isGameOver={game.isGameOver}
          onUndo={game.handleUndo}
          canUndo={game.moveHistory.length > 0 && !game.isAiThinking && !game.isGameOver}
          onResign={() => {
            if (isOnlineGame && socket.isSpectator) return;
            setResignModalOpen(true);
          }}
          canResign={!game.isGameOver && !(isOnlineGame && socket.isSpectator)}
          onNewGame={handleGameOverNewGame}
          onChangeMode={handleOpenStartMenu}
          drawOfferedByOpponent={socket.incomingDrawOffer}
          onOfferDraw={() => socket.offerDraw()}
          onAcceptDraw={() => socket.respondDraw(true)}
          onRequestRematch={handleGameOverRematch}
          rematchRequestedByOpponent={rematchRequestedByOpponent}
          myRematchRequested={myRematchRequested}
          onLeaveRoom={() => {
            socket.leaveRoom();
            setDrawerTab(null);
            game.setGameMode('pve-red');
            game.startNewGame('pve-red');
          }}
          onOpenMoves={() => setDrawerTab((prev) => (prev === 'moves' ? null : 'moves'))}
          onOpenChat={() => {
            setLastSeenChatCount(socket.chatMessages.length);
            setDrawerTab((prev) => (prev === 'chat' ? null : 'chat'));
          }}
          moveCount={game.moveHistory.length}
          isInspecting={game.inspectMoveIndex !== null}
          unreadChatCount={unreadChatCount}
          activeDrawerTab={drawerTab}
          colorMode={colorMode}
          glassSurface={enableKoiPond}
        />
      </main>
      ) : (
        <main className="relative z-10 flex-1 w-full flex items-center justify-center p-4 pointer-events-none">
          {!startMenuOpen && !isOnlineModalOpen && (
            <button
              type="button"
              data-pond-solid="true"
              onClick={handleOpenStartMenu}
              className={`pointer-events-auto min-h-[48px] px-6 py-3 rounded-full border font-bold text-sm flex items-center gap-2 transition-colors ${
                enableKoiPond
                  ? colorMode === 'dark'
                    ? 'bg-[#1B1510]/84 hover:bg-[#2A2018]/90 border-[#D97706]/80 text-[#EFE6D5] backdrop-blur-md shadow-[0_12px_32px_rgba(0,0,0,0.45)]'
                    : 'bg-white/86 hover:bg-white/95 border-[#0F766E]/80 text-[#132226] backdrop-blur-md shadow-[0_12px_28px_rgba(12,48,38,0.18)]'
                  : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] border-transparent text-[var(--text-inverse)] shadow-lg'
              }`}
            >
              <Play
                className={`w-4 h-4 fill-current shrink-0 ${enableKoiPond ? 'text-[var(--text-accent)]' : 'text-current'}`}
                aria-hidden="true"
              />
              <span>Chọn chế độ chơi</span>
            </button>
          )}
        </main>
      )}

      {isBoardVisible && drawerTab !== null && (
        <UnifiedGameConsole
          isOpen={drawerTab !== null}
          activeTab={drawerTab ?? 'moves'}
          onChangeTab={(t) => {
            if (t === 'chat') setLastSeenChatCount(socket.chatMessages.length);
            setDrawerTab(t);
          }}
          onClose={() => setDrawerTab(null)}
          variant={game.variant}
          eloStandard={eloStd}
          eloJieqi={eloJq}
          isOnlineGame={isOnlineGame}
          moveHistory={game.moveHistory}
          inspectMoveIndex={game.inspectMoveIndex}
          onSelectMove={(idx) => game.setInspectMoveIndex(idx)}
          onExitInspect={() => game.setInspectMoveIndex(null)}
          onCopyFen={handleCopyFen}
          copiedFen={copiedFen}
          chatMessages={socket.chatMessages}
          onSendMessage={(txt, isQuick) => socket.sendChat(txt, isQuick)}
          spectatorCount={socket.roomState?.spectators.length}
          roomCode={socket.roomState?.roomCode}
          colorMode={colorMode}
          glassSurface={enableKoiPond}
        />
      )}

      <StartGameMenuModal
        isOpen={startMenuOpen}
        onClose={() => setStartMenuOpen(false)}
        variant={draftVariant}
        onChangeVariant={(newV) => {
          setDraftVariant(newV);
        }}
        gameMode={hasSelectedMode ? draftGameMode : null}
        onChangeGameMode={(m) => {
          setHasSelectedMode(true);
          if (m === 'online') {
            setDraftGameMode('online');
            setStartMenuOpen(false);
            setLobbyInitialTab('ranked');
            setIsOnlineModalOpen(true);
          } else {
            setDraftGameMode(m);
          }
        }}
        difficulty={draftDifficulty}
        onChangeDifficulty={(d) => {
          setDraftDifficulty(d);
        }}
        timeLimit={draftTimeLimit}
        onChangeTimeLimit={(t) => {
          setDraftTimeLimit(t);
        }}
        autoFlip={draftAutoFlip}
        onToggleAutoFlip={() => {
          setDraftAutoFlip((prev) => !prev);
        }}
        isMatchActive={isBoardVisible}
        eloStandard={eloStd}
        eloJieqi={eloJq}
        statsStandard={statsStandardData}
        statsJieqi={statsJieqiData}
        onOpenProfile={() => setUserDrawerOpen(true)}
        onOpenLeaderboard={() => {
          setLobbyInitialTab('leaderboard');
          setIsOnlineModalOpen(true);
        }}
        onStartGame={() => {
          if (!hasSelectedMode) {
            showToast('Hãy chọn chế độ chơi trước khi bắt đầu.');
            return;
          }
          setDrawerTab(null);
          if (draftGameMode === 'online') {
            setStartMenuOpen(false);
            setLobbyInitialTab('ranked');
            setIsOnlineModalOpen(true);
          } else {
            if (socket.roomState) socket.leaveRoom();
            setIsBoardVisible(true);
            setStartMenuOpen(false);
            game.setDifficulty(draftDifficulty);
            game.setAutoFlip(draftAutoFlip);
            game.startNewGame(draftGameMode, draftVariant, draftTimeLimit);
            showToast(
              `Ván mới: ${draftVariant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa'} · ${
                draftGameMode === 'pvp' ? '2 người' : `Máy ${DIFFICULTY_LABELS[draftDifficulty]}`
              }`
            );
            scrollToBoard();
          }
        }}
        colorMode={colorMode}
        glassSurface={enableKoiPond}
      />

      {game.modalData && (
        <GameOverModal
          modalData={game.modalData}
          isOnline={isOnlineGame}
          isSpectator={socket.isSpectator}
          onClose={handleCloseGameOverModal}
          onNewGame={handleGameOverNewGame}
          onRematch={socket.isSpectator ? undefined : handleGameOverRematch}
          rematchRequestedByOpponent={rematchRequestedByOpponent}
          myRematchRequested={myRematchRequested}
          onCreateOnlineRoom={handleCreateOnlineRoom}
        />
      )}

      {rulesOpen && <RulesModal isOpen={rulesOpen} onClose={() => setRulesOpen(false)} />}

      {resignModalOpen && !(isOnlineGame && socket.isSpectator) && (
        <ResignModal
          isOpen={resignModalOpen}
          onConfirm={() => {
            if (isOnlineGame) {
              socket.resign();
            } else {
              game.setIsGameOver(true);
              audio.current?.playDefeat();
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
          }}
          onCancel={() => setResignModalOpen(false)}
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
          onEloPersisted={handleEloPersisted}
          onSync={handleBridgeSync}
        />
      )}

      {isOnlineModalOpen && (
        <OnlineLobbyModal
          isOpen={isOnlineModalOpen}
          onClose={() => setIsOnlineModalOpen(false)}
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
          onCreateRoom={(hostName, hostColor, limit, isPub, isRk, playerElo, onlineVariant, matchmake) => {
            game.setModalData(null);
            const effectiveElo = playerElo || (onlineVariant === 'jieqi' ? eloJq : eloStd);
            socket.createRoom(hostName, 'random', limit, isPub, true, effectiveElo, onlineVariant, !!matchmake);
            game.startNewGame('online', onlineVariant, limit);
          }}
          onJoinRoom={(code, name, asSpectator, playerElo) => {
            game.setModalData(null);
            socket.joinRoom(code, name, asSpectator, playerElo || activeUserElo);
          }}
          onLeaveRoom={() => {
            socket.leaveRoom();
            setDrawerTab(null);
            game.setGameMode('pve-red');
            game.startNewGame('pve-red');
          }}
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
          onClose={() => setAuthModalOpen(false)}
          signInWithEmail={signInWithEmail}
          signUpWithEmail={signUpWithEmail}
          signInWithGoogle={signInWithGoogle}
          signInGuest={signInGuest}
          resetPassword={resetPassword}
          initialTab="login"
          onSuccess={() => {
            showToast('Đã đăng nhập. Hồ sơ đã được đồng bộ.');
            refreshProfile();
          }}
        />
      )}

      {userDrawerOpen && (
        <UserProfileDrawer
          isOpen={userDrawerOpen}
          onClose={() => setUserDrawerOpen(false)}
          profile={profile}
          statsStandard={statsStandardData}
          statsJieqi={statsJieqiData}
          onOpenAuthModal={() => setAuthModalOpen(true)}
          onSignOut={() => {
            signOutUser();
            setUserDrawerOpen(false);
            showToast('Đã đăng xuất.');
          }}
          onResumeGame={handleResumeSavedGame}
          onSaveCurrentGame={() => {
            if (!user) {
              setAuthModalOpen(true);
              showToast('Vui lòng đăng nhập để lưu ván cờ');
              return;
            }
            setSaveGameModalOpen(true);
          }}
          refreshTrigger={refreshProfileTrigger}
          colorMode={colorMode}
        />
      )}

      {saveGameModalOpen && (
        <SaveGameModal
          isOpen={saveGameModalOpen}
          onClose={() => setSaveGameModalOpen(false)}
          onSave={handleSaveGame}
          defaultName={`Ván cờ - Nước ${game.moveHistory.length}`}
        />
      )}

      {openingBookModalOpen && (
        <OpeningBookModal
          isOpen={openingBookModalOpen}
          onClose={() => setOpeningBookModalOpen(false)}
          onSelectOpeningForNewGame={handleSelectOpeningForNewGame}
        />
      )}

      {/* Cài đặt Menu: Bật/Tắt Tiếng, Hiệu ứng Quân cờ, Rung, Wake Lock, Giao diện, 4 Bàn Cờ */}
      {settingsModalOpen && (
        <SettingsMenuModal
          isOpen={settingsModalOpen}
          onClose={() => setSettingsModalOpen(false)}
          isMuted={soundMuted}
          onToggleMute={handleToggleMute}
          enablePieceAnimations={game.enablePieceAnimations}
          onTogglePieceAnimations={game.toggleEnablePieceAnimations}
          enableHaptics={game.enableHaptics}
          onToggleHaptics={game.toggleEnableHaptics}
          enableWakeLock={game.enableWakeLock}
          onToggleWakeLock={game.toggleEnableWakeLock}
          enableKoiPond={enableKoiPond}
          onToggleKoiPond={handleToggleKoiPond}
          colorMode={colorMode}
          onToggleColorMode={handleToggleColorMode}
          boardTheme={game.theme}
          onSelectBoardTheme={(t) => {
            game.setTheme(t);
            showToast(`Đã đổi bàn cờ: ${BOARD_THEME_LABELS[t]?.name || t}`);
          }}
          onOpenRules={() => setRulesOpen(true)}
          onOpenOpeningBook={() => setOpeningBookModalOpen(true)}
        />
      )}

      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 pointer-events-none">
          <div
            role="status"
            aria-live="polite"
            className="xq-toast-in bg-[var(--bg-surface)] border border-[var(--border-strong)] text-[var(--text-primary)] px-4 py-2 rounded-full text-xs font-bold shadow-2xl whitespace-nowrap"
          >
            {toastMsg}
          </div>
        </div>
      )}
    </div>
  );
}

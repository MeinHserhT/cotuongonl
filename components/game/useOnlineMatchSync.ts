'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import type { PieceColor } from '@/lib/xiangqi-types';
import type { AudioEngine } from '@/lib/audio';
import type { UserProfileData } from '@/lib/firebase';
import type { RoomState } from '@/lib/multiplayer-types';
import type { UseXiangqiSocketReturn } from '@/hooks/useXiangqiSocket';
import type { useXiangqiGame } from '@/hooks/useXiangqiGame';
import {
  DIFFICULTY_LABELS,
  buildOnlineCapturedRecords,
  type LocalVariantStats
} from './game-helpers';

type XiangqiGameController = ReturnType<typeof useXiangqiGame>;

export interface UseOnlineMatchSyncParams {
  game: XiangqiGameController;
  gameRef: React.RefObject<XiangqiGameController>;
  socket: UseXiangqiSocketReturn;
  audioRef: React.RefObject<AudioEngine | null>;
  user: User | null;
  profile: UserProfileData | null;
  refreshProfile: (currUser?: User | null) => Promise<void>;
  onProfileRefreshTick: () => void;
  onOnlineGameStarted: () => void;
  scrollToBoard: () => void;
}

const EMPTY_STATS: LocalVariantStats = { games: 0, wins: 0, losses: 0, draws: 0 };

function buildOnlineMatchKey(roomState: RoomState): string {
  return `${roomState.roomCode}_${roomState.moveHistory.length}_${roomState.winner}`;
}

function persistLocalRankedResult(params: {
  currentElo: number;
  delta: number;
  winner: PieceColor | 'draw';
  myColor: PieceColor | null;
  eloStorageKeys: string[];
  statsStorageKey: string;
  onEloChange: (elo: number) => void;
  onStatsChange: (stats: LocalVariantStats) => void;
}): void {
  const nextElo = Math.min(3000, Math.max(800, params.currentElo + params.delta));
  try {
    for (const key of params.eloStorageKeys) {
      localStorage.setItem(key, nextElo.toString());
    }
    const statsStr = localStorage.getItem(params.statsStorageKey);
    const stats: LocalVariantStats = statsStr ? JSON.parse(statsStr) : { ...EMPTY_STATS };
    stats.games++;
    if (params.winner === params.myColor) stats.wins++;
    else if (params.winner === 'draw') stats.draws++;
    else stats.losses++;
    localStorage.setItem(params.statsStorageKey, JSON.stringify(stats));
    queueMicrotask(() => {
      params.onEloChange(nextElo);
      params.onStatsChange(stats);
    });
  } catch {
    queueMicrotask(() => params.onEloChange(nextElo));
  }
}

export function useOnlineMatchSync({
  game,
  gameRef,
  socket,
  audioRef,
  user,
  profile,
  refreshProfile,
  onProfileRefreshTick,
  onOnlineGameStarted,
  scrollToBoard
}: UseOnlineMatchSyncParams) {
  const [localEloStandard, setLocalEloStandard] = useState<number>(1200);
  const [localEloJieqi, setLocalEloJieqi] = useState<number>(1200);
  const [localStatsStandard, setLocalStatsStandard] = useState<LocalVariantStats>(EMPTY_STATS);
  const [localStatsJieqi, setLocalStatsJieqi] = useState<LocalVariantStats>(EMPTY_STATS);

  const localEloStandardRef = useRef<number>(localEloStandard);
  const localEloJieqiRef = useRef<number>(localEloJieqi);
  const profileRef = useRef<UserProfileData | null>(profile);

  useEffect(() => {
    localEloStandardRef.current = localEloStandard;
  }, [localEloStandard]);

  useEffect(() => {
    localEloJieqiRef.current = localEloJieqi;
  }, [localEloJieqi]);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  const prevOnlineRoomKeyRef = useRef<string | null>(null);
  const recordedOnlineMatchIdRef = useRef<string | null>(null);
  const dismissedOnlineModalMatchRef = useRef<string | null>(null);
  const playedAudioMatchKeyRef = useRef<string | null>(null);
  const matchStartedAtRef = useRef<number>(0);

  useEffect(() => {
    if (matchStartedAtRef.current === 0 || game.moveHistory.length === 0) {
      matchStartedAtRef.current = Date.now();
    }
  }, [game.moveHistory.length, game.gameMode, game.variant]);

  const hydrateLocalStatsFromStorage = useCallback(() => {
    try {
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
    } catch {
      // localStorage unavailable
    }
    try {
      const statsStd = localStorage.getItem('xq_player_stats_standard');
      if (statsStd) setLocalStatsStandard(JSON.parse(statsStd));
    } catch {
      // Ignore corrupted standard stats JSON
    }
    try {
      const statsJq = localStorage.getItem('xq_player_stats_jieqi');
      if (statsJq) setLocalStatsJieqi(JSON.parse(statsJq));
    } catch {
      // Ignore corrupted jieqi stats JSON
    }
  }, []);

  const markOnlineModalDismissed = useCallback((roomState: RoomState | null) => {
    if (roomState) {
      dismissedOnlineModalMatchRef.current = buildOnlineMatchKey(roomState);
    }
  }, []);

  const resetMatchStartClock = useCallback(() => {
    matchStartedAtRef.current = Date.now();
  }, []);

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
      onOnlineGameStarted();
    });

    if (rs.moveHistory.length === 0 && !rs.isGameOver) {
      scrollToBoard();
    }

    const isFreshMatchOrRoom =
      (prevOnlineRoomKeyRef.current !== null && prevOnlineRoomKeyRef.current !== rs.roomCode) ||
      rs.moveHistory.length === 0;
    prevOnlineRoomKeyRef.current = rs.roomCode;
    g.syncOnlineBoard(rs.board, { force: isFreshMatchOrRoom, lastMove: rs.lastMove });

    g.setTurn(rs.turn);
    g.setMoveHistory(rs.moveHistory);
    g.setIsGameOver(rs.isGameOver);
    g.setCapturedRecords(buildOnlineCapturedRecords(rs.moveHistory));

    if (myC) {
      g.setIsFlipped(myC === 'b');
    }

    if (rs.isGameOver && rs.winner) {
      const winner = rs.winner;
      const delta = isSpec ? undefined : myC === 'r' ? rs.redEloDelta : rs.blackEloDelta;
      const matchKey = buildOnlineMatchKey(rs);

      if (!isSpec && recordedOnlineMatchIdRef.current !== matchKey && typeof delta === 'number') {
        recordedOnlineMatchIdRef.current = matchKey;

        const matchVariant = rs.variant || g.variant;
        const isJieqi = matchVariant === 'jieqi';
        const currentProfile = profileRef.current;

        persistLocalRankedResult(
          isJieqi
            ? {
                currentElo: currentProfile?.eloJieqi ?? localEloJieqiRef.current,
                delta,
                winner,
                myColor: myC,
                eloStorageKeys: ['xq_player_elo_jieqi'],
                statsStorageKey: 'xq_player_stats_jieqi',
                onEloChange: setLocalEloJieqi,
                onStatsChange: setLocalStatsJieqi
              }
            : {
                currentElo:
                  currentProfile?.eloStandard ??
                  currentProfile?.elo ??
                  localEloStandardRef.current,
                delta,
                winner,
                myColor: myC,
                eloStorageKeys: ['xq_player_elo_standard', 'xq_player_elo'],
                statsStorageKey: 'xq_player_stats_standard',
                onEloChange: setLocalEloStandard,
                onStatsChange: setLocalStatsStandard
              }
        );

        // Ranked Elo is persisted authoritatively by firebase-admin; the client refreshes its profile snapshot.
        if (user) {
          void refreshProfile();
          queueMicrotask(() => onProfileRefreshTick());
        }
      }

      if (dismissedOnlineModalMatchRef.current !== matchKey) {
        const shouldPlayAudio = playedAudioMatchKeyRef.current !== matchKey;
        if (shouldPlayAudio) {
          playedAudioMatchKeyRef.current = matchKey;
        }

        if (isSpec) {
          if (shouldPlayAudio) audioRef.current?.playDraw();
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
          if (shouldPlayAudio) audioRef.current?.playDraw();
          g.setModalData({
            title: 'Hòa Cờ',
            desc: rs.gameOverReason || 'Hai bên đã đồng ý hòa ván đấu.',
            resultType: 'draw',
            eloDelta: delta
          });
        } else if (winner === myC) {
          if (shouldPlayAudio) {
            audioRef.current?.playVictory();
            g.triggerBoardShake('check');
          }
          g.setModalData({
            title: 'Chiến thắng',
            desc: rs.gameOverReason || 'Bạn đã giành chiến thắng.',
            resultType: 'victory',
            eloDelta: delta
          });
        } else {
          if (shouldPlayAudio) audioRef.current?.playDefeat();
          g.setModalData({
            title: 'Thất bại',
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
  }, [
    socket.roomState,
    socket.myColor,
    socket.isSpectator,
    user,
    refreshProfile,
    onProfileRefreshTick,
    onOnlineGameStarted,
    scrollToBoard,
    audioRef,
    gameRef
  ]);

  // Casual AI/PvP matches are stored separately from ranked online Elo.
  const recordMatchOutcome = useCallback(
    async (result: 'win' | 'loss' | 'draw', turnsCount: number) => {
      if (game.gameMode === 'online') return;

      const oppType: 'ai' | 'pvp' = game.gameMode === 'pvp' ? 'pvp' : 'ai';
      const isJq = game.variant === 'jieqi';
      const playerColor: PieceColor = game.gameMode === 'pve-black' ? 'b' : 'r';
      const durationSeconds =
        matchStartedAtRef.current > 0
          ? Math.max(1, Math.round((Date.now() - matchStartedAtRef.current) / 1000))
          : 1;

      try {
        const casualKey = isJq ? 'xq_casual_stats_jieqi' : 'xq_casual_stats_standard';
        const statsStr = localStorage.getItem(casualKey);
        const stats: LocalVariantStats = statsStr ? JSON.parse(statsStr) : { ...EMPTY_STATS };
        stats.games++;
        if (result === 'win') stats.wins++;
        else if (result === 'loss') stats.losses++;
        else stats.draws++;
        localStorage.setItem(casualKey, JSON.stringify(stats));
      } catch {}

      if (!user) return;
      try {
        const { recordMatchProgress } = await import('@/lib/firebase');
        await recordMatchProgress(user.uid, {
          opponentName:
            game.gameMode === 'pvp'
              ? 'Người chơi 2'
              : `Máy (${DIFFICULTY_LABELS[game.difficulty] ?? game.difficulty})`,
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
        onProfileRefreshTick();
      } catch (err) {
        console.error('Lỗi lưu kết quả trận đấu:', err);
      }
    },
    [user, game.gameMode, game.difficulty, game.variant, onProfileRefreshTick]
  );

  return {
    localEloStandard,
    localEloJieqi,
    localStatsStandard,
    localStatsJieqi,
    hydrateLocalStatsFromStorage,
    recordMatchOutcome,
    markOnlineModalDismissed,
    resetMatchStartClock
  };
}

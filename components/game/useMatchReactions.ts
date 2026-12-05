'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { AudioEngine } from '@/lib/audio';
import {
  REACTION_COOLDOWN_MS,
  REACTION_DISPLAY_MS,
  getReactionById,
  pickAiReactionReply,
  type GameReaction
} from '@/lib/game-reactions';
import type { MatchReactionEvent } from '@/lib/multiplayer-types';
import type { PieceColor } from '@/lib/xiangqi-types';
import type { GameModeOption } from './game-helpers';

const MUTE_OPPONENT_REACTIONS_STORAGE_KEY = 'xiangqi_mute_opponent_reactions';
const AI_REPLY_MIN_DELAY_MS = 800;
const AI_REPLY_MAX_DELAY_MS = 1150;

export interface ActiveReactionDisplay {
  key: string;
  reaction: GameReaction;
  senderName: string;
  isSelf: boolean;
}

export interface UseMatchReactionsParams {
  gameMode: GameModeOption;
  turn: PieceColor;
  isCheck: boolean;
  isRedAtBottom: boolean;
  isBottomAi: boolean;
  topPlayerName: string;
  bottomPlayerName: string;
  isOnlineGame: boolean;
  isSpectator: boolean;
  myColor: PieceColor | null;
  roomCode?: string;
  latestReaction: MatchReactionEvent | null;
  sendOnlineReaction: (reactionId: string) => void;
  audioRef: React.RefObject<AudioEngine | null>;
}

export interface UseMatchReactionsReturn {
  topReaction: ActiveReactionDisplay | null;
  bottomReaction: ActiveReactionDisplay | null;
  isOnCooldown: boolean;
  muteOpponentReactions: boolean;
  sendReaction: (reactionId: string) => boolean;
  toggleMuteOpponentReactions: () => void;
  clearReactions: () => void;
}

export function useMatchReactions({
  gameMode,
  turn,
  isCheck,
  isRedAtBottom,
  isBottomAi,
  topPlayerName,
  bottomPlayerName,
  isOnlineGame,
  isSpectator,
  myColor,
  roomCode,
  latestReaction,
  sendOnlineReaction,
  audioRef
}: UseMatchReactionsParams): UseMatchReactionsReturn {
  const [topReaction, setTopReaction] = useState<ActiveReactionDisplay | null>(null);
  const [bottomReaction, setBottomReaction] = useState<ActiveReactionDisplay | null>(null);
  const [isOnCooldown, setIsOnCooldown] = useState<boolean>(false);
  const [muteOpponentReactions, setMuteOpponentReactions] = useState<boolean>(false);

  const muteOpponentReactionsRef = useRef<boolean>(false);
  const cooldownUntilRef = useRef<number>(0);
  const topTimerRef = useRef<number | null>(null);
  const bottomTimerRef = useRef<number | null>(null);
  const aiReplyTimerRef = useRef<number | null>(null);
  const cooldownTimerRef = useRef<number | null>(null);
  const localSeqRef = useRef<number>(0);
  const lastProcessedOnlineIdRef = useRef<string | null>(null);
  const prevMatchScopeRef = useRef<string>(`${gameMode}:${roomCode ?? ''}`);

  const latestStateRef = useRef({
    gameMode,
    turn,
    isCheck,
    isRedAtBottom,
    isBottomAi,
    topPlayerName,
    bottomPlayerName,
    isOnlineGame,
    isSpectator,
    myColor,
    latestReaction
  });

  useEffect(() => {
    latestStateRef.current = {
      gameMode,
      turn,
      isCheck,
      isRedAtBottom,
      isBottomAi,
      topPlayerName,
      bottomPlayerName,
      isOnlineGame,
      isSpectator,
      myColor,
      latestReaction
    };
  }, [
    gameMode,
    turn,
    isCheck,
    isRedAtBottom,
    isBottomAi,
    topPlayerName,
    bottomPlayerName,
    isOnlineGame,
    isSpectator,
    myColor,
    latestReaction
  ]);

  const clearSlotTimer = useCallback((slot: 'top' | 'bottom') => {
    const ref = slot === 'top' ? topTimerRef : bottomTimerRef;
    if (ref.current !== null) {
      window.clearTimeout(ref.current);
      ref.current = null;
    }
  }, []);

  const clearPendingAiReply = useCallback(() => {
    if (aiReplyTimerRef.current !== null) {
      window.clearTimeout(aiReplyTimerRef.current);
      aiReplyTimerRef.current = null;
    }
  }, []);

  const clearCooldownTimer = useCallback(() => {
    if (cooldownTimerRef.current !== null) {
      window.clearTimeout(cooldownTimerRef.current);
      cooldownTimerRef.current = null;
    }
  }, []);

  const showReaction = useCallback(
    (slot: 'top' | 'bottom', entry: ActiveReactionDisplay) => {
      clearSlotTimer(slot);
      if (slot === 'top') {
        setTopReaction(entry);
        topTimerRef.current = window.setTimeout(() => {
          topTimerRef.current = null;
          setTopReaction(null);
        }, REACTION_DISPLAY_MS);
      } else {
        setBottomReaction(entry);
        bottomTimerRef.current = window.setTimeout(() => {
          bottomTimerRef.current = null;
          setBottomReaction(null);
        }, REACTION_DISPLAY_MS);
      }
    },
    [clearSlotTimer]
  );

  const clearReactions = useCallback(() => {
    clearSlotTimer('top');
    clearSlotTimer('bottom');
    clearPendingAiReply();
    clearCooldownTimer();
    cooldownUntilRef.current = 0;
    if (latestStateRef.current.latestReaction) {
      lastProcessedOnlineIdRef.current = latestStateRef.current.latestReaction.id;
    }
    setTopReaction(null);
    setBottomReaction(null);
    setIsOnCooldown(false);
  }, [clearSlotTimer, clearPendingAiReply, clearCooldownTimer]);

  // Hydrate mute preference after mount so SSR and initial client HTML stay identical.
  useEffect(() => {
    queueMicrotask(() => {
      try {
        const stored = window.localStorage.getItem(MUTE_OPPONENT_REACTIONS_STORAGE_KEY);
        const isMuted = stored === '1' || stored === 'true';
        muteOpponentReactionsRef.current = isMuted;
        setMuteOpponentReactions(isMuted);
      } catch {}
    });
  }, []);

  // Reset stale bubbles and timers whenever switching game mode or online room.
  useEffect(() => {
    const scopeKey = `${gameMode}:${roomCode ?? ''}`;
    if (prevMatchScopeRef.current !== scopeKey) {
      prevMatchScopeRef.current = scopeKey;
      queueMicrotask(() => {
        clearReactions();
      });
    }
  }, [gameMode, roomCode, clearReactions]);

  // Consume authoritative online reaction broadcasts, deduplicated by event id.
  useEffect(() => {
    if (!isOnlineGame || !latestReaction) return;
    if (lastProcessedOnlineIdRef.current === latestReaction.id) return;
    lastProcessedOnlineIdRef.current = latestReaction.id;

    const reaction = getReactionById(latestReaction.reactionId);
    if (!reaction) return;

    const state = latestStateRef.current;
    const isSelf =
      !state.isSpectator &&
      state.myColor !== null &&
      latestReaction.senderColor === state.myColor;

    if (!isSelf && muteOpponentReactionsRef.current) {
      return;
    }

    const bottomColor: PieceColor = state.isRedAtBottom ? 'r' : 'b';
    const slot: 'top' | 'bottom' = latestReaction.senderColor === bottomColor ? 'bottom' : 'top';

    queueMicrotask(() => {
      showReaction(slot, {
        key: latestReaction.id,
        reaction,
        senderName: latestReaction.senderName,
        isSelf
      });
    });
    audioRef.current?.playReaction(reaction.category);
  }, [isOnlineGame, latestReaction, showReaction, audioRef]);

  useEffect(() => {
    return () => {
      clearSlotTimer('top');
      clearSlotTimer('bottom');
      clearPendingAiReply();
      clearCooldownTimer();
    };
  }, [clearSlotTimer, clearPendingAiReply, clearCooldownTimer]);

  const startCooldown = useCallback(() => {
    clearCooldownTimer();
    cooldownUntilRef.current = Date.now() + REACTION_COOLDOWN_MS;
    setIsOnCooldown(true);
    cooldownTimerRef.current = window.setTimeout(() => {
      cooldownTimerRef.current = null;
      setIsOnCooldown(false);
    }, REACTION_COOLDOWN_MS);
  }, [clearCooldownTimer]);

  const sendReaction = useCallback(
    (reactionId: string): boolean => {
      const state = latestStateRef.current;
      if (state.isOnlineGame && state.isSpectator) return false;
      if (Date.now() < cooldownUntilRef.current) return false;

      const reaction = getReactionById(reactionId);
      if (!reaction) return false;

      startCooldown();

      if (state.isOnlineGame) {
        sendOnlineReaction(reaction.id);
        return true;
      }

      if (state.gameMode === 'pvp') {
        const bottomColor: PieceColor = state.isRedAtBottom ? 'r' : 'b';
        const activeSlot: 'top' | 'bottom' = state.turn === bottomColor ? 'bottom' : 'top';
        const senderName =
          activeSlot === 'bottom' ? state.bottomPlayerName : state.topPlayerName;
        localSeqRef.current += 1;

        showReaction(activeSlot, {
          key: `pvp-${localSeqRef.current}-${reaction.id}`,
          reaction,
          senderName,
          isSelf: true
        });
        audioRef.current?.playReaction(reaction.category);
        return true;
      }

      // PvE: immediately show player's reaction and schedule a contextual AI counter-reaction.
      const playerSlot: 'top' | 'bottom' = state.isBottomAi ? 'top' : 'bottom';
      const playerName =
        playerSlot === 'bottom' ? state.bottomPlayerName : state.topPlayerName;
      localSeqRef.current += 1;

      showReaction(playerSlot, {
        key: `pve-self-${localSeqRef.current}-${reaction.id}`,
        reaction,
        senderName: playerName,
        isSelf: true
      });
      audioRef.current?.playReaction(reaction.category);

      clearPendingAiReply();
      if (!muteOpponentReactionsRef.current) {
        const delayMs =
          AI_REPLY_MIN_DELAY_MS +
          Math.floor(Math.random() * (AI_REPLY_MAX_DELAY_MS - AI_REPLY_MIN_DELAY_MS + 1));

        aiReplyTimerRef.current = window.setTimeout(() => {
          aiReplyTimerRef.current = null;
          if (muteOpponentReactionsRef.current) return;

          const fresh = latestStateRef.current;
          if (fresh.gameMode !== 'pve-red' && fresh.gameMode !== 'pve-black') return;

          const playerColor: PieceColor = fresh.gameMode === 'pve-black' ? 'b' : 'r';
          const aiColor: PieceColor = playerColor === 'r' ? 'b' : 'r';
          const aiReply = pickAiReactionReply(reaction.id, {
            isPlayerInCheck: fresh.isCheck && fresh.turn === playerColor,
            isAiInCheck: fresh.isCheck && fresh.turn === aiColor
          });
          const aiSlot: 'top' | 'bottom' = fresh.isBottomAi ? 'bottom' : 'top';
          const aiName = aiSlot === 'bottom' ? fresh.bottomPlayerName : fresh.topPlayerName;
          localSeqRef.current += 1;

          showReaction(aiSlot, {
            key: `pve-ai-${localSeqRef.current}-${aiReply.id}`,
            reaction: aiReply,
            senderName: aiName,
            isSelf: false
          });
          audioRef.current?.playReaction(aiReply.category);
        }, delayMs);
      }

      return true;
    },
    [startCooldown, sendOnlineReaction, showReaction, clearPendingAiReply, audioRef]
  );

  const toggleMuteOpponentReactions = useCallback(() => {
    const nextMuted = !muteOpponentReactionsRef.current;
    muteOpponentReactionsRef.current = nextMuted;
    setMuteOpponentReactions(nextMuted);

    try {
      window.localStorage.setItem(MUTE_OPPONENT_REACTIONS_STORAGE_KEY, nextMuted ? '1' : '0');
    } catch {}

    if (nextMuted) {
      clearPendingAiReply();
      setTopReaction((prev) => {
        if (prev && !prev.isSelf) {
          clearSlotTimer('top');
          return null;
        }
        return prev;
      });
      setBottomReaction((prev) => {
        if (prev && !prev.isSelf) {
          clearSlotTimer('bottom');
          return null;
        }
        return prev;
      });
    }
  }, [clearPendingAiReply, clearSlotTimer]);

  return {
    topReaction,
    bottomReaction,
    isOnCooldown,
    muteOpponentReactions,
    sendReaction,
    toggleMuteOpponentReactions,
    clearReactions
  };
}

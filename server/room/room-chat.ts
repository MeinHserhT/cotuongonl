import type { GameVariant, PieceColor } from '../../lib/xiangqi-types';
import type { ChatMessage, MatchReactionEvent } from '../../lib/multiplayer-types';
import { getReactionById } from '../../lib/game-reactions';
import {
  MAX_CHAT_MESSAGES,
  MAX_CHAT_TEXT_LENGTH,
  REACTION_COOLDOWN_MS,
  generateChatId,
  safeTokenEquals,
  sanitizeChatText
} from '../security';
import { getPlayerByToken, type InternalPlayer, type InternalRoom } from './room-types';

export function pushRoomChat(room: InternalRoom, msg: ChatMessage): void {
  room.chatMessages.push(msg);
  if (room.chatMessages.length > MAX_CHAT_MESSAGES) {
    room.chatMessages.splice(0, room.chatMessages.length - MAX_CHAT_MESSAGES);
  }
}

export function createRoomCreatedChat(
  roomCode: string,
  variant: GameVariant,
  assignedColor: PieceColor,
  isRanked: boolean = true
): ChatMessage {
  const variantLabel =
    variant === 'jieqi' ? 'Thể loại: CỜ ÚP (Jieqi)' : 'Thể loại: CỜ TƯỚNG (Sáng)';
  const modeLabel = isRanked ? 'Đấu Xếp Hạng Elo' : 'Đấu Giao Hữu (Không tính Elo)';
  const sideLabel = assignedColor === 'r' ? 'Quân Đỏ' : 'Quân Đen';
  return {
    id: generateChatId('sys'),
    senderName: 'Hệ thống',
    text: `Phòng ${roomCode} đã được khởi tạo (${variantLabel} · ${modeLabel} · Bốc thăm quân ngẫu nhiên · Cố định 15 phút, 60s/nước: Bạn cầm ${sideLabel}). Chúc bạn thi đấu vẻ vang!`,
    isSpectator: false,
    timestamp: Date.now()
  };
}

export function createSpectatorJoinedChat(spectatorName: string): ChatMessage {
  return {
    id: generateChatId('msg'),
    senderName: 'Hệ thống',
    text: `${spectatorName} vừa vào xem trận đấu.`,
    isSpectator: true,
    timestamp: Date.now()
  };
}

export function createMatchStartedChat(
  redPlayer: InternalPlayer | null,
  blackPlayer: InternalPlayer | null,
  isRanked: boolean = true
): ChatMessage {
  const modeLabel = isRanked ? 'Đấu Xếp Hạng Elo' : 'Đấu Giao Hữu (Không tính Elo)';
  return {
    id: generateChatId('msg'),
    senderName: 'Hệ thống',
    text: `Bốc thăm quân ngẫu nhiên: ${redPlayer?.name} (${redPlayer?.elo} Elo) cầm [Quân Đỏ (Tiên)], ${blackPlayer?.name} (${blackPlayer?.elo} Elo) cầm [Quân Đen]. Trận ${modeLabel} chính thức bắt đầu (Thời gian: 15 phút/bên · 60s/nước)!`,
    isSpectator: false,
    timestamp: Date.now()
  };
}

export function createRematchStartedChat(
  redPlayer: InternalPlayer | null,
  blackPlayer: InternalPlayer | null,
  isRanked: boolean = true
): ChatMessage {
  const modeLabel = isRanked ? 'Đấu Xếp Hạng Elo' : 'Đấu Giao Hữu (Không tính Elo)';
  return {
    id: generateChatId('msg'),
    senderName: 'Hệ thống',
    text: `Ván tái đấu (${modeLabel}) bắt đầu! Đổi quân cờ: ${redPlayer?.name} cầm [Quân Đỏ (Tiên)], ${blackPlayer?.name} cầm [Quân Đen]. Tổng thời gian: 15 phút, 60s/nước!`,
    isSpectator: false,
    timestamp: Date.now()
  };
}

export function createPerpetualCheckWarningChat(checkingColor: PieceColor): ChatMessage {
  const sideName = checkingColor === 'r' ? 'Đỏ' : 'Đen';
  return {
    id: generateChatId('sys'),
    senderName: 'Hệ Thống',
    senderColor: undefined,
    text: `Cảnh báo trường chiếu: Bên ${sideName} đã lặp lại thế chiếu! Lặp lại lần thứ 3 sẽ bị xử Thua theo luật Cờ Tướng.`,
    isSpectator: false,
    timestamp: Date.now()
  };
}

export function createPlayerChatMessage(
  room: InternalRoom,
  sessionToken: string,
  text: string,
  isQuick: boolean
): ChatMessage | null {
  if (typeof text !== 'string') return null;
  const trimmed = sanitizeChatText(text);
  if (!trimmed) return null;

  let senderName = 'Khán giả';
  let senderColor: PieceColor | undefined = undefined;
  let isSpectator = true;

  if (room.redPlayer && safeTokenEquals(room.redPlayer.token, sessionToken)) {
    senderName = room.redPlayer.name;
    senderColor = 'r';
    isSpectator = false;
  } else if (room.blackPlayer && safeTokenEquals(room.blackPlayer.token, sessionToken)) {
    senderName = room.blackPlayer.name;
    senderColor = 'b';
    isSpectator = false;
  } else {
    const spec = room.spectators.find((s) => safeTokenEquals(s.token, sessionToken));
    if (spec) senderName = spec.name;
  }

  return {
    id: generateChatId('chat'),
    senderName,
    senderColor,
    text: trimmed.slice(0, MAX_CHAT_TEXT_LENGTH),
    isSpectator,
    timestamp: Date.now(),
    isQuick
  };
}

export interface PlayerReactionPayload {
  reaction: MatchReactionEvent;
  chatMessage: ChatMessage;
}

export function createPlayerReaction(
  room: InternalRoom,
  sessionToken: string,
  reactionId: string,
  now: number = Date.now()
): PlayerReactionPayload | null {
  const player = getPlayerByToken(room, sessionToken);
  if (!player) return null;

  const reactionDef = getReactionById(reactionId);
  if (!reactionDef) return null;

  if (
    typeof player.lastReactionAt === 'number' &&
    now - player.lastReactionAt < REACTION_COOLDOWN_MS
  ) {
    return null;
  }
  player.lastReactionAt = now;

  const reaction: MatchReactionEvent = {
    id: generateChatId('react'),
    reactionId: reactionDef.id,
    senderName: player.name,
    senderColor: player.color,
    timestamp: now
  };

  const chatMessage: ChatMessage = {
    id: generateChatId('chat'),
    senderName: player.name,
    senderColor: player.color,
    text: `${reactionDef.emoji} ${reactionDef.shortText}`,
    isSpectator: false,
    timestamp: now,
    isQuick: true
  };

  return { reaction, chatMessage };
}

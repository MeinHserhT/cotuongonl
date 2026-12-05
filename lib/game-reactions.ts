export type ReactionCategory = 'taunt' | 'beg';

export interface GameReaction {
  id: string;
  category: ReactionCategory;
  emoji: string;
  label: string;
  shortText: string;
}

export interface AiReactionContext {
  isPlayerInCheck?: boolean;
  isAiInCheck?: boolean;
}

export const REACTION_COOLDOWN_MS = 1500;
export const REACTION_DISPLAY_MS = 2800;

export const TAUNT_REACTIONS: readonly GameReaction[] = [
  {
    id: 'taunt-fast',
    category: 'taunt',
    emoji: '🥱',
    label: 'Đi nhanh đi',
    shortText: 'Lâu quá rồi bạn ơi'
  },
  {
    id: 'taunt-easy',
    category: 'taunt',
    emoji: '😎',
    label: 'Quá dễ',
    shortText: 'Thế cờ này dễ quá'
  },
  {
    id: 'taunt-smirk',
    category: 'taunt',
    emoji: '😏',
    label: 'Cẩn thận đấy',
    shortText: 'Coi chừng mất quân'
  },
  {
    id: 'taunt-trap',
    category: 'taunt',
    emoji: '😈',
    label: 'Chạy đâu cho thoát',
    shortText: 'Vào bẫy rồi nhé'
  },
  {
    id: 'taunt-fire',
    category: 'taunt',
    emoji: '🔥',
    label: 'Tới công chuyện',
    shortText: 'Chuẩn bị đỡ chiếu'
  },
  {
    id: 'taunt-laugh',
    category: 'taunt',
    emoji: '😂',
    label: 'Nước gì vậy',
    shortText: 'Đi nước gì lạ thế'
  }
];

export const BEG_REACTIONS: readonly GameReaction[] = [
  {
    id: 'beg-mercy',
    category: 'beg',
    emoji: '🙏',
    label: 'Tha cho em',
    shortText: 'Tha mạng đi cao thủ'
  },
  {
    id: 'beg-plead',
    category: 'beg',
    emoji: '🥺',
    label: 'Nhường một nước',
    shortText: 'Cho xin lại nước này'
  },
  {
    id: 'beg-cry',
    category: 'beg',
    emoji: '😭',
    label: 'Toang rồi',
    shortText: 'Toang thật rồi bạn ơi'
  },
  {
    id: 'beg-draw',
    category: 'beg',
    emoji: '🏳️',
    label: 'Hòa đi bạn',
    shortText: 'Bắt tay hòa nhé'
  },
  {
    id: 'beg-slip',
    category: 'beg',
    emoji: '😅',
    label: 'Lỡ tay bấm nhầm',
    shortText: 'Trượt tay rồi trời ơi'
  },
  {
    id: 'beg-salute',
    category: 'beg',
    emoji: '🫡',
    label: 'Bái phục',
    shortText: 'Cao thủ quá, xin thua dần'
  }
];

export const GAME_REACTIONS: readonly GameReaction[] = [
  ...TAUNT_REACTIONS,
  ...BEG_REACTIONS
];

const REACTION_BY_ID: ReadonlyMap<string, GameReaction> = new Map(
  GAME_REACTIONS.map((reaction) => [reaction.id, reaction])
);

const DEFAULT_AI_REPLY_POOLS: Record<string, readonly string[]> = {
  'taunt-fast': ['taunt-smirk', 'taunt-easy', 'taunt-fire'],
  'taunt-easy': ['taunt-laugh', 'taunt-smirk', 'taunt-trap'],
  'taunt-smirk': ['taunt-fire', 'taunt-easy', 'taunt-trap'],
  'taunt-trap': ['taunt-laugh', 'taunt-smirk', 'taunt-fire'],
  'taunt-fire': ['taunt-easy', 'taunt-trap', 'taunt-smirk'],
  'taunt-laugh': ['taunt-fire', 'taunt-trap', 'taunt-smirk'],
  'beg-mercy': ['taunt-smirk', 'taunt-trap', 'taunt-easy'],
  'beg-plead': ['taunt-laugh', 'taunt-smirk', 'taunt-easy'],
  'beg-cry': ['taunt-trap', 'taunt-smirk', 'beg-salute'],
  'beg-draw': ['taunt-smirk', 'taunt-easy', 'beg-salute'],
  'beg-slip': ['taunt-laugh', 'taunt-smirk', 'taunt-easy'],
  'beg-salute': ['beg-salute', 'taunt-easy', 'taunt-smirk']
};

function pickFromIds(ids: readonly string[]): GameReaction {
  const index = Math.floor(Math.random() * ids.length);
  const chosenId = ids[index] ?? ids[0];
  return REACTION_BY_ID.get(chosenId) ?? GAME_REACTIONS[0];
}

export function getReactionById(id: string): GameReaction | undefined {
  return REACTION_BY_ID.get(id);
}

export function isValidReactionId(id: unknown): id is string {
  return typeof id === 'string' && REACTION_BY_ID.has(id);
}

export function pickAiReactionReply(
  playerReactionId: string,
  context?: AiReactionContext
): GameReaction {
  const playerReaction = getReactionById(playerReactionId);

  if (context?.isPlayerInCheck) {
    return pickFromIds(
      playerReaction?.category === 'beg'
        ? ['taunt-trap', 'taunt-fire', 'taunt-smirk']
        : ['taunt-fire', 'taunt-trap', 'taunt-laugh']
    );
  }

  if (context?.isAiInCheck) {
    return pickFromIds(
      playerReaction?.category === 'beg'
        ? ['beg-slip', 'beg-salute', 'beg-draw']
        : ['beg-mercy', 'beg-slip', 'beg-cry', 'beg-salute']
    );
  }

  if (playerReaction) {
    const specificPool = DEFAULT_AI_REPLY_POOLS[playerReaction.id];
    if (specificPool && specificPool.length > 0) {
      return pickFromIds(specificPool);
    }
    return pickFromIds(
      playerReaction.category === 'taunt'
        ? ['taunt-smirk', 'taunt-fire', 'taunt-laugh']
        : ['taunt-smirk', 'taunt-easy', 'beg-salute']
    );
  }

  return pickFromIds(['taunt-smirk', 'taunt-easy', 'beg-salute']);
}

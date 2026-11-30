'use client';

import React from 'react';
import { Layers, Swords } from 'lucide-react';
import { GameVariant } from '@/lib/xiangqi-types';

interface CreateRoomTabProps {
  playerName: string;
  onNameChange: (name: string) => void;
  selectedVariant: GameVariant;
  onSelectVariant: (variant: GameVariant) => void;
  isPublic: boolean;
  onChangeIsPublic: (isPublic: boolean) => void;
  onCreate: () => void;
}

export const CreateRoomTab: React.FC<CreateRoomTabProps> = ({
  playerName,
  onNameChange,
  selectedVariant,
  onSelectVariant,
  isPublic,
  onChangeIsPublic,
  onCreate,
}) => {
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="lobby-create-player-name"
          className="block text-xs font-semibold text-[var(--text-secondary)]"
        >
          Tên của bạn
        </label>
        <input
          id="lobby-create-player-name"
          type="text"
          value={playerName}
          onChange={(e) => onNameChange(e.target.value)}
          maxLength={24}
          className="w-full min-h-[44px] px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface-elevated)] border border-[var(--border-interactive)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] transition-colors"
          placeholder="Nhập tên..."
        />
      </div>

      <div className="space-y-1.5">
        <span className="block text-xs font-semibold text-[var(--text-secondary)]">
          Thể loại cờ
        </span>
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)]">
          <button
            type="button"
            aria-pressed={selectedVariant === 'standard'}
            onClick={() => onSelectVariant('standard')}
            className={`min-h-[44px] py-2 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-colors ${
              selectedVariant === 'standard'
                ? 'bg-[var(--accent)] text-[var(--text-inverse)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
            }`}
          >
            <Swords className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cờ Ngửa</span>
          </button>
          <button
            type="button"
            aria-pressed={selectedVariant === 'jieqi'}
            onClick={() => onSelectVariant('jieqi')}
            className={`min-h-[44px] py-2 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-colors ${
              selectedVariant === 'jieqi'
                ? 'bg-[var(--accent)] text-[var(--text-inverse)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Cờ Úp</span>
          </button>
        </div>
      </div>

      <label
        htmlFor="lobby-room-public"
        className="min-h-[44px] flex items-center justify-between p-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] cursor-pointer gap-3"
      >
        <div className="space-y-0.5">
          <span className="text-xs font-semibold text-[var(--text-primary)] block">Phòng công khai</span>
          <span className="text-xs text-[var(--text-muted)] block">Hiển thị trong sảnh chờ trực tuyến</span>
        </div>
        <input
          id="lobby-room-public"
          type="checkbox"
          checked={isPublic}
          onChange={(e) => onChangeIsPublic(e.target.checked)}
          className="w-5 h-5 rounded accent-[var(--accent)] cursor-pointer shrink-0"
        />
      </label>

      <button
        type="button"
        onClick={onCreate}
        className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-sm transition-colors flex items-center justify-center gap-2"
      >
        <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>
          {selectedVariant === 'jieqi'
            ? 'Tạo phòng Cờ Úp (15 phút, 60s/nước)'
            : 'Tạo phòng Cờ Ngửa (15 phút, 60s/nước)'}
        </span>
      </button>
    </div>
  );
};

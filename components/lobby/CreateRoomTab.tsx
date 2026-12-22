'use client';

import React, { useRef, useState } from 'react';
import { Layers, Swords } from 'lucide-react';
import { GameVariant } from '@/lib/xiangqi-types';

export interface CreateRoomTabProps {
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
  const [nameError, setNameError] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement | null>(null);
  const stdRadioRef = useRef<HTMLButtonElement | null>(null);
  const jqRadioRef = useRef<HTMLButtonElement | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerName.trim()) {
      setNameError('Vui lòng nhập tên hiển thị của bạn.');
      nameRef.current?.focus();
      return;
    }
    setNameError(null);
    onCreate();
  };

  const handleVariantKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      const next: GameVariant = selectedVariant === 'standard' ? 'jieqi' : 'standard';
      onSelectVariant(next);
      (next === 'standard' ? stdRadioRef : jqRadioRef).current?.focus();
    }
  };

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="lobby-create-player-name"
          className="block text-[13px] font-semibold text-[var(--text-secondary)]"
        >
          Tên hiển thị
        </label>
        <input
          ref={nameRef}
          id="lobby-create-player-name"
          type="text"
          autoComplete="nickname"
          value={playerName}
          onChange={(e) => {
            onNameChange(e.target.value);
            if (nameError && e.target.value.trim()) setNameError(null);
          }}
          onBlur={() => {
            if (!playerName.trim()) setNameError('Vui lòng nhập tên hiển thị của bạn.');
          }}
          maxLength={24}
          aria-invalid={Boolean(nameError)}
          aria-describedby={nameError ? 'lobby-create-name-error' : undefined}
          className={`w-full min-h-[48px] px-3 py-2 rounded-lg text-base bg-[var(--bg-surface-elevated)] border text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-[border-color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${
            nameError
              ? 'border-[var(--text-danger-strong)] focus:border-[var(--text-danger-strong)]'
              : 'border-[var(--border-interactive)] focus:border-[var(--border-focus)]'
          }`}
          placeholder="Ví dụ: Kỳ thủ Hà Nội"
        />
        {nameError && (
          <p id="lobby-create-name-error" role="alert" className="text-[13px] text-[var(--text-danger)]">
            {nameError}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <span
          id="lobby-create-variant-label"
          className="block text-[13px] font-semibold text-[var(--text-secondary)]"
        >
          Thể loại cờ
        </span>
        <div
          role="radiogroup"
          aria-labelledby="lobby-create-variant-label"
          className="grid grid-cols-2 gap-1.5 p-1 rounded-[var(--radius-md)] bg-[var(--bg-surface-subtle)]"
        >
          <button
            ref={stdRadioRef}
            type="button"
            role="radio"
            aria-checked={selectedVariant === 'standard'}
            tabIndex={selectedVariant === 'standard' ? 0 : -1}
            onClick={() => onSelectVariant('standard')}
            onKeyDown={handleVariantKeyDown}
            className={`ui-ease min-h-[44px] py-2 px-3 rounded-lg border font-semibold text-sm whitespace-nowrap flex items-center justify-center gap-1.5 transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${
              selectedVariant === 'standard'
                ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
            }`}
          >
            <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Cờ Ngửa</span>
          </button>
          <button
            ref={jqRadioRef}
            type="button"
            role="radio"
            aria-checked={selectedVariant === 'jieqi'}
            tabIndex={selectedVariant === 'jieqi' ? 0 : -1}
            onClick={() => onSelectVariant('jieqi')}
            onKeyDown={handleVariantKeyDown}
            className={`ui-ease min-h-[44px] py-2 px-3 rounded-lg border font-semibold text-sm whitespace-nowrap flex items-center justify-center gap-1.5 transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${
              selectedVariant === 'jieqi'
                ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Cờ Úp</span>
          </button>
        </div>
      </div>

      <label
        htmlFor="lobby-room-public"
        className="min-h-[44px] flex items-center justify-between p-3.5 rounded-[var(--radius-md)] bg-[var(--bg-surface-subtle)] gap-3"
      >
        <div className="space-y-0.5">
          <span className="text-sm font-semibold text-[var(--text-primary)] block">Phòng công khai</span>
          <span className="text-[13px] text-[var(--text-muted)] block">Hiển thị trong danh sách phòng chờ trực tuyến</span>
        </div>
        <input
          id="lobby-room-public"
          type="checkbox"
          checked={isPublic}
          onChange={(e) => onChangeIsPublic(e.target.checked)}
          className="w-5 h-5 rounded accent-[var(--accent)] shrink-0"
        />
      </label>

      <div className="space-y-1.5">
        <button
          type="submit"
          className="ui-ease w-full min-h-[48px] py-2.5 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-sm whitespace-nowrap transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] flex items-center justify-center gap-2"
        >
          <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{selectedVariant === 'jieqi' ? 'Tạo phòng Cờ Úp' : 'Tạo phòng Cờ Ngửa'}</span>
        </button>
        <p className="text-[13px] text-center text-[var(--text-muted)] tabular-nums">
          Thời gian chuẩn: 15 phút mỗi bên · 60 giây/nước
        </p>
      </div>
    </form>
  );
};

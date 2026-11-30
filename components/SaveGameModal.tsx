'use client';

import React, { useState } from 'react';
import { X, Bookmark, Check, AlertCircle } from 'lucide-react';
import { ModalShell } from './ui/ModalShell';

interface SaveGameModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (name: string) => Promise<void>;
  defaultName?: string;
}

const DEFAULT_SAVE_ERROR_MESSAGE =
  'Không thể lưu ván cờ lên đám mây. Vui lòng thử lại sau.';

function toSafeSaveErrorMessage(err: unknown): string {
  if (!(err instanceof Error)) {
    return DEFAULT_SAVE_ERROR_MESSAGE;
  }
  const msg = err.message.trim();
  if (
    !msg ||
    /[{}[\]]/.test(msg) ||
    /FirebaseError|authInfo|providerInfo|tenantId|userId|\buid\b|@|users\/|projects\/[^\s]+\/databases/i.test(
      msg
    )
  ) {
    return DEFAULT_SAVE_ERROR_MESSAGE;
  }
  return msg.slice(0, 180);
}

export function SaveGameModal({
  isOpen,
  onClose,
  onSave,
  defaultName = 'Ván cờ của tôi'
}: SaveGameModalProps) {
  const [name, setName] = useState(defaultName);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Vui lòng nhập tên ván cờ.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await onSave(name.trim());
      onClose();
    } catch (err: unknown) {
      setError(toSafeSaveErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      disableClose={loading}
      size="sm"
      titleId="save-game-title"
      panelClassName="bg-[var(--bg-surface)] border border-[var(--border-interactive)] rounded-xl shadow-2xl p-5 text-[var(--text-primary)]"
    >
      <div className="flex items-center justify-between pb-3 border-b border-[var(--border-default)]">
        <h2
          id="save-game-title"
          className="flex items-center gap-2 text-[var(--text-accent)] font-bold text-sm"
        >
          <Bookmark className="w-4 h-4 text-[var(--text-accent)]" aria-hidden="true" />
          <span>Lưu Ván Cờ Vào Đám Mây</span>
        </h2>
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          aria-label="Đóng cửa sổ lưu ván cờ"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mt-4 space-y-3">
        {error && (
          <div
            role="alert"
            className="p-2.5 rounded-lg bg-red-950/90 border border-red-500/60 text-red-100 text-xs flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-red-300" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div>
          <label
            htmlFor="save-game-name"
            className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
          >
            Đặt tên ván cờ:
          </label>
          <input
            id="save-game-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ví dụ: Khai cuộc Thuận Pháo hiệp 1..."
            className="w-full min-h-[44px] px-3 py-2 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-interactive)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)]"
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={loading}
            className="min-h-[44px] px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] text-xs font-bold transition-colors flex items-center gap-1.5 disabled:opacity-60"
          >
            {loading ? (
              <div className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>Lưu Ván</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
}


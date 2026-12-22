'use client';

import React, { useState } from 'react';
import { X, Bookmark, Check, AlertCircle } from 'lucide-react';
import { ModalShell } from './ui/ModalShell';

export interface SaveGameModalProps {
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
  const [errorNonce, setErrorNonce] = useState(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Vui lòng nhập tên ván cờ.');
      setErrorNonce((n) => n + 1);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await onSave(name.trim());
      onClose();
    } catch (err: unknown) {
      setError(toSafeSaveErrorMessage(err));
      setErrorNonce((n) => n + 1);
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
      panelClassName="bg-[var(--bg-surface)] border border-[var(--border-interactive)] rounded-[var(--radius-lg)] shadow-[var(--shadow-surface)] p-5 text-[var(--text-primary)]"
    >
      <div className="flex items-center justify-between pb-3 border-b border-[var(--border-default)] gap-2">
        <h2
          id="save-game-title"
          className="flex items-center gap-2 font-heading text-base font-semibold text-[var(--text-primary)]"
        >
          <Bookmark className="w-4 h-4 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
          <span>Lưu ván cờ lên đám mây</span>
        </h2>
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          aria-label="Đóng cửa sổ lưu ván cờ"
          className="ui-ease min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <form noValidate onSubmit={handleSubmit} aria-busy={loading} className="mt-4 space-y-3.5">
        <div>
          <label
            htmlFor="save-game-name"
            className="block text-[13px] font-semibold text-[var(--text-secondary)] mb-1.5"
          >
            Tên ván cờ
          </label>
          <input
            id="save-game-name"
            type="text"
            required
            autoComplete="off"
            maxLength={120}
            value={name}
            onChange={(e) => {
              const next = e.target.value;
              setName(next);
              if (error && next.trim()) setError(null);
            }}
            onBlur={() => {
              if (!name.trim()) setError('Vui lòng nhập tên ván cờ.');
            }}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'save-game-error' : undefined}
            placeholder="Ví dụ: Khai cuộc Thuận Pháo ván 1"
            className={`w-full min-h-[48px] px-3 py-2 rounded-lg bg-[var(--bg-surface-elevated)] border text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-[border-color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${
              error
                ? 'border-[var(--text-danger-strong)] focus:border-[var(--text-danger-strong)]'
                : 'border-[var(--border-interactive)] focus:border-[var(--border-focus)]'
            }`}
          />
          {error && (
            <div
              id="save-game-error"
              key={errorNonce}
              role="alert"
              className="xq-shake mt-1.5 text-[13px] text-[var(--text-danger)] flex items-start gap-1.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="leading-snug">{error}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="ui-ease min-h-[44px] px-4 py-2 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-sm font-semibold whitespace-nowrap text-[var(--text-primary)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] disabled:opacity-60"
          >
            Hủy
          </button>
          <button
            type="submit"
            disabled={loading}
            className="ui-ease min-h-[44px] px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] text-sm font-bold whitespace-nowrap transition-[background-color,color,opacity] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] flex items-center gap-1.5 disabled:opacity-60"
          >
            {loading ? (
              <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" aria-hidden="true" />
            ) : (
              <Check className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{loading ? 'Đang lưu…' : 'Lưu ván'}</span>
          </button>
        </div>
      </form>
    </ModalShell>
  );
}


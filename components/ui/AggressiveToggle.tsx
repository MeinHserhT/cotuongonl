'use client';

import React from 'react';

export interface AggressiveToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  isDark?: boolean;
  ariaLabel?: string;
}

export const AggressiveToggle: React.FC<AggressiveToggleProps> = ({
  checked,
  onChange,
  disabled = false,
  size = 'sm',
  ariaLabel = 'Chuyển đổi',
}) => {
  const trackSize =
    size === 'lg'
      ? 'w-12 h-7'
      : size === 'md'
      ? 'w-11 h-6'
      : 'w-10 h-6';

  const thumbSize =
    size === 'lg'
      ? 'w-5 h-5'
      : 'w-4 h-4';

  const thumbTranslate =
    size === 'lg'
      ? checked
        ? 'translate-x-5'
        : 'translate-x-0.5'
      : size === 'md'
      ? checked
        ? 'translate-x-5'
        : 'translate-x-0.5'
      : checked
      ? 'translate-x-4'
      : 'translate-x-0.5';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      onClick={() => {
        if (!disabled) onChange(!checked);
      }}
      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg shrink-0 transition-colors disabled:opacity-50"
    >
      <span
        aria-hidden="true"
        className={`relative inline-flex items-center rounded-full border transition-colors duration-150 ${trackSize} ${
          checked
            ? 'bg-[var(--accent)] border-[var(--border-strong)]'
            : 'bg-[var(--bg-surface-active)] border-[var(--border-interactive)]'
        }`}
      >
        <span
          className={`inline-block rounded-full shadow-xs transition-transform duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${thumbSize} ${thumbTranslate} ${
            checked ? 'bg-[var(--text-inverse)]' : 'bg-[var(--text-primary)]'
          }`}
        />
      </span>
    </button>
  );
};

export default AggressiveToggle;

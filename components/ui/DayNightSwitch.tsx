'use client';

import React from 'react';
import { Moon, Sun } from 'lucide-react';

export interface DayNightSwitchProps {
  isDark: boolean;
  onToggle: () => void;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const DayNightSwitch: React.FC<DayNightSwitchProps> = ({
  isDark,
  onToggle,
  size = 'md',
  className = '',
}) => {
  const iconClass =
    size === 'lg' ? 'w-5 h-5' : size === 'sm' ? 'w-4 h-4' : 'w-4 h-4';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      onClick={onToggle}
      aria-label={isDark ? 'Chuyển sang chế độ Sáng' : 'Chuyển sang chế độ Tối'}
      title={isDark ? 'Chuyển sang chế độ Sáng' : 'Chuyển sang chế độ Tối'}
      className={`min-h-[44px] min-w-[44px] px-2 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5 transition-colors shrink-0 ${className}`}
    >
      {isDark ? (
        <Moon className={`${iconClass} text-[var(--text-accent)]`} aria-hidden="true" />
      ) : (
        <Sun className={`${iconClass} text-[var(--text-accent)]`} aria-hidden="true" />
      )}
    </button>
  );
};

export default DayNightSwitch;

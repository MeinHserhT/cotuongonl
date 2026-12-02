'use client';

import React from 'react';

export interface DayNightSwitchProps {
  isDark: boolean;
  onToggle: (event?: React.MouseEvent<HTMLButtonElement>) => void;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  showNativeTitle?: boolean;
}

/**
 * Day/Night Animated Switch from CodePen (ReGGae/pen/MWOjoRL)
 * Features morphing Sun with clouds in day mode, and Moon with craters, crescent shadow, and stars in night mode
 */
export const DayNightSwitch: React.FC<DayNightSwitchProps> = ({
  isDark,
  onToggle,
  size = 'md',
  className = '',
  showNativeTitle = true,
}) => {
  const fontSizes = {
    sm: '3.1px',
    md: '3.6px',
    lg: '4.8px',
  };

  return (
    <div className={`daynight-switch-wrapper ${className}`}>
      <span className="daynight-shadow">
        <button
          type="button"
          onClick={onToggle}
          className={`daynight-switch ${isDark ? 'is-active' : ''}`}
          style={{ '--font-size': fontSizes[size] } as React.CSSProperties}
          aria-label={isDark ? 'Chuyển sang chế độ Sáng (Ngày)' : 'Chuyển sang chế độ Tối (Đêm)'}
          title={showNativeTitle ? (isDark ? 'Chuyển sang chế độ Sáng' : 'Chuyển sang chế độ Tối') : undefined}
        >
          {/* Day clouds */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="switch__cloud --2"
            src="/switch/cloud-1.svg"
            width={87}
            height={48}
            decoding="async"
            alt=""
            aria-hidden="true"
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="switch__cloud --1"
            src="/switch/cloud-2.svg"
            width={77}
            height={65}
            decoding="async"
            alt=""
            aria-hidden="true"
          />

          {/* Celestial body (Sun in Day, Moon in Night) */}
          <div className="switch__inner">
            <div className="switch-globe">
              {/* Moon texture with craters */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="switch-globe__moon"
                src="/switch/moon_1.png"
                width={28}
                height={28}
                decoding="async"
                alt=""
                aria-hidden="true"
              />
              {/* Crescent shadow mask */}
              <div className="switch-globe__circle" />
            </div>

            {/* Night starry sky */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="switch__stars"
              src="/switch/stars.svg"
              width={146}
              height={84}
              decoding="async"
              alt=""
              aria-hidden="true"
            />
          </div>
        </button>
      </span>
    </div>
  );
};

export default DayNightSwitch;

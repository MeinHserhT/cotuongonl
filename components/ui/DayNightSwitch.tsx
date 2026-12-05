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
      <button
        type="button"
        role="switch"
        aria-checked={isDark}
        data-no-press="true"
        onClick={onToggle}
        className="daynight-hit-target ui-ease"
        aria-label={isDark ? 'Chuyển sang chế độ Sáng (Ngày)' : 'Chuyển sang chế độ Tối (Đêm)'}
        title={showNativeTitle ? (isDark ? 'Chuyển sang chế độ Sáng' : 'Chuyển sang chế độ Tối') : undefined}
      >
        <span className="daynight-shadow">
          <span
            className={`daynight-switch ui-ease ${isDark ? 'is-active' : ''}`}
            style={{ '--font-size': fontSizes[size] } as React.CSSProperties}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="switch__cloud ui-ease --2"
              src="/switch/cloud-1.svg"
              width={87}
              height={48}
              decoding="async"
              alt=""
              aria-hidden="true"
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              className="switch__cloud ui-ease --1"
              src="/switch/cloud-2.svg"
              width={77}
              height={65}
              decoding="async"
              alt=""
              aria-hidden="true"
            />

            <span className="switch__inner ui-ease">
              <span className="switch-globe ui-ease">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  className="switch-globe__moon ui-ease"
                  src="/switch/moon_1.png"
                  width={28}
                  height={28}
                  decoding="async"
                  alt=""
                  aria-hidden="true"
                />
                <span className="switch-globe__circle ui-ease" />
              </span>

              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="switch__stars ui-ease"
                src="/switch/stars.svg"
                width={146}
                height={84}
                decoding="async"
                alt=""
                aria-hidden="true"
              />
            </span>
          </span>
        </span>
      </button>
    </div>
  );
};

export default DayNightSwitch;

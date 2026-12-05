'use client';

import React from 'react';
import { scrollToHash, scrollToTop } from '@/lib/smooth-scroll';

export interface SmoothAnchorLinkProps extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  href: string;
  offsetPx?: number;
  updateHistory?: boolean;
  focusTarget?: boolean;
}

export function SmoothAnchorLink({
  href,
  offsetPx,
  updateHistory = true,
  focusTarget = true,
  onClick,
  children,
  ...rest
}: SmoothAnchorLinkProps) {
  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    ) {
      return;
    }

    if (!href.startsWith('#')) return;

    if (href === '#' || href === '#top') {
      e.preventDefault();
      scrollToTop({ updateHistory: false });
      return;
    }

    const handled = scrollToHash(href, {
      offsetPx,
      updateHistory,
      focusTarget,
    });

    if (handled) {
      e.preventDefault();
    }
  };

  return (
    <a href={href} onClick={handleClick} {...rest}>
      {children}
    </a>
  );
}

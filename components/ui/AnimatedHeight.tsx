'use client';

import React, { useEffect, useRef, useState } from 'react';

export interface AnimatedHeightProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Animates height smoothly whenever the inner content's natural height changes.
 * Keep padding on inner content so focus rings are not clipped by overflow: hidden.
 */
export function AnimatedHeight({ children, className = '' }: AnimatedHeightProps) {
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | undefined>(undefined);

  useEffect(() => {
    const el = innerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      const next = entry.borderBoxSize?.[0]?.blockSize ?? el.offsetHeight;
      setHeight(next);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={`xq-animated-height ui-ease ${className}`} style={{ height }}>
      <div ref={innerRef}>{children}</div>
    </div>
  );
}

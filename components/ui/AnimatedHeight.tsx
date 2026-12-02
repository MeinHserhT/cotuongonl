'use client';

import React, { useEffect, useRef, useState } from 'react';

interface AnimatedHeightProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Animates its height whenever the content's natural (auto) height changes,
 * e.g. when an error message appears or a form gains fields.
 * Keep padding on the inner content so focus rings aren't clipped by overflow: hidden.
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
    <div className={`xq-animated-height ${className}`} style={{ height }}>
      <div ref={innerRef}>{children}</div>
    </div>
  );
}

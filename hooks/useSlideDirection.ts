'use client';

import { useState } from 'react';

/**
 * Returns the CSS class that slides a tab panel in from the side of the newly
 * selected tab: moving to a later tab enters from the right, an earlier tab from the left.
 * Empty on first render so the initial panel doesn't animate.
 */
export function useSlideDirection(index: number): string {
  const [state, setState] = useState({ index, className: '' });

  if (state.index !== index) {
    const className = index > state.index ? 'xq-slide-in-right' : 'xq-slide-in-left';
    setState({ index, className });
    return className;
  }

  return state.className;
}

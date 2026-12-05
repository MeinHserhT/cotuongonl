'use client';

import React, { useEffect } from 'react';
import { RefreshCw, RotateCcw } from 'lucide-react';

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // Check if error is ChunkLoadError or stale script loading failure
    const isChunkError =
      error?.name === 'ChunkLoadError' ||
      /Loading chunk|Failed to fetch dynamically imported module|ChunkLoadError/i.test(
        error?.message || ''
      );

    if (isChunkError) {
      try {
        const lastReload = sessionStorage.getItem('chunk_boundary_reload');
        const now = Date.now();
        if (!lastReload || now - parseInt(lastReload, 10) > 10000) {
          sessionStorage.setItem('chunk_boundary_reload', now.toString());
          window.location.reload();
        }
      } catch {
        // Ignore sessionStorage restrictions in private mode or embedded WebViews
      }
    }
  }, [error]);

  return (
    <main className="min-h-[100dvh] bg-[var(--bg-canvas)] text-[var(--text-primary)] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-[var(--bg-surface)] border border-[var(--border-interactive)] rounded-xl p-6 shadow-[var(--shadow-surface)] text-center">
        <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-[var(--bg-surface-subtle)] border border-[var(--border-strong)] flex items-center justify-center">
          <RotateCcw className="w-7 h-7 text-[var(--text-accent)]" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-[var(--text-primary)] font-heading mb-2">
          Đang làm mới trận đấu
        </h1>
        <p className="text-[var(--text-secondary)] text-sm mb-6 leading-relaxed">
          Ứng dụng vừa được cập nhật phiên bản mới hoặc kết nối mạng bị gián đoạn tạm thời.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          <button
            type="button"
            onClick={() => reset()}
            className="min-h-[44px] px-4 py-2.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-sm border border-[var(--border-interactive)] transition-[color,background-color,border-color] ui-ease flex items-center justify-center gap-2"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>Thử kết nối lại</span>
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[44px] px-5 py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-sm transition-[color,background-color] ui-ease flex items-center justify-center gap-2"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span>Tải lại trang</span>
          </button>
        </div>
      </div>
    </main>
  );
}

'use client';

import React, { useEffect } from 'react';
import { RefreshCw, RotateCcw } from 'lucide-react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    const isChunkError =
      error?.name === 'ChunkLoadError' ||
      /Loading chunk|Failed to fetch dynamically imported module|ChunkLoadError/i.test(
        error?.message || ''
      );

    if (isChunkError) {
      try {
        const lastReload = sessionStorage.getItem('chunk_global_reload');
        const now = Date.now();
        if (!lastReload || now - parseInt(lastReload, 10) > 10000) {
          sessionStorage.setItem('chunk_global_reload', now.toString());
          window.location.reload();
        }
      } catch {
        // Ignore sessionStorage restrictions in private mode or embedded WebViews
      }
    }
  }, [error]);

  return (
    <html lang="vi">
      <body className="min-h-[100dvh] bg-[var(--bg-canvas,#120E0A)] text-[var(--text-primary,#EFE6D5)] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[var(--bg-surface,#1F1812)] border border-[var(--border-interactive,#8A735C)] rounded-xl p-6 text-center shadow-2xl">
          <h2 className="text-xl font-bold text-[var(--text-accent,#F59E0B)] mb-2 font-heading">
            Cập nhật phiên bản
          </h2>
          <p className="text-[var(--text-secondary,#C9B8A3)] text-sm mb-6 leading-relaxed">
            Hệ thống đã cập nhật gói mã nguồn mới hoặc vừa gặp lỗi hiển thị. Bạn có thể thử khôi phục hoặc tải lại trang.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={() => reset()}
              className="flex-1 min-h-[44px] py-2.5 px-4 rounded-lg bg-[var(--bg-surface-elevated,#2A2018)] hover:bg-[var(--bg-surface-active,#36291E)] text-[var(--text-primary,#EFE6D5)] border border-[var(--border-interactive,#8A735C)] font-semibold text-sm transition-colors flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Thử lại</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex-1 min-h-[44px] py-2.5 px-4 rounded-lg bg-[var(--accent,#D97706)] hover:bg-[var(--accent-hover,#F59E0B)] text-[var(--text-inverse,#120E0A)] font-bold text-sm transition-colors flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Tải lại trang</span>
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}

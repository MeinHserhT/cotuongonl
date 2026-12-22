'use client';

import React, { useEffect } from 'react';
import { RefreshCw, RotateCcw } from 'lucide-react';
import { SITE_NAME } from '@/lib/site-config';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(
      JSON.stringify({
        event: 'ui.global_error_boundary',
        name: error?.name || 'Error',
        digest: error?.digest ?? null
      })
    );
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
      <head>
        <title>{`Không thể hiển thị trang này | ${SITE_NAME}`}</title>
      </head>
      <body className="min-h-[100svh] bg-[var(--bg-canvas,#120E0A)] text-[var(--text-primary,#EFE6D5)] flex items-center justify-center p-4">
        <main className="max-w-md w-full bg-[var(--bg-surface,#1F1812)] border border-[var(--border-interactive,#8A735C)] rounded-xl p-6 text-center shadow-[var(--shadow-surface,0_10px_30px_-5px_rgba(18,14,10,0.72))]">
          <h1 className="text-xl font-bold text-[var(--text-accent,#F59E0B)] mb-2 font-heading">
            Không thể hiển thị trang này
          </h1>
          <p className="text-[var(--text-secondary,#C9B8A3)] text-sm mb-6 leading-relaxed">
            Hệ thống vừa cập nhật phiên bản mới hoặc gặp lỗi hiển thị tạm thời. Bạn có thể thử khôi phục hoặc tải lại trang.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={() => reset()}
              className="flex-1 min-h-[44px] py-2.5 px-4 rounded-lg bg-[var(--bg-surface-elevated,#2A2018)] hover:bg-[var(--bg-surface-active,#36291E)] text-[var(--text-primary,#EFE6D5)] border border-[var(--border-interactive,#8A735C)] font-semibold text-sm transition-[color,background-color,border-color] ui-ease flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Khôi phục trang</span>
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex-1 min-h-[44px] py-2.5 px-4 rounded-lg bg-[var(--accent,#D97706)] hover:bg-[var(--accent-hover,#F59E0B)] text-[var(--text-inverse,#120E0A)] font-bold text-sm transition-[color,background-color] ui-ease flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Tải lại trang</span>
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}

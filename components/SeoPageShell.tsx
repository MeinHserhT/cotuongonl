import React from 'react';
import Link from 'next/link';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface SeoPageShellProps {
  breadcrumbs: BreadcrumbItem[];
  playHref?: string;
  playLabel?: string;
  children: React.ReactNode;
}

export function SeoPageShell({
  breadcrumbs,
  playHref = '/',
  playLabel = 'Vào bàn cờ',
  children,
}: SeoPageShellProps) {
  return (
    <div className="min-h-screen min-h-[100dvh] flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] font-sans">
      <header className="sticky top-0 z-20 border-b border-[var(--border-default)] bg-[var(--bg-surface)]/95 backdrop-blur-xs">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-2 font-heading font-bold text-sm sm:text-base tracking-tight text-[var(--text-primary)] shrink-0"
          >
            <svg
              viewBox="0 0 64 64"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="w-8 h-8 rounded-full shrink-0"
              aria-hidden="true"
            >
              <circle cx="32" cy="32" r="30" fill="#5C3A21" stroke="#C89D66" strokeWidth="2.5" />
              <circle cx="32" cy="32" r="25.5" stroke="#A67B4B" strokeWidth="1" strokeOpacity="0.55" />
              <text
                x="32"
                y="34"
                textAnchor="middle"
                dominantBaseline="central"
                fill="#FDF6E9"
                fontSize="32"
                fontWeight="700"
                className="font-piece"
              >
                將
              </text>
            </svg>
            <span>Cờ Tướng Master</span>
          </Link>

          <nav aria-label="Điều hướng chính" className="flex items-center gap-1 sm:gap-2 text-xs font-semibold">
            <Link
              href="/co-up"
              className="px-2.5 py-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-colors whitespace-nowrap"
            >
              Cờ Úp
            </Link>
            <Link
              href="/luat-choi"
              className="px-2.5 py-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-colors whitespace-nowrap"
            >
              Luật chơi
            </Link>
            <Link
              href="/khai-cuoc"
              className="hidden sm:inline-flex px-2.5 py-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-colors whitespace-nowrap"
            >
              Khai cuộc
            </Link>
            <Link
              href={playHref}
              className="ml-1 px-3.5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold transition-colors whitespace-nowrap"
            >
              {playLabel}
            </Link>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <nav aria-label="Breadcrumb" className="mb-6">
          <ol className="flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-muted)]">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <li key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5">
                  {idx > 0 && <span aria-hidden="true">/</span>}
                  {crumb.href && !isLast ? (
                    <Link
                      href={crumb.href}
                      className="hover:text-[var(--text-accent)] transition-colors"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span className="text-[var(--text-secondary)] font-medium">{crumb.label}</span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        {children}
      </main>

      <footer className="border-t border-[var(--border-default)] bg-[var(--bg-surface-subtle)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[var(--text-secondary)]">
          <span>Cờ Tướng - Xiangqi Master · Chơi Cờ Ngửa &amp; Cờ Úp Online Miễn Phí</span>
          <div className="flex flex-wrap items-center gap-4 font-medium">
            <Link href="/" className="hover:text-[var(--text-accent)] transition-colors">
              Bàn cờ
            </Link>
            <Link href="/co-up" className="hover:text-[var(--text-accent)] transition-colors">
              Cờ Úp
            </Link>
            <Link href="/luat-choi" className="hover:text-[var(--text-accent)] transition-colors">
              Luật chơi
            </Link>
            <Link href="/khai-cuoc" className="hover:text-[var(--text-accent)] transition-colors">
              12 Khai cuộc
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

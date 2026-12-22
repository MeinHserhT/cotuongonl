'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { BrandLogo } from '@/components/BrandLogo';
import { useColorMode } from '@/components/game/useColorMode';
import { DayNightSwitch } from '@/components/ui/DayNightSwitch';
import { SmoothAnchorLink } from '@/components/ui/SmoothAnchorLink';
import { CONTACT_EMAIL, OPERATOR_NAME } from '@/lib/site-config';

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

const PRIMARY_NAV_ITEMS = [
  { href: '/co-the', label: 'Cờ Thế' },
  { href: '/co-up', label: 'Cờ Úp' },
  { href: '/luat-choi', label: 'Luật chơi' },
  { href: '/khai-cuoc', label: 'Khai cuộc' },
] as const;

export function SeoPageShell({
  breadcrumbs,
  playHref = '/',
  playLabel = 'Vào bàn cờ',
  children,
}: SeoPageShellProps) {
  const pathname = usePathname();
  const { colorMode, handleToggleColorMode } = useColorMode();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [menuOpen]);

  const isRouteActive = (href: string) =>
    href === '/khai-cuoc' || href === '/co-the'
      ? pathname === href || pathname?.startsWith(`${href}/`)
      : pathname === href;

  const isDark = colorMode === 'dark';

  return (
    <div
      id="top"
      className="min-h-[100svh] flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] font-sans"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:min-h-[44px] focus:px-4 focus:inline-flex focus:items-center focus:rounded-[var(--radius-sm)] focus:bg-[var(--accent)] focus:text-[var(--text-inverse)] focus:font-semibold focus:text-[length:var(--text-step-sm)]"
      >
        Chuyển tới nội dung chính
      </a>

      <header
        ref={headerRef}
        className="sticky top-0 z-20 border-b border-[var(--border-default)] bg-[var(--bg-surface)]"
      >
        <div className="max-w-5xl mx-auto px-3 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-2 sm:gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 sm:gap-2.5 min-h-[44px] min-w-0 font-heading font-bold text-[1rem] min-[375px]:text-[1.125rem] md:text-[1.25rem] tracking-[-0.02em] text-[var(--text-primary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
          >
            <BrandLogo className="w-7 h-7 sm:w-8 sm:h-8 rounded-full shrink-0" />
            <span className="whitespace-nowrap">
              Cờ Tướng<span className="hidden min-[360px]:inline"> Master</span>
            </span>
          </Link>

          <nav
            aria-label="Điều hướng chính"
            className="hidden lg:flex items-center gap-1.5 text-[length:var(--text-step-sm)] shrink-0"
          >
            {PRIMARY_NAV_ITEMS.map((item) => {
              const active = isRouteActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`relative min-h-[44px] px-3 inline-flex items-center rounded-[var(--radius-sm)] whitespace-nowrap transition-[color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease ${
                    active
                      ? 'bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold after:absolute after:left-3 after:right-3 after:bottom-1.5 after:h-0.5 after:rounded-full after:bg-[var(--accent)]'
                      : 'text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}

            <div className="pl-1 inline-flex items-center">
              <DayNightSwitch
                isDark={isDark}
                onToggle={handleToggleColorMode}
                size="sm"
                showNativeTitle
              />
            </div>

            <Link
              href={playHref}
              className="ml-1 min-h-[44px] px-4 inline-flex items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface-active)] hover:bg-[var(--accent)] text-[var(--text-accent)] hover:text-[var(--text-inverse)] font-semibold whitespace-nowrap active:scale-[var(--press-scale)] transition-[background-color,color,border-color,transform] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              {playLabel}
            </Link>
          </nav>

          <div className="flex lg:hidden items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleColorMode}
              aria-label={isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
              aria-pressed={isDark}
              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-[var(--radius-sm)] border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] transition-[background-color,border-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              <span className="relative w-4 h-4 inline-flex items-center justify-center">
                <Sun
                  className={`w-4 h-4 theme-icon ui-ease ${
                    isDark ? 'opacity-100 rotate-0 scale-100' : 'opacity-0 -rotate-90 scale-75 absolute'
                  }`}
                  aria-hidden="true"
                />
                <Moon
                  className={`w-4 h-4 theme-icon ui-ease ${
                    isDark ? 'opacity-0 rotate-90 scale-75 absolute' : 'opacity-100 rotate-0 scale-100'
                  }`}
                  aria-hidden="true"
                />
              </span>
            </button>

            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-controls="seo-mobile-nav"
              className="min-h-[44px] px-2.5 sm:px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-[length:var(--text-step-sm)] whitespace-nowrap transition-[background-color,border-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              {menuOpen ? (
                <X className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Menu className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
              <span>{menuOpen ? 'Đóng' : 'Menu'}</span>
            </button>
          </div>
        </div>

        <div
          id="seo-mobile-nav"
          data-open={menuOpen ? 'true' : 'false'}
          inert={!menuOpen}
          className="lg:hidden collapsible ui-ease border-t border-[var(--border-default)] bg-[var(--bg-surface)] data-[open=false]:border-t-0"
        >
          <div className="collapsible-inner ui-ease">
            <nav
              aria-label="Điều hướng di động"
              className="max-w-5xl mx-auto px-4 py-3 flex flex-col gap-1.5"
            >
              {[
                { href: '/', label: 'Bàn cờ trực tuyến' },
                { href: '/co-the', label: 'Cờ Thế (Giải đố sát chiêu)' },
                { href: '/co-up', label: 'Cờ Úp (Jieqi)' },
                { href: '/luat-choi', label: 'Luật chơi Cờ Tướng và Cờ Úp' },
                { href: '/khai-cuoc', label: 'Cẩm nang 12 khai cuộc' },
              ].map((item) => {
                const active = item.href === '/' ? pathname === '/' : isRouteActive(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={`min-h-[44px] px-3.5 inline-flex items-center rounded-[var(--radius-sm)] text-[length:var(--text-step-body)] transition-[background-color,color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease ${
                      active
                        ? 'border-l-[3px] border-l-[var(--accent)] bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold'
                        : 'text-[var(--text-secondary)] font-medium hover:bg-[var(--bg-surface-active)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}

              <div className="pt-2 mt-1 border-t border-[var(--border-subtle)]">
                <Link
                  href={playHref}
                  onClick={() => setMenuOpen(false)}
                  className="min-h-[44px] w-full px-4 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-semibold text-[length:var(--text-step-body)] whitespace-nowrap active:scale-[var(--press-scale)] transition-[background-color,transform] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                >
                  {playLabel}
                </Link>
              </div>
            </nav>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-10"
      >
        <nav aria-label="Breadcrumb" className="mb-6">
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[length:var(--text-step-sm)] text-[var(--text-muted)]">
            {breadcrumbs.map((crumb, idx) => {
              const isLast = idx === breadcrumbs.length - 1;
              return (
                <li key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-2">
                  {idx > 0 && <span aria-hidden="true">/</span>}
                  {crumb.href && !isLast ? (
                    <Link
                      href={crumb.href}
                      className="min-h-[44px] inline-flex items-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      aria-current={isLast ? 'page' : undefined}
                      className="text-[var(--text-secondary)] font-medium"
                    >
                      {crumb.label}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        {children}
      </main>

      <footer className="border-t border-[var(--border-default)] bg-[var(--bg-surface-subtle)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-[length:var(--text-step-sm)] text-[var(--text-secondary)]">
          <p className="text-[var(--text-muted)]">
            {OPERATOR_NAME} · Miễn phí
            {CONTACT_EMAIL ? (
              <>
                {' · '}
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="min-h-[28px] inline-flex items-center text-[var(--text-secondary)] hover:text-[var(--text-accent)] underline underline-offset-4"
                >
                  {CONTACT_EMAIL}
                </a>
              </>
            ) : null}
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-medium">
            <Link
              href="/"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Bàn cờ
            </Link>
            <Link
              href="/co-the"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Cờ Thế
            </Link>
            <Link
              href="/co-up"
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Cờ Úp
            </Link>
            <Link
              href="/luat-choi"
              className="min-h-[44px] inline-flex items-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Luật chơi
            </Link>
            <Link
              href="/khai-cuoc"
              className="min-h-[44px] inline-flex items-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              12 khai cuộc
            </Link>
            <Link
              href="/chinh-sach-bao-mat"
              className="min-h-[44px] inline-flex items-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Bảo mật
            </Link>
            <Link
              href="/dieu-khoan"
              className="min-h-[44px] inline-flex items-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Điều khoản
            </Link>
            <Link
              href="/chinh-sach-cookie"
              className="min-h-[44px] inline-flex items-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Cookie
            </Link>
            <SmoothAnchorLink
              href="#top"
              className="min-h-[44px] inline-flex items-center text-[var(--text-muted)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Lên đầu trang
            </SmoothAnchorLink>
          </div>
        </div>
      </footer>
    </div>
  );
}

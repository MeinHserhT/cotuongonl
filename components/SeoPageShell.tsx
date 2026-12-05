'use client';

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { flushSync } from 'react-dom';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { DayNightSwitch } from '@/components/ui/DayNightSwitch';
import { SmoothAnchorLink } from '@/components/ui/SmoothAnchorLink';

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

type ThemeMode = 'dark' | 'light';

const PRIMARY_NAV_ITEMS = [
  { href: '/co-up', label: 'Cờ Úp' },
  { href: '/luat-choi', label: 'Luật chơi' },
  { href: '/khai-cuoc', label: 'Khai cuộc' },
] as const;

const themeListeners = new Set<() => void>();

function emitThemeChange() {
  themeListeners.forEach((listener) => listener());
}

function subscribeToTheme(listener: () => void) {
  themeListeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === 'xiangqi_color_mode') {
      const next: ThemeMode = event.newValue === 'light' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      document.documentElement.classList.remove('dark', 'light');
      document.documentElement.classList.add(next);
      emitThemeChange();
    }
  };
  window.addEventListener('storage', handleStorage);
  return () => {
    themeListeners.delete(listener);
    window.removeEventListener('storage', handleStorage);
  };
}

function getClientThemeSnapshot(): ThemeMode {
  try {
    const attrTheme = document.documentElement.getAttribute('data-theme');
    if (attrTheme === 'light' || attrTheme === 'dark') {
      return attrTheme;
    }
    const saved = localStorage.getItem('xiangqi_color_mode');
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function getServerThemeSnapshot(): null {
  return null;
}

export function SeoPageShell({
  breadcrumbs,
  playHref = '/',
  playLabel = 'Vào bàn cờ',
  children,
}: SeoPageShellProps) {
  const pathname = usePathname();
  const colorMode = useSyncExternalStore(
    subscribeToTheme,
    getClientThemeSnapshot,
    getServerThemeSnapshot
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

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
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  const handleToggleColorMode = useCallback(
    (event?: React.MouseEvent<HTMLElement>) => {
      const currentMode = colorMode ?? getClientThemeSnapshot();
      const nextMode: ThemeMode = currentMode === 'dark' ? 'light' : 'dark';

      if (typeof document === 'undefined' || typeof window === 'undefined') {
        return;
      }

      const root = document.documentElement;
      const commitTheme = () => {
        root.setAttribute('data-theme', nextMode);
        root.classList.remove('dark', 'light');
        root.classList.add(nextMode);
        try {
          localStorage.setItem('xiangqi_color_mode', nextMode);
        } catch {}
        flushSync(emitThemeChange);
      };

      const commitThemeInstantly = () => {
        root.classList.add('theme-switching');
        commitTheme();
        void root.offsetHeight;
        requestAnimationFrame(() => root.classList.remove('theme-switching'));
      };

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const target = event?.currentTarget;

      if (reducedMotion || !target) {
        commitThemeInstantly();
        return;
      }

      const docWithVT = document as Document & {
        startViewTransition?: (callback: () => void) => {
          ready: Promise<void>;
          finished: Promise<void>;
        };
      };

      if (typeof docWithVT.startViewTransition === 'function') {
        const rect = target.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        const endRadius = Math.hypot(
          Math.max(x, window.innerWidth - x),
          Math.max(y, window.innerHeight - y)
        );
        root.classList.add('theme-switching');
        const transition = docWithVT.startViewTransition(commitTheme);
        transition.ready
          .then(() => {
            root.classList.remove('theme-switching');
            root.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`,
                ],
              },
              {
                duration: 480,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                pseudoElement: '::view-transition-new(root)',
              }
            );
          })
          .catch(() => {
            root.classList.remove('theme-switching');
          });
        return;
      }

      commitThemeInstantly();
    },
    [colorMode]
  );

  const isRouteActive = (href: string) =>
    href === '/khai-cuoc'
      ? pathname === '/khai-cuoc' || pathname?.startsWith('/khai-cuoc/')
      : pathname === href;

  const isDark = colorMode === 'dark';

  return (
    <div
      id="top"
      className="min-h-screen min-h-[100dvh] flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] font-sans"
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:min-h-[44px] focus:px-4 focus:inline-flex focus:items-center focus:rounded-[var(--radius-sm)] focus:bg-[var(--accent)] focus:text-[var(--text-inverse)] focus:font-semibold focus:text-[length:var(--text-step-sm)]"
      >
        Chuyển tới nội dung chính
      </a>

      <header className="sticky top-0 z-20 border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2.5 min-h-[44px] font-heading font-bold text-[1.125rem] md:text-[1.25rem] tracking-[-0.02em] text-[var(--text-primary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease shrink-0"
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

          <nav
            aria-label="Điều hướng chính"
            className="hidden md:flex items-center gap-1 lg:gap-2 text-[length:var(--text-step-sm)]"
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
              {colorMode ? (
                <DayNightSwitch
                  isDark={isDark}
                  onToggle={handleToggleColorMode}
                  size="sm"
                  showNativeTitle
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="inline-flex h-[44px] shrink-0"
                  style={{ width: 'calc(24 * 3.1px)' }}
                />
              )}
            </div>

            <Link
              href={playHref}
              className="ml-1 min-h-[44px] px-4 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-semibold whitespace-nowrap active:scale-[var(--press-scale)] transition-[background-color,transform] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              {playLabel}
            </Link>
          </nav>

          <div className="flex md:hidden items-center gap-2">
            {colorMode ? (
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
            ) : (
              <span aria-hidden="true" className="inline-flex w-[44px] h-[44px] shrink-0" />
            )}

            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-controls="seo-mobile-nav"
              className="min-h-[44px] px-3 inline-flex items-center justify-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-[length:var(--text-step-sm)] transition-[background-color,border-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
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
          className="md:hidden collapsible ui-ease border-t border-[var(--border-default)] bg-[var(--bg-surface)] data-[open=false]:border-t-0"
        >
          <div className="collapsible-inner ui-ease">
            <nav
              aria-label="Điều hướng di động"
              className="max-w-5xl mx-auto px-4 py-3 flex flex-col gap-1.5"
            >
              {[
                { href: '/', label: 'Bàn cờ trực tuyến' },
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
                  className="min-h-[44px] w-full px-4 inline-flex items-center justify-center rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-semibold text-[length:var(--text-step-body)] active:scale-[var(--press-scale)] transition-[background-color,transform] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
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
            Cờ Tướng Master · Cờ Ngửa và Cờ Úp trực tuyến miễn phí
          </p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 font-medium">
            <Link
              href="/"
              className="min-h-[44px] inline-flex items-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              Bàn cờ
            </Link>
            <Link
              href="/co-up"
              className="min-h-[44px] inline-flex items-center hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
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

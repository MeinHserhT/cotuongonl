# Cờ Tướng - Xiangqi Master Design System

## Overview

Cờ Tướng - Xiangqi Master is a Vietnamese Xiangqi (Cờ Tướng) and Jieqi (Cờ Úp) online chess application paired with editorial guides, opening books, and tactical puzzle trainers. The visual direction pairs a warm lacquered mahogany dark workspace (`#120E0A`) and amber gold interaction accent (`#D97706` / `#F59E0B`) with a high-contrast jade-porcelain light mode (`#EEF2F0` canvas, `#FFFFFF` cards, `#0F766E` teal accent). The board, pieces, and tactical controls always lead; editorial pages read with calm book-like measure and restraint.

## Colors

All semantic surface, text, border, and status pairs are extracted directly from `app/globals.css` and verified at WCAG 2.x AA (`>= 4.5:1` for text). Dark mode uses warm mahogany/amber tones; light mode uses cool jade-porcelain/teal tones. Unobserved component hover/focus overrides outside `app/globals.css` are treated as `unknown`.

- **Primary (Dark `#D97706` / Light `#0F766E`):** Single deliberate interactive accent reserved for the primary CTA per section, active selection highlights, and focus rings.
- **Secondary (`#C9B8A3` dark / `#2E444A` light):** Body-secondary copy, helper prose, and supporting icons.
- **Neutral (`#120E0A`–`#36291E` dark / `#EEF2F0`–`#E6ECEA` light):** Monohue tonal progression from page canvas through resting, elevated, and active surfaces.
- **Semantic Status:** Victory gold (`#FCD34D` / `#92400E`), success green (`#86EFAC` / `#047857`), warning amber (`#FCD34D` / `#92400E`), and danger red (`#FCA5A5` / `#991B1B`), always paired with icons or explicit Vietnamese text labels.

```yaml
colors:
  primary: "#D97706"
  on-primary: "#120E0A"
  secondary: "#C9B8A3"
  error: "#FCA5A5"
  dark:
    canvas: "#120E0A"
    surface: "#1F1812"
    surface-elevated: "#2A2018"
    surface-subtle: "#16110C"
    surface-active: "#36291E"
    on-surface: "#EFE6D5"
    on-surface-secondary: "#C9B8A3"
    on-surface-muted: "#A8957E"
    accent: "#D97706"
    accent-hover: "#F59E0B"
    text-accent: "#F59E0B"
    victory: "#FCD34D"
    danger: "#FCA5A5"
    danger-strong: "#F87171"
    success: "#86EFAC"
    warning: "#FCD34D"
    border-subtle: "#2A2018"
    border-default: "#36291E"
    border-interactive: "#8A735C"
    border-strong: "#D97706"
    border-focus: "#F59E0B"
  light:
    canvas: "#EEF2F0"
    surface: "#FFFFFF"
    surface-elevated: "#F7FAF9"
    surface-subtle: "#F4F7F6"
    surface-active: "#E6ECEA"
    on-surface: "#132226"
    on-surface-secondary: "#2E444A"
    on-surface-muted: "#4A6368"
    accent: "#0F766E"
    accent-hover: "#115E59"
    text-accent: "#0F766E"
    victory: "#92400E"
    danger: "#991B1B"
    danger-strong: "#991B1B"
    success: "#047857"
    warning: "#92400E"
    border-subtle: "#E2E9E6"
    border-default: "#D5DFDB"
    border-interactive: "#6B8084"
    border-strong: "#0F766E"
    border-focus: "#0F766E"
```

## Typography

Two Google Fonts (`Be Vietnam Pro` for UI/body and `Newsreader` for editorial/modal headings) are loaded via `next/font/google` in `app/layout.tsx`, supplemented by a self-hosted subsetted calligraphy font (`Iansui`) reserved exclusively for Xiangqi piece glyphs (`帥/將`, `俥/車`, etc.) and a native system monospace stack (`ui-monospace`, `SFMono-Regular`, `Menlo`, `Consolas`, `monospace`) with `tabular-nums slashed-zero` for 6-character room codes, player UIDs, and storage keys.

- **Display & Headings:** `Newsreader` (`600`/`700`) with `text-wrap: balance` and tight negative tracking (`-0.025em` display, `-0.015em` section headings). Fluid CSS scaling uses `clamp(1.75rem, 1.35rem + 2.2vw, 2.75rem)` for display and `clamp(1.25rem, 1.1rem + 0.65vw, 1.5rem)` for section headings.
- **Body & UI Controls:** `Be Vietnam Pro` (`400`/`600`/`700`), base `16px` (`16.5px` at `>= 640px`), generous `1.45`–`1.5` line-height to protect Vietnamese stacked diacritics (`Đ`, `Ẩ`, `ấu`, `tướng`), prose capped at `65ch`, and a `13px` minimum floor for UI labels.
- **Metrics & Codes:** `tabular-nums` on clocks, Elo ratings, win rates, and step counters; `font-mono` with `slashed-zero` on room codes and user IDs.

```yaml
typography:
  headline-display:
    fontFamily: Newsreader
    fontSize: 44px
    fontWeight: 700
    lineHeight: 1.18
    letterSpacing: -0.025em
  headline-lg:
    fontFamily: Newsreader
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Newsreader
    fontSize: 20px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Be Vietnam Pro
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: Be Vietnam Pro
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  label-md:
    fontFamily: Be Vietnam Pro
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.45
  label-sm:
    fontFamily: Be Vietnam Pro
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.45
  code-sm:
    fontFamily: ui-monospace
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.45
```

## Layout

Two layout shells govern the application:

- **Live Game Stage (`/`):** Full-viewport `100svh` canvas (`max-w-[1440px]`) using CSS orientation media queries (`portrait` stacks opponent tray, board `calc((62svh - 44px) * 9 / 10 + 20px)`, player tray, and bottom action bar; `landscape` aligns left/right side player trays `104px`–`118px`, centered board `calc((100svh - 156px) * 9 / 10 + 24px)`, and right action rail `84px`–`90px`) for zero-CLS rendering across orientations.
- **Editorial & Trainer Pages (`/co-the`, `/co-up`, `/luat-choi`, `/khai-cuoc`, legal pages):** Single-column centered container (`max-w-5xl` = `1024px`, `16px`–`24px` horizontal padding) with a sticky `56px`–`64px` top header, `65ch` prose column, and `44px` minimum interactive touch targets.

```yaml
spacing:
  base: 16px
  step-1: 4px
  step-2: 8px
  step-4: 16px
  step-6: 24px
  step-8: 32px
  step-12: 48px
  touch-target: 44px
  sm:
    gutter: 16px
    margin: 16px
    columns: 4
  lg:
    gutter: 24px
    margin: 24px
    columns: 12
```

## Elevation & Depth

Hierarchy is driven primarily by tonal surface steps (`canvas` -> `surface-subtle` -> `surface` -> `surface-elevated` -> `surface-active`) and crisp 1px structural borders (`--border-default`, `--border-interactive`, `--border-strong`), avoiding stacked nested bordered cards. Floating panels, modals, and featured surfaces use a single hue-tinted surface shadow rather than neutral pure black:

- **Dark surface shadow:** `0 10px 30px -5px rgba(18, 14, 10, 0.72)` (mahogany-tinted).
- **Light surface shadow:** `0 10px 25px -4px rgba(19, 34, 38, 0.08)` (deep jade-tinted).
- **Modal layer:** Native browser top-layer `<dialog>` with warm dark backdrop `rgba(18, 14, 10, 0.65)` and no glassmorphism blur overlays.

## Shapes

Corners follow a restrained, tactile progression so nested radii satisfy `inner radius = outer radius - padding` (`16px` outer section cards -> `12px` inner panels -> `8px` buttons/inputs). Circular pills (`9999px`) are reserved for interactive switches, avatars, and board pieces rather than decorative text chips.

```yaml
rounded:
  sm: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is GPU-composited (`transform`, `opacity`, `clip-path`, and CSS Grid `0fr -> 1fr` disclosures), uses smooth ease-out deceleration (`cubic-bezier(0.22, 1, 0.36, 1)`), and stays inside `140ms`–`380ms`. Tactile button press dips to `scale(0.97)`; popovers and feedback indicators enter from `scale(0.95)` (never `scale(0)`).

- **Reduced motion:** Decorative and spatial CSS animations are opt-in via `@media (prefers-reduced-motion: no-preference)` (no global `0.01ms !important` kill switch). Under `prefers-reduced-motion: reduce`, the Koi Pond slows to calm `0.55x` motion (suppressing sudden scatter bursts) and can be paused in one click from `GameHeader` (WCAG 2.2.2) or disabled in Settings, while explicit user-triggered `.ui-ease` state changes remain responsive.
- **Theme switch:** Color transitions are frozen for one frame (`html.theme-switching`) during theme swaps and cross-tab storage syncs; ViewTransition clip-path reveal runs in `360ms` under `prefers-reduced-motion: no-preference`.
- **Hidden overlays:** Closed disclosures and tooltips carry `inert`; modals use native top-layer `<dialog>`; `ChallengeToast` uses native `popover="manual"`.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  disclosure-toggle:
    duration: 380ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  theme-reveal:
    duration: 360ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Direct, grounded, and chess-authentic Vietnamese. Avoid AI filler, hype adjectives, and em-dashes (`—`) in UI copy.
- **Capitalization:** Sentence case for headings, buttons, tabs, and menu headers (proper nouns and canonical chess variant names such as `Cờ Tướng`, `Cờ Úp`, `Cờ Ngửa`, `Elo`, and `AI` retain capitalization).
- **Terminology:** Use `Cờ Ngửa` (standard Xiangqi), `Cờ Úp` (Jieqi), `Cờ Thế` (puzzles), `Tốt` (pawn), `Kỳ thủ` (player), `liên kết` (link), and `Xin thua` / `Đầu hàng` consistently across game chrome, modals, and editorial pages.
- **Button and action labels:** Concise verb+object phrases naming the concrete action (`Bắt đầu ván`, `Tạo phòng Cờ Ngửa`, `Giải thế hôm nay`, `Phân tích ván đấu`, `Xóa tài khoản`/`Giữ tài khoản`, `Rời bàn`/`Ở lại bàn`), kept single-line via `whitespace-nowrap`.
- **Empty, loading, and error states:** Use static layout-matched `.xq-skeleton` placeholders (no perpetual pulsing skeletons), clear Vietnamese empty-state guidance with a direct next action, and icon-paired error alerts with explicit retry buttons.
- **Numbers, dates, and units:** Use `tabular-nums` for clocks (`MM:SS`), Elo ratings, win rates, and step counters (`Bước 1/3`), and Vietnamese `DD/MM/YYYY` formatting for legal dates.

## Components

Canonical React implementations live under `components/`:

- **Initial Setup & Modal Shell:** `@components/StartGameMenuModal.tsx` exports both the non-modal inline `StartGameSetupPanel` rendered inside `<main>` on initial `/` load and `StartGameMenuModal` for mid-game mode switching; `@components/ui/ModalShell.tsx` provides native `<dialog closedby="any">` top-layer dialogs and swipe-dismissable drawers with `100dvw` sizing, `window.blur` drag cleanup, and Safari outside-rect fallback.
- **Action Buttons:** Primary solid accent CTA (max 1 per view/section), secondary bordered neutral actions, and subtle ghost icon actions, all `>= 44px` tall with `whitespace-nowrap`.
- **Form Controls:** `@components/AuthModal.tsx`, `@components/lobby/RoomCodeTab.tsx`, `@components/SaveGameModal.tsx`, `@components/FriendsDrawerTab.tsx` — `48px` input height, `16px` font-size across viewports to block iOS auto-zoom, explicit `autoComplete`, `:focus-visible` ring, and blur-triggered inline errors (`aria-invalid` + `aria-describedby`).
- **Interactive Board & Trainers:** `@components/XiangqiBoard.tsx`, `@components/InteractiveTrainerBoard.tsx`, `@components/EvalBar.tsx`, `@components/GameReviewPanel.tsx` — warm mahogany/parchment surfaces, GPU `scaleX`/`scaleY` progress/eval meters with `role="progressbar"`, 5 distinct SVG marker shapes (`star`/`square`/`circle`/`triangle`/`diamond`), hatched Black advantage area, and collapsible tabular move summary.

```yaml
components:
  button-primary:
    backgroundColor: "{colors.dark.accent}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 12px
    height: 44px
  button-primary-hover:
    backgroundColor: "{colors.dark.accent-hover}"
  button-secondary:
    backgroundColor: "{colors.dark.surface-elevated}"
    textColor: "{colors.dark.on-surface}"
    typography: "{typography.label-md}"
    rounded: "{rounded.sm}"
    padding: 12px
    height: 44px
  card-surface:
    backgroundColor: "{colors.dark.surface}"
    textColor: "{colors.dark.on-surface}"
    rounded: "{rounded.lg}"
    padding: 24px
  input-default:
    backgroundColor: "{colors.dark.surface-elevated}"
    textColor: "{colors.dark.on-surface}"
    typography: "{typography.body-lg}"
    rounded: "{rounded.sm}"
    padding: 12px
    height: 48px
```

## Do's and Don'ts

- Do use semantic CSS variables (`var(--bg-surface)`, `var(--text-primary)`, `var(--accent)`) so both dark mahogany and light jade-porcelain themes switch cleanly in one frame.
- Do start every page and card section directly with its `<h1>`, `<h2>`, or `<h3>` heading without pre-heading eyebrows, ALL-CAPS chips, or decorative pill rows.
- Do keep at most one dominant solid `--accent` CTA per section or modal and keep button copy single-line (`whitespace-nowrap`).
- Do use `100svh` for full-viewport layouts and GPU-composited `transform`/`opacity`/`clip-path` animations inside `140ms`–`380ms`.
- Don't mix cool `slate-*` grays or neon purple/pink highlights into the warm mahogany dark theme.
- Don't nest bordered cards inside bordered cards; use tonal surface shifts or single hairline dividers instead.
- Don't use glassmorphism blur overlays, `<Sparkles />` icons, decorative `01`/`02` counters, or `< 13px` body/control copy.
- Don't rely on color alone for validation, status, or review graph severity; always pair color with text, icons, or distinct shapes.

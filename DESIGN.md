# Design System & Direction: Cờ Tướng (Xiangqi Master / `cotuongonl`)

## Design Read & Liveliness Dials

Reading this as: Interactive Xiangqi & Jieqi web game workspace with Vietnamese editorial reference pages for board-game players, in a Lacquer Wood & Jade Stone craft style, dial ENERGY 2 / RHYTHM 2 / MOTION 2.

- `Dial: ENERGY 2 / RHYTHM 2 / MOTION 2`
- **ENERGY 2 (Balanced):** The live board workspace opens immediately at `y = 0` with zero marketing hero banner. Editorial reference pages (`/co-up`, `/luat-choi`, `/khai-cuoc`, `/khai-cuoc/[slug]`) open directly with a clear Vietnamese serif title and structured reading flow.
- **RHYTHM 2 (Consistent with purposeful breaks):** The board stage centers on the 9x10 grid flanked by compact player trays and action controls. Below-the-fold and editorial pages alternate between full-width orientation summaries, structured rule grids, and compact opening lists instead of repeating uniform card rows.
- **MOTION 2 (Purposeful transitions & tactical feedback):** Smooth ease-out UI disclosures, directional tab slides, tactile button press feedback, circular theme transitions, and tactical piece move/capture animations. Zero idle pulsing or decorative loops on resting chrome.

---

## Brand Identity & Dual-Theme Color Architecture

The product preserves and refines its dual-material identity:

1. **Dark Theme (Warm Lacquer Wood):** Deep roast-umber wood canvas (`#120E0A`) and carved lacquer surfaces (`#1F1812`, `#2A2018`, `#36291E`) paired with a single warm **Amber** accent (`#D97706` primary fill, `#F59E0B` hover/text/focus).
2. **Light Theme (Cool Jade Stone):** Soft celadon-stone canvas (`#EEF2F0`) and crisp matte paper surfaces (`#FFFFFF`, `#F7FAF9`, `#E6ECEA`) paired with a single **Jade Teal** accent (`#0F766E` primary fill/text/focus, `#115E59` hover).
3. **Domain Craft Preserved:** Four tactile board surfaces (`imperial` Hoàng Cung, `zen` Thiền Trà, `marble` Cẩm Thạch, `lacquer` Sơn Mài) and the optional pixel-art `KoiPondBackground` HTML5 Canvas layer.

### Semantic Color Tokens (`app/globals.css`)

| Role | CSS Variable | Dark (Lacquer Wood) | Light (Jade Stone) | Usage |
|---|---|---|---|---|
| Page canvas | `--bg-canvas` | `#120E0A` | `#EEF2F0` | Root document and stage backdrop |
| Primary surface | `--bg-surface` | `#1F1812` | `#FFFFFF` | Header, modals, player panels, cards |
| Elevated surface | `--bg-surface-elevated` | `#2A2018` | `#F7FAF9` | Tooltips, elevated popovers, inputs |
| Subtle surface | `--bg-surface-subtle` | `#16110C` | `#F4F7F6` | Inset bars, table headers, quiet buttons |
| Active surface | `--bg-surface-active` | `#36291E` | `#E6ECEA` | Selected tabs, hover states, active controls |
| Primary text | `--text-primary` | `#EFE6D5` | `#132226` | Headings, body prose, active control labels |
| Secondary text | `--text-secondary` | `#C9B8A3` | `#2E444A` | Descriptions, secondary labels, icons |
| Muted text | `--text-muted` | `#A8957E` | `#4A6368` | Timestamps, metadata, breadcrumbs |
| Inverse text | `--text-inverse` | `#120E0A` | `#FFFFFF` | Text on solid `--accent` buttons |
| Primary accent | `--accent` | `#D97706` | `#0F766E` | Single primary CTA and active indicators |
| Accent hover | `--accent-hover` | `#F59E0B` | `#115E59` | Hover state for primary CTA |
| Accent text | `--text-accent` | `#F59E0B` | `#0F766E` | Links, active tab labels, Elo highlights |
| Status victory / warning | `--text-victory` / `--text-warning` | `#FCD34D` | `#92400E` | Victory callouts and warning notices |
| Status danger | `--text-danger` / `--text-danger-strong` | `#FCA5A5` / `#F87171` | `#991B1B` | Resign action, check alerts, form errors |
| Status success | `--text-success` | `#86EFAC` | `#047857` | Copy confirmation, positive Elo delta |
| Subtle border | `--border-subtle` | `#2A2018` | `#E2E9E6` | Hairline inner dividers |
| Default border | `--border-default` | `#36291E` | `#D5DFDB` | Panel frames and section separators |
| Interactive border | `--border-interactive` | `#8A735C` | `#6B8084` | Inputs, toggles, non-primary control edges |
| Strong border | `--border-strong` | `#D97706` | `#0F766E` | Selected option and active panel frame |
| Focus ring | `--border-focus` | `#F59E0B` | `#0F766E` | Global 2px `:focus-visible` indicator |

### WCAG 2.x Contrast Verification Matrix (R-25)

Computed with the WCAG 2.x relative luminance formula (`antislop-human/contrast-check.py`). Thresholds: normal text `>= 4.5:1`, large text and non-text UI boundaries `>= 3.0:1`. All dark and light pairs pass across every surface, including the worst-case `--bg-surface-active` background.

| Theme | Foreground / Boundary | Background | Ratio | Threshold | Verdict |
|---|---|---|---|---|---|
| Dark | `--text-primary` (`#EFE6D5`) | `--bg-canvas` (`#120E0A`) | 15.51:1 | 4.5:1 | PASS |
| Dark | `--text-primary` (`#EFE6D5`) | `--bg-surface` (`#1F1812`) | 14.15:1 | 4.5:1 | PASS |
| Dark | `--text-primary` (`#EFE6D5`) | `--bg-surface-elevated` (`#2A2018`) | 12.86:1 | 4.5:1 | PASS |
| Dark | `--text-primary` (`#EFE6D5`) | `--bg-surface-active` (`#36291E`) | 11.35:1 | 4.5:1 | PASS |
| Dark | `--text-secondary` (`#C9B8A3`) | `--bg-canvas` (`#120E0A`) | 9.94:1 | 4.5:1 | PASS |
| Dark | `--text-secondary` (`#C9B8A3`) | `--bg-surface` (`#1F1812`) | 9.07:1 | 4.5:1 | PASS |
| Dark | `--text-secondary` (`#C9B8A3`) | `--bg-surface-active` (`#36291E`) | 7.28:1 | 4.5:1 | PASS |
| Dark | `--text-muted` (`#A8957E`) | `--bg-canvas` (`#120E0A`) | 6.65:1 | 4.5:1 | PASS |
| Dark | `--text-muted` (`#A8957E`) | `--bg-surface` (`#1F1812`) | 6.07:1 | 4.5:1 | PASS |
| Dark | `--text-muted` (`#A8957E`) | `--bg-surface-elevated` (`#2A2018`) | 5.51:1 | 4.5:1 | PASS |
| Dark | `--text-muted` (`#A8957E`) | `--bg-surface-active` (`#36291E`) | 4.87:1 | 4.5:1 | PASS |
| Dark | `--text-accent` (`#F59E0B`) | `--bg-canvas` (`#120E0A`) | 8.95:1 | 4.5:1 | PASS |
| Dark | `--text-accent` (`#F59E0B`) | `--bg-surface` (`#1F1812`) | 8.16:1 | 4.5:1 | PASS |
| Dark | `--text-accent` (`#F59E0B`) | `--bg-surface-active` (`#36291E`) | 6.55:1 | 4.5:1 | PASS |
| Dark | `--text-inverse` (`#120E0A`) | `--accent` (`#D97706`) | 6.03:1 | 4.5:1 | PASS |
| Dark | `--text-inverse` (`#120E0A`) | `--accent-hover` (`#F59E0B`) | 8.95:1 | 4.5:1 | PASS |
| Dark | `--text-victory` (`#FCD34D`) | `--bg-surface` (`#1F1812`) | 12.16:1 | 4.5:1 | PASS |
| Dark | `--text-danger` (`#FCA5A5`) | `--bg-surface` (`#1F1812`) | 9.24:1 | 4.5:1 | PASS |
| Dark | `--text-danger-strong` (`#F87171`) | `--bg-surface-active` (`#36291E`) | 5.09:1 | 4.5:1 | PASS |
| Dark | `--text-success` (`#86EFAC`) | `--bg-surface-active` (`#36291E`) | 10.02:1 | 4.5:1 | PASS |
| Dark | `--border-interactive` (`#8A735C`) | `--bg-surface` (`#1F1812`) | 3.91:1 | 3.0:1 | PASS |
| Dark | `--border-interactive` (`#8A735C`) | `--bg-surface-active` (`#36291E`) | 3.14:1 | 3.0:1 | PASS |
| Dark | `--border-strong` (`#D97706`) | `--bg-surface-active` (`#36291E`) | 4.42:1 | 3.0:1 | PASS |
| Dark | `--border-focus` (`#F59E0B`) | `--bg-surface-active` (`#36291E`) | 6.55:1 | 3.0:1 | PASS |
| Light | `--text-primary` (`#132226`) | `--bg-canvas` (`#EEF2F0`) | 14.48:1 | 4.5:1 | PASS |
| Light | `--text-primary` (`#132226`) | `--bg-surface` (`#FFFFFF`) | 16.35:1 | 4.5:1 | PASS |
| Light | `--text-primary` (`#132226`) | `--bg-surface-elevated` (`#F7FAF9`) | 15.57:1 | 4.5:1 | PASS |
| Light | `--text-primary` (`#132226`) | `--bg-surface-active` (`#E6ECEA`) | 13.66:1 | 4.5:1 | PASS |
| Light | `--text-secondary` (`#2E444A`) | `--bg-canvas` (`#EEF2F0`) | 9.11:1 | 4.5:1 | PASS |
| Light | `--text-secondary` (`#2E444A`) | `--bg-surface` (`#FFFFFF`) | 10.28:1 | 4.5:1 | PASS |
| Light | `--text-secondary` (`#2E444A`) | `--bg-surface-active` (`#E6ECEA`) | 8.60:1 | 4.5:1 | PASS |
| Light | `--text-muted` (`#4A6368`) | `--bg-canvas` (`#EEF2F0`) | 5.68:1 | 4.5:1 | PASS |
| Light | `--text-muted` (`#4A6368`) | `--bg-surface` (`#FFFFFF`) | 6.41:1 | 4.5:1 | PASS |
| Light | `--text-muted` (`#4A6368`) | `--bg-surface-elevated` (`#F7FAF9`) | 6.10:1 | 4.5:1 | PASS |
| Light | `--text-muted` (`#4A6368`) | `--bg-surface-active` (`#E6ECEA`) | 5.36:1 | 4.5:1 | PASS |
| Light | `--text-accent` (`#0F766E`) | `--bg-canvas` (`#EEF2F0`) | 4.85:1 | 4.5:1 | PASS |
| Light | `--text-accent` (`#0F766E`) | `--bg-surface` (`#FFFFFF`) | 5.47:1 | 4.5:1 | PASS |
| Light | `--text-accent` (`#0F766E`) | `--bg-surface-active` (`#E6ECEA`) | 4.57:1 | 4.5:1 | PASS |
| Light | `--text-inverse` (`#FFFFFF`) | `--accent` (`#0F766E`) | 5.47:1 | 4.5:1 | PASS |
| Light | `--text-inverse` (`#FFFFFF`) | `--accent-hover` (`#115E59`) | 7.58:1 | 4.5:1 | PASS |
| Light | `--text-victory` (`#92400E`) | `--bg-surface` (`#FFFFFF`) | 7.09:1 | 4.5:1 | PASS |
| Light | `--text-danger` (`#991B1B`) | `--bg-surface-active` (`#E6ECEA`) | 6.95:1 | 4.5:1 | PASS |
| Light | `--text-success` (`#047857`) | `--bg-surface-active` (`#E6ECEA`) | 4.58:1 | 4.5:1 | PASS |
| Light | `--border-interactive` (`#6B8084`) | `--bg-surface` (`#FFFFFF`) | 4.16:1 | 3.0:1 | PASS |
| Light | `--border-interactive` (`#6B8084`) | `--bg-surface-active` (`#E6ECEA`) | 3.48:1 | 3.0:1 | PASS |
| Light | `--border-strong` (`#0F766E`) | `--bg-surface-active` (`#E6ECEA`) | 4.57:1 | 3.0:1 | PASS |
| Light | `--border-focus` (`#0F766E`) | `--bg-surface-active` (`#E6ECEA`) | 4.57:1 | 3.0:1 | PASS |

---

## Typography System

- **Maximum 2 UI Font Families:**
  1. `Be Vietnam Pro` (`--font-sans`): Native Vietnamese diacritic clarity at compact UI sizes and prose body copy. Also powers numeric timers, Elo scores, move tables, and room codes via `font-variant-numeric: tabular-nums` (`.font-mono` maps to `var(--font-sans)`).
  2. `Newsreader` (`--font-heading` / `--font-serif`): Editorial serif voice for page titles, modal headers, and classical opening names.
- **Domain Glyph Font (Non-UI):** Local preloaded subset WOFF2 `Iansui` (`--font-piece`) reserved strictly for Hanzi chess piece characters (`將`, `帥`, `車`, `馬`, `炮`, `象`, `士`, `卒`, `兵`, `紅`, `黑`).
- **3-Step Body Scale (`:root`):**
  - `--text-step-sm: 0.875rem` (14px): Compact controls, captions, metadata, table headers.
  - `--text-step-body: 1rem` (16px): Body prose, list items, primary interactive labels (`max-width: 65ch` on reading columns).
  - `--text-step-heading: clamp(1.25rem, 1.1rem + 0.65vw, 1.5rem)`: Section headings (`<h2>`).
  - Exempt above-the-fold editorial display (`<h1>`): `--text-step-display: clamp(1.75rem, 1.35rem + 2.2vw, 2.75rem)`.
  - **Above-the-Fold Floor:** No text below `13px` (`0.8125rem`) appears above the fold (including `.xq-action-btn` and `Tooltip`).
- **Prose Rules:** Sentence case for UI labels and section subheadings, `text-wrap: balance` on headings, `text-wrap: pretty` on paragraphs, and zero em-dashes in copy or docs.

---

## Surface Craft, Glassmorphism Cap & Iconography

### R-10 Glassmorphism Cap (Strict Dose Limit: 1 Focal Overlay)

- **Allowed (1 surface):** `StartGameMenuModal` while floating over `KoiPondBackground` before a match starts uses subtle `backdrop-blur-md` with high-opacity dark/light tints (`#1B1510/92` dark at 5.05:1 worst-case AA, `#FFFFFF/92` light at 4.59:1 worst-case AA) so contrast stays above AA even over bright or dark Koi Pond highlights.
- **Solid Everywhere Else:** `GameHeader`, `PlayerBlock`, `BoardSideTray`, `InGameActionBar`, `ReactionPickerPopover`, `ReactionBubble`, `UnifiedGameConsole`, `SeoPageShell`, and every other modal/drawer (`OnlineLobbyModal`, `SettingsMenuModal`, `AuthModal`, `UserProfileDrawer`, `SaveGameModal`, `OpeningBookModal`, `GameModals`) use crisp solid semantic tokens (`--bg-surface`, `--bg-surface-elevated`, `--bg-surface-subtle`) with zero `backdrop-blur`.

### Radius, Shadow & Glow Restraint (R-11, R-12, R-13)

- **Radius Tokens:** `--radius-sm` (`0.5rem`, buttons and inputs), `--radius-md` (`0.75rem`, panels and modals), `--radius-lg` (`1rem`, outer board frame and hero editorial blocks), `--radius-pill` (`9999px`, strictly for toggle tracks and circular chess pieces). Nested corners keep `inner = outer - padding`.
- **Shadow Restraint:** Flat solid surfaces by default; `--shadow-surface` reserved for floating modals, drawers, tooltips, reaction bubbles, reaction popovers, and the active piece lift.
- **Glow Restraint:** Reserved strictly for tactical board feedback (selected chess piece ring and king-in-check danger alert). Zero glow on navigation, cards, or generic badges.

### Iconography (R-04 & R-08)

- **Icon Set:** `lucide-react` at a consistent stroke weight (`16px` inline action icons, `14px` compact indicators), chosen for crisp geometric clarity alongside `Be Vietnam Pro`.
- **Restraint:** Never use generic AI glyphs (sparkles, magic wands, lightning for non-speed concepts, decorative emoji). Drop redundant icons when the button text alone is unambiguous, and remove decorative trailing arrows (`->`) on buttons and cards (R-08).

### Owner-Approved Signature Craft & Motion Overrides (R-37 Override Record)

- **DayNightSwitch (`components/ui/DayNightSwitch.tsx`):** Owner-approved celestial Sun/Moon animated switch for Dark/Light theme switching. Retained for unmistakable craft personality; upgraded with a `>= 44px` button hit target, `role="switch"`, `aria-checked`, `.ui-ease`, and explicit CSS transition properties.
- **AggressiveToggle (`components/ui/AggressiveToggle.tsx`):** Owner-approved playful hand-push switch in settings and local PvP auto-flip. Retained for product charm; upgraded with a `>= 44px` label hit target, native `<input type="checkbox" role="switch">`, `aria-hidden="true"` on decorative SVG hands, `.ui-ease`, and explicit CSS transition properties.
- **Continuous Koi Pond Swimming (`components/KoiPondBackground.tsx`):** Owner-confirmed ambient behavior (R-37 + R-39). Koi fish, minnows, and caustics swim continuously whenever the tab is visible; under OS `prefers-reduced-motion: reduce`, the loop stays active at a calm `0.55x` speed and suppresses sudden fish scatter nudges rather than freezing the canvas. The Settings `"Nền hồ cá Koi"` switch provides the explicit pause/off control.
- **Steady Board on Captures (`hooks/game/sound-haptics.ts`, `hooks/game/useGameSettings.ts`, `app/globals.css`):** Owner-confirmed playability rule (R-37). The 9x10 chessboard stays completely steady on captures (zero distracting board shake; capture audio, device haptics, landing shockwave, Cannon/Chariot/Horse effects, and pond ripples stay intact). Check (`chiếu tướng`) uses a subtle `1.2px` / `200ms` horizontal micro-nudge with zero vertical shift and zero scaling.
- **In-Game Emoji Reactions (`lib/game-reactions.ts`, `components/ReactionPickerPopover.tsx`, `components/ReactionBubble.tsx`, `components/game/useMatchReactions.ts`):** Owner-requested social gameplay feature ("chat emoji lúc đang chơi game để khiêu khích hoặc cầu xin đối thủ") (R-37). Uses intentional expressive emoji strictly as player-triggered match reactions (never as UI decoration) across Online, PvE (with contextual AI counter-reactions), and local PvP. Rendered on crisp solid `--bg-surface-elevated` surfaces (zero `backdrop-blur`), `>= 44px` tap targets, `13px` Vietnamese copy, `1.5s` anti-spam cooldown, `2.8s` auto-clearing speech bubbles (`role="status"`), Escape focus restoration, and a persisted `"Ẩn biểu cảm đối thủ"` mute switch.

---

## Motion, Reduced Motion & Smooth Anchor Scrolling

- **Core Tokens (`:root`):**
  - `--ease-out-smooth: cubic-bezier(0.22, 1, 0.36, 1)` (`--ease-out` alias)
  - `--ease-in-out: cubic-bezier(0.65, 0, 0.35, 1)`
  - `--dur-fast: 150ms`, `--dur-base: 240ms`, `--dur-slow: 380ms`, `--stagger: 30ms`
  - `--press-scale: 0.97`, `--popover-scale: 0.95`
- **Explicit Properties Only:** Never animate all CSS properties at once (no wildcard CSS transitions or all-property utility shorthands). Every interactive transition names exact GPU-composited or color properties (`transform`, `opacity`, `background-color`, `border-color`, `color`, `grid-template-rows`).
- **Disclosure Pattern (`.collapsible` + `.collapsible-inner` + `.ui-ease`):** CSS Grid `0fr -> 1fr` + `translateY(-6px -> 0)` + `opacity` over `380ms var(--ease-out-smooth)`, controlled via `data-open="true"`.
- **Scoped `prefers-reduced-motion: reduce`:** Suppresses all CSS keyframe animations (`animation-duration: 0.01ms !important`) and ambient transitions (`*:not(.ui-ease)`), while preserving explicit user-triggered `.ui-ease` toggle/disclosure transitions (`DayNightSwitch`, `AggressiveToggle`, `.collapsible`, `AnimatedHeight`, `Tooltip`), explicit rAF anchor clicks, and the owner-approved calm `0.55x` Koi pond swim (pausable via `"Nền hồ cá Koi"` in Settings).
- **Instant Theme Switching (`html.theme-switching`):** Freezes all page color transitions for 1 paint frame during light/dark swaps so surfaces change atomically, while exempting `.daynight-switch, .daynight-switch *, .theme-icon`.
- **Gradual Anchor Scrolling (`lib/smooth-scroll.ts` & `SmoothAnchorLink`):** Explicit in-page `#hash` links animate via `requestAnimationFrame` with `easeInOutCubic`, distance-scaled duration (`750ms` to `1600ms`, `+0.22ms/px`, `0ms` if `< 2px`), per-frame clamped destination honoring `scroll-margin-top` (`76px`), `scrollBehavior = 'auto'` isolation, cancellation on `wheel`/`touchstart`/`keydown`, `history.pushState`, and `focus({ preventScroll: true })` on arrival.

---

## R-31 Design Rationale (One-Line Reasons)

| Decision | One-Line Reason |
|---|---|
| Dark Lacquer Wood + Amber palette | Echoes traditional carved wooden Xiangqi boards while maintaining >= 4.87:1 contrast across all dark surfaces. |
| Light Jade Stone + Jade Teal palette | Echoes cool celadon stone boards in daylight with >= 4.57:1 contrast and zero glare. |
| Four selectable board themes | Honors varied Xiangqi tabletop aesthetics (imperial wood, muted tea, jade marble, vermilion lacquer) without affecting chrome legibility. |
| Be Vietnam Pro + Newsreader + local Iansui | Pairs crisp Vietnamese UI readability and classical serif hierarchy while keeping authentic Hanzi piece calligraphy in a tiny preloaded WOFF2 subset. |
| Removing JetBrains Mono | Eliminates a third font download and avoids terminal aesthetic by using Be Vietnam Pro with `tabular-nums` for clocks, Elo, and move notation. |
| Live board opening (zero marketing hero) | Players visit to start or play a match immediately, so the 9x10 board commands the first screen. |
| Varied editorial rhythm on SEO pages | Breaks monotony across rules, Jieqi comparisons, and opening guides by matching layout shape to content type instead of repeating identical cards. |
| R-10 glassmorphism cap on 1 overlay | Lets the pre-match mode picker float gently over the Koi Pond while keeping in-game chrome solid, crisp, and fast to scan. |
| Consistent radius scale (`0.5rem` to `1rem`) | Distinguishes controls, panels, and outer board frames instead of flattening every component into pills. |
| Selective shadows and glow | Reserves elevation and glow for floating dialogs and active tactical piece states so the board stays calm and focused. |
| Single `lucide-react` icon weight without decorative arrows | Keeps functional actions recognizable without adding visual noise or generic AI icon clichés. |
| Keeping `DayNightSwitch` and `AggressiveToggle` | Preserves owner-approved tactile craft details that give the app memorable personality while enforcing full switch accessibility. |
| Scoped reduced-motion + `.ui-ease` | Silences CSS keyframes and board nudges for motion-sensitive users while keeping explicit user-clicked toggles and disclosures readable and smooth. |
| Continuous pixel-art `KoiPondBackground` | Grounds the board in a living courtyard pond that slows to a calm 0.55x pace under reduced motion and pauses instantly via `"Nền hồ cá Koi"` in Settings. |
| Steady board on captures | Keeps Hanzi piece labels razor-sharp during captures and reserves a subtle 1.2px/200ms horizontal micro-nudge strictly for Check. |
| Solid-surface in-game emoji reactions (`Khiêu khích` / `Cầu xin`) | Delivers owner-requested tabletop banter across Online, PvE, and PvP with instant speech bubbles, 1.5s cooldown, contextual AI replies, and a one-tap opponent mute switch without breaking R-10 or cluttering the board. |

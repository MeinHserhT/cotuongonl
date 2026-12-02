# DESIGN.md: Cờ Tướng Master Visual Direction & Token System

## Design Read
> Reading this as: real-time Xiangqi and Jieqi **Operate** workspace for Vietnamese and global tabletop players, in a tactile **Rosewood & Amber (Dark)** and **Celadon-Jade & Paper (Light)** craft style (dials **ENERGY 2 / RHYTHM 1 / MOTION 1**).

- **Focal Point:** The 9x10 chessboard (`XiangqiBoard`) leads every viewport. Chrome stays calm and structured around the board.
- **Identity Motif:** Carved circular piece disc (`將`/`帥` in `Iansui` calligraphy), crisp `1px` structural borders, and one deliberate accent per mode (`#D97706` solid CTA / `#F59E0B` accent text in Dark; `#0F766E` in Light).
- **Explicit Bans:** No generic AI blue-purple gradients, no decorative `bg-clip-text` gradient headlines, no `Sparkles` or decorative emojis in UI copy/buttons, no third-party neon/sky novelty switches, no bounce easing curves, and no perpetual pulse animations outside active King-in-Check.

---

## Verified WCAG 2.x AA Color Tokens (`app/globals.css`)

All pairs verified with `contrast-check.py` (`>= 4.5:1` normal text across all sibling surfaces; `>= 3.0:1` interactive borders, UI icons, and focus rings).

### Dark Mode: `Gỗ Mun & Hổ Phách` (`:root`, `[data-theme="dark"]`, `.dark`)
| Token | Hex | Role & Verified Contrast |
|---|---|---|
| `--bg-canvas` | `#120E0A` | Page background |
| `--bg-surface` | `#1F1812` | Primary cards, modals, console |
| `--bg-surface-elevated` | `#2A2018` | Elevated nested cards, inputs |
| `--bg-surface-subtle` | `#16110C` | Inset strips, trays |
| `--bg-surface-active` | `#36291E` | Selected/hover containers |
| `--text-primary` | `#EFE6D5` | Primary ink (`15.51:1` canvas / `14.15:1` surface) |
| `--text-secondary` | `#C9B8A3` | Secondary ink (`9.07:1` surface / `7.28:1` active) |
| `--text-muted` | `#A8957E` | Metadata & placeholders (`6.07:1` surface / `4.87:1` active) |
| `--text-inverse` | `#120E0A` | Ink on solid amber CTA (`6.03:1` on `#D97706`, `8.95:1` on `#F59E0B`) |
| `--accent` | `#D97706` | Solid CTA fill only (pair with `--text-inverse` `#120E0A`) |
| `--accent-hover` | `#F59E0B` | Solid CTA hover fill (pair with `--text-inverse` `#120E0A`) |
| `--text-accent` | `#F59E0B` | Accent text & active icons (`8.16:1` surface / `6.55:1` active) |
| `--text-victory` | `#FCD34D` | Victory headline (`12.16:1` on `#1F1812`) |
| `--text-danger` | `#FCA5A5` | Error/check text (`9.24:1` surface / `7.41:1` active) |
| `--text-danger-strong` | `#F87171` | High-emphasis danger (`6.34:1` surface / `5.09:1` active) |
| `--text-success` | `#86EFAC` | Positive Elo / status (`12.49:1` surface / `10.02:1` active) |
| `--border-subtle` | `#2A2018` | Structural hairlines |
| `--border-default` | `#36291E` | Non-interactive separators |
| `--border-interactive` | `#8A735C` | Interactive control borders (`3.91:1` surface / `3.14:1` active) |
| `--border-strong` | `#D97706` | Active accent borders |
| `--border-focus` | `#F59E0B` | Keyboard `:focus-visible` ring (`8.16:1` surface / `6.55:1` active) |

### Light Mode: `Ngọc Trắng & Ngọc Bích` (`[data-theme="light"]`, `.light`)
| Token | Hex | Role & Verified Contrast |
|---|---|---|
| `--bg-canvas` | `#EEF2F0` | Page background |
| `--bg-surface` | `#FFFFFF` | Primary cards, modals, console |
| `--bg-surface-elevated` | `#F7FAF9` | Elevated nested cards, inputs |
| `--bg-surface-subtle` | `#F4F7F6` | Inset strips, trays |
| `--bg-surface-active` | `#E6ECEA` | Selected/hover containers |
| `--text-primary` | `#132226` | Primary ink (`16.35:1` surface / `14.48:1` canvas) |
| `--text-secondary` | `#2E444A` | Secondary ink (`10.28:1` surface / `8.60:1` active) |
| `--text-muted` | `#4A6368` | Metadata & placeholders (`6.41:1` surface / `5.36:1` active) |
| `--text-inverse` | `#FFFFFF` | Ink on solid teal CTA (`5.47:1` on `#0F766E`, `7.58:1` on `#115E59`) |
| `--accent` | `#0F766E` | Solid CTA fill (pair with `--text-inverse` `#FFFFFF`) |
| `--accent-hover` | `#115E59` | Solid CTA hover fill (pair with `--text-inverse` `#FFFFFF`) |
| `--text-accent` | `#0F766E` | Accent text & active icons (`5.47:1` surface / `4.57:1` active) |
| `--text-victory` | `#92400E` | Victory headline (`7.09:1` on `#FFFFFF`) |
| `--text-danger` | `#991B1B` | Error/check text (`8.31:1` surface / `7.60:1` on `#FEF2F2`) |
| `--text-success` | `#047857` | Positive Elo / status (`5.48:1` surface / `4.58:1` active) |
| `--text-warning` | `#92400E` | Warning badges (`7.09:1` surface / `5.93:1` active) |
| `--border-subtle` | `#E2E9E6` | Structural hairlines |
| `--border-default` | `#D5DFDB` | Non-interactive separators |
| `--border-interactive` | `#6B8084` | Interactive control borders (`4.16:1` surface / `3.48:1` active) |
| `--border-strong` | `#0F766E` | Active accent borders |
| `--border-focus` | `#0F766E` | Keyboard `:focus-visible` ring (`5.47:1` surface / `4.57:1` active) |

### Board, Pieces & Cờ Úp Non-Color Distinction (WCAG 1.4.1 & 1.4.11)
- **Valid-Move Dot:** `#34D399` emerald center framed by a `2px solid #120E0A` ring (`7.02:1`–`14.29:1` ring against Imperial/Zen/Marble, `9.99:1` emerald against ring, `9.59:1` emerald on Lacquer `#18130F`).
- **Cờ Úp Hidden Red Piece:** `#7F1D1D` crimson body + `#F59E0B` **double dashed** gold rim + `#FDE68A` **`紅`** calligraphy glyph (`8.05:1` glyph, `8.59:1` rim on Lacquer).
- **Cờ Úp Hidden Black Piece:** `#1E293B` slate body + `#94A3B8` **single solid** silver rim + `#E2E8F0` **`黑`** calligraphy glyph (`11.87:1` glyph, `7.19:1` rim on Lacquer).
- **Lacquer Theme Red Piece:** `#991B1B` crimson glyph on `#FFFDF7` ivory center (`8.17:1`).
- **Lacquer Captured Tray Counter:** `#FDE68A` on `#2B0908` (`14.72:1`) in both Dark and Light modes.

---

## Typography, Radii & Motion
- **Typography (3 UI roles + 1 piece calligraphy role):**
  - `--font-piece`: `Iansui`, `STKaiti`, `KaiTi`, `serif` (chess pieces & river calligraphy only).
  - `--font-heading`: `Newsreader` (Vietnamese + Latin subset) for brand titles and modal headings.
  - `--font-sans`: `Be Vietnam Pro` (Vietnamese + Latin subset; `14–16px` body, `>= 12px` labels, `line-height: 1.5`).
  - `--font-mono`: `JetBrains Mono`, `ui-monospace`, `monospace` with `font-variant-numeric: tabular-nums` for clocks, Elo, move notation, and FEN strings.
- **Radius Scale (3 steps):**
  - `8px` (`rounded-lg`): buttons, inputs, tabs, badges.
  - `12px` (`rounded-xl`): cards, modals, drawers, console panels.
  - `9999px` (`rounded-full`): chess piece discs and circular avatars only.
- **Motion (`MOTION 1`):**
  - Standard easing: `cubic-bezier(0.22, 1, 0.36, 1)` (`180ms` modals, `220ms` drawers, `0ms` under `prefers-reduced-motion: reduce`).
  - Only active King-in-Check pulses; all other selection/last-move/capture cues stay crisp and static.
  - Canvas match-result celebration auto-stops at `4.5s` with pause/replay control and is skipped under `prefers-reduced-motion: reduce`.
- **Touch Targets & Responsive Breakpoints:**
  - All chrome buttons, close icons, tabs, and switches enforce `min-h-[44px] min-w-[44px]` with `>= 8px` (`gap-2`) separation.
  - Board cells use a contiguous non-overlapping 9x10 CSS Grid (`11.111% x 10%` native `<button role="gridcell">`).
  - Console docks on `>= 1280px` (`xl:`) and slides over as an accessible drawer on `< 1280px` landscape tablets/laptops to eliminate horizontal overflow across `360px`–`1440px`.

---

## Component & Copy Rules
- **One solid accent per surface (header, each panel or modal):** solid `--accent` fill is reserved for that surface's primary action (e.g. `Bắt đầu ván`, `Tìm trận`, `Đăng nhập`). Picked options, tabs and segmented controls use the selected style: `--bg-surface-active` + `--border-strong` / `--text-accent`.
- **Nested radius:** inner radius = outer radius − padding. A `rounded-lg` (8px) container with `p-1` (4px) holds `rounded-sm` (4px) items; a `rounded-xl` (12px) container with `p-1` holds `rounded-lg` items.
- **Numbers:** `font-mono` only for clocks, move notation, FEN and room codes. Elo, counts and percentages use the sans face with `tabular-nums`.
- **Icons:** `lucide-react` only, `w-4 h-4` on rows and buttons, `w-3.5 h-3.5` inline with `text-xs` labels. Leading icons are `--text-secondary`; accent colour marks state, not decoration. No icons on section labels.
- **Copy:** Vietnamese sentence case (`Chọn chế độ chơi`, not `Chọn Chế Độ Chơi`); proper nouns such as `Cờ Ngửa`, `Cờ Úp`, `Đỏ`, `Đen` keep their capitals. No `UPPERCASE` tracking labels, no trailing colons on form labels, no exclamation marks in toasts, no parentheticals that repeat what the control already shows.
- **Badges:** only for state the user can't otherwise see (e.g. `Xếp hạng` on a room). Never for "selected" — the selected style already says it.
- **Grouping:** separate groups with space (`gap-5`), not rules; keep items inside a group at `gap-2`.
- **Headlines:** `h1`–`h4` use `text-wrap: balance`, paragraphs `text-wrap: pretty`.
- **Loading:** lists show static `.xq-skeleton` rows shaped like the content; buttons keep their label and add a spinner (`Đang đăng nhập…`).
- **Feedback motion:** confirmations (copied, saved) use `.xq-pop`; errors use `.xq-shake`. Both are disabled under `prefers-reduced-motion: reduce`.

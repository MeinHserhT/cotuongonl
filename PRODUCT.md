# PRODUCT.md: Cờ Tướng Online (`cotuongonl`)

## Product Identity
- **Name:** Cờ Tướng Master (`cotuongonl`)
- **Domain:** Real-time Vietnamese Xiangqi (**Cờ Ngửa**) and Jieqi (**Cờ Úp**) web application.
- **Voice & Positioning:** Independent tabletop craft workspace for Vietnamese and global Xiangqi players. Clear, direct Vietnamese UI terminology (`T/B/H`, standard rank tiers `Tập Sự` -> `Kỳ Vương`, zero competitor brand references).

## Surface Mode
- **Primary Mode:** **Operate**: players focus on the 9x10 chessboard, clocks, move notation, captured trays, and match controls with minimal visual distraction.
- **Secondary Surfaces:** Online Lobby (public rooms, ranked matchmaking, friend room codes, verified leaderboard), Profile & Cloud Save Drawer, Rules & Opening Book reference modals, and Auth modal.

## Core Capabilities
1. **Standard Xiangqi (Cờ Ngửa):** Full official rules (Palace bounds, Flying General, Horse hobble, Elephant eye & river bound, Cannon single screen, Stalemate = Loss, Perpetual Check = Loss).
2. **Jieqi (Cờ Úp):** Shuffled 30 face-down pieces, move-from-initial-role reveal, unrestricted revealed Advisors & Elephants, and strict Fog-of-War (only the capturing player sees unflipped captured piece identities).
3. **Play Modes:**
   - **PvE (Đấu với Máy):** 4 bot tiers (`Nhập môn`, `Cơ bản`, `Cao thủ`, `Kiện tướng`) with explicit side choice (`Cầm Đỏ`, `Ngẫu nhiên`, `Cầm Đen`), running in a Web Worker with fair Jieqi search (no hidden-board peeking).
   - **Local PvP (Đấu 2 Người):** Pass-and-play with optional auto-flip and configurable time controls.
   - **Online Realtime:** Stateful WebSocket (`/api/ws`) with HTTP polling fallback (`/api/mp`), token-authenticated reconnect, ranked server-authoritative Elo settlement, spectator mode, and room chat.
4. **Accounts & Persistence:** Firebase Auth (Email/Password, Google, Anonymous Guest) + Cloud Firestore profiles, match history, and compact Cloud Save/Resume for both Standard and Jieqi games.

## Non-Negotiable Quality Bar
- **Accessibility:** Full keyboard playability on the 9x10 board, accessible dialogs (`role="dialog"`, Escape, focus trap, focus return), WCAG 2.x AA contrast (`>= 4.5:1` text, `>= 3.0:1` UI/focus/borders) in both Dark and Light modes, non-color distinction for Cờ Úp hidden pieces, and `prefers-reduced-motion` support.
- **Honest Data:** Never fabricate leaderboard rows, player ratings, or match durations; show real state or clear empty/loading/error states.
- **Security & Fair Play:** Server-authoritative move ownership, FOW redaction, clock ticking during disconnects, and server-side ranked Elo settlement.

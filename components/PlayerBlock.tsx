'use client';

import React from 'react';
import { Clock, Timer, ShieldAlert, Eye, Flame, Loader2 } from 'lucide-react';
import { PIECES, BoardTheme, getRankTier } from '@/lib/xiangqi-types';
import { ReactionBubble } from '@/components/ReactionBubble';
import type { ActiveReactionDisplay } from '@/components/game/useMatchReactions';

export interface PlayerBlockProps {
  isActive: boolean;
  isRed: boolean;
  avatarChar: string;
  title: string;
  badgeLabel: string;
  capturedPieces: string[];
  timer: number;
  timeLimit: number;
  formatSec: (s: number) => string;
  elo?: number;
  theme?: BoardTheme;
  isTimerRunning?: boolean;
  turnTimer?: number;
  moveTimeLimit?: number;
  isCheck?: boolean;
  isAiThinking?: boolean;
  gameMode?: 'pve-red' | 'pve-black' | 'pvp' | 'online';
  otherPlayerName?: string;
  isInspecting?: boolean;
  inspectMoveIndex?: number | null;
  onExitInspect?: () => void;
  opponentDisconnected?: boolean;
  opponentGraceSeconds?: number;
  activeReaction?: ActiveReactionDisplay | null;
  reactionSlot?: 'top' | 'bottom';
  colorMode?: 'dark' | 'light';
  orientation?: 'horizontal' | 'vertical';
  glassSurface?: boolean;
  style?: React.CSSProperties;
  className?: string;
}

export const PlayerBlock = React.memo(function PlayerBlock({
  isActive,
  isRed,
  avatarChar,
  title,
  badgeLabel,
  capturedPieces = [],
  timer,
  timeLimit,
  formatSec,
  elo,
  theme = 'imperial',
  isTimerRunning = true,
  turnTimer,
  moveTimeLimit = 60,
  isCheck = false,
  isAiThinking = false,
  isInspecting = false,
  inspectMoveIndex = null,
  onExitInspect,
  opponentDisconnected = false,
  opponentGraceSeconds = 30,
  activeReaction = null,
  reactionSlot = 'top',
  colorMode = 'dark',
  orientation = 'horizontal',
  style,
  className
}: PlayerBlockProps) {
  const isDark = colorMode !== 'light';
  const isZen = theme === 'zen';
  const hasTurnTimer = typeof turnTimer === 'number';
  const isTurnTimerUrgent = isActive && isTimerRunning && hasTurnTimer && turnTimer <= 15;
  const isMainTimerUrgent = isActive && isTimerRunning && timeLimit > 0 && timer <= 15;
  const isUrgent15s = isTurnTimerUrgent || isMainTimerUrgent;

  const thinkingRemaining = hasTurnTimer ? turnTimer : timer;
  const thinkingTotal = hasTurnTimer ? moveTimeLimit : timeLimit;
  const thinkingRatio =
    thinkingTotal > 0 ? Math.max(0, Math.min(1, thinkingRemaining / thinkingTotal)) : 1;

  const rank = elo ? getRankTier(elo, isDark) : null;
  const isVertical = orientation === 'vertical';

  const containerThemeClass = isUrgent15s
    ? isDark
      ? 'bg-[#2A1010] border-red-500 ring-1 ring-red-500/70 text-[var(--text-primary)]'
      : 'bg-[#FEF2F2] border-red-700 ring-1 ring-red-600/60 text-[var(--text-primary)]'
    : isActive && isCheck
    ? isDark
      ? 'bg-[#261412] border-red-500 text-[var(--text-primary)]'
      : 'bg-[#FEF2F2] border-red-700 text-[var(--text-primary)]'
    : isActive
    ? isRed
      ? isDark
        ? 'bg-[var(--bg-surface)] border-red-500/85 text-[var(--text-primary)]'
        : 'bg-[var(--bg-surface)] border-red-600 text-[var(--text-primary)]'
      : 'bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--text-primary)]'
    : 'bg-[var(--bg-surface)] border-[var(--border-default)] text-[var(--text-secondary)]';

  const panelTransition =
    'transition-[color,background-color,border-color] duration-150 ease-[var(--ease-out-smooth)]';

  if (isVertical) {
    return (
      <div
        className={`xq-side-player-block ${activeReaction ? 'z-[45]' : ''} ${className || ''}`}
      >
        <div
          data-pond-solid="true"
          style={style}
          className={`w-full h-full rounded-xl border flex flex-col justify-between overflow-hidden ${panelTransition} ${containerThemeClass}`}
        >
          <div className="flex flex-col w-full min-w-0 shrink-0">
            {isInspecting && typeof inspectMoveIndex === 'number' && (
              <div className="w-full px-2 py-1.5 border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] flex flex-col items-center gap-1 text-[13px] z-20 shrink-0 text-center">
                <div className="flex items-center gap-1 font-medium">
                  <Eye className="w-3.5 h-3.5 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
                  <span>
                    Nước <strong className="tabular-nums">{inspectMoveIndex + 1}</strong>
                  </span>
                </div>
              {onExitInspect && (
                <button
                  type="button"
                  onClick={onExitInspect}
                  className="w-full min-h-[44px] px-1.5 py-1 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-[13px] ui-ease transition-[color,background-color,transform] duration-150 ease-[var(--ease-out-smooth)] truncate"
                >
                  Hiện tại
                </button>
              )}
            </div>
          )}

          {opponentDisconnected && (
            <div
              role="alert"
              className={`w-full px-2 py-1.5 border-b flex items-center justify-center text-[13px] z-20 shrink-0 text-center ${
                isDark
                  ? 'bg-[#2C1414] border-red-400/50 text-[#FCA5A5]'
                  : 'bg-[#FEF2F2] border-red-300 text-[#991B1B]'
              }`}
            >
              <span className="font-medium flex flex-col items-center gap-0.5 leading-snug">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Mất kết nối (<span className="tabular-nums">{opponentGraceSeconds}s</span>)
                </span>
              </span>
            </div>
          )}

          <div className="w-full px-2 py-2 flex flex-col items-center text-center gap-1.5 min-w-0">
            <div
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center font-bold text-sm sm:text-base border shrink-0 ${panelTransition} ${
                isRed
                  ? 'bg-[#FDF6E9] border-red-700/70 text-[#991B1B]'
                  : 'bg-[#F4F1EA] border-[#36291E] text-[#132226]'
              } ${
                isActive
                  ? isRed
                    ? 'ring-2 ring-red-500/50'
                    : 'ring-2 ring-[var(--border-strong)]'
                  : 'opacity-85'
              }`}
            >
              <span
                aria-hidden="true"
                className="font-piece font-bold leading-none"
                style={{
                  fontFamily:
                    '"Iansui", "STKaiti", "KaiTi", "Kaiti SC", "BiauKai", "DFKai-SB", serif'
                }}
              >
                {avatarChar || (isRed ? '帥' : '將')}
              </span>
            </div>

            <div className="flex flex-col items-center min-w-0 w-full gap-0.5">
              <div
                className="text-[13px] font-semibold truncate leading-snug max-w-full text-[var(--text-primary)]"
                title={title}
              >
                {title}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-0 text-[13px] leading-snug w-full text-[var(--text-secondary)]">
                {badgeLabel && badgeLabel !== title && (
                  <span className="truncate max-w-full">{badgeLabel}</span>
                )}
                {rank && elo ? (
                  <span className="tabular-nums font-semibold text-[var(--text-accent)]">
                    {elo}
                  </span>
                ) : null}
              </div>

              <div className="flex items-center justify-center text-[13px] mt-0.5 w-full">
                {isAiThinking ? (
                  <span
                    role="status"
                    aria-live="polite"
                    className="inline-flex items-center gap-1 font-semibold text-[var(--text-accent)] text-center leading-snug"
                  >
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                    <span className="truncate">Đang tính...</span>
                  </span>
                ) : isActive ? (
                  isCheck ? (
                    <span className="inline-flex items-center gap-1 font-bold text-[var(--text-danger)] text-center leading-snug">
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Chiếu!</span>
                    </span>
                  ) : (
                    <span
                      className={`inline-flex items-center gap-1 font-semibold truncate ${
                        isUrgent15s
                          ? 'text-[var(--text-danger)] font-bold'
                          : isRed
                          ? 'text-[var(--text-danger)]'
                          : 'text-[var(--text-accent)]'
                      }`}
                    >
                      <span>Đến lượt</span>
                    </span>
                  )
                ) : (
                  <span className="truncate text-[var(--text-muted)]">
                    Đợi lượt
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="flex-1 w-full min-h-0 border-t border-[var(--border-default)] bg-[var(--bg-surface-subtle)] px-1.5 py-2 flex flex-col items-center justify-start overflow-hidden">
          {capturedPieces.length > 0 && (
            <div className="w-full px-1 pb-1.5 flex items-center justify-end text-[13px] leading-none shrink-0">
              <span className="tabular-nums font-bold text-[var(--text-accent)]">
                +{capturedPieces.length}
              </span>
            </div>
          )}

          <div className="flex-1 w-full min-h-0 overflow-y-auto overflow-x-hidden scrollbar-none flex flex-wrap items-start justify-center content-start gap-1.5 py-0.5">
            {capturedPieces.length > 0
              ? capturedPieces.map((code, index) => {
                  const piece = PIECES[code];
                  if (!piece) return null;
                  const isRedPiece = piece.color === 'r';
                  const isLatest = index === capturedPieces.length - 1;
                  const isHidden = code === 'r_u' || code === 'b_u';

                  if (isHidden) {
                    return (
                      <div
                        key={`vp-cap-${code}-${index}`}
                        className={`piece-pop-in relative shrink-0 flex items-center justify-center ${isLatest ? 'z-25' : ''}`}
                        title={`Quân úp bí ẩn (${isRedPiece ? 'Đỏ' : 'Đen'})`}
                      >
                        <div
                          className={`w-[23px] h-[23px] sm:w-[25px] sm:h-[25px] rounded-full flex items-center justify-center select-none font-piece font-bold text-[11px] border-[1.5px] ${
                            isLatest ? 'ring-2 ring-[var(--border-focus)]' : ''
                          } ${
                            isRedPiece
                              ? 'bg-[#7F1D1D] text-[#FDE68A] border-[#F59E0B]'
                              : 'bg-[#1E293B] text-[#E2E8F0] border-[#94A3B8]'
                          }`}
                        >
                          <div
                            className={`absolute inset-[1.5px] rounded-full pointer-events-none ${
                              isRedPiece
                                ? 'border border-dashed border-[#F59E0B]'
                                : 'border border-solid border-[#94A3B8]'
                            }`}
                          />
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={`vp-cap-${code}-${index}`}
                      className={`piece-pop-in relative shrink-0 flex items-center justify-center ${isLatest ? 'z-25' : ''}`}
                      title={`${piece.nameVn} (Ăn ở nước #${index + 1})`}
                    >
                      <div
                        className={`w-[23px] h-[23px] sm:w-[25px] sm:h-[25px] rounded-full flex items-center justify-center select-none font-serif font-black text-[11px] sm:text-[12px] border-[1.5px] ${
                          isLatest ? 'ring-2 ring-[var(--border-focus)]' : ''
                        } ${
                          isRedPiece
                            ? isZen
                              ? 'bg-[radial-gradient(circle_at_35%_25%,#ffffff_0%,#fef2f2_65%,#fed7aa_100%)] text-[#991B1B] border-amber-300'
                              : 'bg-[radial-gradient(circle_at_35%_25%,#ffffff_0%,#fef2f2_65%,#fecaca_100%)] text-[#B91C1C] border-red-300'
                            : isZen
                            ? 'bg-[radial-gradient(circle_at_35%_25%,#ffffff_0%,#f1f5f9_65%,#94a3b8_100%)] text-[#0f172a] border-slate-300'
                            : 'bg-[radial-gradient(circle_at_35%_25%,#ffffff_0%,#f8fafc_65%,#cbd5e1_100%)] text-[#0f172a] border-slate-300'
                        }`}
                        style={{
                          textShadow: isRedPiece
                            ? '0 0.5px 1px rgba(255,255,255,0.9), 0 -0.5px 1px rgba(153,27,27,0.4)'
                            : '0 0.5px 1px rgba(255,255,255,0.9), 0 -0.5px 1px rgba(0,0,0,0.5)'
                        }}
                      >
                        <div className="absolute inset-[1.5px] rounded-full border border-slate-300/35 pointer-events-none" />
                        <span
                          aria-hidden="true"
                          className="font-piece font-bold"
                          style={{
                            fontFamily:
                              '"Iansui", "STKaiti", "KaiTi", "Kaiti SC", "BiauKai", "DFKai-SB", serif'
                          }}
                        >
                          {piece.nameCn}
                        </span>
                      </div>
                    </div>
                  );
                })
              : null}
          </div>
        </div>

        <div
          className={`w-full p-1.5 sm:p-2 border-t flex flex-col gap-1.5 tabular-nums shrink-0 ${panelTransition} ${
            isUrgent15s
              ? isDark
                ? 'border-red-500/80 bg-[#2C1414]'
                : 'border-red-400 bg-[#FEE2E2]'
              : 'border-[var(--border-default)] bg-[var(--bg-surface-subtle)]'
          }`}
        >
          <div
            className={`relative w-full rounded-lg border px-1.5 py-1.5 flex flex-col items-center justify-center overflow-hidden ${panelTransition} ${
              isUrgent15s
                ? 'bg-[#B91C1C] border-amber-300 text-white'
                : isActive
                ? isDark
                  ? isRed
                    ? 'bg-[var(--bg-canvas)] border-red-500/80 text-[var(--text-primary)]'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-strong)] text-[var(--text-primary)]'
                  : isRed
                  ? 'bg-[var(--bg-surface)] border-red-600 text-[var(--text-primary)]'
                  : 'bg-[var(--bg-surface)] border-[var(--border-strong)] text-[var(--text-primary)]'
                : 'bg-[var(--bg-surface)] border-[var(--border-default)] text-[var(--text-secondary)]'
            }`}
            title={
              !isTimerRunning
                ? 'Thời gian sẽ bắt đầu tính sau khi đi nước cờ đầu tiên'
                : hasTurnTimer
                ? `Thời gian suy nghĩ nước đi: còn ${turnTimer}s / ${moveTimeLimit}s`
                : 'Thời gian suy nghĩ'
            }
          >
            <div className="flex items-center justify-center gap-1 text-[13px] font-medium leading-none mb-1">
              {isUrgent15s ? (
                <>
                  <Flame className="w-3.5 h-3.5 text-white shrink-0" aria-hidden="true" />
                  <span className="text-white font-bold">≤15s</span>
                </>
              ) : (
                <>
                  <Timer
                    aria-hidden="true"
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive
                        ? isRed
                          ? 'text-[var(--text-danger)]'
                          : 'text-[var(--text-accent)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  />
                  <span className="truncate">{hasTurnTimer ? 'Nước đi' : 'Đồng hồ'}</span>
                </>
              )}
            </div>

            <div
              className={`tabular-nums font-bold leading-none tracking-tight ${
                isUrgent15s
                  ? 'text-lg sm:text-xl text-white'
                  : isActive
                  ? 'text-base sm:text-lg'
                  : 'text-sm sm:text-base'
              }`}
            >
              {hasTurnTimer
                ? `${turnTimer}s`
                : timeLimit > 0
                ? timer <= 15 && isActive && isTimerRunning
                  ? `${timer}s`
                  : formatSec(timer)
                : '∞'}
            </div>

            {isActive && thinkingTotal > 0 && (
              <div
                className={`w-full h-1 rounded-full mt-1.5 overflow-hidden ${
                  isUrgent15s ? 'bg-red-950/70' : 'bg-[var(--bg-surface-active)]'
                }`}
              >
                <div
                  className={`h-full w-full origin-left transition-transform duration-300 ease-[var(--ease-out-smooth)] rounded-full ${
                    isUrgent15s ? 'bg-white' : isRed ? 'bg-red-600' : 'bg-[var(--accent)]'
                  }`}
                  style={{ transform: `scaleX(${thinkingRatio})` }}
                />
              </div>
            )}
          </div>

          {hasTurnTimer && (
            <div
              className={`w-full inline-flex items-center justify-between gap-1 text-[13px] font-semibold px-2 py-1 rounded-lg border ${panelTransition} ${
                isMainTimerUrgent
                  ? 'bg-[#B91C1C] border-amber-300 text-white'
                  : 'bg-[var(--bg-surface)] border-[var(--border-default)] text-[var(--text-secondary)]'
              }`}
              title="Tổng thời gian trận đấu"
            >
              <Clock className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
              <span className="tabular-nums">{timeLimit > 0 ? formatSec(timer) : '∞'}</span>
            </div>
          )}
          </div>
        </div>
        <ReactionBubble
          activeReaction={activeReaction}
          orientation="vertical"
          slot={reactionSlot}
        />
      </div>
    );
  }

  return (
    <div className={`relative w-full ${activeReaction ? 'z-[45]' : ''} ${className || ''}`}>
      <div
        data-pond-solid="true"
        style={style}
        className={`relative w-full rounded-xl border flex flex-col min-h-[52px] overflow-hidden ${panelTransition} ${containerThemeClass}`}
      >
      {isInspecting && typeof inspectMoveIndex === 'number' && (
        <div className="w-full px-3 py-1.5 border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] flex items-center justify-between gap-2 text-[13px] z-20 shrink-0">
          <div className="flex items-center gap-1.5 font-medium min-w-0">
            <Eye className="w-4 h-4 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
            <span className="truncate">
              Đang xem lại nước thứ <strong className="tabular-nums">{inspectMoveIndex + 1}</strong>
            </span>
          </div>
          {onExitInspect && (
            <button
              type="button"
              onClick={onExitInspect}
              className="min-h-[44px] px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-[13px] ui-ease transition-[color,background-color,transform] duration-150 ease-[var(--ease-out-smooth)] whitespace-nowrap shrink-0"
            >
              Về hiện tại
            </button>
          )}
        </div>
      )}

      {opponentDisconnected && (
        <div
          role="alert"
          className={`w-full px-3 py-1.5 border-b flex items-center justify-between text-[13px] z-20 shrink-0 ${
            isDark
              ? 'bg-[#2C1414] border-red-400/50 text-[#FCA5A5]'
              : 'bg-[#FEF2F2] border-red-300 text-[#991B1B]'
          }`}
        >
          <span className="font-medium flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              Đối thủ mất kết nối · Chờ kết nối lại (<span className="tabular-nums">{opponentGraceSeconds}s</span>)
            </span>
          </span>
        </div>
      )}

      <div className="w-full px-2.5 sm:px-3 py-2 flex items-center justify-between gap-2 sm:gap-2.5 min-w-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm border shrink-0 ${panelTransition} ${
              isRed
                ? 'bg-[#FDF6E9] border-red-700/70 text-[#991B1B]'
                : 'bg-[#F4F1EA] border-[#36291E] text-[#132226]'
            } ${
              isActive
                ? isRed
                  ? 'ring-2 ring-red-500/40'
                  : 'ring-2 ring-[var(--border-strong)]'
                : 'opacity-85'
            }`}
          >
            <span
              aria-hidden="true"
              className="font-piece font-bold leading-none"
              style={{
                fontFamily:
                  '"Iansui", "STKaiti", "KaiTi", "Kaiti SC", "BiauKai", "DFKai-SB", serif'
              }}
            >
              {avatarChar || (isRed ? '帥' : '將')}
            </span>
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-baseline gap-1 min-w-0">
              <div
                className="text-[13px] sm:text-sm font-semibold truncate text-[var(--text-primary)]"
                title={title}
              >
                {title}
              </div>

              <div className="flex items-center gap-1 text-[13px] truncate shrink-0 text-[var(--text-secondary)]">
                {badgeLabel && badgeLabel !== title && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{badgeLabel}</span>
                  </>
                )}
                {rank && elo ? (
                  <>
                    <span aria-hidden="true" className="hidden sm:inline">·</span>
                    <span className="hidden sm:inline tabular-nums font-semibold text-[var(--text-accent)]">
                      {elo}
                    </span>
                  </>
                ) : null}
              </div>
            </div>

            <div className="flex items-center gap-1 text-[13px] leading-snug mt-0.5 min-w-0">
              {isAiThinking ? (
                <span
                  role="status"
                  aria-live="polite"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--text-accent)] truncate"
                >
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" aria-hidden="true" />
                  <span>Máy đang tính...</span>
                </span>
              ) : isActive ? (
                isCheck ? (
                  <span className="inline-flex items-center gap-1 font-bold text-[var(--text-danger)] truncate">
                    <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Chiếu tướng!</span>
                  </span>
                ) : isUrgent15s ? (
                  <span className="inline-flex items-center gap-1 font-bold text-[var(--text-danger)] truncate">
                    <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="tabular-nums">Còn {thinkingRemaining}s!</span>
                  </span>
                ) : (
                  <span
                    className={`inline-flex items-center gap-1 font-semibold truncate ${
                      isRed ? 'text-[var(--text-danger)]' : 'text-[var(--text-accent)]'
                    }`}
                  >
                    <span>Đến lượt</span>
                  </span>
                )
              ) : (
                <span className="truncate text-[var(--text-muted)]">
                  Đợi lượt
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="shrink-0 flex items-center gap-1.5 tabular-nums">
          <div
            className={`relative min-w-[80px] sm:min-w-[96px] px-2.5 py-1 rounded-lg border flex flex-col items-center justify-center overflow-hidden shrink-0 ${panelTransition} ${
              isUrgent15s
                ? 'bg-[#B91C1C] border-amber-300 text-white'
                : isActive
                ? isDark
                  ? isRed
                    ? 'bg-[var(--bg-canvas)] border-red-500/80 text-[var(--text-primary)]'
                    : 'bg-[var(--bg-canvas)] border-[var(--border-strong)] text-[var(--text-primary)]'
                  : isRed
                  ? 'bg-[var(--bg-surface-subtle)] border-red-600 text-[var(--text-primary)]'
                  : 'bg-[var(--bg-surface-subtle)] border-[var(--border-strong)] text-[var(--text-primary)]'
                : 'bg-[var(--bg-surface-subtle)] border-[var(--border-default)] text-[var(--text-secondary)]'
            }`}
            title={
              !isTimerRunning
                ? 'Thời gian sẽ bắt đầu tính sau khi đi nước cờ đầu tiên'
                : hasTurnTimer
                ? `Thời gian suy nghĩ nước đi: còn ${turnTimer}s / ${moveTimeLimit}s`
                : 'Thời gian suy nghĩ'
            }
          >
            <div className="flex items-center gap-1 text-[13px] font-medium leading-none mb-0.5">
              {isUrgent15s ? (
                <>
                  <Flame className="w-3 h-3 text-white shrink-0" aria-hidden="true" />
                  <span className="text-white font-bold">≤15s</span>
                </>
              ) : (
                <>
                  <Timer
                    aria-hidden="true"
                    className={`w-3 h-3 shrink-0 ${
                      isActive
                        ? isRed
                          ? 'text-[var(--text-danger)]'
                          : 'text-[var(--text-accent)]'
                        : 'text-[var(--text-muted)]'
                    }`}
                  />
                  <span>{hasTurnTimer ? 'Lượt' : 'Giờ'}</span>
                </>
              )}
            </div>

            <div
              className={`tabular-nums font-bold leading-none tracking-tight ${
                isUrgent15s
                  ? 'text-sm sm:text-base text-white'
                  : 'text-sm sm:text-base'
              }`}
            >
              {hasTurnTimer
                ? `${turnTimer}s`
                : timeLimit > 0
                ? timer <= 15 && isActive && isTimerRunning
                  ? `${timer}s`
                  : formatSec(timer)
                : '∞'}
            </div>

            {isActive && thinkingTotal > 0 && (
              <div
                className={`w-full h-1 rounded-full mt-1 overflow-hidden ${
                  isUrgent15s ? 'bg-red-950/70' : 'bg-[var(--bg-surface-active)]'
                }`}
              >
                <div
                  className={`h-full w-full origin-left transition-transform duration-300 ease-[var(--ease-out-smooth)] rounded-full ${
                    isUrgent15s ? 'bg-white' : isRed ? 'bg-red-600' : 'bg-[var(--accent)]'
                  }`}
                  style={{ transform: `scaleX(${thinkingRatio})` }}
                />
              </div>
            )}
          </div>

          {hasTurnTimer && (
            <div
              className={`inline-flex flex-col items-center justify-center px-2 py-1 rounded-lg border shrink-0 ${panelTransition} ${
                isMainTimerUrgent
                  ? 'bg-[#B91C1C] border-amber-300 text-white'
                  : 'bg-[var(--bg-surface-subtle)] border-[var(--border-default)] text-[var(--text-secondary)]'
              }`}
              title="Tổng thời gian trận đấu"
            >
              <span className="text-[13px] font-medium leading-none mb-0.5">
                Tổng
              </span>
              <div className="inline-flex items-center gap-1 text-[13px] font-bold leading-none tabular-nums">
                <Clock className="w-3 h-3 shrink-0 opacity-80" aria-hidden="true" />
                <span>{timeLimit > 0 ? formatSec(timer) : '∞'}</span>
              </div>
            </div>
          )}
        </div>
      </div>
      </div>
      <ReactionBubble
        activeReaction={activeReaction}
        orientation="horizontal"
        slot={reactionSlot}
      />
    </div>
  );
});

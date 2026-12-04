'use client';

import React from 'react';
import { Clock, Timer, ShieldAlert, Eye, Flame, Loader2 } from 'lucide-react';
import { PIECES, BoardTheme, getRankTier } from '@/lib/xiangqi-types';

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
  colorMode = 'dark',
  orientation = 'horizontal',
  glassSurface = false,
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
  const thinkingPct =
    thinkingTotal > 0 ? Math.max(0, Math.min(100, (thinkingRemaining / thinkingTotal) * 100)) : 100;

  const rank = elo ? getRankTier(elo, isDark) : null;
  const isVertical = orientation === 'vertical';

  const containerThemeClass = glassSurface
    ? isUrgent15s
      ? isDark
        ? 'bg-[#2A1010]/92 border-red-500 ring-1 ring-red-500/70 text-[#EFE6D5] backdrop-blur-md shadow-[0_10px_28px_rgba(0,0,0,0.45)]'
        : 'bg-[#FEF2F2]/92 border-red-700 ring-1 ring-red-600/60 text-[#132226] backdrop-blur-md shadow-[0_10px_24px_rgba(12,48,38,0.16)]'
      : isDark
      ? isActive && isCheck
        ? 'bg-[#261412]/90 border-red-500 text-[#EFE6D5] backdrop-blur-md shadow-[0_10px_28px_rgba(0,0,0,0.45)]'
        : isActive
        ? isRed
          ? 'bg-[#1B1510]/85 border-red-500/85 text-[#EFE6D5] backdrop-blur-md shadow-[0_10px_28px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.06)]'
          : 'bg-[#1B1510]/85 border-[#D97706] text-[#EFE6D5] backdrop-blur-md shadow-[0_10px_28px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.06)]'
        : 'bg-[#1B1510]/78 border-[#4A3A2B]/80 text-[#C9B8A3] backdrop-blur-md shadow-[0_8px_24px_rgba(0,0,0,0.34)]'
      : isActive && isCheck
      ? 'bg-[#FEF2F2]/92 border-red-700 text-[#132226] backdrop-blur-md shadow-[0_10px_24px_rgba(12,48,38,0.16)]'
      : isActive
      ? isRed
        ? 'bg-white/86 border-red-600 text-[#132226] backdrop-blur-md shadow-[0_10px_26px_rgba(12,48,38,0.14),inset_0_1px_0_rgba(255,255,255,0.65)]'
        : 'bg-white/86 border-[#0F766E] text-[#132226] backdrop-blur-md shadow-[0_10px_26px_rgba(12,48,38,0.14),inset_0_1px_0_rgba(255,255,255,0.65)]'
      : 'bg-white/80 border-[#B9D1C9]/85 text-[#4A6368] backdrop-blur-md shadow-[0_8px_22px_rgba(12,48,38,0.12)]'
    : isUrgent15s
    ? isDark
      ? 'bg-[#2A1010] border-red-500 ring-1 ring-red-500/70 text-[#EFE6D5]'
      : 'bg-[#FEF2F2] border-red-700 ring-1 ring-red-600/60 text-[#132226]'
    : isDark
    ? isActive && isCheck
      ? 'bg-[#261412] border-red-500 text-[#EFE6D5]'
      : isActive
      ? isRed
        ? 'bg-[#1F1812] border-red-500/85 text-[#EFE6D5]'
        : 'bg-[#1F1812] border-[#D97706] text-[#EFE6D5]'
      : 'bg-[#1F1812]/90 border-[#36291E] text-[#C9B8A3]'
    : isActive && isCheck
    ? 'bg-[#FEF2F2] border-red-700 text-[#132226]'
    : isActive
    ? isRed
      ? 'bg-[#FFFFFF] border-red-600 text-[#132226] shadow-2xs'
      : 'bg-[#FFFFFF] border-[#0F766E] text-[#132226] shadow-2xs'
    : 'bg-[#FFFFFF]/90 border-[#D5DFDB] text-[#4A6368]';

  if (isVertical) {
    return (
      <div
        data-pond-solid="true"
        style={style}
        className={`xq-side-player-block rounded-xl border flex flex-col justify-between transition-colors duration-150 overflow-hidden ${containerThemeClass} ${className || ''}`}
      >
        <div className="flex flex-col w-full min-w-0 shrink-0">
          {isInspecting && typeof inspectMoveIndex === 'number' && (
            <div className="w-full px-2 py-1 border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] flex flex-col items-center gap-1 text-[11px] z-20 shrink-0 text-center">
              <div className="flex items-center gap-1 font-medium">
                <Eye className="w-3 h-3 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
                <span>
                  Nước <strong className="tabular-nums">{inspectMoveIndex + 1}</strong>
                </span>
              </div>
              {onExitInspect && (
                <button
                  type="button"
                  onClick={onExitInspect}
                  className="w-full min-h-[44px] px-1.5 py-1 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-[11px] transition-colors truncate"
                >
                  Về hiện tại
                </button>
              )}
            </div>
          )}

          {opponentDisconnected && (
            <div
              role="alert"
              className={`w-full px-2 py-1 border-b flex items-center justify-center text-[11px] z-20 shrink-0 text-center ${
                isDark
                  ? 'bg-red-950/85 border-red-500/40 text-red-200'
                  : 'bg-[#FEF2F2] border-red-300 text-[#991B1B]'
              }`}
            >
              <span className="font-medium flex flex-col items-center gap-0.5">
                <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Mất kết nối (<span className="tabular-nums">{opponentGraceSeconds}s</span>)
                </span>
              </span>
            </div>
          )}

          <div className="w-full px-2.5 py-2 flex flex-col items-center text-center gap-1.5 min-w-0">
            <div
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center font-bold text-sm sm:text-base border shrink-0 transition-colors ${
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
              <h3
                className="text-xs font-semibold truncate leading-tight max-w-[108px] text-[var(--text-primary)]"
                title={title}
              >
                {title}
              </h3>

              <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-0 text-[11px] leading-tight w-full text-[var(--text-secondary)]">
                {badgeLabel && badgeLabel !== title && (
                  <span className="truncate max-w-full">{badgeLabel}</span>
                )}
                {rank && elo ? (
                  <span className="tabular-nums font-semibold text-[var(--text-accent)]">
                    {elo} Elo
                  </span>
                ) : null}
              </div>

              <div className="flex items-center justify-center text-[11px] mt-0.5 w-full">
                {isAiThinking ? (
                  <span
                    role="status"
                    aria-live="polite"
                    className="inline-flex items-center gap-1 font-semibold text-[var(--text-accent)] text-center leading-tight"
                  >
                    <Loader2 className="w-3 h-3 animate-spin shrink-0" aria-hidden="true" />
                    <span>Máy đang tính...</span>
                  </span>
                ) : isActive ? (
                  isCheck ? (
                    <span className="inline-flex items-center gap-1 font-bold text-[var(--text-danger)] text-center leading-tight">
                      <ShieldAlert className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>Chiếu tướng!</span>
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

        <div className="flex-1 w-full min-h-0 border-t border-[var(--border-default)] bg-[var(--bg-surface-subtle)]/50 px-1.5 py-2 flex flex-col items-center justify-start overflow-hidden">
          {capturedPieces.length > 0 && (
            <div className="w-full px-1 pb-1.5 flex items-center justify-end text-[11px] leading-none shrink-0">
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
                          className={`w-[23px] h-[23px] sm:w-[25px] sm:h-[25px] rounded-full flex items-center justify-center select-none font-piece font-bold text-[11px] border-[1.5px] shadow-2xs ${
                            isLatest ? 'ring-2 ring-[#F59E0B]' : ''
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
                        className={`w-[23px] h-[23px] sm:w-[25px] sm:h-[25px] rounded-full flex items-center justify-center select-none font-serif font-black text-[10.5px] sm:text-[11.5px] border-[1.5px] shadow-2xs ${
                          isLatest ? 'ring-2 ring-[#F59E0B]' : ''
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
          className={`w-full p-1.5 sm:p-2 border-t flex flex-col gap-1.5 font-mono tabular-nums shrink-0 transition-colors ${
            isUrgent15s
              ? isDark
                ? 'border-red-500/80 bg-red-950/60'
                : 'border-red-400 bg-red-100/80'
              : 'border-[var(--border-default)] bg-[var(--bg-surface-subtle)]'
          }`}
        >
          <div
            className={`relative w-full rounded-lg border px-2 py-1.5 flex flex-col items-center justify-center overflow-hidden transition-colors duration-150 ${
              isUrgent15s
                ? 'bg-[#B91C1C] border-amber-300 text-white'
                : isActive
                ? isDark
                  ? isRed
                    ? 'bg-[#1B120E] border-red-500/80 text-[#EFE6D5]'
                    : 'bg-[#1B140E] border-[#D97706] text-[#EFE6D5]'
                  : isRed
                  ? 'bg-white border-red-600 text-[#132226] shadow-2xs'
                  : 'bg-white border-[#0F766E] text-[#132226] shadow-2xs'
                : 'bg-[var(--bg-surface)]/80 border-[var(--border-default)] text-[var(--text-muted)]'
            }`}
            title={
              !isTimerRunning
                ? 'Thời gian sẽ bắt đầu tính sau khi đi nước cờ đầu tiên'
                : hasTurnTimer
                ? `Thời gian suy nghĩ nước đi: còn ${turnTimer}s / ${moveTimeLimit}s`
                : 'Thời gian suy nghĩ'
            }
          >
            <div className="flex items-center justify-center gap-1 text-[11px] font-sans font-medium leading-none mb-0.5">
              {isUrgent15s ? (
                <>
                  <Flame className="w-3 h-3 text-white shrink-0" aria-hidden="true" />
                  <span className="text-white font-bold">Sắp hết giờ</span>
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
                        : 'opacity-70'
                    }`}
                  />
                  <span>{hasTurnTimer ? 'Nước đi' : 'Suy nghĩ'}</span>
                </>
              )}
            </div>

            <div
              className={`font-mono tabular-nums font-bold leading-none tracking-tight ${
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
                  className={`h-full transition-all duration-300 rounded-full ${
                    isUrgent15s ? 'bg-white' : isRed ? 'bg-red-600' : 'bg-[var(--accent)]'
                  }`}
                  style={{ width: `${thinkingPct}%` }}
                />
              </div>
            )}
          </div>

          {hasTurnTimer && (
            <div
              className={`w-full inline-flex items-center justify-between gap-1 text-[11px] font-semibold px-2 py-0.5 rounded border transition-colors ${
                isMainTimerUrgent
                  ? 'bg-[#B91C1C] border-amber-300 text-white'
                  : 'bg-[var(--bg-surface)] border-[var(--border-default)] text-[var(--text-secondary)]'
              }`}
              title="Tổng thời gian trận đấu"
            >
              <Clock className="w-3 h-3 shrink-0 opacity-75" aria-hidden="true" />
              <span>{timeLimit > 0 ? formatSec(timer) : '∞'}</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      data-pond-solid="true"
      style={style}
      className={`relative w-full rounded-xl border flex flex-col transition-colors duration-150 min-h-[48px] overflow-hidden ${containerThemeClass} ${className || ''}`}
    >
      {isInspecting && typeof inspectMoveIndex === 'number' && (
        <div className="w-full px-3 py-1 border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] flex items-center justify-between text-xs z-20 shrink-0">
          <div className="flex items-center gap-1.5 font-medium">
            <Eye className="w-3.5 h-3.5 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
            <span>
              Đang xem lại nước thứ <strong className="tabular-nums">{inspectMoveIndex + 1}</strong>
            </span>
          </div>
          {onExitInspect && (
            <button
              type="button"
              onClick={onExitInspect}
              className="min-h-[44px] px-3 py-1.5 rounded-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-xs transition-colors whitespace-nowrap"
            >
              Về nước hiện tại
            </button>
          )}
        </div>
      )}

      {opponentDisconnected && (
        <div
          role="alert"
          className={`w-full px-3 py-1 border-b flex items-center justify-between text-xs z-20 shrink-0 ${
            isDark
              ? 'bg-red-950/85 border-red-500/40 text-red-200'
              : 'bg-[#FEF2F2] border-red-300 text-[#991B1B]'
          }`}
        >
          <span className="font-medium text-xs flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              Đối thủ mất kết nối · Chờ kết nối lại (<span className="tabular-nums">{opponentGraceSeconds}s</span>)
            </span>
          </span>
        </div>
      )}

      <div className="w-full px-2.5 sm:px-3 py-1.5 flex items-center justify-between gap-2 sm:gap-2.5 min-w-0">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div
            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center font-bold text-xs sm:text-sm border shrink-0 transition-colors ${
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
            <div className="flex items-baseline gap-1 min-w-0 truncate">
              <h3
                className="text-xs sm:text-sm font-semibold truncate text-[var(--text-primary)]"
                title={title}
              >
                {title}
              </h3>

              <div className="flex items-center gap-1 text-[11px] truncate shrink-0 text-[var(--text-secondary)]">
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

            <div className="flex items-center gap-1 text-[11px] leading-tight mt-0.5 min-w-0">
              {isAiThinking ? (
                <span
                  role="status"
                  aria-live="polite"
                  className="inline-flex items-center gap-1 font-semibold text-[var(--text-accent)] truncate"
                >
                  <Loader2 className="w-3 h-3 animate-spin shrink-0" aria-hidden="true" />
                  <span>Máy đang tính nước...</span>
                </span>
              ) : isActive ? (
                isCheck ? (
                  <span className="inline-flex items-center gap-1 font-bold text-[var(--text-danger)] truncate">
                    <ShieldAlert className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Chiếu tướng!</span>
                  </span>
                ) : isUrgent15s ? (
                  <span className="inline-flex items-center gap-1 font-bold text-[var(--text-danger)] truncate">
                    <Flame className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Còn {thinkingRemaining}s!</span>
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

        <div className="shrink-0 flex items-center gap-1.5 font-mono tabular-nums">
          <div
            className={`relative min-w-[78px] sm:min-w-[92px] px-2.5 py-1 rounded-lg border flex flex-col items-center justify-center overflow-hidden transition-colors duration-150 shrink-0 ${
              isUrgent15s
                ? 'bg-[#B91C1C] border-amber-300 text-white'
                : isActive
                ? isDark
                  ? isRed
                    ? 'bg-[#120E0A] border-red-500/80 text-[#EFE6D5]'
                    : 'bg-[#120E0A] border-[#D97706] text-[#EFE6D5]'
                  : isRed
                  ? 'bg-[#EEF2F0] border-red-600 text-[#132226]'
                  : 'bg-[#EEF2F0] border-[#0F766E] text-[#132226]'
                : 'bg-[var(--bg-surface-subtle)] border-[var(--border-default)] text-[var(--text-muted)]'
            }`}
            title={
              !isTimerRunning
                ? 'Thời gian sẽ bắt đầu tính sau khi đi nước cờ đầu tiên'
                : hasTurnTimer
                ? `Thời gian suy nghĩ nước đi: còn ${turnTimer}s / ${moveTimeLimit}s`
                : 'Thời gian suy nghĩ'
            }
          >
            <div className="flex items-center gap-1 text-[11px] font-sans font-medium leading-none mb-0.5">
              {isUrgent15s ? (
                <>
                  <Flame className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-white shrink-0" aria-hidden="true" />
                  <span className="text-white font-bold">≤15s</span>
                </>
              ) : (
                <>
                  <Timer
                    aria-hidden="true"
                    className={`w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 ${
                      isActive
                        ? isRed
                          ? 'text-[var(--text-danger)]'
                          : 'text-[var(--text-accent)]'
                        : 'opacity-70'
                    }`}
                  />
                  <span>{hasTurnTimer ? 'Nước đi' : 'Suy nghĩ'}</span>
                </>
              )}
            </div>

            <div
              className={`font-mono tabular-nums font-bold leading-none tracking-tight ${
                isUrgent15s
                  ? 'text-sm sm:text-base text-white'
                  : 'text-xs sm:text-sm'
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
                  className={`h-full transition-all duration-300 rounded-full ${
                    isUrgent15s ? 'bg-white' : isRed ? 'bg-red-600' : 'bg-[var(--accent)]'
                  }`}
                  style={{ width: `${thinkingPct}%` }}
                />
              </div>
            )}
          </div>

          {hasTurnTimer && (
            <div
              className={`inline-flex flex-col items-center justify-center px-2 py-1 rounded-lg border transition-colors shrink-0 ${
                isMainTimerUrgent
                  ? 'bg-[#B91C1C] border-amber-300 text-white'
                  : 'bg-[var(--bg-surface-subtle)] border-[var(--border-default)] text-[var(--text-secondary)]'
              }`}
              title="Tổng thời gian trận đấu"
            >
              <span className="text-[11px] font-sans font-medium leading-none mb-0.5">
                Tổng giờ
              </span>
              <div className="inline-flex items-center gap-1 text-xs font-bold leading-none">
                <Clock className="w-2.5 h-2.5 shrink-0 opacity-75" aria-hidden="true" />
                <span>{timeLimit > 0 ? formatSec(timer) : '∞'}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
});




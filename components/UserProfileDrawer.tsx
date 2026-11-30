'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Trophy,
  History,
  Bookmark,
  LogOut,
  LogIn,
  Play,
  Trash2,
  Award,
  Swords,
  TrendingUp,
  RefreshCw,
  Layers,
  AlertCircle
} from 'lucide-react';
import {
  UserProfileData,
  MatchRecordData,
  SavedGameData,
  fetchUserMatches,
  fetchUserSavedGames,
  deleteSavedGame
} from '@/lib/firebase';
import { getRankTier } from '@/lib/xiangqi-types';
import { VariantEloStats } from './ModeVariantSelector';
import { ModalShell } from './ui/ModalShell';

interface UserProfileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfileData | null;
  onSignOut: () => void;
  onResumeGame?: (savedGame: SavedGameData) => void;
  onSaveCurrentGame?: () => void;
  onOpenAuthModal?: () => void;
  statsStandard?: VariantEloStats;
  statsJieqi?: VariantEloStats;
  refreshTrigger?: number;
  colorMode?: 'dark' | 'light';
}

export function UserProfileDrawer({
  isOpen,
  onClose,
  profile,
  onSignOut,
  onResumeGame,
  onSaveCurrentGame,
  onOpenAuthModal,
  statsStandard,
  statsJieqi,
  refreshTrigger = 0,
  colorMode = 'dark'
}: UserProfileDrawerProps) {
  const isDark = colorMode !== 'light';
  const [activeTab, setActiveTab] = useState<'stats' | 'history' | 'saved'>('stats');
  const [statsVariant, setStatsVariant] = useState<'standard' | 'jieqi'>('standard');
  const [matches, setMatches] = useState<MatchRecordData[]>([]);
  const [savedGames, setSavedGames] = useState<SavedGameData[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [savedError, setSavedError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const profileUid = profile?.uid ?? null;

  const loadHistory = useCallback(async () => {
    if (!profileUid) return;
    setLoadingMatches(true);
    setHistoryError(null);
    try {
      const data = await fetchUserMatches(profileUid, 25);
      setMatches(data);
    } catch {
      setHistoryError('Không thể tải lịch sử trận đấu. Vui lòng thử lại.');
    } finally {
      setLoadingMatches(false);
    }
  }, [profileUid]);

  const loadSaved = useCallback(async () => {
    if (!profileUid) return;
    setLoadingSaved(true);
    setSavedError(null);
    try {
      const data = await fetchUserSavedGames(profileUid);
      setSavedGames(data);
    } catch {
      setSavedError('Không thể tải danh sách ván cờ đã lưu. Vui lòng thử lại.');
    } finally {
      setLoadingSaved(false);
    }
  }, [profileUid]);

  useEffect(() => {
    if (!isOpen || !profileUid) return;
    let ignore = false;

    queueMicrotask(() => {
      if (ignore) return;
      setLoadingMatches(true);
      setHistoryError(null);
      setLoadingSaved(true);
      setSavedError(null);

      fetchUserMatches(profileUid, 25)
        .then((data) => {
          if (!ignore) setMatches(data);
        })
        .catch(() => {
          if (!ignore) setHistoryError('Không thể tải lịch sử trận đấu. Vui lòng thử lại.');
        })
        .finally(() => {
          if (!ignore) setLoadingMatches(false);
        });

      fetchUserSavedGames(profileUid)
        .then((data) => {
          if (!ignore) setSavedGames(data);
        })
        .catch(() => {
          if (!ignore) setSavedError('Không thể tải danh sách ván cờ đã lưu. Vui lòng thử lại.');
        })
        .finally(() => {
          if (!ignore) setLoadingSaved(false);
        });
    });

    return () => {
      ignore = true;
    };
  }, [isOpen, profileUid, refreshTrigger]);

  const handleDeleteSaved = async (id: string) => {
    if (!profile?.uid) return;
    setDeleteError(null);
    try {
      await deleteSavedGame(profile.uid, id);
      setSavedGames(prev => prev.filter(g => g.id !== id));
    } catch {
      setDeleteError('Không thể xóa ván cờ đã lưu. Vui lòng thử lại.');
    }
  };

  const eloStd = profile ? (profile.eloStandard ?? profile.elo ?? 1200) : (statsStandard?.elo ?? 1200);
  const eloJq = profile ? (profile.eloJieqi ?? 1200) : (statsJieqi?.elo ?? 1200);
  const rankStd = getRankTier(eloStd, isDark);
  const rankJq = getRankTier(eloJq, isDark);

  const currentVariantRank = statsVariant === 'jieqi' ? rankJq : rankStd;
  const currentVariantElo = statsVariant === 'jieqi' ? eloJq : eloStd;

  const currentVariantGames = profile
    ? statsVariant === 'jieqi'
      ? (profile.gamesPlayedJieqi ?? 0)
      : (profile.gamesPlayedStandard ?? profile.gamesPlayed ?? 0)
    : statsVariant === 'jieqi'
    ? (statsJieqi?.games ?? 0)
    : (statsStandard?.games ?? 0);

  const currentVariantWins = profile
    ? statsVariant === 'jieqi'
      ? (profile.winsJieqi ?? 0)
      : (profile.winsStandard ?? profile.wins ?? 0)
    : statsVariant === 'jieqi'
    ? (statsJieqi?.wins ?? 0)
    : (statsStandard?.wins ?? 0);

  const currentVariantLosses = profile
    ? statsVariant === 'jieqi'
      ? (profile.lossesJieqi ?? 0)
      : (profile.lossesStandard ?? profile.losses ?? 0)
    : statsVariant === 'jieqi'
    ? (statsJieqi?.losses ?? 0)
    : (statsStandard?.losses ?? 0);

  const currentVariantDraws = profile
    ? statsVariant === 'jieqi'
      ? (profile.drawsJieqi ?? 0)
      : (profile.drawsStandard ?? profile.draws ?? 0)
    : statsVariant === 'jieqi'
    ? (statsJieqi?.draws ?? 0)
    : (statsStandard?.draws ?? 0);

  const currentVariantWinRate = profile
    ? statsVariant === 'jieqi'
      ? (profile.winRateJieqi ?? (currentVariantGames > 0 ? Math.round((currentVariantWins / currentVariantGames) * 100) : 0))
      : (profile.winRateStandard ?? profile.winRate ?? (currentVariantGames > 0 ? Math.round((currentVariantWins / currentVariantGames) * 100) : 0))
    : currentVariantGames > 0
    ? Math.round((currentVariantWins / currentVariantGames) * 100)
    : 0;

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      variant="drawer"
      size="md"
      titleId="profile-drawer-title"
      panelClassName="bg-[var(--bg-surface)] border-l border-[var(--border-default)] text-[var(--text-primary)] shadow-2xl flex flex-col"
    >
      <div className="p-4 sm:p-5 border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] flex items-center justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-full bg-[var(--accent)] flex items-center justify-center font-piece text-2xl text-[var(--text-inverse)] shadow-md shrink-0">
            {profile?.displayName?.charAt(0)?.toUpperCase() || '帥'}
          </div>
          <div className="min-w-0">
            <h2
              id="profile-drawer-title"
              className="font-extrabold text-base truncate text-[var(--text-primary)]"
            >
              {profile ? profile.displayName || 'Kỳ thủ' : 'Hồ Sơ Kỳ Thủ (Khách)'}
            </h2>
            <div className="flex items-center gap-2 mt-1 text-xs font-mono">
              <span className="font-semibold text-[var(--text-accent)]">
                Ngửa {eloStd}
              </span>
              <span className="text-[var(--text-muted)]">·</span>
              <span className="font-semibold text-[var(--text-primary)]">
                Úp {eloJq}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hồ sơ kỳ thủ"
          className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-colors"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>
      </div>

      {profile && (
        <div
          role="tablist"
          aria-label="Các mục trong hồ sơ kỳ thủ"
          className="flex border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] px-3 pt-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'stats'}
            onClick={() => setActiveTab('stats')}
            className={`flex-1 pb-2.5 text-xs font-bold transition-all border-b-2 flex items-center justify-center gap-1.5 ${
              activeTab === 'stats'
                ? 'border-[var(--border-strong)] text-[var(--text-accent)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Thống kê</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'history'}
            onClick={() => setActiveTab('history')}
            className={`flex-1 pb-2.5 text-xs font-bold transition-all border-b-2 flex items-center justify-center gap-1.5 ${
              activeTab === 'history'
                ? 'border-[var(--border-strong)] text-[var(--text-accent)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <History className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Lịch sử ({matches.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'saved'}
            onClick={() => setActiveTab('saved')}
            className={`flex-1 pb-2.5 text-xs font-bold transition-all border-b-2 flex items-center justify-center gap-1.5 ${
              activeTab === 'saved'
                ? 'border-[var(--border-strong)] text-[var(--text-accent)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Đã lưu ({savedGames.length})</span>
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {(!profile || activeTab === 'stats') && (
          <div className="space-y-5">
            {!profile && (
              <div className="p-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] space-y-3">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    Đang xem thống kê cục bộ
                  </p>
                  <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                    Đăng nhập để đồng bộ điểm Elo Xếp Hạng, lưu lịch sử trận đấu và lưu ván cờ lên đám mây.
                  </p>
                </div>
                {onOpenAuthModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAuthModal();
                    }}
                    className="w-full py-2.5 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] text-xs font-bold flex items-center justify-center gap-2 transition-colors"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>Đăng nhập để đồng bộ</span>
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={statsVariant === 'standard'}
                onClick={() => setStatsVariant('standard')}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  statsVariant === 'standard'
                    ? 'border-[var(--border-strong)] bg-[var(--bg-surface-subtle)]'
                    : 'border-[var(--border-interactive)] bg-transparent hover:bg-[var(--bg-surface-active)]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-xs font-bold flex items-center gap-1.5 ${
                    statsVariant === 'standard' ? 'text-[var(--text-accent)]' : 'text-[var(--text-secondary)]'
                  }`}>
                    <Swords className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Cờ Ngửa</span>
                  </span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-bold font-mono tabular-nums leading-none text-[var(--text-primary)]">
                    {eloStd}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">Elo</span>
                </div>
                <span className="text-xs font-medium mt-1 block truncate text-[var(--text-secondary)]">
                  {rankStd.tier}
                </span>
              </button>

              <button
                type="button"
                aria-pressed={statsVariant === 'jieqi'}
                onClick={() => setStatsVariant('jieqi')}
                className={`p-3 rounded-xl border text-left transition-colors ${
                  statsVariant === 'jieqi'
                    ? 'border-[var(--border-strong)] bg-[var(--bg-surface-subtle)]'
                    : 'border-[var(--border-interactive)] bg-transparent hover:bg-[var(--bg-surface-active)]'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className={`text-xs font-bold flex items-center gap-1.5 ${
                    statsVariant === 'jieqi' ? 'text-[var(--text-accent)]' : 'text-[var(--text-secondary)]'
                  }`}>
                    <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Cờ Úp</span>
                  </span>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-bold font-mono tabular-nums leading-none text-[var(--text-primary)]">
                    {eloJq}
                  </span>
                  <span className="text-xs text-[var(--text-muted)]">Elo</span>
                </div>
                <span className="text-xs font-medium mt-1 block truncate text-[var(--text-secondary)]">
                  {rankJq.tier}
                </span>
              </button>
            </div>

            <div className="p-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)]">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[var(--text-secondary)]">
                  {statsVariant === 'jieqi' ? 'Hạng Cờ Úp' : 'Hạng Cờ Ngửa'}
                </span>
                <span className="text-xs font-semibold flex items-center gap-1 text-[var(--text-accent)]">
                  <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{currentVariantRank.tier}</span>
                </span>
              </div>
              <div className="flex items-baseline justify-between">
                <div>
                  <span className="text-3xl font-bold font-mono tabular-nums text-[var(--text-primary)]">
                    {currentVariantElo}
                  </span>
                  <span className="text-xs ml-1.5 text-[var(--text-muted)]">Elo</span>
                </div>
                <span className="text-xs font-mono tabular-nums text-[var(--text-secondary)]">
                  Mốc tiếp: {currentVariantRank.nextThreshold}
                </span>
              </div>

              <div className="mt-3">
                <div className="h-1.5 rounded-full overflow-hidden bg-[var(--bg-surface-active)]">
                  <div
                    className="h-full transition-all duration-500 rounded-full bg-[var(--accent)]"
                    style={{ width: `${currentVariantRank.progressPercent}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 divide-x divide-[var(--border-default)] border-y border-[var(--border-default)] py-3 text-center">
              <div>
                <p className="text-lg font-bold font-mono tabular-nums text-[var(--text-primary)]">{currentVariantGames}</p>
                <p className="text-xs mt-0.5 text-[var(--text-muted)]">Trận</p>
              </div>
              <div>
                <p className="text-lg font-bold font-mono tabular-nums text-[var(--text-accent)]">{currentVariantWins}</p>
                <p className="text-xs mt-0.5 text-[var(--text-muted)]">Thắng</p>
              </div>
              <div>
                <p className="text-lg font-bold font-mono tabular-nums text-[var(--text-primary)]">{currentVariantLosses}</p>
                <p className="text-xs mt-0.5 text-[var(--text-muted)]">Thua</p>
              </div>
              <div>
                <p className="text-lg font-bold font-mono tabular-nums text-[var(--text-secondary)]">{currentVariantDraws}</p>
                <p className="text-xs mt-0.5 text-[var(--text-muted)]">Hòa</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[var(--text-secondary)]">
                  Tỷ lệ thắng ({statsVariant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa'})
                </span>
                <span className="font-bold font-mono tabular-nums text-[var(--text-primary)]">{currentVariantWinRate}%</span>
              </div>
              <div className="h-1.5 rounded-full overflow-hidden bg-[var(--bg-surface-active)]">
                <div
                  className="h-full transition-all duration-500 bg-[var(--accent)]"
                  style={{ width: `${Math.min(100, Math.max(0, currentVariantWinRate))}%` }}
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-[var(--bg-surface-active)] text-[var(--text-accent)]">
                <Award className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="text-xs">
                <p className="font-bold text-[var(--text-primary)]">Điểm Elo tính riêng biệt</p>
                <p className="text-xs text-[var(--text-secondary)]">Cờ Ngửa và Cờ Úp ghi nhận điểm số độc lập</p>
              </div>
            </div>
          </div>
        )}

        {profile && activeTab === 'history' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between pb-1">
              <span className="text-xs text-[var(--text-secondary)] font-semibold">Các trận đấu gần đây:</span>
              <button
                type="button"
                onClick={loadHistory}
                disabled={loadingMatches}
                className="text-xs text-[var(--text-accent)] hover:underline font-semibold flex items-center gap-1"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingMatches ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>Làm mới</span>
              </button>
            </div>

            {historyError && (
              <div
                role="alert"
                className="p-3 rounded-xl border border-red-500/60 bg-red-950/85 text-red-100 text-xs flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-300" aria-hidden="true" />
                  <span>{historyError}</span>
                </div>
                <button
                  type="button"
                  onClick={loadHistory}
                  className="px-2.5 py-1 rounded-lg bg-[#D97706] hover:bg-[#F59E0B] text-[#120E0A] font-bold text-xs shrink-0"
                >
                  Thử lại
                </button>
              </div>
            )}

            {loadingMatches ? (
              <div className="py-12 text-center text-[var(--text-muted)] text-xs" role="status" aria-live="polite">
                <div className="w-6 h-6 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                <span>Đang tải lịch sử ván cờ...</span>
              </div>
            ) : matches.length === 0 ? (
              <div className="py-12 text-center text-[var(--text-secondary)] text-xs space-y-2">
                <Swords className="w-8 h-8 text-[var(--text-muted)] mx-auto" aria-hidden="true" />
                <p className="font-semibold">Chưa có ván đấu nào được ghi lại.</p>
                <p className="text-xs text-[var(--text-muted)]">Hãy thi đấu với máy hoặc đấu online để lưu thành tích.</p>
              </div>
            ) : (
              matches.map((m) => {
                const isWin = m.result === 'win';
                const isLoss = m.result === 'loss';
                const dateStr = new Date(m.date).toLocaleDateString('vi-VN', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit'
                });

                return (
                  <div
                    key={m.id}
                    className={`p-3 rounded-xl border flex items-center justify-between gap-2.5 transition-all ${
                      isDark
                        ? isWin
                          ? 'bg-emerald-950/30 border-emerald-500/40'
                          : isLoss
                          ? 'bg-red-950/30 border-red-500/40'
                          : 'bg-amber-950/30 border-amber-500/40'
                        : isWin
                        ? 'bg-emerald-50 border-emerald-300 shadow-xs'
                        : isLoss
                        ? 'bg-red-50 border-red-300 shadow-xs'
                        : 'bg-amber-50 border-amber-300 shadow-xs'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                          isWin
                            ? 'bg-emerald-600 text-white'
                            : isLoss
                            ? 'bg-red-700 text-white'
                            : 'bg-[#D97706] text-[#120E0A]'
                        }`}
                      >
                        {isWin ? 'T' : isLoss ? 'B' : 'H'}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate text-[var(--text-primary)]">
                          vs {m.opponentName}
                        </p>
                        <div className="flex items-center gap-2 text-xs mt-0.5 text-[var(--text-muted)]">
                          <span>{m.opponentType === 'ai' ? 'Đấu Máy' : m.opponentType === 'online' ? 'Online' : 'Bạn bè'}</span>
                          <span>·</span>
                          <span>{m.movesCount} nước</span>
                          <span>·</span>
                          <span>{dateStr}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <span
                        className={`text-xs font-bold font-mono tabular-nums ${
                          m.eloChange > 0
                            ? 'text-[var(--text-success)]'
                            : m.eloChange < 0
                            ? 'text-[var(--text-danger)]'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {m.eloChange > 0 ? `+${m.eloChange}` : m.eloChange}
                      </span>
                      <p className="text-xs font-mono tabular-nums text-[var(--text-muted)]">Elo: {m.finalElo}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {profile && activeTab === 'saved' && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between pb-1">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">Các ván cờ đã lưu:</span>
              <div className="flex items-center gap-2">
                {onSaveCurrentGame && (
                  <button
                    type="button"
                    onClick={() => onSaveCurrentGame()}
                    className="text-xs px-2.5 py-1 rounded-lg flex items-center gap-1 transition-colors border border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-semibold"
                    title="Lưu lại thế cờ ván hiện tại"
                  >
                    <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Lưu ván hiện tại</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={loadSaved}
                  disabled={loadingSaved}
                  className="text-xs flex items-center gap-1 text-[var(--text-accent)] hover:underline font-semibold"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loadingSaved ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>Làm mới</span>
                </button>
              </div>
            </div>

            {(savedError || deleteError) && (
              <div
                role="alert"
                className="p-3 rounded-xl border border-red-500/60 bg-red-950/85 text-red-100 text-xs flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-300" aria-hidden="true" />
                  <span>{savedError || deleteError}</span>
                </div>
                {savedError && (
                  <button
                    type="button"
                    onClick={loadSaved}
                    className="px-2.5 py-1 rounded-lg bg-[#D97706] hover:bg-[#F59E0B] text-[#120E0A] font-bold text-xs shrink-0"
                  >
                    Thử lại
                  </button>
                )}
              </div>
            )}

            {loadingSaved ? (
              <div className="py-12 text-center text-xs text-[var(--text-muted)]" role="status" aria-live="polite">
                <div className="w-6 h-6 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                <span>Đang tải danh sách ván cờ...</span>
              </div>
            ) : savedGames.length === 0 ? (
              <div className="py-12 text-center text-xs space-y-2 text-[var(--text-secondary)]">
                <Bookmark className="w-8 h-8 mx-auto text-[var(--text-muted)]" aria-hidden="true" />
                <p className="font-semibold">Chưa có ván cờ nào được lưu.</p>
                <p className="text-xs text-[var(--text-muted)]">
                  Trong khi chơi, bạn có thể bấm &quot;Lưu ván cờ&quot; để tiếp tục sau.
                </p>
              </div>
            ) : (
              savedGames.map((game) => {
                const dateStr = new Date(game.updatedAt).toLocaleDateString('vi-VN', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit'
                });

                return (
                  <div
                    key={game.id}
                    className="p-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-elevated)] hover:border-[var(--border-strong)] transition-all flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold truncate text-[var(--text-primary)]">{game.name}</p>
                      <div className="flex items-center gap-2 text-xs mt-0.5 text-[var(--text-muted)]">
                        <span>Lượt: Bên {game.turn === 'r' ? 'Đỏ' : 'Đen'}</span>
                        <span>·</span>
                        <span>{dateStr}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {onResumeGame && (
                        <button
                          type="button"
                          onClick={() => {
                            onResumeGame(game);
                            onClose();
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] text-xs font-bold flex items-center gap-1 transition-all shadow-xs"
                          title="Tiếp tục chơi ván này"
                        >
                          <Play className="w-3 h-3 fill-current" aria-hidden="true" />
                          <span>Tiếp tục</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteSaved(game.id)}
                        aria-label={`Xóa ván cờ ${game.name}`}
                        className="p-2 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-danger)] hover:bg-[var(--bg-surface-active)] transition-colors"
                        title="Xóa ván cờ"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {profile && (
        <div className="p-4 border-t border-[var(--border-default)] bg-[var(--bg-surface-subtle)] flex items-center justify-between">
          <span className="text-xs text-[var(--text-secondary)] font-medium truncate pr-2">
            {profile.isAnonymous ? 'Tài khoản Khách' : profile.email || 'Kỳ thủ'}
          </span>
          <button
            type="button"
            onClick={() => {
              onSignOut();
              onClose();
            }}
            className={`px-3 py-2 rounded-lg border text-xs font-bold flex items-center gap-1.5 transition-all shrink-0 ${
              isDark
                ? 'border-red-500/60 bg-red-950/60 hover:bg-red-900/70 text-red-200'
                : 'border-red-300 bg-red-50 hover:bg-red-100 text-[#991B1B] shadow-xs'
            }`}
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Đăng Xuất</span>
          </button>
        </div>
      )}
    </ModalShell>
  );
}


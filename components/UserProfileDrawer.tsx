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
  AlertCircle,
  Users
} from 'lucide-react';
import {
  UserProfileData,
  MatchRecordData,
  SavedGameData,
  fetchUserMatches,
  fetchUserSavedGames,
  deleteSavedGame
} from '@/lib/firebase';
import { getRankTier, type GameVariant } from '@/lib/xiangqi-types';
import type { FriendOnlineStatus } from '@/lib/multiplayer-types';
import { VariantEloStats } from './ModeVariantSelector';
import { VariantEloTabs } from './VariantEloTabs';
import { ModalShell } from './ui/ModalShell';
import { FriendsDrawerTab } from './FriendsDrawerTab';

export interface UserProfileDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfileData | null;
  onSignOut: () => void;
  onDeleteAccount?: () => Promise<'full' | 'client' | 'local'>;
  onResumeGame?: (savedGame: SavedGameData) => void;
  onSaveCurrentGame?: () => void;
  onOpenAuthModal?: () => void;
  statsStandard?: VariantEloStats;
  statsJieqi?: VariantEloStats;
  refreshTrigger?: number;
  colorMode?: 'dark' | 'light';
  friendStatuses?: Record<string, FriendOnlineStatus>;
  challengeNotice?: string | null;
  onQueryFriendsPresence?: (uids: string[]) => void;
  onSendChallenge?: (targetUid: string, variant: GameVariant) => void;
  onClearChallengeNotice?: () => void;
}

const EMPTY_FRIEND_STATUSES: Record<string, FriendOnlineStatus> = {};
const NOOP_QUERY_PRESENCE = () => {};
const NOOP_SEND_CHALLENGE = () => {};
const NOOP_CLEAR_NOTICE = () => {};

export function UserProfileDrawer({
  isOpen,
  onClose,
  profile,
  onSignOut,
  onDeleteAccount,
  onResumeGame,
  onSaveCurrentGame,
  onOpenAuthModal,
  statsStandard,
  statsJieqi,
  refreshTrigger = 0,
  colorMode = 'dark',
  friendStatuses = EMPTY_FRIEND_STATUSES,
  challengeNotice = null,
  onQueryFriendsPresence = NOOP_QUERY_PRESENCE,
  onSendChallenge = NOOP_SEND_CHALLENGE,
  onClearChallengeNotice = NOOP_CLEAR_NOTICE
}: UserProfileDrawerProps) {
  const isDark = colorMode !== 'light';
  const [activeTab, setActiveTab] = useState<'stats' | 'history' | 'saved' | 'friends'>('stats');
  const [statsVariant, setStatsVariant] = useState<'standard' | 'jieqi'>('standard');
  const [matches, setMatches] = useState<MatchRecordData[]>([]);
  const [savedGames, setSavedGames] = useState<SavedGameData[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [savedError, setSavedError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteAccountError, setDeleteAccountError] = useState<string | null>(null);

  const profileUid = profile?.uid ?? null;

  const loadHistory = useCallback(async () => {
    if (!profileUid) return;
    setLoadingMatches(true);
    setHistoryError(null);
    try {
      const data = await fetchUserMatches(profileUid, 25);
      setMatches(data);
    } catch {
      setHistoryError('Không thể tải lịch sử trận đấu. Vui lòng kiểm tra kết nối và thử lại.');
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
      setSavedError('Không thể tải danh sách ván cờ đã lưu. Vui lòng kiểm tra kết nối và thử lại.');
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
          if (!ignore) setHistoryError('Không thể tải lịch sử trận đấu. Vui lòng kiểm tra kết nối và thử lại.');
        })
        .finally(() => {
          if (!ignore) setLoadingMatches(false);
        });

      fetchUserSavedGames(profileUid)
        .then((data) => {
          if (!ignore) setSavedGames(data);
        })
        .catch(() => {
          if (!ignore) setSavedError('Không thể tải danh sách ván cờ đã lưu. Vui lòng kiểm tra kết nối và thử lại.');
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
  const rankProgress = Math.min(100, Math.max(0, currentVariantRank.progressPercent));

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
  const winRateProgress = Math.min(100, Math.max(0, currentVariantWinRate));

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      variant="drawer"
      size="md"
      titleId="profile-drawer-title"
      panelClassName="bg-[var(--bg-surface)] border-l border-[var(--border-default)] text-[var(--text-primary)] shadow-[var(--shadow-surface)] flex flex-col"
    >
      <div className="p-4 sm:p-5 border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-full bg-[var(--accent)] flex items-center justify-center font-piece text-2xl text-[var(--text-inverse)] shrink-0">
            {profile?.displayName?.charAt(0)?.toUpperCase() || '帥'}
          </div>
          <div className="min-w-0">
            <h2
              id="profile-drawer-title"
              className="font-heading font-bold text-base sm:text-lg truncate text-[var(--text-primary)]"
            >
              {profile ? profile.displayName || 'Kỳ thủ' : 'Hồ sơ kỳ thủ (Khách)'}
            </h2>
            <div className="flex items-center gap-2 mt-0.5 text-[13px] tabular-nums">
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
          className="ui-ease min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {profile && (
        <div
          role="tablist"
          aria-label="Các mục trong hồ sơ kỳ thủ"
          className="flex overflow-x-auto border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] px-2 pt-1 shrink-0"
          onKeyDown={(e) => {
            const order: Array<'stats' | 'history' | 'saved' | 'friends'> = [
              'stats',
              'history',
              'saved',
              'friends'
            ];
            const idx = order.indexOf(activeTab);
            let nextIdx = idx;
            if (e.key === 'ArrowRight') nextIdx = (idx + 1) % order.length;
            else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + order.length) % order.length;
            else if (e.key === 'Home') nextIdx = 0;
            else if (e.key === 'End') nextIdx = order.length - 1;
            else return;
            e.preventDefault();
            e.stopPropagation();
            const nextTab = order[nextIdx];
            setActiveTab(nextTab);
            document.getElementById(`profile-tab-${nextTab}`)?.focus();
          }}
        >
          <button
            type="button"
            role="tab"
            id="profile-tab-stats"
            aria-selected={activeTab === 'stats'}
            aria-controls="profile-tabpanel"
            tabIndex={activeTab === 'stats' ? 0 : -1}
            onClick={() => setActiveTab('stats')}
            className={`ui-ease flex-1 min-h-[44px] py-2 px-2 text-[13px] font-semibold transition-[color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] border-b-2 flex items-center justify-center gap-1 whitespace-nowrap shrink-0 ${
              activeTab === 'stats'
                ? 'border-[var(--border-strong)] text-[var(--text-accent)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Trophy className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Thống kê</span>
          </button>
          <button
            type="button"
            role="tab"
            id="profile-tab-history"
            aria-selected={activeTab === 'history'}
            aria-controls="profile-tabpanel"
            tabIndex={activeTab === 'history' ? 0 : -1}
            onClick={() => setActiveTab('history')}
            className={`ui-ease flex-1 min-h-[44px] py-2 px-2 text-[13px] font-semibold transition-[color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] border-b-2 flex items-center justify-center gap-1 whitespace-nowrap shrink-0 tabular-nums ${
              activeTab === 'history'
                ? 'border-[var(--border-strong)] text-[var(--text-accent)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <History className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Lịch sử ({matches.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            id="profile-tab-saved"
            aria-selected={activeTab === 'saved'}
            aria-controls="profile-tabpanel"
            tabIndex={activeTab === 'saved' ? 0 : -1}
            onClick={() => setActiveTab('saved')}
            className={`ui-ease flex-1 min-h-[44px] py-2 px-2 text-[13px] font-semibold transition-[color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] border-b-2 flex items-center justify-center gap-1 whitespace-nowrap shrink-0 tabular-nums ${
              activeTab === 'saved'
                ? 'border-[var(--border-strong)] text-[var(--text-accent)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Bookmark className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Đã lưu ({savedGames.length})</span>
          </button>
          <button
            type="button"
            role="tab"
            id="profile-tab-friends"
            aria-selected={activeTab === 'friends'}
            aria-controls="profile-tabpanel"
            tabIndex={activeTab === 'friends' ? 0 : -1}
            onClick={() => setActiveTab('friends')}
            className={`ui-ease flex-1 min-h-[44px] py-2 px-2 text-[13px] font-semibold transition-[color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] border-b-2 flex items-center justify-center gap-1 whitespace-nowrap shrink-0 ${
              activeTab === 'friends'
                ? 'border-[var(--border-strong)] text-[var(--text-accent)]'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Bạn bè</span>
          </button>
        </div>
      )}

      <div
        id="profile-tabpanel"
        role={profile ? 'tabpanel' : undefined}
        aria-labelledby={profile ? `profile-tab-${activeTab}` : undefined}
        className="flex-1 overflow-y-auto overscroll-contain p-4 space-y-5"
      >
        {(!profile || activeTab === 'stats') && (
          <div className="space-y-5">
            {!profile && (
              <div className="p-4 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] space-y-3">
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[var(--text-primary)]">
                    Đang xem thống kê cục bộ
                  </p>
                  <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                    Đăng nhập để đồng bộ điểm Elo xếp hạng, lưu lịch sử trận đấu và lưu ván cờ lên đám mây.
                  </p>
                </div>
                {onOpenAuthModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAuthModal();
                    }}
                    className="ui-ease w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] text-sm font-bold flex items-center justify-center gap-2 transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>Đăng nhập để đồng bộ</span>
                  </button>
                )}
              </div>
            )}

            <VariantEloTabs
              selectedVariant={statsVariant}
              onSelect={setStatsVariant}
              eloStandard={eloStd}
              eloJieqi={eloJq}
              isDark={isDark}
              displayMode="compact"
            />

            <div className="p-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)]">
              <div className="flex items-center justify-between mb-2 gap-2">
                <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
                  {statsVariant === 'jieqi' ? 'Hạng Cờ Úp' : 'Hạng Cờ Ngửa'}
                </span>
                <span className="text-[13px] font-semibold flex items-center gap-1 text-[var(--text-accent)]">
                  <TrendingUp className="w-4 h-4" aria-hidden="true" />
                  <span>{currentVariantRank.tier}</span>
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <span className="text-3xl font-bold tabular-nums text-[var(--text-primary)]">
                    {currentVariantElo}
                  </span>
                  <span className="text-[13px] ml-1.5 text-[var(--text-muted)]">Elo</span>
                </div>
                <span className="text-[13px] tabular-nums text-[var(--text-secondary)]">
                  Mốc tiếp: {currentVariantRank.nextThreshold}
                </span>
              </div>

              <div className="mt-3">
                <div
                  role="progressbar"
                  aria-valuenow={rankProgress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Tiến độ lên hạng tiếp theo"
                  className="h-1.5 rounded-full overflow-hidden bg-[var(--bg-surface-active)]"
                >
                  <div
                    className="h-full w-full origin-left ui-ease transition-[transform] duration-[var(--dur-slow)] ease-[var(--ease-out-smooth)] rounded-full bg-[var(--accent)]"
                    style={{ transform: `scaleX(${rankProgress / 100})` }}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 divide-x divide-[var(--border-default)] border-y border-[var(--border-default)] py-3 text-center">
              <div>
                <p className="text-lg font-bold tabular-nums text-[var(--text-primary)]">{currentVariantGames}</p>
                <p className="text-[13px] mt-0.5 text-[var(--text-muted)]">Trận</p>
              </div>
              <div>
                <p className="text-lg font-bold tabular-nums text-[var(--text-accent)]">{currentVariantWins}</p>
                <p className="text-[13px] mt-0.5 text-[var(--text-muted)]">Thắng</p>
              </div>
              <div>
                <p className="text-lg font-bold tabular-nums text-[var(--text-primary)]">{currentVariantLosses}</p>
                <p className="text-[13px] mt-0.5 text-[var(--text-muted)]">Thua</p>
              </div>
              <div>
                <p className="text-lg font-bold tabular-nums text-[var(--text-secondary)]">{currentVariantDraws}</p>
                <p className="text-[13px] mt-0.5 text-[var(--text-muted)]">Hòa</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between items-center text-[13px]">
                <span className="text-[var(--text-secondary)]">
                  Tỷ lệ thắng ({statsVariant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa'})
                </span>
                <span className="font-bold tabular-nums text-[var(--text-primary)]">{currentVariantWinRate}%</span>
              </div>
              <div
                role="progressbar"
                aria-valuenow={winRateProgress}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Tỷ lệ thắng"
                className="h-1.5 rounded-full overflow-hidden bg-[var(--bg-surface-active)]"
              >
                <div
                  className="h-full w-full origin-left ui-ease transition-[transform] duration-[var(--dur-slow)] ease-[var(--ease-out-smooth)] bg-[var(--accent)]"
                  style={{ transform: `scaleX(${winRateProgress / 100})` }}
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0 bg-[var(--bg-surface-active)] text-[var(--text-accent)]">
                <Award className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="text-[13px] space-y-0.5">
                <p className="font-semibold text-[var(--text-primary)]">Điểm Elo tính riêng biệt</p>
                <p className="text-[var(--text-secondary)]">Cờ Ngửa và Cờ Úp ghi nhận điểm số độc lập.</p>
              </div>
            </div>
          </div>
        )}

        {profile && activeTab === 'history' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] text-[var(--text-secondary)] font-semibold">Các trận đấu gần đây</span>
              <button
                type="button"
                onClick={loadHistory}
                disabled={loadingMatches}
                className="ui-ease min-h-[44px] px-2 text-[13px] text-[var(--text-accent)] hover:underline font-semibold flex items-center gap-1.5 disabled:opacity-50 transition-[opacity] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
              >
                <RefreshCw className={`w-4 h-4 ${loadingMatches ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>Làm mới</span>
              </button>
            </div>

            {historyError && (
              <div
                role="alert"
                className="p-3.5 rounded-[var(--radius-sm)] border-l-2 border-l-[var(--text-danger-strong)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] text-[13px] flex items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[var(--text-danger)] mt-0.5" aria-hidden="true" />
                  <span className="leading-relaxed">{historyError}</span>
                </div>
                <button
                  type="button"
                  onClick={loadHistory}
                  className="ui-ease min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-semibold text-[13px] whitespace-nowrap shrink-0 transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                >
                  Tải lại lịch sử
                </button>
              </div>
            )}

            {loadingMatches ? (
              <div className="space-y-2.5" aria-busy="true">
                <p className="text-[13px] text-[var(--text-muted)]">Đang tải lịch sử trận đấu…</p>
                {Array.from({ length: 4 }, (_, i) => (
                  <div
                    key={i}
                    aria-hidden="true"
                    className="p-3 rounded-[var(--radius-md)] bg-[var(--bg-surface-subtle)] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 flex-1">
                      <span className="xq-skeleton block w-8 h-8 rounded-lg shrink-0" />
                      <div className="space-y-2 flex-1">
                        <span className="xq-skeleton block h-3.5 w-32" />
                        <span className="xq-skeleton block h-3 w-44" />
                      </div>
                    </div>
                    <div className="space-y-1.5 shrink-0">
                      <span className="xq-skeleton block h-3.5 w-10 ml-auto" />
                      <span className="xq-skeleton block h-3 w-14 ml-auto" />
                    </div>
                  </div>
                ))}
              </div>
            ) : matches.length === 0 && !historyError ? (
              <div className="py-10 px-4 text-center space-y-3 rounded-[var(--radius-md)] bg-[var(--bg-surface-subtle)]">
                <Swords className="w-8 h-8 text-[var(--text-muted)] mx-auto" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    Chưa có ván đấu nào được ghi lại
                  </p>
                  <p className="text-[13px] text-[var(--text-secondary)]">
                    Hoàn thành một ván đấu với máy hoặc trực tuyến để lưu thành tích tại đây.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="ui-ease min-h-[44px] px-4 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-accent)] text-[13px] font-semibold whitespace-nowrap transition-[color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                >
                  Quay lại bàn cờ
                </button>
              </div>
            ) : (
              matches.map((m) => {
                const isWin = m.result === 'win';
                const isLoss = m.result === 'loss';
                const resultWord = isWin ? 'Thắng' : isLoss ? 'Thua' : 'Hòa';
                const matchDate = new Date(m.date);
                const includeYear = matchDate.getFullYear() !== new Date().getFullYear();
                const dateStr = matchDate.toLocaleDateString('vi-VN', {
                  day: '2-digit',
                  month: '2-digit',
                  ...(includeYear ? { year: 'numeric' } : {}),
                  hour: '2-digit',
                  minute: '2-digit'
                });

                return (
                  <div
                    key={m.id}
                    className="p-3 rounded-[var(--radius-md)] bg-[var(--bg-surface-subtle)] flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-[13px] font-bold shrink-0 ${
                          isWin
                            ? 'bg-[var(--text-success)] text-[var(--text-inverse)]'
                            : isLoss
                            ? 'bg-[var(--text-danger-strong)] text-[var(--text-inverse)]'
                            : 'bg-[var(--accent)] text-[var(--text-inverse)]'
                        }`}
                      >
                        {isWin ? 'T' : isLoss ? 'B' : 'H'}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate text-[var(--text-primary)]">
                          {resultWord} · gặp {m.opponentName}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] mt-0.5 text-[var(--text-muted)] tabular-nums">
                          <span>{m.opponentType === 'ai' ? 'Đấu máy' : m.opponentType === 'online' ? 'Trực tuyến' : 'Bạn bè'}</span>
                          <span>·</span>
                          <span>{m.movesCount} nước</span>
                          <span>·</span>
                          <span>{dateStr}</span>
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <span
                        className={`text-sm font-bold ${
                          m.eloChange > 0
                            ? 'text-[var(--text-success)]'
                            : m.eloChange < 0
                            ? 'text-[var(--text-danger)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {m.eloChange > 0 ? `+${m.eloChange}` : m.eloChange}
                      </span>
                      <p className="text-[13px] text-[var(--text-muted)]">Elo {m.finalElo}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {profile && activeTab === 'saved' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[13px] font-semibold text-[var(--text-secondary)]">Các ván cờ đã lưu</span>
              <div className="flex items-center gap-1.5">
                {onSaveCurrentGame && (
                  <button
                    type="button"
                    onClick={() => onSaveCurrentGame()}
                    className="ui-ease min-h-[44px] text-[13px] px-3 py-2 rounded-lg flex items-center gap-1.5 transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] border border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-semibold hover:bg-[var(--bg-surface-subtle)]"
                    title="Lưu lại thế cờ ván hiện tại"
                  >
                    <Bookmark className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Lưu ván hiện tại</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={loadSaved}
                  disabled={loadingSaved}
                  className="ui-ease min-h-[44px] px-2 text-[13px] flex items-center gap-1 text-[var(--text-accent)] hover:underline font-semibold disabled:opacity-50"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingSaved ? 'animate-spin' : ''}`} aria-hidden="true" />
                  <span>Làm mới</span>
                </button>
              </div>
            </div>

            {(savedError || deleteError) && (
              <div
                role="alert"
                className="p-3.5 rounded-[var(--radius-sm)] border-l-2 border-l-[var(--text-danger-strong)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] text-[13px] flex items-center justify-between gap-3"
              >
                <div className="flex items-start gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 shrink-0 text-[var(--text-danger)] mt-0.5" aria-hidden="true" />
                  <span className="leading-relaxed">{savedError || deleteError}</span>
                </div>
                {savedError ? (
                  <button
                    type="button"
                    onClick={loadSaved}
                    className="ui-ease min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-semibold text-[13px] whitespace-nowrap shrink-0 transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                  >
                    Tải lại ván đã lưu
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setDeleteError(null)}
                    aria-label="Đóng thông báo lỗi xóa"
                    className="ui-ease min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            {loadingSaved ? (
              <div className="space-y-2.5" aria-busy="true">
                <p className="text-[13px] text-[var(--text-muted)]">Đang tải danh sách ván cờ đã lưu…</p>
                {Array.from({ length: 3 }, (_, i) => (
                  <div
                    key={i}
                    aria-hidden="true"
                    className="p-3 rounded-[var(--radius-md)] bg-[var(--bg-surface-subtle)] flex items-center justify-between gap-3"
                  >
                    <div className="space-y-2 flex-1">
                      <span className="xq-skeleton block h-3.5 w-36" />
                      <span className="xq-skeleton block h-3 w-40" />
                    </div>
                    <span className="xq-skeleton block h-11 w-20 rounded-lg shrink-0" />
                  </div>
                ))}
              </div>
            ) : savedGames.length === 0 && !savedError ? (
              <div className="py-10 px-4 text-center space-y-3 rounded-[var(--radius-md)] bg-[var(--bg-surface-subtle)]">
                <Bookmark className="w-8 h-8 mx-auto text-[var(--text-muted)]" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[var(--text-primary)]">
                    Chưa có ván cờ nào được lưu
                  </p>
                  <p className="text-[13px] text-[var(--text-secondary)]">
                    Lưu lại thế cờ đang dở để tiếp tục nghiên cứu hoặc thi đấu bất cứ lúc nào.
                  </p>
                </div>
                {onSaveCurrentGame && (
                  <button
                    type="button"
                    onClick={() => onSaveCurrentGame()}
                    className="ui-ease min-h-[44px] px-4 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] text-sm font-bold whitespace-nowrap inline-flex items-center gap-1.5 transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                  >
                    <Bookmark className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Lưu ván hiện tại</span>
                  </button>
                )}
              </div>
            ) : (
              savedGames.map((game) => {
                const updatedDate = new Date(game.updatedAt);
                const includeYear = updatedDate.getFullYear() !== new Date().getFullYear();
                const dateStr = updatedDate.toLocaleDateString('vi-VN', {
                  day: '2-digit',
                  month: '2-digit',
                  ...(includeYear ? { year: 'numeric' } : {}),
                  hour: '2-digit',
                  minute: '2-digit'
                });

                return (
                  <div
                    key={game.id}
                    className="p-3 rounded-[var(--radius-md)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] transition-[background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold truncate text-[var(--text-primary)]">{game.name}</p>
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] mt-0.5 text-[var(--text-muted)] tabular-nums">
                        <span>Lượt: Bên {game.turn === 'r' ? 'Đỏ' : 'Đen'}</span>
                        <span>·</span>
                        <span>{dateStr}</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {confirmDeleteId === game.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="ui-ease min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] text-[13px] font-semibold whitespace-nowrap transition-[color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                          >
                            Giữ lại
                          </button>
                          <button
                            type="button"
                            aria-label={`Xác nhận xóa ván cờ ${game.name}`}
                            onClick={() => {
                              setConfirmDeleteId(null);
                              void handleDeleteSaved(game.id);
                            }}
                            className="ui-ease min-h-[44px] px-3 py-1.5 rounded-lg bg-[var(--text-danger-strong)] hover:opacity-90 text-[var(--text-inverse)] text-[13px] font-bold whitespace-nowrap transition-[opacity] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                          >
                            Xóa ván
                          </button>
                        </>
                      ) : (
                        <>
                          {onResumeGame && (
                            <button
                              type="button"
                              onClick={() => {
                                onResumeGame(game);
                                onClose();
                              }}
                              className="ui-ease min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-active)] hover:bg-[var(--accent)] text-[var(--text-accent)] hover:text-[var(--text-inverse)] text-[13px] font-bold whitespace-nowrap flex items-center gap-1.5 transition-[background-color,color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                              title="Tiếp tục chơi ván này"
                            >
                              <Play className="w-3.5 h-3.5 fill-current translate-x-px shrink-0" aria-hidden="true" />
                              <span>Tiếp tục</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(game.id)}
                            aria-label={`Xóa ván cờ ${game.name}`}
                            className="ui-ease min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-danger)] hover:bg-[var(--bg-surface)] transition-[color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                            title="Xóa ván cờ"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {profile && activeTab === 'friends' && (
          profile.isAnonymous ? (
            <div className="p-5 rounded-[var(--radius-md)] border-l-2 border-l-[var(--border-strong)] bg-[var(--bg-surface-subtle)] text-center space-y-3">
              <Users className="w-8 h-8 text-[var(--text-accent)] mx-auto" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-bold text-[var(--text-primary)]">
                  Đăng nhập để sử dụng tính năng Bạn bè
                </p>
                <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
                  Tài khoản khách không hỗ trợ kết bạn và thách đấu trực tiếp. Hãy đăng nhập bằng Google hoặc Email để kết nối với các kỳ thủ khác.
                </p>
              </div>
              {onOpenAuthModal && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAuthModal();
                  }}
                  className="ui-ease w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] text-sm font-bold whitespace-nowrap flex items-center justify-center gap-2 transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                >
                  <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Đăng nhập bằng Google / Email</span>
                </button>
              )}
            </div>
          ) : (
            <FriendsDrawerTab
              currentUserUid={profile.uid}
              currentUserName={profile.displayName || 'Kỳ thủ'}
              currentUserPhotoURL={profile.photoURL}
              isAnonymous={profile.isAnonymous}
              friendStatuses={friendStatuses}
              challengeNotice={challengeNotice}
              onQueryPresence={onQueryFriendsPresence}
              onSendChallenge={onSendChallenge}
              onClearChallengeNotice={onClearChallengeNotice}
            />
          )
        )}
      </div>

      <div className="p-4 border-t border-[var(--border-default)] bg-[var(--bg-surface-subtle)] space-y-3 shrink-0">
        {deleteAccountError && (
          <div
            role="alert"
            className="p-3 rounded-lg border-l-2 border-l-[var(--text-danger-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-[13px] flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-[var(--text-danger)] mt-0.5" aria-hidden="true" />
            <span className="leading-relaxed">{deleteAccountError}</span>
          </div>
        )}

        {confirmDeleteAccount && onDeleteAccount ? (
          <div className="p-3 rounded-[var(--radius-md)] border-l-2 border-l-[var(--text-danger-strong)] bg-[var(--bg-surface)] space-y-2.5">
            <p className="text-[13px] font-bold text-[var(--text-primary)]">
              {profile ? 'Xóa vĩnh viễn tài khoản và dữ liệu?' : 'Xóa toàn bộ dữ liệu lưu trên trình duyệt?'}
            </p>
            <p className="text-[13px] text-[var(--text-secondary)] leading-relaxed">
              {profile
                ? 'Hành động này không thể hoàn tác. Tài khoản, ván cờ đã lưu, lịch sử trận đấu, bạn bè, tiến độ luyện tập và dữ liệu trình duyệt sẽ bị xóa.'
                : 'Điểm Elo cục bộ, cài đặt giao diện và tiến độ giải Cờ Thế / Khai Cuộc trên trình duyệt này sẽ bị xóa.'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                autoFocus
                disabled={deletingAccount}
                onClick={() => {
                  setConfirmDeleteAccount(false);
                  setDeleteAccountError(null);
                }}
                className="ui-ease flex-1 min-h-[44px] px-3 py-2 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] text-[13px] font-semibold whitespace-nowrap disabled:opacity-60 transition-[color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
              >
                {profile ? 'Giữ tài khoản' : 'Giữ dữ liệu'}
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={async () => {
                  setDeletingAccount(true);
                  setDeleteAccountError(null);
                  try {
                    await onDeleteAccount();
                    setConfirmDeleteAccount(false);
                    onClose();
                  } catch (err: unknown) {
                    setDeleteAccountError(
                      err instanceof Error ? err.message : 'Không thể xóa dữ liệu. Vui lòng thử lại.'
                    );
                  } finally {
                    setDeletingAccount(false);
                  }
                }}
                className="ui-ease flex-1 min-h-[44px] px-3 py-2 rounded-lg bg-[var(--text-danger-strong)] hover:opacity-90 text-[var(--text-inverse)] text-[13px] font-bold whitespace-nowrap disabled:opacity-60 transition-[opacity] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
              >
                {deletingAccount
                  ? 'Đang xóa…'
                  : profile
                  ? 'Xóa tài khoản'
                  : 'Xóa dữ liệu cục bộ'}
              </button>
            </div>
          </div>
        ) : profile ? (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[13px] text-[var(--text-secondary)] font-medium truncate min-w-0 flex-1">
              {profile.isAnonymous ? 'Tài khoản khách' : profile.email || 'Kỳ thủ'}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              {onDeleteAccount && (
                <button
                  type="button"
                  onClick={() => {
                    setDeleteAccountError(null);
                    setConfirmDeleteAccount(true);
                  }}
                  className="ui-ease min-h-[44px] px-3 py-2 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-danger)] text-[13px] font-semibold whitespace-nowrap flex items-center gap-1.5 transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                >
                  <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Xóa tài khoản</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  onClose();
                }}
                className="ui-ease min-h-[44px] px-3.5 py-2 rounded-lg border border-[var(--text-danger-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-danger)] text-[13px] font-semibold whitespace-nowrap flex items-center gap-1.5 transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
              >
                <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </div>
          </div>
        ) : onDeleteAccount ? (
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] text-[var(--text-secondary)]">
              Dữ liệu chỉ lưu cục bộ trên trình duyệt này.
            </span>
            <button
              type="button"
              onClick={() => {
                setDeleteAccountError(null);
                setConfirmDeleteAccount(true);
              }}
              className="ui-ease min-h-[44px] px-3 py-2 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-danger)] text-[13px] font-semibold whitespace-nowrap flex items-center gap-1.5 shrink-0 transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
            >
              <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Xóa dữ liệu cục bộ</span>
            </button>
          </div>
        ) : null}
      </div>
    </ModalShell>
  );
}


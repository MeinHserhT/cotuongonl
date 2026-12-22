'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Copy,
  Check,
  UserPlus,
  Users,
  Swords,
  Trash2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  AlertCircle,
  X
} from 'lucide-react';
import {
  FriendRecord,
  H2HRecord,
  fetchUserFriends,
  sendFriendRequest,
  respondFriendRequest,
  removeFriend,
  fetchUserH2H
} from '@/lib/firebase';
import type { FriendOnlineStatus } from '@/lib/multiplayer-types';
import type { GameVariant } from '@/lib/xiangqi-types';
import { copyToClipboard } from '@/lib/clipboard';

export interface FriendsDrawerTabProps {
  currentUserUid: string;
  currentUserName: string;
  currentUserPhotoURL?: string | null;
  isAnonymous?: boolean;
  friendStatuses: Record<string, FriendOnlineStatus>;
  challengeNotice: string | null;
  onQueryPresence: (uids: string[]) => void;
  onSendChallenge: (targetUid: string, variant: GameVariant) => void;
  onClearChallengeNotice: () => void;
}

const PRESENCE_POLL_MS = 20_000;

function getStatusMeta(status: FriendOnlineStatus | undefined): {
  dotClass: string;
  label: string;
} {
  if (status === 'online') {
    return {
      dotClass: 'bg-[var(--text-success)]',
      label: 'Trực tuyến'
    };
  }
  if (status === 'in_game') {
    return {
      dotClass: 'bg-[var(--text-warning)]',
      label: 'Đang đấu'
    };
  }
  return {
    dotClass: 'bg-[var(--text-muted)]/50',
    label: 'Ngoại tuyến'
  };
}

export function FriendsDrawerTab({
  currentUserUid,
  currentUserName,
  currentUserPhotoURL = null,
  isAnonymous = false,
  friendStatuses,
  challengeNotice,
  onQueryPresence,
  onSendChallenge,
  onClearChallengeNotice
}: FriendsDrawerTabProps) {
  const [friends, setFriends] = useState<FriendRecord[]>([]);
  const [h2hMap, setH2hMap] = useState<Record<string, H2HRecord>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [targetUidInput, setTargetUidInput] = useState<string>('');
  const [addingFriend, setAddingFriend] = useState<boolean>(false);
  const [addFeedback, setAddFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [challengeVariant, setChallengeVariant] = useState<GameVariant>('standard');

  const loadSocialData = useCallback(async () => {
    if (!currentUserUid || isAnonymous) return;
    setLoading(true);
    setLoadError(null);
    try {
      const [friendsList, h2h] = await Promise.all([
        fetchUserFriends(currentUserUid),
        fetchUserH2H(currentUserUid)
      ]);
      setFriends(friendsList);
      setH2hMap(h2h);
    } catch {
      setLoadError('Không thể tải danh sách bạn bè. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  }, [currentUserUid, isAnonymous]);

  useEffect(() => {
    void loadSocialData();
  }, [loadSocialData]);

  const incomingRequests = useMemo(
    () => friends.filter((f) => f.status === 'pending_received'),
    [friends]
  );
  const outgoingRequests = useMemo(
    () => friends.filter((f) => f.status === 'pending_sent'),
    [friends]
  );
  const acceptedFriends = useMemo(
    () => friends.filter((f) => f.status === 'accepted'),
    [friends]
  );

  const acceptedUidsKey = useMemo(
    () => acceptedFriends.map((f) => f.uid).sort().join(','),
    [acceptedFriends]
  );

  useEffect(() => {
    if (!acceptedUidsKey) return;
    const uids = acceptedUidsKey.split(',').filter(Boolean);
    if (uids.length === 0) return;

    onQueryPresence(uids);
    const interval = setInterval(() => {
      onQueryPresence(uids);
    }, PRESENCE_POLL_MS);

    return () => clearInterval(interval);
  }, [acceptedUidsKey, onQueryPresence]);

  const handleCopyUid = async () => {
    const ok = await copyToClipboard(currentUserUid);
    if (ok) {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleSendFriendRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = targetUidInput.trim();
    if (!trimmed) {
      setAddFeedback({ type: 'error', text: 'Vui lòng nhập mã kỳ thủ.' });
      return;
    }
    if (trimmed === currentUserUid) {
      setAddFeedback({ type: 'error', text: 'Bạn không thể tự kết bạn với chính mình.' });
      return;
    }

    setAddingFriend(true);
    setAddFeedback(null);
    try {
      const res = await sendFriendRequest(
        {
          uid: currentUserUid,
          displayName: currentUserName || 'Kỳ thủ',
          photoURL: currentUserPhotoURL ?? null
        },
        trimmed
      );
      if (res.ok) {
        setTargetUidInput('');
        setAddFeedback({ type: 'success', text: 'Đã gửi lời mời kết bạn.' });
        void loadSocialData();
      } else {
        setAddFeedback({
          type: 'error',
          text: res.error || 'Không thể gửi lời mời kết bạn.'
        });
      }
    } catch {
      setAddFeedback({ type: 'error', text: 'Đã xảy ra lỗi khi gửi lời mời.' });
    } finally {
      setAddingFriend(false);
    }
  };

  const handleRespondRequest = async (friendUid: string, accept: boolean) => {
    setBusyUid(friendUid);
    setLoadError(null);
    try {
      const ok = await respondFriendRequest(currentUserUid, friendUid, accept);
      if (ok) {
        await loadSocialData();
      } else {
        setLoadError(
          accept
            ? 'Không thể chấp nhận lời mời kết bạn. Vui lòng thử lại.'
            : 'Không thể từ chối lời mời kết bạn. Vui lòng thử lại.'
        );
      }
    } catch {
      setLoadError('Đã xảy ra lỗi kết nối khi xử lý lời mời kết bạn.');
    } finally {
      setBusyUid(null);
    }
  };

  const handleRemoveFriend = async (friendUid: string) => {
    setBusyUid(friendUid);
    setConfirmRemoveUid(null);
    setLoadError(null);
    try {
      const ok = await removeFriend(currentUserUid, friendUid);
      if (ok) {
        setFriends((prev) => prev.filter((f) => f.uid !== friendUid));
      } else {
        setLoadError('Không thể hủy kết bạn lúc này. Vui lòng thử lại.');
      }
    } catch {
      setLoadError('Đã xảy ra lỗi kết nối khi hủy kết bạn.');
    } finally {
      setBusyUid(null);
    }
  };

  const sortedAcceptedFriends = useMemo(() => {
    const rank = (uid: string) => {
      const st = friendStatuses[uid];
      if (st === 'online') return 0;
      if (st === 'in_game') return 1;
      return 2;
    };
    return [...acceptedFriends].sort((a, b) => rank(a.uid) - rank(b.uid));
  }, [acceptedFriends, friendStatuses]);

  return (
    <div className="space-y-4">
      {/* Mã kỳ thủ (User UID) */}
      <div className="p-3.5 rounded-[var(--radius-md)] bg-[var(--bg-surface-subtle)] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
            Mã kỳ thủ của bạn
          </span>
          <button
            type="button"
            onClick={() => void handleCopyUid()}
            className="ui-ease min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-accent)] text-[13px] font-semibold flex items-center gap-1.5 whitespace-nowrap transition-[color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
          >
            {copiedCode ? (
              <>
                <Check className="w-4 h-4 text-[var(--text-success)] shrink-0" aria-hidden="true" />
                <span>Đã sao chép</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Sao chép mã</span>
              </>
            )}
          </button>
        </div>
        <p className="font-mono text-[13px] text-[var(--text-primary)] bg-[var(--bg-surface)] rounded-lg px-2.5 py-2 select-all break-all">
          {currentUserUid}
        </p>
      </div>

      {/* Challenge notice banner */}
      {challengeNotice && (
        <div
          role="status"
          aria-live="polite"
          className="p-3 rounded-lg border-l-2 border-l-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-primary)] text-[13px] flex items-center justify-between gap-2"
        >
          <span className="min-w-0 flex-1 leading-snug [overflow-wrap:anywhere]">{challengeNotice}</span>
          <button
            type="button"
            onClick={onClearChallengeNotice}
            aria-label="Đóng thông báo thách đấu"
            className="ui-ease min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface)] shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Add friend form (sole dominant accent CTA) */}
      <form
        noValidate
        onSubmit={(e) => void handleSendFriendRequest(e)}
        aria-busy={addingFriend}
        className="p-3.5 rounded-[var(--radius-md)] bg-[var(--bg-surface-subtle)] space-y-2.5"
      >
        <label
          htmlFor="add-friend-uid-input"
          className="block text-[13px] font-semibold text-[var(--text-secondary)]"
        >
          Thêm bạn theo mã kỳ thủ
        </label>
        <div className="flex gap-2">
          <input
            id="add-friend-uid-input"
            type="text"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={targetUidInput}
            onChange={(e) => {
              setTargetUidInput(e.target.value);
              if (addFeedback) setAddFeedback(null);
            }}
            placeholder="Dán mã kỳ thủ của bạn bè…"
            maxLength={128}
            aria-invalid={addFeedback?.type === 'error'}
            aria-describedby={addFeedback ? 'add-friend-feedback' : undefined}
            className={`flex-1 min-w-0 min-h-[48px] px-3 py-2 rounded-lg border bg-[var(--bg-surface)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] text-base ${
              addFeedback?.type === 'error'
                ? 'border-[var(--text-danger-strong)] focus:border-[var(--text-danger-strong)]'
                : 'border-[var(--border-interactive)] focus:border-[var(--border-focus)]'
            }`}
          />
          <button
            type="submit"
            disabled={addingFriend}
            className="ui-ease min-h-[48px] px-3.5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] text-[13px] font-bold flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50 shrink-0 transition-[background-color,opacity] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
          >
            <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{addingFriend ? 'Đang gửi…' : 'Kết bạn'}</span>
          </button>
        </div>
        {addFeedback && (
          <p
            id="add-friend-feedback"
            role={addFeedback.type === 'error' ? 'alert' : 'status'}
            className={`text-[13px] font-medium flex items-start gap-1.5 ${
              addFeedback.type === 'success'
                ? 'text-[var(--text-success)]'
                : 'text-[var(--text-danger)]'
            }`}
          >
            {addFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{addFeedback.text}</span>
          </p>
        )}
      </form>

      {/* Load error */}
      {loadError && (
        <div
          role="alert"
          className="p-3 rounded-lg border-l-2 border-l-[var(--text-danger-strong)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] text-[13px] flex items-center justify-between gap-2"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 text-[var(--text-danger)] mt-0.5" aria-hidden="true" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{loadError}</span>
          </div>
          <button
            type="button"
            onClick={() => void loadSocialData()}
            className="ui-ease min-h-[44px] px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-accent)] text-[13px] font-semibold whitespace-nowrap shrink-0"
          >
            Tải lại bạn bè
          </button>
        </div>
      )}

      {/* Pending incoming requests */}
      {incomingRequests.length > 0 && (
        <div className="space-y-2">
          <h3 className="text-[13px] font-semibold text-[var(--text-accent)] flex items-center gap-1.5 tabular-nums">
            <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Lời mời kết bạn ({incomingRequests.length})</span>
          </h3>
          <div className="space-y-2">
            {incomingRequests.map((req) => (
              <div
                key={req.uid}
                className="p-3 rounded-xl border-l-2 border-l-[var(--border-strong)] bg-[var(--bg-surface-subtle)] flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-bold text-[13px] flex items-center justify-center shrink-0">
                    {req.displayName?.charAt(0)?.toUpperCase() || 'K'}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold truncate text-[var(--text-primary)]">
                      {req.displayName || 'Kỳ thủ'}
                    </p>
                    <p className="text-[13px] font-mono truncate text-[var(--text-muted)]">
                      {req.uid.slice(0, 12)}…
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={busyUid === req.uid}
                    onClick={() => void handleRespondRequest(req.uid, true)}
                    className="ui-ease min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-active)] hover:bg-[var(--bg-surface)] text-[var(--text-accent)] text-[13px] font-bold flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Chấp nhận</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyUid === req.uid}
                    onClick={() => void handleRespondRequest(req.uid, false)}
                    aria-label={`Từ chối lời mời của ${req.displayName}`}
                    className="ui-ease min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-secondary)] text-[13px] font-semibold flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
                  >
                    <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Từ chối</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Accepted friends header + variant selector + refresh */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[13px] font-semibold text-[var(--text-secondary)] tabular-nums">
            Bạn bè ({acceptedFriends.length})
          </span>
          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Chọn thể loại thách đấu"
              className="inline-flex rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] p-0.5 text-[13px]"
            >
              <button
                type="button"
                aria-pressed={challengeVariant === 'standard'}
                onClick={() => setChallengeVariant('standard')}
                className={`min-h-[44px] px-3 py-1.5 rounded-md font-semibold whitespace-nowrap transition-[background-color,color] duration-[var(--dur-fast)] ${
                  challengeVariant === 'standard'
                    ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Cờ Ngửa
              </button>
              <button
                type="button"
                aria-pressed={challengeVariant === 'jieqi'}
                onClick={() => setChallengeVariant('jieqi')}
                className={`min-h-[44px] px-3 py-1.5 rounded-md font-semibold whitespace-nowrap transition-[background-color,color] duration-[var(--dur-fast)] ${
                  challengeVariant === 'jieqi'
                    ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Cờ Úp
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                void loadSocialData();
                const uids = acceptedFriends.map((f) => f.uid);
                if (uids.length > 0) onQueryPresence(uids);
              }}
              disabled={loading}
              aria-label="Làm mới danh sách bạn bè"
              className="ui-ease min-h-[44px] px-2.5 text-[13px] text-[var(--text-accent)] hover:underline font-semibold flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 shrink-0 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>Làm mới</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="space-y-2" role="status" aria-live="polite">
            <p className="text-[13px] text-[var(--text-muted)]">Đang tải danh sách bạn bè…</p>
            {Array.from({ length: 3 }, (_, i) => (
              <div
                key={i}
                aria-hidden="true"
                className="p-3 rounded-xl bg-[var(--bg-surface-subtle)] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2.5 flex-1">
                  <span className="xq-skeleton block w-9 h-9 rounded-full shrink-0" />
                  <div className="space-y-2 flex-1">
                    <span className="xq-skeleton block h-3.5 w-28" />
                    <span className="xq-skeleton block h-3 w-36" />
                  </div>
                </div>
                <span className="xq-skeleton block h-11 w-24 rounded-lg shrink-0" />
              </div>
            ))}
          </div>
        ) : sortedAcceptedFriends.length === 0 ? (
          <div className="py-8 px-4 text-center space-y-2 rounded-xl bg-[var(--bg-surface-subtle)]">
            <Users className="w-8 h-8 text-[var(--text-muted)] mx-auto" aria-hidden="true" />
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Chưa có bạn bè nào
            </p>
            <p className="text-[13px] text-[var(--text-secondary)]">
              Chia sẻ mã kỳ thủ hoặc thêm bạn để theo dõi trạng thái trực tuyến và thách đấu trực tiếp.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {sortedAcceptedFriends.map((friend) => {
              const status = friendStatuses[friend.uid] ?? 'offline';
              const statusMeta = getStatusMeta(status);
              const h2h = h2hMap[friend.uid];
              const isOnline = status === 'online';

              return (
                <div
                  key={friend.uid}
                  className="p-3 rounded-xl bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)]/60 transition-[background-color] duration-[var(--dur-fast)] flex flex-wrap items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="relative shrink-0">
                      <div className="w-9 h-9 rounded-full bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-bold text-sm flex items-center justify-center">
                        {friend.displayName?.charAt(0)?.toUpperCase() || 'K'}
                      </div>
                      <span
                        title={statusMeta.label}
                        className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-[var(--bg-surface-elevated)] ${statusMeta.dotClass}`}
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate text-[var(--text-primary)]">
                        {friend.displayName || 'Kỳ thủ'}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] text-[var(--text-muted)] tabular-nums">
                        <span
                          className={
                            status === 'online'
                              ? 'text-[var(--text-success)] font-medium'
                              : status === 'in_game'
                              ? 'text-[var(--text-warning)] font-medium'
                              : 'text-[var(--text-muted)]'
                          }
                        >
                          {statusMeta.label}
                        </span>
                        {h2h && (
                          <>
                            <span>·</span>
                            <span title="Thành tích đối đầu (Thắng-Hòa-Bại)">
                              Đối đầu {h2h.wins}-{h2h.draws}-{h2h.losses}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {confirmRemoveUid === friend.uid ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveUid(null)}
                          className="ui-ease min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-[13px] font-semibold whitespace-nowrap"
                        >
                          Giữ bạn
                        </button>
                        <button
                          type="button"
                          disabled={busyUid === friend.uid}
                          aria-label={`Xác nhận hủy kết bạn với ${friend.displayName || 'Kỳ thủ'}`}
                          onClick={() => void handleRemoveFriend(friend.uid)}
                          className="ui-ease min-h-[44px] px-3 py-1.5 rounded-lg bg-[var(--text-danger-strong)] text-[var(--text-inverse)] text-[13px] font-bold whitespace-nowrap"
                        >
                          Hủy kết bạn
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={!isOnline}
                          onClick={() => onSendChallenge(friend.uid, challengeVariant)}
                          title={
                            isOnline
                              ? `Thách đấu ${challengeVariant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa'}`
                              : 'Chỉ có thể thách đấu khi bạn bè đang trực tuyến'
                          }
                          className={`ui-ease min-h-[44px] px-3 py-1.5 rounded-lg text-[13px] font-bold flex items-center gap-1.5 whitespace-nowrap transition-[background-color,border-color,opacity] duration-[var(--dur-fast)] ${
                            isOnline
                              ? 'border border-[var(--border-strong)] bg-[var(--bg-surface-active)] hover:bg-[var(--bg-surface)] text-[var(--text-accent)]'
                              : 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] border border-[var(--border-default)] opacity-60 cursor-not-allowed'
                          }`}
                        >
                          <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Thách đấu</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmRemoveUid(friend.uid)}
                          aria-label={`Hủy kết bạn với ${friend.displayName || 'Kỳ thủ'}`}
                          title="Hủy kết bạn"
                          className="ui-ease min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-danger)] hover:bg-[var(--bg-surface-active)]"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Outgoing pending requests */}
      {outgoingRequests.length > 0 && (
        <div className="space-y-2 pt-1">
          <h3 className="text-[13px] font-semibold text-[var(--text-secondary)] flex items-center gap-1.5 tabular-nums">
            <Clock className="w-4 h-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            <span>Đã gửi lời mời ({outgoingRequests.length})</span>
          </h3>
          <div className="space-y-1.5">
            {outgoingRequests.map((req) => (
              <div
                key={req.uid}
                className="p-2.5 rounded-xl bg-[var(--bg-surface-subtle)] flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold truncate text-[var(--text-primary)]">
                    {req.displayName || 'Kỳ thủ'}
                  </p>
                  <p className="text-[13px] text-[var(--text-muted)]">Đang chờ chấp nhận…</p>
                </div>
                <button
                  type="button"
                  disabled={busyUid === req.uid}
                  onClick={() => void handleRemoveFriend(req.uid)}
                  className="ui-ease min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-secondary)] text-[13px] font-semibold whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  Hủy mời
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

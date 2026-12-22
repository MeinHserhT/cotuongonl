'use client';

import React, { useEffect, useState } from 'react';
import { Flag, Handshake, X, Trophy, ShieldAlert, Scale, Swords, Plus, Layers, BarChart3, UserPlus, Check, Pause, RotateCcw, LogOut } from 'lucide-react';
import { handleRovingKeyDown } from '@/hooks/useRovingFocus';
import { MatchResultType, MatchResultOverlay } from './MatchResultOverlay';
import { ModalShell } from './ui/ModalShell';

export interface GameOverModalData {
  title: string;
  desc: string;
  resultType?: MatchResultType;
  eloDelta?: number;
}

export interface GameOverModalProps {
  modalData: GameOverModalData | null;
  isOnline?: boolean;
  isSpectator?: boolean;
  onClose: () => void;
  onNewGame: () => void;
  onRematch?: () => void;
  rematchRequestedByOpponent?: boolean;
  myRematchRequested?: boolean;
  onCreateOnlineRoom?: () => void;
  onStartReview?: () => void;
  currentUserUid?: string | null;
  opponentUid?: string | null;
  opponentName?: string;
  onAddFriend?: (uid: string, name: string) => Promise<void> | void;
}

export const GameOverModal: React.FC<GameOverModalProps> = React.memo(({
  modalData,
  isOnline = false,
  isSpectator = false,
  onClose,
  onNewGame,
  onRematch,
  rematchRequestedByOpponent = false,
  myRematchRequested = false,
  onCreateOnlineRoom,
  onStartReview,
  currentUserUid,
  opponentUid,
  opponentName = 'Đối thủ',
  onAddFriend
}) => {
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [effectPlaying, setEffectPlaying] = useState(true);
  const [effectReplayCount, setEffectReplayCount] = useState(0);
  const [friendRequested, setFriendRequested] = useState(false);
  const [sendingFriend, setSendingFriend] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => {
      setPrefersReducedMotion(mq.matches);
      if (mq.matches) setEffectPlaying(false);
    };
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);

  useEffect(() => {
    if (!modalData) return;
    setFriendRequested(false);
    setSendingFriend(false);
    setEffectReplayCount(0);
    setEffectPlaying(!prefersReducedMotion);
  }, [modalData, prefersReducedMotion]);

  if (!modalData) return null;

  const isVictory = modalData.resultType === 'victory';
  const isDefeat = modalData.resultType === 'defeat';
  const canShowAddFriend = Boolean(
    isOnline && opponentUid && opponentUid !== currentUserUid && onAddFriend
  );

  const handleAddFriendClick = async () => {
    if (!opponentUid || !onAddFriend || friendRequested || sendingFriend) return;
    setSendingFriend(true);
    try {
      await onAddFriend(opponentUid, opponentName);
      setFriendRequested(true);
    } catch {
      // Allow retry if request failed
    } finally {
      setSendingFriend(false);
    }
  };

  return (
    <>
      <MatchResultOverlay
        type={modalData.resultType || 'victory'}
        isPlaying={effectPlaying}
        replayCount={effectReplayCount}
        onPlayingChange={setEffectPlaying}
      />
      <ModalShell
        isOpen={Boolean(modalData)}
        onClose={onClose}
        size="sm"
        titleId="game-over-title"
        panelClassName={`rounded-[var(--radius-lg)] p-6 text-center shadow-[var(--shadow-surface)] border bg-[var(--bg-surface)] ${
          isDefeat ? 'border-[var(--border-interactive)]' : 'border-[var(--border-strong)]'
        } text-[var(--text-primary)]`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng bảng kết quả"
          className="ui-ease absolute top-2.5 right-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-[color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] z-30"
          title="Đóng bảng kết quả (Xem bàn cờ)"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="relative inline-flex mb-3 mt-1">
          <div
            className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto border ${
              isVictory
                ? 'bg-[var(--bg-surface-active)] border-[var(--border-strong)] text-[var(--text-victory)]'
                : isDefeat
                ? 'bg-[var(--bg-surface-subtle)] border-[var(--border-interactive)] text-[var(--text-secondary)]'
                : 'bg-[var(--bg-surface-subtle)] border-[var(--border-strong)] text-[var(--text-accent)]'
            }`}
          >
            {isVictory ? (
              <Trophy className="w-7 h-7" aria-hidden="true" />
            ) : isDefeat ? (
              <ShieldAlert className="w-7 h-7" aria-hidden="true" />
            ) : (
              <Scale className="w-7 h-7" aria-hidden="true" />
            )}
          </div>
        </div>

        <h2
          id="game-over-title"
          className={`text-2xl font-heading font-bold mb-2 tracking-tight ${
            isVictory
              ? 'text-[var(--text-victory)]'
              : isDefeat
              ? 'text-[var(--text-primary)]'
              : 'text-[var(--text-accent)]'
          }`}
        >
          {modalData.title}
        </h2>

        <p className="text-sm text-[var(--text-secondary)] mb-4 leading-relaxed max-w-xs mx-auto">
          {modalData.desc}
        </p>

        {!isSpectator && modalData.eloDelta !== undefined && (
          <p className="mb-5 text-sm tabular-nums font-semibold">
            <span className="text-[var(--text-secondary)]">Điểm Elo: </span>
            <span
              className={
                modalData.eloDelta > 0
                  ? 'text-[var(--text-success)]'
                  : modalData.eloDelta < 0
                  ? 'text-[var(--text-danger)]'
                  : 'text-[var(--text-primary)]'
              }
            >
              {modalData.eloDelta > 0 ? `+${modalData.eloDelta}` : modalData.eloDelta} Elo
            </span>
          </p>
        )}

        <div className="flex flex-col gap-2 relative z-20">
          {onStartReview && (
            <button
              type="button"
              onClick={() => {
                setEffectPlaying(false);
                onClose();
                onStartReview();
              }}
              className="ui-ease w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-[var(--bg-surface-active)] hover:bg-[var(--accent)] text-[var(--text-accent)] hover:text-[var(--text-inverse)] font-bold text-sm whitespace-nowrap border border-[var(--border-strong)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] flex items-center justify-center gap-2"
            >
              <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Phân tích ván đấu</span>
            </button>
          )}
          {isOnline ? (
            <div className="flex flex-col gap-2">
              {!isSpectator && rematchRequestedByOpponent && (
                <div
                  role="status"
                  aria-live="polite"
                  className="py-2 px-3 rounded-lg bg-[var(--bg-surface-active)] border border-[var(--border-strong)] text-[var(--text-accent)] text-[13px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Đối thủ muốn đấu lại ván mới</span>
                </div>
              )}
              {!isSpectator && myRematchRequested && (
                <div
                  role="status"
                  aria-live="polite"
                  className="py-2 px-3 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-interactive)] text-[var(--text-secondary)] text-[13px] font-semibold flex items-center justify-center gap-1.5"
                >
                  <span>Đã gửi lời mời đấu lại · Đang chờ đối thủ…</span>
                </div>
              )}

              <div className="flex gap-2">
                {!isSpectator && onRematch && (
                  <button
                    type="button"
                    disabled={myRematchRequested}
                    onClick={onRematch}
                    className={`ui-ease flex-1 min-h-[44px] py-2.5 px-3 rounded-lg font-bold text-sm whitespace-nowrap transition-[color,background-color,border-color,opacity] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] flex items-center justify-center gap-1.5 disabled:opacity-70 ${
                      myRematchRequested
                        ? 'bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] border border-[var(--border-interactive)]'
                        : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)]'
                    }`}
                  >
                    <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>
                      {rematchRequestedByOpponent
                        ? 'Chấp nhận đấu lại'
                        : myRematchRequested
                        ? 'Đang chờ…'
                        : 'Đấu lại'}
                    </span>
                  </button>
                )}
                {onCreateOnlineRoom && (
                  <button
                    type="button"
                    onClick={onCreateOnlineRoom}
                    className="ui-ease flex-1 min-h-[44px] py-2.5 px-3 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-sm whitespace-nowrap border border-[var(--border-interactive)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Tạo phòng mới</span>
                  </button>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={onNewGame}
                  className="ui-ease flex-1 min-h-[44px] py-2.5 px-3 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-sm whitespace-nowrap border border-[var(--border-interactive)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                >
                  Chơi với máy
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="ui-ease min-h-[44px] px-4 py-2 rounded-lg bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-sm whitespace-nowrap border border-[var(--border-interactive)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                >
                  Xem bàn cờ
                </button>
              </div>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onNewGame}
                className="ui-ease flex-1 min-h-[44px] py-2.5 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-sm whitespace-nowrap transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
              >
                Chơi ván mới
              </button>
              <button
                type="button"
                onClick={onClose}
                className="ui-ease min-h-[44px] px-4 py-2.5 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-sm whitespace-nowrap border border-[var(--border-interactive)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
              >
                Xem bàn cờ
              </button>
            </div>
          )}

          {(canShowAddFriend || !prefersReducedMotion) && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2 mt-1 border-t border-[var(--border-default)]">
              {canShowAddFriend && (
                <button
                  type="button"
                  disabled={friendRequested || sendingFriend}
                  onClick={() => void handleAddFriendClick()}
                  className={`ui-ease flex-1 min-h-[44px] px-3 py-2 rounded-lg text-[13px] font-semibold whitespace-nowrap border transition-[color,background-color,border-color,opacity] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] inline-flex items-center justify-center gap-1.5 ${
                    friendRequested
                      ? 'bg-[var(--bg-surface-subtle)] border-[var(--border-strong)] text-[var(--text-success)] cursor-default'
                      : 'bg-[var(--bg-surface-elevated)] border-[var(--border-strong)] text-[var(--text-accent)] hover:bg-[var(--bg-surface-active)] disabled:opacity-60'
                  }`}
                >
                  {friendRequested ? (
                    <>
                      <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Đã gửi lời mời</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{sendingFriend ? 'Đang gửi…' : 'Kết bạn'}</span>
                    </>
                  )}
                </button>
              )}
              {!prefersReducedMotion && (
                <button
                  type="button"
                  aria-pressed={!effectPlaying}
                  onClick={() => {
                    if (effectPlaying) {
                      setEffectPlaying(false);
                    } else {
                      setEffectReplayCount((c) => c + 1);
                      setEffectPlaying(true);
                    }
                  }}
                  aria-label={effectPlaying ? 'Tạm dừng hiệu ứng kết quả' : 'Phát lại hiệu ứng kết quả'}
                  className="ui-ease flex-1 min-h-[44px] px-3 py-2 rounded-lg bg-[var(--bg-surface-subtle)] border border-[var(--border-interactive)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] text-[13px] font-semibold whitespace-nowrap transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] inline-flex items-center justify-center gap-1.5"
                >
                  {effectPlaying ? (
                    <>
                      <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Dừng hiệu ứng</span>
                    </>
                  ) : (
                    <>
                      <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Phát lại hiệu ứng</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </ModalShell>
    </>
  );
});

GameOverModal.displayName = 'GameOverModal';

export interface RulesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const RulesModal: React.FC<RulesModalProps> = React.memo(({ isOpen, onClose }) => {
  const [rulesTab, setRulesTab] = useState<'standard' | 'jieqi'>('standard');

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      titleId="rules-modal-title"
      panelClassName="bg-[var(--bg-surface)] border border-[var(--border-interactive)] rounded-xl p-5 max-h-[85svh] overflow-y-auto overscroll-contain shadow-[var(--shadow-surface)] text-[var(--text-primary)]"
    >
      <div className="flex items-center justify-between mb-3.5 pb-3 border-b border-[var(--border-default)]">
        <h2
          id="rules-modal-title"
          className="text-base sm:text-lg font-heading font-semibold text-[var(--text-primary)] tracking-tight"
        >
          Hướng dẫn luật cờ
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hướng dẫn luật cờ"
          className="ui-ease min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div
        role="tablist"
        aria-label="Chọn thể loại luật cờ"
        className="grid grid-cols-2 gap-1 p-1 mb-4 rounded-xl bg-[var(--bg-surface-subtle)]"
      >
        <button
          id="rules-tab-standard"
          type="button"
          role="tab"
          aria-selected={rulesTab === 'standard'}
          aria-controls="rules-panel-content"
          tabIndex={rulesTab === 'standard' ? 0 : -1}
          onClick={() => setRulesTab('standard')}
          onKeyDown={(e) =>
            handleRovingKeyDown(e, {
              index: 0,
              count: 2,
              onSelect: (nextIdx) => setRulesTab(nextIdx === 0 ? 'standard' : 'jieqi'),
            })
          }
          className={`ui-ease min-h-[44px] py-2 px-3 rounded-lg border text-[13px] font-semibold whitespace-nowrap flex items-center justify-center gap-1.5 transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${
            rulesTab === 'standard'
              ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
          }`}
        >
          <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Cờ Ngửa (Xiangqi)</span>
        </button>
        <button
          id="rules-tab-jieqi"
          type="button"
          role="tab"
          aria-selected={rulesTab === 'jieqi'}
          aria-controls="rules-panel-content"
          tabIndex={rulesTab === 'jieqi' ? 0 : -1}
          onClick={() => setRulesTab('jieqi')}
          onKeyDown={(e) =>
            handleRovingKeyDown(e, {
              index: 1,
              count: 2,
              onSelect: (nextIdx) => setRulesTab(nextIdx === 0 ? 'standard' : 'jieqi'),
            })
          }
          className={`ui-ease min-h-[44px] py-2 px-3 rounded-lg border text-[13px] font-semibold whitespace-nowrap flex items-center justify-center gap-1.5 transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${
            rulesTab === 'jieqi'
              ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
          }`}
        >
          <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Cờ Úp (Jieqi)</span>
        </button>
      </div>

      <div
        id="rules-panel-content"
        role="tabpanel"
        aria-labelledby={rulesTab === 'standard' ? 'rules-tab-standard' : 'rules-tab-jieqi'}
      >
        {rulesTab === 'standard' ? (
          <ul className="text-sm text-[var(--text-primary)] space-y-2.5 leading-relaxed list-disc pl-4">
            <li><strong>Tướng (帥/將):</strong> Di chuyển 1 ô thẳng hoặc ngang trong Cung (3×3). Hai Tướng không được nhìn thấy nhau trên cùng một cột dọc không có quân cản (Lộ mặt tướng).</li>
            <li><strong>Sĩ (仕/士):</strong> Di chuyển 1 ô theo đường chéo trong phạm vi Cung (5 điểm cố định).</li>
            <li><strong>Tượng (相/象):</strong> Đi chéo 2 ô (hình vuông 2×2), bị cản khi có quân nằm ở tâm đường chéo (Mắt tượng). Không được vượt qua sông.</li>
            <li><strong>Mã (傌/馬):</strong> Đi hình chữ L (1 ô thẳng rồi 1 ô chéo). Bị cản nếu ô liền kề theo hướng bước thẳng có quân đứng (Cản chân mã).</li>
            <li><strong>Xe (俥/車):</strong> Đi và ăn quân theo đường ngang và dọc không giới hạn số ô nếu không bị cản.</li>
            <li><strong>Pháo (炮/包):</strong> Đi như Xe khi không ăn quân; khi ăn quân bắt buộc phải nhảy qua đúng một quân làm ngòi (Giá pháo).</li>
            <li><strong>Tốt/Binh (兵/卒):</strong> Chưa qua sông chỉ tiến 1 ô; sau khi qua sông được tiến 1 ô hoặc đi ngang 1 ô. Không được đi lùi.</li>
            <li><strong>Hết nước đi (Khốn bí):</strong> Trong Cờ Tướng, bên hết nước đi hợp lệ (dù không bị chiếu) bị xử thua.</li>
            <li><strong>Trường chiếu:</strong> Không được chiếu lặp lại cùng thế cờ 3 lần liên tiếp; bên chiếu trường bị xử thua (nếu cả hai cùng chiếu lặp lại thì hòa).</li>
          </ul>
        ) : (
          <ul className="text-sm text-[var(--text-primary)] space-y-2.5 leading-relaxed list-disc pl-4">
            <li><strong>Khởi tạo 30 quân úp:</strong> Trừ 2 quân Tướng (帥/將) mở sẵn ở vị trí gốc, toàn bộ 15 quân còn lại của mỗi bên được tráo ngẫu nhiên và đặt úp mặt xuống bàn cờ.</li>
            <li><strong>Nước đi đầu tiên của quân úp:</strong> Quân chưa lật đi theo đúng luật Cờ Tướng của vị trí xuất phát ban đầu (quân ở ô Sĩ phải đi chéo trong Cung 3×3, ô Tượng đi chéo 2 ô trong sân nhà, ô Xe/Mã/Pháo/Tốt đi đúng luật gốc).</li>
            <li><strong>Lật mở quân:</strong> Ngay khi quân úp hoàn thành nước đi đầu tiên, mặt thật của quân sẽ được lật ngửa và từ lượt sau đi theo đúng chức năng thật của quân đó.</li>
            <li><strong>Sĩ đã lật:</strong> Đi chéo 1 ô. Nếu đang ở phần sân nhà thì được đi chéo tự do trong nửa sân nhà nhưng không được sang sông; nếu lật ra ở sân đối phương thì được đi chéo tự do và có thể lùi về sân nhà (về sân nhà rồi không được sang lại).</li>
            <li><strong>Tượng đã lật:</strong> Đi chéo 2 ô (vẫn chịu luật cản Mắt tượng). Nếu đang ở phần sân nhà thì không được sang sông; nếu lật ra ở sân đối phương thì được đi chéo tự do và có thể lùi về sân nhà (về sân nhà rồi không được sang lại).</li>
            <li><strong>Bảo mật thông tin (Fog of War):</strong> Khi ăn quân úp của đối thủ, chỉ người ăn quân mới thấy quân thật bị ăn trong khay quân; đối phương và khán giả chỉ thấy là quân úp cho đến khi ván đấu kết thúc.</li>
          </ul>
        )}
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={onClose}
          className="ui-ease min-h-[44px] px-5 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-sm whitespace-nowrap transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
        >
          Đã hiểu
        </button>
      </div>
    </ModalShell>
  );
});

RulesModal.displayName = 'RulesModal';

export interface ResignModalProps {
  isOpen: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ResignModal: React.FC<ResignModalProps> = React.memo(({ isOpen, onConfirm, onCancel }) => {
  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onCancel}
      size="sm"
      titleId="resign-modal-title"
      panelClassName="bg-[var(--bg-surface)] border border-[var(--text-danger-strong)] rounded-xl p-6 text-center shadow-[var(--shadow-surface)] text-[var(--text-primary)]"
    >
      <div className="w-12 h-12 rounded-full bg-[var(--bg-surface-subtle)] border border-[var(--text-danger-strong)] flex items-center justify-center text-[var(--text-danger)] mx-auto mb-3">
        <Flag className="w-6 h-6" aria-hidden="true" />
      </div>
      <h2 id="resign-modal-title" className="text-lg font-heading font-bold text-[var(--text-danger)] mb-1.5">
        Xin thua ván này?
      </h2>
      <p className="text-sm text-[var(--text-secondary)] mb-5 leading-relaxed">
        Bạn có chắc muốn xin thua và kết thúc ván cờ hiện tại không?
      </p>
      <div className="flex gap-2.5 justify-center">
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          className="ui-ease flex-1 min-h-[44px] py-2.5 px-3 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-sm whitespace-nowrap border border-[var(--border-interactive)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
        >
          Tiếp tục chơi
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="ui-ease flex-1 min-h-[44px] py-2.5 px-3 rounded-lg bg-[var(--text-danger-strong)] hover:opacity-90 text-[var(--text-inverse)] font-bold text-sm whitespace-nowrap transition-[opacity,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
        >
          Xin thua
        </button>
      </div>
    </ModalShell>
  );
});

ResignModal.displayName = 'ResignModal';

export interface LeaveRoomModalProps {
  isOpen: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const LeaveRoomModal: React.FC<LeaveRoomModalProps> = React.memo(({ isOpen, onConfirm, onCancel }) => {
  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onCancel}
      size="sm"
      titleId="leave-room-modal-title"
      panelClassName="bg-[var(--bg-surface)] border border-[var(--text-danger-strong)] rounded-xl p-6 text-center shadow-[var(--shadow-surface)] text-[var(--text-primary)]"
    >
      <div className="w-12 h-12 rounded-full bg-[var(--bg-surface-subtle)] border border-[var(--text-danger-strong)] flex items-center justify-center text-[var(--text-danger)] mx-auto mb-3">
        <LogOut className="w-6 h-6" aria-hidden="true" />
      </div>
      <h2 id="leave-room-modal-title" className="text-lg font-heading font-bold text-[var(--text-danger)] mb-1.5">
        Rời bàn đấu?
      </h2>
      <p className="text-sm text-[var(--text-secondary)] mb-5 leading-relaxed">
        Ván đấu trực tuyến đang diễn ra. Nếu rời bàn ngay lúc này, bạn có thể bị xử thua trận.
      </p>
      <div className="flex gap-2.5 justify-center">
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          className="ui-ease flex-1 min-h-[44px] py-2.5 px-3 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-sm whitespace-nowrap border border-[var(--border-interactive)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
        >
          Ở lại bàn
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className="ui-ease flex-1 min-h-[44px] py-2.5 px-3 rounded-lg bg-[var(--text-danger-strong)] hover:opacity-90 text-[var(--text-inverse)] font-bold text-sm whitespace-nowrap transition-[opacity,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
        >
          Rời bàn
        </button>
      </div>
    </ModalShell>
  );
});

LeaveRoomModal.displayName = 'LeaveRoomModal';

export interface DrawOfferModalProps {
  isOpen: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

export const DrawOfferModal: React.FC<DrawOfferModalProps> = React.memo(({ isOpen, onAccept, onDecline }) => {
  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onDecline}
      size="sm"
      titleId="draw-offer-title"
      panelClassName="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-[var(--radius-lg)] p-6 text-center shadow-[var(--shadow-surface)] text-[var(--text-primary)]"
    >
      <div className="w-12 h-12 rounded-full bg-[var(--bg-surface-subtle)] border border-[var(--border-strong)] flex items-center justify-center text-[var(--text-accent)] mx-auto mb-3">
        <Handshake className="w-6 h-6" aria-hidden="true" />
      </div>
      <h2 id="draw-offer-title" className="text-lg font-heading font-bold text-[var(--text-primary)] mb-1.5">
        Lời cầu hòa
      </h2>
      <p className="text-sm text-[var(--text-secondary)] mb-5 leading-relaxed">
        Đối thủ đề nghị bắt tay hòa ván cờ này. Bạn có đồng ý kết thúc trận đấu với tỷ số hòa không?
      </p>
      <div className="flex gap-2.5 justify-center">
        <button
          type="button"
          autoFocus
          onClick={onDecline}
          className="ui-ease flex-1 min-h-[44px] py-2.5 px-3 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-sm whitespace-nowrap border border-[var(--border-interactive)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
        >
          Từ chối
        </button>
        <button
          type="button"
          onClick={onAccept}
          className="ui-ease flex-1 min-h-[44px] py-2.5 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-sm whitespace-nowrap transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
        >
          Đồng ý hòa
        </button>
      </div>
    </ModalShell>
  );
});

DrawOfferModal.displayName = 'DrawOfferModal';


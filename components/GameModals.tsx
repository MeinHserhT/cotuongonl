'use client';

import React, { useState } from 'react';
import { Flag, Handshake, X, Trophy, ShieldAlert, Scale, Swords, Plus, Layers, BarChart3 } from 'lucide-react';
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
  opponentName,
  onAddFriend
}) => {
  if (!modalData) return null;

  const isVictory = modalData.resultType === 'victory';
  const isDefeat = modalData.resultType === 'defeat';

  return (
    <>
      <MatchResultOverlay
        type={modalData.resultType || 'victory'}
        gameMode={isOnline ? 'online' : undefined}
        currentUserUid={currentUserUid}
        opponentUid={opponentUid}
        opponentName={opponentName}
        onAddFriend={onAddFriend}
      />
      <ModalShell
        isOpen={Boolean(modalData)}
        onClose={onClose}
        size="sm"
        titleId="game-over-title"
        panelClassName={`rounded-xl p-6 text-center shadow-[var(--shadow-surface)] border bg-[var(--bg-surface)] ${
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
                  className="ui-ease flex-1 min-h-[44px] py-2 px-3 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-sm whitespace-nowrap border border-[var(--border-interactive)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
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
        className="grid grid-cols-2 gap-1 p-1 mb-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)]"
      >
        <button
          type="button"
          role="tab"
          aria-selected={rulesTab === 'standard'}
          onClick={() => setRulesTab('standard')}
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
          type="button"
          role="tab"
          aria-selected={rulesTab === 'jieqi'}
          onClick={() => setRulesTab('jieqi')}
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

      <div role="tabpanel">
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
        Xác nhận đầu hàng
      </h2>
      <p className="text-sm text-[var(--text-secondary)] mb-5 leading-relaxed">
        Bạn có chắc chắn muốn xin hàng và chịu thua ván đấu này không?
      </p>
      <div className="flex gap-2.5 justify-center">
        <button
          type="button"
          onClick={onConfirm}
          className="ui-ease flex-1 min-h-[44px] py-2.5 px-3 rounded-lg bg-[var(--text-danger-strong)] hover:opacity-90 text-[var(--text-inverse)] font-bold text-sm whitespace-nowrap transition-[opacity,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
        >
          Đầu hàng
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="ui-ease flex-1 min-h-[44px] py-2.5 px-3 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-sm whitespace-nowrap border border-[var(--border-interactive)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
        >
          Hủy bỏ
        </button>
      </div>
    </ModalShell>
  );
});

ResignModal.displayName = 'ResignModal';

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
      panelClassName="bg-[var(--bg-surface)] border border-[var(--border-strong)] rounded-xl p-6 text-center shadow-[var(--shadow-surface)] text-[var(--text-primary)]"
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
          onClick={onAccept}
          className="ui-ease flex-1 min-h-[44px] py-2.5 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-sm whitespace-nowrap transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
        >
          Đồng ý hòa
        </button>
        <button
          type="button"
          onClick={onDecline}
          className="ui-ease flex-1 min-h-[44px] py-2.5 px-3 rounded-lg bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-sm whitespace-nowrap border border-[var(--border-interactive)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
        >
          Từ chối
        </button>
      </div>
    </ModalShell>
  );
});

DrawOfferModal.displayName = 'DrawOfferModal';


'use client';

import React, { useState } from 'react';
import {
  X,
  BookOpen,
  Shield,
  Swords,
  ChevronRight,
  Flame,
  Info,
  CheckCircle2,
  Bookmark,
  Target
} from 'lucide-react';
import { OPENING_CATALOG, OpeningInfo } from '@/lib/xiangqi-openings';
import { ModalShell } from './ui/ModalShell';

interface OpeningBookModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedOpening?: OpeningInfo | null;
  onSelectOpeningForNewGame?: (openingId: string) => void;
}

export function OpeningBookModal({
  isOpen,
  onClose,
  selectedOpening: initialOpening,
  onSelectOpeningForNewGame
}: OpeningBookModalProps) {
  const openingsList = Object.values(OPENING_CATALOG);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'attack' | 'defense' | 'tactical'>('all');

  const selected: OpeningInfo =
    (selectedId ? OPENING_CATALOG[selectedId] : null) || initialOpening || openingsList[0];

  const filteredOpenings = openingsList.filter(op => {
    if (categoryFilter === 'attack') {
      return ['trung-phao', 'thuan-phao', 'nghich-phao', 'thiet-hoat-xa'].includes(op.id);
    }
    if (categoryFilter === 'defense') {
      return ['binh-phong-ma', 'phan-cung-ma', 'don-de-ma', 'phi-tuong-cuoc'].includes(op.id);
    }
    if (categoryFilter === 'tactical') {
      return ['tien-nhan-chi-lo', 'khoi-ma-cuoc', 'qua-cung-phao', 'si-giac-phao'].includes(op.id);
    }
    return true;
  });

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      titleId="opening-book-title"
      panelClassName="max-h-[82dvh] flex flex-col bg-[var(--bg-surface)] border border-[var(--border-interactive)] rounded-xl shadow-2xl text-[var(--text-primary)]"
    >
      <div className="flex items-center justify-between px-4 py-3 bg-[var(--bg-surface-subtle)] border-b border-[var(--border-default)]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[var(--accent)] flex items-center justify-center text-[var(--text-inverse)] shadow-sm">
            <BookOpen className="w-4 h-4" aria-hidden="true" />
          </div>
          <h2 id="opening-book-title" className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
            Cẩm Nang Khai Cuộc
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng cẩm nang khai cuộc"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div
        role="tablist"
        aria-label="Phân loại khai cuộc"
        className="flex items-center gap-2 px-4 sm:px-6 py-2 bg-[var(--bg-surface-subtle)] border-b border-[var(--border-default)] overflow-x-auto scrollbar-none text-xs"
      >
        <button
          type="button"
          role="tab"
          aria-selected={categoryFilter === 'all'}
          onClick={() => setCategoryFilter('all')}
          className={`min-h-[44px] px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 ${
            categoryFilter === 'all'
              ? 'bg-[var(--accent)] text-[var(--text-inverse)] font-bold shadow-xs'
              : 'bg-[var(--bg-surface)] border border-[var(--border-interactive)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-active)]'
          }`}
        >
          Tất cả thế cờ ({openingsList.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={categoryFilter === 'attack'}
          onClick={() => setCategoryFilter('attack')}
          className={`min-h-[44px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 ${
            categoryFilter === 'attack'
              ? 'bg-[var(--accent)] text-[var(--text-inverse)] font-bold shadow-xs'
              : 'bg-[var(--bg-surface)] border border-[var(--border-interactive)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-active)]'
          }`}
        >
          <Flame className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Tấn công (Pháo Đầu, Nghịch Pháo...)</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={categoryFilter === 'defense'}
          onClick={() => setCategoryFilter('defense')}
          className={`min-h-[44px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 ${
            categoryFilter === 'defense'
              ? 'bg-[var(--accent)] text-[var(--text-inverse)] font-bold shadow-xs'
              : 'bg-[var(--bg-surface)] border border-[var(--border-interactive)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-active)]'
          }`}
        >
          <Shield className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Phòng thủ (Bình Phong, Phản Cung...)</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={categoryFilter === 'tactical'}
          onClick={() => setCategoryFilter('tactical')}
          className={`min-h-[44px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-medium transition-colors shrink-0 ${
            categoryFilter === 'tactical'
              ? 'bg-[var(--accent)] text-[var(--text-inverse)] font-bold shadow-xs'
              : 'bg-[var(--bg-surface)] border border-[var(--border-interactive)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-active)]'
          }`}
        >
          <Swords className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Chiến thuật (Tiên Nhân, Phi Tượng...)</span>
        </button>
      </div>

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
        <div className="w-full md:w-72 lg:w-80 border-b md:border-b-0 md:border-r border-[var(--border-default)] overflow-y-auto max-h-56 md:max-h-none shrink-0 p-2 sm:p-3 space-y-1.5 bg-[var(--bg-surface-subtle)]">
          {filteredOpenings.map(op => {
            const isSelected = selected.id === op.id;
            return (
              <button
                key={op.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedId(op.id)}
                className={`w-full text-left p-2.5 rounded-xl transition-all flex items-center justify-between group ${
                  isSelected
                    ? 'bg-[var(--bg-surface-active)] border border-[var(--border-strong)] shadow-sm text-[var(--text-primary)]'
                    : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] border border-[var(--border-default)] text-[var(--text-secondary)]'
                }`}
              >
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-xs truncate text-[var(--text-primary)]">
                      {op.nameVn}
                    </span>
                    <span className="text-[11px] text-[var(--text-accent)] font-mono">
                      {op.nameCn}
                    </span>
                  </div>
                  <p className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                    {op.tagline}
                  </p>
                </div>
                <ChevronRight
                  aria-hidden="true"
                  className={`w-4 h-4 shrink-0 transition-transform ${
                    isSelected ? 'text-[var(--text-accent)] translate-x-0.5' : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'
                  }`}
                />
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-3 bg-[var(--bg-surface)]">
          <div className="p-3 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--border-default)] relative overflow-hidden">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                    {selected.nameVn}
                  </h3>
                  <span className="text-xs font-semibold text-[var(--text-accent)] font-serif">
                    ({selected.nameCn})
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] font-medium mt-0.5">
                  {selected.tagline}
                </p>
              </div>

              <span className="text-[11px] px-2.5 py-0.5 rounded-lg bg-[var(--bg-surface-active)] border border-[var(--border-strong)] text-[var(--text-accent)] font-semibold shrink-0">
                Độ khó: {selected.difficultyToMaster}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 text-[var(--text-accent)]" aria-hidden="true" />
              <span>Tổng quan & Bối cảnh chiến thuật</span>
            </h4>
            <p className="text-xs leading-relaxed text-[var(--text-primary)] bg-[var(--bg-surface-subtle)] p-3 rounded-lg border border-[var(--border-default)]">
              {selected.description}
            </p>
          </div>

          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-[var(--text-accent)]" aria-hidden="true" />
              <span>Nguyên tắc & Đòn đánh trọng tâm</span>
            </h4>
            <div className="bg-[var(--bg-surface-subtle)] p-3 rounded-lg border border-[var(--border-default)] space-y-2">
              {selected.principles.map((pr, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-[var(--text-primary)]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[var(--text-accent)] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{pr}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-[var(--text-primary)] uppercase tracking-wider flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[var(--text-accent)]" aria-hidden="true" />
              <span>Đối sách & Cách khắc chế</span>
            </h4>
            <p className="text-xs leading-relaxed text-[var(--text-primary)] bg-[var(--bg-surface-subtle)] p-3 rounded-lg border border-[var(--border-default)]">
              {selected.counters}
            </p>
          </div>

          {onSelectOpeningForNewGame && (
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  onSelectOpeningForNewGame(selected.id);
                  onClose();
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-xs shadow-md transition-all active:scale-95"
              >
                <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Luyện tập thế cờ này với AI</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
}


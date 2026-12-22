'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  X,
  BookOpen,
  Shield,
  Swords,
  ChevronRight,
  Flame,
  CheckCircle2,
  Bookmark,
  GraduationCap
} from 'lucide-react';
import { OPENING_CATALOG, OpeningInfo } from '@/lib/xiangqi-openings';
import { handleRovingKeyDown } from '@/hooks/useRovingFocus';
import { ModalShell } from './ui/ModalShell';

export interface OpeningBookModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedOpening?: OpeningInfo | null;
  onSelectOpeningForNewGame?: (openingId: string) => void;
}

const CATEGORY_TABS: Array<{
  id: 'all' | 'attack' | 'defense' | 'tactical';
  label: string;
  icon?: typeof Flame;
}> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'attack', label: 'Tấn công', icon: Flame },
  { id: 'defense', label: 'Phòng thủ', icon: Shield },
  { id: 'tactical', label: 'Chiến thuật', icon: Swords },
];

export function OpeningBookModal({
  isOpen,
  onClose,
  selectedOpening: initialOpening,
  onSelectOpeningForNewGame
}: OpeningBookModalProps) {
  const openingsList = Object.values(OPENING_CATALOG);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'attack' | 'defense' | 'tactical'>('all');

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

  const selected: OpeningInfo | undefined =
    (selectedId ? OPENING_CATALOG[selectedId] : null) || initialOpening || filteredOpenings[0] || openingsList[0];
  const activeTabIndex = Math.max(
    0,
    CATEGORY_TABS.findIndex((cat) => cat.id === categoryFilter)
  );

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="2xl"
      titleId="opening-book-title"
      panelClassName="max-h-[85svh] flex flex-col bg-[var(--bg-surface)] border border-[var(--border-interactive)] rounded-2xl shadow-[var(--shadow-surface)] text-[var(--text-primary)]"
    >
      <div className="flex items-center justify-between px-4 py-3 bg-[var(--bg-surface-subtle)] border-b border-[var(--border-default)] shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <BookOpen className="w-5 h-5 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
          <h2 id="opening-book-title" className="font-heading text-base sm:text-lg font-semibold text-[var(--text-primary)] leading-snug">
            Cẩm nang khai cuộc
          </h2>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng cẩm nang khai cuộc"
          className="ui-ease min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="px-4 py-2.5 bg-[var(--bg-surface-subtle)] border-b border-[var(--border-default)] shrink-0">
        <div
          role="tablist"
          aria-label="Phân loại khai cuộc"
          className="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg-surface)] overflow-x-auto scrollbar-none"
        >
          {CATEGORY_TABS.map((cat, idx) => {
            const Icon = cat.icon;
            const isSelected = categoryFilter === cat.id;
            return (
              <button
                key={cat.id}
                id={`opening-tab-${cat.id}`}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls="opening-book-panel"
                tabIndex={idx === activeTabIndex ? 0 : -1}
                onClick={() => setCategoryFilter(cat.id)}
                onKeyDown={(e) =>
                  handleRovingKeyDown(e, {
                    index: idx,
                    count: CATEGORY_TABS.length,
                    onSelect: (nextIdx) => setCategoryFilter(CATEGORY_TABS[nextIdx].id),
                  })
                }
                className={`ui-ease min-h-[44px] flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-[13px] font-semibold transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] shrink-0 whitespace-nowrap ${
                  isSelected
                    ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
                    : 'border-transparent bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                }`}
              >
                {Icon && <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />}
                <span className="tabular-nums">
                  {cat.id === 'all' ? `${cat.label} (${openingsList.length})` : cat.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div
        id="opening-book-panel"
        role="tabpanel"
        aria-labelledby={`opening-tab-${categoryFilter}`}
        className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0"
      >
        <div
          role="listbox"
          aria-label="Danh sách thế cờ khai cuộc"
          className="w-full md:w-72 lg:w-80 border-b md:border-b-0 md:border-r border-[var(--border-default)] overflow-y-auto max-h-56 md:max-h-none shrink-0 p-2 sm:p-3 space-y-1.5 bg-[var(--bg-surface-subtle)]"
        >
          {filteredOpenings.length === 0 ? (
            <div className="py-8 px-3 text-center space-y-2.5">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Không có thế cờ trong nhóm này
              </p>
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className="ui-ease min-h-[44px] px-3 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-accent)] text-[13px] font-semibold hover:bg-[var(--bg-surface-active)] transition-[color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
              >
                Xem tất cả thế cờ
              </button>
            </div>
          ) : (
            filteredOpenings.map(op => {
              const isSelected = selected?.id === op.id;
              return (
                <button
                  key={op.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => setSelectedId(op.id)}
                  className={`ui-ease w-full min-h-[44px] text-left p-2.5 rounded-lg border transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] flex items-center justify-between group ${
                    isSelected
                      ? 'bg-[var(--bg-surface-active)] border-[var(--border-strong)] text-[var(--text-primary)]'
                      : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] border-transparent text-[var(--text-secondary)]'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-baseline gap-1.5 min-w-0">
                      <span className="font-semibold text-sm truncate text-[var(--text-primary)]">
                        {op.nameVn}
                      </span>
                      <span className="text-[13px] text-[var(--text-accent)] font-serif shrink-0">
                        {op.nameCn}
                      </span>
                    </div>
                    <p className="text-[13px] text-[var(--text-muted)] truncate mt-0.5">
                      {op.tagline}
                    </p>
                  </div>
                  <ChevronRight
                    aria-hidden="true"
                    className={`ui-ease w-4 h-4 shrink-0 transition-[transform,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${
                      isSelected ? 'text-[var(--text-accent)] translate-x-0.5' : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'
                    }`}
                  />
                </button>
              );
            })
          )}
        </div>

        {selected && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-[var(--bg-surface)]">
            <div className="divide-y divide-[var(--border-default)] max-w-[65ch]">
              <div className="pb-4 space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h3 className="font-heading text-lg font-bold text-[var(--text-primary)]">
                      {selected.nameVn}
                    </h3>
                    <span className="text-sm font-serif font-medium text-[var(--text-accent)]">
                      ({selected.nameCn})
                    </span>
                  </div>
                  <span className="text-[13px] font-semibold text-[var(--text-accent)]">
                    Độ khó: {selected.difficultyToMaster}
                  </span>
                </div>
                <p className="text-sm text-[var(--text-secondary)]">
                  {selected.tagline}
                </p>
              </div>

              <div className="py-4 space-y-1.5">
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                  Tổng quan
                </h4>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  {selected.description}
                </p>
              </div>

              <div className="py-4 space-y-2">
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                  Nguyên tắc chính
                </h4>
                <ul className="space-y-2">
                  {selected.principles.map((pr, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm leading-relaxed text-[var(--text-primary)]">
                      <CheckCircle2 className="w-4 h-4 text-[var(--text-accent)] shrink-0 mt-1" aria-hidden="true" />
                      <span>{pr}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="py-4 space-y-1.5">
                <h4 className="text-sm font-semibold text-[var(--text-primary)]">
                  Cách khắc chế
                </h4>
                <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                  {selected.counters}
                </p>
              </div>

              <div className="pt-4 flex flex-wrap items-center justify-end gap-2.5">
                <Link
                  href={`/khai-cuoc/${selected.id}#luyen-tap`}
                  onClick={onClose}
                  className="ui-ease min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-semibold text-sm transition-[background-color,color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                >
                  <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Luyện từng nước</span>
                </Link>
                {onSelectOpeningForNewGame && (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectOpeningForNewGame(selected.id);
                      onClose();
                    }}
                    className="ui-ease min-h-[44px] flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-sm transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                  >
                    <Bookmark className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Luyện tập thế cờ này với máy</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </ModalShell>
  );
}


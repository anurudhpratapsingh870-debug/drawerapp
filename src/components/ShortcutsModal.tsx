import React, { useEffect, useMemo, useState } from 'react';
import {
  VELUM_SHORTCUT_CATALOG,
  ShortcutCategory,
  filterShortcuts,
} from '../utils/shortcuts';
import { IconClose, IconSearch, IconKey } from './icons/VelumIcons';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultCategory?: ShortcutCategory;
}

const CATEGORY_TABS: { id: ShortcutCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'tools', label: 'Drawing' },
  { id: 'edit', label: 'Edit & arrange' },
  { id: 'view', label: 'View & app' },
  { id: 'mouse', label: 'Mouse & touch' },
];

export function ShortcutsModal({
  isOpen,
  onClose,
  defaultCategory = 'all',
}: ShortcutsModalProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<ShortcutCategory>(defaultCategory);

  useEffect(() => {
    if (!isOpen) return;
    setCategory(defaultCategory);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [defaultCategory, isOpen, onClose]);

  const filtered = useMemo(
    () => filterShortcuts(VELUM_SHORTCUT_CATALOG, query, category),
    [category, query]
  );

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-3 sm:p-5"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Keyboard and Mouse Shortcuts Atlas"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88dvh] flex flex-col rounded-[14px] border border-[var(--velum-border)] bg-[var(--velum-surface)] shadow-2xl text-[var(--velum-ink)] overflow-hidden velum-animate-in select-none"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 sm:px-6 py-3.5 border-b border-[var(--velum-border)] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-[6px] bg-[var(--velum-ink)] text-[var(--velum-canvas)] flex items-center justify-center shrink-0">
              <IconKey className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-[15px] font-semibold tracking-tight leading-tight truncate">
                Keyboard &amp; mouse shortcuts
              </h2>
              <p className="text-[11px] text-[var(--velum-ink-muted)] truncate flex items-center gap-1.5 mt-0.5">
                <span>Press</span>
                <kbd className="px-1.5 py-0.2 rounded-[4px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] font-mono-tabular text-[11px] font-semibold text-[var(--velum-ink)]">?</kbd>
                <span>or</span>
                <kbd className="px-1.5 py-0.2 rounded-[4px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] font-mono-tabular text-[11px] font-semibold text-[var(--velum-ink)]">⌘ / Ctrl + /</kbd>
                <span className="hidden sm:inline">anytime</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Shortcuts Atlas"
            onClick={onClose}
            className="w-7 h-7 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] transition-colors cursor-pointer shrink-0"
          >
            <IconClose className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Search & Category Filters */}
        <div className="px-5 sm:px-6 py-3 border-b border-[var(--velum-border)] space-y-2.5 shrink-0 bg-[var(--velum-surface)]">
          <div className="relative flex items-center">
            <IconSearch className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-3 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search keyboard and mouse shortcuts"
              placeholder="Search shortcuts (e.g. zoom, duplicate, alt drag, fit, grid)..."
              className="w-full h-8 pl-8.5 pr-14 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)] transition-colors"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-3 text-[11px] font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
              >
                Clear
              </button>
            ) : (
              <span className="absolute right-3 text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
                {filtered.length}
              </span>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Shortcut Categories"
            className="flex items-center gap-1 p-1 rounded-[8px] bg-[var(--velum-surface-muted)] border border-[var(--velum-border)] overflow-x-auto no-scrollbar w-fit max-w-full"
          >
            {CATEGORY_TABS.map((tab) => {
              const selected = category === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={selected}
                  onClick={() => setCategory(tab.id)}
                  className={`px-3 py-1 rounded-[6px] text-[11px] whitespace-nowrap shrink-0 transition-all cursor-pointer ${
                    selected
                      ? 'bg-[var(--velum-ink)] text-[var(--velum-canvas)] font-semibold'
                      : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] font-medium'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Shortcut List */}
        <div className="flex-1 overflow-y-auto velum-thin-scroll p-3.5 sm:p-5">
          {filtered.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-semibold text-[var(--velum-ink)]">
                No shortcuts matched &ldquo;{query}&rdquo;
              </p>
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setCategory('all');
                }}
                className="text-xs font-semibold text-[var(--velum-accent)] hover:underline cursor-pointer"
              >
                Show all {VELUM_SHORTCUT_CATALOG.length} shortcuts
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-[8px] bg-[var(--velum-surface-muted)]/55 hover:bg-[var(--velum-surface-muted)] transition-colors flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold text-[var(--velum-ink)] leading-snug">
                      {item.action}
                    </div>
                    <p className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5 leading-snug">
                      {item.description}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1 shrink-0 max-w-[46%]">
                    {item.keys.map((k, idx) => (
                      <kbd
                        key={`${item.id}_k_${idx}`}
                        className="px-1.5 py-0.5 rounded-[6px] border border-[var(--velum-border-strong)] border-b-2 bg-[var(--velum-surface)] text-[11px] font-mono-tabular font-semibold text-[var(--velum-accent)] whitespace-nowrap"
                      >
                        {k}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer tip */}
        <div className="px-4 sm:px-5 py-2.5 border-t border-[var(--velum-border)]/80 bg-[var(--velum-surface-muted)]/50 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--velum-ink-muted)] shrink-0">
          <span>
            Hold <strong className="text-[var(--velum-ink)]">Alt</strong> before dragging to clone, or{' '}
            <strong className="text-[var(--velum-ink)]">Shift</strong> for axis lock &amp; 15° snap.
          </span>
          <span className="font-mono">Esc to close</span>
        </div>
      </div>
    </div>
  );
}

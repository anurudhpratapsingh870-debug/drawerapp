import React, { useMemo, useState } from 'react';
import {
  VELUM_SHORTCUT_CATALOG,
  ShortcutCategory,
  filterShortcuts,
} from '../utils/shortcuts';
import { IconSearch, IconKey } from './icons/VelumIcons';
import { CalqueGlidingTabs } from './ui/VelumPrimitives';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  EmptyState,
  Field,
  Input,
} from './ui';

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

  React.useEffect(() => {
    if (isOpen) setCategory(defaultCategory);
  }, [defaultCategory, isOpen]);

  const filtered = useMemo(
    () => filterShortcuts(VELUM_SHORTCUT_CATALOG, query, category),
    [category, query]
  );

  return (
    <Dialog open={isOpen} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        size="lg"
        aria-label="Keyboard and Mouse Shortcuts Atlas"
        className="max-w-3xl max-h-[88dvh] select-none"
      >
        <DialogHeader>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-[6px] bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] flex items-center justify-center shrink-0">
              <IconKey className="w-3.5 h-3.5" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="font-display text-[15px] truncate">
                Keyboard &amp; mouse shortcuts
              </DialogTitle>
              <DialogDescription className="text-[11.5px] flex items-center gap-1.5 mt-0.5 truncate">
                <span>Press</span>
                <kbd className="px-1.5 py-0.5 rounded-[4px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)] font-mono-tabular text-[11px] font-semibold text-[var(--velum-ink)]">
                  ?
                </kbd>
                <span>or</span>
                <kbd className="px-1.5 py-0.5 rounded-[4px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)] font-mono-tabular text-[11px] font-semibold text-[var(--velum-ink)]">
                  ⌘ / Ctrl + /
                </kbd>
                <span className="hidden sm:inline">anytime</span>
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {/* Search & Category Filters */}
        <div className="px-5 py-3 border-b border-[var(--velum-border)] space-y-2.5 shrink-0 bg-[var(--velum-surface)]">
          <Field label="Search keyboard and mouse shortcuts" labelClassName="sr-only">
            <div className="relative flex items-center">
              <IconSearch className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-3 pointer-events-none" />
              <Input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search keyboard and mouse shortcuts"
                placeholder="Search shortcuts (e.g. zoom, duplicate, alt drag, fit, grid)..."
                className="pl-8.5 pr-14 bg-[var(--velum-surface-muted)]"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-3 text-[11.5px] font-semibold text-[var(--velum-accent-brand)] hover:underline cursor-pointer"
                >
                  Clear
                </button>
              ) : (
                <span className="absolute right-3 text-[11px] font-mono-tabular tabular-nums text-[var(--velum-ink-muted)]">
                  {filtered.length}
                </span>
              )}
            </div>
          </Field>

          <CalqueGlidingTabs
            ariaLabel="Shortcut Categories"
            size="sm"
            className="overflow-x-auto no-scrollbar max-w-full"
            value={category}
            onChange={(v) => setCategory(v as ShortcutCategory)}
            items={CATEGORY_TABS.map((tab) => ({
              id: tab.id,
              label: tab.label,
            }))}
          />
        </div>

        <DialogBody className="p-4 sm:p-5">
          {filtered.length === 0 ? (
            <EmptyState
              compact
              title={`No shortcuts matched "${query}"`}
              description="Clear your search or switch to All categories to browse every studio shortcut."
              actionLabel={`Show all ${VELUM_SHORTCUT_CATALOG.length} shortcuts`}
              onAction={() => {
                setQuery('');
                setCategory('all');
              }}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-[8px] bg-[var(--velum-surface-muted)]/55 hover:bg-[var(--velum-surface-muted)] transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-semibold text-[var(--velum-ink)] leading-snug">
                      {item.action}
                    </div>
                    <p className="text-[11.5px] text-[var(--velum-ink-muted)] mt-0.5 leading-snug">
                      {item.description}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-1 shrink-0 max-w-[46%]">
                    {item.keys.map((k, idx) => (
                      <kbd
                        key={`${item.id}_k_${idx}`}
                        className="px-1.5 py-0.5 rounded-[4px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[11px] font-mono-tabular font-semibold text-[var(--velum-accent-brand)] whitespace-nowrap shadow-[0_1px_0_var(--velum-border)]"
                      >
                        {k}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </DialogBody>

        <DialogFooter className="justify-between text-[11.5px] text-[var(--velum-ink-muted)]">
          <span>
            Hold <strong className="text-[var(--velum-ink)]">Alt</strong> before dragging to clone, or{' '}
            <strong className="text-[var(--velum-ink)]">Shift</strong> for axis lock &amp; 15° snap.
          </span>
          <div className="flex items-center gap-3">
            <span className="font-mono">Esc to close</span>
            <Button variant="secondary" size="xs" onClick={onClose}>
              Done
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

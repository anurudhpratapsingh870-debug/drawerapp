import * as React from 'react';
import { Command } from 'cmdk';
import { motion, useReducedMotion } from 'motion/react';
import { Search, X } from 'lucide-react';
import { cn } from '../../utils/cn';
import { VelumKbd } from './VelumPrimitives';

export interface CommandPaletteItem {
  id: string;
  group: string;
  title: string;
  subtitle?: string;
  shortcut?: string;
  icon?: React.ReactNode;
  disabled?: boolean;
  testId?: string;
  onSelect: () => void;
}

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  query: string;
  onQueryChange: (next: string) => void;
  items: CommandPaletteItem[];
  placeholder?: string;
  ariaLabel?: string;
  emptyTitle?: string;
  emptyDescription?: string;
  dialogTestId?: string;
  inputTestId?: string;
  footerLeft?: React.ReactNode;
  footerRight?: React.ReactNode;
  headerExtra?: React.ReactNode;
}

/**
 * Production command palette powered by `cmdk` with preserved external filtering,
 * roving keyboard navigation, ARIA combobox/listbox semantics, and focus restoration.
 */
export function CommandPalette({
  isOpen,
  onClose,
  query,
  onQueryChange,
  items,
  placeholder = 'Search commands, boards, or jump anywhere…',
  ariaLabel = 'Command palette',
  emptyTitle = 'No matching commands or files',
  emptyDescription = 'Try a different keyword or press Escape to close.',
  dialogTestId,
  inputTestId,
  footerLeft,
  footerRight,
  headerExtra,
}: CommandPaletteProps) {
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const triggerRestoreRef = React.useRef<HTMLElement | null>(null);
  const reducedMotion = useReducedMotion();

  React.useEffect(() => {
    if (isOpen) {
      triggerRestoreRef.current = document.activeElement as HTMLElement | null;
      const id = window.setTimeout(() => inputRef.current?.focus(), 16);
      return () => window.clearTimeout(id);
    } else if (triggerRestoreRef.current && typeof triggerRestoreRef.current.focus === 'function') {
      const el = triggerRestoreRef.current;
      triggerRestoreRef.current = null;
      window.setTimeout(() => el.focus(), 0);
    }
  }, [isOpen]);

  const grouped = React.useMemo(() => {
    const groups: Array<{ group: string; entries: CommandPaletteItem[] }> = [];
    const byName = new Map<string, CommandPaletteItem[]>();
    for (const item of items) {
      const existing = byName.get(item.group);
      if (existing) {
        existing.push(item);
      } else {
        const list = [item];
        byName.set(item.group, list);
        groups.push({ group: item.group, entries: list });
      }
    }
    return groups;
  }, [items]);

  if (!isOpen) return null;

  return (
    <motion.div
      initial={reducedMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={reducedMotion ? { duration: 0 } : { duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
      className="fixed inset-0 z-[120] flex items-start justify-center pt-[10vh] sm:pt-[14vh] px-3 sm:px-4 bg-[var(--overlay-scrim)] backdrop-blur-[2px]"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        data-testid={dialogTestId}
        initial={reducedMotion ? false : { opacity: 0, scale: 0.97, y: -8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={
          reducedMotion
            ? { duration: 0 }
            : { type: 'spring', stiffness: 520, damping: 38, mass: 0.7 }
        }
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            onClose();
          }
        }}
        className={cn(
          'w-full max-w-[560px] overflow-hidden rounded-[12px]',
          'bg-[var(--velum-surface)] text-[var(--velum-ink)] border border-[var(--velum-border)] shadow-[var(--shadow-l3)]'
        )}
      >
        <Command label={ariaLabel} shouldFilter={false} loop className="flex flex-col">
          {/* Search header */}
          <div className="flex items-center gap-2.5 border-b border-[var(--velum-border)] px-3.5 py-2.5">
            <Search className="size-4 shrink-0 text-[var(--velum-ink-muted)]" aria-hidden="true" />
            <Command.Input
              ref={inputRef}
              value={query}
              data-testid={inputTestId}
              onValueChange={onQueryChange}
              placeholder={placeholder}
              aria-label={ariaLabel}
              className="calque-seamless-input min-w-0 flex-1 bg-transparent text-[13.5px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none"
            />
            {headerExtra}
            {query && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  onQueryChange('');
                  inputRef.current?.focus();
                }}
                className="inline-flex size-6 items-center justify-center rounded-[6px] text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-brand)]"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            )}
            <VelumKbd>Esc</VelumKbd>
          </div>

          {/* Results list */}
          <Command.List className="max-h-[56vh] sm:max-h-[380px] overflow-y-auto velum-thin-scroll p-1.5">
            {items.length === 0 ? (
              <div className="px-4 py-10 text-center flex flex-col items-center gap-1">
                <div className="text-[13.5px] font-medium text-[var(--velum-ink)]">
                  {emptyTitle}
                </div>
                <div className="text-[12.5px] text-[var(--velum-ink-muted)]">
                  {emptyDescription}
                </div>
              </div>
            ) : (
              grouped.map((grp) => (
                <Command.Group
                  key={grp.group}
                  heading={grp.group}
                  className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[11px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-[0.06em] [&_[cmdk-group-heading]]:text-[var(--velum-ink-muted)]"
                >
                  {grp.entries.map((item) => (
                    <Command.Item
                      key={item.id}
                      value={`${item.id} ${item.title} ${item.subtitle || ''}`}
                      disabled={item.disabled}
                      data-testid={item.testId}
                      onSelect={() => {
                        if (!item.disabled) item.onSelect();
                      }}
                      className={cn(
                        'flex w-full items-center justify-between gap-3 rounded-[8px] px-2.5 py-2 text-left text-[13px] cursor-pointer select-none',
                        'text-[var(--velum-ink)] transition-colors duration-100',
                        'data-[selected=true]:bg-[var(--velum-accent-brand-soft)] data-[selected=true]:text-[var(--velum-ink)]',
                        'data-[disabled=true]:pointer-events-none data-[disabled=true]:text-[var(--velum-ink-muted)]'
                      )}
                    >
                      <span className="flex min-w-0 flex-1 items-center gap-2.5">
                        {item.icon && (
                          <span className="inline-flex size-5 shrink-0 items-center justify-center text-[var(--velum-ink-secondary)]">
                            {item.icon}
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium leading-tight">
                            {item.title}
                          </span>
                          {item.subtitle && (
                            <span className="mt-0.5 block truncate text-[12px] text-[var(--velum-ink-muted)]">
                              {item.subtitle}
                            </span>
                          )}
                        </span>
                      </span>
                      {item.shortcut && <VelumKbd className="shrink-0">{item.shortcut}</VelumKbd>}
                    </Command.Item>
                  ))}
                </Command.Group>
              ))
            )}
          </Command.List>

          {/* Footer hints */}
          {(footerLeft || footerRight) && (
            <div className="flex items-center justify-between gap-3 border-t border-[var(--velum-border)] bg-[var(--velum-surface-subtle)] px-3.5 py-2 text-[11.5px] text-[var(--velum-ink-muted)]">
              <div className="flex items-center gap-2 min-w-0 truncate">{footerLeft}</div>
              <div className="flex items-center gap-2 shrink-0">{footerRight}</div>
            </div>
          )}
        </Command>
      </motion.div>
    </motion.div>
  );
}

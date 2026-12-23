import React, { useEffect, useMemo, useRef, useState } from 'react';
import { IconClose, IconSearch } from '../icons/VelumIcons';
import { AtlasCommandItem, filterAtlasCommands } from './atlasUiUtils';

interface AtlasCommandPaletteProps {
  open: boolean;
  items: AtlasCommandItem[];
  onClose: () => void;
}

export function AtlasCommandPalette({ open, items, onClose }: AtlasCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => filterAtlasCommands(items, query), [items, query]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      window.setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    if (activeIndex >= filtered.length) {
      setActiveIndex(Math.max(0, filtered.length - 1));
    }
  }, [activeIndex, filtered.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        onClose();
        return;
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((idx) => (filtered.length === 0 ? 0 : (idx + 1) % filtered.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((idx) =>
          filtered.length === 0 ? 0 : (idx - 1 + filtered.length) % filtered.length
        );
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        const chosen = filtered[activeIndex];
        onClose();
        chosen.onRun();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [activeIndex, filtered, onClose, open]);

  if (!open) return null;

  const groups: AtlasCommandItem['group'][] = ['Views', 'Actions', 'Modes', 'Templates'];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] flex items-start justify-center pt-[12vh] px-4"
      onClick={onClose}
      data-testid="atlas-command-palette-overlay"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Atlas quick actions"
        data-testid="atlas-command-palette"
        onClick={(e) => e.stopPropagation()}
        className="atlas-opaque-dialog w-full max-w-lg rounded-[10px] text-[var(--velum-ink)] border border-[var(--velum-border-strong)] shadow-[0_24px_60px_rgba(15,23,42,0.28)] overflow-hidden"
      >
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 border-b border-[var(--velum-border)]">
          <IconSearch size={14} className="text-[var(--velum-ink-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            data-testid="atlas-command-palette-input"
            placeholder="Jump to view, template, or action…"
            className="flex-1 min-w-0 bg-transparent text-[13px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center px-1.5 h-5 rounded-[4px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] font-mono text-[10px] text-[var(--velum-ink-muted)]">
            Esc
          </kbd>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick actions"
            className="calque-icon-btn !w-6 !h-6"
          >
            <IconClose size={12} />
          </button>
        </div>

        <div className="max-h-[56vh] overflow-y-auto velum-thin-scroll py-1.5">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-[12px] text-[var(--velum-ink-muted)]">
              No matching Atlas commands for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            groups.map((groupName) => {
              const groupItems = filtered.filter((item) => item.group === groupName);
              if (groupItems.length === 0) return null;
              return (
                <div key={groupName} className="px-1.5 pb-1.5">
                  <div className="px-2.5 py-1 text-[11px] font-medium text-[var(--velum-ink-muted)]">
                    {groupName}
                  </div>
                  {groupItems.map((item) => {
                    const flatIdx = filtered.indexOf(item);
                    const isActive = flatIdx === activeIndex;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        data-testid={`atlas-cmd-${item.id}`}
                        onMouseEnter={() => setActiveIndex(flatIdx)}
                        onClick={() => {
                          onClose();
                          item.onRun();
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-[6px] flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                          isActive
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
                            : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-medium truncate">{item.label}</div>
                          {item.description && (
                            <div
                              className={`text-[11px] truncate ${
                                isActive
                                  ? 'text-[var(--velum-accent-ink)]/80'
                                  : 'text-[var(--velum-ink-muted)]'
                              }`}
                            >
                              {item.description}
                            </div>
                          )}
                        </div>
                        {item.shortcut && (
                          <kbd className="shrink-0 px-1.5 h-5 inline-flex items-center rounded-[4px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] font-mono text-[10.5px] text-[var(--velum-ink-muted)]">
                            {item.shortcut}
                          </kbd>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

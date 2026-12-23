import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  SCHEMA_ACTION_GROUP_LABELS,
  loadRecentCommandIds,
  saveRecentCommandId,
  type SchemaActionItem,
  type SchemaActionRegistry,
} from '../../../utils/schemaActionRegistry';
import { playTactileSound } from '../../../utils/tactileSound';

export interface SchemaCommandPaletteProps {
  open: boolean;
  registry: SchemaActionRegistry;
  onClose: () => void;
}

/**
 * Exact `560px` Eraser.io `⌘K` Command Palette driven exclusively by `SchemaActionRegistry`
 * with fuzzy ranking, recent commands, and wrapping keyboard navigation.
 */
export function SchemaCommandPalette({
  open,
  registry,
  onClose,
}: SchemaCommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const [recentIds, setRecentIds] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIdx(0);
    setRecentIds(loadRecentCommandIds());
    setTimeout(() => inputRef.current?.focus(), 20);
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onEsc, true);
    return () => window.removeEventListener('keydown', onEsc, true);
  }, [open, onClose]);

  const { rows, recentCount } = useMemo(() => {
    const q = query.trim();
    if (q) {
      return { rows: registry.search(q), recentCount: 0 };
    }
    const all = registry.getAll();
    const byId = new Map<string, SchemaActionItem>(all.map((item) => [item.id, item]));
    const recents = recentIds
      .map((id) => byId.get(id))
      .filter((item): item is SchemaActionItem => Boolean(item));
    const recentSet = new Set(recents.map((item) => item.id));
    const rest = all.filter((item) => !recentSet.has(item.id));
    return { rows: [...recents, ...rest], recentCount: recents.length };
  }, [registry, query, recentIds]);

  const runAction = (action: SchemaActionItem) => {
    if (action.isDisabled?.()) return;
    playTactileSound('nav');
    setRecentIds(saveRecentCommandId(action.id));
    action.execute();
    onClose();
  };

  if (!open) return null;

  return (
    <div
      data-testid="schema-command-palette-backdrop"
      onClick={onClose}
      className="oc-command-overlay fixed inset-0 z-[90] flex items-start justify-center pt-[14vh] px-4 bg-black/40"
    >
      <div
        data-testid="schema-command-palette"
        role="dialog"
        aria-label="Schema Studio Command Palette"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
          }
          if (e.key === 'ArrowDown' && rows.length > 0) {
            e.preventDefault();
            setActiveIdx((i) => (i + 1) % rows.length);
          }
          if (e.key === 'ArrowUp' && rows.length > 0) {
            e.preventDefault();
            setActiveIdx((i) => (i - 1 + rows.length) % rows.length);
          }
          if (e.key === 'Enter' && rows[activeIdx]) {
            e.preventDefault();
            runAction(rows[activeIdx]);
          }
        }}
        style={{
          width: 'min(560px, 100%)',
          boxShadow: 'var(--shadow-popover)',
        }}
        className="oc-command-dialog oc-floating-paper !rounded-[20px] overflow-hidden text-[var(--text-primary)]"
      >
        <div className="p-3.5 border-b border-[var(--border-hairline)] flex items-center gap-2.5">
          <svg width="15" height="15" viewBox="0 0 24 24" className="text-[var(--text-subtle)] shrink-0">
            <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            placeholder="Search Schema Studio commands..."
            className="flex-1 bg-transparent text-[13.5px] text-[var(--text-primary)] placeholder:text-[var(--text-subtle)] focus:outline-none focus-visible:!outline-none focus-visible:!shadow-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="px-2.5 h-6.5 rounded-full bg-[var(--bg-subtle)] text-[10.5px] font-mono text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            ESC
          </button>
        </div>

        <div className="max-h-[360px] overflow-y-auto p-2 space-y-0.5">
          {rows.length === 0 ? (
            <div className="py-10 text-center text-[12.5px] text-[var(--text-muted)]">
              No commands match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            rows.map((action, idx) => (
              <React.Fragment key={action.id}>
                {recentCount > 0 && idx === 0 && (
                  <div className="px-3 pt-1.5 pb-1 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)]">
                    Recent
                  </div>
                )}
                {recentCount > 0 && idx === recentCount && (
                  <div className="px-3 pt-2.5 pb-1 font-mono text-[10px] uppercase tracking-[0.06em] text-[var(--text-muted)] border-t border-[var(--border-hairline)] mt-1">
                    All Commands
                  </div>
                )}
                <button
                  type="button"
                  disabled={action.isDisabled?.()}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => runAction(action)}
                  className={`w-full h-9 px-3 rounded-[12px] flex items-center justify-between text-left cursor-pointer transition-colors disabled:opacity-45 ${
                    idx === activeIdx
                      ? 'bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[13px] font-medium truncate">{action.label}</span>
                    <span className="text-[11px] text-[var(--text-muted)] shrink-0">
                      {SCHEMA_ACTION_GROUP_LABELS[action.group]}
                    </span>
                    {action.planGate && (
                      <span className="px-2 py-0.5 rounded-full bg-[var(--accent-amber-soft)] text-[var(--accent-amber)] font-mono text-[10px] font-semibold uppercase">
                        {action.planGate}
                      </span>
                    )}
                  </div>
                  {action.shortcut && (
                    <span className="font-mono text-[10.5px] text-[var(--text-muted)] shrink-0 tracking-tight">
                      {action.shortcut.join(' ')}
                    </span>
                  )}
                </button>
              </React.Fragment>
            ))
          )}
        </div>
        <div className="px-4 py-2.5 border-t border-[var(--border-hairline)] bg-[var(--bg-surface-low)] flex items-center justify-between text-[10.5px] text-[var(--text-muted)]">
          <span>↑↓ Navigate · Enter Run · Esc Close</span>
          <span className="font-mono tabular-nums">{rows.length} {rows.length === 1 ? 'action' : 'actions'}</span>
        </div>
      </div>
    </div>
  );
}

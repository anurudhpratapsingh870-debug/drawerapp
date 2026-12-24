import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  Layers,
  LayoutTemplate,
  Code2,
  FileText,
  Download,
  Play,
  Sun,
  Moon,
  Plus,
  Copy,
  ImagePlus,
  ShieldCheck,
  Boxes,
  CornerDownLeft,
  X,
} from 'lucide-react';
import { HdNavBadge } from '../icons/HdUiIcons';

export interface FrameQuickAction {
  id: string;
  label: string;
  category: 'AI & Generation' | 'Design & Layout' | 'Templates & Import' | 'System & Export' | 'Pages';
  shortcut?: string;
  keywords?: string;
  icon?: 'ai' | 'layers' | 'template' | 'code' | 'doc' | 'export' | 'play' | 'light' | 'dark' | 'plus' | 'copy' | 'ref' | 'a11y' | 'component';
  onRun: () => void;
}

interface FrameCommandPaletteProps {
  open: boolean;
  onClose: () => void;
  actions: FrameQuickAction[];
}

function renderActionIcon(kind: FrameQuickAction['icon']) {
  const cls = 'h-3.5 w-3.5 shrink-0 opacity-75';
  switch (kind) {
    case 'ai': return <HdNavBadge id="ai" size={14} />;
    case 'layers': return <Layers className={cls} />;
    case 'template': return <LayoutTemplate className={cls} />;
    case 'code': return <Code2 className={cls} />;
    case 'doc': return <FileText className={cls} />;
    case 'export': return <Download className={cls} />;
    case 'play': return <Play className={cls} />;
    case 'light': return <Sun className={cls} />;
    case 'dark': return <Moon className={cls} />;
    case 'plus': return <Plus className={cls} />;
    case 'copy': return <Copy className={cls} />;
    case 'ref': return <ImagePlus className={cls} />;
    case 'a11y': return <ShieldCheck className={cls} />;
    case 'component': return <Boxes className={cls} />;
    default: return <Search className={cls} />;
  }
}

export const FrameCommandPalette: React.FC<FrameCommandPaletteProps> = ({
  open,
  onClose,
  actions,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        (a.keywords || '').toLowerCase().includes(q)
    );
  }, [actions, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(filtered.length - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        e.preventDefault();
        const act = filtered[activeIndex];
        onClose();
        act.onRun();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, filtered, activeIndex, onClose]);

  if (!open) return null;

  const grouped: { category: string; items: { action: FrameQuickAction; idx: number }[] }[] = [];
  const catIndex = new Map<string, number>();
  filtered.forEach((action, idx) => {
    const existing = catIndex.get(action.category);
    if (existing !== undefined) {
      grouped[existing].items.push({ action, idx });
    } else {
      catIndex.set(action.category, grouped.length);
      grouped.push({ category: action.category, items: [{ action, idx }] });
    }
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/35 pt-[12vh] backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Quick Actions"
    >
      <div className="oc-command-dialog flex max-h-[68vh] w-full max-w-[540px] flex-col overflow-hidden border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-xl">
        <div className="flex items-center gap-2.5 border-b border-[var(--velum-border)] px-3.5 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--velum-ink-muted)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search actions, templates, layout tools, or exports…"
            className="w-full bg-transparent text-[13px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[5px] text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)]"
            aria-label="Close quick actions"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <div className="px-3 py-8 text-center text-[12px] text-[var(--velum-ink-muted)]">
              No matching actions for “{query}”.
            </div>
          ) : (
            grouped.map((group) => (
              <div key={group.category} className="mb-1.5 last:mb-0">
                <div className="px-2.5 py-1 text-[10.5px] font-medium text-[var(--velum-ink-muted)]">
                  {group.category}
                </div>
                {group.items.map(({ action, idx }) => {
                  const selected = idx === activeIndex;
                  return (
                    <button
                      key={action.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        onClose();
                        action.onRun();
                      }}
                      className={`flex w-full items-center justify-between gap-2 rounded-[6px] px-2.5 py-2 text-left text-[12.5px] transition-colors ${
                        selected
                          ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)]'
                          : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5 truncate">
                        {renderActionIcon(action.icon)}
                        <span className="truncate font-medium">{action.label}</span>
                      </span>
                      {action.shortcut ? (
                        <kbd className="shrink-0 rounded-[4px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--velum-ink-muted)]">
                          {action.shortcut}
                        </kbd>
                      ) : selected ? (
                        <CornerDownLeft className="h-3 w-3 shrink-0 opacity-60" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/50 px-3.5 py-1.5 text-[10.5px] text-[var(--velum-ink-muted)]">
          <span>Use ↑ ↓ to navigate, Enter to run</span>
          <span className="font-mono">⌘K / ⌘/</span>
        </div>
      </div>
    </div>
  );
};

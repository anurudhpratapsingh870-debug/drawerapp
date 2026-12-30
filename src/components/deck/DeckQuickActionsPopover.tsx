import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Circle,
  FilePlus2,
  Frame,
  GitBranch,
  LayoutGrid,
  Minus,
  PieChart,
  Search,
  Sparkles,
  Square,
  Table2,
  Type,
  Wand2,
} from 'lucide-react';
import { Badge, Input } from '@/src/components/ui';

export type DeckQuickActionId =
  | 'text'
  | 'rect'
  | 'circle'
  | 'line'
  | 'arrow'
  | 'pie-chart'
  | 'bar-chart'
  | 'table'
  | 'swot-diagram'
  | 'flowchart-diagram'
  | 'photo-frame'
  | 'add-page'
  | 'tidy-up'
  | 'magic-design';

export interface DeckQuickActionDef {
  id: DeckQuickActionId;
  label: string;
  category: 'Insert' | 'Diagram' | 'Canvas';
  keywords: string[];
  shortcut?: string;
  icon: React.ReactNode;
}

export const DECK_QUICK_ACTIONS: DeckQuickActionDef[] = [
  {
    id: 'text',
    label: 'Add Text',
    category: 'Insert',
    keywords: ['text', 'heading', 'type', 'paragraph', 'title'],
    shortcut: 'T',
    icon: <Type className="w-4 h-4" strokeWidth={1.6} />,
  },
  {
    id: 'rect',
    label: 'Rectangle',
    category: 'Insert',
    keywords: ['rectangle', 'box', 'shape', 'card'],
    shortcut: 'R',
    icon: <Square className="w-4 h-4" strokeWidth={1.6} />,
  },
  {
    id: 'circle',
    label: 'Circle',
    category: 'Insert',
    keywords: ['circle', 'ellipse', 'oval', 'shape'],
    shortcut: 'C',
    icon: <Circle className="w-4 h-4" strokeWidth={1.6} />,
  },
  {
    id: 'line',
    label: 'Line',
    category: 'Insert',
    keywords: ['line', 'divider', 'rule', 'stroke'],
    shortcut: 'L',
    icon: <Minus className="w-4 h-4" strokeWidth={1.6} />,
  },
  {
    id: 'arrow',
    label: 'Arrow',
    category: 'Insert',
    keywords: ['arrow', 'connector', 'pointer', 'vector'],
    icon: <ArrowRight className="w-4 h-4" strokeWidth={1.6} />,
  },
  {
    id: 'pie-chart',
    label: 'Pie Chart',
    category: 'Insert',
    keywords: ['pie', 'chart', 'donut', 'graph', 'data'],
    icon: <PieChart className="w-4 h-4" strokeWidth={1.6} />,
  },
  {
    id: 'bar-chart',
    label: 'Bar Chart',
    category: 'Insert',
    keywords: ['bar', 'column', 'chart', 'graph', 'data'],
    icon: <BarChart3 className="w-4 h-4" strokeWidth={1.6} />,
  },
  {
    id: 'table',
    label: 'Table',
    category: 'Insert',
    keywords: ['table', 'grid', 'spreadsheet', 'rows'],
    icon: <Table2 className="w-4 h-4" strokeWidth={1.6} />,
  },
  {
    id: 'swot-diagram',
    label: 'SWOT Diagram',
    category: 'Diagram',
    keywords: ['swot', 'diagram', 'matrix', 'quadrant', 'strategy'],
    icon: <LayoutGrid className="w-4 h-4" strokeWidth={1.6} />,
  },
  {
    id: 'flowchart-diagram',
    label: 'Flowchart Diagram',
    category: 'Diagram',
    keywords: ['flowchart', 'diagram', 'process', 'steps', 'nodes'],
    icon: <GitBranch className="w-4 h-4" strokeWidth={1.6} />,
  },
  {
    id: 'photo-frame',
    label: 'Photo Frame',
    category: 'Insert',
    keywords: ['photo', 'frame', 'image', 'drop', 'mask'],
    icon: <Frame className="w-4 h-4" strokeWidth={1.6} />,
  },
  {
    id: 'add-page',
    label: 'Add Page',
    category: 'Canvas',
    keywords: ['page', 'slide', 'new', 'insert'],
    icon: <FilePlus2 className="w-4 h-4" strokeWidth={1.6} />,
  },
  {
    id: 'tidy-up',
    label: 'Tidy Up',
    category: 'Canvas',
    keywords: ['tidy', 'align', 'distribute', 'clean', 'arrange'],
    icon: <Wand2 className="w-4 h-4" strokeWidth={1.6} />,
  },
  {
    id: 'magic-design',
    label: 'Magic Design',
    category: 'Canvas',
    keywords: ['magic', 'design', 'ai', 'layout', 'variants'],
    icon: <Sparkles className="w-4 h-4 text-[var(--velum-accent-brand)]" strokeWidth={1.6} />,
  },
];

export interface DeckQuickActionsPopoverProps {
  open: boolean;
  anchorPosition?: { clientX: number; clientY: number } | null;
  canvasPosition?: { x: number; y: number } | null;
  onSelectAction: (actionId: DeckQuickActionId, canvasPos?: { x: number; y: number } | null) => void;
  onClose: () => void;
}

export function DeckQuickActionsPopover({
  open,
  anchorPosition,
  canvasPosition,
  onSelectAction,
  onClose,
}: DeckQuickActionsPopoverProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return DECK_QUICK_ACTIONS;
    return DECK_QUICK_ACTIONS.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.keywords.some((kw) => kw.includes(q))
    );
  }, [query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      return;
    }
    const timer = window.setTimeout(() => inputRef.current?.focus(), 10);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onOutsidePointer = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('pointerdown', onOutsidePointer, true);
    window.addEventListener('keydown', onEsc, true);
    return () => {
      window.removeEventListener('pointerdown', onOutsidePointer, true);
      window.removeEventListener('keydown', onEsc, true);
    };
  }, [onClose, open]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLElement>(
      `[data-action-idx="${activeIndex}"]`
    );
    activeEl?.scrollIntoView({ block: 'nearest' });
  }, [activeIndex, open]);

  if (!open) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const width = Math.min(340, Math.max(260, vw - 24));
  const estHeight = 360;

  const left = anchorPosition
    ? Math.max(12, Math.min(vw - width - 12, anchorPosition.clientX))
    : Math.round((vw - width) / 2);
  const top = anchorPosition
    ? Math.max(12, Math.min(vh - estHeight - 12, anchorPosition.clientY))
    : Math.round(Math.max(72, (vh - estHeight) / 3));

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length > 0) {
        setActiveIndex((prev) => (prev + 1) % filtered.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length > 0) {
        setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
      }
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveIndex(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      if (filtered.length > 0) setActiveIndex(filtered.length - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const target = filtered[activeIndex];
      if (target) {
        onSelectAction(target.id, canvasPosition);
        onClose();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      onClose();
    }
  };

  const activeItem = filtered[activeIndex];

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-label="Magic quick actions"
      data-testid="deck-quick-actions-popover"
      onKeyDown={handleKeyDown}
      className="fixed z-[75] rounded-[12px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-[var(--shadow-l3)] overflow-hidden transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
      style={{ left: `${left}px`, top: `${top}px`, width: `${width}px` }}
    >
      <div className="flex items-center gap-2 px-3 py-2 border-b border-[var(--velum-border)] bg-[var(--velum-surface)]">
        <Search className="w-4 h-4 text-[var(--velum-ink-muted)] shrink-0" strokeWidth={1.6} />
        <Input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search actions, shapes, diagrams…"
          aria-label="Filter quick actions"
          aria-autocomplete="list"
          aria-controls="deck-quick-actions-list"
          aria-activedescendant={activeItem ? `deck-qa-${activeItem.id}` : undefined}
          className="h-8 border-0 bg-transparent px-0 text-[13px] shadow-none focus-visible:ring-0"
        />
        <Badge variant="neutral" className="font-mono text-[10.5px] tabular-nums shrink-0">
          /
        </Badge>
      </div>

      <div
        id="deck-quick-actions-list"
        ref={listRef}
        role="listbox"
        aria-label="Quick action commands"
        className="max-h-[272px] overflow-y-auto p-1.5 space-y-0.5 velum-thin-scroll"
      >
        {filtered.length === 0 ? (
          <div className="px-3 py-6 text-center space-y-2">
            <div className="text-[12.5px] text-[var(--velum-ink-muted)]">
              No actions match &ldquo;{query}&rdquo;
            </div>
            <button
              type="button"
              onClick={() => setQuery('')}
              className="h-7 px-2.5 rounded-[6px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface-muted)] text-[12px] font-medium text-[var(--velum-ink)] hover:bg-[var(--velum-surface-hover)] cursor-pointer"
            >
              Reset search
            </button>
          </div>
        ) : (
          filtered.map((item, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={item.id}
                id={`deck-qa-${item.id}`}
                data-action-idx={idx}
                data-testid={`deck-qa-item-${item.id}`}
                role="option"
                aria-selected={isActive}
                type="button"
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => {
                  onSelectAction(item.id, canvasPosition);
                  onClose();
                }}
                className={`w-full min-h-[36px] px-2.5 py-1.5 rounded-[8px] flex items-center justify-between gap-2 text-left cursor-pointer transition-colors duration-100 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${
                  isActive
                    ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                    : 'text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0 opacity-85">{item.icon}</span>
                  <span className="text-[13px] font-medium truncate">{item.label}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[11px] text-[var(--velum-ink-muted)]">{item.category}</span>
                  {item.shortcut && (
                    <kbd className="px-1.5 py-0.5 rounded-[3px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)] font-mono text-[10px] tabular-nums text-[var(--velum-ink-secondary)]">
                      {item.shortcut}
                    </kbd>
                  )}
                </span>
              </button>
            );
          })
        )}
      </div>

      <div className="px-3 py-1.5 border-t border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/55 flex items-center justify-between text-[11px] text-[var(--velum-ink-muted)]">
        <span>↑↓ Navigate · ↵ Insert · Esc Close</span>
        <span className="tabular-nums">{filtered.length} commands</span>
      </div>
    </div>
  );
}

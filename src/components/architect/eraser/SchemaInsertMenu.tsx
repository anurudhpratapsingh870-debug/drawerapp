import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Code2,
  Database,
  Frame,
  GitBranch,
  Globe,
  Image as ImageIcon,
  Laptop,
  Network,
  Search,
  Shapes,
  Smartphone,
  Sparkles,
  Table2,
  Tablet,
  Terminal,
  Workflow,
} from 'lucide-react';
import type { DeviceFrameKind } from './SchemaDeviceFrames';
import { fuzzyScoreText } from '../../../utils/schemaActionRegistry';

export interface SchemaInsertItem {
  id: string;
  label: string;
  description: string;
  category: 'AI & Diagrams' | 'Structures' | 'Media & Frames' | 'Code';
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export interface SchemaInsertMenuProps {
  open: boolean;
  onClose: () => void;
  onInsertDslTemplate: (kind: 'cloud-architecture-diagram' | 'flowchart-diagram' | 'entity-relationship-diagram' | 'sequence-diagram' | 'bpmn-diagram') => void;
  onOpenCatalog?: () => void;
  onInsertZone: () => void;
  onInsertErd: () => void;
  onOpenIconPicker: () => void;
  onUploadImage: () => void;
  onInsertDeviceFrame: (kind: DeviceFrameKind) => void;
  onOpenAi: () => void;
  onOpenCode: () => void;
}

const CATEGORY_ORDER: SchemaInsertItem['category'][] = [
  'AI & Diagrams',
  'Structures',
  'Media & Frames',
  'Code',
];

/**
 * Exact `340×440px` Eraser.io `/` Insert Menu with icons, grouped headers,
 * fuzzy search, and keyboard navigation footer.
 */
export function SchemaInsertMenu({
  open,
  onClose,
  onInsertDslTemplate,
  onOpenCatalog,
  onInsertZone,
  onInsertErd,
  onOpenIconPicker,
  onUploadImage,
  onInsertDeviceFrame,
  onOpenAi,
  onOpenCode,
}: SchemaInsertMenuProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items: SchemaInsertItem[] = useMemo(
    () => [
      { id: 'ai', label: 'AI Chat / Diagram', description: 'Generate or edit with agent', category: 'AI & Diagrams', hint: '⌘J', icon: Sparkles, onSelect: onOpenAi },
      ...(onOpenCatalog
        ? [{ id: 'catalog', label: 'Diagram Catalog', description: 'Curated Cloud, ERD, BPMN & Sequence', category: 'AI & Diagrams' as const, hint: 'LIB', icon: Shapes, onSelect: onOpenCatalog }]
        : []),
      { id: 'arch', label: 'Cloud Architecture', description: 'Diagram as code · AWS, Azure, GCP', category: 'AI & Diagrams', hint: 'VPC', icon: Network, onSelect: () => onInsertDslTemplate('cloud-architecture-diagram') },
      { id: 'flow', label: 'Flow Chart', description: 'Decision trees & process steps', category: 'AI & Diagrams', hint: 'DSL', icon: GitBranch, onSelect: () => onInsertDslTemplate('flowchart-diagram') },
      { id: 'erd-dsl', label: 'Entity Relationship', description: 'Database schemas & relations', category: 'AI & Diagrams', hint: 'SQL', icon: Database, onSelect: () => onInsertDslTemplate('entity-relationship-diagram') },
      { id: 'seq', label: 'Sequence Diagram', description: 'Service messages over time', category: 'AI & Diagrams', hint: 'RPC', icon: ArrowLeftRight, onSelect: () => onInsertDslTemplate('sequence-diagram') },
      { id: 'bpmn', label: 'BPMN Swimlane', description: 'Pools, lanes & business flows', category: 'AI & Diagrams', hint: 'BPM', icon: Workflow, onSelect: () => onInsertDslTemplate('bpmn-diagram') },
      { id: 'zone', label: 'Figure / VPC Group', description: 'Named frame or cloud boundary', category: 'Structures', hint: 'F', icon: Frame, onSelect: onInsertZone },
      { id: 'erd', label: 'Editable ERD Table', description: 'Interactive columns & PK/FK', category: 'Structures', hint: 'PK/FK', icon: Table2, onSelect: onInsertErd },
      { id: 'icon', label: 'Icon Library', description: '8 cloud, tech & general packs', category: 'Media & Frames', hint: 'I', icon: Shapes, onSelect: onOpenIconPicker },
      { id: 'img', label: 'Upload Image', description: 'PNG, JPEG, WebP or SVG', category: 'Media & Frames', hint: '10MB', icon: ImageIcon, onSelect: onUploadImage },
      { id: 'frame-browser', label: 'Browser Frame', description: 'Desktop web viewport chrome', category: 'Media & Frames', hint: 'UI', icon: Globe, onSelect: () => onInsertDeviceFrame('browser') },
      { id: 'frame-laptop', label: 'Laptop Frame', description: 'MacBook-style presentation frame', category: 'Media & Frames', hint: 'UI', icon: Laptop, onSelect: () => onInsertDeviceFrame('laptop') },
      { id: 'frame-phone', label: 'Phone Frame', description: 'Mobile app viewport frame', category: 'Media & Frames', hint: 'UI', icon: Smartphone, onSelect: () => onInsertDeviceFrame('phone') },
      { id: 'frame-tablet', label: 'Tablet Frame', description: 'iPad / tablet viewport frame', category: 'Media & Frames', hint: 'UI', icon: Tablet, onSelect: () => onInsertDeviceFrame('tablet') },
      { id: 'frame-term', label: 'Terminal Frame', description: 'CLI output mockup window', category: 'Media & Frames', hint: 'CLI', icon: Terminal, onSelect: () => onInsertDeviceFrame('terminal') },
      { id: 'code', label: 'Open DSL Code Editor', description: 'Split code & live canvas sync', category: 'Code', hint: '{}', icon: Code2, onSelect: onOpenCode },
    ],
    [onInsertDslTemplate, onOpenCatalog, onInsertZone, onInsertErd, onOpenIconPicker, onUploadImage, onInsertDeviceFrame, onOpenAi, onOpenCode]
  );

  const filtered = useMemo(() => {
    const q = query.trim();
    if (!q) return items;
    return items
      .map((item, idx) => ({
        item,
        idx,
        score: Math.max(
          fuzzyScoreText(q, item.label),
          fuzzyScoreText(q, item.description) * 0.65,
          fuzzyScoreText(q, item.category) * 0.72,
          fuzzyScoreText(q, item.hint) * 0.85
        ),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.idx - b.idx)
      .map((x) => x.item);
  }, [items, query]);

  const grouped = useMemo(() => {
    if (query.trim()) {
      return [{ label: 'Matches', rows: filtered.map((item, idx) => ({ item, idx })) }];
    }
    let cursor = 0;
    const out: Array<{ label: string; rows: Array<{ item: SchemaInsertItem; idx: number }> }> = [];
    for (const cat of CATEGORY_ORDER) {
      const catItems = filtered.filter((i) => i.category === cat);
      if (catItems.length === 0) continue;
      out.push({
        label: cat,
        rows: catItems.map((item) => ({ item, idx: cursor++ })),
      });
    }
    return out;
  }, [filtered, query]);

  if (!open) return null;

  return (
    <div
      data-testid="schema-insert-menu"
      role="listbox"
      aria-label="Insert item"
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setActiveIdx((i) => Math.min(Math.max(0, filtered.length - 1), i + 1));
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setActiveIdx((i) => Math.max(0, i - 1));
        }
        if (e.key === 'Enter' && filtered[activeIdx]) {
          e.preventDefault();
          filtered[activeIdx].onSelect();
          onClose();
        }
      }}
      style={{
        width: 344,
        height: 440,
      }}
      className="oc-popover-panel bg-[var(--bg-surface)] shadow-[var(--shadow-popover)] !rounded-[12px] flex flex-col overflow-hidden text-[var(--velum-ink)] z-50 border border-[var(--velum-border)]"
    >
      <div className="p-2 border-b border-[var(--velum-border)] shrink-0">
        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-[var(--velum-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            aria-label="Filter insert items"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            placeholder="Insert item…"
            className="w-full h-8 pl-8 pr-2.5 rounded-[7px] bg-[var(--velum-surface-muted)]/70 border border-transparent text-[12.5px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-border-strong)] focus:bg-[var(--velum-surface)]"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-1.5 space-y-2 velum-thin-scroll">
        {filtered.length === 0 ? (
          <div className="p-6 text-center text-[12px] text-[var(--velum-ink-muted)]">
            No insert actions match &ldquo;{query}&rdquo;.
          </div>
        ) : (
          grouped.map((group) => (
            <div key={group.label} className="space-y-0.5">
              <div className="px-2.5 pt-1 pb-0.5 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
                {group.label}
              </div>
              {group.rows.map(({ item, idx }) => {
                const Icon = item.icon;
                const active = idx === activeIdx;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => {
                      item.onSelect();
                      onClose();
                    }}
                    className={`w-full py-1.5 px-2.5 rounded-[7px] flex items-center justify-between gap-2.5 text-left cursor-pointer transition-colors ${
                      active
                        ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                        : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]/70 hover:text-[var(--velum-ink)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-[5px] border flex items-center justify-center shrink-0 ${
                          item.id === 'ai'
                            ? 'bg-[var(--velum-accent-brand-soft)] border-[var(--velum-accent-brand)]/25 text-[var(--velum-accent-brand)]'
                            : 'bg-[var(--velum-surface)] border-[var(--velum-border)] text-[var(--velum-ink-secondary)]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <span className="text-[12.5px] font-medium truncate block leading-tight">
                          {item.label}
                        </span>
                        <span className="text-[11px] text-[var(--velum-ink-muted)] truncate block leading-tight">
                          {item.description}
                        </span>
                      </div>
                    </div>
                    <kbd className="px-1.5 py-0.5 rounded-[3px] border border-[var(--velum-border)] bg-[var(--velum-surface)] font-mono text-[10px] text-[var(--velum-ink-muted)] shrink-0">
                      {item.hint}
                    </kbd>
                  </button>
                );
              })}
            </div>
          ))
        )}
      </div>

      <div className="px-3 py-1.5 border-t border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/40 flex items-center justify-between text-[10.5px] text-[var(--velum-ink-muted)] shrink-0">
        <span>↑↓ to navigate · Enter to insert</span>
        <span className="font-mono">Esc</span>
      </div>
    </div>
  );
}

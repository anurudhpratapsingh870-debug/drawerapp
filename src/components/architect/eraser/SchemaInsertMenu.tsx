import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { DeviceFrameKind } from './SchemaDeviceFrames';
import { fuzzyScoreText } from '../../../utils/schemaActionRegistry';

export interface SchemaInsertItem {
  id: string;
  label: string;
  category: 'Diagrams' | 'Structures' | 'Media & Frames' | 'Code';
  hint: string;
  onSelect: () => void;
}

export interface SchemaInsertMenuProps {
  open: boolean;
  onClose: () => void;
  onInsertDslTemplate: (kind: 'cloud-architecture-diagram' | 'flowchart-diagram' | 'entity-relationship-diagram' | 'sequence-diagram' | 'bpmn-diagram') => void;
  onInsertZone: () => void;
  onInsertErd: () => void;
  onOpenIconPicker: () => void;
  onUploadImage: () => void;
  onInsertDeviceFrame: (kind: DeviceFrameKind) => void;
  onOpenAi: () => void;
  onOpenCode: () => void;
}

/**
 * Exact `340×420px` Eraser.io `/` Insert Menu with fuzzy search.
 */
export function SchemaInsertMenu({
  open,
  onClose,
  onInsertDslTemplate,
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
      { id: 'ai', label: 'AI Diagram', category: 'Diagrams', hint: '⌘J', onSelect: onOpenAi },
      { id: 'arch', label: 'Cloud Architecture DSL', category: 'Diagrams', hint: 'VPC', onSelect: () => onInsertDslTemplate('cloud-architecture-diagram') },
      { id: 'flow', label: 'Flowchart Diagram', category: 'Diagrams', hint: 'DSL', onSelect: () => onInsertDslTemplate('flowchart-diagram') },
      { id: 'erd-dsl', label: 'Entity Relationship (ERD)', category: 'Diagrams', hint: 'SQL', onSelect: () => onInsertDslTemplate('entity-relationship-diagram') },
      { id: 'seq', label: 'Sequence Diagram', category: 'Diagrams', hint: 'RPC', onSelect: () => onInsertDslTemplate('sequence-diagram') },
      { id: 'bpmn', label: 'BPMN 2.0 Process', category: 'Diagrams', hint: 'XML', onSelect: () => onInsertDslTemplate('bpmn-diagram') },
      { id: 'zone', label: 'VPC / Group Boundary', category: 'Structures', hint: 'F', onSelect: onInsertZone },
      { id: 'erd', label: 'Editable ERD Table', category: 'Structures', hint: 'PK/FK', onSelect: onInsertErd },
      { id: 'icon', label: 'Icon (8 Cloud & Dev Packs)', category: 'Media & Frames', hint: 'SVG', onSelect: onOpenIconPicker },
      { id: 'img', label: 'Upload Image', category: 'Media & Frames', hint: '10MB', onSelect: onUploadImage },
      { id: 'frame-browser', label: 'Browser Device Frame', category: 'Media & Frames', hint: 'SVG', onSelect: () => onInsertDeviceFrame('browser') },
      { id: 'frame-laptop', label: 'Laptop Device Frame', category: 'Media & Frames', hint: 'SVG', onSelect: () => onInsertDeviceFrame('laptop') },
      { id: 'frame-phone', label: 'Mobile Phone Frame', category: 'Media & Frames', hint: 'SVG', onSelect: () => onInsertDeviceFrame('phone') },
      { id: 'frame-tablet', label: 'Tablet Device Frame', category: 'Media & Frames', hint: 'SVG', onSelect: () => onInsertDeviceFrame('tablet') },
      { id: 'frame-term', label: 'Terminal Window Frame', category: 'Media & Frames', hint: 'CLI', onSelect: () => onInsertDeviceFrame('terminal') },
      { id: 'code', label: 'Open DSL Code Editor', category: 'Code', hint: 'DSL', onSelect: onOpenCode },
    ],
    [onInsertDslTemplate, onInsertZone, onInsertErd, onOpenIconPicker, onUploadImage, onInsertDeviceFrame, onOpenAi, onOpenCode]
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
          fuzzyScoreText(q, item.category) * 0.72,
          fuzzyScoreText(q, item.hint) * 0.85
        ),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.idx - b.idx)
      .map((x) => x.item);
  }, [items, query]);

  if (!open) return null;

  return (
    <div
      data-testid="schema-insert-menu"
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
        width: 340,
        height: 420,
      }}
      className="oc-floating-paper oc-popover-panel !rounded-[12px] flex flex-col overflow-hidden text-[var(--velum-ink)] z-50"
    >
      <div className="p-2 border-b border-[var(--velum-border)] shrink-0">
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIdx(0);
          }}
          placeholder="Insert diagram, frame, icon, or image..."
          className="w-full h-8 px-2.5 rounded-[8px] bg-[var(--velum-surface-muted)]/70 border border-transparent text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-border-strong)] focus:bg-[var(--velum-surface)]"
        />
      </div>

      <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5 velum-thin-scroll">
        {filtered.length === 0 ? (
          <div className="p-6 text-center text-[12px] text-[var(--velum-ink-muted)]">
            No insert actions match &ldquo;{query}&rdquo;.
          </div>
        ) : (
          filtered.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onMouseEnter={() => setActiveIdx(idx)}
              onClick={() => {
                item.onSelect();
                onClose();
              }}
              className={`w-full h-8 px-2.5 rounded-[8px] flex items-center justify-between text-left cursor-pointer transition-colors ${
                idx === activeIdx
                  ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                  : 'text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)]/70 hover:text-[var(--velum-ink)]'
              }`}
            >
              <div className="min-w-0">
                <span className="text-[12.5px] font-medium truncate block">{item.label}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[10.5px] text-[var(--velum-ink-muted)]">{item.category}</span>
                <span className="font-mono text-[10px] text-[var(--velum-ink-muted)] opacity-80">{item.hint}</span>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

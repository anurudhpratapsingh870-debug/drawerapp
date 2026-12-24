import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ExcalidrawElement } from '../types/excalidraw';
import { findMatchingElements } from '../utils/canvasProEngine';
import { IconClose } from './icons/VelumIcons';
import { CalqueGlidingTabs } from './ui/VelumPrimitives';
import { EmptyState } from './ui/EmptyState';
import { playTactileSound } from '../utils/tactileSound';

type FindFieldFilter = 'all' | 'text' | 'frameName' | 'table';

interface FindReplacePanelProps {
  isOpen: boolean;
  elements: ExcalidrawElement[];
  onClose: () => void;
  onJumpToElement: (elementId: string) => void;
  onReplaceOne: (
    elementId: string,
    findText: string,
    replaceText: string,
    options?: { caseSensitive?: boolean }
  ) => void;
  onReplaceAll: (
    findText: string,
    replaceText: string,
    options?: { caseSensitive?: boolean }
  ) => void;
}

export function FindReplacePanel({
  isOpen,
  elements,
  onClose,
  onJumpToElement,
  onReplaceOne,
  onReplaceAll,
}: FindReplacePanelProps) {
  const [query, setQuery] = useState('');
  const [replaceWith, setReplaceWith] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [fieldFilter, setFieldFilter] = useState<FindFieldFilter>('all');
  const [activeIdx, setActiveIdx] = useState(0);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const matches = useMemo(
    () => findMatchingElements(elements, query, { caseSensitive, field: fieldFilter }),
    [elements, query, caseSensitive, fieldFilter]
  );

  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setActiveIdx(0);
  }, [query, caseSensitive, fieldFilter]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      }
    };
    const handleOutside = (e: PointerEvent | MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', handleOutside, { capture: true });
    return () => {
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', handleOutside, { capture: true });
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const safeActiveIdx = matches.length > 0 ? Math.min(activeIdx, matches.length - 1) : 0;
  const currentMatch = matches[safeActiveIdx] || null;

  const jump = (delta: number) => {
    if (matches.length === 0) return;
    const next = (safeActiveIdx + delta + matches.length) % matches.length;
    setActiveIdx(next);
    onJumpToElement(matches[next].elementId);
  };

  return (
    <div
      ref={panelRef}
      data-testid="find-replace-panel"
      data-side="top"
      role="region"
      aria-label="Find and replace on canvas"
      className="oc-floating-paper oc-popover-panel fixed top-18 sm:top-20 right-2.5 sm:right-3.5 z-40 w-[min(324px,calc(100vw-1.25rem))] rounded-[16px] text-[var(--velum-ink)] p-3.5 space-y-2.5 select-none shadow-[0_12px_32px_rgba(0,0,0,0.18)]"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12.5px] font-semibold text-[var(--velum-ink)]">
          Find &amp; replace
        </span>
        <div className="flex items-center gap-1.5">
          <span className="text-[11px] font-mono-tabular text-[var(--velum-ink-muted)]">
            {matches.length > 0 ? `${safeActiveIdx + 1} / ${matches.length}` : '0 matches'}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Find and Replace"
            className="w-6.5 h-6.5 rounded-[8px] flex items-center justify-center hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] transition-colors cursor-pointer"
          >
            <IconClose size={14} />
          </button>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center gap-1">
          <input
            type="text"
            autoFocus
            aria-label="Find text on canvas"
            value={query}
            onChange={(e) => {
              const nextVal = e.target.value;
              setQuery(nextVal);
              const nextMatches = findMatchingElements(elements, nextVal, {
                caseSensitive,
                field: fieldFilter,
              });
              if (nextMatches[0]) onJumpToElement(nextMatches[0].elementId);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                jump(e.shiftKey ? -1 : 1);
              }
            }}
            placeholder="Find text (Enter / Shift+Enter)"
            className="flex-1 min-w-0 h-8.5 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/85 text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)] transition-colors"
          />
          <button
            type="button"
            aria-pressed={caseSensitive}
            title="Match case"
            aria-label="Match case"
            onClick={() => setCaseSensitive((v) => !v)}
            className={`w-8 h-8.5 shrink-0 rounded-[8px] border text-[11px] font-semibold transition-colors cursor-pointer ${
              caseSensitive
                ? 'border-[var(--velum-accent)] bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                : 'border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/85 text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
            }`}
          >
            Aa
          </button>
        </div>

        <input
          type="text"
          aria-label="Replace with text"
          value={replaceWith}
          onChange={(e) => setReplaceWith(e.target.value)}
          placeholder="Replace with..."
          className="w-full h-8.5 px-2.5 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface-muted)]/85 text-[12px] text-[var(--velum-ink)] placeholder:text-[var(--velum-ink-muted)] focus:outline-none focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)] transition-colors"
        />

        <CalqueGlidingTabs<FindFieldFilter>
          ariaLabel="Search scope"
          value={fieldFilter}
          onChange={setFieldFilter}
          className="w-full grid grid-cols-4 !p-0.5 !rounded-[7px]"
          buttonClassName="h-6 rounded-[5px] text-[11px]"
          items={[
            { id: 'all', label: 'All' },
            { id: 'text', label: 'Text' },
            { id: 'frameName', label: 'Frames' },
            { id: 'table', label: 'Tables' },
          ]}
        />
      </div>

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <div className="inline-flex items-center gap-0.5 p-0.5 rounded-[8px] bg-[var(--velum-segment-track)]/90">
          <button
            type="button"
            disabled={matches.length === 0}
            onClick={() => {
              playTactileSound('nav');
              jump(-1);
            }}
            aria-label="Previous match"
            className="h-6.5 px-2 rounded-[6px] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-segment-active)] disabled:opacity-35 transition-colors cursor-pointer"
          >
            Prev
          </button>
          <button
            type="button"
            disabled={matches.length === 0}
            onClick={() => {
              playTactileSound('nav');
              jump(1);
            }}
            aria-label="Next match"
            className="h-6.5 px-2 rounded-[6px] text-[11px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-segment-active)] disabled:opacity-35 transition-colors cursor-pointer"
          >
            Next
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!currentMatch}
            onClick={() => {
              if (!currentMatch) return;
              playTactileSound('click');
              onReplaceOne(currentMatch.elementId, query, replaceWith, { caseSensitive });
            }}
            className="t-raise h-7 px-2.5 rounded-[8px] bg-[var(--velum-surface-muted)] hover:bg-[var(--velum-border)]/80 text-[11.5px] font-medium text-[var(--velum-ink)] disabled:opacity-35 transition-colors cursor-pointer"
          >
            Replace
          </button>
          <button
            type="button"
            disabled={matches.length === 0}
            onClick={() => {
              playTactileSound('success');
              onReplaceAll(query, replaceWith, { caseSensitive });
            }}
            className="t-raise oc-btn-push h-7 px-2.5 rounded-[8px] bg-[var(--velum-accent)] hover:bg-[var(--velum-accent-hover)] text-[var(--velum-on-accent)] text-[11.5px] font-semibold disabled:opacity-35 transition-colors cursor-pointer"
          >
            All
          </button>
        </div>
      </div>

      {currentMatch ? (
        <div className="text-[11px] text-[var(--velum-ink-secondary)] bg-[var(--velum-surface-muted)]/75 px-2.5 py-1.5 rounded-[8px] truncate">
          <span className="text-[var(--velum-ink-muted)] mr-1">{currentMatch.field}:</span>
          {currentMatch.snippet}
        </div>
      ) : query.trim() ? (
        <EmptyState
          compact
          title="No matching text"
          description="Try another keyword or widen the search scope above."
          actionLabel="Clear Search"
          onAction={() => setQuery('')}
        />
      ) : null}
    </div>
  );
}

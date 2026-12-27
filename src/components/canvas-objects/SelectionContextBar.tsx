/**
 * Calque Atelier v2.0 — Generous 44px Floating Contextual Selection Bar.
 *
 * Appears 12px above the selected object's bounding box (auto-flips below
 * when near the top viewport edge). Uses crisp 1px dividers, 6px inner button
 * radii, and zero cramped micro-labels. Strictly zero hardcoded hexes.
 */

import * as React from 'react';
import {
  AlignLeft,
  ArrowUpToLine,
  Bold,
  Copy,
  Link2,
  Lock,
  MessageSquare,
  MoreHorizontal,
  Sparkles,
  Trash2,
  Unlock,
  Layers,
} from 'lucide-react';
import { cn } from '../../utils/cn';
import {
  ATELIER_PASTEL_SWATCHES,
  ATELIER_STATUS_META,
  type AtelierPastelTone,
  type AtelierTaskStatus,
} from '../../utils/atelierObjectTypes';

export interface SelectionContextBarProps {
  /** Selected object label / type (e.g., "Sticky note", "Task card", "Rectangle"). */
  typeLabel?: string;
  /** Viewport rect of the selected element, if anchored to canvas geometry. */
  anchorRect?: { top: number; left: number; width: number; height: number } | null;
  locked?: boolean;
  bold?: boolean;
  align?: 'left' | 'center' | 'right';
  currentTone?: AtelierPastelTone;
  status?: AtelierTaskStatus;
  onToggleBold?: () => void;
  onCycleAlign?: () => void;
  onSelectTone?: (tone: AtelierPastelTone) => void;
  onCycleStatus?: () => void;
  onLink?: () => void;
  onComment?: () => void;
  onToggleLock?: () => void;
  onAskAi?: () => void;
  onDuplicate?: () => void;
  onBringToFront?: () => void;
  onDelete?: () => void;
  onSwitchType?: () => void;
  className?: string;
}

export function SelectionContextBar({
  typeLabel = 'Object',
  anchorRect,
  locked = false,
  bold = false,
  align = 'left',
  currentTone = 'butter',
  status,
  onToggleBold,
  onCycleAlign,
  onSelectTone,
  onCycleStatus,
  onLink,
  onComment,
  onToggleLock,
  onAskAi,
  onDuplicate,
  onBringToFront,
  onDelete,
  onSwitchType,
  className,
}: SelectionContextBarProps) {
  const [swatchesOpen, setSwatchesOpen] = React.useState(false);
  const [moreOpen, setMoreOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSwatchesOpen(false);
        setMoreOpen(false);
      }
    };
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setSwatchesOpen(false);
        setMoreOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, []);

  // Auto-flip below when selected element is close to top edge (< 112px).
  const flipBelow = anchorRect ? anchorRect.top < 112 : false;
  const anchorStyle: React.CSSProperties | undefined = anchorRect
    ? {
        position: 'fixed',
        top: flipBelow
          ? Math.min(window.innerHeight - 72, anchorRect.top + anchorRect.height + 12)
          : Math.max(64, anchorRect.top - 56),
        left: Math.max(
          16,
          Math.min(
            window.innerWidth - 460,
            anchorRect.left + anchorRect.width / 2 - 220
          )
        ),
      }
    : undefined;

  const activeSwatch =
    ATELIER_PASTEL_SWATCHES.find((s) => s.id === currentTone) ?? ATELIER_PASTEL_SWATCHES[0];

  return (
    <div
      ref={rootRef}
      role="toolbar"
      aria-label="Selection formatting toolbar"
      data-testid="atelier-selection-context-bar"
      data-placement={flipBelow ? 'below' : 'above'}
      style={anchorStyle}
      onPointerDown={(e) => e.stopPropagation()}
      className={cn(
        'at-popover z-40 h-[44px] px-1.5 inline-flex items-center gap-0.5 select-none max-w-[calc(100vw-24px)]',
        className
      )}
    >
      {/* Type Switch */}
      <button
        type="button"
        onClick={onSwitchType}
        aria-label={`Element type: ${typeLabel}`}
        className="at-btn-ghost at-focus-ring h-8 px-2.5 inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--at-ink)] whitespace-nowrap"
      >
        <Layers className="w-3.5 h-3.5 text-[var(--at-ink-muted)] shrink-0" strokeWidth={1.75} />
        <span className="truncate max-w-[100px]">{typeLabel}</span>
      </button>

      <div className="at-divider-v mx-1" aria-hidden="true" />

      {/* Typography group */}
      <button
        type="button"
        onClick={onToggleBold}
        aria-label="Toggle bold"
        aria-pressed={bold}
        data-active={bold ? 'true' : undefined}
        className="at-btn-tool at-focus-ring w-8 h-8 inline-flex items-center justify-center shrink-0"
      >
        <Bold className="w-4 h-4" strokeWidth={1.85} />
      </button>

      <button
        type="button"
        onClick={onCycleAlign}
        aria-label={`Text align: ${align}. Click to cycle.`}
        className="at-btn-tool at-focus-ring w-8 h-8 inline-flex items-center justify-center shrink-0"
      >
        <AlignLeft className="w-4 h-4" strokeWidth={1.75} />
      </button>

      {/* Color Swatch Dot Popover */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setMoreOpen(false);
            setSwatchesOpen((v) => !v);
          }}
          aria-label={`Fill color: ${activeSwatch.label}`}
          aria-expanded={swatchesOpen}
          className="at-btn-tool at-focus-ring w-8 h-8 inline-flex items-center justify-center shrink-0"
        >
          <span
            className="w-4 h-4 rounded-full border border-[var(--at-border-strong)]"
            style={{ backgroundColor: activeSwatch.bgVar }}
          />
        </button>

        {swatchesOpen && (
          <div
            role="menu"
            aria-label="Choose matte pastel color"
            className="at-popover absolute left-1/2 -translate-x-1/2 mt-2 p-2 grid grid-cols-4 gap-1.5 w-[144px] z-50"
          >
            {ATELIER_PASTEL_SWATCHES.map((swatch) => {
              const isSelected = swatch.id === currentTone;
              return (
                <button
                  key={swatch.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  aria-label={swatch.label}
                  onClick={() => {
                    onSelectTone?.(swatch.id);
                    setSwatchesOpen(false);
                  }}
                  className={cn(
                    'w-7 h-7 rounded-full border transition-transform duration-100 hover:scale-105 at-focus-ring',
                    isSelected ? 'ring-2 ring-[var(--at-accent)] ring-offset-1 ring-offset-[var(--at-surface)]' : 'border-[var(--at-border-strong)]'
                  )}
                  style={{ backgroundColor: swatch.bgVar }}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Optional Task Status Cycle */}
      {status && onCycleStatus && (
        <>
          <div className="at-divider-v mx-1" aria-hidden="true" />
          <button
            type="button"
            onClick={onCycleStatus}
            aria-label={`Task status: ${ATELIER_STATUS_META[status].label}. Click to cycle.`}
            style={{
              backgroundColor: ATELIER_STATUS_META[status].bgVar,
              color: ATELIER_STATUS_META[status].inkVar,
              borderRadius: 'var(--at-r-sm)',
            }}
            className="at-focus-ring h-7 px-2 text-[11px] font-semibold tracking-[0.04em] whitespace-nowrap"
          >
            {ATELIER_STATUS_META[status].label}
          </button>
        </>
      )}

      <div className="at-divider-v mx-1" aria-hidden="true" />

      {/* Link / Comment / Lock */}
      <button
        type="button"
        onClick={onLink}
        aria-label="Add or edit link"
        className="at-btn-tool at-focus-ring w-8 h-8 inline-flex items-center justify-center shrink-0"
      >
        <Link2 className="w-4 h-4" strokeWidth={1.75} />
      </button>

      <button
        type="button"
        onClick={onComment}
        aria-label="Add comment"
        className="at-btn-tool at-focus-ring w-8 h-8 inline-flex items-center justify-center shrink-0"
      >
        <MessageSquare className="w-4 h-4" strokeWidth={1.75} />
      </button>

      <button
        type="button"
        onClick={onToggleLock}
        aria-label={locked ? 'Unlock element' : 'Lock element'}
        aria-pressed={locked}
        data-active={locked ? 'true' : undefined}
        className="at-btn-tool at-focus-ring w-8 h-8 inline-flex items-center justify-center shrink-0"
      >
        {locked ? (
          <Lock className="w-4 h-4" strokeWidth={1.75} />
        ) : (
          <Unlock className="w-4 h-4" strokeWidth={1.75} />
        )}
      </button>

      <div className="at-divider-v mx-1" aria-hidden="true" />

      {/* Ask AI */}
      <button
        type="button"
        onClick={onAskAi}
        aria-label="Ask Calque AI about selection"
        data-testid="selection-bar-ask-ai"
        className="at-btn-tool at-focus-ring h-8 px-2 inline-flex items-center gap-1.5 text-[12px] font-medium text-[var(--at-accent)] whitespace-nowrap"
      >
        <Sparkles className="w-4 h-4 shrink-0" strokeWidth={1.75} />
        <span className="hidden sm:inline">Ask AI</span>
      </button>

      {/* Overflow Menu */}
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            setSwatchesOpen(false);
            setMoreOpen((v) => !v);
          }}
          aria-label="More object actions"
          aria-expanded={moreOpen}
          className="at-btn-tool at-focus-ring w-8 h-8 inline-flex items-center justify-center shrink-0"
        >
          <MoreHorizontal className="w-4 h-4" strokeWidth={1.75} />
        </button>

        {moreOpen && (
          <div
            role="menu"
            className="at-popover absolute right-0 mt-2 py-1 min-w-[168px] z-50 flex flex-col"
          >
            {onDuplicate && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMoreOpen(false);
                  onDuplicate();
                }}
                className="at-btn-ghost mx-1 h-8 px-2.5 inline-flex items-center gap-2 text-[13px] text-left"
              >
                <Copy className="w-3.5 h-3.5 text-[var(--at-ink-muted)]" strokeWidth={1.7} />
                Duplicate
              </button>
            )}
            {onBringToFront && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMoreOpen(false);
                  onBringToFront();
                }}
                className="at-btn-ghost mx-1 h-8 px-2.5 inline-flex items-center gap-2 text-[13px] text-left"
              >
                <ArrowUpToLine className="w-3.5 h-3.5 text-[var(--at-ink-muted)]" strokeWidth={1.7} />
                Bring to front
              </button>
            )}
            {onDelete && (
              <>
                <div className="my-1 border-t border-[var(--at-border)]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    onDelete();
                  }}
                  className="at-btn-ghost mx-1 h-8 px-2.5 inline-flex items-center gap-2 text-[13px] text-left text-[var(--at-danger)]"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.7} />
                  Delete
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

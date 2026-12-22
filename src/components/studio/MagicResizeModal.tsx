import React from 'react';
import type { ExcalidrawElement } from '../../types/excalidraw';
import {
  CREATIVE_STARTER_TEMPLATES,
  MAGIC_RESIZE_FORMATS,
  type MagicResizeFormat,
  reflowElementsToFormat,
} from '../../utils/creativeTemplatesCatalog';
import type { BrandKitConfig } from '../../utils/unifiedGraphEngine';
import { IconClose, IconSpark } from '../icons/VelumIcons';
import { playTactileSound } from '../../utils/tactileSound';

export interface MagicResizeModalProps {
  open: boolean;
  onClose: () => void;
  elements: ExcalidrawElement[];
  brandKit: BrandKitConfig;
  viewportCenter: { x: number; y: number };
  onApplyResize: (nextElements: ExcalidrawElement[], label: string) => void;
  onInsertTemplate: (created: ExcalidrawElement[], label: string) => void;
}

export function MagicResizeModal({
  open,
  onClose,
  elements,
  brandKit,
  viewportCenter,
  onApplyResize,
  onInsertTemplate,
}: MagicResizeModalProps) {
  if (!open) return null;

  const handleResize = (fmt: MagicResizeFormat) => {
    playTactileSound('success');
    const reflowed = reflowElementsToFormat(elements, fmt, brandKit);
    onApplyResize(reflowed, `Magic Resize: ${fmt.label}`);
    onClose();
  };

  return (
    <div
      data-testid="magic-resize-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Magic Resize and Smart Templates"
      onPointerDown={(e) => e.stopPropagation()}
      className="oc-command-overlay fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
    >
      <div className="oc-command-dialog oc-floating-paper w-full max-w-xl rounded-[18px] shadow-[0_24px_64px_rgba(15,23,42,0.3)] overflow-hidden flex flex-col max-h-[85dvh] text-[var(--velum-ink)]">
        <div className="px-5 py-3.5 border-b border-[var(--velum-border)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <IconSpark size={16} className="text-[var(--velum-accent)]" />
            <div>
              <h2 className="text-[14px] font-semibold">Magic Resize &amp; Smart Templates</h2>
              <p className="text-[11px] text-[var(--velum-ink-muted)]">
                Reflow this board into any social/deck format or drop variable-bound templates
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Magic Resize"
            className="w-7.5 h-7.5 rounded-[8px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
          >
            <IconClose size={15} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto velum-thin-scroll p-5 space-y-5">
          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
              Magic Resize Current Canvas
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {MAGIC_RESIZE_FORMATS.map((fmt) => (
                <button
                  key={fmt.id}
                  type="button"
                  data-testid={`magic-resize-${fmt.id}`}
                  onClick={() => handleResize(fmt)}
                  className="t-raise p-3 rounded-[10px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/35 text-left transition-colors cursor-pointer flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold truncate">{fmt.label}</div>
                    <div className="text-[11px] text-[var(--velum-ink-muted)] font-mono-tabular">
                      {fmt.width} × {fmt.height}px
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] font-mono-tabular text-[10.5px] font-semibold shrink-0">
                    {fmt.ratioLabel}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-3 border-t border-[var(--velum-border)]">
            <div className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--velum-ink-muted)]">
              Variable-Bound Starter Templates ({brandKit.name})
            </div>
            <div className="grid grid-cols-1 gap-2">
              {CREATIVE_STARTER_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  data-testid={`creative-tpl-${tpl.id}`}
                  onClick={() => {
                    playTactileSound('success');
                    const created = tpl.buildElements(brandKit, viewportCenter);
                    onInsertTemplate(created, `Insert ${tpl.title}`);
                    onClose();
                  }}
                  className="t-raise p-3 rounded-[10px] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] hover:bg-[var(--velum-accent-soft)]/35 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-semibold">{tpl.title}</span>
                    <span className="text-[10.5px] font-semibold text-[var(--velum-accent)]">
                      {tpl.category}
                    </span>
                  </div>
                  <div className="text-[11px] text-[var(--velum-ink-muted)] mt-0.5">
                    {tpl.description}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

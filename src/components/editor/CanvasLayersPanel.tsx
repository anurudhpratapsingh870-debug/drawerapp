import React from 'react';
import { ElementType, ExcalidrawElement } from '../../types/excalidraw';
import {
  IconClose,
  IconLayers,
  IconLock,
  IconTidyGrid,
  IconUnlock,
} from '../icons/VelumIcons';

interface CanvasLayersPanelProps {
  visibleElements: ExcalidrawElement[];
  selectedIds: string[];
  facilitatorMode?: boolean;
  renderLayerIcon: (type: ElementType) => React.ReactNode;
  onClose: () => void;
  onSelectElement: (id: string, shiftKey: boolean) => void;
  onFocusElement: (el: ExcalidrawElement) => void;
  onToggleElementLock: (id: string) => void;
  onTidyGrid: () => void;
  onGroupToggle: () => void;
}

export function CanvasLayersPanel({
  visibleElements,
  selectedIds,
  facilitatorMode = true,
  renderLayerIcon,
  onClose,
  onSelectElement,
  onFocusElement,
  onToggleElementLock,
  onTidyGrid,
  onGroupToggle,
}: CanvasLayersPanelProps) {
  return (
    <aside
      aria-label="Layers and Outline"
      onPointerDown={(e) => e.stopPropagation()}
      className="velum-instrument-rail !rounded-[16px] fixed top-18 sm:top-20 right-2.5 sm:right-3.5 z-40 w-[min(19rem,calc(100vw-1.25rem))] max-h-[calc(100dvh-140px)] flex flex-col overflow-hidden velum-animate-in shadow-[0_12px_32px_rgba(0,0,0,0.18)] border border-[var(--velum-border-strong)]"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--velum-border)]/80">
        <div className="flex items-center gap-2 text-xs font-semibold">
          <IconLayers className="w-4 h-4 text-[var(--velum-accent)]" />
          <span>Layers &amp; outline</span>
          <span className="font-mono-tabular text-[11px] px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)]">
            {visibleElements.length}
          </span>
        </div>
        <button
          type="button"
          aria-label="Close Layers Panel"
          onClick={onClose}
          className="w-7 h-7 rounded-[8px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] transition-colors cursor-pointer"
        >
          <IconClose className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="p-2 overflow-y-auto velum-thin-scroll flex-1 space-y-0.5">
        {visibleElements.length === 0 ? (
          <div className="text-center py-8 px-4 text-xs text-[var(--velum-ink-muted)]">
            Draw a shape or launch Calque AI to populate scene layers.
          </div>
        ) : (
          [...visibleElements].reverse().map((el) => {
            const isSelected = selectedIds.includes(el.id);
            const isProtectedFacilitatorLock = Boolean(el.facilitatorLocked && !facilitatorMode);
            const layerLabel =
              el.frameName ||
              (el.text
                ? el.text.split('\n')[0].slice(0, 28)
                : `${el.type.charAt(0).toUpperCase()}${el.type.slice(1)}`);
            return (
              <div
                key={el.id}
                className={`group flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs transition-colors ${
                  isSelected
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                    : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => onSelectElement(el.id, e.shiftKey)}
                  onDoubleClick={() => onFocusElement(el)}
                  className="flex-1 flex items-center gap-2 min-w-0 text-left cursor-pointer"
                >
                  <span className="shrink-0 opacity-80">{renderLayerIcon(el.type)}</span>
                  <span className="truncate font-medium">{layerLabel}</span>
                </button>
                <button
                  type="button"
                  disabled={isProtectedFacilitatorLock}
                  title={
                    el.facilitatorLocked
                      ? facilitatorMode
                        ? 'Facilitator Locked — click to unlock'
                        : 'Locked by Facilitator — Participant View cannot unlock'
                      : el.locked
                      ? 'Unlock layer'
                      : 'Lock layer'
                  }
                  aria-label={
                    el.facilitatorLocked
                      ? `Facilitator Locked: ${layerLabel}`
                      : el.locked
                      ? `Unlock ${layerLabel}`
                      : `Lock ${layerLabel}`
                  }
                  onClick={() => onToggleElementLock(el.id)}
                  className={`p-1 rounded transition-opacity ${
                    el.facilitatorLocked
                      ? isProtectedFacilitatorLock
                        ? 'text-amber-500 opacity-90 cursor-not-allowed'
                        : 'text-amber-500 opacity-100 cursor-pointer'
                      : el.locked
                      ? 'text-[var(--velum-brass)] opacity-100 cursor-pointer'
                      : 'opacity-0 group-hover:opacity-70 hover:opacity-100 cursor-pointer'
                  }`}
                >
                  {el.locked || el.facilitatorLocked ? (
                    <IconLock className="w-3 h-3" />
                  ) : (
                    <IconUnlock className="w-3 h-3" />
                  )}
                </button>
              </div>
            );
          })
        )}
      </div>
      {selectedIds.length >= 2 && (
        <div className="p-2.5 border-t border-[var(--velum-border)] flex items-center gap-1.5 bg-[var(--velum-surface-muted)]/60">
          <button
            type="button"
            onClick={onTidyGrid}
            className="flex-1 py-1.5 rounded-lg bg-[var(--velum-surface)] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] text-[11px] font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <IconTidyGrid className="w-3.5 h-3.5 text-[var(--velum-accent)]" />
            Auto-Tidy ({selectedIds.length})
          </button>
          <button
            type="button"
            onClick={onGroupToggle}
            className="px-2.5 py-1.5 rounded-lg bg-[var(--velum-surface)] border border-[var(--velum-border)] hover:border-[var(--velum-accent)] text-[11px] font-semibold cursor-pointer"
          >
            Group
          </button>
        </div>
      )}
    </aside>
  );
}

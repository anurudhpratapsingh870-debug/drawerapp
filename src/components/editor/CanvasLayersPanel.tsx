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
  onToggleHidden?: (id: string) => void;
  onToggleMask?: (id: string) => void;
  onSetColorTag?: (id: string, tag: ExcalidrawElement['layerColorTag']) => void;
  onTidyGrid: () => void;
  onGroupToggle: () => void;
}

const LAYER_COLOR_HEX: Record<NonNullable<ExcalidrawElement['layerColorTag']>, string> = {
  none: '#94a3b8',
  indigo: '#6366f1',
  emerald: '#10b981',
  amber: '#f59e0b',
  rose: '#f43f5e',
  violet: '#8b5cf6',
};

const LAYER_TAG_ORDER: Array<ExcalidrawElement['layerColorTag']> = [
  undefined,
  'indigo',
  'emerald',
  'amber',
  'rose',
  'violet',
];

export function CanvasLayersPanel({
  visibleElements,
  selectedIds,
  facilitatorMode = true,
  renderLayerIcon,
  onClose,
  onSelectElement,
  onFocusElement,
  onToggleElementLock,
  onToggleHidden,
  onToggleMask,
  onSetColorTag,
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
            const tagHex = el.layerColorTag ? LAYER_COLOR_HEX[el.layerColorTag] : undefined;
            const hasMotion = Boolean(el.motionTrack?.preset && el.motionTrack.preset !== 'none');
            const hasBlend = Boolean(el.blendMode && el.blendMode !== 'normal');
            return (
              <div
                key={el.id}
                className={`group flex items-center gap-1.5 px-2 py-1.5 rounded-lg text-xs transition-colors ${
                  isSelected
                    ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent)]'
                    : 'hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                } ${el.isHidden ? 'opacity-50' : ''}`}
              >
                {onSetColorTag && (
                  <button
                    type="button"
                    title="Cycle layer color tag"
                    aria-label={`Color tag for ${layerLabel}`}
                    onClick={() => {
                      const idx = LAYER_TAG_ORDER.indexOf(el.layerColorTag);
                      const nextTag = LAYER_TAG_ORDER[(idx + 1) % LAYER_TAG_ORDER.length];
                      onSetColorTag(el.id, nextTag);
                    }}
                    className="w-3 h-3 rounded-full shrink-0 border border-[var(--velum-border-strong)] cursor-pointer transition-transform hover:scale-110"
                    style={{ backgroundColor: tagHex || 'transparent' }}
                  />
                )}
                <button
                  type="button"
                  onClick={(e) => onSelectElement(el.id, e.shiftKey)}
                  onDoubleClick={() => onFocusElement(el)}
                  className="flex-1 flex items-center gap-1.5 min-w-0 text-left cursor-pointer"
                >
                  <span className="shrink-0 opacity-80">{renderLayerIcon(el.type)}</span>
                  <span className="truncate font-medium">{layerLabel}</span>
                  {el.isMaskLayer && (
                    <span className="shrink-0 px-1 py-0.2 rounded bg-purple-500/15 text-purple-600 dark:text-purple-300 text-[9.5px] font-semibold">
                      MASK
                    </span>
                  )}
                  {hasBlend && (
                    <span className="shrink-0 px-1 rounded bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)] text-[9.5px] font-mono uppercase">
                      {el.blendMode}
                    </span>
                  )}
                  {hasMotion && (
                    <span className="shrink-0 px-1 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 text-[9.5px] font-semibold">
                      FX
                    </span>
                  )}
                </button>
                {onToggleMask && el.type !== 'arrow' && el.type !== 'line' && (
                  <button
                    type="button"
                    title={el.isMaskLayer ? 'Unset clipping mask' : 'Use as clipping mask'}
                    aria-label={`Mask ${layerLabel}`}
                    onClick={() => onToggleMask(el.id)}
                    className={`px-1 py-0.5 rounded text-[10px] font-semibold transition-opacity cursor-pointer ${
                      el.isMaskLayer
                        ? 'opacity-100 text-purple-600 dark:text-purple-300 bg-purple-500/12'
                        : 'opacity-0 group-hover:opacity-70 hover:opacity-100'
                    }`}
                  >
                    M
                  </button>
                )}
                {onToggleHidden && (
                  <button
                    type="button"
                    title={el.isHidden ? 'Show layer' : 'Hide layer'}
                    aria-label={el.isHidden ? `Show ${layerLabel}` : `Hide ${layerLabel}`}
                    onClick={() => onToggleHidden(el.id)}
                    className={`p-1 rounded transition-opacity cursor-pointer ${
                      el.isHidden
                        ? 'opacity-100 text-[var(--velum-accent)]'
                        : 'opacity-0 group-hover:opacity-70 hover:opacity-100'
                    }`}
                  >
                    <svg className="w-3 h-3" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
                      {el.isHidden ? (
                        <>
                          <path d="M2 2l12 12" />
                          <path d="M4.2 5.2C2.8 6.2 1.8 8 1.8 8s2.4 4.2 6.2 4.2c1.1 0 2.1-.3 3-.8" />
                        </>
                      ) : (
                        <>
                          <path d="M1.8 8S4.2 3.8 8 3.8 14.2 8 14.2 8 11.8 12.2 8 12.2 1.8 8 1.8 8z" />
                          <circle cx="8" cy="8" r="1.8" />
                        </>
                      )}
                    </svg>
                  </button>
                )}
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

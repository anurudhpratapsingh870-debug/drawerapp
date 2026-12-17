import React from 'react';
import { ExcalidrawElement } from '../../types/excalidraw';
import { getNormalizedBounds } from '../../utils/excalidrawGeometry';
import { IconTrash } from '../icons/VelumIcons';

interface SketchWebEmbedOverlayProps {
  elements: ExcalidrawElement[];
  selectedIds: string[];
  scrollX: number;
  scrollY: number;
  zoom: number;
  isInteracting: boolean;
  onSelectElement: (id: string) => void;
  onToggleInteractive: (id: string) => void;
  onEditEmbed: (el: ExcalidrawElement) => void;
  onDeleteElement: (id: string) => void;
}

const PROVIDER_LABELS: Record<string, string> = {
  youtube: 'YouTube',
  vimeo: 'Vimeo',
  figma: 'Figma',
  loom: 'Loom',
  codepen: 'CodePen',
  web: 'Web Embed',
};

export function SketchWebEmbedOverlay({
  elements,
  selectedIds,
  scrollX,
  scrollY,
  zoom,
  isInteracting,
  onSelectElement,
  onToggleInteractive,
  onEditEmbed,
  onDeleteElement,
}: SketchWebEmbedOverlayProps) {
  const embeds = elements.filter(
    (el) => !el.isDeleted && !el.isHidden && el.shapeVariant === 'web-embed' && el.embedSrc
  );

  if (embeds.length === 0) return null;

  return (
    <div
      data-testid="sketch-web-embed-layer"
      className="pointer-events-none absolute inset-0 overflow-hidden z-10"
    >
      {embeds.map((el) => {
        const b = getNormalizedBounds(el);
        const left = b.minX * zoom + scrollX;
        const top = b.minY * zoom + scrollY;
        const width = b.width * zoom;
        const height = b.height * zoom;

        if (width < 48 || height < 48) return null;

        const isSelected = selectedIds.includes(el.id);
        const interactive = Boolean(el.embedInteractive) && !isInteracting;
        const providerLabel = PROVIDER_LABELS[el.embedProvider || 'web'] || 'Web Embed';
        const headerH = Math.max(26, Math.min(34, Math.round(32 * Math.min(1.05, Math.max(0.82, zoom)))));

        return (
          <div
            key={el.id}
            data-testid={`canvas-web-embed-${el.id}`}
            style={{
              transform: `translate3d(${left}px, ${top}px, 0)`,
              width: `${width}px`,
              height: `${height}px`,
            }}
            className={`absolute top-0 left-0 rounded-[16px] overflow-hidden border bg-[var(--velum-surface)] shadow-[0_4px_16px_rgba(0,0,0,0.06)] flex flex-col ${
              isSelected
                ? 'border-[#000000] dark:border-[#ffffff] ring-2 ring-black/15 dark:ring-white/20'
                : 'border-[var(--velum-border-strong)]'
            }`}
          >
            {/* Header Bar (pointer-events-none on title area so canvas drag moves it; buttons pointer-events-auto) */}
            <div
              style={{ height: `${headerH}px` }}
              className="px-2.5 bg-[var(--velum-surface-muted)] border-b border-[var(--velum-border)] flex items-center justify-between gap-2 shrink-0 select-none"
            >
              <div className="flex items-center gap-1.5 min-w-0 text-[11px]">
                <span className="font-semibold text-[var(--velum-ink)] shrink-0">
                  {providerLabel}
                </span>
                <span className="text-[var(--velum-ink-muted)]">·</span>
                <span className="truncate text-[var(--velum-ink-secondary)]">
                  {el.embedTitle || el.embedUrl}
                </span>
              </div>

              <div
                onPointerDown={(e) => e.stopPropagation()}
                className="pointer-events-auto flex items-center gap-1 shrink-0"
              >
                <button
                  type="button"
                  data-testid={`embed-toggle-interact-${el.id}`}
                  onClick={() => {
                    onSelectElement(el.id);
                    onToggleInteractive(el.id);
                  }}
                  className={`h-5.5 px-2.5 rounded-[50px] text-[10.5px] font-medium cursor-pointer transition-colors ${
                    interactive
                      ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                      : 'bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]'
                  }`}
                >
                  {interactive ? 'Done' : 'Interact'}
                </button>
                <button
                  type="button"
                  data-testid={`embed-edit-url-${el.id}`}
                  onClick={() => onEditEmbed(el)}
                  className="h-5.5 px-2.5 rounded-[50px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[10.5px] font-medium text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] cursor-pointer"
                >
                  URL
                </button>
                <button
                  type="button"
                  aria-label="Delete web embed"
                  onClick={() => onDeleteElement(el.id)}
                  className="w-5.5 h-5.5 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-muted)] hover:text-red-500 hover:bg-red-500/10 cursor-pointer"
                >
                  <IconTrash className="w-3 h-3" />
                </button>
              </div>
            </div>

            {/* Embedded iframe viewport */}
            <div className="relative flex-1 min-h-0 bg-slate-950/5">
              <iframe
                title={el.embedTitle || 'Embedded web content'}
                src={el.embedSrc}
                sandbox="allow-scripts allow-same-origin allow-presentation allow-popups allow-forms"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
                className={`w-full h-full border-0 bg-white ${
                  interactive ? 'pointer-events-auto' : 'pointer-events-none'
                }`}
              />
              {!interactive && (
                <div className="pointer-events-none absolute inset-x-0 bottom-2 flex justify-center">
                  <span className="px-2.5 py-1 rounded-[6px] bg-slate-900/75 text-white text-[10.5px] font-medium shadow-sm">
                    Drag to move · Click Interact to use embed
                  </span>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

import React, { useMemo } from 'react';
import { CanvasGuide } from '../types/excalidraw';

interface CanvasRulersOverlayProps {
  visible: boolean;
  zoom: number;
  scrollX: number;
  scrollY: number;
  viewportWidth: number;
  viewportHeight: number;
  guides: CanvasGuide[];
  onAddGuide: (axis: 'x' | 'y', position: number) => void;
  onRemoveGuide: (guideId: string) => void;
}

export function CanvasRulersOverlay({
  visible,
  zoom,
  scrollX,
  scrollY,
  viewportWidth,
  viewportHeight,
  guides,
  onAddGuide,
  onRemoveGuide,
}: CanvasRulersOverlayProps) {
  const step = useMemo(() => {
    if (zoom >= 2) return 50;
    if (zoom >= 0.9) return 100;
    if (zoom >= 0.45) return 200;
    return 400;
  }, [zoom]);

  const xTicks = useMemo(() => {
    if (!visible) return [];
    const startWorld = Math.floor((-scrollX) / zoom / step) * step;
    const endWorld = Math.ceil((viewportWidth - scrollX) / zoom / step) * step;
    const ticks: { world: number; screen: number }[] = [];
    for (let w = startWorld; w <= endWorld && ticks.length < 80; w += step) {
      const screen = w * zoom + scrollX;
      if (screen >= 24 && screen <= viewportWidth) {
        ticks.push({ world: w, screen });
      }
    }
    return ticks;
  }, [visible, zoom, scrollX, viewportWidth, step]);

  const yTicks = useMemo(() => {
    if (!visible) return [];
    const startWorld = Math.floor((-scrollY) / zoom / step) * step;
    const endWorld = Math.ceil((viewportHeight - scrollY) / zoom / step) * step;
    const ticks: { world: number; screen: number }[] = [];
    for (let w = startWorld; w <= endWorld && ticks.length < 80; w += step) {
      const screen = w * zoom + scrollY;
      if (screen >= 24 && screen <= viewportHeight) {
        ticks.push({ world: w, screen });
      }
    }
    return ticks;
  }, [visible, zoom, scrollY, viewportHeight, step]);

  if (!visible) return null;

  return (
    <div data-testid="canvas-rulers-overlay" className="pointer-events-none absolute inset-0 z-20 select-none">
      {/* Top horizontal ruler — click anywhere to drop a horizontal guide */}
      <div
        role="button"
        tabIndex={0}
        title="Click top ruler to add a horizontal guide line"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const screenX = e.clientX - rect.left;
          const worldX = Math.round((screenX - scrollX) / zoom);
          onAddGuide('x', worldX);
        }}
        className="pointer-events-auto absolute top-0 left-6 right-0 h-6 bg-[var(--velum-surface)]/92 border-b border-[var(--velum-border)] overflow-hidden cursor-crosshair"
      >
        {xTicks.map((t) => (
          <div
            key={t.world}
            className="absolute top-0 bottom-0 border-l border-[var(--velum-border-strong)]"
            style={{ left: `${t.screen - 24}px` }}
          >
            <span className="ml-1 text-[9px] font-mono-tabular text-[var(--velum-ink-muted)] leading-none">
              {t.world}
            </span>
          </div>
        ))}
      </div>

      {/* Left vertical ruler — click anywhere to drop a vertical guide */}
      <div
        role="button"
        tabIndex={0}
        title="Click left ruler to add a vertical guide line"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const screenY = e.clientY - rect.top;
          const worldY = Math.round((screenY - scrollY) / zoom);
          onAddGuide('y', worldY);
        }}
        className="pointer-events-auto absolute top-6 left-0 bottom-0 w-6 bg-[var(--velum-surface)]/92 border-r border-[var(--velum-border)] overflow-hidden cursor-crosshair"
      >
        {yTicks.map((t) => (
          <div
            key={t.world}
            className="absolute left-0 right-0 border-t border-[var(--velum-border-strong)]"
            style={{ top: `${t.screen - 24}px` }}
          >
            <span
              className="block text-[9px] font-mono-tabular text-[var(--velum-ink-muted)] pl-0.5 leading-tight"
              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            >
              {t.world}
            </span>
          </div>
        ))}
      </div>

      {/* Corner origin indicator */}
      <div className="absolute top-0 left-0 w-6 h-6 bg-[var(--velum-surface)] border-r border-b border-[var(--velum-border)] flex items-center justify-center text-[9px] font-mono text-[var(--velum-ink-muted)]">
        px
      </div>

      {/* Active Guide Lines (double-click to remove) */}
      {guides.map((g) => {
        if (g.axis === 'x') {
          const sx = g.position * zoom + scrollX;
          if (sx < 24 || sx > viewportWidth) return null;
          return (
            <div
              key={g.id}
              onDoubleClick={() => onRemoveGuide(g.id)}
              title={`Vertical Guide x=${g.position}px (double-click to remove)`}
              className="pointer-events-auto fixed top-6 bottom-0 w-[3px] -ml-[1px] group cursor-ew-resize"
              style={{ left: `${sx}px` }}
            >
              <div className="w-[1px] mx-auto h-full bg-cyan-500/75 group-hover:bg-cyan-400" />
            </div>
          );
        }
        const sy = g.position * zoom + scrollY;
        if (sy < 24 || sy > viewportHeight) return null;
        return (
          <div
            key={g.id}
            onDoubleClick={() => onRemoveGuide(g.id)}
            title={`Horizontal Guide y=${g.position}px (double-click to remove)`}
            className="pointer-events-auto fixed left-6 right-0 h-[3px] -mt-[1px] group cursor-ns-resize"
            style={{ top: `${sy}px` }}
          >
            <div className="h-[1px] my-auto w-full bg-cyan-500/75 group-hover:bg-cyan-400" />
          </div>
        );
      })}
    </div>
  );
}

import React, { useMemo, useRef, useState } from 'react';
import { CanvasGuide } from '../types/excalidraw';

type RulerUnit = 'px' | 'cm' | 'in';

const UNIT_FACTOR: Record<RulerUnit, number> = {
  px: 1,
  cm: 2.54 / 96,
  in: 1 / 96,
};

function formatTickValue(worldPx: number, unit: RulerUnit): string {
  if (unit === 'px') return String(Math.round(worldPx));
  const converted = worldPx * UNIT_FACTOR[unit];
  return Math.abs(converted) < 10 ? converted.toFixed(1) : String(Math.round(converted));
}

interface CanvasRulersOverlayProps {
  visible: boolean;
  zoom: number;
  scrollX: number;
  scrollY: number;
  viewportWidth: number;
  viewportHeight: number;
  guides: CanvasGuide[];
  onAddGuide: (axis: 'x' | 'y', position: number) => void;
  onMoveGuide?: (guideId: string, position: number) => void;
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
  onMoveGuide,
  onRemoveGuide,
}: CanvasRulersOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [unit, setUnit] = useState<RulerUnit>('px');
  const [draggingGuide, setDraggingGuide] = useState<{
    id: string;
    axis: 'x' | 'y';
    position: number;
  } | null>(null);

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

  const cycleUnit = () => {
    setUnit((prev) => (prev === 'px' ? 'cm' : prev === 'cm' ? 'in' : 'px'));
  };

  const handleGuidePointerDown = (e: React.PointerEvent, guide: CanvasGuide) => {
    if (!onMoveGuide) return;
    e.stopPropagation();
    e.preventDefault();
    const target = e.currentTarget as HTMLElement;
    target.setPointerCapture?.(e.pointerId);

    const calcWorldPos = (clientX: number, clientY: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return guide.position;
      if (guide.axis === 'x') {
        const screenX = clientX - rect.left;
        return Math.round((screenX - scrollX) / zoom);
      }
      const screenY = clientY - rect.top;
      return Math.round((screenY - scrollY) / zoom);
    };

    setDraggingGuide({ id: guide.id, axis: guide.axis, position: guide.position });

    const onMove = (moveEvent: PointerEvent) => {
      const nextPos = calcWorldPos(moveEvent.clientX, moveEvent.clientY);
      setDraggingGuide({ id: guide.id, axis: guide.axis, position: nextPos });
    };

    const onUp = (upEvent: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      const finalPos = calcWorldPos(upEvent.clientX, upEvent.clientY);
      setDraggingGuide(null);
      if (finalPos !== guide.position) {
        onMoveGuide(guide.id, finalPos);
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  return (
    <div
      ref={containerRef}
      data-testid="canvas-rulers-overlay"
      className="pointer-events-none absolute inset-0 z-20 select-none overflow-hidden"
    >
      {/* Top horizontal ruler — click anywhere to drop a vertical guide at X */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Top ruler: click to add a vertical guide"
        title="Click top ruler to add a vertical guide line"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const screenX = e.clientX - rect.left + 24;
          const worldX = Math.round((screenX - scrollX) / zoom);
          onAddGuide('x', worldX);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onAddGuide('x', Math.round((viewportWidth / 2 - scrollX) / zoom));
          }
        }}
        className="pointer-events-auto absolute top-0 left-6 right-0 h-6 bg-[var(--velum-surface)]/92 border-b border-[var(--velum-border)] overflow-hidden cursor-crosshair focus:outline-none focus:ring-1 focus:ring-[var(--velum-accent)]"
      >
        {xTicks.map((t) => (
          <div
            key={t.world}
            className="absolute top-0 bottom-0 border-l border-[var(--velum-border-strong)]"
            style={{ left: `${t.screen - 24}px` }}
          >
            <span className="ml-1 text-[11px] font-mono-tabular text-[var(--velum-ink-muted)] leading-none">
              {formatTickValue(t.world, unit)}
            </span>
          </div>
        ))}
      </div>

      {/* Left vertical ruler — click anywhere to drop a horizontal guide at Y */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Left ruler: click to add a horizontal guide"
        title="Click left ruler to add a horizontal guide line"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const screenY = e.clientY - rect.top + 24;
          const worldY = Math.round((screenY - scrollY) / zoom);
          onAddGuide('y', worldY);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onAddGuide('y', Math.round((viewportHeight / 2 - scrollY) / zoom));
          }
        }}
        className="pointer-events-auto absolute top-6 left-0 bottom-0 w-6 bg-[var(--velum-surface)]/92 border-r border-[var(--velum-border)] overflow-hidden cursor-crosshair focus:outline-none focus:ring-1 focus:ring-[var(--velum-accent)]"
      >
        {yTicks.map((t) => (
          <div
            key={t.world}
            className="absolute left-0 right-0 border-t border-[var(--velum-border-strong)]"
            style={{ top: `${t.screen - 24}px` }}
          >
            <span
              className="block text-[11px] font-mono-tabular text-[var(--velum-ink-muted)] pl-0.5 leading-tight"
              style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
            >
              {formatTickValue(t.world, unit)}
            </span>
          </div>
        ))}
      </div>

      {/* Corner origin unit toggle (px / cm / in) */}
      <button
        type="button"
        onClick={cycleUnit}
        title={`Ruler units: ${unit} (click to switch px / cm / in)`}
        aria-label={`Switch ruler units (current: ${unit})`}
        className="pointer-events-auto absolute top-0 left-0 w-6 h-6 bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] border-r border-b border-[var(--velum-border)] flex items-center justify-center text-[11px] font-mono text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
      >
        {unit}
      </button>

      {/* Active Guide Lines (scoped absolutely to canvas container; drag to reposition, double-click to remove) */}
      {guides.map((g) => {
        const isDragging = draggingGuide?.id === g.id;
        const pos = isDragging ? draggingGuide.position : g.position;
        if (g.axis === 'x') {
          const sx = pos * zoom + scrollX;
          if (sx < 24 || sx > viewportWidth) return null;
          return (
            <div
              key={g.id}
              onPointerDown={(e) => handleGuidePointerDown(e, g)}
              onDoubleClick={() => onRemoveGuide(g.id)}
              title={`Vertical Guide x=${formatTickValue(pos, unit)}${unit} (drag to move, double-click to remove)`}
              className="pointer-events-auto absolute top-6 bottom-0 w-[5px] -ml-[2px] group cursor-ew-resize"
              style={{ left: `${sx}px` }}
            >
              <div
                className={`w-[1px] mx-auto h-full transition-colors ${
                  isDragging ? 'bg-[var(--velum-accent)]' : 'bg-cyan-500/75 group-hover:bg-cyan-400'
                }`}
              />
              {isDragging && (
                <div className="absolute top-1.5 left-2 px-1.5 py-0.5 rounded-[4px] bg-[var(--velum-ink)] text-[var(--velum-surface)] text-[11px] font-mono-tabular whitespace-nowrap shadow-xs pointer-events-none">
                  x={formatTickValue(pos, unit)}
                  {unit}
                </div>
              )}
            </div>
          );
        }
        const sy = pos * zoom + scrollY;
        if (sy < 24 || sy > viewportHeight) return null;
        return (
          <div
            key={g.id}
            onPointerDown={(e) => handleGuidePointerDown(e, g)}
            onDoubleClick={() => onRemoveGuide(g.id)}
            title={`Horizontal Guide y=${formatTickValue(pos, unit)}${unit} (drag to move, double-click to remove)`}
            className="pointer-events-auto absolute left-6 right-0 h-[5px] -mt-[2px] group cursor-ns-resize flex items-center"
            style={{ top: `${sy}px` }}
          >
            <div
              className={`h-[1px] w-full transition-colors ${
                isDragging ? 'bg-[var(--velum-accent)]' : 'bg-cyan-500/75 group-hover:bg-cyan-400'
              }`}
            />
            {isDragging && (
              <div className="absolute left-2 top-2 px-1.5 py-0.5 rounded-[4px] bg-[var(--velum-ink)] text-[var(--velum-surface)] text-[11px] font-mono-tabular whitespace-nowrap shadow-xs pointer-events-none">
                y={formatTickValue(pos, unit)}
                {unit}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

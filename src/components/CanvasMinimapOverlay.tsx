import React, { useMemo, useRef, useState } from 'react';
import { ExcalidrawElement, Point, RemoteCollaborator } from '../types/excalidraw';
import { getNormalizedBounds } from '../utils/excalidrawEngine';
import {
  centerScrollOnWorldPoint,
  clientPointToMinimapWorld,
  computeMinimapProjection,
  isWorldPointInRect,
  samplePolylinePoints,
} from '../utils/minimap';
import { IconMaximize, IconMinus } from './icons/VelumIcons';

interface CanvasMinimapOverlayProps {
  elements: ExcalidrawElement[];
  selectedIds: string[];
  remotePeers?: RemoteCollaborator[];
  scrollX: number;
  scrollY: number;
  zoom: number;
  viewportWidth: number;
  viewportHeight: number;
  isDark?: boolean;
  rightOffset?: number;
  onChangeViewport: (next: { scrollX: number; scrollY: number }) => void;
  onFitCanvas: () => void;
  onResetZoom?: () => void;
  onClose: () => void;
}

const SVG_BOX_W = 240;
const SVG_BOX_H = 144;

export function CanvasMinimapOverlay({
  elements,
  selectedIds,
  remotePeers = [],
  scrollX,
  scrollY,
  zoom,
  viewportWidth,
  viewportHeight,
  isDark = false,
  rightOffset,
  onChangeViewport,
  onFitCanvas,
  onResetZoom,
  onClose,
}: CanvasMinimapOverlayProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const maskId = React.useId();
  const [isScrubbing, setIsScrubbing] = useState(false);

  const dragStateRef = useRef<{
    active: boolean;
    grabOffsetX: number;
    grabOffsetY: number;
  }>({ active: false, grabOffsetX: 0, grabOffsetY: 0 });

  const projection = useMemo(
    () =>
      computeMinimapProjection({
        elements,
        scrollX,
        scrollY,
        zoom,
        viewportWidth,
        viewportHeight,
        boxWidth: SVG_BOX_W,
        boxHeight: SVG_BOX_H,
      }),
    [elements, scrollX, scrollY, zoom, viewportWidth, viewportHeight]
  );

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const visibleElements = useMemo(
    () => elements.filter((el) => !el.isDeleted),
    [elements]
  );

  const getRelPoint = (clientX: number, clientY: number): Point => {
    const svg = svgRef.current;
    if (!svg) return { x: 0.5, y: 0.5 };
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { x: 0.5, y: 0.5 };
    return {
      x: (clientX - rect.left) / rect.width,
      y: (clientY - rect.top) / rect.height,
    };
  };

  const panFromClientPoint = (clientX: number, clientY: number, offsetX = 0, offsetY = 0) => {
    const rel = getRelPoint(clientX, clientY);
    const worldPt = clientPointToMinimapWorld(rel.x, rel.y, projection);
    onChangeViewport(
      centerScrollOnWorldPoint(
        worldPt.x - offsetX,
        worldPt.y - offsetY,
        zoom,
        viewportWidth,
        viewportHeight
      )
    );
  };

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.stopPropagation();
    const rel = getRelPoint(e.clientX, e.clientY);
    const worldPt = clientPointToMinimapWorld(rel.x, rel.y, projection);
    const insideLens = isWorldPointInRect(worldPt, projection.cameraRect);

    const grabOffsetX = insideLens
      ? worldPt.x - (projection.cameraRect.x + projection.cameraRect.width / 2)
      : 0;
    const grabOffsetY = insideLens
      ? worldPt.y - (projection.cameraRect.y + projection.cameraRect.height / 2)
      : 0;

    dragStateRef.current = {
      active: true,
      grabOffsetX,
      grabOffsetY,
    };
    setIsScrubbing(true);
    e.currentTarget.setPointerCapture(e.pointerId);

    if (!insideLens) {
      panFromClientPoint(e.clientX, e.clientY, 0, 0);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragStateRef.current.active) return;
    e.stopPropagation();
    panFromClientPoint(
      e.clientX,
      e.clientY,
      dragStateRef.current.grabOffsetX,
      dragStateRef.current.grabOffsetY
    );
  };

  const endDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    setIsScrubbing(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    const step = 120;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onChangeViewport({ scrollX: scrollX + step, scrollY });
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      onChangeViewport({ scrollX: scrollX - step, scrollY });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      onChangeViewport({ scrollX, scrollY: scrollY + step });
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      onChangeViewport({ scrollX, scrollY: scrollY - step });
    }
  };

  const su = projection.strokeUnit;
  const cam = projection.cameraRect;
  const bracketLen = Math.min(cam.width, cam.height) * 0.22;
  const zoomPct = Math.round(zoom * 100);

  return (
    <section
      aria-label="Spatial Radar Minimap"
      data-testid="canvas-minimap"
      style={rightOffset !== undefined ? { right: rightOffset } : undefined}
      className={`velum-floating-rail absolute bottom-14 ${
        rightOffset === undefined ? 'right-3' : ''
      } z-30 w-[168px] sm:w-60 overflow-hidden select-none velum-animate-in transition-[right] duration-150`}
    >
      {/* Clean Hairline Radar Header */}
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-[var(--velum-border)] bg-[var(--velum-surface)]/80 font-mono-tabular text-[11px] uppercase tracking-[0.08em]">
        <div className="flex items-center gap-1.5 min-w-0 truncate">
          <span className="font-semibold text-[var(--velum-accent)] whitespace-nowrap">
            RADAR
          </span>
          <span aria-hidden="true" className="text-[var(--velum-border-strong)]">
            ·
          </span>
          <span className="font-mono-tabular text-[11px] text-[var(--velum-ink-muted)] whitespace-nowrap">
            {projection.elementCount}
            <span className="hidden sm:inline">
              {' '}
              {projection.elementCount === 1 ? 'node' : 'nodes'}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0">
          {onResetZoom && zoomPct !== 100 && (
            <button
              type="button"
              onClick={onResetZoom}
              title="Reset zoom to 100%"
              aria-label="Reset canvas zoom to 100%"
              className="hidden sm:inline-flex px-1.5 py-0.5 rounded-[6px] text-[11px] font-mono-tabular font-semibold text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
            >
              {zoomPct}%
            </button>
          )}
          <button
            type="button"
            onClick={onFitCanvas}
            title="Fit entire canvas (⇧1)"
            aria-label="Fit entire canvas in view"
            className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
          >
            <IconMaximize size={13} />
          </button>
          <button
            type="button"
            onClick={onClose}
            title="Minimize Navigator"
            aria-label="Minimize Spatial Radar Minimap"
            className="w-6 h-6 rounded-[6px] flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
          >
            <IconMinus size={13} />
          </button>
        </div>
      </div>

      {/* Interactive Infinite-Canvas Projection SVG */}
      <div className="relative velum-paper-vellum">
        <svg
          ref={svgRef}
          tabIndex={0}
          role="application"
          aria-label="Infinite Canvas Mini-Map Navigation Viewport. Click or drag to pan."
          viewBox={`${projection.viewBoxMinX} ${projection.viewBoxMinY} ${projection.viewBoxWidth} ${projection.viewBoxHeight}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDoubleClick={(e) => {
            e.stopPropagation();
            onFitCanvas();
          }}
          onKeyDown={handleKeyDown}
          className={`w-full h-[116px] sm:h-[136px] block touch-none outline-none focus-visible:ring-1 focus-visible:ring-[var(--velum-accent)] ${
            isScrubbing ? 'cursor-grabbing' : 'cursor-crosshair'
          }`}
        >
          <defs>
            <mask id={maskId}>
              <rect
                x={projection.viewBoxMinX}
                y={projection.viewBoxMinY}
                width={projection.viewBoxWidth}
                height={projection.viewBoxHeight}
                fill="#ffffff"
              />
              <rect
                x={cam.x}
                y={cam.y}
                width={cam.width}
                height={cam.height}
                rx={Math.max(su * 3, 2)}
                fill="#000000"
              />
            </mask>
          </defs>

          {/* Subtle Origin Crosshair Reference at (0, 0) */}
          <g opacity={0.28} stroke="var(--velum-ink-muted)" strokeWidth={su * 0.9}>
            <line x1={-su * 8} y1={0} x2={su * 8} y2={0} />
            <line x1={0} y1={-su * 8} x2={0} y2={su * 8} />
          </g>

          {/* Scene Elements Layer */}
          <g>
            {visibleElements.map((el) => {
              const isSelected = selectedSet.has(el.id);
              const stroke = isSelected
                ? 'var(--velum-accent)'
                : el.strokeColor || (isDark ? '#cbd5e1' : '#334155');
              const fill =
                el.backgroundColor && el.backgroundColor !== 'transparent'
                  ? el.backgroundColor
                  : stroke;
              const fillOpacity =
                el.type === 'frame'
                  ? 0.06
                  : el.backgroundColor && el.backgroundColor !== 'transparent'
                  ? isDark
                    ? 0.42
                    : 0.62
                  : 0.16;

              const b = getNormalizedBounds(el);
              const rotateTransform =
                el.angle && Math.abs(el.angle) > 0.001
                  ? `rotate(${(el.angle * 180) / Math.PI} ${b.centerX} ${b.centerY})`
                  : undefined;

              if (el.type === 'line' || el.type === 'arrow') {
                const pts = el.points && el.points.length >= 2
                  ? el.points
                  : [{ x: 0, y: 0 }, { x: el.width, y: el.height }];
                const p0 = pts[0];
                const pLast = pts[pts.length - 1];
                return (
                  <line
                    key={el.id}
                    x1={el.x + p0.x}
                    y1={el.y + p0.y}
                    x2={el.x + pLast.x}
                    y2={el.y + pLast.y}
                    stroke={stroke}
                    strokeWidth={Math.max(su * 1.35, 2)}
                    strokeLinecap="round"
                    opacity={Math.max(0.45, (el.opacity ?? 100) / 100)}
                  />
                );
              }

              if (el.type === 'freedraw' && el.points && el.points.length > 1) {
                const sampled = samplePolylinePoints(el.points, 28);
                const pointStr = sampled
                  .map((p) => `${(el.x + p.x).toFixed(1)},${(el.y + p.y).toFixed(1)}`)
                  .join(' ');
                return (
                  <polyline
                    key={el.id}
                    points={pointStr}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={Math.max(su * 1.4, 2)}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={Math.max(0.5, (el.opacity ?? 100) / 100)}
                  />
                );
              }

              if (el.type === 'diamond') {
                const w = Math.max(su * 4, b.width);
                const h = Math.max(su * 4, b.height);
                const cx = b.minX + w / 2;
                const cy = b.minY + h / 2;
                const pts = `${cx},${b.minY} ${b.minX + w},${cy} ${cx},${b.minY + h} ${b.minX},${cy}`;
                return (
                  <polygon
                    key={el.id}
                    points={pts}
                    transform={rotateTransform}
                    fill={fill}
                    fillOpacity={fillOpacity}
                    stroke={stroke}
                    strokeWidth={su * (isSelected ? 1.8 : 1.1)}
                  />
                );
              }

              if (el.type === 'ellipse') {
                return (
                  <ellipse
                    key={el.id}
                    cx={b.centerX}
                    cy={b.centerY}
                    rx={Math.max(su * 2.5, b.width / 2)}
                    ry={Math.max(su * 2.5, b.height / 2)}
                    transform={rotateTransform}
                    fill={fill}
                    fillOpacity={fillOpacity}
                    stroke={stroke}
                    strokeWidth={su * (isSelected ? 1.8 : 1.1)}
                  />
                );
              }

              return (
                <rect
                  key={el.id}
                  x={b.minX}
                  y={b.minY}
                  width={Math.max(su * 4, b.width)}
                  height={Math.max(su * 3, b.height)}
                  rx={el.type === 'frame' ? su * 2 : su * 1.5}
                  transform={rotateTransform}
                  fill={fill}
                  fillOpacity={fillOpacity}
                  stroke={stroke}
                  strokeWidth={su * (isSelected ? 1.9 : el.type === 'frame' ? 0.95 : 1.1)}
                  strokeDasharray={el.type === 'frame' ? `${su * 3} ${su * 2.2}` : undefined}
                />
              );
            })}
          </g>

          {/* Remote Collaborator Presence Markers */}
          {remotePeers.map((peer) => (
            <circle
              key={peer.clientId}
              cx={peer.x}
              cy={peer.y}
              r={su * 3.2}
              fill={peer.color}
              stroke="#ffffff"
              strokeWidth={su * 1}
            />
          ))}

          {/* Dimmed Perimeter Scrim outside Current Camera Viewport */}
          <rect
            x={projection.viewBoxMinX}
            y={projection.viewBoxMinY}
            width={projection.viewBoxWidth}
            height={projection.viewBoxHeight}
            fill={isDark ? '#0c0e12' : '#121417'}
            fillOpacity={isDark ? 0.36 : 0.08}
            mask={`url(#${maskId})`}
            pointerEvents="none"
          />

          {/* Active Viewport Lens Frame & Precision Corner Ticks */}
          <rect
            x={cam.x}
            y={cam.y}
            width={cam.width}
            height={cam.height}
            rx={Math.max(su * 2.5, 2)}
            fill="var(--velum-accent)"
            fillOpacity={0.05}
            stroke="var(--velum-accent)"
            strokeWidth={su * 1.65}
            pointerEvents="none"
          />
          <g
            stroke="var(--velum-accent)"
            strokeWidth={su * 2.3}
            strokeLinecap="round"
            fill="none"
            pointerEvents="none"
          >
            <path d={`M ${cam.x} ${cam.y + bracketLen} V ${cam.y} H ${cam.x + bracketLen}`} />
            <path
              d={`M ${cam.x + cam.width - bracketLen} ${cam.y} H ${cam.x + cam.width} V ${
                cam.y + bracketLen
              }`}
            />
            <path
              d={`M ${cam.x} ${cam.y + cam.height - bracketLen} V ${cam.y + cam.height} H ${
                cam.x + bracketLen
              }`}
            />
            <path
              d={`M ${cam.x + cam.width - bracketLen} ${cam.y + cam.height} H ${
                cam.x + cam.width
              } V ${cam.y + cam.height - bracketLen}`}
            />
          </g>
        </svg>
      </div>
    </section>
  );
}

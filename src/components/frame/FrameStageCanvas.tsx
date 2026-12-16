import React, { useMemo, useRef, useState } from 'react';
import {
  DEVICE_PRESETS,
  FrameArtboard,
  FrameNode,
  FrameState,
  computeElementSpacingGuides,
  resolveActiveTokenPalette,
  snapToGrid,
} from '../../utils/frameEngine';
import { FrameNodeRenderer } from './FrameNodeRenderer';

interface FrameStageCanvasProps {
  state: FrameState;
  selectedArtboardId: string | null;
  selectedNodeId: string | null;
  highlightedNodeKeys?: Set<string>;
  wiringSource: { artboardId: string; nodeId: string } | null;
  onSelectArtboard: (artboardId: string) => void;
  onSelectNode: (artboardId: string, nodeId: string) => void;
  onUpdateNode: (artboardId: string, nodeId: string, patch: Partial<FrameNode>) => void;
  onStartWiring: (artboardId: string, nodeId: string) => void;
  onCompleteWiring: (targetArtboardId: string) => void;
  onCancelWiring: () => void;
}

export function FrameStageCanvas({
  state,
  selectedArtboardId,
  selectedNodeId,
  highlightedNodeKeys,
  wiringSource,
  onSelectArtboard,
  onSelectNode,
  onUpdateNode,
  onStartWiring,
  onCompleteWiring,
  onCancelWiring,
}: FrameStageCanvasProps) {
  const dragRef = useRef<{
    artboardId: string;
    nodeId: string;
    mode: 'move' | 'resize';
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    artboardW: number;
    artboardH: number;
  } | null>(null);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);

  const stageBounds = useMemo(() => {
    const maxX = state.artboards.reduce((m, ab) => Math.max(m, ab.x + ab.width + 120), 1200);
    const maxY = state.artboards.reduce((m, ab) => Math.max(m, ab.y + ab.height + 120), 860);
    return { width: maxX, height: maxY };
  }, [state.artboards]);

  const artboardMap = useMemo(
    () => new Map(state.artboards.map((ab) => [ab.id, ab])),
    [state.artboards]
  );

  const wiredNodeIds = useMemo(
    () => new Set(state.edges.map((e) => `${e.sourceArtboardId}:${e.sourceNodeId}`)),
    [state.edges]
  );

  const palette = useMemo(() => resolveActiveTokenPalette(state.tokens), [state.tokens]);

  const handleNodePointerDown = (
    e: React.PointerEvent,
    ab: FrameArtboard,
    node: FrameNode,
    mode: 'move' | 'resize'
  ) => {
    e.stopPropagation();
    if (wiringSource) {
      onCompleteWiring(ab.id);
      return;
    }
    onSelectNode(ab.id, node.id);
    if (state.mode !== 'design' || node.locked) return;

    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      artboardId: ab.id,
      nodeId: node.id,
      mode,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: node.x,
      origY: node.y,
      origW: node.width,
      origH: node.height,
      artboardW: ab.width,
      artboardH: ab.height,
    };
    setDraggingNodeId(node.id);
  };

  const handleNodePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = (e.clientX - drag.startClientX) / state.zoom;
    const dy = (e.clientY - drag.startClientY) / state.zoom;

    if (drag.mode === 'move') {
      const rawX = Math.max(0, Math.min(drag.artboardW - drag.origW, drag.origX + dx));
      const rawY = Math.max(0, Math.min(drag.artboardH - drag.origH, drag.origY + dy));
      onUpdateNode(drag.artboardId, drag.nodeId, {
        x: snapToGrid(rawX, state.gridSize, state.gridSnap),
        y: snapToGrid(rawY, state.gridSize, state.gridSnap),
      });
    } else {
      const rawW = Math.max(64, Math.min(drag.artboardW - drag.origX, drag.origW + dx));
      const rawH = Math.max(36, Math.min(drag.artboardH - drag.origY, drag.origH + dy));
      onUpdateNode(drag.artboardId, drag.nodeId, {
        width: snapToGrid(rawW, state.gridSize, state.gridSnap),
        height: snapToGrid(rawH, state.gridSize, state.gridSnap),
      });
    }
  };

  const handleNodePointerUp = () => {
    dragRef.current = null;
    setDraggingNodeId(null);
  };

  const visionMode = state.visionSimulation || 'none';
  const stageVisionFilter =
    visionMode !== 'none' ? `url(#calque-vision-${visionMode})` : undefined;

  return (
    <div
      data-testid="frame-stage-canvas"
      data-vision-mode={visionMode}
      onClick={() => {
        if (wiringSource) onCancelWiring();
      }}
      className="flex-1 overflow-auto bg-[#f7f7f5] dark:bg-[#0a0a0b] relative select-none"
      style={{
        backgroundImage:
          'radial-gradient(circle, rgba(120,120,120,0.22) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      {/* Hidden SVG Color-Blindness Vision Simulation Matrices */}
      <svg width="0" height="0" className="absolute pointer-events-none" aria-hidden="true">
        <defs>
          <filter id="calque-vision-protanopia">
            <feColorMatrix
              type="matrix"
              values="0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0"
            />
          </filter>
          <filter id="calque-vision-deuteranopia">
            <feColorMatrix
              type="matrix"
              values="0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0"
            />
          </filter>
          <filter id="calque-vision-tritanopia">
            <feColorMatrix
              type="matrix"
              values="0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0"
            />
          </filter>
          <filter id="calque-vision-achromatopsia">
            <feColorMatrix
              type="matrix"
              values="0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0.299 0.587 0.114 0 0  0 0 0 1 0"
            />
          </filter>
        </defs>
      </svg>

      {/* Active Vision Simulation Banner */}
      {visionMode !== 'none' && (
        <div className="sticky top-3 left-3 w-fit z-30 px-3 py-1.5 rounded-[8px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-mono text-[11px] shadow-md ml-3 mt-2">
          Vision Simulator Active: {visionMode}
        </div>
      )}

      {/* Active Prototype Wiring Banner */}
      {wiringSource && (
        <div className="sticky top-3 left-1/2 -translate-x-1/2 w-fit mx-auto z-40 px-4 py-2 rounded-full bg-[#2563eb] text-[#ffffff] text-[12px] font-medium shadow-lg flex items-center gap-3">
          <span>Click any target artboard to wire this interaction</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCancelWiring();
            }}
            className="underline font-mono text-[11px] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      <div
        className="relative origin-top-left"
        style={{
          width: stageBounds.width * state.zoom,
          height: stageBounds.height * state.zoom,
          filter: stageVisionFilter,
        }}
      >
        <div
          className="relative origin-top-left"
          style={{
            width: stageBounds.width,
            height: stageBounds.height,
            transform: `scale(${state.zoom})`,
          }}
        >
          {/* PROTOTYPE SVG INTERACTION NOODLES */}
          {(state.mode === 'prototype' || wiringSource) && (
            <svg
              data-testid="frame-prototype-noodles"
              width={stageBounds.width}
              height={stageBounds.height}
              className="absolute inset-0 pointer-events-none z-30 overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <marker
                  id="frameProtoArrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto"
                >
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="#2563eb" />
                </marker>
              </defs>
              {state.edges.map((edge, edgeIdx) => {
                const srcAb = artboardMap.get(edge.sourceArtboardId);
                const dstAb = artboardMap.get(edge.targetArtboardId);
                if (!srcAb || !dstAb) return null;
                const srcNode = srcAb.nodes.find((n) => n.id === edge.sourceNodeId);
                if (!srcNode) return null;

                const goingRight = dstAb.x >= srcAb.x;
                const x1 = srcAb.x + (goingRight ? srcNode.x + srcNode.width : srcNode.x);
                const y1 = srcAb.y + 32 + srcNode.y + srcNode.height / 2;
                const x2 = goingRight ? dstAb.x : dstAb.x + dstAb.width;
                const y2 = dstAb.y + 72 + (edgeIdx % 3) * 44;
                const ctrlOffset = Math.max(60, Math.abs(x2 - x1) * 0.42);
                const cx1 = goingRight ? x1 + ctrlOffset : x1 - ctrlOffset;
                const cx2 = goingRight ? x2 - ctrlOffset : x2 + ctrlOffset;
                const d = `M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`;
                const midX = (x1 + x2) / 2;
                const midY = (y1 + y2) / 2 + ((edgeIdx % 3) - 1) * 20;
                const condPrefix = edge.condition?.variableName ? 'IF · ' : '';
                const actionTag =
                  edge.actionType === 'open-overlay'
                    ? 'overlay'
                    : edge.actionType === 'back'
                    ? 'back'
                    : edge.transition === 'modal-sheet'
                    ? 'modal'
                    : edge.transition;
                const labelText = `${condPrefix}${edge.trigger} · ${actionTag}`;

                return (
                  <g key={edge.id}>
                    <path
                      d={d}
                      fill="none"
                      stroke="#2563eb"
                      strokeWidth={2.2}
                      strokeDasharray={edge.condition?.variableName ? '6 4' : undefined}
                      markerEnd="url(#frameProtoArrow)"
                    />
                    <rect
                      x={midX - 64}
                      y={midY - 10}
                      width={128}
                      height={20}
                      rx={6}
                      fill="#2563eb"
                    />
                    <text
                      x={midX}
                      y={midY + 3.5}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="monospace"
                      fill="#ffffff"
                    >
                      {labelText}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}

          {/* ARTBOARDS */}
          {state.artboards.map((ab) => {
            const isAbSelected = selectedArtboardId === ab.id;
            const isValidWireTarget = wiringSource && wiringSource.artboardId !== ab.id;
            const selectedNodeInAb =
              state.mode === 'inspect' && isAbSelected && selectedNodeId
                ? ab.nodes.find((n) => n.id === selectedNodeId) || null
                : null;
            const inspectGuides = selectedNodeInAb
              ? computeElementSpacingGuides(ab, selectedNodeInAb)
              : null;

            const gridStyle = state.layoutGridStyle || 'baseline';
            const visibleNodes = ab.nodes.filter((n) => !n.hidden);

            return (
              <div
                key={ab.id}
                data-testid={`frame-artboard-${ab.id}`}
                style={{ left: ab.x, top: ab.y, width: ab.width }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (wiringSource) {
                    if (wiringSource.artboardId !== ab.id) {
                      onCompleteWiring(ab.id);
                    }
                    return;
                  }
                  onSelectArtboard(ab.id);
                }}
                className="absolute"
              >
                {/* Artboard Header Strip */}
                <div className="h-8 flex items-center justify-between gap-2 px-1 mb-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {ab.isStartScreen && (
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.06em] px-1.5 py-0.5 rounded-[5px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-semibold shrink-0">
                        Start
                      </span>
                    )}
                    {ab.devStatus === 'ready-for-dev' && (
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.04em] px-1.5 py-0.5 rounded-[5px] bg-[#16a34a]/15 text-[#16a34a] font-semibold shrink-0">
                        Ready
                      </span>
                    )}
                    {ab.devStatus === 'in-review' && (
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.04em] px-1.5 py-0.5 rounded-[5px] bg-[#d97706]/15 text-[#d97706] font-semibold shrink-0">
                        Review
                      </span>
                    )}
                    <span className="text-[12.5px] font-semibold truncate">{ab.name}</span>
                  </div>
                  <span className="font-mono text-[10.5px] opacity-60 shrink-0 tabular-nums">
                    {DEVICE_PRESETS[ab.preset].shortLabel} · {ab.width}×{ab.height}
                  </span>
                </div>

                {/* Artboard Surface */}
                <div
                  style={{
                    width: ab.width,
                    height: ab.height,
                    backgroundColor: palette.surface,
                    backgroundImage:
                      state.showLayoutGrid && gridStyle === 'baseline'
                        ? `linear-gradient(to right, rgba(37,99,235,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(37,99,235,0.08) 1px, transparent 1px)`
                        : undefined,
                    backgroundSize:
                      state.showLayoutGrid && gridStyle === 'baseline'
                        ? `${state.gridSize * 2}px ${state.gridSize * 2}px`
                        : undefined,
                  }}
                  className={`relative rounded-[16px] overflow-hidden shadow-sm transition-shadow ${
                    isValidWireTarget
                      ? 'ring-2 ring-[#2563eb] cursor-crosshair'
                      : isAbSelected
                      ? 'ring-2 ring-[#000000] dark:ring-[#ffffff]'
                      : 'border border-[#e6e6e6] dark:border-[#2a2a2e]'
                  }`}
                >
                  {/* Responsive Column Grid Overlay (4-col or 12-col) */}
                  {state.showLayoutGrid && (gridStyle === 'columns-4' || gridStyle === 'columns-12') && (
                    <div
                      className="absolute inset-0 pointer-events-none z-20 px-4 grid gap-2"
                      style={{
                        gridTemplateColumns: `repeat(${gridStyle === 'columns-12' ? 12 : 4}, minmax(0, 1fr))`,
                      }}
                    >
                      {Array.from({ length: gridStyle === 'columns-12' ? 12 : 4 }).map((_, i) => (
                        <div key={i} className="h-full bg-[#2563eb]/8 border-x border-[#2563eb]/15" />
                      ))}
                    </div>
                  )}

                  {/* DEV INSPECT REDLINE SPACING GUIDES */}
                  {state.mode === 'inspect' && selectedNodeInAb && inspectGuides && (
                    <div
                      data-testid="frame-inspect-guides"
                      className="absolute inset-0 pointer-events-none z-30"
                    >
                      <div
                        style={{
                          left: selectedNodeInAb.x + selectedNodeInAb.width / 2,
                          top: 0,
                          height: selectedNodeInAb.y,
                        }}
                        className="absolute w-px border-l border-dashed border-[#dc2626]"
                      >
                        <span className="absolute left-1.5 top-1/2 -translate-y-1/2 bg-[#dc2626] text-[#ffffff] font-mono text-[9.5px] px-1 rounded tabular-nums">
                          {inspectGuides.top}px
                        </span>
                      </div>
                      <div
                        style={{
                          left: 0,
                          top: selectedNodeInAb.y + selectedNodeInAb.height / 2,
                          width: selectedNodeInAb.x,
                        }}
                        className="absolute h-px border-t border-dashed border-[#dc2626]"
                      >
                        <span className="absolute -top-4 left-1/2 -translate-x-1/2 bg-[#dc2626] text-[#ffffff] font-mono text-[9.5px] px-1 rounded tabular-nums">
                          {inspectGuides.left}px
                        </span>
                      </div>
                      <div
                        style={{
                          left: selectedNodeInAb.x + selectedNodeInAb.width,
                          top: selectedNodeInAb.y + selectedNodeInAb.height / 2,
                          width: inspectGuides.right,
                        }}
                        className="absolute h-px border-t border-dashed border-[#dc2626]"
                      >
                        <span className="absolute -top-4 left-1/2 -translate-x-1/2 bg-[#dc2626] text-[#ffffff] font-mono text-[9.5px] px-1 rounded tabular-nums">
                          {inspectGuides.right}px
                        </span>
                      </div>
                      <div
                        style={{
                          left: selectedNodeInAb.x + selectedNodeInAb.width / 2,
                          top: selectedNodeInAb.y + selectedNodeInAb.height + 6,
                        }}
                        className="absolute -translate-x-1/2 bg-[#000000] text-[#ffffff] font-mono text-[10px] px-1.5 py-0.5 rounded whitespace-nowrap tabular-nums"
                      >
                        {selectedNodeInAb.width} × {selectedNodeInAb.height}px
                      </div>
                    </div>
                  )}

                  {/* UI NODES */}
                  {visibleNodes.map((node, tabIdx) => {
                    const isNodeSelected = isAbSelected && selectedNodeId === node.id;
                    const isBatchHighlighted = highlightedNodeKeys?.has(`${ab.id}:${node.id}`);
                    const hasEdge = wiredNodeIds.has(`${ab.id}:${node.id}`);
                    return (
                      <div
                        key={node.id}
                        data-testid={`frame-node-${node.id}`}
                        style={{
                          left: node.x,
                          top: node.y,
                          width: node.width,
                          height: node.height,
                        }}
                        onPointerDown={(e) => handleNodePointerDown(e, ab, node, 'move')}
                        onPointerMove={handleNodePointerMove}
                        onPointerUp={handleNodePointerUp}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (wiringSource) {
                            if (wiringSource.artboardId !== ab.id) {
                              onCompleteWiring(ab.id);
                            }
                            return;
                          }
                          onSelectNode(ab.id, node.id);
                        }}
                        className={`absolute group ${
                          state.mode === 'design' && !node.locked
                            ? 'cursor-grab active:cursor-grabbing'
                            : 'cursor-pointer'
                        } ${draggingNodeId === node.id ? 'z-30 opacity-90' : 'z-10'}`}
                      >
                        <div
                          className={`w-full h-full rounded-[10px] ${
                            isNodeSelected
                              ? state.mode === 'inspect'
                                ? 'ring-2 ring-[#dc2626]'
                                : 'ring-2 ring-[#2563eb]'
                              : isBatchHighlighted
                              ? 'ring-2 ring-[#d97706]'
                              : hasEdge && state.mode === 'prototype'
                              ? 'ring-1 ring-[#2563eb]'
                              : ''
                          }`}
                        >
                          <FrameNodeRenderer node={node} tokens={state.tokens} />
                        </div>

                        {/* Master / Instance Corner Badge */}
                        {(node.isMaster || node.masterId) && (
                          <span
                            title={node.isMaster ? 'Master Component' : 'Linked Instance'}
                            className="absolute -top-2 -left-1.5 px-1 rounded bg-[#2563eb] text-[#ffffff] font-mono text-[9px] leading-tight pointer-events-none z-20"
                          >
                            {node.isMaster ? '◆' : '◇'}
                          </span>
                        )}

                        {/* WCAG Tab Focus Order Overlay Badge */}
                        {state.showTabOrder && (
                          <span
                            data-testid={`frame-tab-badge-${node.id}`}
                            className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[#000000] text-[#ffffff] border border-[#ffffff] font-mono text-[9.5px] font-bold flex items-center justify-center shadow pointer-events-none z-30 tabular-nums"
                          >
                            {tabIdx + 1}
                          </span>
                        )}

                        {/* Dev Annotation Dot in Inspect Mode */}
                        {state.mode === 'inspect' && (node.devAnnotation?.endpoint || node.devAnnotation?.rule) && (
                          <span
                            title={`Dev Spec: ${node.devAnnotation.endpoint || node.devAnnotation.rule}`}
                            className="absolute -top-2 right-1 px-1.5 py-0.5 rounded bg-[#000000] text-[#ffffff] font-mono text-[8.5px] uppercase pointer-events-none z-20"
                          >
                            Spec
                          </span>
                        )}

                        {/* Resize Handle in Design Mode */}
                        {state.mode === 'design' && isNodeSelected && !node.locked && (
                          <div
                            title="Drag to resize"
                            onPointerDown={(e) => handleNodePointerDown(e, ab, node, 'resize')}
                            onPointerMove={handleNodePointerMove}
                            onPointerUp={handleNodePointerUp}
                            className="absolute -right-1.5 -bottom-1.5 w-3.5 h-3.5 rounded-full bg-[#2563eb] border-2 border-[#ffffff] cursor-nwse-resize z-30"
                          />
                        )}

                        {/* Prototype Connector Port in Prototype Mode */}
                        {state.mode === 'prototype' && (
                          <button
                            type="button"
                            title="Wire click transition to another screen"
                            aria-label={`Wire prototype transition from ${node.label}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectNode(ab.id, node.id);
                              onStartWiring(ab.id, node.id);
                            }}
                            className={`absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-[#ffffff] text-[#ffffff] text-[11px] font-bold flex items-center justify-center shadow cursor-pointer z-30 transition-opacity ${
                              isNodeSelected || hasEdge
                                ? 'bg-[#2563eb] opacity-100'
                                : 'bg-[#2563eb]/85 opacity-0 group-hover:opacity-100'
                            }`}
                          >
                            +
                          </button>
                        )}
                      </div>
                    );
                  })}

                  {/* Pinned Prototype Reviewer Comments Indicator */}
                  {state.comments
                    .filter((c) => c.artboardId === ab.id && !c.resolved)
                    .map((comment, idx) => (
                      <div
                        key={comment.id}
                        title={`${comment.author}: ${comment.text}`}
                        style={{ left: `${comment.xPct}%`, top: `${comment.yPct}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#000000] text-[#ffffff] border-2 border-[#ffffff] font-mono text-[10px] font-bold flex items-center justify-center shadow z-20 pointer-events-none"
                      >
                        {idx + 1}
                      </div>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

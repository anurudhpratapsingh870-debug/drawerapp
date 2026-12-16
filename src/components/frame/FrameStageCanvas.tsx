import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEVICE_PRESETS,
  FrameArtboard,
  FrameNode,
  FrameState,
  computeElementSpacingGuides,
  computeSiblingDistanceGuides,
  resolveActiveTokenPalette,
  snapToGrid,
} from '../../utils/frameEngine';
import { FrameNodeRenderer } from './FrameNodeRenderer';

interface FrameStageCanvasProps {
  state: FrameState;
  selectedArtboardId: string | null;
  selectedNodeId: string | null;
  selectedEdgeId?: string | null;
  highlightedNodeKeys?: Set<string>;
  wiringSource: { artboardId: string; nodeId: string } | null;
  stageScrollTarget?: { artboardId: string; nonce: number } | null;
  onSelectArtboard: (artboardId: string) => void;
  onSelectNode: (artboardId: string, nodeId: string) => void;
  onSelectEdge?: (edgeId: string, sourceArtboardId: string, sourceNodeId: string) => void;
  onUpdateNode: (artboardId: string, nodeId: string, patch: Partial<FrameNode>) => void;
  onReorderDragNode?: (artboardId: string, nodeId: string, centerX: number, centerY: number) => void;
  onMoveNodeBetweenArtboards?: (
    sourceArtboardId: string,
    targetArtboardId: string,
    nodeId: string,
    dropX: number,
    dropY: number
  ) => void;
  onResizeArtboardWidth?: (artboardId: string, nextWidth: number) => void;
  onStartWiring: (artboardId: string, nodeId: string) => void;
  onCompleteWiring: (
    targetArtboardId: string,
    overrideSource?: { artboardId: string; nodeId: string }
  ) => void;
  onCancelWiring: () => void;
}

export function FrameStageCanvas({
  state,
  selectedArtboardId,
  selectedNodeId,
  selectedEdgeId,
  highlightedNodeKeys,
  wiringSource,
  stageScrollTarget,
  onSelectArtboard,
  onSelectNode,
  onSelectEdge,
  onUpdateNode,
  onReorderDragNode,
  onMoveNodeBetweenArtboards,
  onResizeArtboardWidth,
  onStartWiring,
  onCompleteWiring,
  onCancelWiring,
}: FrameStageCanvasProps) {
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const stageContentRef = useRef<HTMLDivElement | null>(null);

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
    moved: boolean;
  } | null>(null);

  const artboardResizeRef = useRef<{
    artboardId: string;
    startClientX: number;
    origWidth: number;
  } | null>(null);

  const wireDragRef = useRef<{
    sourceArtboardId: string;
    sourceNodeId: string;
    startClientX: number;
    startClientY: number;
    startStageX: number;
    startStageY: number;
    moved: boolean;
  } | null>(null);

  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [dropTargetArtboardId, setDropTargetArtboardId] = useState<string | null>(null);
  const [resizingArtboardId, setResizingArtboardId] = useState<string | null>(null);
  const [wireDragLine, setWireDragLine] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    hoverArtboardId: string | null;
  } | null>(null);
  const [altPressed, setAltPressed] = useState(false);
  const [hoveredNode, setHoveredNode] = useState<{ artboardId: string; nodeId: string } | null>(
    null
  );

  const stageBounds = useMemo(() => {
    const maxX = state.artboards.reduce((m, ab) => Math.max(m, ab.x + ab.width + 160), 1200);
    const maxY = state.artboards.reduce((m, ab) => Math.max(m, ab.y + ab.height + 140), 920);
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

  // Smoothly pan stage when an artboard is clicked in Left Rail or Flow Ledger
  useEffect(() => {
    if (!stageScrollTarget || !stageContainerRef.current) return;
    const ab = artboardMap.get(stageScrollTarget.artboardId);
    if (!ab) return;
    stageContainerRef.current.scrollTo({
      left: Math.max(0, ab.x * state.zoom - 48),
      top: Math.max(0, ab.y * state.zoom - 24),
      behavior: 'smooth',
    });
  }, [stageScrollTarget, artboardMap, state.zoom]);

  // Alt-key tracking for Figma-style pixel distance guides
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setAltPressed(true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setAltPressed(false);
    };
    const onBlur = () => setAltPressed(false);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);

  const clientToStage = (clientX: number, clientY: number) => {
    const rect = stageContentRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: (clientX - rect.left) / state.zoom,
      y: (clientY - rect.top) / state.zoom,
    };
  };

  const hitTestArtboard = (stageX: number, stageY: number): FrameArtboard | null => {
    for (const ab of state.artboards) {
      if (
        stageX >= ab.x &&
        stageX <= ab.x + ab.width &&
        stageY >= ab.y &&
        stageY <= ab.y + 32 + ab.height
      ) {
        return ab;
      }
    }
    return null;
  };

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
      moved: false,
    };
    setDraggingNodeId(node.id);
  };

  const handleNodePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = (e.clientX - drag.startClientX) / state.zoom;
    const dy = (e.clientY - drag.startClientY) / state.zoom;
    if (Math.hypot(dx, dy) > 4) {
      drag.moved = true;
    }

    if (drag.mode === 'move') {
      const stagePt = clientToStage(e.clientX, e.clientY);
      const hitAb = hitTestArtboard(stagePt.x, stagePt.y);
      if (hitAb && hitAb.id !== drag.artboardId) {
        setDropTargetArtboardId(hitAb.id);
      } else {
        setDropTargetArtboardId(null);
      }

      const rawX = Math.max(0, Math.min(drag.artboardW - drag.origW, drag.origX + dx));
      const rawY = Math.max(0, Math.min(drag.artboardH - drag.origH, drag.origY + dy));
      onUpdateNode(drag.artboardId, drag.nodeId, {
        x: snapToGrid(rawX, state.gridSize, state.gridSnap),
        y: snapToGrid(rawY, state.gridSize, state.gridSnap),
      });
    } else {
      const rawW = Math.max(36, Math.min(drag.artboardW - drag.origX, drag.origW + dx));
      const rawH = Math.max(32, Math.min(drag.artboardH - drag.origY, drag.origH + dy));
      onUpdateNode(drag.artboardId, drag.nodeId, {
        width: snapToGrid(rawW, state.gridSize, state.gridSnap),
        height: snapToGrid(rawH, state.gridSize, state.gridSnap),
      });
    }
  };

  const handleNodePointerUp = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    setDraggingNodeId(null);

    if (drag.mode === 'move' && drag.moved) {
      const stagePt = clientToStage(e.clientX, e.clientY);
      const hitAb = hitTestArtboard(stagePt.x, stagePt.y);
      if (hitAb && hitAb.id !== drag.artboardId && onMoveNodeBetweenArtboards) {
        const dropX = stagePt.x - hitAb.x - drag.origW / 2;
        const dropY = stagePt.y - (hitAb.y + 32) - drag.origH / 2;
        onMoveNodeBetweenArtboards(drag.artboardId, hitAb.id, drag.nodeId, dropX, dropY);
      } else {
        const srcAb = artboardMap.get(drag.artboardId);
        const movedNode = srcAb?.nodes.find((n) => n.id === drag.nodeId);
        if (srcAb && srcAb.layoutMode !== 'free' && movedNode && onReorderDragNode) {
          onReorderDragNode(
            srcAb.id,
            movedNode.id,
            movedNode.x + movedNode.width / 2,
            movedNode.y + movedNode.height / 2
          );
        }
      }
    }
    setDropTargetArtboardId(null);
  };

  // Artboard right-edge width resize handlers
  const handleArtboardResizePointerDown = (e: React.PointerEvent, ab: FrameArtboard) => {
    e.stopPropagation();
    if (state.mode !== 'design' || !onResizeArtboardWidth) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    artboardResizeRef.current = {
      artboardId: ab.id,
      startClientX: e.clientX,
      origWidth: ab.width,
    };
    setResizingArtboardId(ab.id);
  };

  const handleArtboardResizePointerMove = (e: React.PointerEvent) => {
    const resize = artboardResizeRef.current;
    if (!resize || !onResizeArtboardWidth) return;
    const dx = (e.clientX - resize.startClientX) / state.zoom;
    const nextWidth = Math.max(260, Math.min(1920, Math.round(resize.origWidth + dx)));
    onResizeArtboardWidth(resize.artboardId, nextWidth);
  };

  const handleArtboardResizePointerUp = () => {
    artboardResizeRef.current = null;
    setResizingArtboardId(null);
  };

  // Prototype drag-to-wire noodle handlers
  const handlePortPointerDown = (
    e: React.PointerEvent,
    ab: FrameArtboard,
    node: FrameNode
  ) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const startStageX = ab.x + node.x + node.width;
    const startStageY = ab.y + 32 + node.y + node.height / 2;
    wireDragRef.current = {
      sourceArtboardId: ab.id,
      sourceNodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startStageX,
      startStageY,
      moved: false,
    };
    onSelectNode(ab.id, node.id);
  };

  const handlePortPointerMove = (e: React.PointerEvent) => {
    const wd = wireDragRef.current;
    if (!wd) return;
    const dist = Math.hypot(e.clientX - wd.startClientX, e.clientY - wd.startClientY);
    if (dist > 6) {
      wd.moved = true;
      const pt = clientToStage(e.clientX, e.clientY);
      const hitAb = hitTestArtboard(pt.x, pt.y);
      setWireDragLine({
        x1: wd.startStageX,
        y1: wd.startStageY,
        x2: pt.x,
        y2: pt.y,
        hoverArtboardId: hitAb?.id || null,
      });
    }
  };

  const handlePortPointerUp = (e: React.PointerEvent) => {
    const wd = wireDragRef.current;
    if (!wd) return;
    wireDragRef.current = null;
    setWireDragLine(null);

    if (wd.moved) {
      const pt = clientToStage(e.clientX, e.clientY);
      const hitAb = hitTestArtboard(pt.x, pt.y);
      if (hitAb) {
        onCompleteWiring(hitAb.id, {
          artboardId: wd.sourceArtboardId,
          nodeId: wd.sourceNodeId,
        });
      }
    } else {
      onStartWiring(wd.sourceArtboardId, wd.sourceNodeId);
    }
  };

  // Precompute non-overlapping prototype noodle geometry & pill coordinates
  const edgeGeometries = useMemo(() => {
    const placedPills: { x: number; y: number }[] = [];
    const results: {
      edge: FrameState['edges'][number];
      d: string;
      pillX: number;
      pillY: number;
      pillWidth: number;
      labelText: string;
    }[] = [];

    state.edges.forEach((edge, edgeIdx) => {
      const srcAb = artboardMap.get(edge.sourceArtboardId);
      const dstAb = artboardMap.get(edge.targetArtboardId);
      if (!srcAb || !dstAb) return;
      const srcNode = srcAb.nodes.find((n) => n.id === edge.sourceNodeId);
      if (!srcNode) return;

      const isSelfLoop = srcAb.id === dstAb.id;
      const goingRight = dstAb.x >= srcAb.x;
      let x1 = srcAb.x + (isSelfLoop || goingRight ? srcNode.x + srcNode.width : srcNode.x);
      let y1 = srcAb.y + 32 + srcNode.y + srcNode.height / 2;
      let x2 = isSelfLoop
        ? dstAb.x + dstAb.width
        : goingRight
        ? dstAb.x
        : dstAb.x + dstAb.width;
      let y2 = isSelfLoop
        ? dstAb.y + 84 + (edgeIdx % 3) * 32
        : dstAb.y + 72 + (edgeIdx % 4) * 38;

      let d = '';
      let pillX = 0;
      let pillY = 0;

      if (isSelfLoop) {
        const loopOffset = 88 + (edgeIdx % 3) * 26;
        d = `M ${x1} ${y1} C ${x1 + loopOffset} ${y1}, ${x2 + loopOffset} ${y2}, ${x2} ${y2}`;
        pillX = Math.max(x1, x2) + loopOffset - 16;
        pillY = (y1 + y2) / 2;
      } else {
        const ctrlOffset = Math.max(64, Math.abs(x2 - x1) * 0.42);
        const cx1 = goingRight ? x1 + ctrlOffset : x1 - ctrlOffset;
        const cx2 = goingRight ? x2 - ctrlOffset : x2 + ctrlOffset;
        d = `M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`;
        // Bezier midpoint at t=0.5 for exact curve attachment
        pillX = 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2;
        pillY = 0.125 * y1 + 0.375 * y1 + 0.375 * y2 + 0.125 * y2;
      }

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
      const pillWidth = Math.max(108, Math.min(168, labelText.length * 6.8 + 18));

      // De-conflict overlapping pills vertically so labels never stack on one another
      let attempts = 0;
      while (
        attempts < 8 &&
        placedPills.some(
          (p) => Math.abs(p.y - pillY) < 26 && Math.abs(p.x - pillX) < pillWidth + 10
        )
      ) {
        pillY += attempts % 2 === 0 ? 28 : -28 * (Math.floor(attempts / 2) + 1);
        attempts += 1;
      }
      placedPills.push({ x: pillX, y: pillY });

      results.push({
        edge,
        d,
        pillX,
        pillY,
        pillWidth,
        labelText,
      });
    });

    return results;
  }, [artboardMap, state.edges]);

  const visionMode = state.visionSimulation || 'none';
  const stageVisionFilter =
    visionMode !== 'none' ? `url(#calque-vision-${visionMode})` : undefined;

  return (
    <div
      ref={stageContainerRef}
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
        <div className="sticky top-3 left-1/2 -translate-x-1/2 w-fit mx-auto z-40 px-4 py-2 rounded-full bg-[#2563eb] text-[#ffffff] text-[12px] font-medium shadow-lg flex items-center gap-3 whitespace-nowrap">
          <span>Click any target artboard (including same screen) to wire interaction</span>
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
          ref={stageContentRef}
          className="relative origin-top-left"
          style={{
            width: stageBounds.width,
            height: stageBounds.height,
            transform: `scale(${state.zoom})`,
          }}
        >
          {/* PROTOTYPE SVG INTERACTION NOODLES */}
          {(state.mode === 'prototype' || wiringSource || wireDragLine) && (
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
                <marker
                  id="frameProtoArrowSelected"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="7"
                  markerHeight="7"
                  orient="auto"
                >
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="#1d4ed8" />
                </marker>
              </defs>

              {edgeGeometries.map(({ edge, d, pillX, pillY, pillWidth, labelText }) => {
                const isSelected = selectedEdgeId === edge.id;
                return (
                  <g
                    key={edge.id}
                    className="pointer-events-auto cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectEdge?.(edge.id, edge.sourceArtboardId, edge.sourceNodeId);
                    }}
                  >
                    <path
                      d={d}
                      fill="none"
                      stroke={isSelected ? '#1d4ed8' : '#2563eb'}
                      strokeWidth={isSelected ? 3.2 : 2.1}
                      strokeOpacity={isSelected ? 1 : 0.85}
                      strokeDasharray={edge.condition?.variableName ? '6 4' : undefined}
                      markerEnd={
                        isSelected ? 'url(#frameProtoArrowSelected)' : 'url(#frameProtoArrow)'
                      }
                    />
                    <rect
                      x={pillX - pillWidth / 2}
                      y={pillY - 10}
                      width={pillWidth}
                      height={20}
                      rx={6}
                      fill={isSelected ? '#000000' : '#2563eb'}
                      stroke="#ffffff"
                      strokeWidth={isSelected ? 1.5 : 1}
                    />
                    <text
                      x={pillX}
                      y={pillY + 3.5}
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

              {/* Live pointer-drag noodle preview */}
              {wireDragLine && (
                <path
                  data-testid="frame-wire-drag-preview"
                  d={`M ${wireDragLine.x1} ${wireDragLine.y1} C ${wireDragLine.x1 + 64} ${wireDragLine.y1}, ${wireDragLine.x2 - 64} ${wireDragLine.y2}, ${wireDragLine.x2} ${wireDragLine.y2}`}
                  fill="none"
                  stroke="#2563eb"
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  markerEnd="url(#frameProtoArrow)"
                />
              )}
            </svg>
          )}

          {/* ARTBOARDS */}
          {state.artboards.map((ab) => {
            const isAbSelected = selectedArtboardId === ab.id;
            const isValidWireTarget =
              Boolean(wiringSource) || wireDragLine?.hoverArtboardId === ab.id;
            const isDropTarget = dropTargetArtboardId === ab.id;

            const selectedNodeInAb =
              isAbSelected && selectedNodeId
                ? ab.nodes.find((n) => n.id === selectedNodeId) || null
                : null;
            const inspectGuides =
              state.mode === 'inspect' && selectedNodeInAb
                ? computeElementSpacingGuides(ab, selectedNodeInAb)
                : null;

            // Alt+hover sibling pixel distance measurement
            const hoveredSibling =
              altPressed &&
              (state.mode === 'design' || state.mode === 'inspect') &&
              selectedNodeInAb &&
              hoveredNode &&
              hoveredNode.artboardId === ab.id &&
              hoveredNode.nodeId !== selectedNodeInAb.id
                ? ab.nodes.find((n) => n.id === hoveredNode.nodeId) || null
                : null;
            const siblingSegments =
              selectedNodeInAb && hoveredSibling
                ? computeSiblingDistanceGuides(selectedNodeInAb, hoveredSibling)
                : [];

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
                    onCompleteWiring(ab.id);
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
                  <span className="font-mono text-[10.5px] opacity-60 shrink-0 tabular-nums whitespace-nowrap">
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
                    isValidWireTarget || isDropTarget
                      ? 'ring-2 ring-[#2563eb] cursor-crosshair'
                      : isAbSelected
                      ? 'ring-2 ring-[#000000] dark:ring-[#ffffff]'
                      : 'border border-[#e6e6e6] dark:border-[#2a2a2e]'
                  }`}
                >
                  {/* Responsive Column Grid Overlay (4-col or 12-col) */}
                  {state.showLayoutGrid &&
                    (gridStyle === 'columns-4' || gridStyle === 'columns-12') && (
                      <div
                        className="absolute inset-0 pointer-events-none z-20 px-4 grid gap-2"
                        style={{
                          gridTemplateColumns: `repeat(${
                            gridStyle === 'columns-12' ? 12 : 4
                          }, minmax(0, 1fr))`,
                        }}
                      >
                        {Array.from({ length: gridStyle === 'columns-12' ? 12 : 4 }).map(
                          (_, i) => (
                            <div
                              key={i}
                              className="h-full bg-[#2563eb]/8 border-x border-[#2563eb]/15"
                            />
                          )
                        )}
                      </div>
                    )}

                  {/* DEV INSPECT REDLINE SPACING GUIDES (Top, Right, Bottom, Left + Nearest Gaps) */}
                  {state.mode === 'inspect' && selectedNodeInAb && inspectGuides && (
                    <div
                      data-testid="frame-inspect-guides"
                      className="absolute inset-0 pointer-events-none z-30"
                    >
                      {/* Top edge distance */}
                      <div
                        style={{
                          left: selectedNodeInAb.x + selectedNodeInAb.width / 2,
                          top: 0,
                          height: selectedNodeInAb.y,
                        }}
                        className="absolute w-px border-l border-dashed border-[#dc2626]"
                      >
                        <span className="absolute left-1.5 top-1/2 -translate-y-1/2 bg-[#dc2626] text-[#ffffff] font-mono text-[9.5px] px-1 rounded tabular-nums whitespace-nowrap">
                          {inspectGuides.top}px
                        </span>
                      </div>

                      {/* Bottom edge distance */}
                      {inspectGuides.bottom > 0 && (
                        <div
                          style={{
                            left: selectedNodeInAb.x + selectedNodeInAb.width / 2,
                            top: selectedNodeInAb.y + selectedNodeInAb.height,
                            height: inspectGuides.bottom,
                          }}
                          className="absolute w-px border-l border-dashed border-[#dc2626]"
                        >
                          <span className="absolute left-1.5 top-1/2 -translate-y-1/2 bg-[#dc2626] text-[#ffffff] font-mono text-[9.5px] px-1 rounded tabular-nums whitespace-nowrap">
                            {inspectGuides.bottom}px
                          </span>
                        </div>
                      )}

                      {/* Left edge distance */}
                      <div
                        style={{
                          left: 0,
                          top: selectedNodeInAb.y + selectedNodeInAb.height / 2,
                          width: selectedNodeInAb.x,
                        }}
                        className="absolute h-px border-t border-dashed border-[#dc2626]"
                      >
                        <span className="absolute -top-4 left-1/2 -translate-x-1/2 bg-[#dc2626] text-[#ffffff] font-mono text-[9.5px] px-1 rounded tabular-nums whitespace-nowrap">
                          {inspectGuides.left}px
                        </span>
                      </div>

                      {/* Right edge distance */}
                      <div
                        style={{
                          left: selectedNodeInAb.x + selectedNodeInAb.width,
                          top: selectedNodeInAb.y + selectedNodeInAb.height / 2,
                          width: inspectGuides.right,
                        }}
                        className="absolute h-px border-t border-dashed border-[#dc2626]"
                      >
                        <span className="absolute -top-4 left-1/2 -translate-x-1/2 bg-[#dc2626] text-[#ffffff] font-mono text-[9.5px] px-1 rounded tabular-nums whitespace-nowrap">
                          {inspectGuides.right}px
                        </span>
                      </div>

                      {/* Sibling Above Gap Redline */}
                      {inspectGuides.nearestAboveGap !== null &&
                        inspectGuides.nearestAboveGap > 0 && (
                          <div
                            style={{
                              left: selectedNodeInAb.x + 28,
                              top: selectedNodeInAb.y - inspectGuides.nearestAboveGap,
                              height: inspectGuides.nearestAboveGap,
                            }}
                            className="absolute w-px bg-[#dc2626]"
                          >
                            <span className="absolute left-1.5 top-1/2 -translate-y-1/2 bg-[#dc2626] text-[#ffffff] font-mono text-[9px] px-1 rounded tabular-nums whitespace-nowrap">
                              gap {inspectGuides.nearestAboveGap}px
                            </span>
                          </div>
                        )}

                      {/* Dimensions Pill */}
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

                  {/* ALT+HOVER PIXEL DISTANCE GUIDES */}
                  {siblingSegments.length > 0 && (
                    <div
                      data-testid="frame-alt-distance-guides"
                      className="absolute inset-0 pointer-events-none z-40"
                    >
                      {siblingSegments.map((seg, i) =>
                        seg.axis === 'vertical' ? (
                          <div
                            key={i}
                            style={{
                              left: seg.x1,
                              top: seg.y1,
                              height: Math.max(1, seg.y2 - seg.y1),
                            }}
                            className="absolute w-px bg-[#dc2626]"
                          >
                            <span className="absolute left-1.5 top-1/2 -translate-y-1/2 bg-[#dc2626] text-[#ffffff] font-mono text-[9.5px] px-1 rounded tabular-nums whitespace-nowrap">
                              {seg.distancePx}px
                            </span>
                          </div>
                        ) : (
                          <div
                            key={i}
                            style={{
                              left: seg.x1,
                              top: seg.y1,
                              width: Math.max(1, seg.x2 - seg.x1),
                            }}
                            className="absolute h-px bg-[#dc2626]"
                          >
                            <span className="absolute -top-4 left-1/2 -translate-x-1/2 bg-[#dc2626] text-[#ffffff] font-mono text-[9.5px] px-1 rounded tabular-nums whitespace-nowrap">
                              {seg.distancePx}px
                            </span>
                          </div>
                        )
                      )}
                    </div>
                  )}

                  {/* UI NODES */}
                  {visibleNodes.map((node, tabIdx) => {
                    const isNodeSelected = isAbSelected && selectedNodeId === node.id;
                    const isBatchHighlighted = highlightedNodeKeys?.has(`${ab.id}:${node.id}`);
                    const hasEdge = wiredNodeIds.has(`${ab.id}:${node.id}`);
                    const isAltHovered =
                      hoveredNode?.artboardId === ab.id &&
                      hoveredNode?.nodeId === node.id &&
                      altPressed &&
                      !isNodeSelected;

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
                        onPointerEnter={() => setHoveredNode({ artboardId: ab.id, nodeId: node.id })}
                        onPointerLeave={() =>
                          setHoveredNode((prev) =>
                            prev?.artboardId === ab.id && prev?.nodeId === node.id ? null : prev
                          )
                        }
                        onPointerDown={(e) => handleNodePointerDown(e, ab, node, 'move')}
                        onPointerMove={handleNodePointerMove}
                        onPointerUp={handleNodePointerUp}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (wiringSource) {
                            onCompleteWiring(ab.id);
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
                              : isAltHovered
                              ? 'ring-1 ring-[#dc2626]'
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
                        {state.mode === 'inspect' &&
                          (node.devAnnotation?.endpoint || node.devAnnotation?.rule) && (
                            <span
                              title={`Dev Spec: ${
                                node.devAnnotation.endpoint || node.devAnnotation.rule
                              }`}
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

                        {/* Prototype Connector Port in Prototype Mode (Click OR Drag-and-Drop Noodle) */}
                        {state.mode === 'prototype' && (
                          <button
                            type="button"
                            title="Click or drag noodle to wire interaction"
                            aria-label={`Wire prototype transition from ${node.label}`}
                            onPointerDown={(e) => handlePortPointerDown(e, ab, node)}
                            onPointerMove={handlePortPointerMove}
                            onPointerUp={handlePortPointerUp}
                            onClick={(e) => e.stopPropagation()}
                            className={`absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-[#ffffff] text-[#ffffff] text-[11px] font-bold flex items-center justify-center shadow cursor-crosshair z-30 transition-opacity ${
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

                  {/* Pinned Prototype Reviewer Comments Indicator (kept below dragged nodes & noodles) */}
                  {state.comments
                    .filter((c) => c.artboardId === ab.id && !c.resolved)
                    .map((comment, idx) => (
                      <div
                        key={comment.id}
                        title={`${comment.author}: ${comment.text}`}
                        style={{ left: `${comment.xPct}%`, top: `${comment.yPct}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#000000] text-[#ffffff] border-2 border-[#ffffff] font-mono text-[10px] font-bold flex items-center justify-center shadow z-[12] pointer-events-none"
                      >
                        {idx + 1}
                      </div>
                    ))}
                </div>

                {/* Draggable Right-Edge Breakpoint Resize Handle on Selected Artboard */}
                {state.mode === 'design' && isAbSelected && onResizeArtboardWidth && (
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Drag to resize artboard width and test responsive reflow"
                    data-testid="frame-artboard-resize-handle"
                    title="Drag horizontally to resize artboard width"
                    onPointerDown={(e) => handleArtboardResizePointerDown(e, ab)}
                    onPointerMove={handleArtboardResizePointerMove}
                    onPointerUp={handleArtboardResizePointerUp}
                    onClick={(e) => e.stopPropagation()}
                    className="absolute top-8 -right-3 bottom-0 w-4 flex items-center justify-center cursor-ew-resize group z-20"
                  >
                    <div
                      className={`w-1.5 h-12 rounded-full transition-colors ${
                        resizingArtboardId === ab.id
                          ? 'bg-[#2563eb]'
                          : 'bg-[#000000]/25 dark:bg-[#ffffff]/30 group-hover:bg-[#2563eb]'
                      }`}
                    />
                    {resizingArtboardId === ab.id && (
                      <span className="absolute left-5 px-1.5 py-0.5 rounded bg-[#000000] text-[#ffffff] font-mono text-[10px] tabular-nums whitespace-nowrap shadow">
                        {ab.width}px
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

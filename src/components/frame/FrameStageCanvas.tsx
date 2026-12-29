import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Monitor, Smartphone, Tablet } from 'lucide-react';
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
import { getChildNodes, getRootNodes } from '../../utils/frameStudioPro';

export type FrameContextMenuAction =
  | 'duplicate'
  | 'master'
  | 'group'
  | 'auto-layout'
  | 'bring-front'
  | 'copy-tailwind'
  | 'copy-css'
  | 'delete';

interface FrameStageCanvasProps {
  state: FrameState;
  tool?: 'select' | 'hand';
  visibleArtboards?: FrameArtboard[];
  selectedArtboardId: string | null;
  selectedNodeId: string | null;
  selectedNodeIds?: string[];
  selectedEdgeId?: string | null;
  highlightedNodeKeys?: Set<string>;
  wiringSource: { artboardId: string; nodeId: string } | null;
  stageScrollTarget?: { artboardId: string; nonce: number } | null;
  extractingRefId?: string | null;
  onSelectArtboard: (artboardId: string) => void;
  onSelectNode: (artboardId: string, nodeId: string, additive?: boolean) => void;
  onSelectCanvasBackground?: () => void;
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
  onContextAction?: (
    action: FrameContextMenuAction,
    artboardId: string,
    nodeId?: string
  ) => void;
  onAddGuide?: (axis: 'x' | 'y', pos: number) => void;
  onRemoveGuide?: (guideId: string) => void;
  onExtractReference?: (refId: string) => void;
  onRemoveReference?: (refId: string) => void;
}

export function FrameStageCanvas({
  state,
  tool = 'select',
  visibleArtboards,
  selectedArtboardId,
  selectedNodeId,
  selectedNodeIds = [],
  selectedEdgeId,
  highlightedNodeKeys,
  wiringSource,
  stageScrollTarget,
  extractingRefId,
  onSelectArtboard,
  onSelectNode,
  onSelectCanvasBackground,
  onSelectEdge,
  onUpdateNode,
  onReorderDragNode,
  onMoveNodeBetweenArtboards,
  onResizeArtboardWidth,
  onStartWiring,
  onCompleteWiring,
  onCancelWiring,
  onContextAction,
  onAddGuide,
  onRemoveGuide,
  onExtractReference,
  onRemoveReference,
}: FrameStageCanvasProps) {
  const renderedArtboards = visibleArtboards || state.artboards;
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const stageContentRef = useRef<HTMLDivElement | null>(null);
  const panRef = useRef<{ id: number; x: number; y: number; left: number; top: number } | null>(null);
  const [isPanning, setIsPanning] = useState(false);

  const dragRef = useRef<{
    artboardId: string;
    nodeId: string;
    mode: 'move' | 'resize' | 'rotate';
    handle?: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
    origRot: number;
    centerX: number;
    centerY: number;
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
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    artboardId: string;
    nodeId?: string;
  } | null>(null);

  const stageBounds = useMemo(() => {
    const abMaxX = renderedArtboards.reduce((m, ab) => Math.max(m, ab.x + ab.width + 160), 1200);
    const abMaxY = renderedArtboards.reduce((m, ab) => Math.max(m, ab.y + ab.height + 140), 920);
    const refs = state.references || [];
    const refMaxX = refs.reduce((m, r) => Math.max(m, r.x + r.width + 120), 0);
    const refMaxY = refs.reduce((m, r) => Math.max(m, r.y + r.height + 140), 0);
    return { width: Math.max(abMaxX, refMaxX), height: Math.max(abMaxY, refMaxY) };
  }, [renderedArtboards, state.references]);

  const artboardMap = useMemo(
    () => new Map(renderedArtboards.map((ab) => [ab.id, ab])),
    [renderedArtboards]
  );

  const wiredNodeIds = useMemo(
    () => new Set(state.edges.map((e) => `${e.sourceArtboardId}:${e.sourceNodeId}`)),
    [state.edges]
  );

  const palette = useMemo(() => resolveActiveTokenPalette(state.tokens), [state.tokens]);

  useEffect(() => {
    if (!stageScrollTarget || !stageContainerRef.current) return;
    const ab = artboardMap.get(stageScrollTarget.artboardId);
    if (!ab) return;
    stageContainerRef.current.scrollTo({
      left: Math.max(0, ab.x * state.zoom - 48),
      top: Math.max(0, ab.y * state.zoom - 24),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  }, [stageScrollTarget, artboardMap, state.zoom]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setAltPressed(true);
      if (e.key === 'Escape') setContextMenu(null);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Alt') setAltPressed(false);
    };
    const onBlur = () => setAltPressed(false);
    const onWindowClick = () => setContextMenu(null);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    window.addEventListener('click', onWindowClick);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('click', onWindowClick);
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
    for (const ab of renderedArtboards) {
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
    mode: 'move' | 'resize' | 'rotate',
    handle?: 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'
  ) => {
    if (e.button === 2) return;
    e.stopPropagation();
    setContextMenu(null);
    if (wiringSource) {
      onCompleteWiring(ab.id);
      return;
    }
    onSelectNode(ab.id, node.id, e.shiftKey);
    if (state.mode !== 'design' || node.locked || (mode === 'move' && e.shiftKey)) return;

    const targetEl = e.currentTarget as HTMLElement;
    targetEl.setPointerCapture(e.pointerId);
    const nodeRect = (mode === 'move' ? targetEl : targetEl.parentElement)?.getBoundingClientRect();
    dragRef.current = {
      artboardId: ab.id,
      nodeId: node.id,
      mode,
      handle,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: node.x,
      origY: node.y,
      origW: node.width,
      origH: node.height,
      origRot: node.rotation || 0,
      centerX: nodeRect ? nodeRect.left + nodeRect.width / 2 : e.clientX,
      centerY: nodeRect ? nodeRect.top + nodeRect.height / 2 : e.clientY,
      artboardW: ab.width,
      artboardH: ab.height,
      moved: false,
    };
    setDraggingNodeId(node.id);
  };

  const handleNodePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dxWorld = (e.clientX - drag.startClientX) / state.zoom;
    const dyWorld = (e.clientY - drag.startClientY) / state.zoom;
    if (Math.hypot(dxWorld, dyWorld) > 4) {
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

      const rawX = Math.max(0, Math.min(drag.artboardW - drag.origW, drag.origX + dxWorld));
      const rawY = Math.max(0, Math.min(drag.artboardH - drag.origH, drag.origY + dyWorld));
      onUpdateNode(drag.artboardId, drag.nodeId, {
        x: snapToGrid(rawX, state.gridSize, state.gridSnap),
        y: snapToGrid(rawY, state.gridSize, state.gridSnap),
      });
    } else if (drag.mode === 'rotate') {
      const rawDeg =
        Math.atan2(e.clientY - drag.centerY, e.clientX - drag.centerX) * (180 / Math.PI) + 90;
      let norm = ((Math.round(rawDeg) + 540) % 360) - 180;
      if (e.shiftKey) {
        norm = Math.round(norm / 15) * 15;
      }
      onUpdateNode(drag.artboardId, drag.nodeId, { rotation: norm });
    } else {
      const h = drag.handle || 'se';
      const radNeg = (-drag.origRot * Math.PI) / 180;
      const dx = dxWorld * Math.cos(radNeg) - dyWorld * Math.sin(radNeg);
      const dy = dxWorld * Math.sin(radNeg) + dyWorld * Math.cos(radNeg);

      let dLeft = h.includes('w') ? dx : 0;
      let dRight = h.includes('e') ? dx : 0;
      let dTop = h.includes('n') ? dy : 0;
      let dBottom = h.includes('s') ? dy : 0;

      let nextW = drag.origW - dLeft + dRight;
      let nextH = drag.origH - dTop + dBottom;

      const isCorner = h.length === 2;
      if (e.shiftKey && isCorner) {
        const aspect = drag.origW / Math.max(1, drag.origH);
        if (Math.abs(nextW - drag.origW) >= Math.abs(nextH - drag.origH) * aspect) {
          nextH = nextW / aspect;
        } else {
          nextW = nextH * aspect;
        }
      }

      nextW = Math.max(24, Math.min(2400, nextW));
      nextH = Math.max(20, Math.min(2400, nextH));

      const effDLeft = h.includes('w') ? drag.origW - nextW : 0;
      const effDRight = h.includes('e') ? nextW - drag.origW : 0;
      const effDTop = h.includes('n') ? drag.origH - nextH : 0;
      const effDBottom = h.includes('s') ? nextH - drag.origH : 0;

      const cxLocal = (effDLeft + effDRight) / 2;
      const cyLocal = (effDTop + effDBottom) / 2;
      const radPos = (drag.origRot * Math.PI) / 180;
      const cxWorld = cxLocal * Math.cos(radPos) - cyLocal * Math.sin(radPos);
      const cyWorld = cxLocal * Math.sin(radPos) + cyLocal * Math.cos(radPos);

      const rawX = drag.origX + drag.origW / 2 + cxWorld - nextW / 2;
      const rawY = drag.origY + drag.origH / 2 + cyWorld - nextH / 2;

      onUpdateNode(drag.artboardId, drag.nodeId, {
        x: snapToGrid(rawX, state.gridSize, state.gridSnap),
        y: snapToGrid(rawY, state.gridSize, state.gridSnap),
        width: snapToGrid(nextW, state.gridSize, state.gridSnap),
        height: snapToGrid(nextH, state.gridSize, state.gridSnap),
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
      const x1 = srcAb.x + (isSelfLoop || goingRight ? srcNode.x + srcNode.width : srcNode.x);
      const y1 = srcAb.y + 32 + srcNode.y + srcNode.height / 2;
      const x2 = isSelfLoop
        ? dstAb.x + dstAb.width
        : goingRight
        ? dstAb.x
        : dstAb.x + dstAb.width;
      const y2 = isSelfLoop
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

  const openContextMenu = (
    e: React.MouseEvent,
    artboardId: string,
    nodeId?: string
  ) => {
    e.preventDefault();
    e.stopPropagation();
    const clampedX = Math.min(window.innerWidth - 220, Math.max(12, e.clientX));
    const clampedY = Math.min(window.innerHeight - 280, Math.max(58, e.clientY));
    if (nodeId) {
      onSelectNode(artboardId, nodeId, false);
    } else {
      onSelectArtboard(artboardId);
    }
    setContextMenu({ x: clampedX, y: clampedY, artboardId, nodeId });
  };

  const rulerTicksX = useMemo(() => {
    const ticks: number[] = [];
    for (let x = 0; x <= stageBounds.width; x += 100) ticks.push(x);
    return ticks;
  }, [stageBounds.width]);

  const rulerTicksY = useMemo(() => {
    const ticks: number[] = [];
    for (let y = 0; y <= stageBounds.height; y += 100) ticks.push(y);
    return ticks;
  }, [stageBounds.height]);

  return (
    <div
      ref={stageContainerRef}
      tabIndex={0}
      role="region"
      aria-label="Frame design canvas"
      data-testid="frame-stage-canvas"
      data-vision-mode={visionMode}
      data-tool={tool}
      data-panning={isPanning}
      onPointerDownCapture={(event) => {
        if (tool !== 'hand' || event.button !== 0 || !event.isPrimary) return;
        event.preventDefault();
        event.stopPropagation();
        const stage = event.currentTarget;
        stage.setPointerCapture(event.pointerId);
        panRef.current = { id: event.pointerId, x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop };
        setIsPanning(true);
      }}
      onPointerMove={(event) => {
        const pan = panRef.current;
        if (!pan || pan.id !== event.pointerId) return;
        event.currentTarget.scrollLeft = pan.left + pan.x - event.clientX;
        event.currentTarget.scrollTop = pan.top + pan.y - event.clientY;
      }}
      onLostPointerCapture={(event) => {
        if (event.target !== event.currentTarget || panRef.current?.id !== event.pointerId) return;
        panRef.current = null;
        setIsPanning(false);
      }}
      onClickCapture={(event) => {
        if (tool === 'hand') event.stopPropagation();
      }}
      onKeyDown={(event) => {
        if (tool !== 'hand' || event.target !== event.currentTarget) return;
        const step = event.shiftKey ? 160 : 40;
        const offsets: Record<string, [number, number]> = {
          ArrowLeft: [-step, 0],
          ArrowRight: [step, 0],
          ArrowUp: [0, -step],
          ArrowDown: [0, step],
        };
        const offset = offsets[event.key];
        if (!offset) return;
        event.preventDefault();
        event.stopPropagation();
        event.currentTarget.scrollBy(...offset);
      }}
      data-rulers={state.showRulers ? 'on' : 'off'}
      onClick={() => {
        setContextMenu(null);
        if (wiringSource) {
          onCancelWiring();
          return;
        }
        onSelectCanvasBackground?.();
      }}
      className="frame-canvas velum-thin-scroll flex-1 overflow-auto relative select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--velum-accent-brand)]"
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

      {/* Viewport Rulers (Shift+R) */}
      {state.showRulers && (
        <div data-testid="frame-viewport-rulers" className="pointer-events-none">
          {/* Top Horizontal Ruler */}
          <div
            onClick={(e) => {
              e.stopPropagation();
              const pt = clientToStage(e.clientX, e.clientY);
              onAddGuide?.('x', Math.max(0, Math.round(pt.x)));
            }}
            title="Click horizontal ruler to place vertical guide"
            className="sticky top-0 left-5 right-0 h-5 z-30 bg-[var(--velum-surface)]/95 border-b border-[var(--velum-border)] flex items-end pointer-events-auto cursor-crosshair ml-5 overflow-hidden"
          >
            {rulerTicksX.map((tick) => (
              <div
                key={tick}
                style={{ left: Math.round(tick * state.zoom) }}
                className="absolute bottom-0 h-2 border-l border-[var(--velum-border-strong)] pl-1 tabular-nums text-[11px] leading-none text-[var(--velum-ink-muted)] "
              >
                {tick}
              </div>
            ))}
          </div>

          {/* Left Vertical Ruler */}
          <div
            onClick={(e) => {
              e.stopPropagation();
              const pt = clientToStage(e.clientX, e.clientY);
              onAddGuide?.('y', Math.max(0, Math.round(pt.y)));
            }}
            title="Click vertical ruler to place horizontal guide"
            className="sticky left-0 top-5 bottom-0 w-5 h-[calc(100%-20px)] float-left z-30 bg-[var(--velum-surface)]/95 border-r border-[var(--velum-border)] pointer-events-auto cursor-crosshair overflow-hidden"
          >
            {rulerTicksY.map((tick) => (
              <div
                key={tick}
                style={{ top: Math.round(tick * state.zoom) }}
                className="absolute left-0 w-2 border-t border-[var(--velum-border-strong)] pt-0.5 pl-0.5 tabular-nums text-[11px] leading-none text-[var(--velum-ink-muted)] "
              >
                {tick}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Vision Simulation Banner */}
      {visionMode !== 'none' && (
        <div className="sticky top-3 left-3 w-fit z-30 px-3 py-1.5 rounded-[8px] bg-[var(--velum-ink)] text-[var(--velum-surface)] font-mono text-[11px] shadow-[var(--shadow-l2)] ml-3 mt-2">
          Vision Simulator Active: {visionMode}
        </div>
      )}

      {/* Active Prototype Wiring Banner */}
      {wiringSource && (
        <div className="sticky top-3 left-1/2 -translate-x-1/2 w-fit mx-auto z-40 px-3.5 py-1.5 rounded-[8px] bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] text-[12px] font-medium shadow-[var(--shadow-l3)] flex items-center gap-3 whitespace-nowrap">
          <span>Click any target artboard (including same screen) to wire interaction</span>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCancelWiring();
            }}
            className="underline tabular-nums text-[11px] cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      <div
        className="relative origin-top-left overflow-hidden"
        style={{
          width: stageBounds.width * state.zoom,
          height: stageBounds.height * state.zoom,
          filter: stageVisionFilter,
        }}
      >
        <div
          ref={stageContentRef}
          className="relative origin-top-left overflow-hidden"
          style={{
            width: stageBounds.width,
            height: stageBounds.height,
            transform: Math.abs(state.zoom - 1) < 0.001 ? undefined : `scale(${state.zoom})`,
          }}
        >
          {/* USER GUIDES (Placed from Rulers) */}
          {state.showRulers &&
            (state.guides || []).map((g) =>
              g.axis === 'x' ? (
                <div
                  key={g.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveGuide?.(g.id);
                  }}
                  title={`Vertical guide at ${g.pos}px (click to remove)`}
                  style={{ left: g.pos, top: 0, height: stageBounds.height }}
                  className="absolute w-px bg-[var(--velum-accent-brand)]/70 z-25 cursor-pointer hover:bg-red-600"
                />
              ) : (
                <div
                  key={g.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveGuide?.(g.id);
                  }}
                  title={`Horizontal guide at ${g.pos}px (click to remove)`}
                  style={{ top: g.pos, left: 0, width: stageBounds.width }}
                  className="absolute h-px bg-[var(--velum-accent-brand)]/70 z-25 cursor-pointer hover:bg-red-600"
                />
              )
            )}

          {/* PROTOTYPE SVG INTERACTION NOODLES */}
          {(state.mode === 'prototype' || wiringSource || wireDragLine) && (
            <svg
              data-testid="frame-prototype-noodles"
              width={stageBounds.width}
              height={stageBounds.height}
              viewBox={`0 0 ${stageBounds.width} ${stageBounds.height}`}
              className="absolute inset-0 pointer-events-none z-20 overflow-hidden"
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
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--velum-accent-brand)" />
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
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--velum-accent-brand-hover)" />
                </marker>
              </defs>

              {edgeGeometries.map(({ edge, d, pillX, pillY, pillWidth, labelText }) => {
                const isSelected = selectedEdgeId === edge.id;
                return (
                  <g
                    key={edge.id}
                    className="group pointer-events-auto cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectEdge?.(edge.id, edge.sourceArtboardId, edge.sourceNodeId);
                    }}
                  >
                    {/* Wide invisible hit target for easy clicking */}
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke={isSelected ? 'var(--velum-accent-brand-hover)' : 'var(--velum-accent-brand)'}
                      strokeWidth={isSelected ? 2.6 : 1.75}
                      strokeOpacity={isSelected ? 1 : 0.65}
                      strokeDasharray={edge.condition?.variableName ? '6 4' : undefined}
                      className="transition-all duration-150 group-hover:stroke-opacity-100"
                      markerEnd={
                        isSelected ? 'url(#frameProtoArrowSelected)' : 'url(#frameProtoArrow)'
                      }
                    />
                    <g
                      className={`transition-opacity duration-150 ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      <rect
                        x={pillX - pillWidth / 2}
                        y={pillY - 10}
                        width={pillWidth}
                        height={20}
                        rx={6}
                        fill={isSelected ? 'var(--velum-ink)' : 'var(--velum-accent-brand)'}
                        stroke="var(--velum-surface)"
                        strokeWidth={1.5}
                      />
                      <text
                        x={pillX}
                        y={pillY + 3.5}
                        textAnchor="middle"
                        fontSize="10"
                        fontFamily="var(--mono)"
                        fill="var(--velum-on-accent-brand)"
                      >
                        {labelText}
                      </text>
                    </g>
                  </g>
                );
              })}

              {wireDragLine && (
                <path
                  data-testid="frame-wire-drag-preview"
                  d={`M ${wireDragLine.x1} ${wireDragLine.y1} C ${wireDragLine.x1 + 64} ${wireDragLine.y1}, ${wireDragLine.x2 - 64} ${wireDragLine.y2}, ${wireDragLine.x2} ${wireDragLine.y2}`}
                  fill="none"
                  stroke="var(--velum-accent-brand)"
                  strokeWidth={2.5}
                  strokeDasharray="5 4"
                  markerEnd="url(#frameProtoArrow)"
                />
              )}
            </svg>
          )}

          {/* REFERENCE PINBOARD CARDS */}
          {(state.references || []).map((refCard) => (
            <div
              key={refCard.id}
              data-testid={`frame-ref-card-${refCard.id}`}
              style={{ left: refCard.x, top: refCard.y, width: refCard.width }}
              onClick={(e) => e.stopPropagation()}
              className="absolute rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] p-2 shadow-sm z-10 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-1.5 px-0.5">
                <span className="truncate text-[11px] font-medium text-[var(--velum-ink)]">
                  Ref · {refCard.label}
                </span>
                <div className="flex items-center gap-1 shrink-0">
                  {onExtractReference && (
                    <button
                      type="button"
                      disabled={extractingRefId === refCard.id}
                      onClick={() => onExtractReference(refCard.id)}
                      className="h-5.5 px-1.5 rounded-[5px] bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] text-[10.5px] font-medium cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      {extractingRefId === refCard.id ? 'Extracting…' : 'Extract system'}
                    </button>
                  )}
                  {onRemoveReference && (
                    <button
                      type="button"
                      onClick={() => onRemoveReference(refCard.id)}
                      aria-label={`Remove reference ${refCard.label}`}
                      className="w-5 h-5 rounded-[4px] text-[var(--velum-ink-muted)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] text-[11px] cursor-pointer"
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>
              <img
                src={refCard.imageDataUrl}
                alt={refCard.label}
                className="w-full rounded-[6px] border border-[var(--velum-border)] object-cover"
                style={{ maxHeight: Math.max(120, refCard.height) }}
                draggable={false}
              />
            </div>
          ))}

          {/* ARTBOARDS */}
          {renderedArtboards.map((ab) => {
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

            const multiSelectedInAb =
              isAbSelected && selectedNodeIds.length > 1
                ? ab.nodes.filter((n) => selectedNodeIds.includes(n.id))
                : [];
            const multiBox =
              multiSelectedInAb.length > 1
                ? {
                    x: Math.min(...multiSelectedInAb.map((n) => n.x)),
                    y: Math.min(...multiSelectedInAb.map((n) => n.y)),
                    right: Math.max(...multiSelectedInAb.map((n) => n.x + n.width)),
                    bottom: Math.max(...multiSelectedInAb.map((n) => n.y + n.height)),
                  }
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

            // Active node W×H dimension tooltip bounds so Alt pills never collide with it
            const dimTooltip = selectedNodeInAb
              ? {
                  cx: selectedNodeInAb.x + selectedNodeInAb.width / 2,
                  top: selectedNodeInAb.y + selectedNodeInAb.height + 6,
                }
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
                  setContextMenu(null);
                  if (wiringSource) {
                    onCompleteWiring(ab.id);
                    return;
                  }
                  onSelectArtboard(ab.id);
                }}
                onContextMenu={(e) => openContextMenu(e, ab.id)}
                className="absolute"
              >
                {/* Artboard Header Strip */}
                <div className="frame-artboard-heading h-8 flex items-center justify-between gap-2 px-1 mb-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {ab.isStartScreen && (
                      <span className="tabular-nums text-[11px] uppercase tracking-[0.06em] px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] font-semibold shrink-0">
                        Start
                      </span>
                    )}
                    {ab.devStatus === 'ready-for-dev' && (
                      <span className="tabular-nums text-[11px] uppercase tracking-[0.04em] px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-pine)]/15 text-[var(--velum-pine)] font-semibold shrink-0">
                        Ready
                      </span>
                    )}
                    {ab.devStatus === 'in-review' && (
                      <span className="tabular-nums text-[11px] uppercase tracking-[0.04em] px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-brass)]/15 text-[var(--velum-brass)] font-semibold shrink-0">
                        Review
                      </span>
                    )}
                    <span className="text-[var(--velum-ink-muted)] shrink-0">
                      {ab.preset === 'desktop' ? (
                        <Monitor size={12.5} strokeWidth={1.75} />
                      ) : ab.preset === 'tablet' ? (
                        <Tablet size={12.5} strokeWidth={1.75} />
                      ) : (
                        <Smartphone size={12.5} strokeWidth={1.75} />
                      )}
                    </span>
                    <span className="text-[12.5px] font-medium text-[var(--velum-ink)] truncate">{ab.name}</span>
                  </div>
                  <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] shrink-0 whitespace-nowrap">
                    {ab.width} × {ab.height}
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
                  className={`relative rounded-[4px] overflow-hidden shadow-[0_1px_3px_rgba(15,23,42,0.05),0_12px_32px_-12px_rgba(15,23,42,0.12)] transition-shadow ${
                    isValidWireTarget || isDropTarget
                      ? 'ring-2 ring-[var(--velum-accent-brand)] cursor-crosshair'
                      : isAbSelected
                      ? 'ring-1 ring-[var(--velum-accent-brand)]'
                      : 'border border-[var(--velum-border)]'
                  }`}
                >
                  {/* Responsive Column Grid Overlay */}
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
                              className="h-full bg-blue-600/8 border-x border-blue-600/15"
                            />
                          )
                        )}
                      </div>
                    )}

                  {/* Figma-style Pixel Rulers on Active Artboard */}
                  {state.mode === 'design' && isAbSelected && (
                    <>
                      <div className="pointer-events-none absolute -top-4 left-0 right-0 h-4 bg-[var(--velum-surface)]/95 border-b border-[var(--velum-border)] z-20 overflow-hidden">
                        {selectedNodeInAb && (
                          <div
                            className="absolute top-0 bottom-0 bg-[var(--velum-accent-brand-soft)] border-x border-[var(--velum-accent-brand)]/50"
                            style={{ left: selectedNodeInAb.x, width: selectedNodeInAb.width }}
                          />
                        )}
                        {Array.from({ length: Math.floor(ab.width / 100) + 1 }, (_, i) => i * 100).map((px) => (
                          <span key={`rx-${px}`} className="absolute bottom-0 border-l border-[var(--velum-ink-muted)]/50 pl-0.5 text-[9px] font-mono tabular-nums text-[var(--velum-ink-muted)] leading-none pb-0.5" style={{ left: px }}>
                            {px}
                          </span>
                        ))}
                      </div>
                      <div className="pointer-events-none absolute top-0 bottom-0 -left-7 w-7 bg-[var(--velum-surface)]/95 border-r border-[var(--velum-border)] z-20 overflow-hidden">
                        {selectedNodeInAb && (
                          <div
                            className="absolute left-0 right-0 bg-[var(--velum-accent-brand-soft)] border-y border-[var(--velum-accent-brand)]/50"
                            style={{ top: selectedNodeInAb.y, height: selectedNodeInAb.height }}
                          />
                        )}
                        {Array.from({ length: Math.floor(ab.height / 100) + 1 }, (_, i) => i * 100).map((px) => (
                          <span key={`ry-${px}`} className="absolute right-0.5 border-t border-[var(--velum-ink-muted)]/50 pt-0.5 text-[9px] font-mono tabular-nums text-[var(--velum-ink-muted)] leading-none" style={{ top: px }}>
                            {px}
                          </span>
                        ))}
                      </div>
                    </>
                  )}

                  {/* Combined Multi-Select Bounding Box */}
                  {multiBox && (
                    <div
                      data-testid="frame-multiselect-bounds"
                      style={{
                        left: multiBox.x - 2,
                        top: multiBox.y - 2,
                        width: multiBox.right - multiBox.x + 4,
                        height: multiBox.bottom - multiBox.y + 4,
                      }}
                      className="absolute border border-dashed border-[var(--velum-accent-brand)] bg-[var(--velum-accent-brand)]/5 rounded-[8px] pointer-events-none z-20"
                    />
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
                        className="absolute w-px border-l border-dashed border-red-600"
                      >
                        <span className="absolute left-1.5 top-1/2 -translate-y-1/2 bg-red-600 text-white tabular-nums text-[11px] px-1 rounded  whitespace-nowrap">
                          {inspectGuides.top}px
                        </span>
                      </div>

                      {inspectGuides.bottom > 0 && (
                        <div
                          style={{
                            left: selectedNodeInAb.x + selectedNodeInAb.width / 2,
                            top: selectedNodeInAb.y + selectedNodeInAb.height,
                            height: inspectGuides.bottom,
                          }}
                          className="absolute w-px border-l border-dashed border-red-600"
                        >
                          <span className="absolute left-1.5 top-1/2 -translate-y-1/2 bg-red-600 text-white tabular-nums text-[11px] px-1 rounded  whitespace-nowrap">
                            {inspectGuides.bottom}px
                          </span>
                        </div>
                      )}

                      <div
                        style={{
                          left: 0,
                          top: selectedNodeInAb.y + selectedNodeInAb.height / 2,
                          width: selectedNodeInAb.x,
                        }}
                        className="absolute h-px border-t border-dashed border-red-600"
                      >
                        <span className="absolute -top-4 left-1/2 -translate-x-1/2 bg-red-600 text-white tabular-nums text-[11px] px-1 rounded  whitespace-nowrap">
                          {inspectGuides.left}px
                        </span>
                      </div>

                      <div
                        style={{
                          left: selectedNodeInAb.x + selectedNodeInAb.width,
                          top: selectedNodeInAb.y + selectedNodeInAb.height / 2,
                          width: inspectGuides.right,
                        }}
                        className="absolute h-px border-t border-dashed border-red-600"
                      >
                        <span className="absolute -top-4 left-1/2 -translate-x-1/2 bg-red-600 text-white tabular-nums text-[11px] px-1 rounded  whitespace-nowrap">
                          {inspectGuides.right}px
                        </span>
                      </div>

                      {inspectGuides.nearestAboveGap !== null &&
                        inspectGuides.nearestAboveGap > 0 && (
                          <div
                            style={{
                              left: selectedNodeInAb.x + 28,
                              top: selectedNodeInAb.y - inspectGuides.nearestAboveGap,
                              height: inspectGuides.nearestAboveGap,
                            }}
                            className="absolute w-px bg-red-600"
                          >
                            <span className="absolute left-1.5 top-1/2 -translate-y-1/2 bg-red-600 text-white tabular-nums text-[11px] px-1 rounded  whitespace-nowrap">
                              gap {inspectGuides.nearestAboveGap}px
                            </span>
                          </div>
                        )}
                    </div>
                  )}

                  {/* Selected Node Dimension Pill (Flora/Figma style) */}
                  {selectedNodeInAb && (state.mode === 'design' || state.mode === 'inspect') && dimTooltip && (
                    <div
                      data-testid="frame-dimension-tooltip"
                      style={{
                        left: dimTooltip.cx,
                        top: Math.min(ab.height - 24, dimTooltip.top + 6),
                      }}
                      className="absolute -translate-x-1/2 -translate-y-0 bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] font-mono font-medium text-[11px] leading-none px-1.5 py-1 rounded-[4px] whitespace-nowrap tabular-nums pointer-events-none z-35 shadow-sm"
                    >
                      {Math.round(selectedNodeInAb.width)} × {Math.round(selectedNodeInAb.height)}
                    </div>
                  )}

                  {/* ALT+HOVER PIXEL DISTANCE GUIDES (Collision-free away from dimension tooltip) */}
                  {siblingSegments.length > 0 && (
                    <div
                      data-testid="frame-alt-distance-guides"
                      className="absolute inset-0 pointer-events-none z-40"
                    >
                      {siblingSegments.map((seg, i) => {
                        if (seg.axis === 'vertical') {
                          const midY = (seg.y1 + seg.y2) / 2;
                          const nearDim =
                            dimTooltip !== null &&
                            Math.abs(seg.x1 - dimTooltip.cx) < 62 &&
                            Math.abs(midY - dimTooltip.top) < 28;
                          const pillLeft = nearDim ? 46 : 6;
                          return (
                            <div
                              key={i}
                              style={{
                                left: seg.x1,
                                top: seg.y1,
                                height: Math.max(1, seg.y2 - seg.y1),
                              }}
                              className="absolute w-px bg-red-600"
                            >
                              <span
                                data-testid={`frame-alt-pill-${i}`}
                                style={{ left: pillLeft }}
                                className="absolute top-1/2 -translate-y-1/2 bg-red-600 text-white font-mono text-[11px] px-1 rounded tabular-nums whitespace-nowrap shadow-sm"
                              >
                                {seg.distancePx}px
                              </span>
                            </div>
                          );
                        }
                        const midX = (seg.x1 + seg.x2) / 2;
                        const nearDim =
                          dimTooltip !== null &&
                          Math.abs(midX - dimTooltip.cx) < 62 &&
                          Math.abs(seg.y1 - dimTooltip.top) < 28;
                        return (
                          <div
                            key={i}
                            style={{
                              left: seg.x1,
                              top: seg.y1,
                              width: Math.max(1, seg.x2 - seg.x1),
                            }}
                            className="absolute h-px bg-red-600"
                          >
                            <span
                              data-testid={`frame-alt-pill-${i}`}
                              style={{ top: nearDim ? 6 : -16 }}
                              className="absolute left-1/2 -translate-x-1/2 bg-red-600 text-white font-mono text-[11px] px-1 rounded tabular-nums whitespace-nowrap shadow-sm"
                            >
                              {seg.distancePx}px
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* UI NODES (Recursive Nested Auto-Layout Tree) */}
                  {(() => {
                    let tabCounter = 0;
                    const renderNodeBox = (node: FrameNode): React.ReactNode => {
                      if (node.hidden) return null;
                      const tabIdx = tabCounter++;
                      const isNodeSelected =
                        isAbSelected &&
                        (selectedNodeId === node.id || selectedNodeIds.includes(node.id));
                      const isBatchHighlighted = highlightedNodeKeys?.has(`${ab.id}:${node.id}`);
                      const hasEdge = wiredNodeIds.has(`${ab.id}:${node.id}`);
                      const isAltHovered =
                        hoveredNode?.artboardId === ab.id &&
                        hoveredNode?.nodeId === node.id &&
                        altPressed &&
                        !isNodeSelected;
                      const isContainer = Boolean(node.isContainer || node.type === 'container');
                      const childNodes = isContainer ? getChildNodes(ab, node.id).filter((c) => !c.hidden) : [];

                      return (
                        <div
                          key={node.id}
                          data-testid={`frame-node-${node.id}`}
                          style={{
                            left: node.x,
                            top: node.y,
                            width: node.width,
                            height: node.height,
                            transform: node.rotation ? `rotate(${node.rotation}deg)` : undefined,
                            mixBlendMode: node.blendMode || 'normal',
                          }}
                          onPointerEnter={(e) => {
                            e.stopPropagation();
                            setHoveredNode({ artboardId: ab.id, nodeId: node.id });
                          }}
                          onPointerLeave={() =>
                            setHoveredNode((prev) =>
                              prev?.artboardId === ab.id && prev?.nodeId === node.id ? null : prev
                            )
                          }
                          onPointerDown={(e) => handleNodePointerDown(e, ab, node, 'move')}
                          onPointerMove={handleNodePointerMove}
                          onPointerUp={handleNodePointerUp}
                          onContextMenu={(e) => openContextMenu(e, ab.id, node.id)}
                          onClick={(e) => {
                            e.stopPropagation();
                            setContextMenu(null);
                            if (wiringSource) {
                              onCompleteWiring(ab.id);
                              return;
                            }
                            onSelectNode(ab.id, node.id, e.shiftKey);
                          }}
                          className={`absolute group ${
                            state.mode === 'design' && !node.locked
                              ? 'cursor-grab active:cursor-grabbing'
                              : 'cursor-pointer'
                          } ${draggingNodeId === node.id ? 'z-30 opacity-90' : 'z-10'}`}
                        >
                          <div
                            className={`w-full h-full ${
                              isNodeSelected
                                ? state.mode === 'inspect'
                                  ? 'ring-[1.5px] ring-red-600'
                                  : 'ring-[1.5px] ring-[var(--velum-accent-brand)]'
                                : isAltHovered
                                ? 'ring-1 ring-red-600 rounded-[4px]'
                                : isBatchHighlighted
                                ? 'ring-2 ring-amber-600 rounded-[4px]'
                                : hasEdge && state.mode === 'prototype'
                                ? 'ring-1 ring-[var(--velum-accent-brand)] rounded-[4px]'
                                : ''
                            }`}
                          >
                            <FrameNodeRenderer node={node} tokens={state.tokens}>
                              {childNodes.length > 0 ? childNodes.map((child) => renderNodeBox(child)) : undefined}
                            </FrameNodeRenderer>
                          </div>

                          {(node.isMaster || node.masterId) && (
                            <span
                              title={node.isMaster ? 'Master Component' : 'Linked Instance'}
                              className="absolute -top-2 -left-1.5 px-1 rounded bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] tabular-nums text-[11px] leading-tight pointer-events-none z-20"
                            >
                              {node.isMaster ? '◆' : '◇'}
                            </span>
                          )}

                          {state.showTabOrder && (
                            <span
                              data-testid={`frame-tab-badge-${node.id}`}
                              className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-slate-900 text-white border border-white font-mono text-[11px] font-bold flex items-center justify-center shadow pointer-events-none z-30 tabular-nums"
                            >
                              {tabIdx + 1}
                            </span>
                          )}

                          {state.mode === 'inspect' &&
                            (node.devAnnotation?.endpoint || node.devAnnotation?.rule) && (
                              <span
                                title={`Dev Spec: ${
                                  node.devAnnotation.endpoint || node.devAnnotation.rule
                                }`}
                                className="absolute -top-2 right-1 px-1.5 py-0.5 rounded bg-slate-900 text-white tabular-nums text-[10.5px] pointer-events-none z-20"
                              >
                                Spec
                              </span>
                            )}

                          {state.mode === 'design' && isNodeSelected && !node.locked && (
                            <>
                              {/* Top rotation stem + knob */}
                              <div
                                aria-hidden="true"
                                className="absolute left-1/2 -top-5 -translate-x-1/2 w-[1.5px] h-5 bg-[var(--velum-accent-brand)] pointer-events-none z-20"
                              />
                              <button
                                type="button"
                                data-testid="frame-rotate-handle"
                                aria-label="Drag to rotate layer (hold Shift to snap 15 degrees)"
                                title="Drag to rotate (Shift = 15° snap)"
                                onPointerDown={(e) => handleNodePointerDown(e, ab, node, 'rotate')}
                                onPointerMove={handleNodePointerMove}
                                onPointerUp={handleNodePointerUp}
                                onClick={(e) => e.stopPropagation()}
                                className="absolute left-1/2 -top-7 -translate-x-1/2 w-3 h-3 rounded-full bg-[var(--velum-surface)] border-[1.5px] border-[var(--velum-accent-brand)] shadow-xs cursor-grab active:cursor-grabbing z-30 hover:scale-110 transition-transform"
                              />

                              {/* 4 Crisp Square Corner Handles */}
                              {(
                                [
                                  { h: 'nw', cls: '-left-1 -top-1 cursor-nwse-resize' },
                                  { h: 'ne', cls: '-right-1 -top-1 cursor-nesw-resize' },
                                  { h: 'se', cls: '-right-1 -bottom-1 cursor-nwse-resize' },
                                  { h: 'sw', cls: '-left-1 -bottom-1 cursor-nesw-resize' },
                                ] as const
                              ).map(({ h, cls }) => (
                                <div
                                  key={h}
                                  data-testid={`frame-resize-handle-${h}`}
                                  title="Drag to resize (hold Shift to keep ratio)"
                                  onPointerDown={(e) => handleNodePointerDown(e, ab, node, 'resize', h)}
                                  onPointerMove={handleNodePointerMove}
                                  onPointerUp={handleNodePointerUp}
                                  className={`absolute w-2 h-2 rounded-[1px] bg-[var(--velum-surface)] border-[1.5px] border-[var(--velum-accent-brand)] shadow-xs z-30 ${cls}`}
                                />
                              ))}

                              {/* 4 Edge Pill Handles */}
                              {(
                                [
                                  { h: 'n', cls: 'left-1/2 -translate-x-1/2 -top-[3px] w-4 h-1.5 cursor-ns-resize' },
                                  { h: 's', cls: 'left-1/2 -translate-x-1/2 -bottom-[3px] w-4 h-1.5 cursor-ns-resize' },
                                  { h: 'w', cls: 'top-1/2 -translate-y-1/2 -left-[3px] w-1.5 h-4 cursor-ew-resize' },
                                  { h: 'e', cls: 'top-1/2 -translate-y-1/2 -right-[3px] w-1.5 h-4 cursor-ew-resize' },
                                ] as const
                              ).map(({ h, cls }) => (
                                <div
                                  key={h}
                                  data-testid={`frame-resize-handle-${h}`}
                                  title={`Drag to resize ${h.toUpperCase()} edge`}
                                  onPointerDown={(e) => handleNodePointerDown(e, ab, node, 'resize', h)}
                                  onPointerMove={handleNodePointerMove}
                                  onPointerUp={handleNodePointerUp}
                                  className={`absolute rounded-full bg-[var(--velum-surface)] border border-[var(--velum-accent-brand)]/80 opacity-0 group-hover:opacity-100 hover:opacity-100 transition-opacity z-30 ${cls}`}
                                />
                              ))}
                            </>
                          )}

                          {state.mode === 'prototype' && (
                            <button
                              type="button"
                              title="Click or drag noodle to wire interaction"
                              aria-label={`Wire prototype transition from ${node.label}`}
                              onPointerDown={(e) => handlePortPointerDown(e, ab, node)}
                              onPointerMove={handlePortPointerMove}
                              onPointerUp={handlePortPointerUp}
                              onClick={(e) => e.stopPropagation()}
                              className={`absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full border-2 border-white text-[var(--velum-on-accent-brand)] text-[11px] font-bold flex items-center justify-center shadow cursor-crosshair z-30 transition-opacity ${
                                isNodeSelected || hasEdge
                                  ? 'bg-[var(--velum-accent-brand)] opacity-100'
                                  : 'bg-[var(--velum-accent-brand)]/85 opacity-0 group-hover:opacity-100'
                              }`}
                            >
                              +
                            </button>
                          )}
                        </div>
                      );
                    };
                    return getRootNodes(ab).map((n) => renderNodeBox(n));
                  })()}

                  {/* Canvas Comment Pins (Design/Inspect Review) */}
                  {state.comments
                    .filter((c) => c.artboardId === ab.id && !c.resolved)
                    .map((comment, idx) => (
                      <div
                        key={comment.id}
                        title={`${comment.author}: ${comment.text}`}
                        style={{ left: `${comment.xPct}%`, top: `${comment.yPct}%` }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] border-2 border-[var(--velum-surface)] text-[11px] font-semibold tabular-nums flex items-center justify-center shadow-sm z-[12] pointer-events-none"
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
                          ? 'bg-blue-600'
                          : 'bg-black/25 dark:bg-white/30 group-hover:bg-blue-600'
                      }`}
                    />
                    {resizingArtboardId === ab.id && (
                      <span className="absolute left-5 px-1.5 py-0.5 rounded bg-black text-white font-mono text-[11px] tabular-nums whitespace-nowrap shadow">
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

      {/* Right-Click Context Menu */}
      {contextMenu && onContextAction && (
        <div
          data-testid="frame-context-menu"
          role="menu"
          onClick={(e) => e.stopPropagation()}
          style={{ left: contextMenu.x, top: contextMenu.y }}
          className="fixed z-50 w-52 rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-[var(--shadow-l3)] p-1 text-[12px]"
        >
          {contextMenu.nodeId && (
            <>
              <button
                type="button"
                onClick={() => {
                  onContextAction('duplicate', contextMenu.artboardId, contextMenu.nodeId);
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between cursor-pointer"
              >
                <span>Duplicate</span>
                <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)]">⌘D</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onContextAction('master', contextMenu.artboardId, contextMenu.nodeId);
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between cursor-pointer"
              >
                <span>Create Component</span>
                <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)]">⌥⌘K</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onContextAction('group', contextMenu.artboardId, contextMenu.nodeId);
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between cursor-pointer"
              >
                <span>Group Selection</span>
                <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)]">⌘G</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onContextAction('bring-front', contextMenu.artboardId, contextMenu.nodeId);
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between cursor-pointer"
              >
                <span>Bring to Front</span>
                <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)]">]</span>
              </button>
              <div className="my-1 border-t border-[var(--velum-border)]" />
            </>
          )}
          <button
            type="button"
            onClick={() => {
              onContextAction('auto-layout', contextMenu.artboardId, contextMenu.nodeId);
              setContextMenu(null);
            }}
            className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--velum-surface-muted)] flex items-center justify-between cursor-pointer"
          >
            <span>Wrap in Auto-Layout</span>
            <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)]">⇧A</span>
          </button>
          {contextMenu.nodeId && (
            <>
              <button
                type="button"
                onClick={() => {
                  onContextAction('copy-tailwind', contextMenu.artboardId, contextMenu.nodeId);
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                Copy Tailwind Classes
              </button>
              <button
                type="button"
                onClick={() => {
                  onContextAction('copy-css', contextMenu.artboardId, contextMenu.nodeId);
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[6px] hover:bg-[var(--velum-surface-muted)] cursor-pointer"
              >
                Copy CSS
              </button>
              <div className="my-1 border-t border-[var(--velum-border)]" />
              <button
                type="button"
                onClick={() => {
                  onContextAction('delete', contextMenu.artboardId, contextMenu.nodeId);
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-[6px] text-[var(--velum-danger)] hover:bg-[var(--velum-danger)]/10 cursor-pointer"
              >
                Delete Layer
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

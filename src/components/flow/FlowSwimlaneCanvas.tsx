import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BPMN_NODE_PALETTE,
  BpmnNodeType,
  FlowLintReport,
  FlowMonteCarloSummary,
  FlowNode,
  FlowNodeRect,
  FlowSimulationResult,
  FlowState,
  computeFlowEdgeRoute,
  isCrossPoolEdge,
  isEventType,
  isGatewayType,
  isTerminalEventType,
} from '../../utils/flowEngine';
import { IconPlus } from '../icons/VelumIcons';

interface FlowSwimlaneCanvasProps {
  state: FlowState;
  lint: FlowLintReport;
  simulation: FlowSimulationResult;
  monteCarlo: FlowMonteCarloSummary;
  activeSimStepIdx: number;
  selectedNodeId: string | null;
  connectingSourceId: string | null;
  onSelectNode: (nodeId: string | null) => void;
  onUpdateNode: (nodeId: string, patch: Partial<FlowNode>) => void;
  onAppendNodeFrom?: (sourceNodeId: string, type: BpmnNodeType) => void;
  onAddNodeInLane: (laneId: string, type?: BpmnNodeType) => void;
  onAddPool?: () => void;
  onRenamePool?: (poolId: string, name: string) => void;
  onRenameLane?: (laneId: string, name: string) => void;
  onMoveLane?: (laneId: string, direction: -1 | 1) => void;
  onDeleteLane?: (laneId: string) => void;
  onAutoArrangeFlow?: () => void;
  onStartConnect: (sourceNodeId: string) => void;
  onCompleteConnect: (targetNodeId: string) => void;
  onCancelConnect: () => void;
  onDrillSubProcess?: (sceneId: string) => void;
}

const LANE_H = 148;

function getNodeDimensions(node: Pick<FlowNode, 'type' | 'attachedToNodeId' | 'expanded'>): {
  w: number;
  h: number;
} {
  if (isEventType(node.type)) {
    if (node.attachedToNodeId) return { w: 34, h: 34 };
    return { w: 40, h: 40 };
  }
  if (isGatewayType(node.type)) {
    return { w: 136, h: 86 };
  }
  if (node.type === 'call_subprocess' && node.expanded) {
    return { w: 248, h: 104 };
  }
  return { w: 186, h: 78 };
}

function getTypeShortLabel(type: BpmnNodeType): string {
  switch (type) {
    case 'start':
      return 'START';
    case 'end':
      return 'END';
    case 'end_error':
      return 'ERR END';
    case 'timer_event':
      return 'TIMER';
    case 'intermediate_message':
      return 'MSG';
    case 'boundary_sla_event':
      return 'SLA !';
    case 'xor_gateway':
      return 'XOR ×';
    case 'and_gateway':
      return 'AND +';
    case 'or_gateway':
      return 'OR ○';
    case 'event_gateway':
      return 'EVT ◇';
    case 'business_rule_task':
      return 'RULE';
    case 'script_task':
      return 'SCRIPT';
    case 'call_subprocess':
      return 'SUB +';
    case 'service_task':
      return 'AUTO';
    case 'task':
      return 'TASK';
    default:
      return 'USER';
  }
}

function BpmnGlyphIcon({ type, size = 14 }: { type: BpmnNodeType; size?: number }) {
  switch (type) {
    case 'start':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M5.5 4.2L12 8L5.5 11.8V4.2Z" fill="currentColor" />
        </svg>
      );
    case 'end':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="4.5" y="4.5" width="7" height="7" rx="1" fill="currentColor" />
        </svg>
      );
    case 'end_error':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path
            d="M9.6 3.2L5.4 8.3H8.1L6.6 12.8L11.2 7.2H8.2L9.6 3.2Z"
            fill="#dc2626"
          />
        </svg>
      );
    case 'timer_event':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="4.5" stroke="currentColor" strokeWidth="1.2" />
          <path d="M8 5.2V8.2L10.2 9.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'intermediate_message':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="3.5" y="5" width="9" height="6" rx="0.9" stroke="currentColor" strokeWidth="1.2" />
          <path d="M3.8 5.4L8 8.6L12.2 5.4" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case 'boundary_sla_event':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="4.2" stroke="#dc2626" strokeWidth="1.2" />
          <path d="M8 5.4V8.3L9.8 9.2" stroke="#dc2626" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'xor_gateway':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'and_gateway':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M8 3.5V12.5M3.5 8H12.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'or_gateway':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="4.4" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
    case 'event_gateway':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.3" />
          <polygon points="8,4.3 11.4,6.8 10.1,10.8 5.9,10.8 4.6,6.8" stroke="currentColor" strokeWidth="1.2" fill="none" />
        </svg>
      );
    case 'service_task':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="2.3" stroke="currentColor" strokeWidth="1.4" />
          <path
            d="M8 2.4V4M8 12V13.6M2.4 8H4M12 8H13.6M4.1 4.1L5.2 5.2M10.8 10.8L11.9 11.9M11.9 4.1L10.8 5.2M5.2 10.8L4.1 11.9"
            stroke="currentColor"
            strokeWidth="1.3"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'script_task':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M5.5 4.8L2.8 8L5.5 11.2M10.5 4.8L13.2 8L10.5 11.2M8.8 3.8L7.2 12.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'business_rule_task':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="2.5" y="3" width="11" height="10" rx="1.4" stroke="currentColor" strokeWidth="1.3" />
          <path d="M2.5 6.4H13.5M6.5 6.4V13" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case 'call_subprocess':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="10" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
          <path d="M8 5.5V10.5M5.5 8H10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'task':
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="3" y="2.8" width="10" height="10.4" rx="1.6" stroke="currentColor" strokeWidth="1.3" />
          <path d="M5.4 6.4H10.6M5.4 9.3H9.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="5.4" r="2.3" stroke="currentColor" strokeWidth="1.4" />
          <path d="M3.5 13C4.1 10.6 5.9 9.5 8 9.5C10.1 9.5 11.9 10.6 12.5 13" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
  }
}

export function FlowSwimlaneCanvas({
  state,
  lint,
  simulation,
  monteCarlo,
  activeSimStepIdx,
  selectedNodeId,
  connectingSourceId,
  onSelectNode,
  onUpdateNode,
  onAppendNodeFrom,
  onAddNodeInLane,
  onAddPool,
  onRenamePool,
  onRenameLane,
  onMoveLane,
  onDeleteLane,
  onAutoArrangeFlow,
  onStartConnect,
  onCompleteConnect,
  onCancelConnect,
  onDrillSubProcess,
}: FlowSwimlaneCanvasProps) {
  const dragRef = useRef<{
    nodeId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origLaneIdx: number;
    nodeType: BpmnNodeType;
  } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragTargetLaneId, setDragTargetLaneId] = useState<string | null>(null);
  const [snapHostId, setSnapHostId] = useState<string | null>(null);
  const [snapGuideX, setSnapGuideX] = useState<number | null>(null);
  const [editingLaneId, setEditingLaneId] = useState<string | null>(null);
  const [laneNameDraft, setLaneNameDraft] = useState('');
  const [wrenchOpenForId, setWrenchOpenForId] = useState<string | null>(null);
  const [zoomMode, setZoomMode] = useState<'fit' | 'actual'>('fit');
  const [scrollAreaWidth, setScrollAreaWidth] = useState(0);
  const canvasScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = canvasScrollRef.current;
    if (!el) return;
    const sync = () => setScrollAreaWidth(el.clientWidth);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const pools =
    state.pools && state.pools.length > 0
      ? state.pools
      : [{ id: 'pool_main', name: 'Enterprise Process Pool' }];
  const poolNameMap = useMemo(() => new Map(pools.map((p) => [p.id, p.name])), [pools]);

  const contentSpanWidth = useMemo(
    () => state.nodes.reduce((m, n) => Math.max(m, n.x + 220), 960),
    [state.nodes]
  );

  const canvasWidth = useMemo(() => {
    return Math.max(1080, contentSpanWidth);
  }, [contentSpanWidth]);

  const renderScale = useMemo(() => {
    if (zoomMode === 'actual' || scrollAreaWidth < 520) return 1;
    const laneColWidth = scrollAreaWidth < 640 ? 156 : 216;
    const availTrackW = Math.max(320, scrollAreaWidth - laneColWidth - 20);
    if (availTrackW >= canvasWidth) return 1;
    return Math.max(0.58, Math.min(1, availTrackW / canvasWidth));
  }, [canvasWidth, scrollAreaWidth, zoomMode]);

  const totalHeight = Math.max(444, state.lanes.length * LANE_H);

  const laneIndexMap = useMemo(
    () => new Map(state.lanes.map((l, idx) => [l.id, idx])),
    [state.lanes]
  );

  const nodeMap = useMemo(() => new Map(state.nodes.map((n) => [n.id, n])), [state.nodes]);

  const nodeRects = useMemo(() => {
    const map = new Map<string, FlowNodeRect & { laneColor: string }>();
    // First pass: regular / host nodes
    for (const node of state.nodes) {
      if (node.attachedToNodeId && nodeMap.has(node.attachedToNodeId)) continue;
      const laneIdx = laneIndexMap.get(node.laneId) ?? 0;
      const lane = state.lanes[laneIdx];
      const dim = getNodeDimensions(node);
      const y = laneIdx * LANE_H + Math.round((LANE_H - dim.h) / 2);
      const shape: FlowNodeRect['shape'] = isEventType(node.type)
        ? 'circle'
        : isGatewayType(node.type)
        ? 'diamond'
        : 'rect';
      map.set(node.id, {
        id: node.id,
        x: Math.max(44, node.x),
        y,
        w: dim.w,
        h: dim.h,
        shape,
        laneColor: lane?.color || '#d8e6f8',
      });
    }
    // Second pass: docked boundary events anchored to host task bottom border
    for (const node of state.nodes) {
      if (!node.attachedToNodeId || !nodeMap.has(node.attachedToNodeId)) continue;
      const hostRect = map.get(node.attachedToNodeId);
      const lane = state.lanes[laneIndexMap.get(node.laneId) ?? 0];
      if (!hostRect) continue;
      const dim = getNodeDimensions(node);
      const pct = node.attachedOffsetPct ?? 0.78;
      map.set(node.id, {
        id: node.id,
        x: Math.round(hostRect.x + hostRect.w * pct - dim.w / 2),
        y: Math.round(hostRect.y + hostRect.h - dim.h / 2),
        w: dim.w,
        h: dim.h,
        shape: 'circle',
        laneColor: lane?.color || hostRect.laneColor,
      });
    }
    return map;
  }, [laneIndexMap, nodeMap, state.lanes, state.nodes]);

  const allNodeRectList = useMemo(() => Array.from(nodeRects.values()), [nodeRects]);

  const simActiveNodeIds = useMemo(() => {
    const set = new Set<string>();
    if (state.mode !== 'simulate') return set;
    const cur = simulation.steps[activeSimStepIdx];
    if (!cur) return set;
    set.add(cur.nodeId);
    if (cur.parallelBranch) {
      for (let i = activeSimStepIdx - 1; i >= 0; i--) {
        if (!simulation.steps[i].parallelBranch) break;
        set.add(simulation.steps[i].nodeId);
      }
      for (let i = activeSimStepIdx + 1; i < simulation.steps.length; i++) {
        if (!simulation.steps[i].parallelBranch) break;
        set.add(simulation.steps[i].nodeId);
      }
    }
    return set;
  }, [activeSimStepIdx, simulation.steps, state.mode]);

  const simVisitedEdgePairs = useMemo(() => {
    if (state.mode !== 'simulate') return new Set<string>();
    const set = new Set<string>();
    for (let i = 0; i <= Math.min(activeSimStepIdx, simulation.steps.length - 1); i++) {
      const step = simulation.steps[i];
      if (step.incomingEdgePair) {
        set.add(step.incomingEdgePair);
      } else if (i > 0) {
        set.add(`${simulation.steps[i - 1].nodeId}->${step.nodeId}`);
      }
    }
    return set;
  }, [activeSimStepIdx, simulation.steps, state.mode]);

  const simPulseEdgePair = useMemo(() => {
    if (state.mode !== 'simulate') return null;
    const step = simulation.steps[activeSimStepIdx];
    if (!step) return null;
    if (step.incomingEdgePair) return step.incomingEdgePair;
    if (activeSimStepIdx > 0) {
      return `${simulation.steps[activeSimStepIdx - 1].nodeId}->${step.nodeId}`;
    }
    return null;
  }, [activeSimStepIdx, simulation.steps, state.mode]);

  const heatmapMode = state.heatmapMode || 'off';
  const miningStats = state.miningOverlay?.nodeStats || null;

  const handlePointerDown = (e: React.PointerEvent, node: FlowNode) => {
    if ((e.target as HTMLElement)?.closest('button')) {
      return;
    }
    e.stopPropagation();
    setWrenchOpenForId(null);
    if (connectingSourceId) {
      onCompleteConnect(node.id);
      return;
    }
    onSelectNode(node.id);
    if (state.mode !== 'model') return;
    if (state.approvalState?.stage === 'published') return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const origLaneIdx = laneIndexMap.get(node.laneId) ?? 0;
    const rect = nodeRects.get(node.id);
    dragRef.current = {
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: rect?.x ?? node.x,
      origLaneIdx,
      nodeType: node.type,
    };
    setDraggingId(node.id);
    setDragTargetLaneId(state.lanes[origLaneIdx]?.id || null);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = (e.clientX - drag.startClientX) / renderScale;
    const dy = (e.clientY - drag.startClientY) / renderScale;
    let nextX = Math.max(44, Math.round((drag.origX + dx) / 10) * 10);
    const laneDelta = Math.round(dy / LANE_H);
    const nextLaneIdx = Math.max(0, Math.min(state.lanes.length - 1, drag.origLaneIdx + laneDelta));
    const nextLaneId = state.lanes[nextLaneIdx]?.id;

    // Boundary Event docking detection against host Tasks
    if (drag.nodeType === 'boundary_sla_event' || drag.nodeType === 'timer_event') {
      const draggedY = nextLaneIdx * LANE_H + LANE_H / 2 + (dy - laneDelta * LANE_H);
      const draggedCenterX = nextX + 18;
      let matchedHost: { id: string; pct: number; laneId: string; hostX: number } | null = null;
      for (const candidate of state.nodes) {
        if (
          candidate.id === drag.nodeId ||
          isEventType(candidate.type) ||
          isGatewayType(candidate.type)
        ) {
          continue;
        }
        const hostRect = nodeRects.get(candidate.id);
        if (!hostRect) continue;
        const nearX =
          draggedCenterX >= hostRect.x - 16 && draggedCenterX <= hostRect.x + hostRect.w + 16;
        const nearBottomBorder =
          draggedY >= hostRect.y + hostRect.h - 42 && draggedY <= hostRect.y + hostRect.h + 42;
        if (nearX && nearBottomBorder) {
          const pct = Math.max(
            0.18,
            Math.min(0.88, (draggedCenterX - hostRect.x) / Math.max(1, hostRect.w))
          );
          matchedHost = {
            id: candidate.id,
            pct: Math.round(pct * 100) / 100,
            laneId: candidate.laneId,
            hostX: hostRect.x,
          };
          break;
        }
      }

      if (matchedHost) {
        setSnapHostId(matchedHost.id);
        setDragTargetLaneId(matchedHost.laneId);
        setSnapGuideX(null);
        onUpdateNode(drag.nodeId, {
          attachedToNodeId: matchedHost.id,
          attachedOffsetPct: matchedHost.pct,
          laneId: matchedHost.laneId,
          x: Math.round(matchedHost.hostX + 186 * matchedHost.pct - 17),
        });
        return;
      }
      setSnapHostId(null);
      setDragTargetLaneId(nextLaneId || null);
      onUpdateNode(drag.nodeId, {
        attachedToNodeId: undefined,
        attachedOffsetPct: undefined,
        x: nextX,
        ...(nextLaneId ? { laneId: nextLaneId } : {}),
      });
      return;
    }

    // Centerline vertical alignment snap with sibling nodes in other lanes
    const draggedNode = nodeMap.get(drag.nodeId);
    const draggedW = draggedNode ? getNodeDimensions(draggedNode).w : 186;
    const draggedCenterX = nextX + draggedW / 2;
    let foundSnapX: number | null = null;
    for (const [id, r] of nodeRects.entries()) {
      if (id === drag.nodeId) continue;
      const center = r.x + r.w / 2;
      if (Math.abs(draggedCenterX - center) <= 10) {
        nextX = Math.max(44, Math.round(center - draggedW / 2));
        foundSnapX = Math.round(center);
        break;
      }
    }
    setSnapGuideX(foundSnapX);
    setDragTargetLaneId(nextLaneId || null);
    onUpdateNode(drag.nodeId, nextLaneId ? { x: nextX, laneId: nextLaneId } : { x: nextX });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
    setDraggingId(null);
    setDragTargetLaneId(null);
    setSnapHostId(null);
    setSnapGuideX(null);
  };

  // Pre-compute outgoing & incoming slot indices so parallel branches separate cleanly
  const edgeRoutes = useMemo(() => {
    const outGroups = new Map<string, string[]>();
    const inGroups = new Map<string, string[]>();
    for (const edge of state.edges) {
      if (!outGroups.has(edge.sourceId)) outGroups.set(edge.sourceId, []);
      outGroups.get(edge.sourceId)!.push(edge.id);
      if (!inGroups.has(edge.targetId)) inGroups.set(edge.targetId, []);
      inGroups.get(edge.targetId)!.push(edge.id);
    }

    return state.edges.map((edge, idx) => {
      const src = nodeRects.get(edge.sourceId);
      const dst = nodeRects.get(edge.targetId);
      if (!src || !dst) return { edge, route: null, isMessageFlow: false };

      const outList = outGroups.get(edge.sourceId) || [edge.id];
      const inList = inGroups.get(edge.targetId) || [edge.id];
      const outIdx = outList.indexOf(edge.id);
      const inIdx = inList.indexOf(edge.id);
      const isMessageFlow = isCrossPoolEdge(state, edge);
      const rawCond = edge.conditionLabel?.trim() || '';
      const shortCond = rawCond.length > 22 ? `${rawCond.slice(0, 21).trimEnd()}…` : rawCond;
      const displayBase = rawCond ? shortCond : 'Message Flow';
      const labelText = isMessageFlow
        ? `MSG · ${displayBase}`
        : `${displayBase} · ${edge.probabilityPct}%`;
      const estPillW = Math.max(92, Math.min(220, Math.round(labelText.length * 6.0 + 18)));

      const route = computeFlowEdgeRoute(src, dst, allNodeRectList, {
        outIndex: outIdx,
        outCount: outList.length,
        inIndex: inIdx,
        inCount: inList.length,
        loopIndex: idx % 3,
        canvasWidth,
        pillWidth: estPillW,
        isCrossPool: isMessageFlow,
      });

      return { edge, route, isMessageFlow };
    });
  }, [allNodeRectList, canvasWidth, nodeRects, state]);

  const dragTargetLaneIdx = dragTargetLaneId ? laneIndexMap.get(dragTargetLaneId) ?? -1 : -1;
  const selectedNode = selectedNodeId ? nodeMap.get(selectedNodeId) || null : null;
  const selectedRect = selectedNodeId ? nodeRects.get(selectedNodeId) || null : null;
  const isPublishedLocked = state.approvalState?.stage === 'published';

  return (
    <div
      ref={canvasScrollRef}
      data-testid="flow-swimlane-canvas"
      onClick={() => {
        setWrenchOpenForId(null);
        if (connectingSourceId) onCancelConnect();
        else onSelectNode(null);
      }}
      className="flex-1 overflow-auto velum-thin-scroll bg-[var(--velum-canvas-bg,var(--velum-bg))] text-[var(--velum-ink)] relative select-none flex flex-col"
    >
      {/* DOCKED NON-OVERLAPPING TOP STATUS STRIP (BPMN Pools + Auto-Arrange + Connect Banner) */}
      <div className="sticky top-0 left-0 z-30 shrink-0 bg-[var(--velum-surface-muted)] border-b border-[var(--velum-border)] px-3 py-1.5 flex items-center justify-between gap-2.5 flex-wrap">
        <div data-testid="flow-pool-header" className="flex items-center gap-2 min-w-0 flex-wrap">
          {pools.map((pool, pIdx) => (
            <div key={pool.id} className="flex items-center gap-1.5 min-w-0">
              <span className="text-[11px] font-medium px-1.5 py-0.5 rounded-[5px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-ink-secondary)] shrink-0">
                Pool{pools.length > 1 ? ` ${pIdx + 1}` : ''}
              </span>
              {onRenamePool ? (
                <input
                  type="text"
                  aria-label={`BPMN Pool ${pIdx + 1} name`}
                  value={pool.name}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => onRenamePool(pool.id, e.target.value)}
                  className="w-40 sm:w-48 bg-transparent px-1.5 py-0.5 rounded-[6px] text-[12px] font-semibold border border-transparent hover:border-[var(--velum-border-strong)] focus:border-[var(--velum-accent)] focus:bg-[var(--velum-surface)] focus:outline-none truncate"
                />
              ) : (
                <span className="text-[12px] font-semibold truncate">{pool.name}</span>
              )}
            </div>
          ))}

          {onAddPool && (
            <button
              type="button"
              data-testid="flow-add-pool-btn"
              onClick={(e) => {
                e.stopPropagation();
                onAddPool();
              }}
              className="calque-btn-secondary !h-6 !px-2 !text-[11px] shrink-0"
            >
              + Pool
            </button>
          )}

          <span className="font-mono text-[11px] text-[var(--velum-ink-muted)] hidden xl:inline">
            {state.lanes.length} Lane{state.lanes.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            data-testid="flow-zoom-fit-btn"
            onClick={(e) => {
              e.stopPropagation();
              setZoomMode((m) => (m === 'fit' ? 'actual' : 'fit'));
            }}
            className="calque-btn-secondary !h-7 !px-2 !text-[11px] font-mono whitespace-nowrap shrink-0"
            title={zoomMode === 'fit' ? 'Switch to 100% actual scale' : 'Fit entire BPMN flow to canvas'}
          >
            {zoomMode === 'fit' ? `Fit · ${Math.round(renderScale * 100)}%` : '100%'}
          </button>
          {onAutoArrangeFlow && state.mode === 'model' && (
            <button
              type="button"
              data-testid="flow-auto-arrange-btn"
              onClick={(e) => {
                e.stopPropagation();
                onAutoArrangeFlow();
              }}
              className="calque-btn-secondary !h-7 !px-2.5 !text-[11px] whitespace-nowrap shrink-0"
            >
              Auto-Arrange Flow
            </button>
          )}

          {heatmapMode !== 'off' && (
            <div
              data-testid="flow-heatmap-banner"
              className="px-2.5 py-1 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11px] font-mono flex items-center gap-2.5"
            >
              <span className="font-semibold">Heatmap · {heatmapMode}</span>
              <span className="text-[var(--velum-pine)]">Nominal</span>
              <span className="text-[var(--velum-brass)]">Warning</span>
              <span className="text-[var(--velum-danger)]">Hotspot</span>
            </div>
          )}

          {connectingSourceId && (
            <div className="px-3 py-1 rounded-[8px] bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] text-[11.5px] font-medium shadow-[var(--shadow-l2)] flex items-center gap-2.5">
              <span>Click destination step to connect</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCancelConnect();
                }}
                className="underline font-mono text-[11px] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flex min-w-max flex-1">
        {/* STICKY LEFT ACTOR SWIMLANE HEADERS */}
        <div
          className="sticky left-0 z-20 shrink-0 w-[148px] sm:w-[216px] bg-[var(--velum-surface-muted)] border-r border-[var(--velum-border)] shadow-[2px_0_8px_-4px_rgba(0,0,0,0.12)]"
        >
          {state.lanes.map((lane, laneIdx) => {
            const laneNodes = state.nodes.filter((n) => n.laneId === lane.id);
            const laneMins = laneNodes.reduce((s, n) => s + n.durationMinutes, 0);
            const isDropTarget = Boolean(draggingId && dragTargetLaneId === lane.id);
            const isEditingName = editingLaneId === lane.id;
            const prevPoolId = laneIdx > 0 ? state.lanes[laneIdx - 1].poolId : lane.poolId;
            const startsNewPool = pools.length > 1 && laneIdx > 0 && prevPoolId !== lane.poolId;

            return (
              <div
                key={lane.id}
                data-testid={`flow-lane-${lane.id}`}
                style={{ height: LANE_H }}
                className={`px-2.5 sm:px-3 py-2.5 border-b border-[var(--velum-border)] flex flex-col justify-between transition-colors ${
                  startsNewPool ? 'border-t-2 border-t-[#0f766e]/50' : ''
                } ${
                  isDropTarget
                    ? 'bg-[#dcfce7] dark:bg-[#14532d]/35 ring-2 ring-inset ring-[var(--velum-pine)]'
                    : ''
                }`}
              >
                <div className="space-y-1">
                  {pools.length > 1 && (
                    <div className="text-[11px] font-medium text-[#0f766e] dark:text-[#5eead4] truncate">
                      {poolNameMap.get(lane.poolId || pools[0].id)}
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-[var(--velum-border-strong)]"
                      style={{ backgroundColor: lane.color }}
                    />
                    {isEditingName && onRenameLane ? (
                      <input
                        type="text"
                        autoFocus
                        aria-label={`Rename lane ${lane.name}`}
                        value={laneNameDraft}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => setLaneNameDraft(e.target.value)}
                        onBlur={() => {
                          if (laneNameDraft.trim()) onRenameLane(lane.id, laneNameDraft.trim());
                          setEditingLaneId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            if (laneNameDraft.trim()) onRenameLane(lane.id, laneNameDraft.trim());
                            setEditingLaneId(null);
                          } else if (e.key === 'Escape') {
                            setEditingLaneId(null);
                          }
                        }}
                        className="w-full px-1.5 py-0.5 rounded-[6px] text-[12px] font-semibold bg-[var(--velum-surface)] text-[var(--velum-ink)] border border-[var(--velum-accent)] focus:outline-none"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (onRenameLane) {
                            setEditingLaneId(lane.id);
                            setLaneNameDraft(lane.name);
                          }
                        }}
                        title="Click to rename actor lane"
                        className="text-left text-[12.5px] font-semibold truncate hover:underline cursor-text min-w-0 flex-1"
                      >
                        {lane.name}
                      </button>
                    )}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--velum-ink-muted)] truncate tabular-nums">
                    {lane.role} · {lane.staffCount ?? 2}× · {laneMins}m
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddNodeInLane(lane.id, 'user_task');
                    }}
                    className="calque-btn-secondary w-fit !h-7 !px-1.5 sm:!px-2 !text-[11px] shrink-0"
                  >
                    <IconPlus size={11} />
                    <span className="sm:hidden">Step</span>
                    <span className="hidden sm:inline">Add step</span>
                  </button>

                  {/* Lane Reorder & Delete Controls */}
                  <div className="flex items-center gap-0.5 shrink-0">
                    {onMoveLane && (
                      <>
                        <button
                          type="button"
                          disabled={laneIdx === 0}
                          aria-label={`Move lane ${lane.name} up`}
                          title="Move lane up"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveLane(lane.id, -1);
                          }}
                          className="w-5 h-5 rounded-[4px] hover:bg-[var(--velum-surface-hover)] disabled:opacity-25 text-[11px] font-mono flex items-center justify-center cursor-pointer"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={laneIdx === state.lanes.length - 1}
                          aria-label={`Move lane ${lane.name} down`}
                          title="Move lane down"
                          onClick={(e) => {
                            e.stopPropagation();
                            onMoveLane(lane.id, 1);
                          }}
                          className="w-5 h-5 rounded-[4px] hover:bg-[var(--velum-surface-hover)] disabled:opacity-25 text-[11px] font-mono flex items-center justify-center cursor-pointer"
                        >
                          ↓
                        </button>
                      </>
                    )}
                    {onDeleteLane && state.lanes.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Delete lane ${lane.name}`}
                        title="Delete lane"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteLane(lane.id);
                        }}
                        className="w-5 h-5 rounded-[4px] hover:bg-[#fee2e2] dark:hover:bg-[#3f1616] text-[var(--velum-danger)] text-[11px] font-mono flex items-center justify-center cursor-pointer"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* SWIMLANE TRACKS + SNAP GUIDES + SVG SEQUENCE/MESSAGE FLOWS + BPMN NODES */}
        <div
          className="relative shrink-0"
          style={{
            width: Math.round(canvasWidth * renderScale),
            height: Math.round(totalHeight * renderScale),
          }}
        >
        <div
          className="relative"
          style={{
            width: canvasWidth,
            height: totalHeight,
            transform: renderScale < 1 ? `scale(${renderScale})` : undefined,
            transformOrigin: 'top left',
          }}
        >
          {state.lanes.map((lane, idx) => {
            const isDropTarget = Boolean(draggingId && dragTargetLaneId === lane.id);
            const prevPoolId = idx > 0 ? state.lanes[idx - 1].poolId : lane.poolId;
            const startsNewPool = pools.length > 1 && idx > 0 && prevPoolId !== lane.poolId;
            return (
              <div
                key={lane.id}
                data-testid={`flow-lane-track-${lane.id}`}
                style={{ top: idx * LANE_H, height: LANE_H }}
                className={`absolute left-0 right-0 border-b border-[var(--velum-border)] transition-colors ${
                  startsNewPool ? 'border-t-2 border-t-[#0f766e]/40' : ''
                } ${
                  isDropTarget
                    ? 'bg-[#dcfce7]/55 dark:bg-[#14532d]/25 ring-2 ring-inset ring-[var(--velum-pine)]'
                    : idx % 2 === 1
                    ? 'bg-[var(--velum-surface-muted)]/45'
                    : 'bg-[var(--velum-canvas-bg,var(--velum-bg))]'
                }`}
              />
            );
          })}

          {/* HORIZONTAL & VERTICAL SNAP GUIDES (--velum-snap-guide) DURING DRAG */}
          {draggingId && dragTargetLaneIdx >= 0 && (
            <div
              data-testid="flow-snap-centerline"
              style={{ top: dragTargetLaneIdx * LANE_H + Math.round(LANE_H / 2) }}
              className="absolute left-0 right-0 h-px border-t border-dashed border-[var(--velum-snap-guide,#ff3d8b)] pointer-events-none z-15 opacity-75"
            />
          )}
          {draggingId && snapGuideX !== null && (
            <div
              style={{ left: snapGuideX }}
              className="absolute top-0 bottom-0 w-px border-l border-dashed border-[var(--velum-snap-guide,#ff3d8b)] pointer-events-none z-15 opacity-80"
            />
          )}

          {/* SVG SEQUENCE & MESSAGE FLOW CONNECTORS (OBSTACLE-AVOIDING ORTHOGONAL ELBOWS) */}
          <svg
            data-testid="flow-edges-svg"
            width={canvasWidth}
            height={totalHeight}
            className="absolute inset-0 pointer-events-none z-10 overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <marker
                id="flowArrowDefault"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto"
              >
                <path d="M 0 1 L 8 5 L 0 9 z" fill="#64748b" />
              </marker>
              <marker
                id="flowArrowActive"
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
                id="flowArrowLoop"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto"
              >
                <path d="M 0 1 L 8 5 L 0 9 z" fill="#d97706" />
              </marker>
              <marker
                id="flowMsgStart"
                viewBox="0 0 10 10"
                refX="5"
                refY="5"
                markerWidth="6"
                markerHeight="6"
              >
                <circle cx="5" cy="5" r="3.5" fill="#ffffff" stroke="#0f766e" strokeWidth="1.5" />
              </marker>
              <marker
                id="flowMsgEnd"
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="6.5"
                markerHeight="6.5"
                orient="auto"
              >
                <path d="M 1 1 L 8.5 5 L 1 9" fill="none" stroke="#0f766e" strokeWidth="1.7" />
              </marker>
            </defs>

            {edgeRoutes.map(({ edge, route, isMessageFlow }) => {
              if (!route) return null;

              const pairKey = `${edge.sourceId}->${edge.targetId}`;
              const isSimActive = simVisitedEdgePairs.has(pairKey);
              const isPulseEdge = simPulseEdgePair === pairKey;

              const rawCond = edge.conditionLabel?.trim() || '';
              const shortCond =
                rawCond.length > 22 ? `${rawCond.slice(0, 21).trimEnd()}…` : rawCond;
              const hasLabel = Boolean(rawCond) || isMessageFlow;
              const displayBase = rawCond ? shortCond : 'Message Flow';
              const fullBase = rawCond || 'Cross-Pool Message Flow';
              const labelText = isMessageFlow
                ? `MSG · ${displayBase}`
                : `${displayBase} · ${edge.probabilityPct}%`;
              const fullLabelText = isMessageFlow
                ? `MSG · ${fullBase}`
                : `${fullBase} · ${edge.probabilityPct}%`;
              const pillW = Math.max(92, Math.min(220, Math.round(labelText.length * 6.0 + 18)));
              const fullPillW = Math.max(pillW, Math.round(fullLabelText.length * 6.0 + 22));
              const clampedLabelX = Math.max(
                pillW / 2 + 10,
                Math.min(canvasWidth - pillW / 2 - 10, route.labelX)
              );

              const strokeColor = isSimActive
                ? '#2563eb'
                : isMessageFlow
                ? '#0f766e'
                : route.isBackward
                ? '#d97706'
                : '#64748b';
              const markerEnd = isSimActive
                ? 'url(#flowArrowActive)'
                : isMessageFlow
                ? 'url(#flowMsgEnd)'
                : route.isBackward
                ? 'url(#flowArrowLoop)'
                : 'url(#flowArrowDefault)';

              return (
                <g
                  key={edge.id}
                  data-testid={`flow-edge-${edge.id}`}
                  data-edge-kind={isMessageFlow ? 'message' : 'sequence'}
                >
                  <path
                    d={route.pathD}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isSimActive ? 2.6 : 1.75}
                    strokeDasharray={isMessageFlow ? '6 4' : edge.isFallback ? '5 3' : undefined}
                    markerStart={isMessageFlow && !isSimActive ? 'url(#flowMsgStart)' : undefined}
                    markerEnd={markerEnd}
                  />
                  {isPulseEdge && (
                    <circle
                      data-testid={`flow-edge-pulse-${edge.id}`}
                      r="5"
                      fill="#2563eb"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    >
                      <animateMotion dur="1.1s" repeatCount="indefinite" path={route.pathD} />
                    </circle>
                  )}
                  {hasLabel && (
                    <g className="group pointer-events-auto cursor-default">
                      <title>{fullLabelText}</title>
                      <rect
                        x={clampedLabelX - pillW / 2}
                        y={route.labelY - 10}
                        width={pillW}
                        height={19}
                        rx={6}
                        fill={isSimActive ? '#2563eb' : '#ffffff'}
                        stroke={
                          isSimActive
                            ? '#2563eb'
                            : isMessageFlow
                            ? '#0f766e'
                            : route.isBackward
                            ? '#f59e0b'
                            : '#d4d4d8'
                        }
                        strokeWidth={1}
                        className="group-hover:opacity-0"
                      />
                      <text
                        x={clampedLabelX}
                        y={route.labelY + 3}
                        textAnchor="middle"
                        fontSize="9.5"
                        fontFamily="monospace"
                        fill={isSimActive ? '#ffffff' : isMessageFlow ? '#0f766e' : '#18181b'}
                        className="group-hover:opacity-0"
                      >
                        {labelText}
                      </text>

                      {/* Expanded untruncated pill on hover */}
                      <rect
                        x={Math.max(
                          8,
                          Math.min(canvasWidth - fullPillW - 8, clampedLabelX - fullPillW / 2)
                        )}
                        y={route.labelY - 11}
                        width={fullPillW}
                        height={21}
                        rx={7}
                        fill={isSimActive ? '#2563eb' : '#18181b'}
                        stroke={isMessageFlow ? '#0f766e' : '#18181b'}
                        strokeWidth={1}
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                      />
                      <text
                        x={Math.max(
                          8 + fullPillW / 2,
                          Math.min(canvasWidth - 8 - fullPillW / 2, clampedLabelX)
                        )}
                        y={route.labelY + 3}
                        textAnchor="middle"
                        fontSize="10"
                        fontFamily="monospace"
                        fill="#ffffff"
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        {fullLabelText}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>

          {/* BPMN 2.0 NODES */}
          {state.nodes.map((node) => {
            const rect = nodeRects.get(node.id);
            if (!rect) return null;

            const isSelected = selectedNodeId === node.id;
            const hasLintIssue = lint.issueNodeIds.has(node.id);
            const isSimToken = simActiveNodeIds.has(node.id);
            const isBottleneck =
              state.mode === 'simulate' && simulation.bottleneckNodeId === node.id;
            const isDockedBoundary = Boolean(
              node.attachedToNodeId && nodeMap.has(node.attachedToNodeId)
            );
            const isSnapHost = snapHostId === node.id;

            const isEvent = isEventType(node.type);
            const isGateway = isGatewayType(node.type);
            const typeShort = getTypeShortLabel(node.type);

            const heatMetric = monteCarlo.nodeMetrics[node.id];
            const heatBg =
              heatmapMode !== 'off' && heatMetric
                ? heatMetric.heatLevel === 'alert'
                  ? '#fecaca'
                  : heatMetric.heatLevel === 'warning'
                  ? '#fde68a'
                  : '#bbf7d0'
                : isGateway
                ? '#f4ecd6'
                : node.type === 'start'
                ? '#ecfdf5'
                : node.type === 'end'
                ? '#f4f4f5'
                : node.type === 'end_error' || node.type === 'boundary_sla_event'
                ? '#fef2f2'
                : node.type === 'timer_event' || node.type === 'intermediate_message'
                ? '#fffbeb'
                : rect.laneColor;

            const heatReadout =
              heatmapMode === 'latency' && heatMetric
                ? `${heatMetric.avgLatencyMinutes}m avg`
                : heatmapMode === 'cost' && heatMetric
                ? `${heatMetric.costSharePct}% $`
                : heatmapMode === 'sla' && heatMetric
                ? `${heatMetric.slaBreachPct}% SLA`
                : null;

            const mined = miningStats?.[node.id];

            // 1. TRUE CIRCULAR BPMN 2.0 EVENT NODE (40x40 / 34x34 docked + detached bottom caption)
            if (isEvent) {
              const isStart = node.type === 'start';
              const isEnd = node.type === 'end';
              const isEndErr = node.type === 'end_error';
              const isBoundary = node.type === 'boundary_sla_event';
              const isNonInterrupting = node.nonInterrupting !== false;
              const hasInnerRing = !isStart && !isEnd && !isEndErr;

              const borderClass = isEnd
                ? 'border-[3px] border-[#000000] text-[#000000]'
                : isEndErr
                ? 'border-[3px] border-[#dc2626] text-[#dc2626]'
                : isBoundary
                ? `border-[1.75px] border-[#dc2626] text-[#dc2626] ${
                    isNonInterrupting ? 'border-dashed' : ''
                  }`
                : isStart
                ? 'border-[1.5px] border-[#059669] text-[#059669]'
                : 'border-[1.5px] border-[#d97706] text-[#b45309]';

              return (
                <div
                  key={node.id}
                  data-testid={`flow-node-${node.id}`}
                  data-bpmn-shape="circle"
                  data-attached-to={node.attachedToNodeId || undefined}
                  style={{
                    left: rect.x,
                    top: rect.y,
                    width: rect.w,
                    height: rect.h,
                    backgroundColor: heatBg,
                  }}
                  onPointerDown={(e) => handlePointerDown(e, node)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onClick={(e) => {
                    e.stopPropagation();
                    setWrenchOpenForId(null);
                    if (connectingSourceId) {
                      onCompleteConnect(node.id);
                      return;
                    }
                    onSelectNode(node.id);
                  }}
                  className={`absolute ${
                    isDockedBoundary ? 'z-[24]' : 'z-20'
                  } group rounded-full flex items-center justify-center transition-shadow ${borderClass} ${
                    isSimToken
                      ? 'ring-4 ring-[#2563eb] shadow-lg'
                      : isSelected
                      ? 'ring-2 ring-[#000000] dark:ring-[#ffffff] shadow-md'
                      : 'shadow-xs'
                  } ${
                    state.mode === 'model' ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                  } ${draggingId === node.id ? 'z-[28] opacity-90' : ''}`}
                >
                  {hasInnerRing && (
                    <span
                      aria-hidden="true"
                      className={`absolute inset-[3px] rounded-full border pointer-events-none ${
                        isBoundary
                          ? `border-[#dc2626] ${isNonInterrupting ? 'border-dashed' : ''}`
                          : 'border-[#d97706]'
                      }`}
                    />
                  )}
                  <BpmnGlyphIcon type={node.type} size={isDockedBoundary ? 14 : 16} />

                  {/* Detached Bottom Caption (stays outside circular bounding box) */}
                  <div
                    className={`absolute ${
                      isDockedBoundary ? 'top-[36px]' : 'top-[43px]'
                    } left-1/2 -translate-x-1/2 w-32 text-center pointer-events-none select-none`}
                  >
                    <div className="text-[11px] font-semibold leading-tight text-[#18181b] dark:text-[#f4f4f5] bg-[#ffffff]/90 dark:bg-[#141416]/90 px-1.5 py-0.5 rounded-[4px] line-clamp-2 shadow-2xs">
                      {node.label}
                    </div>
                    {(heatReadout || (state.showMetricsOverlay && node.durationMinutes > 0)) && (
                      <div className="font-mono text-[11px] opacity-70 tabular-nums text-[#52525b] dark:text-[#a1a1aa]">
                        {heatReadout || `${node.durationMinutes}m`}
                      </div>
                    )}
                  </div>

                  {hasLintIssue && (
                    <span
                      title="Process lint finding on this step"
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#dc2626] text-[#ffffff] font-mono text-[11px] font-bold flex items-center justify-center shadow"
                    >
                      !
                    </span>
                  )}

                  {isSimToken && (
                    <span className="absolute -top-6 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#2563eb] text-[#ffffff] font-mono text-[11px] font-bold whitespace-nowrap shadow">
                      Token · {activeSimStepIdx + 1}
                    </span>
                  )}

                  {state.mode === 'model' && !isTerminalEventType(node.type) && (
                    <button
                      type="button"
                      title="Connect sequence flow to another step"
                      aria-label={`Connect from ${node.label}`}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectNode(node.id);
                        onStartConnect(node.id);
                      }}
                      className={`absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#000000] text-[#ffffff] border-2 border-[#ffffff] text-[11px] font-bold flex items-center justify-center cursor-pointer transition-opacity ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      +
                    </button>
                  )}
                </div>
              );
            }

            // 2. BPMN GATEWAY DIAMOND
            if (isGateway) {
              return (
                <div
                  key={node.id}
                  data-testid={`flow-node-${node.id}`}
                  data-bpmn-shape="diamond"
                  style={{
                    left: rect.x,
                    top: rect.y,
                    width: rect.w,
                    height: rect.h,
                  }}
                  onPointerDown={(e) => handlePointerDown(e, node)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerUp}
                  onClick={(e) => {
                    e.stopPropagation();
                    setWrenchOpenForId(null);
                    if (connectingSourceId) {
                      onCompleteConnect(node.id);
                      return;
                    }
                    onSelectNode(node.id);
                  }}
                  className={`absolute z-20 group flex flex-col items-center justify-center text-[#000000] px-5 ${
                    state.mode === 'model' ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                  } ${draggingId === node.id ? 'z-[25] opacity-90' : ''}`}
                >
                  <svg
                    viewBox="0 0 136 86"
                    className="absolute inset-0 w-full h-full pointer-events-none drop-shadow-xs"
                    aria-hidden="true"
                  >
                    <polygon
                      points="68,3 133,43 68,83 3,43"
                      fill={heatBg}
                      stroke={
                        isSimToken
                          ? '#2563eb'
                          : isBottleneck
                          ? '#dc2626'
                          : isSelected
                          ? '#000000'
                          : '#18181b'
                      }
                      strokeWidth={isSimToken ? 3.2 : isSelected ? 2.6 : 1.9}
                    />
                  </svg>

                  <div className="relative z-10 flex flex-col items-center justify-center text-center gap-0.5 max-w-[92px]">
                    <div className="flex items-center gap-1 font-mono text-[11px] uppercase font-bold opacity-85">
                      <BpmnGlyphIcon type={node.type} />
                      <span>{typeShort.split(' ')[0]}</span>
                    </div>
                    <div className="text-[11px] font-semibold leading-tight line-clamp-2">
                      {node.label}
                    </div>
                    {(heatReadout || state.showMetricsOverlay) && (
                      <div className="font-mono text-[11px] opacity-70 tabular-nums">
                        {heatReadout || `${node.durationMinutes}m`}
                      </div>
                    )}
                  </div>

                  {hasLintIssue && (
                    <span
                      title="Process lint finding on this step"
                      className="absolute top-0 right-3 w-5 h-5 rounded-full bg-[#dc2626] text-[#ffffff] font-mono text-[11px] font-bold flex items-center justify-center shadow z-20"
                    >
                      !
                    </span>
                  )}

                  {isSimToken && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#2563eb] text-[#ffffff] font-mono text-[11px] font-bold whitespace-nowrap shadow z-20">
                      Token · Step {activeSimStepIdx + 1}
                    </span>
                  )}

                  {state.mode === 'model' && (
                    <button
                      type="button"
                      title="Connect sequence flow to another step"
                      aria-label={`Connect from ${node.label}`}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectNode(node.id);
                        onStartConnect(node.id);
                      }}
                      className={`absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#000000] text-[#ffffff] border-2 border-[#ffffff] text-[11px] font-bold flex items-center justify-center cursor-pointer transition-opacity z-20 ${
                        isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      +
                    </button>
                  )}
                </div>
              );
            }

            // 3. BPMN TASK / SUB-PROCESS RECTANGLE
            return (
              <div
                key={node.id}
                data-testid={`flow-node-${node.id}`}
                style={{
                  left: rect.x,
                  top: rect.y,
                  width: rect.w,
                  height: rect.h,
                  backgroundColor: heatBg,
                }}
                onPointerDown={(e) => handlePointerDown(e, node)}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onClick={(e) => {
                  e.stopPropagation();
                  setWrenchOpenForId(null);
                  if (connectingSourceId) {
                    onCompleteConnect(node.id);
                    return;
                  }
                  onSelectNode(node.id);
                }}
                className={`absolute z-20 group px-3.5 py-2.5 flex flex-col justify-between text-[#000000] transition-shadow ${
                  node.type === 'call_subprocess'
                    ? 'rounded-[8px] border-2 border-[#000000]'
                    : 'rounded-[8px] border border-[#000000]/20'
                } ${
                  isSnapHost
                    ? 'ring-2 ring-[#16a34a] shadow-lg'
                    : isSimToken
                    ? 'ring-2 ring-[#3957a6] shadow-md'
                    : isBottleneck
                    ? 'ring-2 ring-[#dc2626]'
                    : isSelected
                    ? 'ring-2 ring-[#3957a6] shadow-md'
                    : ''
                } ${
                  state.mode === 'model' ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                } ${draggingId === node.id ? 'z-[25] opacity-90' : ''}`}
              >
                {/* Header row */}
                <div className="flex items-center justify-between gap-1 text-[10.5px] opacity-80">
                  <span className="flex items-center gap-1 font-medium min-w-0">
                    <BpmnGlyphIcon type={node.type} />
                    <span className="truncate">{typeShort}</span>
                  </span>
                  {heatReadout ? (
                    <span className="font-mono font-semibold tabular-nums shrink-0">{heatReadout}</span>
                  ) : state.showMetricsOverlay ? (
                    <span className="font-mono tabular-nums shrink-0">
                      {node.durationMinutes}m{node.costAmount > 0 ? ` · $${node.costAmount}` : ''}
                    </span>
                  ) : null}
                </div>

                {/* Label */}
                <div className="text-[11.5px] font-semibold leading-[1.28] line-clamp-2 text-left tracking-[-0.01em]">
                  {node.label}
                </div>

                {/* AI Execution Mode Badge */}
                {node.aiConfig && (
                  <div
                    data-testid={`flow-node-ai-badge-${node.id}`}
                    className={`mt-0.5 inline-flex w-fit items-center gap-1 px-1.5 py-[1px] rounded-[4px] font-mono text-[11px] font-bold uppercase tracking-[0.04em] ${
                      node.aiConfig.mode === 'autonomous'
                        ? 'bg-[#ede9fe] text-[#5b21b6] border border-[#c4b5fd]'
                        : node.aiConfig.mode === 'copilot'
                        ? 'bg-[#e0f2fe] text-[#075985] border border-[#7dd3fc]'
                        : 'bg-[#fef3c7] text-[#92400e] border border-[#fcd34d]'
                    }`}
                  >
                    {node.aiConfig.mode === 'autonomous'
                      ? '✦ AI Agent'
                      : node.aiConfig.mode === 'copilot'
                      ? '✦ AI Copilot'
                      : 'Human Gate'}
                  </div>
                )}

                {/* Expanded Sub-Process Inline Preview */}
                {node.type === 'call_subprocess' && node.expanded && (
                  <div className="mt-1 pt-1 border-t border-[#000000]/15 text-[11px] font-mono opacity-80 truncate">
                    {node.description || 'Inline Sub-Process Steps Active'}
                  </div>
                )}

                {/* Inline Expand/Collapse Toggle for Sub-Process */}
                {node.type === 'call_subprocess' && (
                  <button
                    type="button"
                    data-testid={`flow-subprocess-toggle-${node.id}`}
                    title={node.expanded ? 'Collapse sub-process' : 'Expand sub-process'}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateNode(node.id, { expanded: !node.expanded });
                    }}
                    className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-[6px] bg-[#ffffff] border border-[#000000] text-[#000000] font-mono text-[11px] font-bold flex items-center justify-center cursor-pointer shadow-xs"
                  >
                    {node.expanded ? '−' : '+'}
                  </button>
                )}

                {/* Process Mining Overlay Badge */}
                {mined && (
                  <div
                    data-testid={`flow-mined-${node.id}`}
                    className={`absolute -top-2.5 left-2 px-1.5 py-0.5 rounded-[6px] font-mono text-[11px] font-bold shadow ${
                      mined.deviationCount > 0
                        ? 'bg-[#d97706] text-[#ffffff]'
                        : 'bg-[#000000] text-[#ffffff]'
                    }`}
                  >
                    {mined.observedCount}× · {mined.avgObservedMinutes}m
                  </div>
                )}

                {/* Call Sub-Process Drill-Down Button */}
                {node.type === 'call_subprocess' && node.subProcessSceneId && onDrillSubProcess && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onDrillSubProcess(node.subProcessSceneId!);
                    }}
                    className="absolute -bottom-2.5 right-2 px-2 py-0.5 rounded-[6px] bg-[#000000] text-[#ffffff] font-mono text-[11px] font-semibold cursor-pointer shadow"
                  >
                    Open Sub →
                  </button>
                )}

                {/* Lint Issue Indicator */}
                {hasLintIssue && (
                  <span
                    title="Process lint finding on this step"
                    className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[#dc2626] text-[#ffffff] font-mono text-[11px] font-bold flex items-center justify-center shadow"
                  >
                    !
                  </span>
                )}

                {/* Active Simulation Token Badge */}
                {isSimToken && (
                  <span className="absolute -top-[22px] left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-[5px] bg-[#3957a6] text-[#ffffff] font-mono text-[10px] font-semibold whitespace-nowrap shadow-xs">
                    Token · Step {activeSimStepIdx + 1}
                  </span>
                )}

                {/* Bottleneck Badge */}
                {isBottleneck && !isSimToken && (
                  <span className="absolute -bottom-[19px] left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-[5px] bg-[#dc2626] text-[#ffffff] text-[10px] font-semibold whitespace-nowrap shadow-xs">
                    Bottleneck
                  </span>
                )}

                {/* Connect Port in Model Mode */}
                {state.mode === 'model' && (
                  <button
                    type="button"
                    title="Connect sequence flow to another step"
                    aria-label={`Connect from ${node.label}`}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectNode(node.id);
                      onStartConnect(node.id);
                    }}
                    className={`absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#000000] text-[#ffffff] border-2 border-[#ffffff] text-[11px] font-bold flex items-center justify-center cursor-pointer transition-opacity ${
                      isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    +
                  </button>
                )}
              </div>
            );
          })}

          {/* CAMUNDA FLOATING CONTEXT PAD NEXT TO SELECTED NODE */}
          {state.mode === 'model' &&
            !isPublishedLocked &&
            !draggingId &&
            !connectingSourceId &&
            selectedNode &&
            selectedRect && (
              <div
                data-testid="flow-context-pad"
                onClick={(e) => e.stopPropagation()}
                style={{
                  left: Math.min(canvasWidth - 132, selectedRect.x + selectedRect.w + 14),
                  top: Math.max(8, selectedRect.y - 4),
                }}
                className="absolute z-30 flex flex-col gap-1 p-1 rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)]/95 shadow-[var(--shadow-l3)] backdrop-blur-xs velum-animate-in"
              >
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    data-testid="flow-ctx-wrench"
                    title="Change BPMN element type"
                    onClick={() =>
                      setWrenchOpenForId((cur) => (cur === selectedNode.id ? null : selectedNode.id))
                    }
                    className="h-6 px-1.5 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] font-mono text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Type ▾
                  </button>
                  {!isTerminalEventType(selectedNode.type) && onAppendNodeFrom && (
                    <>
                      <button
                        type="button"
                        data-testid="flow-ctx-append-task"
                        title="Append connected Task"
                        onClick={() => onAppendNodeFrom(selectedNode.id, 'user_task')}
                        className="h-6 px-1.5 rounded-[6px] bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] font-mono text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        +Task
                      </button>
                      <button
                        type="button"
                        data-testid="flow-ctx-append-gateway"
                        title="Append connected XOR Gateway"
                        onClick={() => onAppendNodeFrom(selectedNode.id, 'xor_gateway')}
                        className="h-6 px-1.5 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] font-mono text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        +XOR
                      </button>
                      <button
                        type="button"
                        data-testid="flow-ctx-append-end"
                        title="Append connected End Event"
                        onClick={() => onAppendNodeFrom(selectedNode.id, 'end')}
                        className="h-6 px-1.5 rounded-[6px] border border-[var(--velum-border)] hover:bg-[var(--velum-surface-muted)] font-mono text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        +End
                      </button>
                    </>
                  )}
                </div>

                {wrenchOpenForId === selectedNode.id && (
                  <div
                    data-testid="flow-ctx-wrench-menu"
                    className="grid grid-cols-2 gap-1 pt-1 border-t border-[var(--velum-border)] w-56"
                  >
                    {BPMN_NODE_PALETTE.slice(0, 12).map((item) => (
                      <button
                        key={item.type}
                        type="button"
                        onClick={() => {
                          onUpdateNode(selectedNode.id, {
                            type: item.type,
                            automated: item.automated,
                          });
                          setWrenchOpenForId(null);
                        }}
                        className={`text-left px-2 py-1 rounded-[6px] text-[11px] truncate cursor-pointer ${
                          selectedNode.type === item.type
                            ? 'bg-[var(--velum-accent-soft)] text-[var(--velum-accent-ink)] font-semibold'
                            : 'hover:bg-[var(--velum-surface-muted)]'
                        }`}
                      >
                        {item.shortLabel} · {item.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
        </div>
        </div>
      </div>
    </div>
  );
}

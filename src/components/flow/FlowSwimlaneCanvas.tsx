import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Briefcase,
  CheckCircle2,
  Cpu,
  CreditCard,
  Minus,
  Plus,
  Server,
  ShieldCheck,
  User,
} from 'lucide-react';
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
import { useIsDarkTheme } from '../../hooks/useIsDarkTheme';
import { resolveAdaptiveSurface } from '../../utils/adaptiveCardColor';

interface FlowSwimlaneCanvasProps {
  state: FlowState;
  lint: FlowLintReport;
  simulation: FlowSimulationResult;
  monteCarlo: FlowMonteCarloSummary;
  activeSimStepIdx: number;
  selectedNodeId: string | null;
  connectingSourceId: string | null;
  activeTool?: 'select' | 'hand' | 'arrow';
  onSelectTool?: (tool: 'select' | 'hand' | 'arrow') => void;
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

const LANE_H = 184;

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

export function BpmnGlyphIcon({ type, size = 14 }: { type: BpmnNodeType; size?: number }) {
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

function LaneRoleIcon({ name, role }: { name: string; role: string }) {
  const hay = `${name} ${role}`.toLowerCase();
  if (/billing|payment|finance|invoice|stripe|credit|payout/.test(hay)) {
    return <CreditCard size={13.5} className="shrink-0 text-[var(--velum-ink-muted)]" aria-hidden="true" />;
  }
  if (/security|risk|compliance|legal|audit|auth|fraud|trust/.test(hay)) {
    return <ShieldCheck size={13.5} className="shrink-0 text-[var(--velum-ink-muted)]" aria-hidden="true" />;
  }
  if (/api|system|service|backend|webhook|engine|queue|infra|cloud|worker/.test(hay)) {
    return <Server size={13.5} className="shrink-0 text-[var(--velum-ink-muted)]" aria-hidden="true" />;
  }
  if (/ai|agent|model|bot|ml|llm|auto/.test(hay)) {
    return <Cpu size={13.5} className="shrink-0 text-[var(--velum-ink-muted)]" aria-hidden="true" />;
  }
  if (/qa|approval|review|check|ops|support|success/.test(hay)) {
    return <CheckCircle2 size={13.5} className="shrink-0 text-[var(--velum-ink-muted)]" aria-hidden="true" />;
  }
  if (/sales|exec|manager|lead|partner|vendor/.test(hay)) {
    return <Briefcase size={13.5} className="shrink-0 text-[var(--velum-ink-muted)]" aria-hidden="true" />;
  }
  return <User size={13.5} className="shrink-0 text-[var(--velum-ink-muted)]" aria-hidden="true" />;
}

export function FlowSwimlaneCanvas({
  state,
  lint,
  simulation,
  monteCarlo,
  activeSimStepIdx,
  selectedNodeId,
  connectingSourceId,
  activeTool = 'select',
  onSelectTool,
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
  const isDark = useIsDarkTheme();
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
  const [zoomMode, setZoomMode] = useState<'fit' | 'actual'>(() =>
    window.matchMedia('(max-width: 767px)').matches ? 'actual' : 'fit'
  );
  const [manualZoomScale, setManualZoomScale] = useState(1);
  const [isPanningCanvas, setIsPanningCanvas] = useState(false);
  const panRef = useRef<{ x: number; y: number; scrollLeft: number; scrollTop: number } | null>(null);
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
    if (zoomMode === 'actual') return manualZoomScale;
    const laneColWidth = window.innerWidth < 768 ? 112 : 192;
    const availTrackW = Math.max(128, scrollAreaWidth - laneColWidth - (window.innerWidth < 768 ? 20 : window.innerWidth <= 1100 ? 40 : 64));
    if (availTrackW >= canvasWidth) return 1;
    // Lane controls stay at native size while the diagram scales. Allow panning
    // before the controls collide or step labels become too small to read.
    const minLaneHeight = window.innerWidth < 768 ? 156 : 132;
    return Math.max(minLaneHeight / LANE_H, Math.min(1, availTrackW / canvasWidth));
  }, [canvasWidth, manualZoomScale, scrollAreaWidth, zoomMode]);

  const totalHeight = Math.max(1, state.lanes.length) * LANE_H;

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
    if (activeTool === 'hand') {
      return;
    }
    e.stopPropagation();
    setWrenchOpenForId(null);
    if (activeTool === 'arrow' && !connectingSourceId) {
      onSelectNode(node.id);
      onStartConnect(node.id);
      return;
    }
    if (connectingSourceId) {
      onCompleteConnect(node.id);
      onSelectTool?.('select');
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
    <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
    <div
      ref={canvasScrollRef}
      data-testid="flow-swimlane-canvas"
      onPointerDown={(e) => {
        if (activeTool === 'hand' && canvasScrollRef.current && e.button === 0) {
          setIsPanningCanvas(true);
          panRef.current = {
            x: e.clientX,
            y: e.clientY,
            scrollLeft: canvasScrollRef.current.scrollLeft,
            scrollTop: canvasScrollRef.current.scrollTop,
          };
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        }
      }}
      onPointerMove={(e) => {
        if (isPanningCanvas && panRef.current && canvasScrollRef.current) {
          canvasScrollRef.current.scrollLeft = panRef.current.scrollLeft - (e.clientX - panRef.current.x);
          canvasScrollRef.current.scrollTop = panRef.current.scrollTop - (e.clientY - panRef.current.y);
        }
      }}
      onPointerUp={() => {
        if (isPanningCanvas) {
          setIsPanningCanvas(false);
          panRef.current = null;
        }
      }}
      onClick={() => {
        if (activeTool === 'hand') return;
        setWrenchOpenForId(null);
        if (connectingSourceId) onCancelConnect();
        else onSelectNode(null);
      }}
      className={`flex-1 overflow-auto velum-thin-scroll bg-[var(--flow-canvas-paper)] text-[var(--velum-ink)] relative select-none flex flex-col ${
        activeTool === 'hand' ? (isPanningCanvas ? 'cursor-grabbing' : 'cursor-grab') : ''
      }`}
    >
      {/* QUIET POOL CAPTION ABOVE ROUNDED SWIMLANES (no heavy full-width gray bar) */}
      <div className="flow-context shrink-0 px-4 sm:px-6 pt-2 pb-1 flex items-center justify-between gap-2.5 flex-wrap max-w-full">
        <div data-testid="flow-pool-header" className="flex items-center gap-2 min-w-0 flex-wrap">
          {pools.map((pool, pIdx) => (
            <div key={pool.id} className="flex items-center gap-1.5 min-w-0">
              <span className="text-[11px] font-medium text-[var(--velum-ink-muted)] shrink-0">
                Pool{pools.length > 1 ? ` ${pIdx + 1}` : ''}
              </span>
              {onRenamePool ? (
                <input
                  type="text"
                  aria-label={`BPMN Pool ${pIdx + 1} name`}
                  value={pool.name}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) => onRenamePool(pool.id, e.target.value)}
                  className="w-40 sm:w-52 min-w-0 bg-transparent px-1.5 py-0.5 rounded-[6px] text-[13px] font-semibold tracking-[-0.01em] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] border border-transparent hover:bg-[var(--velum-surface-muted)]/70 focus:border-[var(--velum-accent-brand)] focus:bg-[var(--velum-surface)] focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] truncate"
                />
              ) : (
                <span className="text-[13px] font-semibold tracking-[-0.01em] text-[var(--velum-ink-secondary)] truncate">{pool.name}</span>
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
              className="h-6 px-2 rounded-[6px] text-[11px] font-medium text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors shrink-0"
            >
              + Pool
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onAutoArrangeFlow && state.mode === 'model' && (
            <button
              type="button"
              data-testid="flow-auto-arrange-btn"
              onClick={(e) => {
                e.stopPropagation();
                onAutoArrangeFlow();
              }}
              className="h-6 px-2 rounded-[6px] text-[11.5px] font-medium text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              Auto-arrange
            </button>
          )}

          {heatmapMode !== 'off' && (
            <div
              data-testid="flow-heatmap-banner"
              className="px-2.5 py-0.5 rounded-full border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[11px] tabular-nums flex items-center gap-2.5"
            >
              <span className="font-semibold">Heatmap · {heatmapMode}</span>
              <span className="text-[var(--velum-pine)]">Nominal</span>
              <span className="text-[var(--velum-brass)]">Warning</span>
              <span className="text-[var(--velum-danger)]">Hotspot</span>
            </div>
          )}

          {connectingSourceId && (
            <div className="px-3 py-1 rounded-full bg-[var(--velum-ink)] text-[var(--velum-surface)] text-[11.5px] font-medium shadow-[var(--shadow-l2)] flex items-center gap-2.5">
              <span>Click destination step to connect</span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onCancelConnect();
                }}
                className="underline text-[11px] cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="flow-lanes flex min-w-max">
        {/* STICKY LEFT ACTOR SWIMLANE HEADERS */}
        <div
          className="sticky left-0 z-20 shrink-0 w-28 md:w-48 bg-[var(--velum-surface-muted)] border-r border-[var(--velum-border)] shadow-[2px_0_8px_-4px_rgba(0,0,0,0.12)]"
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
                style={{ height: LANE_H * renderScale }}
                className={`px-2.5 sm:px-3 py-2.5 border-b border-[var(--velum-border)] flex flex-col justify-between transition-colors ${
                  startsNewPool ? 'border-t-2 border-t-teal-700/50' : ''
                } ${
                  isDropTarget
                    ? 'bg-emerald-100 dark:bg-emerald-950/35 ring-2 ring-inset ring-[var(--velum-pine)]'
                    : ''
                }`}
              >
                <div className="space-y-1">
                  {pools.length > 1 && (
                    <div className="text-[11px] font-medium text-teal-700 dark:text-teal-300 truncate">
                      {poolNameMap.get(lane.poolId || pools[0].id)}
                    </div>
                  )}
                  <div className="flex items-center gap-1.5 min-w-0">
                    <LaneRoleIcon name={lane.name} role={lane.role} />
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
                        className="text-left text-sm font-semibold tracking-tight truncate hover:underline cursor-text min-w-0 flex-1"
                      >
                        {lane.name}
                      </button>
                    )}
                  </div>
                  <div className="tabular-nums text-xs text-[var(--velum-ink-secondary)] truncate" title={lane.role}>
                    {lane.role}
                  </div>
                  <div className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] truncate">
                    {laneNodes.length} {laneNodes.length === 1 ? 'step' : 'steps'} · {laneMins}m
                    {lane.staffCount != null && <span className="hidden md:inline"> · {lane.staffCount} staff</span>}
                  </div>
                </div>

                <div className="flow-lane-actions flex items-center justify-between gap-1">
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
                          className="w-5 h-5 rounded-[4px] hover:bg-[var(--velum-surface-hover)] disabled:opacity-25 text-[11px] tabular-nums flex items-center justify-center cursor-pointer"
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
                          className="w-5 h-5 rounded-[4px] hover:bg-[var(--velum-surface-hover)] disabled:opacity-25 text-[11px] tabular-nums flex items-center justify-center cursor-pointer"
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
                        className="w-5 h-5 rounded-[4px] hover:bg-red-100 dark:hover:bg-red-950/50 text-[var(--velum-danger)] text-[11px] tabular-nums flex items-center justify-center cursor-pointer"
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
                  startsNewPool ? 'border-t-2 border-t-teal-700/40' : ''
                } ${
                  isDropTarget
                    ? 'bg-emerald-100/55 dark:bg-emerald-950/25 ring-2 ring-inset ring-[var(--velum-pine)]'
                    : idx % 2 === 1
                    ? 'bg-[var(--flow-lane-alt-bg)]'
                    : 'bg-[var(--velum-surface)]'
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
                rawCond.length > 20 ? `${rawCond.slice(0, 19).trimEnd()}…` : rawCond;
              const hasLabel = Boolean(rawCond) || isMessageFlow;
              const displayBase = rawCond ? shortCond : 'Message Flow';
              const fullBase = rawCond || 'Cross-Pool Message Flow';
              const showProbabilityIdle = state.mode === 'simulate' || heatmapMode !== 'off';
              const labelText = isMessageFlow
                ? `MSG · ${displayBase}`
                : showProbabilityIdle
                ? `${displayBase} · ${edge.probabilityPct}%`
                : displayBase;
              const fullLabelText = isMessageFlow
                ? `MSG · ${fullBase}`
                : `${fullBase} · ${edge.probabilityPct}%`;
              const pillW = Math.max(44, Math.min(200, Math.round(labelText.length * 6.2 + 16)));
              const fullPillW = Math.max(pillW, Math.round(fullLabelText.length * 6.2 + 22));
              const clampedLabelX = Math.max(
                pillW / 2 + 10,
                Math.min(canvasWidth - pillW / 2 - 10, route.labelX)
              );

              const strokeColor = isSimActive
                ? 'var(--velum-accent-brand)'
                : isMessageFlow
                ? '#0f766e'
                : route.isBackward
                ? '#d97706'
                : 'var(--flow-arrow)';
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
                  data-running={isSimActive}
                  className="flow-route"
                  data-edge-kind={isMessageFlow ? 'message' : 'sequence'}
                >
                  <path
                    d={route.pathD}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isSimActive ? 2.2 : 1.35}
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
                        fill={isSimActive ? '#2563eb' : isDark ? '#1e222a' : '#ffffff'}
                        stroke={
                          isSimActive
                            ? '#2563eb'
                            : isMessageFlow
                            ? isDark
                              ? '#2dd4bf'
                              : '#0f766e'
                            : route.isBackward
                            ? '#f59e0b'
                            : isDark
                            ? 'rgba(255,255,255,0.16)'
                            : '#d4d4d8'
                        }
                        strokeWidth={1}
                        className="group-hover:opacity-0"
                      />
                      <text
                        x={clampedLabelX}
                        y={route.labelY + 3.5}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight={500}
                        fill={
                          isSimActive
                            ? '#ffffff'
                            : isMessageFlow
                            ? isDark
                              ? '#5eead4'
                              : '#0f766e'
                            : isDark
                            ? '#e4e7ec'
                            : '#18181b'
                        }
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
                        rx={6}
                        fill={isSimActive ? '#2563eb' : isDark ? '#f4f6fa' : '#18181b'}
                        stroke={
                          isMessageFlow
                            ? '#0f766e'
                            : isDark
                            ? '#f4f6fa'
                            : '#18181b'
                        }
                        strokeWidth={1}
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                      />
                      <text
                        x={Math.max(
                          8 + fullPillW / 2,
                          Math.min(canvasWidth - 8 - fullPillW / 2, clampedLabelX)
                        )}
                        y={route.labelY + 3.5}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight={500}
                        fill={isSimActive ? '#ffffff' : isDark ? '#11141a' : '#ffffff'}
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
            const isSystemNode =
              node.type === 'service_task' ||
              node.type === 'script_task' ||
              node.type === 'business_rule_task';
            const heatBg =
              heatmapMode !== 'off' && heatMetric
                ? heatMetric.heatLevel === 'alert'
                  ? '#fecaca'
                  : heatMetric.heatLevel === 'warning'
                  ? '#fde68a'
                  : '#bbf7d0'
                : isGateway
                ? '#fef7db'
                : isSystemNode
                ? '#eaf7f0'
                : node.type === 'start'
                ? '#eaf7f0'
                : node.type === 'end'
                ? '#f4f4f5'
                : node.type === 'end_error' || node.type === 'boundary_sla_event'
                ? '#fef2f2'
                : node.type === 'timer_event' || node.type === 'intermediate_message'
                ? '#fef7db'
                : '#eef5ff';

            const heatReadout =
              heatmapMode === 'latency' && heatMetric
                ? `${heatMetric.avgLatencyMinutes}m avg`
                : heatmapMode === 'cost' && heatMetric
                ? `${heatMetric.costSharePct}% $`
                : heatmapMode === 'sla' && heatMetric
                ? `${heatMetric.slaBreachPct}% SLA`
                : null;

            const nodeSurface =
              heatmapMode !== 'off'
                ? resolveAdaptiveSurface(heatBg, isDark, {
                    tintPct: 28,
                    borderTintPct: 38,
                    isEmphasized: node.type === 'call_subprocess',
                  })
                : isGateway
                ? {
                    backgroundColor: 'var(--flow-node-butter-bg)',
                    borderColor: 'var(--flow-node-butter-border)',
                  }
                : isSystemNode || node.type === 'start'
                ? {
                    backgroundColor: 'var(--flow-node-mint-bg)',
                    borderColor: 'var(--flow-node-mint-border)',
                  }
                : node.type === 'end_error' || node.type === 'boundary_sla_event'
                ? {
                    backgroundColor: 'var(--flow-node-rose-bg)',
                    borderColor: 'var(--flow-node-rose-border)',
                  }
                : node.type === 'timer_event' || node.type === 'intermediate_message'
                ? {
                    backgroundColor: 'var(--flow-node-butter-bg)',
                    borderColor: 'var(--flow-node-butter-border)',
                  }
                : node.type === 'end'
                ? {
                    backgroundColor: 'var(--velum-surface)',
                    borderColor: 'var(--velum-border-strong)',
                  }
                : {
                    backgroundColor: 'var(--flow-node-sky-bg)',
                    borderColor: 'var(--flow-node-sky-border)',
                  };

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
                ? 'border-[2.5px] border-[var(--velum-ink)] text-[var(--velum-ink)]'
                : isEndErr
                ? 'border-[2.5px] border-[var(--velum-danger)] text-[var(--velum-danger)]'
                : isBoundary
                ? `border-[1.75px] border-[var(--velum-danger)] text-[var(--velum-danger)] ${
                    isNonInterrupting ? 'border-dashed' : ''
                  }`
                : isStart
                ? 'border-[1.75px] border-emerald-600 dark:border-emerald-400 text-emerald-600 dark:text-emerald-400'
                : 'border-[1.75px] border-amber-600 dark:border-amber-400 text-amber-700 dark:text-amber-300';

              return (
                <div
                  key={node.id}
                  data-testid={`flow-node-${node.id}`}
                role="group" tabIndex={0} aria-label={node.label}
                data-canvas-item="" data-selected={selectedNodeId === node.id}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
                  event.preventDefault();
                  event.stopPropagation();
                  event.currentTarget.click();
                }}
                  data-bpmn-shape="circle"
                  data-attached-to={node.attachedToNodeId || undefined}
                  style={{
                    left: rect.x,
                    top: rect.y,
                    width: rect.w,
                    height: rect.h,
                    backgroundColor: nodeSurface.backgroundColor,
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
                      ? 'ring-4 ring-[var(--velum-accent-brand)] shadow-lg'
                      : isSelected
                      ? 'ring-2 ring-[var(--velum-accent-brand)] shadow-md'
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
                          ? `border-[var(--velum-danger)] ${isNonInterrupting ? 'border-dashed' : ''}`
                          : 'border-amber-600'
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
                    <div className="text-[11px] font-semibold leading-tight text-[var(--velum-ink)] bg-[var(--velum-surface-elevated)]/92 px-1.5 py-0.5 rounded-[4px] line-clamp-2 shadow-2xs">
                      {node.label}
                    </div>
                    {(heatReadout || (state.showMetricsOverlay && node.durationMinutes > 0)) && (
                      <div className="tabular-nums text-[11px] text-[var(--velum-ink-secondary)]">
                        {heatReadout || `${node.durationMinutes}m`}
                      </div>
                    )}
                  </div>

                  {hasLintIssue && (
                    <span
                      title="Process lint finding on this step"
                      className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[var(--velum-danger)] text-white text-[11px] font-bold flex items-center justify-center shadow"
                    >
                      !
                    </span>
                  )}

                  {isSimToken && (
                    <span className="absolute -top-6 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[var(--velum-accent-brand)] text-white text-[11px] font-bold tabular-nums whitespace-nowrap shadow">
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
                      className={`absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] border-2 border-[var(--velum-surface)] text-[11px] font-bold flex items-center justify-center shadow-sm cursor-pointer transition-opacity ${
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
                role="group" tabIndex={0} aria-label={node.label}
                data-canvas-item="" data-selected={selectedNodeId === node.id}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
                  event.preventDefault();
                  event.stopPropagation();
                  event.currentTarget.click();
                }}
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
                  className={`absolute z-20 group flex flex-col items-center justify-center text-[var(--velum-ink)] px-5 ${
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
                      fill={nodeSurface.backgroundColor}
                      stroke={
                        isSimToken
                          ? 'var(--velum-accent-brand)'
                          : isBottleneck
                          ? 'var(--velum-danger)'
                          : isSelected
                          ? 'var(--velum-accent-brand)'
                          : nodeSurface.borderColor
                      }
                      strokeWidth={isSimToken ? 2.6 : isSelected ? 2.2 : 1.5}
                    />
                  </svg>

                  <div className="relative z-10 flex flex-col items-center justify-center text-center gap-0.5 max-w-[92px]">
                    <div className="flex items-center gap-1 tabular-nums text-[11px] uppercase font-bold opacity-85">
                      <BpmnGlyphIcon type={node.type} />
                      <span>{typeShort.split(' ')[0]}</span>
                    </div>
                    <div className="text-[11px] font-semibold leading-tight line-clamp-2">
                      {node.label}
                    </div>
                    {(heatReadout || state.showMetricsOverlay) && (
                      <div className="tabular-nums text-[11px] opacity-70 ">
                        {heatReadout || `${node.durationMinutes}m`}
                      </div>
                    )}
                  </div>

                  {hasLintIssue && (
                    <span
                      title="Process lint finding on this step"
                      className="absolute top-0 right-3 w-5 h-5 rounded-full bg-[var(--velum-danger)] text-white text-[11px] font-bold flex items-center justify-center shadow z-20"
                    >
                      !
                    </span>
                  )}

                  {isSimToken && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[var(--velum-accent-brand)] text-white text-[11px] font-bold tabular-nums whitespace-nowrap shadow z-20">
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
                      className={`absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] border-2 border-[var(--velum-surface)] text-[11px] font-bold flex items-center justify-center shadow-sm cursor-pointer transition-opacity z-20 ${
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
                role="group" tabIndex={0} aria-label={node.label}
                data-canvas-item="" data-selected={selectedNodeId === node.id}
                onKeyDown={(event) => {
                  if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
                  event.preventDefault();
                  event.stopPropagation();
                  event.currentTarget.click();
                }}
                style={{
                  left: rect.x,
                  top: rect.y,
                  width: rect.w,
                  height: rect.h,
                  backgroundColor: nodeSurface.backgroundColor,
                  borderColor: nodeSurface.borderColor,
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
                className={`absolute z-20 group px-3 py-2 flex flex-col justify-between text-[var(--velum-ink)] transition-[box-shadow,border-color] duration-150 ${
                  node.type === 'call_subprocess'
                    ? 'rounded-[9px] border-[1.5px] shadow-[0_2px_8px_-2px_rgba(15,23,42,0.08)]'
                    : 'rounded-[9px] border shadow-[0_1px_2px_rgba(15,23,42,0.05)] hover:shadow-[0_4px_12px_-3px_rgba(15,23,42,0.10)]'
                } ${
                  isSnapHost
                    ? 'ring-2 ring-emerald-600 shadow-lg'
                    : isSimToken
                    ? 'ring-2 ring-[var(--velum-accent-brand)] shadow-md'
                    : isBottleneck
                    ? 'ring-2 ring-[var(--velum-danger)]'
                    : isSelected
                    ? 'ring-2 ring-[var(--velum-accent-brand)] shadow-md'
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
                    <span className="tabular-nums font-semibold shrink-0">{heatReadout}</span>
                  ) : state.showMetricsOverlay ? (
                    <span className="tabular-nums shrink-0">
                      {node.durationMinutes}m{node.costAmount > 0 ? ` · $${node.costAmount}` : ''}
                    </span>
                  ) : null}
                </div>

                {/* Label */}
                <div className="flow-task-label !text-[13.5px] font-semibold leading-[1.22] line-clamp-2 text-left tracking-[-0.01em]">
                  {node.label}
                </div>

                {/* AI Execution Mode Badge */}
                {node.aiConfig && (
                  <div
                    data-testid={`flow-node-ai-badge-${node.id}`}
                    className={`mt-0.5 inline-flex w-fit items-center gap-1 px-1.5 py-[1px] rounded-[4px] tabular-nums text-[10.5px] font-semibold tracking-[0.02em] ${
                      node.aiConfig.mode === 'autonomous'
                        ? 'bg-violet-500/12 text-violet-700 dark:text-violet-300 border border-violet-500/30'
                        : node.aiConfig.mode === 'copilot'
                        ? 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/30'
                        : 'bg-amber-500/12 text-amber-800 dark:text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {node.aiConfig.mode === 'autonomous'
                      ? 'AI Agent'
                      : node.aiConfig.mode === 'copilot'
                      ? 'AI Copilot'
                      : 'Human Gate'}
                  </div>
                )}

                {/* Expanded Sub-Process Inline Preview */}
                {node.type === 'call_subprocess' && node.expanded && (
                  <div className="mt-1 pt-1 border-t border-[var(--velum-border)] text-[11px] tabular-nums opacity-80 truncate">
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
                    className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 w-5 h-5 rounded-full bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] hover:border-[var(--velum-accent-brand)] text-[var(--velum-ink)] text-[11px] font-semibold flex items-center justify-center cursor-pointer shadow-xs transition-colors"
                  >
                    {node.expanded ? '−' : '+'}
                  </button>
                )}

                {/* Process Mining Overlay Badge */}
                {mined && (
                  <div
                    data-testid={`flow-mined-${node.id}`}
                    className={`absolute -top-2.5 left-2 px-1.5 py-0.5 rounded-[5px] text-[10.5px] font-semibold tabular-nums shadow-sm ${
                      mined.deviationCount > 0
                        ? 'bg-amber-600 text-white'
                        : 'bg-[var(--velum-ink)] text-[var(--velum-surface)]'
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
                    className="absolute -bottom-2.5 right-2 px-2 py-0.5 rounded-[5px] bg-[var(--velum-ink)] text-[var(--velum-surface)] text-[10.5px] font-semibold cursor-pointer shadow-sm"
                  >
                    Open Sub →
                  </button>
                )}

                {/* Lint Issue Indicator */}
                {hasLintIssue && (
                  <span
                    title="Process lint finding on this step"
                    className="absolute -top-2 -right-2 w-5 h-5 rounded-full bg-[var(--velum-danger)] text-white text-[11px] font-bold flex items-center justify-center shadow"
                  >
                    !
                  </span>
                )}

                {/* Active Simulation Token Badge */}
                {isSimToken && (
                  <span className="absolute -top-[22px] left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-[5px] bg-[var(--velum-accent-brand)] text-white text-[10px] font-semibold tabular-nums whitespace-nowrap shadow-xs">
                    Token · Step {activeSimStepIdx + 1}
                  </span>
                )}

                {/* Bottleneck Badge */}
                {isBottleneck && !isSimToken && (
                  <span className="absolute -bottom-[19px] left-1/2 -translate-x-1/2 px-1.5 py-[1px] rounded-[5px] bg-[var(--velum-danger)] text-white text-[10px] font-semibold whitespace-nowrap shadow-xs">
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
                    className={`absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[var(--velum-accent-brand)] text-[var(--velum-on-accent-brand)] border-2 border-[var(--velum-surface)] text-[11px] font-bold flex items-center justify-center shadow-sm cursor-pointer transition-opacity ${
                      isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                    }`}
                  >
                    +
                  </button>
                )}
              </div>
            );
          })}

          {/* ANCHORED QUICK-ADD NODE TOOLBAR — centered ABOVE (or BELOW near top), NEVER overlapping right neighbor */}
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
                  left: Math.max(128, Math.min(canvasWidth - 128, selectedRect.x + selectedRect.w / 2)),
                  top: selectedRect.y >= 54 ? selectedRect.y - 44 : selectedRect.y + selectedRect.h + 12,
                  transform: 'translateX(-50%)',
                }}
                className="absolute z-30 flex flex-col items-center gap-1.5 velum-animate-in"
              >
                <div className="flex items-center gap-1 p-1 rounded-[10px] border border-[var(--flow-island-border)] bg-[var(--flow-island-bg)] shadow-[var(--flow-island-shadow)] backdrop-blur-md">
                  <button
                    type="button"
                    data-testid="flow-ctx-wrench"
                    title="Change BPMN element type"
                    onClick={() =>
                      setWrenchOpenForId((cur) => (cur === selectedNode.id ? null : selectedNode.id))
                    }
                    className="h-6 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium cursor-pointer whitespace-nowrap text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)]"
                  >
                    Type ▾
                  </button>
                  {!isTerminalEventType(selectedNode.type) && onAppendNodeFrom && (
                    <>
                      <span className="w-px h-3.5 bg-[var(--velum-border)]" aria-hidden="true" />
                      <button
                        type="button"
                        data-testid="flow-ctx-append-task"
                        title="Append connected Task"
                        onClick={() => onAppendNodeFrom(selectedNode.id, 'user_task')}
                        className="h-6 px-2 rounded-[7px] bg-[var(--velum-ink)] text-[var(--velum-surface)] text-[11px] font-semibold cursor-pointer whitespace-nowrap hover:opacity-90"
                      >
                        +Task
                      </button>
                      <button
                        type="button"
                        data-testid="flow-ctx-append-gateway"
                        title="Append connected XOR Gateway"
                        onClick={() => onAppendNodeFrom(selectedNode.id, 'xor_gateway')}
                        className="h-6 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium cursor-pointer whitespace-nowrap text-[var(--velum-ink)]"
                      >
                        +XOR
                      </button>
                      <button
                        type="button"
                        data-testid="flow-ctx-append-end"
                        title="Append connected End Event"
                        onClick={() => onAppendNodeFrom(selectedNode.id, 'end')}
                        className="h-6 px-2 rounded-[7px] hover:bg-[var(--velum-surface-muted)] text-[11px] font-medium cursor-pointer whitespace-nowrap text-[var(--velum-ink)]"
                      >
                        +End
                      </button>
                    </>
                  )}
                </div>

                {wrenchOpenForId === selectedNode.id && (
                  <div
                    data-testid="flow-ctx-wrench-menu"
                    className="grid grid-cols-2 gap-1 p-1.5 rounded-[10px] border border-[var(--flow-island-border)] bg-[var(--velum-surface)] shadow-[var(--shadow-l2)] w-56"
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
                            ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)] font-semibold'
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

    {/* BOTTOM-RIGHT FLOATING ZOOM PILL (- 100% + Fit) */}
    <div
      data-testid="flow-zoom-controls"
      onClick={(e) => e.stopPropagation()}
      className="flow-zoom-pill text-[11.5px] font-medium tabular-nums text-[var(--velum-ink)]"
    >
      <button
        type="button"
        data-testid="flow-zoom-out-btn"
        aria-label="Zoom out"
        onClick={() => {
          setZoomMode('actual');
          setManualZoomScale((z) => Math.max(0.5, Number((z - 0.1).toFixed(2))));
        }}
        className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
      >
        <Minus size={13} aria-hidden="true" />
      </button>
      <button
        type="button"
        data-testid="flow-zoom-reset-btn"
        title="Reset zoom to 100%"
        onClick={() => {
          setZoomMode('actual');
          setManualZoomScale(1);
        }}
        className="h-7 px-1.5 rounded-[7px] hover:bg-[var(--velum-surface-muted)] cursor-pointer min-w-[44px] text-center"
      >
        {Math.round(renderScale * 100)}%
      </button>
      <button
        type="button"
        data-testid="flow-zoom-in-btn"
        aria-label="Zoom in"
        onClick={() => {
          setZoomMode('actual');
          setManualZoomScale((z) => Math.min(1.6, Number((z + 0.1).toFixed(2))));
        }}
        className="w-7 h-7 rounded-[7px] inline-flex items-center justify-center text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors"
      >
        <Plus size={13} aria-hidden="true" />
      </button>
      <span className="w-px h-3.5 bg-[var(--velum-border)] mx-0.5" aria-hidden="true" />
      <button
        type="button"
        data-testid="flow-zoom-fit-btn"
        title={zoomMode === 'fit' ? 'Switch to 100% actual scale' : 'Fit entire BPMN flow to canvas'}
        onClick={() => {
          setZoomMode((m) => (m === 'fit' ? 'actual' : 'fit'));
          setManualZoomScale(1);
        }}
        className={`h-7 px-2 rounded-[7px] cursor-pointer whitespace-nowrap transition-colors ${
          zoomMode === 'fit'
            ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)] font-semibold'
            : 'text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)]'
        }`}
      >
        Fit
      </button>
    </div>
    </div>
  );
}

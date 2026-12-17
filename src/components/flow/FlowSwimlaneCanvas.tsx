import React, { useMemo, useRef, useState } from 'react';
import {
  BpmnNodeType,
  FlowLintReport,
  FlowMonteCarloSummary,
  FlowNode,
  FlowNodeRect,
  FlowSimulationResult,
  FlowState,
  computeFlowEdgeRoute,
  isEventType,
  isGatewayType,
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
  onAddNodeInLane: (laneId: string, type?: BpmnNodeType) => void;
  onRenamePool?: (poolId: string, name: string) => void;
  onRenameLane?: (laneId: string, name: string) => void;
  onMoveLane?: (laneId: string, direction: -1 | 1) => void;
  onDeleteLane?: (laneId: string) => void;
  onStartConnect: (sourceNodeId: string) => void;
  onCompleteConnect: (targetNodeId: string) => void;
  onCancelConnect: () => void;
  onDrillSubProcess?: (sceneId: string) => void;
}

const LANE_H = 148;

function getNodeDimensions(type: BpmnNodeType): { w: number; h: number } {
  if (isEventType(type)) {
    return { w: 128, h: 68 };
  }
  if (isGatewayType(type)) {
    return { w: 136, h: 86 };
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

function BpmnGlyphIcon({ type }: { type: BpmnNodeType }) {
  switch (type) {
    case 'start':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.6" />
          <path d="M6.5 5.2L11 8L6.5 10.8V5.2Z" fill="currentColor" />
        </svg>
      );
    case 'end':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="2.4" />
          <circle cx="8" cy="8" r="2.6" fill="currentColor" />
        </svg>
      );
    case 'end_error':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="6" stroke="#dc2626" strokeWidth="2.2" />
          <path
            d="M9.4 3.8L5.8 8.3H8.2L6.7 12.2L10.6 7.4H8.1L9.4 3.8Z"
            fill="#dc2626"
          />
        </svg>
      );
    case 'timer_event':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="6.2" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="8" cy="8" r="4.3" stroke="currentColor" strokeWidth="1" />
          <path d="M8 5.1V8.2L10.2 9.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'intermediate_message':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="6.3" stroke="currentColor" strokeWidth="1.3" />
          <rect x="4.3" y="5.5" width="7.4" height="5" rx="0.8" stroke="currentColor" strokeWidth="1.2" />
          <path d="M4.6 5.9L8 8.5L11.4 5.9" stroke="currentColor" strokeWidth="1.1" />
        </svg>
      );
    case 'boundary_sla_event':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="6.2" stroke="#dc2626" strokeWidth="1.4" strokeDasharray="2.5 1.8" />
          <path d="M8 4.6V8.6" stroke="#dc2626" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="8" cy="11" r="0.9" fill="#dc2626" />
        </svg>
      );
    case 'xor_gateway':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'and_gateway':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M8 3.5V12.5M3.5 8H12.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'or_gateway':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="4.4" stroke="currentColor" strokeWidth="2" />
        </svg>
      );
    case 'event_gateway':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.3" />
          <polygon points="8,4.3 11.4,6.8 10.1,10.8 5.9,10.8 4.6,6.8" stroke="currentColor" strokeWidth="1.2" fill="none" />
        </svg>
      );
    case 'service_task':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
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
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M5.5 4.8L2.8 8L5.5 11.2M10.5 4.8L13.2 8L10.5 11.2M8.8 3.8L7.2 12.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'business_rule_task':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="2.5" y="3" width="11" height="10" rx="1.4" stroke="currentColor" strokeWidth="1.3" />
          <path d="M2.5 6.4H13.5M6.5 6.4V13" stroke="currentColor" strokeWidth="1.2" />
        </svg>
      );
    case 'call_subprocess':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="3" y="3" width="10" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.4" />
          <path d="M8 5.5V10.5M5.5 8H10.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'task':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="3" y="2.8" width="10" height="10.4" rx="1.6" stroke="currentColor" strokeWidth="1.3" />
          <path d="M5.4 6.4H10.6M5.4 9.3H9.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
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
  onAddNodeInLane,
  onRenamePool,
  onRenameLane,
  onMoveLane,
  onDeleteLane,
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
  } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragTargetLaneId, setDragTargetLaneId] = useState<string | null>(null);
  const [editingLaneId, setEditingLaneId] = useState<string | null>(null);
  const [laneNameDraft, setLaneNameDraft] = useState('');

  const primaryPool = state.pools?.[0] || { id: 'pool_main', name: 'Enterprise Process Pool' };

  const canvasWidth = useMemo(() => {
    const maxX = state.nodes.reduce((m, n) => Math.max(m, n.x + 340), 1280);
    return Math.max(1280, maxX);
  }, [state.nodes]);

  const totalHeight = Math.max(444, state.lanes.length * LANE_H);

  const laneIndexMap = useMemo(
    () => new Map(state.lanes.map((l, idx) => [l.id, idx])),
    [state.lanes]
  );

  const nodeRects = useMemo(() => {
    const map = new Map<
      string,
      FlowNodeRect & { laneColor: string }
    >();
    for (const node of state.nodes) {
      const laneIdx = laneIndexMap.get(node.laneId) ?? 0;
      const lane = state.lanes[laneIdx];
      const dim = getNodeDimensions(node.type);
      const y = laneIdx * LANE_H + Math.round((LANE_H - dim.h) / 2);
      map.set(node.id, {
        id: node.id,
        x: Math.max(44, node.x),
        y,
        w: dim.w,
        h: dim.h,
        laneColor: lane?.color || '#d8e6f8',
      });
    }
    return map;
  }, [laneIndexMap, state.lanes, state.nodes]);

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
    if (connectingSourceId) {
      onCompleteConnect(node.id);
      return;
    }
    onSelectNode(node.id);
    if (state.mode !== 'model') return;
    if (state.approvalState?.stage === 'published') return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const origLaneIdx = laneIndexMap.get(node.laneId) ?? 0;
    dragRef.current = {
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: node.x,
      origLaneIdx,
    };
    setDraggingId(node.id);
    setDragTargetLaneId(state.lanes[origLaneIdx]?.id || null);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    const nextX = Math.max(44, Math.round((drag.origX + dx) / 10) * 10);
    const laneDelta = Math.round(dy / LANE_H);
    const nextLaneIdx = Math.max(0, Math.min(state.lanes.length - 1, drag.origLaneIdx + laneDelta));
    const nextLaneId = state.lanes[nextLaneIdx]?.id;
    setDragTargetLaneId(nextLaneId || null);
    onUpdateNode(drag.nodeId, nextLaneId ? { x: nextX, laneId: nextLaneId } : { x: nextX });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
    setDraggingId(null);
    setDragTargetLaneId(null);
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
      if (!src || !dst) return { edge, route: null };

      const outList = outGroups.get(edge.sourceId) || [edge.id];
      const inList = inGroups.get(edge.targetId) || [edge.id];
      const outIdx = outList.indexOf(edge.id);
      const inIdx = inList.indexOf(edge.id);

      const route = computeFlowEdgeRoute(src, dst, allNodeRectList, {
        outIndex: outIdx,
        outCount: outList.length,
        inIndex: inIdx,
        inCount: inList.length,
        loopIndex: idx % 3,
        canvasWidth,
      });

      return { edge, route };
    });
  }, [allNodeRectList, canvasWidth, nodeRects, state.edges, totalHeight]);

  return (
    <div
      data-testid="flow-swimlane-canvas"
      onClick={() => {
        if (connectingSourceId) onCancelConnect();
        else onSelectNode(null);
      }}
      className="flex-1 overflow-auto bg-[#ffffff] dark:bg-[#0a0a0b] relative select-none flex flex-col"
    >
      {/* DOCKED NON-OVERLAPPING TOP STATUS STRIP (Connect Banner / Heatmap Legend / BPMN Pool Header) */}
      <div className="sticky top-0 left-0 z-30 shrink-0 bg-[#f7f7f5] dark:bg-[#141416] border-b border-[#e6e6e6] dark:border-[#2a2a2e] px-3 py-1.5 flex items-center justify-between gap-3 flex-wrap">
        <div data-testid="flow-pool-header" className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.06em] px-1.5 py-0.5 rounded-[5px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] font-bold shrink-0">
            Pool
          </span>
          {onRenamePool ? (
            <input
              type="text"
              aria-label="BPMN Pool name"
              value={primaryPool.name}
              onClick={(e) => e.stopPropagation()}
              onChange={(e) => onRenamePool(primaryPool.id, e.target.value)}
              className="w-52 sm:w-64 bg-transparent px-1.5 py-0.5 rounded-[5px] text-[12px] font-semibold border border-transparent hover:border-[#d4d4d8] focus:border-[#000000] dark:focus:border-[#ffffff] focus:bg-[#ffffff] dark:focus:bg-[#1b1b1f] focus:outline-none truncate"
            />
          ) : (
            <span className="text-[12px] font-semibold truncate">{primaryPool.name}</span>
          )}
          <span className="font-mono text-[10px] opacity-55 hidden sm:inline">
            {state.lanes.length} Swimlane{state.lanes.length === 1 ? '' : 's'}
          </span>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {heatmapMode !== 'off' && (
            <div
              data-testid="flow-heatmap-banner"
              className="px-2.5 py-1 rounded-[7px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] text-[11px] font-mono flex items-center gap-2.5"
            >
              <span className="font-semibold uppercase">Heatmap · {heatmapMode}</span>
              <span className="text-[#16a34a]">Nominal</span>
              <span className="text-[#d97706]">Warning</span>
              <span className="text-[#dc2626]">Hotspot</span>
            </div>
          )}

          {connectingSourceId && (
            <div className="px-3 py-1 rounded-full bg-[#2563eb] text-[#ffffff] text-[11.5px] font-medium shadow flex items-center gap-2.5">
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
          className="sticky left-0 z-20 shrink-0 w-[156px] sm:w-[216px] bg-[#f7f7f5] dark:bg-[#141416] border-r border-[#e6e6e6] dark:border-[#2a2a2e] shadow-[2px_0_8px_-4px_rgba(0,0,0,0.16)]"
        >
          {state.lanes.map((lane, laneIdx) => {
            const laneNodes = state.nodes.filter((n) => n.laneId === lane.id);
            const laneMins = laneNodes.reduce((s, n) => s + n.durationMinutes, 0);
            const isDropTarget = Boolean(draggingId && dragTargetLaneId === lane.id);
            const isEditingName = editingLaneId === lane.id;

            return (
              <div
                key={lane.id}
                data-testid={`flow-lane-${lane.id}`}
                style={{ height: LANE_H }}
                className={`px-3 py-2.5 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex flex-col justify-between transition-colors ${
                  isDropTarget
                    ? 'bg-[#dbeafe] dark:bg-[#1e3a8a]/35 ring-2 ring-inset ring-[#2563eb]'
                    : ''
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-[#000000]/15"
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
                        className="w-full px-1.5 py-0.5 rounded-[5px] text-[12px] font-semibold bg-[#ffffff] dark:bg-[#1b1b1f] border border-[#2563eb] focus:outline-none"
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
                  <div className="font-mono text-[10px] opacity-65 truncate tabular-nums">
                    {lane.role} · {lane.staffCount ?? 2}× · {laneMins}m
                  </div>
                </div>

                <div className="flex items-center justify-between gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onAddNodeInLane(lane.id, 'user_task');
                    }}
                    className="w-fit h-7 px-2 rounded-[7px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11px] font-medium flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <IconPlus size={11} />
                    <span>Add step</span>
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
                          className="w-5 h-5 rounded-[4px] hover:bg-[#e4e4e7] dark:hover:bg-[#27272a] disabled:opacity-25 text-[10px] font-mono flex items-center justify-center cursor-pointer"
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
                          className="w-5 h-5 rounded-[4px] hover:bg-[#e4e4e7] dark:hover:bg-[#27272a] disabled:opacity-25 text-[10px] font-mono flex items-center justify-center cursor-pointer"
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
                        className="w-5 h-5 rounded-[4px] hover:bg-[#fee2e2] text-[#dc2626] text-[11px] font-mono flex items-center justify-center cursor-pointer"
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

        {/* SWIMLANE TRACKS + SVG SEQUENCE FLOWS + BPMN NODES */}
        <div className="relative" style={{ width: canvasWidth, height: totalHeight }}>
          {state.lanes.map((lane, idx) => {
            const isDropTarget = Boolean(draggingId && dragTargetLaneId === lane.id);
            return (
              <div
                key={lane.id}
                data-testid={`flow-lane-track-${lane.id}`}
                style={{ top: idx * LANE_H, height: LANE_H }}
                className={`absolute left-0 right-0 border-b border-[#e6e6e6] dark:border-[#2a2a2e] transition-colors ${
                  isDropTarget
                    ? 'bg-[#dbeafe]/55 dark:bg-[#1e3a8a]/25 ring-2 ring-inset ring-[#2563eb]'
                    : idx % 2 === 1
                    ? 'bg-[#f7f7f5]/45 dark:bg-[#111113]/70'
                    : 'bg-[#ffffff] dark:bg-[#0a0a0b]'
                }`}
              />
            );
          })}

          {/* SVG SEQUENCE FLOW CONNECTORS (OBSTACLE-AVOIDING ORTHOGONAL ELBOWS) */}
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
            </defs>

            {edgeRoutes.map(({ edge, route }) => {
              if (!route) return null;

              const pairKey = `${edge.sourceId}->${edge.targetId}`;
              const isSimActive = simVisitedEdgePairs.has(pairKey);
              const isPulseEdge = simPulseEdgePair === pairKey;

              const rawCond = edge.conditionLabel?.trim() || '';
              const shortCond =
                rawCond.length > 24 ? `${rawCond.slice(0, 23).trimEnd()}…` : rawCond;
              const hasLabel = Boolean(rawCond);
              const labelText = hasLabel ? `${shortCond} · ${edge.probabilityPct}%` : '';
              const pillW = Math.max(96, Math.min(230, Math.round(labelText.length * 6.0 + 18)));
              const clampedLabelX = Math.max(
                pillW / 2 + 10,
                Math.min(canvasWidth - pillW / 2 - 10, route.labelX)
              );

              const strokeColor = isSimActive
                ? '#2563eb'
                : route.isBackward
                ? '#d97706'
                : '#64748b';
              const markerEnd = isSimActive
                ? 'url(#flowArrowActive)'
                : route.isBackward
                ? 'url(#flowArrowLoop)'
                : 'url(#flowArrowDefault)';

              return (
                <g key={edge.id} data-testid={`flow-edge-${edge.id}`}>
                  <path
                    d={route.pathD}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={isSimActive ? 2.6 : 1.7}
                    strokeDasharray={edge.isFallback ? '5 3' : undefined}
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
                    <g>
                      <title>{`${rawCond} · ${edge.probabilityPct}%`}</title>
                      <rect
                        x={clampedLabelX - pillW / 2}
                        y={route.labelY - 10}
                        width={pillW}
                        height={19}
                        rx={6}
                        fill={isSimActive ? '#2563eb' : '#ffffff'}
                        stroke={isSimActive ? '#2563eb' : route.isBackward ? '#f59e0b' : '#d4d4d8'}
                        strokeWidth={1}
                      />
                      <text
                        x={clampedLabelX}
                        y={route.labelY + 3}
                        textAnchor="middle"
                        fontSize="9.5"
                        fontFamily="monospace"
                        fill={isSimActive ? '#ffffff' : '#18181b'}
                      >
                        {labelText}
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
                : node.type === 'end_error'
                ? '#fee2e2'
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
                    <div className="flex items-center gap-1 font-mono text-[9px] uppercase font-bold opacity-85">
                      <BpmnGlyphIcon type={node.type} />
                      <span>{typeShort.split(' ')[0]}</span>
                    </div>
                    <div className="text-[11px] font-semibold leading-tight line-clamp-2">
                      {node.label}
                    </div>
                    {(heatReadout || state.showMetricsOverlay) && (
                      <div className="font-mono text-[8.5px] opacity-70 tabular-nums">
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
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#2563eb] text-[#ffffff] font-mono text-[9.5px] font-bold whitespace-nowrap shadow z-20">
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
                  if (connectingSourceId) {
                    onCompleteConnect(node.id);
                    return;
                  }
                  onSelectNode(node.id);
                }}
                className={`absolute z-20 group px-3 py-2 flex flex-col justify-between text-[#000000] transition-shadow ${
                  isEvent
                    ? node.type === 'end'
                      ? 'rounded-full border-[3.5px] border-[#000000] ring-1 ring-inset ring-[#000000]/45'
                      : node.type === 'end_error'
                      ? 'rounded-full border-[3.5px] border-[#dc2626]'
                      : node.type === 'boundary_sla_event'
                      ? 'rounded-full border-2 border-dashed border-[#dc2626]'
                      : 'rounded-full border-2 border-[#000000]'
                    : node.type === 'call_subprocess'
                    ? 'rounded-[10px] border-2 border-[#000000]'
                    : 'rounded-[10px] border border-[#000000]/25'
                } ${
                  isSimToken
                    ? 'ring-4 ring-[#2563eb] shadow-lg'
                    : isBottleneck
                    ? 'ring-2 ring-[#dc2626]'
                    : isSelected
                    ? 'ring-2 ring-[#000000] dark:ring-[#ffffff] shadow-md'
                    : ''
                } ${
                  state.mode === 'model' ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'
                } ${draggingId === node.id ? 'z-[25] opacity-90' : ''}`}
              >
                {/* Header row: Standardized BPMN SVG Glyph + Tag + Optional Metrics */}
                <div className="flex items-center justify-between gap-1 font-mono text-[9.5px] uppercase tracking-[0.04em] opacity-85">
                  <span className="flex items-center gap-1 font-bold min-w-0">
                    <BpmnGlyphIcon type={node.type} />
                    <span className="truncate">{typeShort}</span>
                  </span>
                  {heatReadout ? (
                    <span className="font-bold tabular-nums shrink-0">{heatReadout}</span>
                  ) : state.showMetricsOverlay ? (
                    <span className="tabular-nums shrink-0">
                      {node.durationMinutes}m{node.costAmount > 0 ? ` · $${node.costAmount}` : ''}
                    </span>
                  ) : null}
                </div>

                {/* Label */}
                <div className="text-[12px] font-semibold leading-tight line-clamp-2 text-left">
                  {node.label}
                </div>

                {/* Process Mining Overlay Badge */}
                {mined && (
                  <div
                    data-testid={`flow-mined-${node.id}`}
                    className={`absolute -top-2.5 left-2 px-1.5 py-0.5 rounded-[5px] font-mono text-[9px] font-bold shadow ${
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
                    className="absolute -bottom-2.5 right-2 px-2 py-0.5 rounded-[6px] bg-[#000000] text-[#ffffff] font-mono text-[9px] font-semibold cursor-pointer shadow"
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

                {/* Active Simulation Token Pill */}
                {isSimToken && (
                  <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#2563eb] text-[#ffffff] font-mono text-[9.5px] font-bold whitespace-nowrap shadow">
                    Token · Step {activeSimStepIdx + 1}
                  </span>
                )}

                {/* Bottleneck Badge */}
                {isBottleneck && !isSimToken && (
                  <span className="absolute -bottom-2.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#dc2626] text-[#ffffff] font-mono text-[9px] font-bold whitespace-nowrap shadow">
                    Bottleneck
                  </span>
                )}

                {/* Connect Port in Model Mode */}
                {state.mode === 'model' && node.type !== 'end' && node.type !== 'end_error' && (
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
        </div>
      </div>
    </div>
  );
}

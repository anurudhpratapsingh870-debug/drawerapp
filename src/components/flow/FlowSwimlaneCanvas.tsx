import React, { useMemo, useRef, useState } from 'react';
import {
  BpmnNodeType,
  FlowLintReport,
  FlowMonteCarloSummary,
  FlowNode,
  FlowSimulationResult,
  FlowState,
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
  onStartConnect: (sourceNodeId: string) => void;
  onCompleteConnect: (targetNodeId: string) => void;
  onCancelConnect: () => void;
  onDrillSubProcess?: (sceneId: string) => void;
}

const LANE_HEADER_W = 204;
const LANE_H = 138;

function getNodeDimensions(type: BpmnNodeType): { w: number; h: number } {
  if (isEventType(type)) {
    return { w: 124, h: 68 };
  }
  if (isGatewayType(type)) {
    return { w: 136, h: 72 };
  }
  return { w: 184, h: 78 };
}

function getTypeBadge(type: BpmnNodeType): string {
  switch (type) {
    case 'start':
      return 'START';
    case 'end':
      return 'END';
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

  const canvasWidth = useMemo(() => {
    const maxX = state.nodes.reduce((m, n) => Math.max(m, n.x + 260), 1240);
    return Math.max(1240, maxX);
  }, [state.nodes]);

  const totalHeight = Math.max(414, state.lanes.length * LANE_H);

  const laneIndexMap = useMemo(
    () => new Map(state.lanes.map((l, idx) => [l.id, idx])),
    [state.lanes]
  );

  const nodeRects = useMemo(() => {
    const map = new Map<string, { x: number; y: number; w: number; h: number; laneColor: string }>();
    for (const node of state.nodes) {
      const laneIdx = laneIndexMap.get(node.laneId) ?? 0;
      const lane = state.lanes[laneIdx];
      const dim = getNodeDimensions(node.type);
      const y = laneIdx * LANE_H + Math.round((LANE_H - dim.h) / 2);
      map.set(node.id, {
        x: node.x,
        y,
        w: dim.w,
        h: dim.h,
        laneColor: lane?.color || '#d8e6f8',
      });
    }
    return map;
  }, [laneIndexMap, state.lanes, state.nodes]);

  const simActiveNodeId =
    state.mode === 'simulate' && simulation.steps[activeSimStepIdx]
      ? simulation.steps[activeSimStepIdx].nodeId
      : null;

  const simVisitedEdgePairs = useMemo(() => {
    if (state.mode !== 'simulate') return new Set<string>();
    const set = new Set<string>();
    for (let i = 0; i < Math.min(activeSimStepIdx, simulation.steps.length - 1); i++) {
      set.add(`${simulation.steps[i].nodeId}->${simulation.steps[i + 1].nodeId}`);
    }
    return set;
  }, [activeSimStepIdx, simulation.steps, state.mode]);

  const heatmapMode = state.heatmapMode || 'off';
  const miningStats = state.miningOverlay?.nodeStats || null;

  const handlePointerDown = (e: React.PointerEvent, node: FlowNode) => {
    e.stopPropagation();
    if (connectingSourceId) {
      onCompleteConnect(node.id);
      return;
    }
    onSelectNode(node.id);
    if (state.mode !== 'model') return;
    if (state.approvalState?.stage === 'published') return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      nodeId: node.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      origX: node.x,
      origLaneIdx: laneIndexMap.get(node.laneId) ?? 0,
    };
    setDraggingId(node.id);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = e.clientX - drag.startClientX;
    const dy = e.clientY - drag.startClientY;
    const nextX = Math.max(20, Math.round((drag.origX + dx) / 10) * 10);
    const laneDelta = Math.round(dy / LANE_H);
    const nextLaneIdx = Math.max(0, Math.min(state.lanes.length - 1, drag.origLaneIdx + laneDelta));
    const nextLaneId = state.lanes[nextLaneIdx]?.id;
    onUpdateNode(drag.nodeId, nextLaneId ? { x: nextX, laneId: nextLaneId } : { x: nextX });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
    setDraggingId(null);
  };

  return (
    <div
      data-testid="flow-swimlane-canvas"
      onClick={() => {
        if (connectingSourceId) onCancelConnect();
        else onSelectNode(null);
      }}
      className="flex-1 overflow-auto bg-[#ffffff] dark:bg-[#0a0a0b] relative select-none"
    >
      {connectingSourceId && (
        <div className="sticky top-3 left-1/2 -translate-x-1/2 w-fit mx-auto z-40 px-4 py-1.5 rounded-full bg-[#2563eb] text-[#ffffff] text-[12px] font-medium shadow-lg flex items-center gap-3">
          <span>Click a destination BPMN step to connect sequence flow</span>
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

      {heatmapMode !== 'off' && (
        <div
          data-testid="flow-heatmap-banner"
          className="sticky top-3 left-4 z-30 w-fit ml-4 mt-3 px-3.5 py-1.5 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff]/95 dark:bg-[#141416]/95 shadow text-[11.5px] font-mono flex items-center gap-3"
        >
          <span className="font-semibold uppercase">Heatmap · {heatmapMode}</span>
          <span className="text-[#16a34a]">Nominal</span>
          <span className="text-[#d97706]">Warning</span>
          <span className="text-[#dc2626]">Hotspot</span>
        </div>
      )}

      <div className="flex min-w-max">
        {/* STICKY LEFT ACTOR SWIMLANE HEADERS */}
        <div
          className="sticky left-0 z-30 shrink-0 w-[132px] sm:w-[204px] bg-[#f7f7f5] dark:bg-[#141416] border-r border-[#e6e6e6] dark:border-[#2a2a2e] shadow-[2px_0_8px_-4px_rgba(0,0,0,0.16)]"
        >
          {state.lanes.map((lane) => {
            const laneNodes = state.nodes.filter((n) => n.laneId === lane.id);
            const laneMins = laneNodes.reduce((s, n) => s + n.durationMinutes, 0);
            return (
              <div
                key={lane.id}
                data-testid={`flow-lane-${lane.id}`}
                style={{ height: LANE_H }}
                className="px-3.5 py-3 border-b border-[#e6e6e6] dark:border-[#2a2a2e] flex flex-col justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-[#000000]/15"
                      style={{ backgroundColor: lane.color }}
                    />
                    <span className="text-[12.5px] font-semibold truncate">{lane.name}</span>
                  </div>
                  <div className="font-mono text-[10.5px] opacity-65 truncate tabular-nums">
                    {lane.role} · {lane.staffCount ?? 2}× · {laneMins}m
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onAddNodeInLane(lane.id, 'user_task');
                  }}
                  className="w-fit h-7 px-2 rounded-[7px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#1b1b1f] hover:border-[#000000] dark:hover:border-[#ffffff] text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                >
                  <IconPlus size={11} />
                  <span>Add step</span>
                </button>
              </div>
            );
          })}
        </div>

        {/* SWIMLANE TRACKS + SVG SEQUENCE FLOWS + BPMN NODES */}
        <div className="relative" style={{ width: canvasWidth, height: totalHeight }}>
          {state.lanes.map((lane, idx) => (
            <div
              key={lane.id}
              style={{ top: idx * LANE_H, height: LANE_H }}
              className={`absolute left-0 right-0 border-b border-[#e6e6e6] dark:border-[#2a2a2e] ${
                idx % 2 === 1
                  ? 'bg-[#f7f7f5]/45 dark:bg-[#111113]/70'
                  : 'bg-[#ffffff] dark:bg-[#0a0a0b]'
              }`}
            />
          ))}

          {/* SVG SEQUENCE FLOW CONNECTORS */}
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
                <path d="M 0 1 L 8 5 L 0 9 z" fill="#737373" />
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
            </defs>

            {state.edges.map((edge) => {
              const src = nodeRects.get(edge.sourceId);
              const dst = nodeRects.get(edge.targetId);
              if (!src || !dst) return null;

              const x1 = src.x + src.w;
              const y1 = src.y + src.h / 2;
              const x2 = dst.x;
              const y2 = dst.y + dst.h / 2;
              const isSimActive = simVisitedEdgePairs.has(`${edge.sourceId}->${edge.targetId}`);

              const midX = x2 > x1 + 20 ? (x1 + x2) / 2 : x1 + 28;
              const d =
                x2 > x1 + 16
                  ? `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`
                  : `M ${x1} ${y1} L ${x1 + 18} ${y1} L ${x1 + 18} ${(y1 + y2) / 2} L ${x2 - 18} ${(y1 + y2) / 2} L ${x2 - 18} ${y2} L ${x2} ${y2}`;

              const labelX = (x1 + x2) / 2;
              const labelY = Math.abs(y1 - y2) < 10 ? y1 - 16 : (y1 + y2) / 2 - 10;
              const hasLabel = Boolean(edge.conditionLabel);
              const labelText = hasLabel
                ? `${edge.conditionLabel!.slice(0, 17)} · ${edge.probabilityPct}%`
                : '';
              const pillW = Math.max(96, Math.round(labelText.length * 5.9 + 18));

              return (
                <g key={edge.id}>
                  <path
                    d={d}
                    fill="none"
                    stroke={isSimActive ? '#2563eb' : '#737373'}
                    strokeWidth={isSimActive ? 2.6 : 1.6}
                    strokeDasharray={edge.isFallback ? '5 3' : undefined}
                    markerEnd={isSimActive ? 'url(#flowArrowActive)' : 'url(#flowArrowDefault)'}
                  />
                  {hasLabel && (
                    <g>
                      <rect
                        x={labelX - pillW / 2}
                        y={labelY - 10}
                        width={pillW}
                        height={19}
                        rx={6}
                        fill={isSimActive ? '#2563eb' : '#ffffff'}
                        stroke={isSimActive ? '#2563eb' : '#d4d4d8'}
                        strokeWidth={1}
                      />
                      <text
                        x={labelX}
                        y={labelY + 3}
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
            const isSimToken = simActiveNodeId === node.id;
            const isBottleneck =
              state.mode === 'simulate' && simulation.bottleneckNodeId === node.id;

            const isEvent = isEventType(node.type);
            const isGateway = isGatewayType(node.type);
            const typeBadge = getTypeBadge(node.type);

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
                      ? 'rounded-full border-[3px] border-[#000000]'
                      : node.type === 'boundary_sla_event'
                      ? 'rounded-full border-2 border-dashed border-[#dc2626]'
                      : 'rounded-full border-2 border-[#000000]'
                    : isGateway
                    ? 'rounded-[14px] border-2 border-[#000000] border-dashed'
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
                {/* Header row: BPMN Glyph Tag & Optional Metrics / Heat Readout */}
                <div className="flex items-center justify-between gap-1 font-mono text-[9.5px] uppercase tracking-[0.04em] opacity-80">
                  <span className="font-bold">{typeBadge}</span>
                  {heatReadout ? (
                    <span className="font-bold tabular-nums">{heatReadout}</span>
                  ) : state.showMetricsOverlay ? (
                    <span className="tabular-nums">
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
                {state.mode === 'model' && node.type !== 'end' && (
                  <button
                    type="button"
                    title="Connect sequence flow to another step"
                    aria-label={`Connect from ${node.label}`}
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

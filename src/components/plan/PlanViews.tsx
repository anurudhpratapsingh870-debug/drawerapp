import React, { useMemo, useRef, useState } from 'react';
import {
  PLAN_PRIORITY_LABELS,
  PLAN_STATUS_LABELS,
  PLAN_STATUS_ORDER,
  PlanDependencyAnalysis,
  PlanItem,
  PlanPriority,
  PlanSquad,
  PlanState,
  PlanStatus,
  PlanSwimlaneGroup,
  computeRiceScore,
  computeSprintInsights,
  computeSquadSprintLoad,
  computeSubtaskProgress,
  computeTotalCustomerArr,
  evaluateMilestoneCountdown,
  formatUsdCompact,
  formatWeekCalendarDate,
  formatWeekLabel,
  wouldCreateDependencyCycle,
} from '../../utils/planEngine';
import { IconArrowRight, IconCheck, IconPlus, IconSpark } from '../icons/VelumIcons';

// =============================================================================
// 1. ROADMAP (INTERACTIVE GANTT TIMELINE + LIVE DEPENDENCY ARROWS & WIRE PORT)
// =============================================================================
interface PlanRoadmapViewProps {
  state: PlanState;
  items: PlanItem[];
  analysis: PlanDependencyAnalysis;
  selectedItemId: string | null;
  matchedItemIds?: Set<string> | null;
  dimNonMatching?: boolean;
  onSelectItem: (id: string) => void;
  onUpdateItem: (id: string, patch: Partial<PlanItem>) => void;
  onQuickAdd: (squadId: string, startWeek: number) => void;
}

const WEEK_COL_PX = 88;
const SQUAD_RAIL_PX = 200;
const ROW_H_PX = 48;
const LANE_HEADER_PX = 34;

export function PlanRoadmapView({
  state,
  items,
  analysis,
  selectedItemId,
  matchedItemIds,
  dimNonMatching = false,
  onSelectItem,
  onUpdateItem,
  onQuickAdd,
}: PlanRoadmapViewProps) {
  const totalWeeks = Math.max(
    state.totalWeeks,
    items.reduce((m, i) => Math.max(m, i.startWeek + i.durationWeeks + 1), 12)
  );
  const timelineWidth = totalWeeks * WEEK_COL_PX;
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const dragStateRef = useRef<{
    itemId: string;
    mode: 'move' | 'resize' | 'resize-left';
    startX: number;
    origStart: number;
    origDuration: number;
    didMove: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);
  const [dragPreview, setDragPreview] = useState<{
    itemId: string;
    startWeek: number;
    durationWeeks: number;
  } | null>(null);

  const [wireDrag, setWireDrag] = useState<{
    fromId: string;
    fromX: number;
    fromY: number;
    currX: number;
    currY: number;
    hoverTargetId: string | null;
    isCycleValid: boolean;
  } | null>(null);
  const wireDragRef = useRef(wireDrag);
  wireDragRef.current = wireDrag;

  const squadMap = useMemo(() => {
    const map = new Map<string, PlanSquad>();
    for (const s of state.squads) map.set(s.id, s);
    return map;
  }, [state.squads]);

  // Compute vertical Today indicator relative to quarterStartIso
  const todayOffsetWeeks = useMemo(() => {
    const firstDate = formatWeekCalendarDate(0, state.quarterStartIso);
    void firstDate;
    const baseMs = state.quarterStartIso
      ? Date.parse(`${state.quarterStartIso}T00:00:00`)
      : NaN;
    if (Number.isNaN(baseMs)) return 2.25;
    const diffWeeks = (Date.now() - baseMs) / (7 * 24 * 60 * 60 * 1000);
    if (diffWeeks < 0 || diffWeeks >= totalWeeks) return null;
    return diffWeeks;
  }, [state.quarterStartIso, totalWeeks]);

  // Compute deterministic Y coordinates for every item so SVG dependency arcs align accurately
  const layout = useMemo(() => {
    const lanes: {
      squad: PlanSquad;
      yTop: number;
      height: number;
      rows: { item: PlanItem; y: number }[];
    }[] = [];
    const itemRects = new Map<string, { x: number; y: number; w: number; h: number }>();

    let cursorY = 0;
    for (const squad of state.squads) {
      const squadItems = items
        .filter((i) => i.squadId === squad.id && i.status !== 'triage')
        .sort((a, b) => a.startWeek - b.startWeek || a.key.localeCompare(b.key));
      const rows = squadItems.map((item, idx) => {
        const effectiveStart =
          dragPreview && dragPreview.itemId === item.id ? dragPreview.startWeek : item.startWeek;
        const effectiveDur =
          dragPreview && dragPreview.itemId === item.id ? dragPreview.durationWeeks : item.durationWeeks;
        const y = cursorY + LANE_HEADER_PX + idx * ROW_H_PX + 6;
        const x = effectiveStart * WEEK_COL_PX + 4;
        const w =
          item.kind === 'milestone'
            ? Math.max(220, effectiveDur * WEEK_COL_PX - 8)
            : Math.max(WEEK_COL_PX - 8, effectiveDur * WEEK_COL_PX - 8);
        itemRects.set(item.id, { x, y, w, h: ROW_H_PX - 12 });
        return { item, y };
      });
      const height = Math.max(LANE_HEADER_PX + ROW_H_PX + 10, LANE_HEADER_PX + rows.length * ROW_H_PX + 14);
      lanes.push({ squad, yTop: cursorY, height, rows });
      cursorY += height;
    }

    return { lanes, itemRects, totalHeight: Math.max(320, cursorY) };
  }, [state.squads, items, dragPreview]);

  const handleBarPointerDown = (
    e: React.PointerEvent,
    item: PlanItem,
    mode: 'move' | 'resize' | 'resize-left'
  ) => {
    e.stopPropagation();
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      itemId: item.id,
      mode,
      startX: e.clientX,
      origStart: item.startWeek,
      origDuration: item.durationWeeks,
      didMove: false,
    };
    suppressNextClickRef.current = false;
  };

  const handleBarPointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    if (Math.abs(e.clientX - drag.startX) > 3) {
      drag.didMove = true;
      suppressNextClickRef.current = true;
    }
    if (!drag.didMove) return;
    const deltaWeeks = Math.round((e.clientX - drag.startX) / WEEK_COL_PX);
    if (drag.mode === 'move') {
      const nextStart = Math.max(0, Math.min(totalWeeks - 1, drag.origStart + deltaWeeks));
      setDragPreview({
        itemId: drag.itemId,
        startWeek: nextStart,
        durationWeeks: drag.origDuration,
      });
    } else if (drag.mode === 'resize') {
      const nextDuration = Math.max(1, Math.min(16, drag.origDuration + deltaWeeks));
      setDragPreview({
        itemId: drag.itemId,
        startWeek: drag.origStart,
        durationWeeks: nextDuration,
      });
    } else if (drag.mode === 'resize-left') {
      const origEnd = drag.origStart + drag.origDuration;
      const nextStart = Math.max(0, Math.min(origEnd - 1, drag.origStart + deltaWeeks));
      const nextDuration = Math.max(1, origEnd - nextStart);
      setDragPreview({
        itemId: drag.itemId,
        startWeek: nextStart,
        durationWeeks: nextDuration,
      });
    }
  };

  const handleBarPointerUp = () => {
    const drag = dragStateRef.current;
    if (drag && drag.didMove && dragPreview && dragPreview.itemId === drag.itemId) {
      if (drag.mode === 'move' && dragPreview.startWeek !== drag.origStart) {
        onUpdateItem(drag.itemId, { startWeek: dragPreview.startWeek });
      } else if (drag.mode === 'resize' && dragPreview.durationWeeks !== drag.origDuration) {
        onUpdateItem(drag.itemId, { durationWeeks: dragPreview.durationWeeks });
      } else if (drag.mode === 'resize-left') {
        onUpdateItem(drag.itemId, {
          startWeek: dragPreview.startWeek,
          durationWeeks: dragPreview.durationWeeks,
        });
      }
    }
    dragStateRef.current = null;
    setDragPreview(null);
  };

  const getCanvasPoint = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return { x: clientX - rect.left, y: clientY - rect.top };
  };

  const handleWirePortPointerDown = (e: React.PointerEvent, item: PlanItem) => {
    e.stopPropagation();
    e.preventDefault();
    const rect = layout.itemRects.get(item.id);
    if (!rect) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const fromX = rect.x + rect.w;
    const fromY = rect.y + rect.h / 2;
    setWireDrag({
      fromId: item.id,
      fromX,
      fromY,
      currX: fromX,
      currY: fromY,
      hoverTargetId: null,
      isCycleValid: true,
    });
  };

  const handleWirePortPointerMove = (e: React.PointerEvent) => {
    const current = wireDragRef.current;
    if (!current) return;
    const pt = getCanvasPoint(e.clientX, e.clientY);
    let hoverTargetId: string | null = null;
    for (const [candidateId, r] of layout.itemRects.entries()) {
      if (candidateId === current.fromId) continue;
      if (pt.x >= r.x - 6 && pt.x <= r.x + r.w + 6 && pt.y >= r.y - 4 && pt.y <= r.y + r.h + 4) {
        hoverTargetId = candidateId;
        break;
      }
    }
    const isCycleValid = hoverTargetId
      ? !wouldCreateDependencyCycle(items, hoverTargetId, current.fromId)
      : true;
    setWireDrag({
      ...current,
      currX: pt.x,
      currY: pt.y,
      hoverTargetId,
      isCycleValid,
    });
  };

  const handleWirePortPointerUp = () => {
    const current = wireDragRef.current;
    if (current && current.hoverTargetId && current.isCycleValid) {
      const target = items.find((i) => i.id === current.hoverTargetId);
      if (target) {
        const nextDeps = Array.from(new Set([...(target.dependencies || []), current.fromId]));
        onUpdateItem(target.id, { dependencies: nextDeps });
      }
    }
    setWireDrag(null);
  };

  const overflowWeeks = Math.max(0, totalWeeks - 12);

  return (
    <div
      data-testid="plan-roadmap-view"
      className="flex-1 overflow-auto bg-[#ffffff] dark:bg-[#0a0a0b]"
    >
      <div
        className="min-w-max relative"
        style={{ width: SQUAD_RAIL_PX + timelineWidth }}
      >
        {/* Sticky Sprint & Week Timeline Header */}
        <div className="sticky top-0 z-30 flex border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#141416]">
          <div
            style={{ width: SQUAD_RAIL_PX }}
            className="shrink-0 sticky left-0 z-40 bg-[#f7f7f5] dark:bg-[#141416] border-r border-[#e6e6e6] dark:border-[#2a2a2e] px-4 py-2.5 flex items-center justify-between"
          >
            <span className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-70 truncate">
              Squads · {state.quarterLabel}
            </span>
          </div>

          <div className="flex flex-col relative" style={{ width: timelineWidth }}>
            {/* Sprint Band */}
            <div className="flex border-b border-[#e6e6e6] dark:border-[#2a2a2e]">
              {state.sprints.map((sp) => (
                <div
                  key={sp.id}
                  style={{ width: (sp.endWeek - sp.startWeek) * WEEK_COL_PX }}
                  className="px-3 py-1.5 border-r border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between text-[11.5px] font-medium whitespace-nowrap overflow-hidden"
                >
                  <span className="truncate">{sp.name}</span>
                  <span className="font-mono text-[10px] uppercase opacity-60 shrink-0">{sp.monthLabel}</span>
                </div>
              ))}
              {overflowWeeks > 0 && (
                <div
                  style={{ width: overflowWeeks * WEEK_COL_PX }}
                  title="Overflow / Next Quarter"
                  className="px-2 py-1.5 text-[11px] font-medium opacity-70 truncate whitespace-nowrap"
                >
                  {overflowWeeks < 3 ? 'Next Qtr' : 'Overflow / Next Quarter'}
                </div>
              )}
            </div>

            {/* Week Columns with Real Calendar Dates */}
            <div className="flex relative">
              {Array.from({ length: totalWeeks }).map((_, wIdx) => (
                <div
                  key={wIdx}
                  style={{ width: WEEK_COL_PX }}
                  className="px-1.5 py-1 border-r border-[#e6e6e6]/70 dark:border-[#2a2a2e]/70 text-center"
                >
                  <div className="font-mono text-[10.5px] uppercase tracking-[0.04em] opacity-75 leading-tight tabular-nums">
                    {formatWeekLabel(wIdx)}
                  </div>
                  <div className="font-mono text-[9.5px] opacity-55 leading-tight tabular-nums">
                    {formatWeekCalendarDate(wIdx, state.quarterStartIso)}
                  </div>
                </div>
              ))}
              {todayOffsetWeeks !== null && (
                <div
                  data-testid="roadmap-today-badge"
                  style={{ left: todayOffsetWeeks * WEEK_COL_PX }}
                  className="absolute top-0 -translate-x-1/2 px-1.5 py-0.5 rounded-b-[4px] bg-[#dc2626] text-[#ffffff] font-mono text-[9px] uppercase tracking-[0.04em] font-semibold pointer-events-none z-10 whitespace-nowrap"
                >
                  Today
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Squad Swimlanes + Gantt Bars + Dependency SVG Overlay */}
        <div className="relative flex" style={{ height: layout.totalHeight }}>
          {/* Left Sticky Squad Rail (z-30 strictly masks horizontal scrolling bars) */}
          <div
            style={{ width: SQUAD_RAIL_PX }}
            className="shrink-0 sticky left-0 z-30 bg-[#ffffff] dark:bg-[#0a0a0b] border-r border-[#e6e6e6] dark:border-[#2a2a2e]"
          >
            {layout.lanes.map((lane) => (
              <div
                key={lane.squad.id}
                style={{ height: lane.height }}
                className="border-b border-[#e6e6e6] dark:border-[#2a2a2e] p-3 flex flex-col justify-between bg-[#ffffff] dark:bg-[#0a0a0b]"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-[4px] border border-[#000000]/15 shrink-0"
                      style={{ backgroundColor: lane.squad.color }}
                    />
                    <span className="text-[13.5px] font-semibold truncate">{lane.squad.name}</span>
                  </div>
                  <div className="font-mono text-[10.5px] opacity-60 tabular-nums">
                    {lane.rows.length} items · Cap {lane.squad.capacityPerSprint} pts/sprint
                  </div>
                </div>
                <button
                  type="button"
                  data-testid={`roadmap-quick-add-${lane.squad.id}`}
                  onClick={() => onQuickAdd(lane.squad.id, 1)}
                  className="self-start inline-flex items-center gap-1 text-[11.5px] font-medium opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <IconPlus size={12} />
                  <span>Add item</span>
                </button>
              </div>
            ))}
          </div>

          {/* Right Timeline Canvas (overflow-hidden clips bars cleanly at the left rail edge) */}
          <div
            ref={canvasRef}
            className="relative overflow-hidden z-0"
            style={{ width: timelineWidth, height: layout.totalHeight }}
          >
            {/* Background Vertical Week Gridlines */}
            <div className="absolute inset-0 flex pointer-events-none">
              {Array.from({ length: totalWeeks }).map((_, wIdx) => (
                <div
                  key={wIdx}
                  style={{ width: WEEK_COL_PX }}
                  className={`h-full border-r border-[#f1f1f1] dark:border-[#1e1e22] ${
                    wIdx % 4 >= 2 ? 'bg-[#f7f7f5]/45 dark:bg-[#141416]/45' : ''
                  }`}
                />
              ))}
            </div>

            {/* Vertical Today Line */}
            {todayOffsetWeeks !== null && (
              <div
                data-testid="roadmap-today-line"
                style={{ left: todayOffsetWeeks * WEEK_COL_PX }}
                className="absolute top-0 bottom-0 w-[1.5px] bg-[#dc2626]/75 pointer-events-none z-10"
              />
            )}

            {/* Horizontal Lane Dividers */}
            {layout.lanes.map((lane) => (
              <div
                key={lane.squad.id}
                style={{ top: lane.yTop, height: lane.height }}
                className="absolute inset-x-0 border-b border-[#e6e6e6] dark:border-[#2a2a2e] pointer-events-none"
              >
                <div className="h-[34px] px-3 flex items-center font-mono text-[10px] uppercase tracking-[0.06em] opacity-45">
                  {lane.squad.name}
                </div>
              </div>
            ))}

            {/* Live Finish-to-Start Dependency Connector SVG Layer */}
            <svg
              width={timelineWidth}
              height={layout.totalHeight}
              className="absolute inset-0 pointer-events-none z-10 overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <marker id="planArrowOk" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="#737373" />
                </marker>
                <marker id="planArrowCrit" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="#000000" />
                </marker>
                <marker id="planArrowConflict" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="#dc2626" />
                </marker>
              </defs>
              {analysis.edges.map((edge) => {
                const from = layout.itemRects.get(edge.fromId);
                const to = layout.itemRects.get(edge.toId);
                if (!from || !to) return null;
                const x1 = from.x + from.w;
                const y1 = from.y + from.h / 2;
                const x2 = to.x;
                const y2 = to.y + to.h / 2;
                const midX = x2 > x1 + 18 ? (x1 + x2) / 2 : x1 + 20;
                const d =
                  x2 > x1 + 14
                    ? `M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`
                    : `M ${x1} ${y1} L ${x1 + 14} ${y1} L ${x1 + 14} ${(y1 + y2) / 2} L ${x2 - 14} ${(y1 + y2) / 2} L ${x2 - 14} ${y2} L ${x2} ${y2}`;

                const isCrit =
                  state.showCriticalPath &&
                  analysis.criticalItemIds.has(edge.fromId) &&
                  analysis.criticalItemIds.has(edge.toId);
                const isEdgeDimmed =
                  dimNonMatching &&
                  matchedItemIds &&
                  !matchedItemIds.has(edge.fromId) &&
                  !matchedItemIds.has(edge.toId);
                const stroke = edge.isConflict ? '#dc2626' : isCrit ? '#000000' : '#a3a3a3';
                const marker = edge.isConflict
                  ? 'url(#planArrowConflict)'
                  : isCrit
                  ? 'url(#planArrowCrit)'
                  : 'url(#planArrowOk)';

                return (
                  <path
                    key={`${edge.fromId}-${edge.toId}`}
                    d={d}
                    fill="none"
                    stroke={stroke}
                    strokeOpacity={isEdgeDimmed ? 0.2 : 1}
                    strokeWidth={edge.isConflict ? 2.2 : isCrit ? 1.9 : 1.3}
                    strokeDasharray={edge.isConflict ? '5 3' : undefined}
                    markerEnd={marker}
                  />
                );
              })}
              {wireDrag && (
                <path
                  d={`M ${wireDrag.fromX} ${wireDrag.fromY} C ${(wireDrag.fromX + wireDrag.currX) / 2} ${wireDrag.fromY}, ${(wireDrag.fromX + wireDrag.currX) / 2} ${wireDrag.currY}, ${wireDrag.currX} ${wireDrag.currY}`}
                  fill="none"
                  stroke={wireDrag.isCycleValid ? '#16a34a' : '#dc2626'}
                  strokeWidth={2.2}
                  strokeDasharray="6 4"
                  markerEnd={wireDrag.isCycleValid ? 'url(#planArrowCrit)' : 'url(#planArrowConflict)'}
                />
              )}
            </svg>

            {/* Interactive Gantt Bars & Milestones */}
            {layout.lanes.flatMap((lane) =>
              lane.rows.map(({ item }) => {
                const rect = layout.itemRects.get(item.id);
                if (!rect) return null;
                const squad = squadMap.get(item.squadId);
                const isSelected = selectedItemId === item.id;
                const isConflict = analysis.conflictItemIds.has(item.id);
                const isCritical = state.showCriticalPath && analysis.criticalItemIds.has(item.id);
                const isDragging = dragPreview?.itemId === item.id;
                const isDimmed = Boolean(dimNonMatching && matchedItemIds && !matchedItemIds.has(item.id));
                const isWireTarget = wireDrag?.hoverTargetId === item.id;
                const milestoneEval =
                  item.kind === 'milestone'
                    ? evaluateMilestoneCountdown(item, state.items, state.quarterStartIso)
                    : null;

                return (
                  <div
                    key={item.id}
                    data-testid={`roadmap-bar-${item.id}`}
                    style={{
                      left: rect.x,
                      top: rect.y,
                      width: rect.w,
                      height: rect.h,
                      backgroundColor:
                        item.kind === 'milestone'
                          ? '#e4dcf7'
                          : isConflict
                          ? '#f3c9b6'
                          : squad?.color || '#c8e6cd',
                    }}
                    onPointerDown={(e) => {
                      const target = e.target as HTMLElement | null;
                      if (target && target.closest('[data-testid*="resize"]')) {
                        return;
                      }
                      handleBarPointerDown(e, item, 'move');
                    }}
                    onPointerMove={handleBarPointerMove}
                    onPointerUp={handleBarPointerUp}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (suppressNextClickRef.current) {
                        suppressNextClickRef.current = false;
                        return;
                      }
                      onSelectItem(item.id);
                    }}
                    className={`group absolute z-20 rounded-[8px] px-2.5 overflow-hidden flex items-center justify-between gap-1.5 text-[#000000] select-none cursor-grab active:cursor-grabbing transition-shadow ${
                      isWireTarget
                        ? wireDrag?.isCycleValid
                          ? 'ring-2 ring-[#16a34a] shadow-md'
                          : 'ring-2 ring-[#dc2626] shadow-md'
                        : isSelected
                        ? 'ring-2 ring-[#000000] dark:ring-[#ffffff] shadow-md'
                        : isConflict
                        ? 'border-2 border-[#dc2626]'
                        : isCritical
                        ? 'border-2 border-[#000000]'
                        : 'border border-[#000000]/18'
                    } ${isDragging ? 'opacity-90 shadow-lg' : isDimmed ? 'opacity-25' : ''}`}
                  >
                    {/* Live Duration Tooltip Pill While Dragging */}
                    {isDragging && dragPreview && dragPreview.itemId === item.id && (
                      <div
                        data-testid={`roadmap-duration-pill-${item.id}`}
                        className="absolute -top-7 left-1/2 -translate-x-1/2 z-50 bg-[#000000] text-[#ffffff] text-[10.5px] font-mono font-semibold px-2 py-0.5 rounded shadow-lg pointer-events-none whitespace-nowrap"
                      >
                        W{dragPreview.startWeek + 1} → W{dragPreview.startWeek + dragPreview.durationWeeks} · {dragPreview.durationWeeks}w
                      </div>
                    )}

                    {/* Left Edge Resize Handle (Trim Start Week) */}
                    {item.kind !== 'milestone' && (
                      <div
                        data-testid={`roadmap-bar-resize-left-${item.id}`}
                        title="Drag left edge to adjust start week"
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          handleBarPointerDown(e, item, 'resize-left');
                        }}
                        onPointerMove={handleBarPointerMove}
                        onPointerUp={handleBarPointerUp}
                        className="absolute left-0 top-0 bottom-0 w-2.5 hover:bg-[#000000]/25 cursor-ew-resize z-30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <div className="w-0.5 h-3.5 rounded-full bg-[#000000]/50" />
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
                      {item.kind === 'milestone' && (
                        <span className="text-[11px] font-bold shrink-0" aria-label="Milestone">
                          ◆
                        </span>
                      )}
                      <span className="font-mono text-[10px] opacity-75 shrink-0">{item.key}</span>
                      <span className="font-mono text-[9.5px] font-bold uppercase px-1 rounded-[3px] bg-[#000000]/8 shrink-0">
                        {item.priority.toUpperCase()}
                      </span>
                      <span className="text-[12px] font-semibold truncate">{item.title}</span>
                    </div>

                    {item.kind === 'milestone' && milestoneEval ? (
                      <div className="flex items-center gap-1.5 shrink-0 pr-2">
                        <span
                          data-testid={`roadmap-milestone-countdown-${item.id}`}
                          className={`font-mono text-[9.5px] font-semibold px-1.5 py-0.5 rounded-[4px] whitespace-nowrap tabular-nums ${
                            milestoneEval.status === 'overdue'
                              ? 'bg-[#dc2626] text-[#ffffff]'
                              : milestoneEval.status === 'soon'
                              ? 'bg-[#d97706] text-[#ffffff]'
                              : 'bg-[#000000]/10 text-[#000000]'
                          }`}
                        >
                          {milestoneEval.countdownLabel}
                        </span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {rect.w >= 165 && item.owner && (
                          <span className="text-[10.5px] opacity-75 truncate max-w-[68px]">
                            {item.owner.split(' ')[0]}
                          </span>
                        )}
                        {rect.w >= 115 && (
                          <span className="font-mono text-[10px] opacity-75 tabular-nums">{item.points}p</span>
                        )}
                        {/* Right Edge Resize Handle (Duration) */}
                        <div
                          data-testid={`roadmap-bar-resize-${item.id}`}
                          title="Drag right edge to resize duration"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            e.preventDefault();
                            handleBarPointerDown(e, item, 'resize');
                          }}
                          onPointerMove={handleBarPointerMove}
                          onPointerUp={handleBarPointerUp}
                          className="w-2.5 h-5 rounded-full bg-[#000000]/25 hover:bg-[#000000]/60 cursor-ew-resize shrink-0 flex items-center justify-center transition-colors"
                        >
                          <div className="w-0.5 h-3 rounded-full bg-[#000000]/50" />
                        </div>
                      </div>
                    )}

                    {/* Milestone Readiness Progress Bar */}
                    {milestoneEval && (
                      <div
                        title={`Milestone readiness: ${milestoneEval.readinessPct}%`}
                        className="absolute left-0 right-0 bottom-0 h-[3px] bg-[#000000]/12 pointer-events-none"
                      >
                        <div
                          className={`h-full ${
                            milestoneEval.readinessPct >= 80
                              ? 'bg-[#16a34a]'
                              : milestoneEval.status === 'overdue'
                              ? 'bg-[#dc2626]'
                              : 'bg-[#000000]'
                          }`}
                          style={{ width: `${milestoneEval.readinessPct}%` }}
                        />
                      </div>
                    )}

                    {/* Direct Canvas "Blocks" Dependency Wire Port */}
                    <button
                      type="button"
                      data-testid={`roadmap-wire-port-${item.id}`}
                      title="Drag wire to link a downstream item blocked by this work item"
                      onPointerDown={(e) => handleWirePortPointerDown(e, item)}
                      onPointerMove={handleWirePortPointerMove}
                      onPointerUp={handleWirePortPointerUp}
                      onClick={(e) => e.stopPropagation()}
                      className="w-3 h-3 rounded-full border border-[#000000] bg-[#ffffff] hover:scale-125 transition-all opacity-0 group-hover:opacity-100 focus:opacity-100 shrink-0 cursor-crosshair"
                      aria-label={`Connect dependency from ${item.key}`}
                    />
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// 2. KANBAN (WIP-LIMITED SPRINT BOARD WITH DRAG-AND-DROP)
// =============================================================================
const WIP_LIMIT_CYCLE: (number | null)[] = [null, 1, 2, 3, 4, 5, 6, 8];

function getNextWipLimit(current: number | null): number | null {
  const idx = WIP_LIMIT_CYCLE.indexOf(current);
  if (idx === -1) return 1;
  return WIP_LIMIT_CYCLE[(idx + 1) % WIP_LIMIT_CYCLE.length];
}

interface PlanKanbanViewProps {
  state: PlanState;
  items: PlanItem[];
  allBoardItems?: PlanItem[];
  analysis: PlanDependencyAnalysis;
  selectedItemId: string | null;
  matchedItemIds?: Set<string> | null;
  dimNonMatching?: boolean;
  onSelectItem: (id: string) => void;
  onUpdateItem: (id: string, patch: Partial<PlanItem>) => void;
  onUpdateWipLimit: (status: PlanStatus, limit: number | null) => void;
  onQuickAddInStatus: (status: PlanStatus) => void;
  onChangeSwimlane?: (group: PlanSwimlaneGroup) => void;
}

export function PlanKanbanView({
  state,
  items,
  allBoardItems,
  analysis,
  selectedItemId,
  matchedItemIds,
  dimNonMatching = false,
  onSelectItem,
  onUpdateItem,
  onUpdateWipLimit,
  onQuickAddInStatus,
  onChangeSwimlane,
}: PlanKanbanViewProps) {
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dropHoverKey, setDropHoverKey] = useState<string | null>(null);
  const [dragOverCardId, setDragOverCardId] = useState<string | null>(null);
  const [localSwimlane, setLocalSwimlane] = useState<PlanSwimlaneGroup>(state.kanbanSwimlane || 'none');

  const swimlane: PlanSwimlaneGroup = state.kanbanSwimlane ?? localSwimlane;
  const handleSwimlaneChange = (next: PlanSwimlaneGroup) => {
    setLocalSwimlane(next);
    onChangeSwimlane?.(next);
  };

  const squadMap = useMemo(
    () => new Map(state.squads.map((s) => [s.id, s])),
    [state.squads]
  );

  // Active items displayed in Kanban (excludes triage)
  const activeItems = useMemo(() => items.filter((i) => i.status !== 'triage'), [items]);
  // Full unmasked active items used for true global WIP cap validation
  const globalActiveItems = useMemo(
    () => (allBoardItems || items).filter((i) => i.status !== 'triage'),
    [allBoardItems, items]
  );
  // Items counted toward column summary metrics (if dimNonMatching is on, count matched items!)
  const countedItems = useMemo(() => {
    if (dimNonMatching && matchedItemIds) {
      return activeItems.filter((i) => matchedItemIds.has(i.id));
    }
    return activeItems;
  }, [activeItems, dimNonMatching, matchedItemIds]);

  const insights = useMemo(() => computeSprintInsights(state), [state]);

  const swimlaneGroups = useMemo(() => {
    if (swimlane === 'none') {
      return [{ id: 'all', label: 'All Work', items: activeItems }];
    }
    if (swimlane === 'squad') {
      return state.squads.map((sq) => ({
        id: sq.id,
        label: sq.name,
        color: sq.color,
        items: activeItems.filter((i) => i.squadId === sq.id),
      }));
    }
    if (swimlane === 'priority') {
      return (['p0', 'p1', 'p2', 'p3'] as PlanPriority[]).map((p) => ({
        id: p,
        label: PLAN_PRIORITY_LABELS[p],
        items: activeItems.filter((i) => i.priority === p),
      }));
    }
    if (swimlane === 'epic') {
      const epics = globalActiveItems.filter((i) => i.kind === 'epic');
      const epicIdSet = new Set(epics.map((e) => e.id));
      const groups = epics.map((epic) => ({
        id: epic.id,
        label: `${epic.key} · ${epic.title}`,
        color: squadMap.get(epic.squadId)?.color,
        items: activeItems.filter(
          (i) => i.id === epic.id || i.parentEpicId === epic.id
        ),
      }));
      const orphanItems = activeItems.filter(
        (i) => !epicIdSet.has(i.id) && (!i.parentEpicId || !epicIdSet.has(i.parentEpicId))
      );
      if (orphanItems.length > 0 || groups.length === 0) {
        groups.push({
          id: 'no_epic',
          label: 'Standalone / Unassigned Epic',
          color: undefined,
          items: orphanItems,
        });
      }
      return groups;
    }
    return (['epic', 'task', 'milestone'] as const).map((k) => ({
      id: k,
      label: k === 'epic' ? 'Epics' : k === 'milestone' ? 'Milestones' : 'Tasks',
      items: activeItems.filter((i) => i.kind === k),
    }));
  }, [activeItems, globalActiveItems, squadMap, state.squads, swimlane]);

  const activeSprintVel =
    insights.velocity.find((v) => v.sprintId === insights.activeSprint.id) || insights.velocity[0];
  const currentSprintCapacity =
    activeSprintVel?.capacity || state.squads.reduce((s, sq) => s + sq.capacityPerSprint, 0) || 1;
  const capacityPct = Math.round((insights.committedPoints / Math.max(1, currentSprintCapacity)) * 100);

  return (
    <div
      data-testid="plan-kanban-view"
      className="flex-1 overflow-auto bg-[#f7f7f5] dark:bg-[#0a0a0b] p-4 sm:p-5 space-y-4"
    >
      {/* Kanban Swimlane Grouping Bar + Sprint Capacity Meter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-0.5 rounded-[9px] bg-[#ffffff] dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e]">
          <span className="px-2 font-mono text-[10px] uppercase opacity-60 whitespace-nowrap">Swimlanes</span>
          {(
            [
              ['none', 'Flat Board'],
              ['squad', 'By Squad'],
              ['epic', 'By Epic'],
              ['priority', 'By Priority'],
              ['kind', 'By Type'],
            ] as [PlanSwimlaneGroup, string][]
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              data-testid={`kanban-swimlane-${mode}`}
              onClick={() => handleSwimlaneChange(mode)}
              className={`px-2.5 py-1 rounded-[7px] text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                swimlane === mode
                  ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                  : 'text-[#5c5c5c] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div
            data-testid="kanban-capacity-meter"
            className="inline-flex items-center gap-2 rounded-[8px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] px-2.5 py-1 text-[11px] font-mono tabular-nums whitespace-nowrap"
          >
            <span className="opacity-65 uppercase">{insights.activeSprint.name} Load:</span>
            <span
              className={
                capacityPct > 100
                  ? 'text-[#dc2626] font-bold'
                  : capacityPct >= 85
                  ? 'text-[#d97706] font-bold'
                  : 'font-semibold'
              }
            >
              {insights.committedPoints} / {currentSprintCapacity} pts ({capacityPct}%)
            </span>
          </div>
          <span className="font-mono text-[11px] opacity-65 tabular-nums whitespace-nowrap">
            {countedItems.length} matched across 5 columns
          </span>
        </div>
      </div>

      {/* Unified Column Header Strip when Swimlanes are active so WIP alerts never falsely fire per row */}
      {swimlane !== 'none' && (
        <div
          data-testid="kanban-swimlane-col-headers"
          className="grid grid-cols-5 gap-2.5 sm:gap-3 w-full min-w-[960px] xl:min-w-0 max-w-full"
        >
          {PLAN_STATUS_ORDER.map((status) => {
            const globalColCount = globalActiveItems.filter((i) => i.status === status).length;
            const colItems = activeItems.filter((i) => i.status === status);
            const matchedColItems = countedItems.filter((i) => i.status === status);
            const matchedPts = matchedColItems.reduce((s, i) => s + i.points, 0);
            const wipLimit = state.wipLimits[status] ?? null;
            const wipExceeded = wipLimit !== null && globalColCount > wipLimit;

            return (
              <div
                key={status}
                className={`rounded-[12px] border bg-[#ffffff] dark:bg-[#141416] px-3 py-2.5 space-y-1.5 ${
                  wipExceeded ? 'border-[#d97706]' : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <h3 className="text-[13px] font-semibold whitespace-nowrap">
                      {PLAN_STATUS_LABELS[status]}
                    </h3>
                    <span
                      className={`font-mono text-[11px] tabular-nums whitespace-nowrap shrink-0 ${
                        wipExceeded ? 'text-[#b45309] dark:text-[#fbbf24] font-bold' : 'opacity-65'
                      }`}
                    >
                      {matchedColItems.length}
                      {dimNonMatching && matchedItemIds && matchedColItems.length !== colItems.length
                        ? `/${colItems.length}`
                        : wipLimit !== null
                        ? `/${wipLimit}`
                        : ''} · {matchedPts}p
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      data-testid={`kanban-wip-${status}`}
                      title="Cycle WIP limit"
                      onClick={() => onUpdateWipLimit(status, getNextWipLimit(wipLimit))}
                      className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded-[5px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] opacity-75 hover:opacity-100 cursor-pointer whitespace-nowrap"
                    >
                      {wipLimit === null ? 'No WIP' : `WIP ${wipLimit}`}
                    </button>
                    <button
                      type="button"
                      data-testid={`kanban-add-${status}`}
                      aria-label={`Add item to ${PLAN_STATUS_LABELS[status]}`}
                      onClick={() => onQuickAddInStatus(status)}
                      className="w-6 h-6 rounded-full hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <IconPlus size={13} />
                    </button>
                  </div>
                </div>
                {wipExceeded && (
                  <div className="rounded-[7px] bg-[#fef3c7] dark:bg-[#451a03]/60 border border-[#f59e0b]/40 text-[#92400e] dark:text-[#fcd34d] px-2 py-1 font-mono text-[10px] uppercase tracking-[0.04em] whitespace-nowrap">
                    WIP cap exceeded ({globalColCount} / {wipLimit})
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {swimlaneGroups.map((lane) => (
        <div key={lane.id} className="space-y-2.5">
          {swimlane !== 'none' && (
            <div className="flex items-center gap-2 px-1 pt-1">
              {'color' in lane && lane.color && (
                <span
                  className="w-2.5 h-2.5 rounded-[3px] border border-[#000000]/15 shrink-0"
                  style={{ backgroundColor: lane.color }}
                />
              )}
              <h2 className="text-[12.5px] font-semibold uppercase tracking-[0.04em]">
                {lane.label}
              </h2>
              <span className="font-mono text-[11px] opacity-60 tabular-nums">({lane.items.length})</span>
            </div>
          )}

          <div className="grid grid-cols-5 gap-2.5 sm:gap-3 w-full min-w-[960px] xl:min-w-0 max-w-full items-start">
            {PLAN_STATUS_ORDER.map((status) => {
              const colItems = lane.items.filter((i) => i.status === status);
              const matchedColItems =
                dimNonMatching && matchedItemIds
                  ? colItems.filter((i) => matchedItemIds.has(i.id))
                  : colItems;
              const colPoints = matchedColItems.reduce((s, i) => s + i.points, 0);
              const globalColCount = globalActiveItems.filter((i) => i.status === status).length;
              const wipLimit = state.wipLimits[status] ?? null;
              const wipExceeded = wipLimit !== null && globalColCount > wipLimit;
              const hoverKey = `${lane.id}:${status}`;

              return (
                <section
                  key={status}
                  data-testid={swimlane === 'none' ? `kanban-col-${status}` : `kanban-col-${lane.id}-${status}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    if (dropHoverKey !== hoverKey) setDropHoverKey(hoverKey);
                  }}
                  onDragLeave={() => {
                    if (dropHoverKey === hoverKey) setDropHoverKey(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = e.dataTransfer.getData('text/plain') || draggedItemId;
                    if (id) onUpdateItem(id, { status });
                    setDraggedItemId(null);
                    setDropHoverKey(null);
                    setDragOverCardId(null);
                  }}
                  className={`rounded-[16px] border bg-[#ffffff] dark:bg-[#141416] p-2.5 sm:p-3 flex flex-col gap-2.5 transition-colors ${
                    swimlane === 'none' ? 'min-h-[460px]' : 'min-h-[140px]'
                  } ${
                    dropHoverKey === hoverKey
                      ? 'border-[#000000] dark:border-[#ffffff]'
                      : swimlane === 'none' && wipExceeded
                      ? 'border-[#d97706]'
                      : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
                  }`}
                >
                  {swimlane === 'none' ? (
                    <>
                      {/* Flat Board Column Header + Live WIP Cap Control */}
                      <div className="flex items-center justify-between gap-1.5 pb-2 border-b border-[#f1f1f1] dark:border-[#2a2a2e]">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <h3 className="text-[13px] font-semibold whitespace-nowrap">
                            {PLAN_STATUS_LABELS[status]}
                          </h3>
                          <span
                            className={`font-mono text-[11px] tabular-nums whitespace-nowrap shrink-0 ${
                              wipExceeded ? 'text-[#b45309] dark:text-[#fbbf24] font-bold' : 'opacity-65'
                            }`}
                          >
                            {matchedColItems.length}
                            {dimNonMatching && matchedItemIds && matchedColItems.length !== colItems.length
                              ? `/${colItems.length}`
                              : wipLimit !== null
                              ? `/${wipLimit}`
                              : ''} · {colPoints}p
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            data-testid={`kanban-wip-${status}`}
                            title="Cycle WIP limit"
                            onClick={() => onUpdateWipLimit(status, getNextWipLimit(wipLimit))}
                            className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded-[5px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] opacity-75 hover:opacity-100 cursor-pointer whitespace-nowrap"
                          >
                            {wipLimit === null ? 'No WIP' : `WIP ${wipLimit}`}
                          </button>
                          <button
                            type="button"
                            data-testid={`kanban-add-${status}`}
                            aria-label={`Add item to ${PLAN_STATUS_LABELS[status]}`}
                            onClick={() => onQuickAddInStatus(status)}
                            className="w-6 h-6 rounded-full hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer shrink-0"
                          >
                            <IconPlus size={13} />
                          </button>
                        </div>
                      </div>

                      {wipExceeded && (
                        <div
                          data-testid={`kanban-wip-warning-${status}`}
                          className="rounded-[8px] bg-[#fef3c7] dark:bg-[#451a03]/60 border border-[#f59e0b]/40 text-[#92400e] dark:text-[#fcd34d] px-2.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.04em]"
                        >
                          WIP cap exceeded ({globalColCount} / {wipLimit})
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex items-center justify-between text-[10.5px] font-mono opacity-60 tabular-nums px-0.5">
                      <span>{PLAN_STATUS_LABELS[status]}</span>
                      <span>
                        {matchedColItems.length} · {colPoints}p
                      </span>
                    </div>
                  )}

                  {/* Cards */}
                  <div className="space-y-2.5 flex-1">
                    {colItems.map((item) => {
                      const squad = squadMap.get(item.squadId);
                      const isSelected = selectedItemId === item.id;
                      const isConflict = analysis.conflictItemIds.has(item.id);
                      const statusIdx = PLAN_STATUS_ORDER.indexOf(status);
                      const isDimmed = Boolean(dimNonMatching && matchedItemIds && !matchedItemIds.has(item.id));
                      const milestoneEval =
                        item.kind === 'milestone'
                          ? evaluateMilestoneCountdown(item, state.items, state.quarterStartIso)
                          : null;

                      return (
                        <article
                          key={item.id}
                          draggable
                          data-testid={`kanban-card-${item.id}`}
                          onDragStart={(e) => {
                            setDraggedItemId(item.id);
                            e.dataTransfer.setData('text/plain', item.id);
                          }}
                          onDragEnd={() => {
                            setDraggedItemId(null);
                            setDropHoverKey(null);
                            setDragOverCardId(null);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            if (draggedItemId && draggedItemId !== item.id && dragOverCardId !== item.id) {
                              setDragOverCardId(item.id);
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverCardId === item.id) setDragOverCardId(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            const id = e.dataTransfer.getData('text/plain') || draggedItemId;
                            if (id) onUpdateItem(id, { status });
                            setDraggedItemId(null);
                            setDropHoverKey(null);
                            setDragOverCardId(null);
                          }}
                          onClick={() => onSelectItem(item.id)}
                          className={`rounded-[12px] border p-3 sm:p-3.5 space-y-2 bg-[#ffffff] dark:bg-[#1b1b1f] cursor-pointer transition-all ${
                            isSelected
                              ? 'border-[#000000] dark:border-[#ffffff] ring-1 ring-[#000000] dark:ring-[#ffffff]'
                              : isConflict
                              ? 'border-[#dc2626]'
                              : 'border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000]/45 dark:hover:border-[#ffffff]/45'
                          } ${isDimmed ? 'opacity-25' : ''} ${
                            dragOverCardId === item.id ? 'border-t-2 border-t-[#000000] dark:border-t-[#ffffff]' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5 flex-wrap">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-[4px] bg-[#000000]/6 dark:bg-[#ffffff]/10 shrink-0">
                                {item.key}
                              </span>
                              <span
                                className={`font-mono text-[9px] font-bold uppercase px-1.5 py-0.5 rounded-[4px] shrink-0 ${
                                  item.priority === 'p0'
                                    ? 'bg-[#dc2626]/12 text-[#dc2626] dark:bg-[#dc2626]/25 dark:text-[#fca5a5]'
                                    : item.priority === 'p1'
                                    ? 'bg-[#d97706]/12 text-[#d97706] dark:bg-[#d97706]/25 dark:text-[#fcd34d]'
                                    : 'bg-[#000000]/6 text-[#5c5c5c] dark:bg-[#ffffff]/10 dark:text-[#a1a1aa]'
                                }`}
                              >
                                {item.priority.toUpperCase()}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {milestoneEval && (
                                <span
                                  data-testid={`kanban-milestone-countdown-${item.id}`}
                                  className={`font-mono text-[9.5px] font-semibold px-1.5 py-0.5 rounded-[4px] whitespace-nowrap tabular-nums ${
                                    milestoneEval.status === 'overdue'
                                      ? 'bg-[#dc2626] text-[#ffffff]'
                                      : milestoneEval.status === 'soon'
                                      ? 'bg-[#d97706] text-[#ffffff]'
                                      : 'bg-[#f7f7f5] dark:bg-[#2a2a2e]'
                                  }`}
                                >
                                  {milestoneEval.countdownLabel}
                                </span>
                              )}
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-[#000000]/15 shrink-0"
                                style={{ backgroundColor: squad?.color || '#c8e6cd' }}
                                title={squad?.name}
                              />
                            </div>
                          </div>

                          <div
                            className="text-[13px] font-semibold leading-snug line-clamp-2 break-words"
                            title={item.title}
                          >
                            {item.kind === 'milestone' ? `◆ ${item.title}` : item.title}
                          </div>

                          {milestoneEval && (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between font-mono text-[10px] opacity-70 tabular-nums">
                                <span>Target {milestoneEval.targetDateIso}</span>
                                <span>{milestoneEval.readinessPct}% ready</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-[#f1f1f1] dark:bg-[#2a2a2e] overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    milestoneEval.readinessPct >= 80
                                      ? 'bg-[#16a34a]'
                                      : milestoneEval.status === 'overdue'
                                      ? 'bg-[#dc2626]'
                                      : 'bg-[#000000] dark:bg-[#ffffff]'
                                  }`}
                                  style={{ width: `${milestoneEval.readinessPct}%` }}
                                />
                              </div>
                            </div>
                          )}

                          <div className="flex items-center justify-between text-[11.5px] opacity-75">
                            <span className="truncate">{item.owner}</span>
                            <span className="font-mono text-[11px] tabular-nums shrink-0">
                              {item.points} pts · {formatWeekLabel(item.startWeek)}
                            </span>
                          </div>

                          {isConflict && (
                            <div className="font-mono text-[10px] uppercase text-[#dc2626]">
                              Schedule conflict on blocker
                            </div>
                          )}

                          {(computeSubtaskProgress(item).total > 0 || computeTotalCustomerArr(item) > 0) && (
                            <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono tabular-nums">
                              {computeSubtaskProgress(item).total > 0 ? (
                                <span className="opacity-70">
                                  ✓ {computeSubtaskProgress(item).done}/{computeSubtaskProgress(item).total} tasks
                                </span>
                              ) : (
                                <span />
                              )}
                              {computeTotalCustomerArr(item) > 0 && (
                                <span className="text-[#16a34a] dark:text-emerald-400 font-semibold">
                                  {formatUsdCompact(computeTotalCustomerArr(item))} ARR
                                </span>
                              )}
                            </div>
                          )}

                          <div className="pt-2 border-t border-[#f1f1f1] dark:border-[#2a2a2e] flex items-center justify-between gap-1 text-[11px]">
                            <span className="opacity-60 truncate">{squad?.name}</span>
                            <div className="inline-flex items-center gap-1 shrink-0">
                              {statusIdx > 0 && (
                                <button
                                  type="button"
                                  title={`Move to ${PLAN_STATUS_LABELS[PLAN_STATUS_ORDER[statusIdx - 1]]}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onUpdateItem(item.id, { status: PLAN_STATUS_ORDER[statusIdx - 1] });
                                  }}
                                  className="px-1.5 py-0.5 rounded-[5px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#2a2a2e] cursor-pointer"
                                >
                                  ←
                                </button>
                              )}
                              {statusIdx < PLAN_STATUS_ORDER.length - 1 && (
                                <button
                                  type="button"
                                  data-testid={`kanban-advance-${item.id}`}
                                  title={`Advance to ${PLAN_STATUS_LABELS[PLAN_STATUS_ORDER[statusIdx + 1]]}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onUpdateItem(item.id, { status: PLAN_STATUS_ORDER[statusIdx + 1] });
                                  }}
                                  className="px-1.5 py-0.5 rounded-[5px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:bg-[#f7f7f5] dark:hover:bg-[#2a2a2e] cursor-pointer"
                                >
                                  →
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// =============================================================================
// 3. PI / CROSS-TEAM DEPENDENCY GRID & CAPACITY MATRIX
// =============================================================================
interface PlanDependencyGridViewProps {
  state: PlanState;
  items: PlanItem[];
  analysis: PlanDependencyAnalysis;
  selectedItemId: string | null;
  onSelectItem: (id: string) => void;
  onAutoResolve: () => void;
}

export function PlanDependencyGridView({
  state,
  items,
  analysis,
  selectedItemId,
  onSelectItem,
  onAutoResolve,
}: PlanDependencyGridViewProps) {
  const cells = useMemo(
    () => computeSquadSprintLoad(items, state.squads, state.sprints),
    [items, state.squads, state.sprints]
  );
  const cellLookup = useMemo(() => {
    const map = new Map<string, (typeof cells)[number]>();
    for (const c of cells) map.set(`${c.squadId}:${c.sprintId}`, c);
    return map;
  }, [cells]);
  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const squadMap = useMemo(() => new Map(state.squads.map((s) => [s.id, s])), [state.squads]);

  return (
    <div
      data-testid="plan-dependencies-view"
      className="flex-1 overflow-auto bg-[#ffffff] dark:bg-[#0a0a0b] p-5 space-y-6"
    >
      {/* Squad × Sprint PI Matrix */}
      <div className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left">
          <thead>
            <tr className="bg-[#f7f7f5] dark:bg-[#141416] border-b border-[#e6e6e6] dark:border-[#2a2a2e]">
              <th className="p-3.5 w-[190px] font-mono text-[11px] uppercase tracking-[0.06em] opacity-70">
                Squad / Capacity
              </th>
              {state.sprints.map((sp) => (
                <th
                  key={sp.id}
                  className="p-3.5 border-l border-[#e6e6e6] dark:border-[#2a2a2e]"
                >
                  <div className="text-[13px] font-semibold">{sp.name}</div>
                  <div className="font-mono text-[10.5px] uppercase opacity-60">
                    {sp.monthLabel} · W{sp.startWeek + 1}–W{sp.endWeek}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {state.squads.map((sq) => (
              <tr
                key={sq.id}
                className="border-b last:border-b-0 border-[#e6e6e6] dark:border-[#2a2a2e] align-top"
              >
                <td className="p-3.5 bg-[#ffffff] dark:bg-[#0a0a0b]">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-[4px] border border-[#000000]/15 shrink-0"
                      style={{ backgroundColor: sq.color }}
                    />
                    <span className="text-[13.5px] font-semibold">{sq.name}</span>
                  </div>
                  <div className="font-mono text-[11px] opacity-60 mt-1">
                    Target {sq.capacityPerSprint} pts / sprint
                  </div>
                </td>
                {state.sprints.map((sp) => {
                  const cell = cellLookup.get(`${sq.id}:${sp.id}`);
                  const allocated = cell?.allocatedPoints || 0;
                  const overloaded = Boolean(cell?.overloaded);

                  return (
                    <td
                      key={sp.id}
                      className={`p-3 border-l border-[#e6e6e6] dark:border-[#2a2a2e] space-y-2 ${
                        overloaded ? 'bg-[#f3c9b6]/25' : ''
                      }`}
                    >
                      {/* Capacity Load Bar */}
                      <div className="flex items-center justify-between font-mono text-[10.5px] tabular-nums">
                        <span className={overloaded ? 'text-[#dc2626] font-bold' : 'opacity-65'}>
                          {allocated}/{sq.capacityPerSprint} pts
                        </span>
                        {overloaded && (
                          <span className="text-[#dc2626] uppercase">Over</span>
                        )}
                      </div>
                      <div className="h-1.5 rounded-full bg-[#f1f1f1] dark:bg-[#26262b] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            overloaded ? 'bg-[#dc2626]' : 'bg-[#000000] dark:bg-[#ffffff]'
                          }`}
                          style={{
                            width: `${Math.min(100, Math.round((allocated / Math.max(1, sq.capacityPerSprint)) * 100))}%`,
                          }}
                        />
                      </div>

                      <div className="space-y-1.5 pt-1">
                        {(cell?.items || []).map((item) => {
                          const isConflict = analysis.conflictItemIds.has(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => onSelectItem(item.id)}
                              style={{
                                backgroundColor: isConflict ? '#f3c9b6' : sq.color,
                              }}
                              className={`w-full text-left rounded-[8px] px-2.5 py-2 text-[#000000] text-[12px] cursor-pointer border ${
                                selectedItemId === item.id
                                  ? 'border-[#000000] ring-1 ring-[#000000]'
                                  : isConflict
                                  ? 'border-[#dc2626]'
                                  : 'border-[#000000]/12'
                              }`}
                            >
                              <div className="font-mono text-[10px] opacity-70">
                                {item.key} · {item.points}p
                              </div>
                              <div className="font-semibold leading-snug line-clamp-2 mt-0.5">
                                {item.title}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Cross-Team Dependency Ledger */}
      <div className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#ffffff] dark:bg-[#141416] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[16px] font-semibold">
              Finish-to-Start Dependency Ledger ({analysis.edges.length})
            </h3>
            <p className="text-[13px] font-light opacity-75">
              Cross-squad handoffs and critical-path blockers evaluated live across all sprints.
            </p>
          </div>
          {analysis.conflictEdges.length > 0 && (
            <button
              type="button"
              data-testid="grid-auto-resolve-btn"
              onClick={onAutoResolve}
              className="h-9 px-4 rounded-[50px] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] text-[12.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <IconCheck size={14} />
              <span>Auto-Resolve {analysis.conflictEdges.length} Conflicts</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {analysis.edges.map((edge) => {
            const from = itemMap.get(edge.fromId);
            const to = itemMap.get(edge.toId);
            if (!from || !to) return null;
            return (
              <div
                key={`${edge.fromId}-${edge.toId}`}
                className={`rounded-[12px] border p-3.5 flex items-center justify-between gap-3 text-[12.5px] ${
                  edge.isConflict
                    ? 'border-[#dc2626] bg-[#f3c9b6]/25'
                    : 'border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#1b1b1f]'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onSelectItem(from.id)}
                      className="font-semibold underline underline-offset-2 cursor-pointer"
                    >
                      {from.key} {from.title}
                    </button>
                    <IconArrowRight size={12} className="opacity-65 shrink-0" />
                    <button
                      type="button"
                      onClick={() => onSelectItem(to.id)}
                      className="font-semibold underline underline-offset-2 cursor-pointer"
                    >
                      {to.key} {to.title}
                    </button>
                  </div>
                  <div className="font-mono text-[10.5px] uppercase opacity-70">
                    {squadMap.get(from.squadId)?.name} → {squadMap.get(to.squadId)?.name}
                    {edge.isCrossSquad ? ' · Cross-Squad' : ' · Same Squad'}
                  </div>
                </div>
                <span
                  className={`font-mono text-[10.5px] uppercase shrink-0 ${
                    edge.isConflict ? 'text-[#dc2626] font-bold' : 'opacity-70'
                  }`}
                >
                  {edge.isConflict ? `Overlap ${edge.overlapWeeks}w` : 'Healthy'}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// =============================================================================
// 4. STRUCTURED DATA TABLE (INLINE EDITABLE + SORT + ROLL-UP SUMMARY)
// =============================================================================
interface PlanTableViewProps {
  state: PlanState;
  items: PlanItem[];
  analysis: PlanDependencyAnalysis;
  selectedItemId: string | null;
  onSelectItem: (id: string) => void;
  onUpdateItem: (id: string, patch: Partial<PlanItem>) => void;
  onBulkUpdateItems?: (ids: string[], patch: Partial<PlanItem>) => void;
  onBulkDeleteItems?: (ids: string[]) => void;
  onPromoteToDeck?: () => void;
}

type TableSortField = 'key' | 'title' | 'squadId' | 'status' | 'priority' | 'startWeek' | 'points' | 'rice';

export function PlanTableView({
  state,
  items,
  analysis,
  selectedItemId,
  onSelectItem,
  onUpdateItem,
  onBulkUpdateItems,
  onBulkDeleteItems,
  onPromoteToDeck,
}: PlanTableViewProps) {
  const [sortField, setSortField] = useState<TableSortField>('startWeek');
  const [sortAsc, setSortAsc] = useState(true);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(() => new Set());
  const [editingTitleId, setEditingTitleId] = useState<string | null>(null);
  const [editingTitleDraft, setEditingTitleDraft] = useState('');
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [expandedSubtaskIds, setExpandedSubtaskIds] = useState<Set<string>>(() => new Set());

  const toggleSubtaskExpand = (id: string) => {
    setExpandedSubtaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const activeItems = useMemo(() => items.filter((i) => i.status !== 'triage'), [items]);

  const sorted = useMemo(() => {
    const arr = [...activeItems];
    arr.sort((a, b) => {
      if (sortField === 'rice') {
        const cmp = computeRiceScore(a) - computeRiceScore(b);
        return sortAsc ? cmp : -cmp;
      }
      const av = a[sortField];
      const bv = b[sortField];
      const cmp =
        typeof av === 'number' && typeof bv === 'number'
          ? av - bv
          : String(av).localeCompare(String(bv));
      return sortAsc ? cmp : -cmp;
    });
    return arr;
  }, [activeItems, sortField, sortAsc]);

  const toggleSort = (field: TableSortField) => {
    if (sortField === field) {
      setSortAsc((v) => !v);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const selectedArray = useMemo(
    () => sorted.filter((i) => checkedIds.has(i.id)).map((i) => i.id),
    [checkedIds, sorted]
  );
  const allChecked = sorted.length > 0 && selectedArray.length === sorted.length;

  const toggleCheckAll = () => {
    if (allChecked) setCheckedIds(new Set());
    else setCheckedIds(new Set(sorted.map((i) => i.id)));
  };

  const toggleCheckOne = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const applyBulkPatch = (patch: Partial<PlanItem>) => {
    if (selectedArray.length === 0) return;
    if (onBulkUpdateItems) {
      onBulkUpdateItems(selectedArray, patch);
    } else {
      selectedArray.forEach((id) => onUpdateItem(id, patch));
    }
    setCheckedIds(new Set());
  };

  const totalPoints = sorted.reduce((s, i) => s + i.points, 0);
  const shippedPoints = sorted
    .filter((i) => i.status === 'shipped')
    .reduce((s, i) => s + i.points, 0);
  const totalArr = sorted.reduce((s, i) => s + computeTotalCustomerArr(i), 0);
  const pct = totalPoints > 0 ? Math.round((shippedPoints / totalPoints) * 100) : 0;

  return (
    <div
      data-testid="plan-table-view"
      className="flex-1 overflow-auto bg-[#ffffff] dark:bg-[#0a0a0b] p-5 space-y-3"
    >
      {/* Bulk Multi-Edit Bar */}
      {selectedArray.length > 0 && (
        <div
          data-testid="table-bulk-toolbar"
          className="rounded-[12px] border border-[#000000] dark:border-[#ffffff] bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[12px]"
        >
          <span className="font-semibold tabular-nums">
            {selectedArray.length} item{selectedArray.length === 1 ? '' : 's'} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Bulk set status"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) applyBulkPatch({ status: e.target.value as PlanStatus });
                e.target.value = '';
              }}
              className="rounded-[6px] bg-[#ffffff] text-[#000000] px-2 py-1 text-[11.5px] font-medium"
            >
              <option value="">Set Status…</option>
              {PLAN_STATUS_ORDER.map((st) => (
                <option key={st} value={st}>
                  {PLAN_STATUS_LABELS[st]}
                </option>
              ))}
            </select>
            <select
              aria-label="Bulk set priority"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) applyBulkPatch({ priority: e.target.value as PlanPriority });
                e.target.value = '';
              }}
              className="rounded-[6px] bg-[#ffffff] text-[#000000] px-2 py-1 text-[11.5px] font-medium"
            >
              <option value="">Set Priority…</option>
              {(['p0', 'p1', 'p2', 'p3'] as PlanPriority[]).map((p) => (
                <option key={p} value={p}>
                  {PLAN_PRIORITY_LABELS[p]}
                </option>
              ))}
            </select>
            <select
              aria-label="Bulk set squad"
              defaultValue=""
              onChange={(e) => {
                if (e.target.value) applyBulkPatch({ squadId: e.target.value });
                e.target.value = '';
              }}
              className="rounded-[6px] bg-[#ffffff] text-[#000000] px-2 py-1 text-[11.5px] font-medium"
            >
              <option value="">Move Squad…</option>
              {state.squads.map((sq) => (
                <option key={sq.id} value={sq.id}>
                  {sq.name}
                </option>
              ))}
            </select>
            {onPromoteToDeck && (
              <button
                type="button"
                data-testid="table-promote-deck-btn"
                onClick={onPromoteToDeck}
                className="px-2.5 py-1 rounded-[6px] bg-[#ffffff] text-[#000000] dark:bg-[#000000] dark:text-[#ffffff] text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <IconSpark size={12} />
                <span>Promote to Deck</span>
              </button>
            )}
            {onBulkDeleteItems && (
              <button
                type="button"
                onClick={() => {
                  onBulkDeleteItems(selectedArray);
                  setCheckedIds(new Set());
                }}
                className="px-2.5 py-1 rounded-[6px] bg-[#dc2626] text-[#ffffff] text-[11.5px] font-semibold cursor-pointer"
              >
                Delete
              </button>
            )}
            <button
              type="button"
              onClick={() => setCheckedIds(new Set())}
              className="text-[11.5px] underline opacity-80 hover:opacity-100 cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <div className="rounded-[16px] border border-[#e6e6e6] dark:border-[#2a2a2e] overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left text-[12.5px]">
          <thead>
            <tr className="bg-[#f7f7f5] dark:bg-[#141416] border-b border-[#e6e6e6] dark:border-[#2a2a2e] font-mono text-[11px] uppercase tracking-[0.05em]">
              <th className="px-2.5 py-2.5 w-9">
                <input
                  type="checkbox"
                  aria-label="Select all rows"
                  checked={allChecked}
                  onChange={toggleCheckAll}
                  className="accent-black dark:accent-white cursor-pointer"
                />
              </th>
              {(
                [
                  ['key', 'Key'],
                  ['title', 'Work Item'],
                  ['squadId', 'Squad'],
                  ['status', 'Status'],
                  ['priority', 'Priority'],
                  ['startWeek', 'Schedule'],
                  ['points', 'Pts'],
                  ['rice', 'RICE'],
                ] as [TableSortField, string][]
              ).map(([field, label]) => (
                <th key={field} className="px-2.5 py-2.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort(field)}
                    className="inline-flex items-center gap-1 hover:opacity-70 cursor-pointer uppercase"
                  >
                    <span>{label}</span>
                    {sortField === field && <span>{sortAsc ? '↑' : '↓'}</span>}
                  </button>
                </th>
              ))}
              <th className="px-2.5 py-2.5 whitespace-nowrap">ARR</th>
              <th className="px-2.5 py-2.5 whitespace-nowrap">Owner</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f1f1f1] dark:divide-[#2a2a2e]">
            {sorted.map((item) => {
              const isConflict = analysis.conflictItemIds.has(item.id);
              const isSelected = selectedItemId === item.id;
              const isChecked = checkedIds.has(item.id);
              const subProg = computeSubtaskProgress(item);
              const arr = computeTotalCustomerArr(item);
              return (
                <React.Fragment key={item.id}>
                  <tr
                    key={item.id}
                    data-testid={`table-row-${item.id}`}
                  onClick={() => onSelectItem(item.id)}
                  className={`transition-colors cursor-pointer ${
                    isSelected || isChecked
                      ? 'bg-[#f7f7f5] dark:bg-[#1b1b1f]'
                      : 'hover:bg-[#f7f7f5]/60 dark:hover:bg-[#141416]'
                  }`}
                >
                  <td className="px-2.5 py-2" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      aria-label={`Select ${item.key}`}
                      data-testid={`table-check-${item.id}`}
                      checked={isChecked}
                      onChange={() => toggleCheckOne(item.id)}
                      className="accent-black dark:accent-white cursor-pointer"
                    />
                  </td>
                  <td className="px-2.5 py-2 font-mono text-[11.5px] whitespace-nowrap">
                    {item.key}
                    {isConflict && (
                      <span className="ml-1.5 text-[#dc2626] font-bold" title="Schedule conflict">
                        !
                      </span>
                    )}
                  </td>
                  <td
                    data-testid={`table-title-${item.id}`}
                    className="px-2.5 py-2 font-medium max-w-[260px]"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (editingTitleId !== item.id) {
                        setEditingTitleId(item.id);
                        setEditingTitleDraft(item.title);
                      }
                    }}
                  >
                    {editingTitleId === item.id ? (
                      <input
                        autoFocus
                        data-testid={`table-title-input-${item.id}`}
                        value={editingTitleDraft}
                        onChange={(e) => setEditingTitleDraft(e.target.value)}
                        onBlur={() => {
                          const trimmed = editingTitleDraft.trim();
                          if (trimmed && trimmed !== item.title) {
                            onUpdateItem(item.id, { title: trimmed });
                          }
                          setEditingTitleId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            const trimmed = editingTitleDraft.trim();
                            if (trimmed && trimmed !== item.title) {
                              onUpdateItem(item.id, { title: trimmed });
                            }
                            setEditingTitleId(null);
                          } else if (e.key === 'Escape') {
                            setEditingTitleId(null);
                          }
                        }}
                        className="w-full bg-[#ffffff] dark:bg-[#1b1b1f] border border-[#000000] dark:border-[#ffffff] rounded-[4px] px-2 py-1 text-[12px] font-medium outline-none"
                      />
                    ) : (
                      <div className="flex items-center gap-1.5 min-w-0">
                        {subProg.total > 0 && (
                          <button
                            type="button"
                            aria-label={`Toggle subtasks for ${item.key}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSubtaskExpand(item.id);
                            }}
                            className="text-[10px] text-[#5c5c5c] dark:text-[#a1a1aa] hover:text-black dark:hover:text-white shrink-0 cursor-pointer"
                          >
                            {expandedSubtaskIds.has(item.id) ? '▼' : '▶'}
                          </button>
                        )}
                        <span className="truncate hover:underline" title="Click to edit title">
                          {item.kind === 'milestone' ? `◆ ${item.title}` : item.title}
                        </span>
                      </div>
                    )}
                    {item.kind === 'milestone' && (() => {
                      const cd = evaluateMilestoneCountdown(item, state.items, state.quarterStartIso);
                      return (
                        <div className="font-mono text-[10px] opacity-75 tabular-nums">
                          {cd.countdownLabel} · {cd.readinessPct}% ready
                        </div>
                      );
                    })()}
                    {subProg.total > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleSubtaskExpand(item.id);
                        }}
                        className="font-mono text-[10px] opacity-60 hover:opacity-100 tabular-nums cursor-pointer"
                      >
                        ✓ {subProg.done}/{subProg.total} subtasks {expandedSubtaskIds.has(item.id) ? '▾' : '▸'}
                      </button>
                    )}
                  </td>
                  <td className="px-2.5 py-2" onClick={(e) => e.stopPropagation()}>
                    <select
                      aria-label={`Squad for ${item.key}`}
                      value={item.squadId}
                      onChange={(e) => onUpdateItem(item.id, { squadId: e.target.value })}
                      className="bg-transparent border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-[6px] px-2 py-1 text-[12px]"
                    >
                      {state.squads.map((sq) => (
                        <option key={sq.id} value={sq.id} className="text-[#000000]">
                          {sq.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2.5 py-2" onClick={(e) => e.stopPropagation()}>
                    <select
                      aria-label={`Status for ${item.key}`}
                      data-testid={`table-status-${item.id}`}
                      value={item.status}
                      onChange={(e) =>
                        onUpdateItem(item.id, { status: e.target.value as PlanStatus })
                      }
                      className="bg-transparent border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-[6px] px-2 py-1 text-[12px]"
                    >
                      {PLAN_STATUS_ORDER.map((st) => (
                        <option key={st} value={st} className="text-[#000000]">
                          {PLAN_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-2.5 py-2" onClick={(e) => e.stopPropagation()}>
                    <select
                      aria-label={`Priority for ${item.key}`}
                      value={item.priority}
                      onChange={(e) =>
                        onUpdateItem(item.id, { priority: e.target.value as PlanPriority })
                      }
                      className="bg-transparent border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-[6px] px-2 py-1 text-[12px]"
                    >
                      {(['p0', 'p1', 'p2', 'p3'] as PlanPriority[]).map((p) => (
                        <option key={p} value={p} className="text-[#000000]">
                          {PLAN_PRIORITY_LABELS[p]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td
                    className="px-2.5 py-2 font-mono text-[11.5px] whitespace-nowrap cursor-pointer hover:bg-[#000000]/5 dark:hover:bg-[#ffffff]/5 rounded"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingScheduleId(editingScheduleId === item.id ? null : item.id);
                    }}
                    title="Click to edit schedule"
                  >
                    {editingScheduleId === item.id ? (
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <span className="text-[10px] opacity-60">W</span>
                        <input
                          type="number"
                          min={1}
                          max={24}
                          value={item.startWeek + 1}
                          onChange={(e) =>
                            onUpdateItem(item.id, {
                              startWeek: Math.max(0, (parseInt(e.target.value || '1', 10) || 1) - 1),
                            })
                          }
                          className="w-10 bg-[#ffffff] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e] rounded px-1 py-0.5 text-[11px]"
                        />
                        <span className="text-[10px] opacity-60">Dur</span>
                        <input
                          type="number"
                          min={1}
                          max={16}
                          value={item.durationWeeks}
                          onChange={(e) =>
                            onUpdateItem(item.id, {
                              durationWeeks: Math.max(1, parseInt(e.target.value || '1', 10) || 1),
                            })
                          }
                          className="w-10 bg-[#ffffff] dark:bg-[#1b1b1f] border border-[#e6e6e6] dark:border-[#2a2a2e] rounded px-1 py-0.5 text-[11px]"
                        />
                      </div>
                    ) : (
                      <span>{formatWeekLabel(item.startWeek)} ({item.durationWeeks}w)</span>
                    )}
                  </td>
                  <td className="px-2.5 py-2" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      aria-label={`Points for ${item.key}`}
                      value={item.points}
                      onChange={(e) =>
                        onUpdateItem(item.id, {
                          points: Math.max(0, parseInt(e.target.value || '0', 10) || 0),
                        })
                      }
                      className="w-14 bg-transparent border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-[6px] px-2 py-1 font-mono text-[12px] tabular-nums"
                    />
                  </td>
                  <td className="px-2.5 py-2 font-mono text-[11.5px] font-semibold tabular-nums">
                    {computeRiceScore(item)}
                  </td>
                  <td className="px-2.5 py-2 font-mono text-[11.5px] text-[#16a34a] dark:text-emerald-400 tabular-nums whitespace-nowrap">
                    {arr > 0 ? formatUsdCompact(arr) : '—'}
                  </td>
                  <td className="px-2.5 py-2" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="text"
                      aria-label={`Owner for ${item.key}`}
                      value={item.owner}
                      onChange={(e) => onUpdateItem(item.id, { owner: e.target.value })}
                      className="w-24 bg-transparent border border-[#e6e6e6] dark:border-[#2a2a2e] rounded-[6px] px-2 py-1 text-[12px]"
                    />
                  </td>
                </tr>
                {expandedSubtaskIds.has(item.id) && (item.subtasks || []).length > 0 && (
                  <tr key={`${item.id}-subtasks-row`} className="bg-[#f7f7f5]/50 dark:bg-[#18181b]/50">
                    <td />
                    <td />
                    <td colSpan={9} className="px-3 py-2 space-y-1.5">
                      <div className="text-[10.5px] font-mono uppercase tracking-[0.05em] opacity-60">
                        Sub-tasks ({subProg.done}/{subProg.total} completed)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                        {(item.subtasks || []).map((st) => (
                          <label
                            key={st.id}
                            onClick={(e) => e.stopPropagation()}
                            className="flex items-center gap-2 p-1.5 rounded-[6px] bg-[#ffffff] dark:bg-[#1f1f23] border border-[#e6e6e6] dark:border-[#2a2a2e] text-[11.5px] cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={st.done}
                              onChange={() => {
                                const updated = (item.subtasks || []).map((s) =>
                                  s.id === st.id ? { ...s, done: !s.done } : s
                                );
                                onUpdateItem(item.id, { subtasks: updated });
                              }}
                              className="accent-black dark:accent-white shrink-0"
                            />
                            <span className={st.done ? 'line-through opacity-50 truncate' : 'truncate'}>
                              {st.title}
                            </span>
                          </label>
                        ))}
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
          <tfoot>
            <tr className="bg-[#f7f7f5] dark:bg-[#141416] border-t border-[#e6e6e6] dark:border-[#2a2a2e] font-mono text-[11.5px]">
              <td colSpan={4} className="px-3.5 py-3 font-semibold">
                Roll-Up Summary · {sorted.length} work items
              </td>
              <td colSpan={3} className="px-3.5 py-3">
                {pct}% points shipped · {analysis.conflictEdges.length} active conflicts
              </td>
              <td colSpan={2} className="px-3.5 py-3 font-semibold tabular-nums">
                {totalPoints} total pts
              </td>
              <td colSpan={2} className="px-3.5 py-3 font-semibold text-[#16a34a] dark:text-emerald-400 tabular-nums">
                {formatUsdCompact(totalArr)} ARR
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

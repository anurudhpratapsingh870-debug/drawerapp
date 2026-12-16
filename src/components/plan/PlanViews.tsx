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
  computeSquadSprintLoad,
  computeSubtaskProgress,
  computeTotalCustomerArr,
  formatUsdCompact,
  formatWeekLabel,
} from '../../utils/planEngine';
import { IconArrowRight, IconCheck, IconPlus } from '../icons/VelumIcons';

// =============================================================================
// 1. ROADMAP (INTERACTIVE GANTT TIMELINE + LIVE DEPENDENCY ARROWS)
// =============================================================================
interface PlanRoadmapViewProps {
  state: PlanState;
  items: PlanItem[];
  analysis: PlanDependencyAnalysis;
  selectedItemId: string | null;
  onSelectItem: (id: string) => void;
  onUpdateItem: (id: string, patch: Partial<PlanItem>) => void;
  onQuickAdd: (squadId: string, startWeek: number) => void;
}

const WEEK_COL_PX = 88;
const SQUAD_RAIL_PX = 200;
const ROW_H_PX = 44;
const LANE_HEADER_PX = 34;

export function PlanRoadmapView({
  state,
  items,
  analysis,
  selectedItemId,
  onSelectItem,
  onUpdateItem,
  onQuickAdd,
}: PlanRoadmapViewProps) {
  const totalWeeks = Math.max(
    state.totalWeeks,
    items.reduce((m, i) => Math.max(m, i.startWeek + i.durationWeeks + 1), 12)
  );
  const timelineWidth = totalWeeks * WEEK_COL_PX;

  const dragStateRef = useRef<{
    itemId: string;
    mode: 'move' | 'resize';
    startX: number;
    origStart: number;
    origDuration: number;
  } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const squadMap = useMemo(() => {
    const map = new Map<string, PlanSquad>();
    for (const s of state.squads) map.set(s.id, s);
    return map;
  }, [state.squads]);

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
        const y = cursorY + LANE_HEADER_PX + idx * ROW_H_PX + 6;
        const x = item.startWeek * WEEK_COL_PX + 4;
        const w =
          item.kind === 'milestone'
            ? Math.max(WEEK_COL_PX + 12, 100)
            : Math.max(WEEK_COL_PX - 8, item.durationWeeks * WEEK_COL_PX - 8);
        itemRects.set(item.id, { x, y, w, h: ROW_H_PX - 12 });
        return { item, y };
      });
      const height = Math.max(LANE_HEADER_PX + ROW_H_PX + 10, LANE_HEADER_PX + rows.length * ROW_H_PX + 14);
      lanes.push({ squad, yTop: cursorY, height, rows });
      cursorY += height;
    }

    return { lanes, itemRects, totalHeight: Math.max(320, cursorY) };
  }, [state.squads, items]);

  const handleBarPointerDown = (
    e: React.PointerEvent,
    item: PlanItem,
    mode: 'move' | 'resize'
  ) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragStateRef.current = {
      itemId: item.id,
      mode,
      startX: e.clientX,
      origStart: item.startWeek,
      origDuration: item.durationWeeks,
    };
    setDraggingId(item.id);
    onSelectItem(item.id);
  };

  const handleBarPointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    const deltaWeeks = Math.round((e.clientX - drag.startX) / WEEK_COL_PX);
    if (drag.mode === 'move') {
      const nextStart = Math.max(0, Math.min(totalWeeks - 1, drag.origStart + deltaWeeks));
      onUpdateItem(drag.itemId, { startWeek: nextStart });
    } else {
      const nextDuration = Math.max(1, Math.min(12, drag.origDuration + deltaWeeks));
      onUpdateItem(drag.itemId, { durationWeeks: nextDuration });
    }
  };

  const handleBarPointerUp = () => {
    dragStateRef.current = null;
    setDraggingId(null);
  };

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
        <div className="sticky top-0 z-20 flex border-b border-[#e6e6e6] dark:border-[#2a2a2e] bg-[#f7f7f5] dark:bg-[#141416]">
          <div
            style={{ width: SQUAD_RAIL_PX }}
            className="shrink-0 sticky left-0 z-30 bg-[#f7f7f5] dark:bg-[#141416] border-r border-[#e6e6e6] dark:border-[#2a2a2e] px-4 py-2.5 flex items-center justify-between"
          >
            <span className="font-mono text-[11px] uppercase tracking-[0.06em] opacity-70">
              Squads · {state.quarterLabel}
            </span>
          </div>

          <div className="flex flex-col" style={{ width: timelineWidth }}>
            {/* Sprint Band */}
            <div className="flex border-b border-[#e6e6e6] dark:border-[#2a2a2e]">
              {state.sprints.map((sp) => (
                <div
                  key={sp.id}
                  style={{ width: (sp.endWeek - sp.startWeek) * WEEK_COL_PX }}
                  className="px-3 py-1.5 border-r border-[#e6e6e6] dark:border-[#2a2a2e] flex items-center justify-between text-[11.5px] font-medium"
                >
                  <span>{sp.name}</span>
                  <span className="font-mono text-[10px] uppercase opacity-60">{sp.monthLabel}</span>
                </div>
              ))}
              {totalWeeks > 12 && (
                <div
                  style={{ width: (totalWeeks - 12) * WEEK_COL_PX }}
                  className="px-3 py-1.5 text-[11.5px] font-medium opacity-70"
                >
                  Overflow / Next Quarter
                </div>
              )}
            </div>

            {/* Week Columns */}
            <div className="flex">
              {Array.from({ length: totalWeeks }).map((_, wIdx) => (
                <div
                  key={wIdx}
                  style={{ width: WEEK_COL_PX }}
                  className="px-2 py-1 border-r border-[#e6e6e6]/70 dark:border-[#2a2a2e]/70 font-mono text-[10.5px] uppercase tracking-[0.04em] opacity-65 text-center"
                >
                  {formatWeekLabel(wIdx)}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Squad Swimlanes + Gantt Bars + Dependency SVG Overlay */}
        <div className="relative flex" style={{ height: layout.totalHeight }}>
          {/* Left Sticky Squad Rail */}
          <div
            style={{ width: SQUAD_RAIL_PX }}
            className="shrink-0 sticky left-0 z-10 bg-[#ffffff] dark:bg-[#0a0a0b] border-r border-[#e6e6e6] dark:border-[#2a2a2e]"
          >
            {layout.lanes.map((lane) => (
              <div
                key={lane.squad.id}
                style={{ height: lane.height }}
                className="border-b border-[#e6e6e6] dark:border-[#2a2a2e] p-3 flex flex-col justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-[4px] border border-[#000000]/15 shrink-0"
                      style={{ backgroundColor: lane.squad.color }}
                    />
                    <span className="text-[13.5px] font-semibold truncate">{lane.squad.name}</span>
                  </div>
                  <div className="font-mono text-[10.5px] opacity-60">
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

          {/* Right Timeline Canvas */}
          <div className="relative" style={{ width: timelineWidth, height: layout.totalHeight }}>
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
                    strokeWidth={edge.isConflict ? 2.2 : isCrit ? 1.9 : 1.3}
                    strokeDasharray={edge.isConflict ? '5 3' : undefined}
                    markerEnd={marker}
                  />
                );
              })}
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
                    onPointerDown={(e) => handleBarPointerDown(e, item, 'move')}
                    onPointerMove={handleBarPointerMove}
                    onPointerUp={handleBarPointerUp}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectItem(item.id);
                    }}
                    className={`absolute z-20 rounded-[8px] px-2.5 overflow-hidden flex items-center justify-between gap-1.5 text-[#000000] select-none cursor-grab active:cursor-grabbing transition-shadow ${
                      isSelected
                        ? 'ring-2 ring-[#000000] dark:ring-[#ffffff] shadow-md'
                        : isConflict
                        ? 'border-2 border-[#dc2626]'
                        : isCritical
                        ? 'border-2 border-[#000000]'
                        : 'border border-[#000000]/18'
                    } ${draggingId === item.id ? 'opacity-90 z-30' : ''}`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
                      {item.kind === 'milestone' && (
                        <span className="text-[11px] font-bold shrink-0" aria-label="Milestone">
                          ◆
                        </span>
                      )}
                      <span className="font-mono text-[10px] opacity-75 shrink-0">{item.key}</span>
                      {item.kind !== 'milestone' && (
                        <span className="text-[12px] font-semibold truncate">{item.title}</span>
                      )}
                    </div>

                    {item.kind !== 'milestone' && (
                      <div className="flex items-center gap-1.5 shrink-0">
                        {rect.w >= 120 && (
                          <span className="font-mono text-[10px] opacity-75">{item.points}p</span>
                        )}
                        <div
                          title="Drag to resize duration"
                          onPointerDown={(e) => handleBarPointerDown(e, item, 'resize')}
                          className="w-2 h-5 rounded-full bg-[#000000]/20 hover:bg-[#000000]/55 cursor-ew-resize"
                        />
                      </div>
                    )}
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
interface PlanKanbanViewProps {
  state: PlanState;
  items: PlanItem[];
  analysis: PlanDependencyAnalysis;
  selectedItemId: string | null;
  onSelectItem: (id: string) => void;
  onUpdateItem: (id: string, patch: Partial<PlanItem>) => void;
  onUpdateWipLimit: (status: PlanStatus, limit: number | null) => void;
  onQuickAddInStatus: (status: PlanStatus) => void;
  onChangeSwimlane?: (group: PlanSwimlaneGroup) => void;
}

export function PlanKanbanView({
  state,
  items,
  analysis,
  selectedItemId,
  onSelectItem,
  onUpdateItem,
  onUpdateWipLimit,
  onQuickAddInStatus,
  onChangeSwimlane,
}: PlanKanbanViewProps) {
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dropHoverStatus, setDropHoverStatus] = useState<PlanStatus | null>(null);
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

  const activeItems = useMemo(() => items.filter((i) => i.status !== 'triage'), [items]);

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
    return (['epic', 'task', 'milestone'] as const).map((k) => ({
      id: k,
      label: k === 'epic' ? 'Epics' : k === 'milestone' ? 'Milestones' : 'Tasks',
      items: activeItems.filter((i) => i.kind === k),
    }));
  }, [activeItems, state.squads, swimlane]);

  return (
    <div
      data-testid="plan-kanban-view"
      className="flex-1 overflow-auto bg-[#f7f7f5] dark:bg-[#0a0a0b] p-4 sm:p-5 space-y-4"
    >
      {/* Kanban Swimlane Grouping Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-0.5 rounded-[9px] bg-[#ffffff] dark:bg-[#141416] border border-[#e6e6e6] dark:border-[#2a2a2e]">
          <span className="px-2 font-mono text-[10px] uppercase opacity-60">Swimlanes</span>
          {(
            [
              ['none', 'Flat Board'],
              ['squad', 'By Squad'],
              ['priority', 'By Priority'],
              ['kind', 'By Type'],
            ] as [PlanSwimlaneGroup, string][]
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              data-testid={`kanban-swimlane-${mode}`}
              onClick={() => handleSwimlaneChange(mode)}
              className={`px-2.5 py-1 rounded-[7px] text-[11.5px] font-medium transition-colors cursor-pointer ${
                swimlane === mode
                  ? 'bg-[#000000] text-[#ffffff] dark:bg-[#ffffff] dark:text-[#000000]'
                  : 'text-[#5c5c5c] dark:text-[#a1a1aa] hover:text-[#000000] dark:hover:text-[#ffffff]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="font-mono text-[11px] opacity-65 tabular-nums">
          {activeItems.length} active cards across 5 workflow columns
        </span>
      </div>

      {swimlaneGroups.map((lane) => (
        <div key={lane.id} className="space-y-2.5">
          {swimlane !== 'none' && (
            <div className="flex items-center gap-2 px-1">
              {'color' in lane && lane.color && (
                <span
                  className="w-2.5 h-2.5 rounded-[3px] border border-[#000000]/15"
                  style={{ backgroundColor: lane.color }}
                />
              )}
              <h2 className="text-[12.5px] font-semibold uppercase tracking-[0.04em]">
                {lane.label}
              </h2>
              <span className="font-mono text-[11px] opacity-60">({lane.items.length})</span>
            </div>
          )}

          <div className="grid grid-cols-5 gap-4 min-w-[1160px] items-start">
            {PLAN_STATUS_ORDER.map((status) => {
              const colItems = lane.items.filter((i) => i.status === status);
              const totalColCount = activeItems.filter((i) => i.status === status).length;
              const colPoints = colItems.reduce((s, i) => s + i.points, 0);
              const wipLimit = state.wipLimits[status] ?? null;
              const wipExceeded = wipLimit !== null && totalColCount > wipLimit;

          return (
            <section
              key={status}
              data-testid={`kanban-col-${status}`}
              onDragOver={(e) => {
                e.preventDefault();
                if (dropHoverStatus !== status) setDropHoverStatus(status);
              }}
              onDragLeave={() => {
                if (dropHoverStatus === status) setDropHoverStatus(null);
              }}
              onDrop={(e) => {
                e.preventDefault();
                const id = e.dataTransfer.getData('text/plain') || draggedItemId;
                if (id) onUpdateItem(id, { status });
                setDraggedItemId(null);
                setDropHoverStatus(null);
              }}
              className={`rounded-[16px] border bg-[#ffffff] dark:bg-[#141416] p-3.5 flex flex-col gap-3 min-h-[460px] transition-colors ${
                dropHoverStatus === status
                  ? 'border-[#000000] dark:border-[#ffffff]'
                  : wipExceeded
                  ? 'border-[#dc2626]'
                  : 'border-[#e6e6e6] dark:border-[#2a2a2e]'
              }`}
            >
              {/* Column Header + Live WIP Cap Control */}
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#f1f1f1] dark:border-[#2a2a2e]">
                <div className="flex items-center gap-2 min-w-0">
                  <h3 className="text-[13.5px] font-semibold truncate">
                    {PLAN_STATUS_LABELS[status]}
                  </h3>
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      wipExceeded ? 'text-[#dc2626] font-bold' : 'opacity-65'
                    }`}
                  >
                    {colItems.length}
                    {wipLimit !== null ? `/${wipLimit}` : ''} · {colPoints}p
                  </span>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    title="Cycle WIP limit"
                    onClick={() => {
                      const next = wipLimit === null ? 3 : wipLimit >= 6 ? null : wipLimit + 1;
                      onUpdateWipLimit(status, next);
                    }}
                    className="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded-[5px] border border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000] dark:hover:border-[#ffffff] opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    {wipLimit === null ? 'No WIP' : `WIP ${wipLimit}`}
                  </button>
                  <button
                    type="button"
                    data-testid={`kanban-add-${status}`}
                    aria-label={`Add item to ${PLAN_STATUS_LABELS[status]}`}
                    onClick={() => onQuickAddInStatus(status)}
                    className="w-6 h-6 rounded-full hover:bg-[#f7f7f5] dark:hover:bg-[#1f1f23] flex items-center justify-center cursor-pointer"
                  >
                    <IconPlus size={13} />
                  </button>
                </div>
              </div>

              {wipExceeded && (
                <div className="rounded-[8px] bg-[#f3c9b6] text-[#000000] px-2.5 py-1.5 font-mono text-[10.5px] uppercase tracking-[0.04em]">
                  WIP cap exceeded ({colItems.length} / {wipLimit})
                </div>
              )}

              {/* Cards */}
              <div className="space-y-2.5 flex-1">
                {colItems.map((item) => {
                  const squad = squadMap.get(item.squadId);
                  const isSelected = selectedItemId === item.id;
                  const isConflict = analysis.conflictItemIds.has(item.id);
                  const statusIdx = PLAN_STATUS_ORDER.indexOf(status);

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
                        setDropHoverStatus(null);
                      }}
                      onClick={() => onSelectItem(item.id)}
                      className={`rounded-[12px] border p-3.5 space-y-2.5 bg-[#ffffff] dark:bg-[#1b1b1f] cursor-pointer transition-colors ${
                        isSelected
                          ? 'border-[#000000] dark:border-[#ffffff] ring-1 ring-[#000000] dark:ring-[#ffffff]'
                          : isConflict
                          ? 'border-[#dc2626]'
                          : 'border-[#e6e6e6] dark:border-[#2a2a2e] hover:border-[#000000]/45 dark:hover:border-[#ffffff]/45'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10.5px] uppercase opacity-65">
                          {item.key} · {item.priority.toUpperCase()}
                        </span>
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-[#000000]/15 shrink-0"
                          style={{ backgroundColor: squad?.color || '#c8e6cd' }}
                          title={squad?.name}
                        />
                      </div>

                      <div className="text-[13.5px] font-semibold leading-snug">
                        {item.kind === 'milestone' ? `◆ ${item.title}` : item.title}
                      </div>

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
}: PlanTableViewProps) {
  const [sortField, setSortField] = useState<TableSortField>('startWeek');
  const [sortAsc, setSortAsc] = useState(true);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(() => new Set());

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
                    className="px-2.5 py-2 font-medium max-w-[210px]"
                  >
                    <div className="truncate hover:underline">
                      {item.kind === 'milestone' ? `◆ ${item.title}` : item.title}
                    </div>
                    {subProg.total > 0 && (
                      <div className="font-mono text-[10px] opacity-60">
                        ✓ {subProg.done}/{subProg.total} subtasks
                      </div>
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
                  <td className="px-2.5 py-2 font-mono text-[11.5px] whitespace-nowrap">
                    {formatWeekLabel(item.startWeek)} ({item.durationWeeks}w)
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

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  PLAN_PRIORITY_LABELS,
  PLAN_STATUS_LABELS,
  PLAN_STATUS_ORDER,
  PlanDependencyAnalysis,
  PlanHoliday,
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
  getWeekStartDate,
  wouldCreateDependencyCycle,
} from '../../utils/planEngine';
import {
  clearPlanBaseline,
  computeBaselineSlip,
  computeGanttAvatarStack,
  computeSquadSprintHeatmap,
  computeVirtualWindow,
  getHolidayWeeksMap,
  lockPlanBaseline,
  resolveSquadIdAtY,
} from '../../utils/planRoadmapEnhancements';
import { IconArrowRight, IconCheck, IconPlus, IconSpark } from '../icons/VelumIcons';
import { CalqueCheckbox } from '../ui/VelumPrimitives';
import { Select } from '../ui';
import { playTactileSound } from '../../utils/tactileSound';
import { useIsDarkTheme } from '../../hooks/useIsDarkTheme';
import { resolveAdaptiveSurface } from '../../utils/adaptiveCardColor';

function formatSprintMonthLabel(
  startWeek: number,
  endWeek: number,
  quarterStartIso?: string,
  fallback?: string
): string {
  try {
    const startDt = getWeekStartDate(startWeek, quarterStartIso);
    const endDt = getWeekStartDate(Math.max(startWeek, endWeek - 1), quarterStartIso);
    const m1 = startDt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    const m2 = endDt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
    return m1 === m2 ? m1 : `${m1}–${m2}`;
  } catch {
    return fallback || '';
  }
}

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
  onUpdateState?: (next: PlanState) => void;
  onQuickAdd: (squadId: string, startWeek: number) => void;
}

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
  onUpdateState,
  onQuickAdd,
}: PlanRoadmapViewProps) {
  const isDark = useIsDarkTheme();
  const [weekColPx, setWeekColPx] = useState<number>(72);
  const [showBaseline, setShowBaseline] = useState<boolean>(true);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(true);
  const [holidaysOpen, setHolidaysOpen] = useState<boolean>(false);
  const [holidayLabel, setHolidayLabel] = useState<string>('');
  const [holidayStartWeek, setHolidayStartWeek] = useState<number>(4);
  const [holidayDuration, setHolidayDuration] = useState<number>(1);
  const [holidayKind, setHolidayKind] = useState<PlanHoliday['kind']>('holiday');
  const [scrollTop, setScrollTop] = useState<number>(0);
  const [viewportH, setViewportH] = useState<number>(720);
  const [squadRailPx, setSquadRailPx] = useState<number>(() =>
    typeof window !== 'undefined' && window.innerWidth < 640 ? 148 : SQUAD_RAIL_PX
  );
  useEffect(() => {
    const onResize = () => {
      setSquadRailPx(window.innerWidth < 640 ? 148 : SQUAD_RAIL_PX);
      if (scrollContainerRef.current) {
        setViewportH(scrollContainerRef.current.clientHeight || 720);
      }
    };
    window.addEventListener('resize', onResize);
    onResize();
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const totalWeeks = Math.max(
    state.totalWeeks,
    items.reduce((m, i) => Math.max(m, i.startWeek + i.durationWeeks + 1), 12)
  );
  const timelineWidth = totalWeeks * weekColPx;
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const dragStateRef = useRef<{
    itemId: string;
    mode: 'move' | 'resize' | 'resize-left';
    startX: number;
    startY: number;
    origStart: number;
    origDuration: number;
    origSquadId: string;
    didMove: boolean;
  } | null>(null);
  const suppressNextClickRef = useRef(false);
  const [dragPreview, setDragPreview] = useState<{
    itemId: string;
    startWeek: number;
    durationWeeks: number;
    targetSquadId: string;
  } | null>(null);

  const hasBaseline = Boolean(state.baselineLockedAtIso);
  const holidays = state.holidays || [];
  const holidayWeeksMap = useMemo(
    () => getHolidayWeeksMap(holidays, totalWeeks),
    [holidays, totalWeeks]
  );
  const heatmapBySquad = useMemo(
    () => computeSquadSprintHeatmap(state.squads, state.sprints, items),
    [state.squads, state.sprints, items]
  );

  const handleLockBaseline = () => {
    if (!onUpdateState) return;
    playTactileSound('tick');
    setShowBaseline(true);
    onUpdateState(lockPlanBaseline(state));
  };

  const handleClearBaseline = () => {
    if (!onUpdateState) return;
    playTactileSound('tick');
    onUpdateState(clearPlanBaseline(state));
  };

  const handleAddHoliday = () => {
    if (!onUpdateState) return;
    const label = holidayLabel.trim() || (holidayKind === 'freeze' ? 'Code Freeze' : holidayKind === 'ooo' ? 'Team OOO' : 'Holiday');
    const nextHoliday: PlanHoliday = {
      id: `hol-${Date.now()}`,
      label,
      startWeek: Math.max(0, Math.min(totalWeeks - 1, holidayStartWeek)),
      endWeek: Math.min(totalWeeks, Math.max(1, holidayStartWeek + holidayDuration)),
      kind: holidayKind,
    };
    playTactileSound('tick');
    onUpdateState({ ...state, holidays: [...holidays, nextHoliday] });
    setHolidayLabel('');
  };

  const handleRemoveHoliday = (id: string) => {
    if (!onUpdateState) return;
    onUpdateState({ ...state, holidays: holidays.filter((h) => h.id !== id) });
  };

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
  const [hoveredItemId, setHoveredItemId] = useState<string | null>(null);

  const squadMap = useMemo(() => {
    const map = new Map<string, PlanSquad>();
    for (const s of state.squads) map.set(s.id, s);
    return map;
  }, [state.squads]);

  // Compute vertical Today indicator relative to quarterStartIso
  const todayOffsetWeeks = useMemo(() => {
    const baseMs = state.quarterStartIso
      ? Date.parse(`${state.quarterStartIso}T00:00:00Z`)
      : NaN;
    if (Number.isNaN(baseMs)) return null;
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
        const x = effectiveStart * weekColPx + 4;
        const w =
          item.kind === 'milestone'
            ? Math.max(220, effectiveDur * weekColPx - 8)
            : Math.max(weekColPx - 8, effectiveDur * weekColPx - 8);
        itemRects.set(item.id, { x, y, w, h: ROW_H_PX - 12 });
        return { item, y };
      });
      const minLaneH = showHeatmap ? 116 : LANE_HEADER_PX + ROW_H_PX + 10;
      const height = Math.max(minLaneH, LANE_HEADER_PX + rows.length * ROW_H_PX + (showHeatmap ? 22 : 14));
      lanes.push({ squad, yTop: cursorY, height, rows });
      cursorY += height;
    }

    return { lanes, itemRects, totalHeight: Math.max(320, cursorY) };
  }, [state.squads, items, dragPreview, weekColPx, showHeatmap]);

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
      startY: e.clientY,
      origStart: item.startWeek,
      origDuration: item.durationWeeks,
      origSquadId: item.squadId,
      didMove: false,
    };
    suppressNextClickRef.current = false;
  };

  const handleBarPointerMove = (e: React.PointerEvent) => {
    const drag = dragStateRef.current;
    if (!drag) return;
    if (Math.abs(e.clientX - drag.startX) > 3 || Math.abs(e.clientY - drag.startY) > 6) {
      drag.didMove = true;
      suppressNextClickRef.current = true;
    }
    if (!drag.didMove) return;
    const deltaWeeks = Math.round((e.clientX - drag.startX) / weekColPx);
    if (drag.mode === 'move') {
      const nextStart = Math.max(0, Math.min(totalWeeks - 1, drag.origStart + deltaWeeks));
      const canvasRect = canvasRef.current?.getBoundingClientRect();
      const pointerY = canvasRect ? e.clientY - canvasRect.top : 0;
      const targetSquadId =
        (canvasRect ? resolveSquadIdAtY(layout.lanes, pointerY) : null) || drag.origSquadId;
      setDragPreview({
        itemId: drag.itemId,
        startWeek: nextStart,
        durationWeeks: drag.origDuration,
        targetSquadId,
      });
    } else if (drag.mode === 'resize') {
      const nextDuration = Math.max(1, Math.min(16, drag.origDuration + deltaWeeks));
      setDragPreview({
        itemId: drag.itemId,
        startWeek: drag.origStart,
        durationWeeks: nextDuration,
        targetSquadId: drag.origSquadId,
      });
    } else if (drag.mode === 'resize-left') {
      const origEnd = drag.origStart + drag.origDuration;
      const nextStart = Math.max(0, Math.min(origEnd - 1, drag.origStart + deltaWeeks));
      const nextDuration = Math.max(1, origEnd - nextStart);
      setDragPreview({
        itemId: drag.itemId,
        startWeek: nextStart,
        durationWeeks: nextDuration,
        targetSquadId: drag.origSquadId,
      });
    }
  };

  const handleBarPointerUp = () => {
    const drag = dragStateRef.current;
    if (drag && drag.didMove && dragPreview && dragPreview.itemId === drag.itemId) {
      if (drag.mode === 'move') {
        const patch: Partial<PlanItem> = {};
        if (dragPreview.startWeek !== drag.origStart) patch.startWeek = dragPreview.startWeek;
        if (dragPreview.targetSquadId && dragPreview.targetSquadId !== drag.origSquadId) {
          patch.squadId = dragPreview.targetSquadId;
        }
        if (Object.keys(patch).length > 0) {
          onUpdateItem(drag.itemId, patch);
        }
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

  const totalActiveBars = useMemo(
    () => layout.lanes.reduce((sum, l) => sum + l.rows.length, 0),
    [layout.lanes]
  );
  const useGanttVirtual = totalActiveBars > 60;

  return (
    <div
      ref={scrollContainerRef}
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
      data-testid="plan-roadmap-view"
      className="flex-1 overflow-auto bg-[var(--velum-canvas-bg)] text-[var(--velum-ink)]"
    >
      {/* Slim Gantt Depth Controls Bar (Baseline Slip, Squad Heatmap, Holidays / OOO) */}
      <div className="sticky left-0 top-0 z-40 h-9 px-3 bg-[var(--velum-surface)] border-b border-[var(--velum-border)] flex items-center justify-between gap-2 text-[11.5px]">
        <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto">
          {onUpdateState && (
            <button
              type="button"
              data-testid="roadmap-baseline-btn"
              onClick={handleLockBaseline}
              className="h-6 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] font-medium whitespace-nowrap cursor-pointer transition-colors"
              title="Snapshot current schedule as baseline to highlight slip"
            >
              {hasBaseline ? 'Update baseline' : 'Lock baseline'}
            </button>
          )}
          {hasBaseline && (
            <>
              <button
                type="button"
                data-testid="roadmap-baseline-toggle"
                onClick={() => setShowBaseline((v) => !v)}
                className={`h-6 px-2 rounded-[6px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                  showBaseline
                    ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                    : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                {showBaseline ? 'Slip bars on' : 'Slip bars off'}
              </button>
              {onUpdateState && (
                <button
                  type="button"
                  data-testid="roadmap-baseline-clear-btn"
                  onClick={handleClearBaseline}
                  className="h-6 px-1.5 rounded-[6px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] whitespace-nowrap cursor-pointer transition-colors"
                >
                  Clear
                </button>
              )}
            </>
          )}
          <span className="w-px h-3.5 bg-[var(--velum-border)] mx-0.5 shrink-0" />
          <button
            type="button"
            data-testid="roadmap-heatmap-btn"
            onClick={() => setShowHeatmap((v) => !v)}
            className={`h-6 px-2 rounded-[6px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
              showHeatmap
                ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
            }`}
          >
            Heatmap
          </button>
          {onUpdateState && (
            <div className="relative">
              <button
                type="button"
                data-testid="roadmap-holidays-btn"
                onClick={() => setHolidaysOpen((v) => !v)}
                className={`h-6 px-2 rounded-[6px] font-medium whitespace-nowrap cursor-pointer transition-colors tabular-nums ${
                  holidaysOpen || holidays.length > 0
                    ? 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink)]'
                    : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)]'
                }`}
              >
                Holidays / OOO{holidays.length > 0 ? ` (${holidays.length})` : ''}
              </button>
              {holidaysOpen && (
                <div
                  data-testid="roadmap-holidays-popover"
                  className="absolute left-0 top-7 z-50 w-[290px] rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] shadow-[var(--shadow-l3)] p-3 space-y-2.5 text-[11.5px]"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--velum-ink)]">Holidays & Freezes</span>
                    <button
                      type="button"
                      onClick={() => setHolidaysOpen(false)}
                      className="text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                    >
                      Done
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    <input
                      type="text"
                      data-testid="holiday-label-input"
                      value={holidayLabel}
                      onChange={(e) => setHolidayLabel(e.target.value)}
                      placeholder="Label (e.g. Winter Break)"
                      className="w-full h-7 px-2 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[var(--velum-ink)] outline-none focus:border-[var(--velum-accent-brand)]"
                    />
                    <div className="grid grid-cols-3 gap-1.5">
                      <label className="text-[10.5px] text-[var(--velum-ink-muted)]">
                        Week
                        <input
                          type="number"
                          min={1}
                          max={totalWeeks}
                          value={holidayStartWeek + 1}
                          onChange={(e) =>
                            setHolidayStartWeek(Math.max(0, (parseInt(e.target.value || '1', 10) || 1) - 1))
                          }
                          className="mt-0.5 w-full h-7 px-1.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[var(--velum-ink)] tabular-nums"
                        />
                      </label>
                      <label className="text-[10.5px] text-[var(--velum-ink-muted)]">
                        Len (w)
                        <input
                          type="number"
                          min={1}
                          max={6}
                          value={holidayDuration}
                          onChange={(e) =>
                            setHolidayDuration(Math.max(1, Math.min(6, parseInt(e.target.value || '1', 10) || 1)))
                          }
                          className="mt-0.5 w-full h-7 px-1.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-bg)] text-[var(--velum-ink)] tabular-nums"
                        />
                      </label>
                      <label className="text-[10.5px] text-[var(--velum-ink-muted)] block">
                        Type
                        <div className="mt-0.5">
                          <Select
                            ariaLabel="Calendar block type"
                            compact
                            className="w-full"
                            value={holidayKind}
                            onChange={(val) => setHolidayKind(val as PlanHoliday['kind'])}
                            options={[
                              { value: 'holiday', label: 'Holiday' },
                              { value: 'ooo', label: 'OOO' },
                              { value: 'freeze', label: 'Freeze' },
                            ]}
                          />
                        </div>
                      </label>
                    </div>
                    <button
                      type="button"
                      data-testid="holiday-add-btn"
                      onClick={handleAddHoliday}
                      className="w-full h-7 rounded-[6px] bg-[var(--velum-ink)] text-[var(--velum-surface)] font-medium hover:opacity-90 cursor-pointer"
                    >
                      Add block
                    </button>
                  </div>
                  {holidays.length > 0 && (
                    <div className="pt-2 border-t border-[var(--velum-border)] space-y-1 max-h-32 overflow-y-auto">
                      {holidays.map((h) => (
                        <div key={h.id} className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="truncate text-[var(--velum-ink)]">
                            {h.label} <span className="text-[var(--velum-ink-muted)] tabular-nums">W{h.startWeek + 1}{h.endWeek - h.startWeek > 1 ? `–W${h.endWeek}` : ''}</span>
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveHoliday(h.id)}
                            className="text-[var(--velum-ink-muted)] hover:text-[var(--velum-danger)] cursor-pointer shrink-0"
                            aria-label={`Remove ${h.label}`}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
        <span className="hidden md:inline text-[11px] text-[var(--velum-ink-muted)] whitespace-nowrap tabular-nums">
          Drag bar vertically to move squads{useGanttVirtual ? ' · Virtualized' : ''}
        </span>
      </div>

      <div
        className="min-w-max relative"
        style={{ width: squadRailPx + timelineWidth }}
      >
        {/* Sticky Sprint & Week Timeline Header */}
        <div className="sticky top-9 z-30 flex border-b border-[var(--velum-border)] bg-[var(--velum-surface-muted)]">
          <div
            style={{ width: squadRailPx }}
            className="shrink-0 sticky left-0 z-40 bg-[var(--velum-surface-muted)] border-r border-[var(--velum-border)] px-2 sm:px-3 py-2 flex flex-col justify-between gap-1 overflow-hidden"
          >
            <span className="text-[11px] font-medium text-[var(--velum-ink-muted)] truncate">
              Squads · {state.quarterLabel}
            </span>
            <div className="flex items-center justify-between gap-1 min-w-0">
              <div className="inline-flex items-center rounded-[8px] bg-[var(--velum-surface-muted)] p-0.5 shrink-0">
                {[
                  { px: 52, label: 'S' },
                  { px: 72, label: 'M' },
                  { px: 112, label: 'L' },
                ].map((opt) => (
                  <button
                    key={opt.px}
                    type="button"
                    data-testid={`roadmap-zoom-${opt.label.toLowerCase()}`}
                    onClick={() => setWeekColPx(opt.px)}
                    title={`Timeline zoom: ${opt.label === 'S' ? 'Compact' : opt.label === 'M' ? 'Default' : 'Wide'}`}
                    className={`h-7 min-w-[24px] sm:min-w-[28px] px-1.5 sm:px-2 rounded-[6px] text-[11.5px] leading-none cursor-pointer transition-all ${
                      weekColPx === opt.px
                        ? 'bg-[var(--velum-surface)] text-[var(--velum-ink)] font-semibold shadow-[0_1px_2px_rgba(16,24,40,0.08)]'
                        : 'text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] font-medium'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {todayOffsetWeeks !== null && (
                <button
                  type="button"
                  data-testid="roadmap-jump-today-btn"
                  onClick={() => {
                    const targetX = Math.max(0, todayOffsetWeeks * weekColPx - 220);
                    scrollContainerRef.current?.scrollTo({ left: targetX, behavior: 'smooth' });
                  }}
                  className="h-7 text-[11.5px] font-medium px-2 sm:px-2.5 rounded-[8px] bg-[var(--velum-surface)] hover:bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] hover:text-[var(--velum-ink)] border border-[var(--velum-border)] cursor-pointer shrink-0 transition-colors"
                >
                  Today
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col relative" style={{ width: timelineWidth }}>
            {/* Sprint Band */}
            <div className="flex border-b border-[var(--velum-border)]">
              {state.sprints.map((sp) => {
                const dynamicMonth = formatSprintMonthLabel(
                  sp.startWeek,
                  sp.endWeek,
                  state.quarterStartIso,
                  sp.monthLabel
                );
                return (
                  <div
                    key={sp.id}
                    style={{ width: (sp.endWeek - sp.startWeek) * weekColPx }}
                    className="px-3 py-1.5 border-r border-[var(--velum-border)] flex items-center justify-between text-[11.5px] font-medium whitespace-nowrap overflow-hidden"
                  >
                    <span className="truncate text-[var(--velum-ink)] font-semibold">{sp.name}</span>
                    <span className="text-[11px] font-medium text-[var(--velum-ink-muted)] shrink-0">
                      {dynamicMonth}
                    </span>
                  </div>
                );
              })}
              {overflowWeeks > 0 && (
                <div
                  style={{ width: overflowWeeks * weekColPx }}
                  title="Overflow / Next Quarter"
                  className="px-2 py-1.5 text-[11px] font-medium text-[var(--velum-ink-muted)] truncate whitespace-nowrap"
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
                  style={{ width: weekColPx }}
                  className="px-1.5 pt-5 pb-1.5 border-r border-[var(--velum-border)] text-center"
                >
                  <div className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[var(--velum-ink-secondary)] leading-tight tabular-nums">
                    {formatWeekLabel(wIdx, state.quarterStartIso)}
                  </div>
                  <div className="text-[11px] text-[var(--velum-ink-muted)] leading-tight tabular-nums">
                    {formatWeekCalendarDate(wIdx, state.quarterStartIso)}
                  </div>
                </div>
              ))}
              {todayOffsetWeeks !== null && (
                <div
                  data-testid="roadmap-today-badge"
                  style={{ left: todayOffsetWeeks * weekColPx }}
                  className="absolute top-0.5 -translate-x-1/2 px-2 h-[18px] leading-[18px] rounded-[5px] bg-[var(--velum-ink)] text-[var(--velum-surface)] tabular-nums text-[10.5px] font-medium pointer-events-none z-10 whitespace-nowrap"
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
            style={{ width: squadRailPx }}
            className="shrink-0 sticky left-0 z-30 bg-[var(--velum-surface)] border-r border-[var(--velum-border)]"
          >
            {layout.lanes.map((lane) => {
              const isDropTarget =
                Boolean(dragPreview) &&
                dragStateRef.current?.mode === 'move' &&
                dragPreview?.targetSquadId === lane.squad.id &&
                dragStateRef.current?.origSquadId !== lane.squad.id;
              const heatCells = heatmapBySquad.get(lane.squad.id) || [];
              return (
                <div
                  key={lane.squad.id}
                  data-testid={`roadmap-squad-lane-${lane.squad.id}`}
                  style={{ height: lane.height }}
                  className={`border-b border-[var(--velum-border)] px-2.5 py-2 flex flex-col justify-between overflow-hidden transition-colors ${
                    isDropTarget
                      ? 'bg-[var(--velum-accent-brand)]/10 ring-1 ring-inset ring-[var(--velum-accent-brand)]'
                      : 'bg-[var(--velum-surface)]'
                  }`}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 ring-2 ring-black/5"
                        style={{ backgroundColor: lane.squad.color }}
                      />
                      <span className="text-[12.5px] font-semibold text-[var(--velum-ink)] truncate">
                        {lane.squad.name}
                      </span>
                    </div>
                    <div className="text-[11px] text-[var(--velum-ink-muted)] tabular-nums truncate">
                      {lane.rows.length} {lane.rows.length === 1 ? 'item' : 'items'} · Cap {lane.squad.capacityPerSprint}p
                    </div>
                    {showHeatmap && heatCells.length > 0 && (
                      <div
                        data-testid={`roadmap-heatmap-${lane.squad.id}`}
                        className="grid grid-cols-6 gap-0.5 pt-0.5"
                      >
                        {heatCells.slice(0, 6).map((cell) => {
                          const tone =
                            cell.severity === 'overloaded'
                              ? 'bg-[var(--velum-danger)]/20 text-[var(--velum-danger)] font-semibold'
                              : cell.severity === 'high'
                              ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 font-medium'
                              : cell.severity === 'healthy'
                              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)]';
                          return (
                            <span
                              key={cell.sprintId}
                              title={`${cell.sprintLabel}: ${cell.allocatedPoints}/${cell.capacity} pts (${cell.utilizationPct}%)`}
                              className={`text-center py-px rounded-[3px] text-[8.5px] leading-tight tabular-nums truncate ${tone}`}
                            >
                              {cell.sprintLabel}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    data-testid={`roadmap-quick-add-${lane.squad.id}`}
                    onClick={() => onQuickAdd(lane.squad.id, 1)}
                    className="self-start h-7 px-1.5 -ml-1.5 rounded-[5px] inline-flex items-center gap-1 text-[11px] font-medium text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:bg-[var(--velum-surface-muted)] cursor-pointer transition-colors shrink-0"
                  >
                    <IconPlus size={11} />
                    <span>Add item</span>
                  </button>
                </div>
              );
            })}
          </div>

          {/* Right Timeline Canvas (overflow-hidden clips bars cleanly at the left rail edge) */}
          <div
            ref={canvasRef}
            className="relative overflow-hidden z-0"
            style={{ width: timelineWidth, height: layout.totalHeight }}
          >
            {/* Background Vertical Week Gridlines + Holiday/OOO/Freeze Bands */}
            <div className="absolute inset-0 flex pointer-events-none">
              {Array.from({ length: totalWeeks }).map((_, wIdx) => {
                const weekHolidays = holidayWeeksMap.get(wIdx);
                const topHoliday = weekHolidays?.[0];
                const holidayBg = topHoliday
                  ? topHoliday.kind === 'freeze'
                    ? 'bg-rose-500/10'
                    : topHoliday.kind === 'ooo'
                    ? 'bg-slate-500/10'
                    : 'bg-amber-500/10'
                  : wIdx % 4 >= 2
                  ? 'bg-[var(--velum-surface-muted)]/45'
                  : '';
                return (
                  <div
                    key={wIdx}
                    style={{
                      width: weekColPx,
                      backgroundImage: topHoliday
                        ? 'repeating-linear-gradient(-45deg, transparent, transparent 6px, rgba(120,120,120,0.08) 6px, rgba(120,120,120,0.08) 12px)'
                        : undefined,
                    }}
                    className={`h-full border-r border-[var(--velum-border)]/60 relative ${holidayBg}`}
                  >
                    {topHoliday && topHoliday.startWeek === wIdx && (
                      <span
                        data-testid={`roadmap-holiday-band-${topHoliday.id}`}
                        className="absolute top-1 left-1 px-1 py-px rounded-[3px] bg-[var(--velum-surface)]/90 text-[9.5px] font-medium text-[var(--velum-ink-secondary)] whitespace-nowrap z-10 border border-[var(--velum-border)]"
                      >
                        {topHoliday.label}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Vertical Today Line */}
            {todayOffsetWeeks !== null && (
              <div
                data-testid="roadmap-today-line"
                style={{ left: todayOffsetWeeks * weekColPx }}
                className="absolute top-0 bottom-0 w-[1.5px] bg-[var(--velum-accent-brand)]/65 pointer-events-none z-10"
              />
            )}

            {/* Horizontal Lane Dividers + Drag-Between-Squads Drop Highlight */}
            {layout.lanes.map((lane) => {
              const isDropTarget =
                Boolean(dragPreview) &&
                dragStateRef.current?.mode === 'move' &&
                dragPreview?.targetSquadId === lane.squad.id &&
                dragStateRef.current?.origSquadId !== lane.squad.id;
              return (
                <div
                  key={lane.squad.id}
                  style={{ top: lane.yTop, height: lane.height }}
                  className={`absolute inset-x-0 border-b border-[var(--velum-border)] pointer-events-none transition-colors ${
                    isDropTarget ? 'bg-[var(--velum-accent-brand)]/6' : ''
                  }`}
                >
                  <div className="h-[34px] pointer-events-none" />
                </div>
              );
            })}

            {/* Live Finish-to-Start Dependency Connector SVG Layer */}
            <svg
              width={timelineWidth}
              height={layout.totalHeight}
              className="absolute inset-0 pointer-events-none z-10 overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <marker id="planArrowOk" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="currentColor" className="text-[var(--velum-ink-muted)]" />
                </marker>
                <marker id="planArrowCrit" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--velum-ink)" />
                </marker>
                <marker id="planArrowConflict" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                  <path d="M 0 1 L 8 5 L 0 9 z" fill="var(--velum-danger)" />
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
                const isConnectedToActive =
                  (selectedItemId && (edge.fromId === selectedItemId || edge.toId === selectedItemId)) ||
                  (hoveredItemId && (edge.fromId === hoveredItemId || edge.toId === hoveredItemId));
                const isEdgeDimmed =
                  dimNonMatching &&
                  matchedItemIds &&
                  !matchedItemIds.has(edge.fromId) &&
                  !matchedItemIds.has(edge.toId);
                const stroke = edge.isConflict
                  ? 'var(--velum-danger)'
                  : isCrit || isConnectedToActive
                  ? 'var(--velum-ink)'
                  : 'var(--velum-ink-muted)';
                const marker = edge.isConflict
                  ? 'url(#planArrowConflict)'
                  : isCrit || isConnectedToActive
                  ? 'url(#planArrowCrit)'
                  : 'url(#planArrowOk)';
                const edgeOpacity = isEdgeDimmed
                  ? 0.12
                  : isConnectedToActive || edge.isConflict || isCrit
                  ? 0.85
                  : 0.22;

                return (
                  <path
                    key={`${edge.fromId}-${edge.toId}`}
                    d={d}
                    fill="none"
                    stroke={stroke}
                    strokeOpacity={edgeOpacity}
                    strokeWidth={edge.isConflict ? 2.1 : isCrit || isConnectedToActive ? 1.8 : 1.25}
                    strokeDasharray={edge.isConflict ? '5 3' : undefined}
                    markerEnd={marker}
                  />
                );
              })}
              {wireDrag && (
                <path
                  d={`M ${wireDrag.fromX} ${wireDrag.fromY} C ${(wireDrag.fromX + wireDrag.currX) / 2} ${wireDrag.fromY}, ${(wireDrag.fromX + wireDrag.currX) / 2} ${wireDrag.currY}, ${wireDrag.currX} ${wireDrag.currY}`}
                  fill="none"
                  stroke={wireDrag.isCycleValid ? 'var(--velum-pine)' : 'var(--velum-danger)'}
                  strokeWidth={2.2}
                  strokeDasharray="6 4"
                  markerEnd={wireDrag.isCycleValid ? 'url(#planArrowCrit)' : 'url(#planArrowConflict)'}
                />
              )}
            </svg>

            {/* Interactive Gantt Bars, Baseline Ghosts & Milestones */}
            {layout.lanes.flatMap((lane) => {
              if (
                useGanttVirtual &&
                (lane.yTop + lane.height < scrollTop - 240 ||
                  lane.yTop > scrollTop + viewportH + 240)
              ) {
                return [];
              }
              return lane.rows.map(({ item, y: rowY }) => {
                if (
                  useGanttVirtual &&
                  (rowY + ROW_H_PX < scrollTop - 160 || rowY > scrollTop + viewportH + 160)
                ) {
                  return null;
                }
                const rect = layout.itemRects.get(item.id);
                if (!rect) return null;
                const squad = squadMap.get(item.squadId);
                const isSelected = selectedItemId === item.id;
                const isConflict = analysis.conflictItemIds.has(item.id);
                const isCritical = state.showCriticalPath && analysis.criticalItemIds.has(item.id);
                const isDragging = dragPreview?.itemId === item.id;
                const isDimmed = Boolean(dimNonMatching && matchedItemIds && !matchedItemIds.has(item.id));
                const isWireTarget = wireDrag?.hoverTargetId === item.id;
                const isCompactBar =
                  item.kind === 'milestone' ? rect.w < 300 : rect.w < 175;
                const milestoneEval =
                  item.kind === 'milestone'
                    ? evaluateMilestoneCountdown(item, state.items, state.quarterStartIso)
                    : null;
                const slipEval = showBaseline && hasBaseline ? computeBaselineSlip(item) : null;
                const subProg = computeSubtaskProgress(item);
                const avatarStack = computeGanttAvatarStack(item, 2);
                const movedSquad =
                  isDragging && dragPreview?.targetSquadId && dragPreview.targetSquadId !== item.squadId
                    ? squadMap.get(dragPreview.targetSquadId)
                    : null;

                return (
                  <React.Fragment key={item.id}>
                    {/* Dashed Baseline Ghost Bar When Item Has Shifted/Slipped */}
                    {slipEval &&
                      slipEval.hasBaseline &&
                      (slipEval.startSlipWeeks !== 0 || slipEval.endSlipWeeks !== 0) && (
                        <div
                          data-testid={`roadmap-baseline-ghost-${item.id}`}
                          aria-hidden="true"
                          style={{
                            left: slipEval.baselineStartWeek * weekColPx + 4,
                            top: rect.y + rect.h - 4,
                            width: Math.max(weekColPx - 8, slipEval.baselineDurationWeeks * weekColPx - 8),
                            height: 6,
                          }}
                          className="absolute z-10 rounded-[3px] border border-dashed border-[var(--velum-ink-muted)] bg-[var(--velum-ink)]/8 pointer-events-none"
                        />
                      )}

                    {(() => {
                      const barBaseColor =
                        item.kind === 'milestone'
                          ? 'var(--block-lilac)'
                          : isConflict
                          ? 'var(--block-coral)'
                          : squad?.color || 'var(--block-mint)';
                      const barSurface = resolveAdaptiveSurface(barBaseColor, isDark, {
                        tintPct: 24,
                        borderTintPct: 42,
                        isEmphasized: isCritical,
                      });
                      return (
                    <div
                      data-testid={`roadmap-bar-${item.id}`}
                      tabIndex={0}
                      title={`${item.key} · ${item.title}\n${item.owner} · ${item.points} pts · ${PLAN_STATUS_LABELS[item.status]} · ${formatWeekLabel(item.startWeek, state.quarterStartIso)} (${item.durationWeeks}w)${slipEval?.hasBaseline ? ` · Baseline: ${slipEval.label}` : ''}\nTip: ←/→ move week · Shift+←/→ resize · Drag vertically to change squad`}
                      style={{
                        left: rect.x,
                        top: rect.y,
                        width: rect.w,
                        height: rect.h,
                        backgroundColor: barSurface.backgroundColor,
                        borderColor: isConflict
                          ? 'var(--velum-danger)'
                          : barSurface.borderColor,
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                          e.preventDefault();
                          e.stopPropagation();
                          const dir = e.key === 'ArrowRight' ? 1 : -1;
                          if (e.shiftKey && item.kind !== 'milestone') {
                            onUpdateItem(item.id, {
                              durationWeeks: Math.max(1, Math.min(16, item.durationWeeks + dir)),
                            });
                          } else {
                            onUpdateItem(item.id, {
                              startWeek: Math.max(0, Math.min(totalWeeks - 1, item.startWeek + dir)),
                            });
                          }
                        }
                      }}
                      onMouseEnter={() => setHoveredItemId(item.id)}
                      onMouseLeave={() => setHoveredItemId((curr) => (curr === item.id ? null : curr))}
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
                      className={`group absolute z-20 rounded-[8px] pl-3.5 pr-2 overflow-hidden flex items-center justify-between gap-1.5 text-[var(--velum-ink)] select-none cursor-grab active:cursor-grabbing shadow-[0_1px_2px_rgba(16,24,40,0.05),0_2px_8px_-3px_rgba(16,24,40,0.09)] hover:shadow-[0_6px_16px_-4px_rgba(16,24,40,0.16)] transition-shadow duration-150 ${
                        isWireTarget
                          ? wireDrag?.isCycleValid
                            ? 'ring-2 ring-[var(--velum-pine)] shadow-[var(--shadow-l2)]'
                            : 'ring-2 ring-[var(--velum-danger)] shadow-[var(--shadow-l2)]'
                          : isSelected
                          ? 'ring-2 ring-[var(--velum-selection-halo)] shadow-[var(--shadow-l2)]'
                          : isConflict
                          ? 'border'
                          : isCritical
                          ? 'border-[1.5px]'
                          : 'border'
                      } ${isDragging ? 'opacity-92 shadow-[var(--shadow-l3)]' : isDimmed ? 'opacity-25' : ''}`}
                    >
                      {/* Left Accent Strip */}
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 top-0 bottom-0 w-[3px] pointer-events-none ${
                          isConflict
                            ? 'bg-[var(--velum-danger)]'
                            : isCritical
                            ? 'bg-[var(--velum-ink)]/75'
                            : 'bg-[var(--velum-ink)]/22'
                        }`}
                      />

                      {/* Live Duration & Squad Reassign Tooltip Pill While Dragging */}
                      {isDragging && dragPreview && dragPreview.itemId === item.id && (
                        <div
                          data-testid={`roadmap-duration-pill-${item.id}`}
                          className="absolute -top-7 left-1/2 -translate-x-1/2 z-50 bg-[var(--velum-ink)] text-[var(--velum-surface)] text-[11px] tabular-nums font-semibold px-2 py-0.5 rounded-full shadow-[var(--shadow-l2)] pointer-events-none whitespace-nowrap"
                        >
                          W{dragPreview.startWeek + 1} → W{dragPreview.startWeek + dragPreview.durationWeeks} · {dragPreview.durationWeeks}w{movedSquad ? ` · → ${movedSquad.name}` : ''}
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
                          className="absolute left-0 top-0 bottom-0 w-2.5 hover:bg-[var(--velum-ink)]/15 cursor-ew-resize z-30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <div className="w-0.5 h-3.5 rounded-full bg-[var(--velum-ink)]/45" />
                        </div>
                      )}

                      <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
                        {item.kind === 'milestone' && (
                          <span className="text-[11px] font-bold shrink-0" aria-label="Milestone">
                            ◆
                          </span>
                        )}
                        {(!isCompactBar || rect.w >= 76) && (
                          <span className="text-[11px] font-medium tabular-nums opacity-78 shrink-0 whitespace-nowrap">
                            {item.key}
                          </span>
                        )}
                        {!isCompactBar && (
                          <>
                            <span className="text-[10px] font-semibold uppercase tracking-[0.03em] px-1.5 py-px rounded-full bg-[var(--velum-ink)]/[0.08] shrink-0">
                              {item.priority.toUpperCase()}
                            </span>
                            <span className="text-[12px] font-semibold truncate">{item.title}</span>
                          </>
                        )}
                      </div>

                      {item.kind === 'milestone' && milestoneEval ? (
                        <div className="flex items-center gap-1.5 shrink-0 pr-2">
                          <span
                            data-testid={`roadmap-milestone-countdown-${item.id}`}
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap tabular-nums ${
                              milestoneEval.status === 'overdue'
                                ? 'bg-[var(--velum-danger)] text-white'
                                : milestoneEval.status === 'soon'
                                ? 'bg-[var(--velum-brass)] text-white'
                                : 'bg-[var(--velum-ink)]/[0.08] text-[var(--velum-ink)]'
                            }`}
                          >
                            {milestoneEval.countdownLabel}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 shrink-0">
                          {rect.w >= 210 && slipEval && slipEval.hasBaseline && slipEval.endSlipWeeks !== 0 && (
                            <span
                              data-testid={`roadmap-slip-badge-${item.id}`}
                              className={`text-[9.5px] font-semibold px-1.5 py-px rounded-full tabular-nums whitespace-nowrap ${
                                slipEval.status === 'slipped'
                                  ? 'bg-[var(--velum-danger)] text-white'
                                  : 'bg-emerald-700 text-white'
                              }`}
                            >
                              {slipEval.label}
                            </span>
                          )}
                          {rect.w >= 210 && avatarStack.badges.length > 0 && (
                            <div className="flex items-center -space-x-1.5 shrink-0" aria-label={`Assigned to ${item.owner}`}>
                              {avatarStack.badges.map((av) => (
                                <span
                                  key={av.name}
                                  title={av.name}
                                  style={{ backgroundColor: av.color }}
                                  className="w-5 h-5 rounded-full text-[9px] font-semibold text-white inline-flex items-center justify-center ring-1 ring-white/90"
                                >
                                  {av.initials}
                                </span>
                              ))}
                              {avatarStack.overflowCount > 0 && (
                                <span className="w-5 h-5 rounded-full bg-[var(--velum-ink)] text-[var(--velum-surface)] text-[9px] font-semibold inline-flex items-center justify-center ring-1 ring-[var(--velum-surface)] tabular-nums">
                                  +{avatarStack.overflowCount}
                                </span>
                              )}
                            </div>
                          )}
                          {rect.w >= 190 && (
                            <span className="text-[11px] font-medium opacity-75 tabular-nums">{item.points}p</span>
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
                            className="w-2.5 h-5 rounded-full bg-[var(--velum-ink)]/14 hover:bg-[var(--velum-ink)]/35 cursor-ew-resize shrink-0 flex items-center justify-center transition-colors"
                          >
                            <div className="w-0.5 h-3 rounded-full bg-[var(--velum-ink)]/45" />
                          </div>
                        </div>
                      )}

                      {/* Subtask Rollup Progress Track (non-milestone items with subtasks) */}
                      {item.kind !== 'milestone' && subProg.total > 0 && (
                        <div
                          title={`Subtasks: ${subProg.done}/${subProg.total} (${subProg.pct}%)`}
                          className="absolute left-0 right-0 bottom-0 h-[3px] bg-[var(--velum-ink)]/10 pointer-events-none"
                        >
                          <div
                            className={`h-full transition-all ${
                              subProg.pct >= 100 ? 'bg-emerald-600' : 'bg-[var(--velum-ink)]/50'
                            }`}
                            style={{ width: `${subProg.pct}%` }}
                          />
                        </div>
                      )}

                      {/* Milestone Readiness Progress Bar */}
                      {milestoneEval && (
                        <div
                          title={`Milestone readiness: ${milestoneEval.readinessPct}%`}
                          className="absolute left-0 right-0 bottom-0 h-[3px] bg-[var(--velum-ink)]/10 pointer-events-none"
                        >
                          <div
                            className={`h-full ${
                              milestoneEval.readinessPct >= 80
                                ? 'bg-[var(--velum-pine)]'
                                : milestoneEval.status === 'overdue'
                                ? 'bg-[var(--velum-danger)]'
                                : 'bg-[var(--velum-accent-brand)]'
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
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 z-40 w-3.5 h-3.5 rounded-full border-2 border-[var(--velum-surface)] bg-[var(--velum-accent-brand)] shadow-xs hover:scale-125 transition-all opacity-0 group-hover:opacity-100 focus:opacity-100 cursor-crosshair"
                        aria-label={`Connect dependency from ${item.key}`}
                      />
                    </div>
                      );
                    })()}

                    {/* External Compact Bar Label for narrow bars & milestones */}
                    {isCompactBar && (() => {
                      const placeLeft =
                        rect.x + rect.w + 240 > timelineWidth && rect.x > 250;
                      return (
                        <div
                          style={
                            placeLeft
                              ? {
                                  right: timelineWidth - rect.x + 12,
                                  top: rect.y + 4,
                                  height: rect.h - 8,
                                }
                              : {
                                  left: rect.x + rect.w + 8,
                                  top: rect.y + 4,
                                  height: rect.h - 8,
                                }
                          }
                          className={`absolute z-10 flex items-center gap-1.5 px-1.5 rounded-[4px] bg-[var(--velum-canvas-bg)]/92 pointer-events-none select-none whitespace-nowrap ${
                            isDimmed ? 'opacity-25' : 'opacity-95'
                          }`}
                        >
                          {item.kind !== 'milestone' && (
                            <span className="text-[11px] font-medium tabular-nums text-[var(--velum-ink-muted)]">{item.key}</span>
                          )}
                          {rect.w < 210 && slipEval && slipEval.hasBaseline && slipEval.endSlipWeeks !== 0 && (
                            <span
                              data-testid={`roadmap-slip-badge-${item.id}`}
                              className={`text-[9.5px] font-semibold px-1.5 py-px rounded-full tabular-nums whitespace-nowrap ${
                                slipEval.status === 'slipped'
                                  ? 'bg-[var(--velum-danger)] text-white'
                                  : 'bg-emerald-700 text-white'
                              }`}
                            >
                              {slipEval.label}
                            </span>
                          )}
                          <span className="text-[10.5px] font-semibold uppercase tracking-[0.02em] px-1.5 py-px rounded-full bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]">
                            {item.priority.toUpperCase()}
                          </span>
                          <span className="text-[11.5px] font-medium text-[var(--velum-ink)] max-w-[220px] truncate">
                            {item.title}
                          </span>
                        </div>
                      );
                    })()}
                  </React.Fragment>
                );
              });
            })}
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
      className="flex-1 overflow-auto bg-[var(--velum-bg)] text-[var(--velum-ink)] p-4 sm:p-5 space-y-4"
    >
      {/* Kanban Swimlane Grouping Bar + Sprint Capacity Meter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-0.5 p-0.5 rounded-[7px] bg-[var(--velum-segment-track)]">
          <span className="px-2 text-[11px] font-medium text-[var(--velum-ink-muted)] whitespace-nowrap">Swimlanes</span>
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
              data-active={swimlane === mode ? 'true' : 'false'}
              onClick={() => handleSwimlaneChange(mode)}
              className="calque-segment-btn"
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div
            data-testid="kanban-capacity-meter"
            className="inline-flex items-center gap-2 rounded-[7px] border border-[var(--velum-border)] bg-[var(--velum-surface)] px-2.5 py-1 text-[11px] tabular-nums whitespace-nowrap"
          >
            <span className="text-[var(--velum-ink-muted)]">{insights.activeSprint.name} load:</span>
            <span
              className={
                capacityPct > 100
                  ? 'text-[var(--velum-danger)] font-bold'
                  : capacityPct >= 85
                  ? 'text-[var(--velum-brass)] font-bold'
                  : 'font-semibold text-[var(--velum-ink)]'
              }
            >
              {insights.committedPoints} / {currentSprintCapacity} pts ({capacityPct}%)
            </span>
          </div>
          <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] whitespace-nowrap">
            {countedItems.length} matched across 5 columns
          </span>
        </div>
      </div>

      {/* Unified Column Header Strip when Swimlanes are active so WIP alerts never falsely fire per row */}
      {swimlane !== 'none' && (
        <div
          data-testid="kanban-swimlane-col-headers"
          className="grid grid-cols-5 gap-2.5 sm:gap-3 w-full min-w-[1120px] xl:min-w-0 max-w-full"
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
                className={`rounded-[10px] border bg-[var(--velum-surface)] px-3 py-2.5 space-y-1.5 ${
                  wipExceeded ? 'border-[var(--velum-brass)]' : 'border-[var(--velum-border)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0 overflow-hidden">
                    <h3 className="text-[13px] font-semibold truncate">
                      {PLAN_STATUS_LABELS[status]}
                    </h3>
                    <span
                      className={`tabular-nums text-[11px] whitespace-nowrap shrink-0 ${
                        wipExceeded ? 'text-[var(--velum-brass)] font-bold' : 'text-[var(--velum-ink-muted)]'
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
                      className="tabular-nums text-[11px] px-1.5 py-0.5 rounded-[5px] border border-[var(--velum-border)] text-[var(--velum-ink-muted)] hover:border-[var(--velum-border-strong)] hover:text-[var(--velum-ink)] cursor-pointer whitespace-nowrap transition-colors"
                    >
                      {wipLimit === null ? 'No WIP' : `WIP ${wipLimit}`}
                    </button>
                    <button
                      type="button"
                      data-testid={`kanban-add-${status}`}
                      aria-label={`Add item to ${PLAN_STATUS_LABELS[status]}`}
                      onClick={() => onQuickAddInStatus(status)}
                      className="w-6 h-6 rounded-[6px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                    >
                      <IconPlus size={13} />
                    </button>
                  </div>
                </div>
                {wipExceeded && (
                  <div className="rounded-[6px] bg-[var(--velum-brass-soft)] border border-[var(--velum-brass)]/35 text-[var(--velum-brass)] px-2 py-1 tabular-nums text-[11px] uppercase tracking-[0.04em] whitespace-nowrap">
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
                  className="w-2.5 h-2.5 rounded-[3px] border border-[var(--velum-border-strong)] shrink-0"
                  style={{ backgroundColor: lane.color }}
                />
              )}
              <h2 className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[var(--velum-ink)]">
                {lane.label}
              </h2>
              <span className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] ">({lane.items.length})</span>
            </div>
          )}

          <div className="grid grid-cols-5 gap-2.5 sm:gap-3 w-full min-w-[1120px] xl:min-w-0 max-w-full items-start">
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
                  className={`rounded-[12px] border bg-[var(--velum-surface-muted)]/60 p-2.5 sm:p-3 flex flex-col gap-2.5 transition-colors ${
                    swimlane === 'none' ? 'min-h-[460px]' : 'min-h-[140px]'
                  } ${
                    dropHoverKey === hoverKey
                      ? 'border-[var(--velum-selection-halo)]'
                      : swimlane === 'none' && wipExceeded
                      ? 'border-[var(--velum-brass)]'
                      : 'border-[var(--velum-border)]'
                  }`}
                >
                  {swimlane === 'none' ? (
                    <>
                      {/* Flat Board Column Header + Semantic Status Dot + Live WIP Cap Control */}
                      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--velum-border)] min-w-0">
                        <div className="flex items-center gap-2 min-w-0 overflow-hidden">
                          <span
                            aria-hidden="true"
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              status === 'shipped'
                                ? 'bg-[var(--velum-pine)]'
                                : status === 'in_progress'
                                ? 'bg-[var(--studio-trace)]'
                                : status === 'review'
                                ? 'bg-[var(--studio-frame)]'
                                : status === 'planned'
                                ? 'bg-[var(--velum-accent-brand)]'
                                : 'bg-[var(--velum-ink-muted)]'
                            }`}
                          />
                          <h3 className="text-[13px] font-semibold truncate text-[var(--velum-ink)]">
                            {PLAN_STATUS_LABELS[status]}
                          </h3>
                          <span
                            className={`tabular-nums text-[11px] font-medium whitespace-nowrap shrink-0 px-1.5 py-0.5 rounded-full bg-[var(--velum-surface)] border border-[var(--velum-border)] ${
                              wipExceeded ? 'text-[var(--velum-brass)] font-bold' : 'text-[var(--velum-ink-muted)]'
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
                            className="tabular-nums text-[11px] px-1.5 py-0.5 rounded-[6px] border border-[var(--velum-border)] bg-[var(--velum-surface)] text-[var(--velum-ink-muted)] hover:border-[var(--velum-border-strong)] hover:text-[var(--velum-ink)] cursor-pointer whitespace-nowrap transition-colors"
                          >
                            {wipLimit === null ? 'No WIP' : `WIP ${wipLimit}`}
                          </button>
                          <button
                            type="button"
                            data-testid={`kanban-add-${status}`}
                            aria-label={`Add item to ${PLAN_STATUS_LABELS[status]}`}
                            onClick={() => onQuickAddInStatus(status)}
                            className="w-6 h-6 rounded-[6px] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface)] hover:text-[var(--velum-ink)] flex items-center justify-center cursor-pointer shrink-0 transition-colors"
                          >
                            <IconPlus size={13} />
                          </button>
                        </div>
                      </div>

                      {wipExceeded && (
                        <div
                          data-testid={`kanban-wip-warning-${status}`}
                          className="rounded-[6px] bg-[var(--velum-brass-soft)] border border-[var(--velum-brass)]/35 text-[var(--velum-brass)] px-2.5 py-1.5 tabular-nums text-[11px] uppercase tracking-[0.04em]"
                        >
                          WIP cap exceeded ({globalColCount} / {wipLimit})
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex items-center justify-between text-[11px] tabular-nums text-[var(--velum-ink-muted)] px-0.5">
                      <span>{PLAN_STATUS_LABELS[status]}</span>
                      <span>
                        {matchedColItems.length} · {colPoints}p
                      </span>
                    </div>
                  )}

                  {/* Cards */}
                  <div className="space-y-2 flex-1">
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
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelectItem(item.id);
                            }
                          }}
                          onClick={() => onSelectItem(item.id)}
                          className={`rounded-[8px] border p-3 space-y-2 bg-[var(--velum-surface)] cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--velum-accent-ring)] ${
                            isSelected
                              ? 'border-[var(--velum-selection-halo)] ring-1 ring-[var(--velum-selection-halo)] shadow-[var(--shadow-l1)]'
                              : 'border-[var(--velum-border)] hover:border-[var(--velum-border-strong)]'
                          } ${isDimmed ? 'opacity-25' : ''} ${
                            dragOverCardId === item.id ? 'border-t-2 border-t-[var(--velum-selection-halo)]' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5 flex-wrap">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded-[6px] bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)] shrink-0">
                                {item.key}
                              </span>
                              <span
                                className={`tabular-nums text-[11px] font-bold uppercase px-1.5 py-0.5 rounded-[6px] shrink-0 ${
                                  item.priority === 'p0'
                                    ? 'bg-[var(--velum-danger-soft)] text-[var(--velum-danger)]'
                                    : item.priority === 'p1'
                                    ? 'bg-[var(--velum-brass-soft)] text-[var(--velum-brass)]'
                                    : item.priority === 'p2'
                                    ? 'bg-[var(--velum-accent-brand-soft)] text-[var(--velum-accent-brand)]'
                                    : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)]'
                                }`}
                              >
                                {item.priority.toUpperCase()}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {milestoneEval && (
                                <span
                                  data-testid={`kanban-milestone-countdown-${item.id}`}
                                  className={`tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded-[6px] whitespace-nowrap ${
                                    milestoneEval.status === 'overdue'
                                      ? 'bg-[var(--velum-danger)] text-white'
                                      : milestoneEval.status === 'soon'
                                      ? 'bg-[var(--velum-brass)] text-white'
                                      : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-secondary)]'
                                  }`}
                                >
                                  {milestoneEval.countdownLabel}
                                </span>
                              )}
                              <span
                                className="w-2.5 h-2.5 rounded-full border border-[var(--velum-border-strong)] shrink-0"
                                style={{ backgroundColor: squad?.color || 'var(--block-mint)' }}
                                title={squad?.name}
                              />
                            </div>
                          </div>

                          <div
                            className="text-[13px] font-semibold leading-snug line-clamp-2 break-words text-[var(--velum-ink)]"
                            title={item.title}
                          >
                            {item.kind === 'milestone' ? `◆ ${item.title}` : item.title}
                          </div>

                          {milestoneEval && (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between tabular-nums text-[11px] text-[var(--velum-ink-muted)] ">
                                <span>Target {milestoneEval.targetDateIso}</span>
                                <span>{milestoneEval.readinessPct}% ready</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-[var(--velum-surface-muted)] overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    milestoneEval.readinessPct >= 80
                                      ? 'bg-[var(--velum-pine)]'
                                      : milestoneEval.status === 'overdue'
                                      ? 'bg-[var(--velum-danger)]'
                                      : 'bg-[var(--velum-accent-brand)]'
                                  }`}
                                  style={{ width: `${milestoneEval.readinessPct}%` }}
                                />
                              </div>
                            </div>
                          )}

                          <div className="flex items-center justify-between text-[11.5px] text-[var(--velum-ink-muted)]">
                            <span className="truncate">{item.owner}</span>
                            <span className="tabular-nums text-[11px] shrink-0">
                              {item.points}p · {formatWeekLabel(item.startWeek, state.quarterStartIso)}
                            </span>
                          </div>

                          {isConflict && (
                            <div className="inline-flex items-center gap-1.5 rounded-[5px] bg-[var(--velum-danger-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--velum-danger)]">
                              <span className="w-1.5 h-1.5 rounded-full bg-[var(--velum-danger)] shrink-0" />
                              <span>Blocker overlap</span>
                            </div>
                          )}

                          {(computeSubtaskProgress(item).total > 0 || computeTotalCustomerArr(item) > 0) && (
                            <div className="flex items-center justify-between gap-2 text-[11px] tabular-nums ">
                              {computeSubtaskProgress(item).total > 0 ? (
                                <span className="text-[var(--velum-ink-muted)]">
                                  ✓ {computeSubtaskProgress(item).done}/{computeSubtaskProgress(item).total} tasks
                                </span>
                              ) : (
                                <span />
                              )}
                              {computeTotalCustomerArr(item) > 0 && (
                                <span className="text-[var(--velum-pine)] font-semibold">
                                  {formatUsdCompact(computeTotalCustomerArr(item))} ARR
                                </span>
                              )}
                            </div>
                          )}

                          <div className="pt-2 border-t border-[var(--velum-border)] flex items-center justify-between gap-1 text-[11px]">
                            <span className="text-[var(--velum-ink-muted)] truncate">{squad?.name}</span>
                            <div className="inline-flex items-center gap-1 shrink-0">
                              {statusIdx > 0 && (
                                <button
                                  type="button"
                                  title={`Move to ${PLAN_STATUS_LABELS[PLAN_STATUS_ORDER[statusIdx - 1]]}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onUpdateItem(item.id, { status: PLAN_STATUS_ORDER[statusIdx - 1] });
                                  }}
                                  className="px-1.5 py-0.5 rounded-[5px] border border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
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
                                  className="px-1.5 py-0.5 rounded-[5px] border border-[var(--velum-border)] text-[var(--velum-ink-secondary)] hover:bg-[var(--velum-surface-muted)] hover:text-[var(--velum-ink)] cursor-pointer transition-colors"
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
  const isDark = useIsDarkTheme();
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
      className="flex-1 overflow-auto bg-[var(--velum-bg)] text-[var(--velum-ink)] p-5 space-y-5"
    >
      {/* Squad × Sprint PI Matrix */}
      <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-x-auto">
        <table className="w-full table-fixed min-w-[1060px] border-collapse text-left">
          <thead>
            <tr className="bg-[var(--velum-surface-muted)] border-b border-[var(--velum-border)]">
              <th className="p-3.5 w-[184px] text-[11.5px] font-medium text-[var(--velum-ink-muted)]">
                Squad / capacity
              </th>
              {state.sprints.map((sp) => (
                <th
                  key={sp.id}
                  className="p-3.5 border-l border-[var(--velum-border)]"
                >
                  <div className="text-[13px] font-semibold text-[var(--velum-ink)] truncate">{sp.name}</div>
                  <div className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] whitespace-nowrap">
                    {formatSprintMonthLabel(sp.startWeek, sp.endWeek, state.quarterStartIso, sp.monthLabel)} · W{sp.startWeek + 1}–W{sp.endWeek}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {state.squads.map((sq) => (
              <tr
                key={sq.id}
                className="border-b last:border-b-0 border-[var(--velum-border)] align-top"
              >
                <td className="p-3.5 bg-[var(--velum-surface)]">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-[3px] border border-[var(--velum-border-strong)] shrink-0"
                      style={{ backgroundColor: sq.color }}
                    />
                    <span className="text-[13px] font-semibold text-[var(--velum-ink)]">{sq.name}</span>
                  </div>
                  <div className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] mt-1">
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
                      className={`p-3 border-l border-[var(--velum-border)] space-y-2 ${
                        overloaded ? 'bg-[var(--velum-danger-soft)]' : ''
                      }`}
                    >
                      {/* Capacity Load Bar */}
                      <div className="flex items-center justify-between tabular-nums text-[11px] ">
                        <span className={overloaded ? 'text-[var(--velum-danger)] font-bold' : 'text-[var(--velum-ink-muted)]'}>
                          {allocated}/{sq.capacityPerSprint} pts
                        </span>
                        {overloaded && (
                          <span className="text-[var(--velum-danger)] uppercase font-semibold">Over</span>
                        )}
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--velum-surface-muted)] overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            overloaded ? 'bg-[var(--velum-danger)]' : 'bg-[var(--velum-ink)]'
                          }`}
                          style={{
                            width: `${Math.min(100, Math.round((allocated / Math.max(1, sq.capacityPerSprint)) * 100))}%`,
                          }}
                        />
                      </div>

                      <div className="space-y-1.5 pt-1">
                        {(cell?.items || []).map((item) => {
                          const isConflict = analysis.conflictItemIds.has(item.id);
                          const cardSurface = resolveAdaptiveSurface(
                            isConflict ? 'var(--block-coral)' : sq.color,
                            isDark,
                            { tintPct: 22, borderTintPct: 38 }
                          );
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => onSelectItem(item.id)}
                              className={`w-full text-left rounded-[8px] px-2.5 py-2 bg-[var(--velum-surface)] text-[var(--velum-ink)] text-[12px] cursor-pointer border transition-colors hover:border-[var(--velum-border-strong)] ${
                                selectedItemId === item.id
                                  ? 'border-[var(--velum-selection-halo)] ring-1 ring-[var(--velum-selection-halo)]'
                                  : 'border-[var(--velum-border)]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1.5 tabular-nums text-[11px] text-[var(--velum-ink-muted)]">
                                <span>{item.key} · {item.points}p</span>
                                {isConflict && (
                                  <span className="w-2 h-2 rounded-full bg-[var(--velum-danger)] shrink-0" title="Blocker overlap" />
                                )}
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
      <div className="rounded-[10px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[15px] font-semibold text-[var(--velum-ink)]">
              Finish-to-Start Dependency Ledger ({analysis.edges.length})
            </h3>
            <p className="text-[12.5px] text-[var(--velum-ink-muted)]">
              Cross-squad handoffs and critical-path blockers evaluated live across all sprints.
            </p>
          </div>
          {analysis.conflictEdges.length > 0 && (
            <button
              type="button"
              data-testid="grid-auto-resolve-btn"
              onClick={onAutoResolve}
              className="calque-btn-primary"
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
                className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] p-3.5 flex items-center justify-between gap-3 text-[12.5px]"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => onSelectItem(from.id)}
                      className="font-semibold text-[var(--velum-ink)] hover:underline underline-offset-2 cursor-pointer"
                    >
                      {from.key} {from.title}
                    </button>
                    <IconArrowRight size={12} className="text-[var(--velum-ink-muted)] shrink-0" />
                    <button
                      type="button"
                      onClick={() => onSelectItem(to.id)}
                      className="font-semibold text-[var(--velum-ink)] hover:underline underline-offset-2 cursor-pointer"
                    >
                      {to.key} {to.title}
                    </button>
                  </div>
                  <div className="text-[11px] text-[var(--velum-ink-muted)]">
                    {squadMap.get(from.squadId)?.name} → {squadMap.get(to.squadId)?.name}
                    {edge.isCrossSquad ? ' · Cross-squad' : ' · Same squad'}
                  </div>
                </div>
                <span
                  className={`tabular-nums text-[11.5px] font-medium px-2 py-0.5 rounded-[5px] shrink-0 ${
                    edge.isConflict
                      ? 'bg-[var(--velum-danger-soft)] text-[var(--velum-danger)]'
                      : 'bg-[var(--velum-surface-muted)] text-[var(--velum-ink-muted)]'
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
  const [tableScrollTop, setTableScrollTop] = useState(0);
  const [tableViewportH, setTableViewportH] = useState(640);
  const tableScrollRef = useRef<HTMLDivElement | null>(null);
  const customFieldDefs = state.customFieldDefs || [];
  const totalColCount = 11 + customFieldDefs.length;

  useEffect(() => {
    const syncH = () => {
      if (tableScrollRef.current) {
        setTableViewportH(tableScrollRef.current.clientHeight || 640);
      }
    };
    syncH();
    window.addEventListener('resize', syncH);
    return () => window.removeEventListener('resize', syncH);
  }, []);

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
  const virtualWin = useMemo(
    () => computeVirtualWindow(sorted.length, tableScrollTop, tableViewportH, 46, 10, 60),
    [sorted.length, tableScrollTop, tableViewportH]
  );
  const visibleRows = useMemo(
    () => sorted.slice(virtualWin.startIdx, virtualWin.endIdx),
    [sorted, virtualWin.startIdx, virtualWin.endIdx]
  );

  return (
    <div
      ref={tableScrollRef}
      onScroll={(e) => setTableScrollTop(e.currentTarget.scrollTop)}
      data-testid="plan-table-view"
      className="flex-1 overflow-auto bg-[var(--velum-bg)] text-[var(--velum-ink)] p-5 space-y-3"
    >
      {/* Bulk Multi-Edit Bar */}
      {selectedArray.length > 0 && (
        <div
          data-testid="table-bulk-toolbar"
          className="rounded-[10px] border border-[var(--velum-border-strong)] bg-[var(--velum-surface)] text-[var(--velum-ink)] shadow-[var(--shadow-l2)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[12px]"
        >
          <span className="font-semibold tabular-nums">
            {selectedArray.length} item{selectedArray.length === 1 ? '' : 's'} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              ariaLabel="Bulk set status"
              compact
              className="w-[132px]"
              value=""
              placeholder="Set Status…"
              onChange={(val) => {
                if (val) applyBulkPatch({ status: val as PlanStatus });
              }}
              options={PLAN_STATUS_ORDER.map((st) => ({
                value: st,
                label: PLAN_STATUS_LABELS[st],
              }))}
            />
            <Select
              ariaLabel="Bulk set priority"
              compact
              className="w-[132px]"
              value=""
              placeholder="Set Priority…"
              onChange={(val) => {
                if (val) applyBulkPatch({ priority: val as PlanPriority });
              }}
              options={(['p0', 'p1', 'p2', 'p3'] as PlanPriority[]).map((p) => ({
                value: p,
                label: PLAN_PRIORITY_LABELS[p],
              }))}
            />
            <Select
              ariaLabel="Bulk set squad"
              compact
              className="w-[140px]"
              value=""
              placeholder="Move Squad…"
              onChange={(val) => {
                if (val) applyBulkPatch({ squadId: val });
              }}
              options={state.squads.map((sq) => ({
                value: sq.id,
                label: sq.name,
              }))}
            />
            {onPromoteToDeck && (
              <button
                type="button"
                data-testid="table-promote-deck-btn"
                onClick={onPromoteToDeck}
                className="calque-btn-primary text-[11.5px]"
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
                className="h-7 px-2.5 rounded-[6px] bg-[var(--velum-danger)] text-white text-[11.5px] font-semibold cursor-pointer"
              >
                Delete
              </button>
            )}
            <button
              type="button"
              onClick={() => setCheckedIds(new Set())}
              className="text-[11.5px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] hover:underline cursor-pointer"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left text-[12.5px]">
          <thead>
            <tr className="bg-[var(--velum-surface-muted)] border-b border-[var(--velum-border)] text-[11px] font-medium text-[var(--velum-ink-muted)]">
              <th className="px-2.5 py-2.5 w-9">
                <CalqueCheckbox
                  ariaLabel="Select all rows"
                  checked={allChecked}
                  onChange={() => {
                    playTactileSound('tick');
                    toggleCheckAll();
                  }}
                />
              </th>
              {(
                [
                  ['key', 'Key'],
                  ['title', 'Work item'],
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
                    className="inline-flex items-center gap-1 hover:text-[var(--velum-ink)] cursor-pointer font-medium"
                  >
                    <span>{label}</span>
                    {sortField === field && <span>{sortAsc ? '↑' : '↓'}</span>}
                  </button>
                </th>
              ))}
              <th className="px-2.5 py-2.5 whitespace-nowrap">ARR</th>
              <th className="px-2.5 py-2.5 whitespace-nowrap">Owner</th>
              {customFieldDefs.map((cf) => (
                <th key={cf.id} className="px-2.5 py-2.5 whitespace-nowrap">
                  {cf.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--velum-border)]">
            {virtualWin.topSpacerPx > 0 && (
              <tr aria-hidden="true" style={{ height: virtualWin.topSpacerPx }}>
                <td colSpan={totalColCount} />
              </tr>
            )}
            {visibleRows.map((item) => {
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
                        ? 'bg-[var(--velum-surface-muted)]'
                        : 'hover:bg-[var(--velum-surface-muted)]/60'
                    }`}
                  >
                  <td className="px-2.5 py-2" onClick={(e) => e.stopPropagation()}>
                    <CalqueCheckbox
                      ariaLabel={`Select ${item.key}`}
                      testId={`table-check-${item.id}`}
                      checked={isChecked}
                      onChange={() => {
                        playTactileSound('tick');
                        toggleCheckOne(item.id);
                      }}
                    />
                  </td>
                  <td className="px-2.5 py-2 tabular-nums text-[11.5px] whitespace-nowrap text-[var(--velum-ink-secondary)]">
                    {item.key}
                    {isConflict && (
                      <span className="ml-1.5 text-[var(--velum-danger)] font-bold" title="Schedule conflict">
                        !
                      </span>
                    )}
                  </td>
                  <td
                    data-testid={`table-title-${item.id}`}
                    className="px-2 py-2 font-medium max-w-[200px]"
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
                        className="w-full bg-[var(--velum-surface)] border border-[var(--velum-accent-brand)] rounded-[5px] px-2 py-1 text-[12px] font-medium text-[var(--velum-ink)] outline-none"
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
                            className="text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] shrink-0 cursor-pointer"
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
                        <div className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] ">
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
                        className="tabular-nums text-[11px] text-[var(--velum-ink-muted)] hover:text-[var(--velum-ink)] cursor-pointer"
                      >
                        ✓ {subProg.done}/{subProg.total} subtasks {expandedSubtaskIds.has(item.id) ? '▾' : '▸'}
                      </button>
                    )}
                  </td>
                  <td className="px-1.5 py-2" onClick={(e) => e.stopPropagation()}>
                    <Select
                      ariaLabel={`Squad for ${item.key}`}
                      compact
                      className="min-w-[100px]"
                      value={item.squadId}
                      onChange={(val) => onUpdateItem(item.id, { squadId: val })}
                      options={state.squads.map((sq) => ({
                        value: sq.id,
                        label: sq.name,
                      }))}
                    />
                  </td>
                  <td className="px-1.5 py-2" onClick={(e) => e.stopPropagation()}>
                    <Select
                      ariaLabel={`Status for ${item.key}`}
                      testId={`table-status-${item.id}`}
                      compact
                      className="min-w-[96px]"
                      value={item.status}
                      onChange={(val) =>
                        onUpdateItem(item.id, { status: val as PlanStatus })
                      }
                      options={PLAN_STATUS_ORDER.map((st) => ({
                        value: st,
                        label: PLAN_STATUS_LABELS[st],
                      }))}
                    />
                  </td>
                  <td className="px-1.5 py-2" onClick={(e) => e.stopPropagation()}>
                    <Select
                      ariaLabel={`Priority for ${item.key}`}
                      compact
                      className="min-w-[88px]"
                      value={item.priority}
                      onChange={(val) =>
                        onUpdateItem(item.id, { priority: val as PlanPriority })
                      }
                      options={(['p0', 'p1', 'p2', 'p3'] as PlanPriority[]).map((p) => ({
                        value: p,
                        label: PLAN_PRIORITY_LABELS[p],
                      }))}
                    />
                  </td>
                  <td
                    className="px-2.5 py-2 tabular-nums text-[11.5px] whitespace-nowrap cursor-pointer hover:bg-[var(--velum-surface-muted)] rounded-[5px]"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingScheduleId(editingScheduleId === item.id ? null : item.id);
                    }}
                    title="Click to edit schedule"
                  >
                    {editingScheduleId === item.id ? (
                      <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                        <span className="text-[11px] text-[var(--velum-ink-muted)]">W</span>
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
                          className="w-10 bg-[var(--velum-surface)] border border-[var(--velum-border)] rounded-[5px] px-1 py-0.5 text-[11px]"
                        />
                        <span className="text-[11px] text-[var(--velum-ink-muted)]">Dur</span>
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
                          className="w-10 bg-[var(--velum-surface)] border border-[var(--velum-border)] rounded-[5px] px-1 py-0.5 text-[11px]"
                        />
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        <span>{formatWeekLabel(item.startWeek, state.quarterStartIso)} ({item.durationWeeks}w)</span>
                        {(() => {
                          const sl = computeBaselineSlip(item);
                          if (!sl.hasBaseline || sl.endSlipWeeks === 0) return null;
                          return (
                            <span
                              className={`text-[10px] font-semibold px-1 py-px rounded-[4px] tabular-nums ${
                                sl.status === 'slipped'
                                  ? 'bg-[var(--velum-danger)]/15 text-[var(--velum-danger)]'
                                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {sl.label}
                            </span>
                          );
                        })()}
                      </div>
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
                      className="w-14 bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] rounded-[6px] px-2 py-1 tabular-nums text-[12px] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
                    />
                  </td>
                  <td className="px-2.5 py-2 tabular-nums text-[11.5px] font-semibold ">
                    {computeRiceScore(item)}
                  </td>
                  <td className="px-2.5 py-2 tabular-nums text-[11.5px] text-[var(--velum-pine)] whitespace-nowrap">
                    {arr > 0 ? formatUsdCompact(arr) : '—'}
                  </td>
                  <td className="px-1.5 py-2" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="text"
                      aria-label={`Owner for ${item.key}`}
                      value={item.owner}
                      onChange={(e) => onUpdateItem(item.id, { owner: e.target.value })}
                      className="w-[74px] bg-[var(--velum-surface)] border border-[var(--velum-border-strong)] rounded-[6px] px-1.5 py-1 text-[11.5px] focus:outline-none focus:border-[var(--velum-accent-brand)] focus:ring-2 focus:ring-[var(--velum-accent-ring)]"
                    />
                  </td>
                  {customFieldDefs.map((cf) => {
                    const rawVal = item.customFields?.[cf.id] ?? '';
                    return (
                      <td key={cf.id} className="px-1.5 py-2" onClick={(e) => e.stopPropagation()}>
                        {cf.type === 'select' && (cf.options || []).length > 0 ? (
                          <Select
                            ariaLabel={`${cf.name} for ${item.key}`}
                            compact
                            className="min-w-[82px]"
                            value={String(rawVal)}
                            placeholder="—"
                            onChange={(val) =>
                              onUpdateItem(item.id, {
                                customFields: { ...(item.customFields || {}), [cf.id]: val },
                              })
                            }
                            options={(cf.options || []).map((opt) => ({ value: opt, label: opt }))}
                          />
                        ) : (
                          <input
                            type={cf.type === 'number' ? 'number' : 'text'}
                            aria-label={`${cf.name} for ${item.key}`}
                            value={String(rawVal)}
                            placeholder="—"
                            onChange={(e) =>
                              onUpdateItem(item.id, {
                                customFields: {
                                  ...(item.customFields || {}),
                                  [cf.id]:
                                    cf.type === 'number'
                                      ? parseFloat(e.target.value || '0') || 0
                                      : e.target.value,
                                },
                              })
                            }
                            className="w-[78px] bg-transparent border border-[var(--velum-border)] rounded-[6px] px-1.5 py-1 text-[11.5px] tabular-nums"
                          />
                        )}
                      </td>
                    );
                  })}
                </tr>
                {expandedSubtaskIds.has(item.id) && (item.subtasks || []).length > 0 && (
                  <tr key={`${item.id}-subtasks-row`} className="bg-[var(--velum-surface-muted)]/60">
                    <td />
                    <td />
                    <td colSpan={totalColCount - 2} className="px-3 py-2 space-y-1.5">
                      <div className="text-[11px] font-medium text-[var(--velum-ink-muted)]">
                        Sub-tasks ({subProg.done}/{subProg.total} completed)
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                        {(item.subtasks || []).map((st) => (
                          <div
                            key={st.id}
                            onClick={(e) => e.stopPropagation()}
                            className="p-1.5 rounded-[6px] bg-[var(--velum-surface)] border border-[var(--velum-border)] text-[11.5px]"
                          >
                            <CalqueCheckbox
                              checked={st.done}
                              onChange={() => {
                                playTactileSound('tick');
                                const updated = (item.subtasks || []).map((s) =>
                                  s.id === st.id ? { ...s, done: !s.done } : s
                                );
                                onUpdateItem(item.id, { subtasks: updated });
                              }}
                              label={
                                <span className={st.done ? 'line-through opacity-50 truncate' : 'truncate'}>
                                  {st.title}
                                </span>
                              }
                            />
                          </div>
                        ))}
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
              );
            })}
            {virtualWin.bottomSpacerPx > 0 && (
              <tr aria-hidden="true" style={{ height: virtualWin.bottomSpacerPx }}>
                <td colSpan={totalColCount} />
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr className="bg-[var(--velum-surface-muted)] border-t border-[var(--velum-border)] tabular-nums text-[11.5px]">
              <td colSpan={4} className="px-3.5 py-3 font-semibold text-[var(--velum-ink)]">
                Roll-Up Summary · {sorted.length} work items
              </td>
              <td colSpan={3} className="px-3.5 py-3 text-[var(--velum-ink-secondary)]">
                {pct}% points shipped · {analysis.conflictEdges.length} active conflicts
              </td>
              <td colSpan={2} className="px-3.5 py-3 font-semibold tabular-nums text-[var(--velum-ink)]">
                {totalPoints} total pts
              </td>
              <td colSpan={2 + customFieldDefs.length} className="px-3.5 py-3 font-semibold text-[var(--velum-pine)] tabular-nums">
                {formatUsdCompact(totalArr)} ARR
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

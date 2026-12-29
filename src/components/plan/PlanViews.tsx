import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleDashed, Diamond, Ellipsis, Plus } from 'lucide-react';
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
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, Popover, PopoverContent, PopoverTrigger, Select, Switch } from '../ui';
import { playTactileSound } from '../../utils/tactileSound';
import { useIsDarkTheme } from '../../hooks/useIsDarkTheme';
import { resolveAdaptiveSurface } from '../../utils/adaptiveCardColor';

function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return count === 1 ? singular : plural;
}

const LANE_TONES = ['mint', 'lilac', 'blue', 'peach'] as const;
type LaneTone = (typeof LANE_TONES)[number];

function getNextToggledStatus(status: PlanStatus): PlanStatus {
  if (status === 'shipped') return 'planned';
  if (status === 'in_progress' || status === 'review') return 'shipped';
  return 'in_progress';
}

function renderPlanStatusGlyph(status: PlanStatus) {
  if (status === 'shipped') {
    return <Check size={11} strokeWidth={2.75} aria-hidden="true" />;
  }
  if (status === 'in_progress') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M 8 1.75 A 6.25 6.25 0 0 0 8 14.25 Z" fill="currentColor" />
      </svg>
    );
  }
  if (status === 'review') {
    return (
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.75" />
      </svg>
    );
  }
  return <CircleDashed size={16} strokeWidth={1.6} aria-hidden="true" />;
}

interface BarRect { x: number; y: number; w: number; h: number; }

function buildRoundedOrthogonalPath(rawPoints: Array<[number, number]>, radius = 6): string {
  const points: Array<[number, number]> = [];
  for (const pt of rawPoints) {
    const prev = points[points.length - 1];
    if (!prev || Math.abs(prev[0] - pt[0]) > 0.5 || Math.abs(prev[1] - pt[1]) > 0.5) {
      points.push(pt);
    }
  }
  if (points.length < 2) return '';
  let d = `M ${points[0][0]} ${points[0][1]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];
    const dx1 = curr[0] - prev[0];
    const dy1 = curr[1] - prev[1];
    const dx2 = next[0] - curr[0];
    const dy2 = next[1] - curr[1];
    const len1 = Math.hypot(dx1, dy1);
    const len2 = Math.hypot(dx2, dy2);
    if (len1 < 0.5 || len2 < 0.5) continue;
    const r = Math.min(radius, len1 / 2, len2 / 2);
    const p1x = curr[0] - (dx1 / len1) * r;
    const p1y = curr[1] - (dy1 / len1) * r;
    const p2x = curr[0] + (dx2 / len2) * r;
    const p2y = curr[1] + (dy2 / len2) * r;
    d += ` L ${p1x} ${p1y} Q ${curr[0]} ${curr[1]} ${p2x} ${p2y}`;
  }
  const last = points[points.length - 1];
  d += ` L ${last[0]} ${last[1]}`;
  return d;
}

function buildOrthogonalConnectorPath(from: BarRect, to: BarRect, maxX: number): string {
  const fromRight = from.x + from.w;
  const fromBottom = from.y + from.h;
  const fromTop = from.y;
  const fromCy = from.y + from.h / 2;
  const toCy = to.y + to.h / 2;
  const goingDown = to.y > from.y;
  const clampX = (x: number) => Math.max(4, Math.min(maxX - 4, x));

  // Same horizontal band
  if (Math.abs(fromCy - toCy) < 4) {
    if (to.x > fromRight + 2) {
      return buildRoundedOrthogonalPath([[fromRight, fromCy], [to.x - 1, toCy]], 0);
    }
    const dropY = fromBottom + 10;
    return buildRoundedOrthogonalPath([
      [clampX(fromRight - 10), fromBottom],
      [clampX(fromRight - 10), dropY],
      [clampX(to.x - 10), dropY],
      [clampX(to.x - 10), toCy],
      [to.x - 1, toCy],
    ]);
  }

  // Straight vertical drop/rise when target shares horizontal overlap with predecessor (Plan.png QA pass -> Publish)
  const overlapStart = Math.max(from.x + 12, to.x + 12);
  const overlapEnd = Math.min(fromRight - 12, to.x + to.w - 12);
  const targetStartsNearRightEdge = to.x >= from.x + 18 && to.x <= fromRight + 14;
  if (goingDown) {
    if (to.x >= fromRight + 16) {
      const stepX = clampX(fromRight + 4);
      return buildRoundedOrthogonalPath([
        [fromRight, fromCy],
        [stepX, fromCy],
        [stepX, toCy],
        [to.x - 1, toCy],
      ]);
    }
    if (targetStartsNearRightEdge && to.x - from.x >= 26) {
      // Plan.png signature rounded L-elbow: exits bottom of predecessor, curves right into left edge of target
      const exitX = clampX(Math.min(fromRight - 10, Math.max(from.x + 10, to.x - 12)));
      return buildRoundedOrthogonalPath([
        [exitX, fromBottom],
        [exitX, toCy],
        [to.x - 1, toCy],
      ]);
    }
    if (overlapEnd >= overlapStart) {
      const vx = Math.round((overlapStart + overlapEnd) / 2);
      return buildRoundedOrthogonalPath([
        [vx, fromBottom],
        [vx, to.y - 1],
      ], 0);
    }
    const exitX = clampX(from.x + Math.min(18, from.w / 2));
    const midY = fromBottom + 10;
    const entryX = clampX(to.x - 12);
    return buildRoundedOrthogonalPath([
      [exitX, fromBottom],
      [exitX, midY],
      [entryX, midY],
      [entryX, toCy],
      [to.x - 1, toCy],
    ]);
  }

  // Going upward across lanes
  if (to.x >= fromRight + 16) {
    const stepX = clampX(fromRight + 4);
    return buildRoundedOrthogonalPath([
      [fromRight, fromCy],
      [stepX, fromCy],
      [stepX, toCy],
      [to.x - 1, toCy],
    ]);
  }
  if (targetStartsNearRightEdge && to.x - from.x >= 26) {
    const exitX = clampX(Math.min(fromRight - 10, Math.max(from.x + 10, to.x - 12)));
    return buildRoundedOrthogonalPath([
      [exitX, fromTop],
      [exitX, toCy],
      [to.x - 1, toCy],
    ]);
  }
  if (overlapEnd >= overlapStart) {
    const vx = Math.round((overlapStart + overlapEnd) / 2);
    return buildRoundedOrthogonalPath([
      [vx, fromTop],
      [vx, to.y + to.h + 1],
    ], 0);
  }
  const exitX = clampX(from.x + Math.min(18, from.w / 2));
  const midY = fromTop - 10;
  const entryX = clampX(to.x - 12);
  return buildRoundedOrthogonalPath([
    [exitX, fromTop],
    [exitX, midY],
    [entryX, midY],
    [entryX, toCy],
    [to.x - 1, toCy],
  ]);
}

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
  onToggleCriticalPath?: () => void;
  onQuickAdd: (squadId: string, startWeek: number) => void;
}

const LANE_HEADER_PX = 32;
const BAR_H_PX = 24;
const DAY_MS = 86_400_000;
const WEEK_LABEL = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const MONTH_LABEL = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });

const ROADMAP_ZOOMS = [
  { id: 's', label: 'Compact', weeks: 7 },
  { id: 'm', label: 'Weeks', weeks: 4.1 },
  { id: 'l', label: 'Wide', weeks: 2.5 },
] as const;
type RoadmapZoom = (typeof ROADMAP_ZOOMS)[number];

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
  onToggleCriticalPath,
  onQuickAdd,
}: PlanRoadmapViewProps) {
  const [zoom, setZoom] = useState<RoadmapZoom>(ROADMAP_ZOOMS[1]);
  const [showBaseline, setShowBaseline] = useState<boolean>(true);
  const [showHeatmap, setShowHeatmap] = useState<boolean>(false);
  const [collapsedSquads, setCollapsedSquads] = useState<Set<string>>(() => new Set());
  const [holidaysOpen, setHolidaysOpen] = useState<boolean>(false);
  const [holidayLabel, setHolidayLabel] = useState<string>('');
  const [holidayStartWeek, setHolidayStartWeek] = useState<number>(4);
  const [holidayDuration, setHolidayDuration] = useState<number>(1);
  const [holidayKind, setHolidayKind] = useState<PlanHoliday['kind']>('holiday');
  const [scrollTop, setScrollTop] = useState<number>(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [viewport, setViewport] = useState({ width: 1000, height: 720 });
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 639px)').matches);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const media = window.matchMedia('(max-width: 639px)');
    const measure = () => {
      setViewport({ width: container.clientWidth, height: container.clientHeight });
      setCompact(media.matches);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(container);
    media.addEventListener('change', measure);
    measure();
    return () => {
      observer.disconnect();
      media.removeEventListener('change', measure);
    };
  }, []);
  const squadRailPx = compact ? 168 : Math.min(416, Math.max(216, Math.round(viewport.width * 0.31)));
  const showEndDate = squadRailPx >= 320;
  const rowHeight = compact ? 44 : 40;
  const weekColPx = compact
    ? Math.max(76, Math.round((viewport.width - squadRailPx) / (zoom.id === 's' ? 3.5 : zoom.id === 'm' ? 2.4 : 1.6)))
    : Math.max(62, Math.round((viewport.width - squadRailPx) / zoom.weeks));
  const hasDailyLabels = weekColPx >= 119;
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
      rows: { item: PlanItem; y: number; endWeek: number }[];
      span: { left: number; width: number } | null;
    }[] = [];
    const itemRects = new Map<string, { x: number; y: number; w: number; h: number }>();

    let cursorY = 0;
    for (const squad of state.squads) {
      const squadItems = items
        .filter((i) => i.squadId === squad.id && i.status !== 'triage')
        .sort((a, b) => a.startWeek - b.startWeek || a.key.localeCompare(b.key));
      const isCollapsed = collapsedSquads.has(squad.id);
      const headerHeight = (compact ? 44 : LANE_HEADER_PX) + (showHeatmap && !isCollapsed ? 24 : 0);
      const rows = (isCollapsed ? [] : squadItems).map((item, idx) => {
        const effectiveStart =
          dragPreview && dragPreview.itemId === item.id ? dragPreview.startWeek : item.startWeek;
        const effectiveDur =
          dragPreview && dragPreview.itemId === item.id ? dragPreview.durationWeeks : item.durationWeeks;
        const rowTop = cursorY + headerHeight + idx * rowHeight;
        const y = rowTop + (rowHeight - BAR_H_PX) / 2;
        const x = effectiveStart * weekColPx + 4;
        const w = Math.max(weekColPx - 8, effectiveDur * weekColPx - 8);
        itemRects.set(item.id, { x, y, w, h: BAR_H_PX });
        return { item, y: rowTop, endWeek: effectiveStart + effectiveDur };
      });
      const height = headerHeight + rows.length * rowHeight;
      let start = Infinity, end = 0;
      for (const task of squadItems) {
        const rect = itemRects.get(task.id);
        start = Math.min(start, rect?.x ?? task.startWeek * weekColPx + 4);
        end = Math.max(end, rect ? rect.x + rect.w : (task.startWeek + task.durationWeeks) * weekColPx - 4);
      }
      const span = end > start ? { left: start, width: end - start } : null;
      lanes.push({ squad, yTop: cursorY, height, rows, span });
      cursorY += height;
    }

    return { lanes, itemRects, totalHeight: Math.max(320, cursorY) };
  }, [state.squads, items, dragPreview, weekColPx, rowHeight, compact, showHeatmap, collapsedSquads]);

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

  const totalActiveBars = layout.itemRects.size;
  const firstVisibleWeek = Math.floor(scrollLeft / weekColPx);
  const visibleWeeks = Math.max(1, Math.floor((viewport.width - squadRailPx) / weekColPx));
  const visibleDate = getWeekStartDate(firstVisibleWeek, state.quarterStartIso);
  const weekStarts = useMemo(
    () => Array.from({ length: totalWeeks }, (_, week) => getWeekStartDate(week, state.quarterStartIso)),
    [state.quarterStartIso, totalWeeks]
  );
  const today = new Date().toISOString().slice(0, 10);
  const scrollToWeek = (week: number) => {
    scrollContainerRef.current?.scrollTo({
      left: Math.max(0, week * weekColPx),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    });
  };
  const handleZoom = (option: RoadmapZoom) => {
    const targetColumnWidth = compact
      ? Math.max(76, Math.round((viewport.width - squadRailPx) / (option.id === 's' ? 3.5 : option.id === 'm' ? 2.4 : 1.6)))
      : Math.max(62, Math.round((viewport.width - squadRailPx) / option.weeks));
    setZoom(option);
    requestAnimationFrame(() => scrollContainerRef.current?.scrollTo({
      left: firstVisibleWeek * targetColumnWidth,
      behavior: 'instant',
    }));
  };

  return (
    <section className="plan-roadmap" data-testid="plan-roadmap-view" aria-label="Roadmap timeline">
      <div className="plan-roadmap-controls">
        <div className="plan-calendar-controls">
          <Button
            size="sm"
            data-testid="roadmap-jump-today-btn"
            disabled={todayOffsetWeeks === null}
            title={todayOffsetWeeks === null ? 'Today is outside this board’s timeline' : 'Jump to today'}
            onClick={() => todayOffsetWeeks !== null && scrollToWeek(Math.floor(todayOffsetWeeks) - 1)}
          >
            Today
          </Button>
          <Button size="icon" onClick={() => scrollToWeek(firstVisibleWeek - visibleWeeks)} disabled={scrollLeft < 1} aria-label="Previous weeks">
            <ChevronLeft size={16} aria-hidden="true" />
          </Button>
          <Button
            size="icon"
            onClick={() => scrollToWeek(firstVisibleWeek + visibleWeeks)}
            disabled={scrollLeft + viewport.width >= squadRailPx + timelineWidth - 2}
            aria-label="Next weeks"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </Button>
          <span className="plan-calendar-month tabular-nums">{MONTH_LABEL.format(visibleDate)}</span>
        </div>

        <div className="plan-calendar-controls plan-calendar-tools">
          {onToggleCriticalPath && (
            <div className="plan-critical-path">
              <label htmlFor="plan-critical-path">Critical path</label>
              <Switch id="plan-critical-path" data-testid="plan-critical-path-toggle" checked={state.showCriticalPath} onCheckedChange={onToggleCriticalPath} />
            </div>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" className="plan-roadmap-scale" aria-label={`Timeline zoom: ${zoom.label}`}>
                {zoom.label} <ChevronDown size={14} aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {ROADMAP_ZOOMS.map((option) => (
                <DropdownMenuItem key={option.id} data-testid={`roadmap-zoom-${option.id}`} onSelect={() => handleZoom(option)}>
                  {option.label}
                  {zoom.id === option.id && <Check size={14} className="ml-auto" aria-hidden="true" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="Timeline options" title="Timeline options">
                <Ellipsis size={18} aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {onUpdateState && <DropdownMenuItem data-testid="roadmap-baseline-btn" onSelect={handleLockBaseline}>{hasBaseline ? 'Update baseline' : 'Lock baseline'}</DropdownMenuItem>}
              {hasBaseline && (
                <DropdownMenuItem data-testid="roadmap-baseline-toggle" onSelect={() => setShowBaseline((value) => !value)}>
                  {showBaseline ? 'Hide baseline' : 'Show baseline'}
                </DropdownMenuItem>
              )}
              {hasBaseline && onUpdateState && <DropdownMenuItem data-testid="roadmap-baseline-clear-btn" onSelect={handleClearBaseline}>Clear baseline</DropdownMenuItem>}
              <DropdownMenuItem data-testid="roadmap-heatmap-btn" onSelect={() => setShowHeatmap((value) => !value)}>
                {showHeatmap ? 'Hide capacity heatmap' : 'Show capacity heatmap'}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          {onUpdateState && (
            <Popover open={holidaysOpen} onOpenChange={setHolidaysOpen}>
              <PopoverTrigger asChild>
                <Button variant="ghost" size="icon" data-testid="roadmap-holidays-btn" aria-label="Holidays and out of office" title="Holidays and out of office">
                  <CalendarDays size={17} strokeWidth={1.75} aria-hidden="true" />
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" data-testid="roadmap-holidays-popover" className="space-y-2.5 text-[12px]">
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
                      aria-label="Calendar block label"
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

              </PopoverContent>
            </Popover>
          )}
        </div>
      </div>

      <div
        ref={scrollContainerRef}
        className="plan-roadmap-scroll plan-thin-scroll"
        tabIndex={0}
        aria-label="Scrollable timeline"
        onScroll={(event) => {
          setScrollTop(event.currentTarget.scrollTop);
          setScrollLeft(event.currentTarget.scrollLeft);
        }}
      >
        <div className="plan-roadmap-grid" style={{ width: squadRailPx + timelineWidth }}>
          <div className="plan-roadmap-head">
            <div className="plan-roadmap-task-heading" style={{ width: squadRailPx }} title={state.quarterLabel}>
              Task name
              {showEndDate && <span className="plan-end-date">End date</span>}
            </div>
            <div className="plan-roadmap-dates" style={{ width: timelineWidth }}>
              {weekStarts.map((date, week) => {
                const endDate = new Date(date.getTime() + 6 * DAY_MS);
                const weekContainsToday = todayOffsetWeeks !== null && Math.floor(todayOffsetWeeks) === week;
                const range = date.getUTCMonth() === endDate.getUTCMonth()
                  ? `${WEEK_LABEL.format(date)}–${endDate.getUTCDate()}`
                  : `${WEEK_LABEL.format(date)}–${WEEK_LABEL.format(endDate)}`;
                return (
                  <div key={week} className="plan-roadmap-week" style={{ width: weekColPx }}>
                    <div className="plan-week-name" title={formatWeekLabel(week, state.quarterStartIso)}>{hasDailyLabels ? range : WEEK_LABEL.format(date)}</div>
                    {hasDailyLabels ? (
                      <div className="plan-week-days">
                        {Array.from({ length: 7 }, (_, day) => {
                          const value = new Date(date.getTime() + day * DAY_MS);
                          const isToday = value.toISOString().slice(0, 10) === today;
                          return <span key={day} data-testid={isToday ? 'roadmap-today-badge' : undefined} data-today={isToday || undefined} aria-current={isToday ? 'date' : undefined}>{value.getUTCDate()}</span>;
                        })}
                      </div>
                    ) : (
                      <div className="plan-week-number" data-today={weekContainsToday || undefined} data-testid={weekContainsToday ? 'roadmap-today-badge' : undefined}>
                        {weekContainsToday ? 'Today' : `Week ${week + 1}`}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="plan-roadmap-body">
            <div className="plan-roadmap-task-rail" style={{ width: squadRailPx }}>
              {layout.lanes.map((lane) => {
                const collapsed = collapsedSquads.has(lane.squad.id);
                const dropTarget = dragStateRef.current?.mode === 'move' && dragPreview?.targetSquadId === lane.squad.id && dragStateRef.current.origSquadId !== lane.squad.id;
                return (
                  <div key={lane.squad.id} data-testid={`roadmap-squad-lane-${lane.squad.id}`} className="plan-roadmap-lane" data-drop-target={dropTarget || undefined} style={{ height: lane.height }}>
                    <div className="plan-lane-heading">
                      <button
                        type="button"
                        className="plan-lane-toggle"
                        title={`${lane.squad.name} · ${lane.squad.capacityPerSprint} ${pluralize(lane.squad.capacityPerSprint, 'point')} per sprint`}
                        aria-expanded={!collapsed}
                        aria-controls={`plan-lane-rows-${lane.squad.id}`}
                        onClick={() => setCollapsedSquads((previous) => {
                          const next = new Set(previous);
                          if (next.has(lane.squad.id)) next.delete(lane.squad.id);
                          else next.add(lane.squad.id);
                          return next;
                        })}
                      >
                        <ChevronDown size={15} strokeWidth={1.75} aria-hidden="true" />
                        <span className="truncate">{lane.squad.name}</span>
                      </button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="plan-lane-add"
                        data-testid={`roadmap-quick-add-${lane.squad.id}`}
                        aria-label={`Add task in ${lane.squad.name}`}
                        onClick={() => onQuickAdd(lane.squad.id, firstVisibleWeek)}
                      >
                        <Plus size={14} aria-hidden="true" />
                      </Button>
                    </div>
                    <div id={`plan-lane-rows-${lane.squad.id}`} hidden={collapsed}>
                      {showHeatmap && (
                        <div data-testid={`roadmap-heatmap-${lane.squad.id}`} className="plan-lane-heatmap" aria-label={`Capacity per sprint: ${lane.squad.capacityPerSprint} ${pluralize(lane.squad.capacityPerSprint, 'point')}`}>
                          {(heatmapBySquad.get(lane.squad.id) || []).map((cell) => (
                            <span key={cell.sprintId} data-severity={cell.severity} title={`${cell.sprintLabel}: ${cell.allocatedPoints}/${cell.capacity} ${pluralize(cell.capacity, 'point')} (${cell.utilizationPct}%)`}>{cell.sprintLabel}</span>
                          ))}
                        </div>
                      )}
                      {lane.rows.map(({ item, endWeek }) => {
                        const matched = !dimNonMatching || matchedItemIds?.has(item.id);
                        const status = PLAN_STATUS_LABELS[item.status];
                        const nextStatus = getNextToggledStatus(item.status);
                        return (
                          <div
                            key={item.id}
                            className="plan-task-row"
                            style={{ height: rowHeight }}
                            data-selected={selectedItemId === item.id || undefined}
                            data-dimmed={!matched || undefined}
                            onMouseEnter={() => setHoveredItemId(item.id)}
                            onMouseLeave={() => setHoveredItemId(null)}
                          >
                            <button
                              type="button"
                              className="plan-task-status-btn"
                              data-status={item.status}
                              data-testid={`roadmap-status-toggle-${item.id}`}
                              aria-label={`Mark ${item.key} ${item.title} as ${PLAN_STATUS_LABELS[nextStatus]} (currently ${status})`}
                              title={`${status} — click to mark ${PLAN_STATUS_LABELS[nextStatus]}`}
                              onClick={(event) => {
                                event.stopPropagation();
                                playTactileSound('tick');
                                onUpdateItem(item.id, { status: nextStatus });
                              }}
                            >
                              <span className="plan-task-status-dot">
                                {renderPlanStatusGlyph(item.status)}
                              </span>
                            </button>
                            <button
                              type="button"
                              className="plan-task-open-btn"
                              aria-current={selectedItemId === item.id ? 'true' : undefined}
                              onClick={() => onSelectItem(item.id)}
                              title={`${item.key} · ${item.title} · ${status}`}
                            >
                              <span className={showEndDate ? 'sr-only' : 'plan-task-key tabular-nums'}>{item.key}</span>
                              <span className="plan-task-name truncate">{item.title}</span>
                              {showEndDate && (
                                <span className="plan-end-date">
                                  {WEEK_LABEL.format(getWeekStartDate(endWeek, state.quarterStartIso).getTime() - DAY_MS)}
                                </span>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              ref={canvasRef}
              className="plan-roadmap-canvas"
              style={{ width: timelineWidth, height: layout.totalHeight, '--plan-day-width': `${weekColPx / 7}px` } as React.CSSProperties}
            >
              <div className="plan-roadmap-gridlines" aria-hidden="true">
                {weekStarts.map((date, week) => {
                  const holiday = holidayWeeksMap.get(week)?.[0];
                  return (
                    <div key={date.getTime()} className="plan-roadmap-week-grid" style={{ width: weekColPx }} data-block={holiday?.kind}>
                      {holiday?.startWeek === week && (
                        <span data-testid={`roadmap-holiday-band-${holiday.id}`} className="plan-holiday-label">{holiday.label}</span>
                      )}
                    </div>
                  );
                })}
              </div>

              {layout.lanes.map((lane) => (
                <React.Fragment key={lane.squad.id}>
                  <div className="plan-roadmap-lane-band" style={{ top: lane.yTop, height: (compact ? 44 : LANE_HEADER_PX) + (showHeatmap && !collapsedSquads.has(lane.squad.id) ? 24 : 0) }}>
                    {lane.span && <span aria-hidden="true" className="plan-group-range" style={{ ...lane.span, backgroundColor: lane.squad.color || 'var(--velum-accent-brand)' }} />}
                  </div>
                  {lane.rows.map(({ item, y }) => (
                    <div key={item.id} className="plan-roadmap-row-band" data-selected={item.id === selectedItemId || undefined} data-hovered={item.id === hoveredItemId || undefined} style={{ top: y, height: rowHeight }} />
                  ))}
                </React.Fragment>
              ))}

              {todayOffsetWeeks !== null && (
                <div className="plan-roadmap-today" data-testid="roadmap-today-line" style={{ left: (Math.floor(todayOffsetWeeks * 7) + 0.5) * weekColPx / 7 }} aria-hidden="true" />
              )}

              <svg
                width={timelineWidth}
                height={layout.totalHeight}
                className="absolute inset-0 pointer-events-none z-10 overflow-visible"
                aria-hidden="true"
              >
                <defs>
                  <marker id="planArrowOk" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto">
                    <path d="M 0.5 1 L 7 4 L 0.5 7 z" fill="var(--velum-ink-muted)" />
                  </marker>
                  <marker id="planArrowCrit" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto">
                    <path d="M 0.5 1 L 7 4 L 0.5 7 z" fill="var(--velum-ink-secondary)" />
                  </marker>
                  <marker id="planArrowConflict" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5.5" markerHeight="5.5" orient="auto">
                    <path d="M 0.5 1 L 7 4 L 0.5 7 z" fill="var(--velum-danger)" />
                  </marker>
                </defs>
                {analysis.edges.map((edge) => {
                  const from = layout.itemRects.get(edge.fromId);
                  const to = layout.itemRects.get(edge.toId);
                  if (!from || !to) return null;
                  const d = buildOrthogonalConnectorPath(from, to, timelineWidth);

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
                    ? 'var(--velum-ink-secondary)'
                    : 'var(--velum-ink-muted)';
                  const marker = edge.isConflict
                    ? 'url(#planArrowConflict)'
                    : isCrit || isConnectedToActive
                    ? 'url(#planArrowCrit)'
                    : 'url(#planArrowOk)';
                  const edgeOpacity = isEdgeDimmed
                    ? 0.12
                    : isConnectedToActive
                    ? 0.92
                    : edge.isConflict
                    ? 0.78
                    : isCrit
                    ? 0.72
                    : 0.58;

                  return (
                    <path
                      key={`${edge.fromId}-${edge.toId}`}
                      d={d}
                      fill="none"
                      stroke={stroke}
                      strokeOpacity={edgeOpacity}
                      strokeWidth={edge.isConflict ? 1.3 : isCrit || isConnectedToActive ? 1.3 : 1.15}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={edge.isConflict ? '4 3' : undefined}
                      markerEnd={marker}
                    />
                  );
                })}
                {wireDrag && (
                  <path
                    d={buildRoundedOrthogonalPath([
                      [wireDrag.fromX, wireDrag.fromY],
                      [wireDrag.fromX + (wireDrag.currX - wireDrag.fromX) / 2, wireDrag.fromY],
                      [wireDrag.fromX + (wireDrag.currX - wireDrag.fromX) / 2, wireDrag.currY],
                      [wireDrag.currX, wireDrag.currY],
                    ])}
                    fill="none"
                    stroke={wireDrag.isCycleValid ? 'var(--velum-pine)' : 'var(--velum-danger)'}
                    strokeWidth={1.6}
                    strokeDasharray="5 3"
                    markerEnd={wireDrag.isCycleValid ? 'url(#planArrowCrit)' : 'url(#planArrowConflict)'}
                  />
                )}
              </svg>

              {layout.lanes.flatMap((lane, laneIdx) => lane.rows.map(({ item, y }) => {
                if (totalActiveBars > 60 && (y + rowHeight < scrollTop - 160 || y > scrollTop + viewport.height + 160)) return null;
                const rect = layout.itemRects.get(item.id);
                if (!rect) return null;
                const selected = selectedItemId === item.id;
                const conflict = analysis.conflictItemIds.has(item.id);
                const critical = state.showCriticalPath && analysis.criticalItemIds.has(item.id);
                const dimmed = dimNonMatching && !matchedItemIds?.has(item.id);
                const dragging = dragPreview?.itemId === item.id;
                const milestone = item.kind === 'milestone'
                  ? evaluateMilestoneCountdown(item, state.items, state.quarterStartIso)
                  : null;
                const slip = showBaseline && hasBaseline ? computeBaselineSlip(item) : null;
                const subtaskProgress = computeSubtaskProgress(item);
                const assignees = computeGanttAvatarStack(item, 2);
                const progress = item.status === 'shipped' ? 100 : milestone?.readinessPct ?? subtaskProgress.pct;
                const movedSquad = dragging && dragPreview.targetSquadId !== item.squadId ? squadMap.get(dragPreview.targetSquadId) : null;
                const tone: LaneTone | 'rose' = conflict ? 'rose' : LANE_TONES[laneIdx % LANE_TONES.length];
                const durationLabel = `${item.durationWeeks} ${pluralize(item.durationWeeks, 'week')}`;
                const pointsLabel = `${item.points} ${pluralize(item.points, 'point')}`;
                const detail = `${item.key} · ${item.title}
${item.owner || 'Unassigned'} · ${pointsLabel} · ${PLAN_STATUS_LABELS[item.status]} · ${formatWeekLabel(item.startWeek, state.quarterStartIso)} (${durationLabel})${slip?.hasBaseline ? ` · Baseline: ${slip.label}` : ''}
←/→ move week · Shift+←/→ resize · Drag vertically to change squad`;

                return (
                  <React.Fragment key={item.id}>
                    {slip?.hasBaseline && (slip.startSlipWeeks !== 0 || slip.endSlipWeeks !== 0) && (
                      <div
                        data-testid={`roadmap-baseline-ghost-${item.id}`}
                        className="plan-baseline-ghost"
                        style={{
                          left: slip.baselineStartWeek * weekColPx + 4,
                          top: rect.y + rect.h + 1,
                          width: Math.max(weekColPx - 8, slip.baselineDurationWeeks * weekColPx - 8),
                        }}
                        aria-hidden="true"
                      />
                    )}
                    <div
                      className="plan-gantt-bar"
                      data-tone={tone}
                      data-selected={selected || undefined}
                      data-dimmed={dimmed || undefined}
                      data-dragging={dragging || undefined}
                      data-critical={critical || undefined}
                      data-conflict={conflict || undefined}
                      data-wire-target={wireDrag?.hoverTargetId === item.id ? (wireDrag.isCycleValid ? 'valid' : 'invalid') : undefined}
                      style={{ left: rect.x, top: rect.y, width: rect.w, height: rect.h }}
                      onMouseEnter={() => setHoveredItemId(item.id)}
                      onMouseLeave={() => setHoveredItemId(null)}
                    >
                      <button
                        type="button"
                        data-testid={`roadmap-bar-${item.id}`}
                        className="plan-gantt-bar-button"
                        title={detail}
                        aria-label={`${item.key} ${item.title}, ${PLAN_STATUS_LABELS[item.status]}, ${durationLabel}`}
                        onPointerDown={(event) => handleBarPointerDown(event, item, 'move')}
                        onPointerMove={handleBarPointerMove}
                        onPointerUp={handleBarPointerUp}
                        onPointerCancel={() => {
                          dragStateRef.current = null;
                          suppressNextClickRef.current = false;
                          setDragPreview(null);
                        }}
                        onClick={(event) => {
                          if (suppressNextClickRef.current) {
                            suppressNextClickRef.current = false;
                            return;
                          }
                          event.currentTarget.focus({ preventScroll: true });
                          onSelectItem(item.id);
                        }}
                        onKeyDown={(event) => {
                          if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
                          event.preventDefault();
                          event.stopPropagation();
                          const direction = event.key === 'ArrowRight' ? 1 : -1;
                          if (event.shiftKey && item.kind !== 'milestone') {
                            onUpdateItem(item.id, { durationWeeks: Math.max(1, Math.min(16, item.durationWeeks + direction)) });
                          } else {
                            onUpdateItem(item.id, { startWeek: Math.max(0, Math.min(totalWeeks - 1, item.startWeek + direction)) });
                          }
                        }}
                      >
                        {progress > 0 && (
                          <span className="plan-gantt-progress" style={{ width: `${progress}%` }} aria-hidden="true" />
                        )}
                        {!milestone && assignees.badges.length > 0 && (
                          <span className="plan-gantt-assignees" aria-label={`Assigned to ${assignees.badges.map((assignee) => assignee.name).join(', ')}`}>
                            {assignees.badges.map((assignee) => (
                              <span key={assignee.name} title={assignee.name} className="plan-gantt-assignee" style={{ backgroundColor: assignee.color }}>{assignee.initials}</span>
                            ))}
                            {assignees.overflowCount > 0 && <span className="plan-gantt-assignee tabular-nums">+{assignees.overflowCount}</span>}
                          </span>
                        )}
                        {milestone && (
                          <span className="plan-milestone-label tabular-nums" data-testid={`roadmap-milestone-countdown-${item.id}`} title={`Milestone readiness: ${milestone.readinessPct}%`}>
                            <Diamond size={10} fill="currentColor" aria-hidden="true" />
                            {milestone.countdownLabel}
                          </span>
                        )}
                        {slip?.hasBaseline && slip.endSlipWeeks !== 0 && (
                          <span data-testid={`roadmap-slip-badge-${item.id}`} className="plan-slip-badge tabular-nums" data-slipped={slip.status === 'slipped' || undefined}>{slip.label}</span>
                        )}
                      </button>
                      {dragging && (
                        <span className="plan-gantt-drag-label tabular-nums" data-testid={`roadmap-duration-pill-${item.id}`}>
                          W{dragPreview.startWeek + 1}–{dragPreview.startWeek + dragPreview.durationWeeks} · {dragPreview.durationWeeks}w{movedSquad ? ` · ${movedSquad.name}` : ''}
                        </span>
                      )}
                      {item.kind !== 'milestone' && (['resize-left', 'resize'] as const).map((mode) => (
                        <div
                          key={mode}
                          data-testid={`roadmap-bar-${mode}-${item.id}`}
                          data-edge={mode}
                          className="plan-gantt-resize"
                          title={mode === 'resize-left' ? 'Drag to adjust start week' : 'Drag to adjust duration'}
                          onPointerDown={(event) => handleBarPointerDown(event, item, mode)}
                          onPointerMove={handleBarPointerMove}
                          onPointerUp={handleBarPointerUp}
                          onPointerCancel={() => {
                            dragStateRef.current = null;
                            suppressNextClickRef.current = false;
                            setDragPreview(null);
                          }}
                        />
                      ))}
                      <button
                        type="button"
                        data-testid={`roadmap-wire-port-${item.id}`}
                        className="plan-gantt-wire"
                        title="Drag to link a dependency, or press Enter to open task details"
                        aria-label={`Connect dependency from ${item.key}`}
                        onPointerDown={(event) => handleWirePortPointerDown(event, item)}
                        onPointerMove={handleWirePortPointerMove}
                        onPointerUp={handleWirePortPointerUp}
                        onPointerCancel={() => setWireDrag(null)}
                        onClick={(event) => { if (event.detail === 0) onSelectItem(item.id); }}
                      />
                    </div>
                  </React.Fragment>
                );
              }))}
            </div>
          </div>
        </div>
      </div>
    </section>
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
      className="flex-1 overflow-auto plan-thin-scroll bg-[var(--velum-bg)] text-[var(--velum-ink)] p-4 sm:p-5 space-y-4"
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
                            if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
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
                                  ✓ {computeSubtaskProgress(item).done}/{computeSubtaskProgress(item).total} {pluralize(computeSubtaskProgress(item).total, 'task')}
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
      className="flex-1 overflow-auto plan-thin-scroll bg-[var(--velum-bg)] text-[var(--velum-ink)] p-4 sm:p-5 space-y-5"
    >
      {/* Squad × Sprint PI Matrix */}
      <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-x-auto plan-thin-scroll">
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
              className="calque-btn-secondary"
            >
              <IconCheck size={14} />
              <span>Auto-Resolve {analysis.conflictEdges.length} {pluralize(analysis.conflictEdges.length, 'Conflict')}</span>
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
      className="flex-1 overflow-auto plan-thin-scroll bg-[var(--velum-bg)] text-[var(--velum-ink)] p-4 sm:p-5 space-y-3"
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
                className="calque-btn-secondary text-[11.5px]"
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

      <div className="rounded-[8px] border border-[var(--velum-border)] bg-[var(--velum-surface)] overflow-x-auto plan-thin-scroll">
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
                    tabIndex={0}
                    aria-label={`Open ${item.key} ${item.title}`}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
                      event.preventDefault();
                      onSelectItem(item.id);
                    }}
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
                    onClick={(event) => event.stopPropagation()}
                  >
                    {editingTitleId === item.id ? (
                      <input
                        autoFocus
                        data-testid={`table-title-input-${item.id}`}
                        aria-label={`Title for ${item.key}`}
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
                        <button
                          type="button"
                          className="min-w-0 truncate text-left hover:underline cursor-pointer"
                          title="Edit title"
                          aria-label={`Edit title for ${item.key}: ${item.title}`}
                          onClick={() => {
                            setEditingTitleId(item.id);
                            setEditingTitleDraft(item.title);
                          }}
                        >
                          {item.kind === 'milestone' ? `◆ ${item.title}` : item.title}
                        </button>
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
                        ✓ {subProg.done}/{subProg.total} {pluralize(subProg.total, 'subtask')} {expandedSubtaskIds.has(item.id) ? '▾' : '▸'}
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
                Roll-Up Summary · {sorted.length} {pluralize(sorted.length, 'work item')}
              </td>
              <td colSpan={3} className="px-3.5 py-3 text-[var(--velum-ink-secondary)]">
                {pct}% points shipped · {analysis.conflictEdges.length} {pluralize(analysis.conflictEdges.length, 'active conflict')}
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

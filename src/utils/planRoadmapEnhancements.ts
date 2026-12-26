import { PlanHoliday, PlanItem, PlanSprint, PlanSquad, PlanState } from './planEngine';

export interface BaselineSlipEvaluation {
  hasBaseline: boolean;
  baselineStartWeek: number;
  baselineDurationWeeks: number;
  startSlipWeeks: number;
  endSlipWeeks: number;
  status: 'on_plan' | 'slipped' | 'early' | 'none';
  label: string;
}

export interface SquadSprintHeatCell {
  squadId: string;
  sprintId: string;
  sprintLabel: string;
  allocatedPoints: number;
  capacity: number;
  utilizationPct: number;
  severity: 'idle' | 'healthy' | 'high' | 'overloaded';
}

export interface GanttAvatarBadge {
  name: string;
  initials: string;
  color: string;
}

export interface VirtualWindow {
  startIdx: number;
  endIdx: number;
  topSpacerPx: number;
  bottomSpacerPx: number;
}

const AVATAR_SWATCHES = [
  '#2563eb',
  '#7c3aed',
  '#0f766e',
  '#b45309',
  '#be123c',
  '#4f46e5',
  '#0369a1',
  '#15803d',
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function extractInitials(name: string): string {
  const cleaned = name.trim();
  if (!cleaned) return '?';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[parts.length - 1][0] || ''}`.toUpperCase();
}

export function getAvatarColor(name: string): string {
  return AVATAR_SWATCHES[hashString(name.trim().toLowerCase()) % AVATAR_SWATCHES.length];
}

export function lockPlanBaseline(state: PlanState, lockedAtIso: string = new Date().toISOString()): PlanState {
  const nextItems = state.items.map((item) =>
    item.status === 'triage'
      ? item
      : {
          ...item,
          baselineStartWeek: item.startWeek,
          baselineDurationWeeks: item.durationWeeks,
        }
  );
  return {
    ...state,
    items: nextItems,
    baselineLockedAtIso: lockedAtIso,
  };
}

export function clearPlanBaseline(state: PlanState): PlanState {
  const nextItems = state.items.map((item) => {
    if (item.baselineStartWeek === undefined && item.baselineDurationWeeks === undefined) {
      return item;
    }
    const { baselineStartWeek: _s, baselineDurationWeeks: _d, ...rest } = item;
    return rest;
  });
  const { baselineLockedAtIso: _locked, ...restState } = state;
  return {
    ...restState,
    items: nextItems,
  };
}

export function computeBaselineSlip(item: PlanItem): BaselineSlipEvaluation {
  if (item.baselineStartWeek === undefined || item.baselineDurationWeeks === undefined) {
    return {
      hasBaseline: false,
      baselineStartWeek: item.startWeek,
      baselineDurationWeeks: item.durationWeeks,
      startSlipWeeks: 0,
      endSlipWeeks: 0,
      status: 'none',
      label: '',
    };
  }
  const baseStart = item.baselineStartWeek;
  const baseDur = Math.max(1, item.baselineDurationWeeks);
  const startSlipWeeks = item.startWeek - baseStart;
  const endSlipWeeks = item.startWeek + item.durationWeeks - (baseStart + baseDur);

  if (endSlipWeeks > 0) {
    return {
      hasBaseline: true,
      baselineStartWeek: baseStart,
      baselineDurationWeeks: baseDur,
      startSlipWeeks,
      endSlipWeeks,
      status: 'slipped',
      label: `+${endSlipWeeks}w slip`,
    };
  }
  if (endSlipWeeks < 0) {
    return {
      hasBaseline: true,
      baselineStartWeek: baseStart,
      baselineDurationWeeks: baseDur,
      startSlipWeeks,
      endSlipWeeks,
      status: 'early',
      label: `${endSlipWeeks}w early`,
    };
  }
  if (startSlipWeeks !== 0) {
    const sign = startSlipWeeks > 0 ? '+' : '';
    return {
      hasBaseline: true,
      baselineStartWeek: baseStart,
      baselineDurationWeeks: baseDur,
      startSlipWeeks,
      endSlipWeeks,
      status: 'on_plan',
      label: `shifted ${sign}${startSlipWeeks}w`,
    };
  }
  return {
    hasBaseline: true,
    baselineStartWeek: baseStart,
    baselineDurationWeeks: baseDur,
    startSlipWeeks: 0,
    endSlipWeeks: 0,
    status: 'on_plan',
    label: 'On plan',
  };
}

export function computeSquadSprintHeatmap(
  squads: PlanSquad[],
  sprints: PlanSprint[],
  items: PlanItem[]
): Map<string, SquadSprintHeatCell[]> {
  const result = new Map<string, SquadSprintHeatCell[]>();
  const activeItems = items.filter((i) => i.status !== 'triage');

  for (const squad of squads) {
    const squadItems = activeItems.filter((i) => i.squadId === squad.id);
    const cells: SquadSprintHeatCell[] = sprints.map((sp) => {
      let allocated = 0;
      for (const item of squadItems) {
        const itemStart = item.startWeek;
        const itemEnd = item.startWeek + Math.max(1, item.durationWeeks);
        const overlap = Math.min(itemEnd, sp.endWeek) - Math.max(itemStart, sp.startWeek);
        if (overlap > 0) {
          const itemSpan = Math.max(1, itemEnd - itemStart);
          allocated += (item.points * overlap) / itemSpan;
        }
      }
      const roundedAlloc = Math.round(allocated);
      const cap = Math.max(1, squad.capacityPerSprint);
      const utilizationPct = Math.round((roundedAlloc / cap) * 100);
      const severity: SquadSprintHeatCell['severity'] =
        roundedAlloc === 0
          ? 'idle'
          : utilizationPct > 100
          ? 'overloaded'
          : utilizationPct >= 80
          ? 'high'
          : 'healthy';
      return {
        squadId: squad.id,
        sprintId: sp.id,
        sprintLabel: sp.shortLabel || sp.name,
        allocatedPoints: roundedAlloc,
        capacity: cap,
        utilizationPct,
        severity,
      };
    });
    result.set(squad.id, cells);
  }
  return result;
}

export function computeGanttAvatarStack(
  item: PlanItem,
  maxVisible: number = 3
): { badges: GanttAvatarBadge[]; overflowCount: number } {
  const seen = new Set<string>();
  const names: string[] = [];

  const pushName = (raw?: string) => {
    const trimmed = (raw || '').trim();
    if (!trimmed) return;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    names.push(trimmed);
  };

  pushName(item.owner);
  for (const st of item.subtasks || []) {
    pushName(st.owner);
  }

  const visible = names.slice(0, Math.max(1, maxVisible)).map((name) => ({
    name,
    initials: extractInitials(name),
    color: getAvatarColor(name),
  }));
  return {
    badges: visible,
    overflowCount: Math.max(0, names.length - visible.length),
  };
}

export function computeVirtualWindow(
  totalCount: number,
  scrollTop: number,
  viewportHeight: number,
  rowHeight: number,
  overscan: number = 8,
  threshold: number = 60
): VirtualWindow {
  if (totalCount <= 0) {
    return { startIdx: 0, endIdx: 0, topSpacerPx: 0, bottomSpacerPx: 0 };
  }
  if (totalCount <= threshold || rowHeight <= 0 || viewportHeight <= 0) {
    return { startIdx: 0, endIdx: totalCount, topSpacerPx: 0, bottomSpacerPx: 0 };
  }
  const safeScrollTop = Math.max(0, scrollTop);
  const rawStart = Math.floor(safeScrollTop / rowHeight) - overscan;
  const visibleCount = Math.ceil(viewportHeight / rowHeight) + overscan * 2;
  const startIdx = Math.max(0, Math.min(totalCount - 1, rawStart));
  const endIdx = Math.max(startIdx + 1, Math.min(totalCount, startIdx + visibleCount));
  return {
    startIdx,
    endIdx,
    topSpacerPx: startIdx * rowHeight,
    bottomSpacerPx: Math.max(0, (totalCount - endIdx) * rowHeight),
  };
}

export function resolveSquadIdAtY(
  lanes: ReadonlyArray<{ squad: { id: string }; yTop: number; height: number }>,
  y: number
): string | null {
  if (lanes.length === 0) return null;
  if (y < lanes[0].yTop) return lanes[0].squad.id;
  for (const lane of lanes) {
    if (y >= lane.yTop && y < lane.yTop + lane.height) {
      return lane.squad.id;
    }
  }
  return lanes[lanes.length - 1].squad.id;
}

export function getHolidayWeeksMap(holidays: PlanHoliday[] | undefined, totalWeeks: number): Map<number, PlanHoliday[]> {
  const map = new Map<number, PlanHoliday[]>();
  if (!holidays || holidays.length === 0) return map;
  for (const h of holidays) {
    const start = Math.max(0, Math.floor(h.startWeek));
    const end = Math.min(totalWeeks, Math.max(start + 1, Math.ceil(h.endWeek)));
    for (let w = start; w < end; w += 1) {
      const existing = map.get(w) || [];
      existing.push(h);
      map.set(w, existing);
    }
  }
  return map;
}

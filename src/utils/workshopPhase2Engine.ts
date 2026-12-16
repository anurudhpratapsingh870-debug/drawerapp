/**
 * Velum Workshop Phase 2 Engine
 * Structured Workshop Formats & Rich Content:
 * 1. Interactive Drag-Snap Kanban Columns with WIP Limits & Card Stack Layout
 * 2. Interactive Timeline / Roadmap Bars Widget (Quarters / Weeks, status cycling, bar shifting)
 * 3. Planning Poker & RICE Prioritization Estimator
 * 4. Dynamic Table Filtering, Summary Aggregation, Column Divider Resizing & Spreadsheet Paste
 */

import {
  ExcalidrawElement,
  Point,
  TableData,
  TimelineRoadmapBar,
  TimelineRoadmapData,
} from '../types/excalidraw';
import { createExcalidrawElement, getNormalizedBounds } from './excalidrawEngine';
import {
  WORKSHOP_STICKY_PALETTE,
  WorkshopStickyColorSpec,
  createSmartStickyElement,
} from './workspaceModeEngine';
import { createWorkshopTableElement, parseCsvLine } from './workshopProEngine';

// =============================================================================
// 1. INTERACTIVE DRAG-SNAP KANBAN COLUMNS & WIP LIMITS
// =============================================================================

export interface KanbanColumnSpec {
  title: string;
  colorId: WorkshopStickyColorSpec['id'];
  wipLimit?: number;
  starterNotes: string[];
}

export interface KanbanColumnStatus {
  columnId: string;
  title: string;
  cardCount: number;
  wipLimit?: number;
  overWip: boolean;
  cardIds: string[];
}

export interface KanbanSnapResult {
  elements: ExcalidrawElement[];
  snapped: boolean;
  targetColumnTitle?: string;
  wipExceeded?: { title: string; count: number; limit: number };
}

const KANBAN_TOP_PADDING = 62;
const KANBAN_SIDE_PADDING = 20;
const KANBAN_CARD_GAP = 18;

export function createInteractiveKanbanBoard(
  center: Point,
  theme: 'light' | 'dark',
  columns: KanbanColumnSpec[] = [
    {
      title: 'Backlog',
      colorId: 'sky',
      wipLimit: 4,
      starterNotes: ['Audit mobile sticky gestures', 'Add CSV filter presets'],
    },
    {
      title: 'In Progress',
      colorId: 'butter',
      wipLimit: 2,
      starterNotes: ['Kanban WIP drag-snap', 'Timeline bar roadmap widget'],
    },
    {
      title: 'Review / Done',
      colorId: 'mint',
      wipLimit: 3,
      starterNotes: ['Facilitator stopwatch & laps'],
    },
  ]
): ExcalidrawElement[] {
  const isDark = theme === 'dark';
  const colW = 264;
  const colH = 440;
  const gap = 20;
  const totalW = columns.length * colW + Math.max(0, columns.length - 1) * gap;
  const originX = Math.round(center.x - totalW / 2);
  const originY = Math.round(center.y - colH / 2);
  const created: ExcalidrawElement[] = [];

  columns.forEach((col, cIdx) => {
    const pal = WORKSHOP_STICKY_PALETTE.find((p) => p.id === col.colorId) || WORKSHOP_STICKY_PALETTE[0];
    const colX = originX + cIdx * (colW + gap);
    const colFrame = createExcalidrawElement({
      type: 'frame',
      x: colX,
      y: originY,
      width: colW,
      height: colH,
      frameName: col.title,
      text: '',
      frameStyle: 'section',
      shapeVariant: 'kanban-column',
      kanbanWipLimit: col.wipLimit,
      strokeColor: isDark ? pal.darkStroke : pal.lightStroke,
      backgroundColor: isDark ? '#151923' : '#F8FAFC',
      textColor: isDark ? '#F8FAFC' : '#0F172A',
      fillStyle: 'solid',
      strokeWidth: 1.5,
      roughness: 0,
      borderRadius: 16,
    });
    created.push(colFrame);

    let cursorY = originY + KANBAN_TOP_PADDING;
    col.starterNotes.forEach((note, nIdx) => {
      const cardW = colW - KANBAN_SIDE_PADDING * 2;
      const cardH = 148;
      const sticky = createSmartStickyElement(
        { x: colX + KANBAN_SIDE_PADDING + cardW / 2, y: cursorY + cardH / 2 },
        theme,
        {
          colorId: col.colorId,
          text: note,
          authorName: nIdx % 2 === 0 ? 'Maya' : 'Devon',
        }
      );
      sticky.width = cardW;
      sticky.height = cardH;
      sticky.x = colX + KANBAN_SIDE_PADDING;
      sticky.y = cursorY;
      created.push(sticky);
      cursorY += cardH + KANBAN_CARD_GAP;
    });
  });

  return created;
}

export function isKanbanColumnElement(el: ExcalidrawElement): boolean {
  return !el.isDeleted && el.type === 'frame' && el.shapeVariant === 'kanban-column';
}

function isKanbanCardCandidate(el: ExcalidrawElement): boolean {
  return (
    !el.isDeleted &&
    !el.isHidden &&
    (el.type === 'sticky' ||
      (el.type === 'rectangle' &&
        el.shapeVariant !== 'timeline-roadmap' &&
        el.shapeVariant !== 'live-poll' &&
        el.shapeVariant !== 'project-tracker' &&
        el.shapeVariant !== 'matrix-2x2' &&
        el.shapeVariant !== 'swimlane' &&
        el.shapeVariant !== 'washi-tape'))
  );
}

export function getKanbanColumnsStatus(elements: ExcalidrawElement[]): KanbanColumnStatus[] {
  const columns = elements.filter(isKanbanColumnElement);
  const cards = elements.filter(isKanbanCardCandidate);

  return columns.map((col) => {
    const cb = getNormalizedBounds(col);
    const inside = cards.filter((card) => {
      const kb = getNormalizedBounds(card);
      return (
        kb.centerX >= cb.minX &&
        kb.centerX <= cb.maxX &&
        kb.centerY >= cb.minY &&
        kb.centerY <= cb.maxY
      );
    });
    const wipLimit = typeof col.kanbanWipLimit === 'number' && col.kanbanWipLimit > 0 ? col.kanbanWipLimit : undefined;
    return {
      columnId: col.id,
      title: col.frameName || col.text || 'Column',
      cardCount: inside.length,
      wipLimit,
      overWip: wipLimit !== undefined && inside.length > wipLimit,
      cardIds: inside.map((c) => c.id),
    };
  });
}

export function snapDraggedCardsToKanbanColumns(
  elements: ExcalidrawElement[],
  movedIds: Set<string>
): KanbanSnapResult {
  const columns = elements.filter(isKanbanColumnElement);
  if (columns.length === 0) return { elements, snapped: false };

  const movedCards = elements.filter((el) => movedIds.has(el.id) && isKanbanCardCandidate(el));
  if (movedCards.length === 0) return { elements, snapped: false };

  const colBoxes = columns.map((col) => ({ col, bounds: getNormalizedBounds(col) }));
  let anyTouchedColumn = false;
  let targetColumnTitle: string | undefined;

  // Check if any moved card now overlaps a Kanban column
  for (const card of movedCards) {
    const kb = getNormalizedBounds(card);
    const targetCol = colBoxes.find(({ bounds }) => {
      const horizOverlap = Math.min(kb.maxX, bounds.maxX) - Math.max(kb.minX, bounds.minX);
      const vertOverlap = Math.min(kb.maxY, bounds.maxY) - Math.max(kb.minY, bounds.minY);
      return (
        (kb.centerX >= bounds.minX - 24 && kb.centerX <= bounds.maxX + 24 &&
         kb.centerY >= bounds.minY - 24 && kb.centerY <= bounds.maxY + 24) ||
        (horizOverlap > Math.min(kb.width, bounds.width) * 0.35 &&
         vertOverlap > Math.min(kb.height, bounds.height) * 0.35)
      );
    });
    if (targetCol) {
      anyTouchedColumn = true;
      targetColumnTitle = targetCol.col.frameName || targetCol.col.text || 'Column';
      break;
    }
  }

  // Also check if a column still needs re-stacking after a card moved away
  if (!anyTouchedColumn) {
    const hasColumnNearby = colBoxes.some(({ bounds }) =>
      movedCards.some((card) => {
        const kb = getNormalizedBounds(card);
        return (
          Math.abs(kb.centerX - bounds.centerX) < bounds.width * 1.4 &&
          Math.abs(kb.centerY - bounds.centerY) < bounds.height * 1.2
        );
      })
    );
    if (!hasColumnNearby) return { elements, snapped: false };
  }

  // Assign each card to at most one Kanban column and stack neatly
  const cardsByCol = new Map<string, ExcalidrawElement[]>();
  columns.forEach((c) => cardsByCol.set(c.id, []));

  for (const el of elements) {
    if (!isKanbanCardCandidate(el)) continue;
    const kb = getNormalizedBounds(el);
    const match = colBoxes.find(({ bounds }) => {
      if (movedIds.has(el.id)) {
        return (
          kb.centerX >= bounds.minX - 24 &&
          kb.centerX <= bounds.maxX + 24 &&
          kb.centerY >= bounds.minY - 24 &&
          kb.centerY <= bounds.maxY + 24
        );
      }
      return (
        kb.centerX >= bounds.minX &&
        kb.centerX <= bounds.maxX &&
        kb.centerY >= bounds.minY &&
        kb.centerY <= bounds.maxY
      );
    });
    if (match) {
      cardsByCol.get(match.col.id)!.push(el);
    }
  }

  const cardUpdates = new Map<string, { x: number; y: number; width?: number }>();
  const colHeightUpdates = new Map<string, number>();
  let wipExceeded: { title: string; count: number; limit: number } | undefined;

  for (const { col, bounds } of colBoxes) {
    const colCards = (cardsByCol.get(col.id) || []).sort(
      (a, b) => a.y - b.y || a.id.localeCompare(b.id)
    );
    let cursorY = Math.round(bounds.minY + KANBAN_TOP_PADDING);
    const targetCardW = Math.max(140, Math.round(bounds.width - KANBAN_SIDE_PADDING * 2));
    for (const card of colCards) {
      const ch = Math.abs(card.height);
      const cw = Math.abs(card.width);
      const nextX = Math.round(bounds.minX + KANBAN_SIDE_PADDING);
      const nextWidth = card.type === 'sticky' && Math.abs(cw - targetCardW) <= 44 ? targetCardW : undefined;
      cardUpdates.set(card.id, { x: nextX, y: cursorY, ...(nextWidth ? { width: nextWidth } : {}) });
      cursorY += ch + KANBAN_CARD_GAP;
    }
    const minNeededH = Math.max(360, cursorY - bounds.minY + 18);
    if (minNeededH > bounds.height) {
      colHeightUpdates.set(col.id, Math.round(minNeededH));
    }
    const limit = typeof col.kanbanWipLimit === 'number' && col.kanbanWipLimit > 0 ? col.kanbanWipLimit : undefined;
    if (limit !== undefined && colCards.length > limit) {
      const title = col.frameName || col.text || 'Column';
      if (targetColumnTitle === title || !wipExceeded) {
        wipExceeded = { title, count: colCards.length, limit };
      }
    }
  }

  const nextElements = elements.map((el) => {
    const cardPatch = cardUpdates.get(el.id);
    if (cardPatch) {
      return {
        ...el,
        x: cardPatch.x,
        y: cardPatch.y,
        ...(cardPatch.width ? { width: cardPatch.width } : {}),
        version: el.version + 1,
      };
    }
    const newH = colHeightUpdates.get(el.id);
    if (newH !== undefined) {
      return { ...el, height: newH, version: el.version + 1 };
    }
    return el;
  });

  return {
    elements: nextElements,
    snapped: anyTouchedColumn || cardUpdates.size > 0,
    targetColumnTitle,
    wipExceeded,
  };
}

export function addCardToKanbanColumn(
  elements: ExcalidrawElement[],
  columnId: string,
  text: string,
  theme: 'light' | 'dark',
  authorName = 'Facilitator'
): ExcalidrawElement[] {
  const col = elements.find((e) => e.id === columnId && isKanbanColumnElement(e));
  if (!col) return elements;
  const cb = getNormalizedBounds(col);
  const existing = elements.filter((el) => {
    if (!isKanbanCardCandidate(el)) return false;
    const kb = getNormalizedBounds(el);
    return kb.centerX >= cb.minX && kb.centerX <= cb.maxX && kb.centerY >= cb.minY && kb.centerY <= cb.maxY;
  });

  const maxCardBottom = existing.reduce(
    (max, card) => Math.max(max, getNormalizedBounds(card).maxY),
    cb.minY + KANBAN_TOP_PADDING - KANBAN_CARD_GAP
  );
  const cardW = Math.max(150, Math.round(cb.width - KANBAN_SIDE_PADDING * 2));
  const cardH = 148;
  const cardY = Math.round(maxCardBottom + KANBAN_CARD_GAP);

  const palMatch = WORKSHOP_STICKY_PALETTE.find(
    (p) =>
      p.lightStroke.toLowerCase() === col.strokeColor.toLowerCase() ||
      p.darkStroke.toLowerCase() === col.strokeColor.toLowerCase()
  );

  const sticky = createSmartStickyElement(
    { x: cb.minX + KANBAN_SIDE_PADDING + cardW / 2, y: cardY + cardH / 2 },
    theme,
    {
      colorId: palMatch?.id || 'butter',
      text: text.trim() || 'New Kanban card',
      authorName,
    }
  );
  sticky.x = Math.round(cb.minX + KANBAN_SIDE_PADDING);
  sticky.y = cardY;
  sticky.width = cardW;
  sticky.height = cardH;

  const neededH = Math.max(cb.height, cardY + cardH + 20 - cb.minY);
  const next = elements.map((el) =>
    el.id === col.id && neededH > cb.height
      ? { ...el, height: Math.round(neededH), version: el.version + 1 }
      : el
  );
  return [...next, sticky];
}

export function setKanbanColumnWipLimit(
  elements: ExcalidrawElement[],
  columnId: string,
  limit: number | undefined
): ExcalidrawElement[] {
  const sanitized = limit && limit > 0 ? Math.min(25, Math.round(limit)) : undefined;
  return elements.map((el) =>
    el.id === columnId && isKanbanColumnElement(el)
      ? { ...el, kanbanWipLimit: sanitized, version: el.version + 1 }
      : el
  );
}

// =============================================================================
// 2. INTERACTIVE TIMELINE / ROADMAP BARS WIDGET
// =============================================================================

const TIMELINE_QUARTER_PERIODS = ['Q1 · Align', 'Q2 · Build', 'Q3 · Beta', 'Q4 · Scale'];
const TIMELINE_WEEK_PERIODS = ['Week 1', 'Week 2', 'Week 3', 'Week 4'];
const TIMELINE_BAR_COLORS = ['#4F46E5', '#059669', '#D97706', '#0284C7', '#DB2777'];

export function createInteractiveTimelineElement(
  center: Point,
  theme: 'light' | 'dark',
  scale: 'Quarters' | 'Weeks' = 'Quarters',
  title = 'Product Delivery Roadmap'
): ExcalidrawElement {
  const periods = scale === 'Weeks' ? [...TIMELINE_WEEK_PERIODS] : [...TIMELINE_QUARTER_PERIODS];
  const width = 680;
  const height = 264;
  const timelineData: TimelineRoadmapData = {
    title,
    scale,
    periods,
    bars: [
      {
        id: 'tb_1',
        title: 'Discovery & User Interviews',
        owner: 'Maya',
        startCol: 0,
        spanCols: 2,
        status: 'Shipped',
        color: '#059669',
      },
      {
        id: 'tb_2',
        title: 'Kanban & Rich Table Collaboration',
        owner: 'Alex',
        startCol: 1,
        spanCols: 2,
        status: 'In Progress',
        color: '#4F46E5',
      },
      {
        id: 'tb_3',
        title: 'Enterprise Governance Rollout',
        owner: 'Priya',
        startCol: 2,
        spanCols: 2,
        status: 'Planned',
        color: '#D97706',
      },
    ],
  };

  return createExcalidrawElement({
    type: 'rectangle',
    x: Math.round(center.x - width / 2),
    y: Math.round(center.y - height / 2),
    width,
    height,
    strokeColor: theme === 'dark' ? '#6366F1' : '#4338CA',
    backgroundColor: theme === 'dark' ? '#111622' : '#FFFFFF',
    fillStyle: 'solid',
    strokeWidth: 1.5,
    roughness: 0,
    borderRadius: 14,
    shadow: 'lifted',
    shapeVariant: 'timeline-roadmap',
    text: title,
    timelineData,
  });
}

export function cycleTimelineBarStatus(
  elements: ExcalidrawElement[],
  timelineId: string,
  barId: string
): ExcalidrawElement[] {
  const order: Record<TimelineRoadmapBar['status'], TimelineRoadmapBar['status']> = {
    Planned: 'In Progress',
    'In Progress': 'Shipped',
    Shipped: 'Planned',
  };
  return elements.map((el) => {
    if (el.id !== timelineId || !el.timelineData) return el;
    return {
      ...el,
      timelineData: {
        ...el.timelineData,
        bars: el.timelineData.bars.map((bar) =>
          bar.id === barId ? { ...bar, status: order[bar.status] } : bar
        ),
      },
      version: el.version + 1,
    };
  });
}

export function shiftTimelineBar(
  elements: ExcalidrawElement[],
  timelineId: string,
  barId: string,
  deltaStart: number,
  deltaSpan = 0
): ExcalidrawElement[] {
  return elements.map((el) => {
    if (el.id !== timelineId || !el.timelineData) return el;
    const totalCols = Math.max(1, el.timelineData.periods.length);
    return {
      ...el,
      timelineData: {
        ...el.timelineData,
        bars: el.timelineData.bars.map((bar) => {
          if (bar.id !== barId) return bar;
          const nextSpan = Math.max(1, Math.min(totalCols, bar.spanCols + deltaSpan));
          const maxStart = Math.max(0, totalCols - nextSpan);
          const nextStart = Math.max(0, Math.min(maxStart, bar.startCol + deltaStart));
          return {
            ...bar,
            startCol: nextStart,
            spanCols: Math.min(nextSpan, totalCols - nextStart),
          };
        }),
      },
      version: el.version + 1,
    };
  });
}

export function addTimelineBar(
  elements: ExcalidrawElement[],
  timelineId: string,
  title: string,
  owner = 'Team',
  startCol = 0,
  spanCols = 2
): ExcalidrawElement[] {
  return elements.map((el) => {
    if (el.id !== timelineId || !el.timelineData) return el;
    const cols = Math.max(1, el.timelineData.periods.length);
    const safeStart = Math.max(0, Math.min(cols - 1, startCol));
    const safeSpan = Math.max(1, Math.min(cols - safeStart, spanCols));
    const nextIdx = el.timelineData.bars.length;
    const newBar: TimelineRoadmapBar = {
      id: `tb_${Date.now().toString(36)}_${nextIdx + 1}`,
      title: title.trim() || `Milestone ${nextIdx + 1}`,
      owner: owner.trim() || 'Team',
      startCol: safeStart,
      spanCols: safeSpan,
      status: 'Planned',
      color: TIMELINE_BAR_COLORS[nextIdx % TIMELINE_BAR_COLORS.length],
    };
    const nextBars = [...el.timelineData.bars, newBar];
    const neededH = Math.max(Math.abs(el.height), 106 + nextBars.length * 52 + 16);
    return {
      ...el,
      height: neededH,
      timelineData: {
        ...el.timelineData,
        bars: nextBars,
      },
      version: el.version + 1,
    };
  });
}

export function toggleTimelineScale(
  elements: ExcalidrawElement[],
  timelineId: string
): ExcalidrawElement[] {
  return elements.map((el) => {
    if (el.id !== timelineId || !el.timelineData) return el;
    const nextScale = el.timelineData.scale === 'Quarters' ? 'Weeks' : 'Quarters';
    return {
      ...el,
      timelineData: {
        ...el.timelineData,
        scale: nextScale,
        periods: nextScale === 'Weeks' ? [...TIMELINE_WEEK_PERIODS] : [...TIMELINE_QUARTER_PERIODS],
      },
      version: el.version + 1,
    };
  });
}

export type TimelineHitAction =
  | { kind: 'cycle-status'; barId: string }
  | { kind: 'shift-left'; barId: string }
  | { kind: 'shift-right'; barId: string }
  | { kind: 'toggle-scale' }
  | { kind: 'add-milestone' };

export function hitTestTimelineWidget(
  el: ExcalidrawElement,
  worldPt: Point
): TimelineHitAction | null {
  if (el.shapeVariant !== 'timeline-roadmap' || !el.timelineData) return null;
  const b = getNormalizedBounds(el);
  if (
    worldPt.x < b.minX ||
    worldPt.x > b.maxX ||
    worldPt.y < b.minY ||
    worldPt.y > b.maxY
  ) {
    return null;
  }

  // Header action zones: Scale button & + Milestone button
  if (worldPt.y >= b.minY + 10 && worldPt.y <= b.minY + 40) {
    if (worldPt.x >= b.maxX - 196 && worldPt.x <= b.maxX - 110) {
      return { kind: 'toggle-scale' };
    }
    if (worldPt.x >= b.maxX - 102 && worldPt.x <= b.maxX - 14) {
      return { kind: 'add-milestone' };
    }
  }

  const periods = el.timelineData.periods;
  const colCount = Math.max(1, periods.length);
  const gridLeft = b.minX + 18;
  const gridRight = b.maxX - 18;
  const gridW = Math.max(80, gridRight - gridLeft);
  const colW = gridW / colCount;
  const startY = b.minY + 86;
  const rowH = Math.min(50, Math.max(36, (b.maxY - startY - 14) / Math.max(1, el.timelineData.bars.length)));

  if (worldPt.y < startY) return null;
  const rowIdx = Math.floor((worldPt.y - startY) / rowH);
  const bar = el.timelineData.bars[rowIdx];
  if (!bar) return null;

  const barX = gridLeft + bar.startCol * colW + 4;
  const barW = Math.max(54, bar.spanCols * colW - 8);
  const ry = startY + rowIdx * rowH;

  if (worldPt.x >= barX && worldPt.x <= barX + barW && worldPt.y >= ry + 4 && worldPt.y <= ry + rowH - 6) {
    // Left / right 18px edges shift the bar, body cycles status
    if (worldPt.x <= barX + 18 && bar.startCol > 0) {
      return { kind: 'shift-left', barId: bar.id };
    }
    if (worldPt.x >= barX + barW - 18 && bar.startCol + bar.spanCols < colCount) {
      return { kind: 'shift-right', barId: bar.id };
    }
    return { kind: 'cycle-status', barId: bar.id };
  }

  return null;
}

// =============================================================================
// 3. PLANNING POKER & RICE PRIORITIZATION ESTIMATOR
// =============================================================================

export const PLANNING_POKER_DECK = ['1', '2', '3', '5', '8', '13', '21', '?'] as const;
export type PlanningPokerCardValue = (typeof PLANNING_POKER_DECK)[number];

export interface PokerSessionSummary {
  totalVotes: number;
  numericVotes: number[];
  average: number | null;
  median: number | null;
  nearestFibonacci: string;
  spreadStatus: 'Pending' | 'Consensus' | 'Narrow Spread' | 'Wide Divergence';
}

export function computePokerSummary(votes: Record<string, string>): PokerSessionSummary {
  const entries = Object.values(votes).filter(Boolean);
  const numeric = entries
    .map((v) => Number(v))
    .filter((n) => Number.isFinite(n) && n > 0)
    .sort((a, b) => a - b);

  if (numeric.length === 0) {
    return {
      totalVotes: entries.length,
      numericVotes: [],
      average: null,
      median: null,
      nearestFibonacci: entries.includes('?') ? '?' : '—',
      spreadStatus: 'Pending',
    };
  }

  const sum = numeric.reduce((a, b) => a + b, 0);
  const avg = Math.round((sum / numeric.length) * 10) / 10;
  const mid = Math.floor(numeric.length / 2);
  const median =
    numeric.length % 2 === 1
      ? numeric[mid]
      : Math.round(((numeric[mid - 1] + numeric[mid]) / 2) * 10) / 10;

  const fibNums = [1, 2, 3, 5, 8, 13, 21];
  let nearest = fibNums[0];
  let bestDist = Math.abs(avg - nearest);
  for (const fn of fibNums) {
    const dist = Math.abs(avg - fn);
    if (dist < bestDist) {
      bestDist = dist;
      nearest = fn;
    }
  }

  const minVal = numeric[0];
  const maxVal = numeric[numeric.length - 1];
  const minIdx = fibNums.indexOf(minVal);
  const maxIdx = fibNums.indexOf(maxVal);
  const stepSpread = minIdx >= 0 && maxIdx >= 0 ? maxIdx - minIdx : maxVal - minVal;

  const spreadStatus: PokerSessionSummary['spreadStatus'] =
    numeric.length === 1 || stepSpread === 0
      ? 'Consensus'
      : stepSpread <= 2
      ? 'Narrow Spread'
      : 'Wide Divergence';

  return {
    totalVotes: entries.length,
    numericVotes: numeric,
    average: avg,
    median,
    nearestFibonacci: String(nearest),
    spreadStatus,
  };
}

export function applyPokerEstimateToElements(
  elements: ExcalidrawElement[],
  targetIds: string[],
  points: string
): ExcalidrawElement[] {
  const idSet = new Set(targetIds);
  return elements.map((el) =>
    idSet.has(el.id)
      ? { ...el, estimationPoints: points, version: el.version + 1 }
      : el
  );
}

export interface RiceItemInput {
  id?: string;
  initiative: string;
  reach: number;
  impact: number;
  confidencePct: number;
  effort: number;
}

export function computeRiceScore(item: Pick<RiceItemInput, 'reach' | 'impact' | 'confidencePct' | 'effort'>): number {
  const reach = Math.max(0, item.reach);
  const impact = Math.max(0.25, item.impact);
  const conf = Math.max(1, Math.min(100, item.confidencePct)) / 100;
  const effort = Math.max(0.25, item.effort);
  return Math.round(((reach * impact * conf) / effort) * 10) / 10;
}

export function createRicePrioritizationTable(
  center: Point,
  items: RiceItemInput[],
  theme: 'light' | 'dark'
): ExcalidrawElement {
  const scored = items
    .filter((i) => i.initiative.trim().length > 0)
    .map((i) => ({ ...i, score: computeRiceScore(i) }))
    .sort((a, b) => b.score - a.score);

  const rows: string[][] = [
    ['Initiative', 'Reach', 'Impact', 'Conf %', 'Effort', 'RICE'],
    ...(scored.length > 0
      ? scored.map((s) => [
          s.initiative.trim(),
          String(s.reach),
          String(s.impact),
          `${s.confidencePct}%`,
          String(s.effort),
          String(s.score),
        ])
      : [['Interactive Roadmap Bars', '500', '2', '80%', '2', '400']]),
  ];

  const tbl = createWorkshopTableElement(center, rows, theme);
  tbl.name = 'RICE Prioritization Matrix';
  if (tbl.tableData) {
    tbl.tableData.showSummary = true;
    tbl.tableData.cellStyles = {
      ...(tbl.tableData.cellStyles || {}),
      ...(rows.length > 1
        ? {
            '1:5': {
              bg: theme === 'dark' ? '#064E3B' : '#DCFCE7',
              color: theme === 'dark' ? '#34D399' : '#166534',
              bold: true,
              align: 'right',
            },
          }
        : {}),
    };
  }
  return tbl;
}

export function applyRiceScoreToElement(
  elements: ExcalidrawElement[],
  targetIds: string[],
  riceScore: number
): ExcalidrawElement[] {
  const idSet = new Set(targetIds);
  return elements.map((el) =>
    idSet.has(el.id)
      ? { ...el, riceScore: Math.round(riceScore * 10) / 10, version: el.version + 1 }
      : el
  );
}

// =============================================================================
// 4. DYNAMIC TABLES: MULTI-COLUMN FILTER, SUMMARY ROW, DIVIDER RESIZE, TSV PASTE
// =============================================================================

export function parseSpreadsheetClipboardToTableData(rawText: string): TableData | null {
  const normalized = (rawText || '').replace(/\r\n?/g, '\n').trim();
  if (!normalized) return null;

  const lines = normalized
    .split('\n')
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return null;

  const hasTabs = lines.every((l) => l.includes('\t'));
  const hasCommaRows =
    !hasTabs &&
    lines.length >= 2 &&
    lines.every((l) => !l.startsWith('```') && !l.startsWith('#') && parseCsvLine(l).length >= 2);

  if (!hasTabs && !hasCommaRows) return null;

  const parsed = lines.slice(0, 30).map((line) =>
    hasTabs ? line.split('\t').map((c) => c.trim()) : parseCsvLine(line)
  );
  const maxCols = Math.max(...parsed.map((r) => r.length));
  if (maxCols < 2) return null;

  const rows = parsed.map((r) => {
    const row = [...r];
    while (row.length < maxCols) row.push('');
    return row.slice(0, maxCols);
  });
  return { rows, headerRow: true };
}

export function getVisibleTableRowIndices(tableData: TableData): number[] {
  const query = (tableData.filterText || '').trim().toLowerCase();
  const hasColFilter =
    typeof tableData.filterColumn === 'number' &&
    tableData.filterColumn >= 0 &&
    Boolean((tableData.filterValue || '').trim());
  const colVal = (tableData.filterValue || '').trim().toLowerCase();

  return tableData.rows
    .map((row, idx) => ({ row, idx }))
    .filter(({ row, idx }) => {
      if (idx === 0 && tableData.headerRow !== false) return true;
      if (query && !row.some((c) => c.toLowerCase().includes(query))) {
        return false;
      }
      if (hasColFilter) {
        const cell = (row[tableData.filterColumn!] || '').toLowerCase();
        if (!cell.includes(colVal)) return false;
      }
      return true;
    })
    .map(({ idx }) => idx);
}

export interface TableColumnSummary {
  colIdx: number;
  label: string;
}

export function computeTableColumnSummaries(
  tableData: TableData,
  visibleRowIndices?: number[]
): TableColumnSummary[] {
  const colCount = tableData.rows[0]?.length || 0;
  const activeIndices =
    visibleRowIndices && visibleRowIndices.length > 0
      ? visibleRowIndices
      : tableData.rows.map((_, i) => i);
  const dataIndices = activeIndices.filter((idx) => !(idx === 0 && tableData.headerRow !== false));

  const summaries: TableColumnSummary[] = [];
  for (let c = 0; c < colCount; c++) {
    if (c === 0) {
      summaries.push({ colIdx: 0, label: `Σ ${dataIndices.length} rows` });
      continue;
    }
    const vals = dataIndices
      .map((rIdx) => (tableData.rows[rIdx]?.[c] || '').trim())
      .filter(Boolean);
    const nums = vals
      .map((v) => Number(v.replace(/[%,$\s]/g, '')))
      .filter((n) => Number.isFinite(n));
    if (nums.length > 0 && nums.length === vals.length) {
      const sum = Math.round(nums.reduce((a, b) => a + b, 0) * 10) / 10;
      const avg = Math.round((sum / nums.length) * 10) / 10;
      summaries.push({ colIdx: c, label: `Σ ${sum} · ø ${avg}` });
    } else {
      const uniqueCount = new Set(vals.map((v) => v.toLowerCase())).size;
      summaries.push({
        colIdx: c,
        label: vals.length > 0 ? `${uniqueCount} unique` : '—',
      });
    }
  }
  return summaries;
}

export function resizeTableColumnWidths(
  tableData: TableData,
  dividerIdx: number,
  deltaPx: number,
  totalWidth: number
): TableData {
  const colCount = Math.max(1, tableData.rows[0]?.length || 1);
  if (dividerIdx < 0 || dividerIdx >= colCount - 1) return tableData;

  const baseWidths =
    tableData.colWidths && tableData.colWidths.length === colCount
      ? (() => {
          const sum = tableData.colWidths.reduce((a, b) => a + b, 0) || totalWidth;
          return tableData.colWidths.map((w) => (w / sum) * totalWidth);
        })()
      : Array.from({ length: colCount }, () => totalWidth / colCount);

  const minColW = Math.min(64, totalWidth / (colCount * 1.4));
  const leftW = baseWidths[dividerIdx];
  const rightW = baseWidths[dividerIdx + 1];
  const clampedDelta = Math.max(-(leftW - minColW), Math.min(rightW - minColW, deltaPx));

  const nextWidths = [...baseWidths];
  nextWidths[dividerIdx] = Math.round((leftW + clampedDelta) * 10) / 10;
  nextWidths[dividerIdx + 1] = Math.round((rightW - clampedDelta) * 10) / 10;

  return {
    ...tableData,
    colWidths: nextWidths,
  };
}

export function hitTestTableColumnDivider(
  el: ExcalidrawElement,
  worldPt: Point,
  toleranceWorld = 7
): number | null {
  if (el.type !== 'table' || !el.tableData) return null;
  const colCount = Math.max(1, el.tableData.rows[0]?.length || 1);
  if (colCount < 2) return null;
  const b = getNormalizedBounds(el);
  if (worldPt.y < b.minY - 4 || worldPt.y > b.maxY + 4) return null;

  const widths =
    el.tableData.colWidths && el.tableData.colWidths.length === colCount
      ? (() => {
          const sum = el.tableData.colWidths.reduce((a, c) => a + c, 0) || b.width;
          return el.tableData.colWidths.map((w) => (w / sum) * b.width);
        })()
      : Array.from({ length: colCount }, () => b.width / colCount);

  let accX = b.minX;
  for (let c = 0; c < colCount - 1; c++) {
    accX += widths[c];
    if (Math.abs(worldPt.x - accX) <= toleranceWorld) {
      return c;
    }
  }
  return null;
}

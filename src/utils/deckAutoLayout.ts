import type { DeckCanvasElement } from './deckEngine';

export interface DeckAutoLayoutOptions {
  direction: 'row' | 'column';
  gap?: number;
  padding?: number;
  align?: 'start' | 'center' | 'end';
  originX?: number;
  originY?: number;
  containerWidth?: number;
  containerHeight?: number;
}

/**
 * Reflows a subset of slide elements along a flex-like row or column container
 * with uniform gaps, padding, and cross-axis alignment.
 */
export function applyAutoLayoutToElements(
  elements: DeckCanvasElement[],
  targetIds: string[],
  options: DeckAutoLayoutOptions
): DeckCanvasElement[] {
  const idSet = new Set(targetIds);
  const targets = elements.filter((e) => idSet.has(e.id) && !e.locked);
  if (targets.length === 0) return elements;

  const gap = Math.max(0, options.gap ?? 20);
  const pad = Math.max(0, options.padding ?? 0);
  const align = options.align ?? 'start';
  const minX = options.originX ?? Math.min(...targets.map((t) => t.x));
  const minY = options.originY ?? Math.min(...targets.map((t) => t.y));
  const maxW = options.containerWidth ?? Math.max(...targets.map((t) => t.width));
  const maxH = options.containerHeight ?? Math.max(...targets.map((t) => t.height));

  const sorted = [...targets].sort((a, b) =>
    options.direction === 'row' ? a.x - b.x || a.y - b.y : a.y - b.y || a.x - b.x
  );

  const updates = new Map<string, { x: number; y: number }>();
  let cursor = options.direction === 'row' ? minX + pad : minY + pad;

  for (const el of sorted) {
    if (options.direction === 'row') {
      const y =
        align === 'center'
          ? minY + Math.round((maxH - el.height) / 2)
          : align === 'end'
            ? minY + maxH - el.height - pad
            : minY + pad;
      updates.set(el.id, { x: Math.round(cursor), y: Math.round(y) });
      cursor += el.width + gap;
    } else {
      const x =
        align === 'center'
          ? minX + Math.round((maxW - el.width) / 2)
          : align === 'end'
            ? minX + maxW - el.width - pad
            : minX + pad;
      updates.set(el.id, { x: Math.round(x), y: Math.round(cursor) });
      cursor += el.height + gap;
    }
  }

  return elements.map((el) => {
    const pos = updates.get(el.id);
    return pos ? { ...el, x: pos.x, y: pos.y } : el;
  });
}

/**
 * Beautiful.ai-style smart grid reflow:
 * Automatically resizes and positions cards/items uniformly inside bounds.
 */
export function reflowSmartGrid(
  elements: DeckCanvasElement[],
  targetIds: string[],
  bounds: { x: number; y: number; width: number; height: number },
  cols?: number,
  gap = 20
): DeckCanvasElement[] {
  const idSet = new Set(targetIds);
  const targets = elements.filter((e) => idSet.has(e.id) && !e.locked);
  if (targets.length === 0) return elements;

  const colCount = Math.max(1, Math.min(targets.length, cols ?? Math.ceil(Math.sqrt(targets.length))));
  const rowCount = Math.ceil(targets.length / colCount);
  const cellW = Math.max(40, Math.floor((bounds.width - gap * (colCount - 1)) / colCount));
  const cellH = Math.max(40, Math.floor((bounds.height - gap * (rowCount - 1)) / rowCount));

  const updates = new Map<string, { x: number; y: number; width: number; height: number }>();
  targets.forEach((el, idx) => {
    const c = idx % colCount;
    const r = Math.floor(idx / colCount);
    updates.set(el.id, {
      x: Math.round(bounds.x + c * (cellW + gap)),
      y: Math.round(bounds.y + r * (cellH + gap)),
      width: cellW,
      height: cellH,
    });
  });

  return elements.map((el) => {
    const next = updates.get(el.id);
    return next ? { ...el, ...next } : el;
  });
}

export interface SpacingMeasurementChip {
  orientation: 'horizontal' | 'vertical';
  px: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Computes nearest live pixel distance measurements between the active element
 * and neighboring visible siblings (used for Figma/Canva `Alt` distance chips).
 */
export function computeSpacingMeasurementChips(
  active: DeckCanvasElement,
  siblings: DeckCanvasElement[]
): SpacingMeasurementChip[] {
  const chips: SpacingMeasurementChip[] = [];
  const aLeft = active.x;
  const aRight = active.x + active.width;
  const aTop = active.y;
  const aBottom = active.y + active.height;
  const aMidX = Math.round((aLeft + aRight) / 2);
  const aMidY = Math.round((aTop + aBottom) / 2);

  let bestLeft: { dist: number; chip: SpacingMeasurementChip } | null = null;
  let bestRight: { dist: number; chip: SpacingMeasurementChip } | null = null;
  let bestUp: { dist: number; chip: SpacingMeasurementChip } | null = null;
  let bestDown: { dist: number; chip: SpacingMeasurementChip } | null = null;

  for (const s of siblings) {
    if (s.id === active.id || s.hidden) continue;
    const sLeft = s.x;
    const sRight = s.x + s.width;
    const sTop = s.y;
    const sBottom = s.y + s.height;
    const overlapY = aTop < sBottom && aBottom > sTop;
    const overlapX = aLeft < sRight && aRight > sLeft;

    if (overlapY && sRight <= aLeft) {
      const dist = Math.round(aLeft - sRight);
      if (dist > 0 && (!bestLeft || dist < bestLeft.dist)) {
        bestLeft = { dist, chip: { orientation: 'horizontal', px: dist, x1: sRight, y1: aMidY, x2: aLeft, y2: aMidY } };
      }
    }
    if (overlapY && sLeft >= aRight) {
      const dist = Math.round(sLeft - aRight);
      if (dist > 0 && (!bestRight || dist < bestRight.dist)) {
        bestRight = { dist, chip: { orientation: 'horizontal', px: dist, x1: aRight, y1: aMidY, x2: sLeft, y2: aMidY } };
      }
    }
    if (overlapX && sBottom <= aTop) {
      const dist = Math.round(aTop - sBottom);
      if (dist > 0 && (!bestUp || dist < bestUp.dist)) {
        bestUp = { dist, chip: { orientation: 'vertical', px: dist, x1: aMidX, y1: sBottom, x2: aMidX, y2: aTop } };
      }
    }
    if (overlapX && sTop >= aBottom) {
      const dist = Math.round(sTop - aBottom);
      if (dist > 0 && (!bestDown || dist < bestDown.dist)) {
        bestDown = { dist, chip: { orientation: 'vertical', px: dist, x1: aMidX, y1: aBottom, x2: aMidX, y2: sTop } };
      }
    }
  }

  for (const hit of [bestLeft, bestRight, bestUp, bestDown]) {
    if (hit) chips.push(hit.chip);
  }
  return chips;
}

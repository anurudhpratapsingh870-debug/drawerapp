export interface RectLike {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function normalizeRectBounds(rect: RectLike): RectLike {
  const x = rect.width < 0 ? rect.x + rect.width : rect.x;
  const y = rect.height < 0 ? rect.y + rect.height : rect.y;
  return {
    x,
    y,
    width: Math.abs(rect.width),
    height: Math.abs(rect.height),
  };
}

export function rectsIntersect(a: RectLike, b: RectLike): boolean {
  const na = normalizeRectBounds(a);
  const nb = normalizeRectBounds(b);
  return (
    na.x <= nb.x + nb.width &&
    na.x + na.width >= nb.x &&
    na.y <= nb.y + nb.height &&
    na.y + na.height >= nb.y
  );
}

export function pointInRect(px: number, py: number, rect: RectLike, padding = 0): boolean {
  const n = normalizeRectBounds(rect);
  return (
    px >= n.x - padding &&
    px <= n.x + n.width + padding &&
    py >= n.y - padding &&
    py <= n.y + n.height + padding
  );
}

export function distanceToSegment(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-6) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

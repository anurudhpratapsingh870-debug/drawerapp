export interface SharpCanvasBacking {
  dpr: number;
  backingWidth: number;
  backingHeight: number;
  scaleX: number;
  scaleY: number;
}

const MAX_CANVAS_BACKING_DIM = 4096;

/**
 * Computes a Retina-grade supersampled canvas backing store so icons, hairline
 * strokes, and text stay razor-sharp even on 1x / 1.25x / 1.5x Windows displays
 * and zoomed-out views (50% - 90%) without exceeding safe GPU texture limits.
 */
export function computeSharpCanvasBacking(
  cssWidth: number,
  cssHeight: number,
  devicePixelRatio: number | undefined | null
): SharpCanvasBacking {
  const safeW = Math.max(1, cssWidth);
  const safeH = Math.max(1, cssHeight);
  const rawDpr =
    typeof devicePixelRatio === 'number' && Number.isFinite(devicePixelRatio)
      ? devicePixelRatio
      : 1;

  // Use at least 2x supersampling on desktop monitors so 1px edges & text never look soft.
  const desiredDpr = Math.min(3, Math.max(2, rawDpr));
  const maxAllowedDpr = Math.min(
    MAX_CANVAS_BACKING_DIM / safeW,
    MAX_CANVAS_BACKING_DIM / safeH
  );
  const dpr = Math.max(1, Math.min(desiredDpr, maxAllowedDpr));

  const backingWidth = Math.max(1, Math.round(safeW * dpr));
  const backingHeight = Math.max(1, Math.round(safeH * dpr));
  return {
    dpr,
    backingWidth,
    backingHeight,
    scaleX: backingWidth / safeW,
    scaleY: backingHeight / safeH,
  };
}

/**
 * Applies uniform DPR-aligned backing transform and crisp rendering hints.
 */
export function applySharpCanvasBaseTransform(
  ctx: CanvasRenderingContext2D,
  backing: SharpCanvasBacking
): void {
  ctx.setTransform(backing.scaleX, 0, 0, backing.scaleY, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
}

export function snapOffsetToDevicePixel(offset: number, dpr: number): number {
  const safeDpr = Math.max(1, dpr);
  return Math.round(offset * safeDpr) / safeDpr;
}

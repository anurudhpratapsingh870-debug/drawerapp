import type { SnapGuide } from './excalidrawGeometry';
import type { EqualGapIndicator } from './canvasEqualGapEngine';
import type { BoundsRect } from './excalidrawGeometry';

export interface SnapOverlayRenderParams {
  ctx: CanvasRenderingContext2D;
  zoom: number;
  accentHex: string;
  snapGuides: SnapGuide[];
  equalGapIndicators: EqualGapIndicator[];
  midlineSnapX: number | null;
  midlineSnapY: number | null;
  midlineFrameBounds: BoundsRect | null;
}

/**
 * Renders smart alignment guides, parent-frame midline guides, and Figma-style
 * equal-gap spacing pills with end-cap calipers onto the Canvas 2D overlay layer.
 */
export function drawSnapAndEqualGapOverlay({
  ctx,
  zoom,
  accentHex,
  snapGuides,
  equalGapIndicators,
  midlineSnapX,
  midlineSnapY,
  midlineFrameBounds,
}: SnapOverlayRenderParams): void {
  const hasMidline =
    (midlineSnapX !== null || midlineSnapY !== null) && midlineFrameBounds !== null;
  if (snapGuides.length === 0 && equalGapIndicators.length === 0 && !hasMidline) {
    return;
  }

  const safeZoom = Math.max(zoom, 0.25);
  const inv = 1 / safeZoom;

  ctx.save();

  // 1. Smart alignment snap guides
  if (snapGuides.length > 0) {
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 1.2 * inv;
    ctx.setLineDash([4 * inv, 4 * inv]);
    for (const g of snapGuides) {
      ctx.beginPath();
      if (g.orientation === 'vertical') {
        ctx.moveTo(g.position, g.start);
        ctx.lineTo(g.position, g.end);
      } else {
        ctx.moveTo(g.start, g.position);
        ctx.lineTo(g.end, g.position);
      }
      ctx.stroke();
    }
  }

  // 2. Parent-frame midline snap guides
  if (hasMidline && midlineFrameBounds) {
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 1.2 * inv;
    ctx.setLineDash([6 * inv, 4 * inv]);
    if (midlineSnapX !== null) {
      ctx.beginPath();
      ctx.moveTo(midlineSnapX, midlineFrameBounds.minY);
      ctx.lineTo(midlineSnapX, midlineFrameBounds.maxY);
      ctx.stroke();
    }
    if (midlineSnapY !== null) {
      ctx.beginPath();
      ctx.moveTo(midlineFrameBounds.minX, midlineSnapY);
      ctx.lineTo(midlineFrameBounds.maxX, midlineSnapY);
      ctx.stroke();
    }
  }

  // 3. Equal-gap spacing calipers + rounded numeric pills
  if (equalGapIndicators.length > 0) {
    ctx.setLineDash([]);
    const capHalf = 5 * inv;
    const fontSize = Math.max(9, 11) * inv;
    const pillPadX = 5 * inv;
    const pillH = 16 * inv;
    const pillR = 4 * inv;

    ctx.font = `600 ${fontSize}px "IBM Plex Sans", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (const indicator of equalGapIndicators) {
      const label = `${indicator.gapPx}`;
      for (const seg of indicator.segments) {
        const len = Math.abs(seg.to - seg.from);
        if (len < 1 * inv) continue;

        ctx.strokeStyle = accentHex;
        ctx.lineWidth = 1.25 * inv;
        ctx.beginPath();
        if (indicator.axis === 'x') {
          ctx.moveTo(seg.from, seg.crossCoord);
          ctx.lineTo(seg.to, seg.crossCoord);
          // End caps
          ctx.moveTo(seg.from, seg.crossCoord - capHalf);
          ctx.lineTo(seg.from, seg.crossCoord + capHalf);
          ctx.moveTo(seg.to, seg.crossCoord - capHalf);
          ctx.lineTo(seg.to, seg.crossCoord + capHalf);
        } else {
          ctx.moveTo(seg.crossCoord, seg.from);
          ctx.lineTo(seg.crossCoord, seg.to);
          // End caps
          ctx.moveTo(seg.crossCoord - capHalf, seg.from);
          ctx.lineTo(seg.crossCoord + capHalf, seg.from);
          ctx.moveTo(seg.crossCoord - capHalf, seg.to);
          ctx.lineTo(seg.crossCoord + capHalf, seg.to);
        }
        ctx.stroke();

        // Draw numeric pill centered on each spacing segment
        const midMain = (seg.from + seg.to) / 2;
        const cx = indicator.axis === 'x' ? midMain : seg.crossCoord;
        const cy = indicator.axis === 'x' ? seg.crossCoord : midMain;
        const measured = ctx.measureText(label).width;
        const pillW = Math.max(measured + pillPadX * 2, 20 * inv);
        const rx = cx - pillW / 2;
        const ry = cy - pillH / 2;

        ctx.fillStyle = accentHex;
        ctx.beginPath();
        if (typeof ctx.roundRect === 'function') {
          ctx.roundRect(rx, ry, pillW, pillH, pillR);
        } else {
          ctx.rect(rx, ry, pillW, pillH);
        }
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, cx, cy + 0.5 * inv);
      }
    }
  }

  ctx.restore();
}

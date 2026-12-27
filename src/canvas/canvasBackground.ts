import type { CanvasGridStyle } from '../types/excalidraw';
import { computeAdaptiveGridStep } from '../utils/viewportZoom';

export interface DrawCanvasGridParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  dpr: number;
  scrollX: number;
  scrollY: number;
  zoom: number;
  gridSize: number;
  gridStyle: CanvasGridStyle;
  theme: 'light' | 'dark';
  mode: 'sketch' | 'workshop';
}

/**
 * Draws DPR-snapped adaptive canvas grids (dots, blueprint, grid, isometric)
 * using restrained neutral monochrome strokes so canvas tools stay readable and calm.
 */
export function drawCanvasGrid({
  ctx,
  width,
  height,
  dpr,
  scrollX,
  scrollY,
  zoom,
  gridSize,
  gridStyle,
  theme,
  mode,
}: DrawCanvasGridParams): void {
  if (gridStyle === 'none') return;
  const isSketch = mode === 'sketch';
  const lod = computeAdaptiveGridStep(gridSize || 20, zoom);
  const gs = lod.minorStepPx;
  const majorGs = lod.majorStepPx;
  const offX = ((scrollX % gs) + gs) % gs;
  const offY = ((scrollY % gs) + gs) % gs;
  const snapHair = (v: number) => (Math.round(v * dpr) + 0.5) / dpr;

  if (gridStyle === 'dots') {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (isSketch ? 0.68 : 0.78) * lod.minorAlphaScale);
    ctx.fillStyle = theme === 'dark' ? 'rgba(226, 232, 240, 0.16)' : 'rgba(24, 26, 31, 0.16)';
    const dotR = zoom >= 2 ? 1.15 : 0.9;
    for (let x = offX; x < width; x += gs) {
      for (let y = offY; y < height; y += gs) {
        ctx.beginPath();
        ctx.arc(x, y, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    return;
  }

  if (gridStyle === 'blueprint') {
    ctx.save();
    ctx.globalAlpha = Math.min(1, 0.85 * lod.minorAlphaScale);
    ctx.strokeStyle =
      theme === 'dark' ? 'rgba(127, 161, 232, 0.09)' : 'rgba(47, 75, 140, 0.075)';
    ctx.lineWidth = 1 / dpr;
    ctx.beginPath();
    for (let x = offX; x < width; x += gs) {
      const sx = snapHair(x);
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, height);
    }
    for (let y = offY; y < height; y += gs) {
      const sy = snapHair(y);
      ctx.moveTo(0, sy);
      ctx.lineTo(width, sy);
    }
    ctx.stroke();

    const mOffX = ((scrollX % majorGs) + majorGs) % majorGs;
    const mOffY = ((scrollY % majorGs) + majorGs) % majorGs;
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle =
      theme === 'dark' ? 'rgba(127, 161, 232, 0.18)' : 'rgba(47, 75, 140, 0.14)';
    ctx.beginPath();
    for (let x = mOffX; x < width; x += majorGs) {
      const sx = snapHair(x);
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, height);
    }
    for (let y = mOffY; y < height; y += majorGs) {
      const sy = snapHair(y);
      ctx.moveTo(0, sy);
      ctx.lineTo(width, sy);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (gridStyle === 'grid') {
    ctx.save();
    ctx.globalAlpha = Math.min(1, (isSketch ? 0.85 : 0.65) * lod.minorAlphaScale);
    ctx.strokeStyle =
      theme === 'dark' ? 'rgba(148, 163, 184, 0.06)' : 'rgba(15, 23, 42, 0.04)';
    ctx.lineWidth = 1 / dpr;
    ctx.beginPath();
    for (let x = offX; x < width; x += gs) {
      const sx = snapHair(x);
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, height);
    }
    for (let y = offY; y < height; y += gs) {
      const sy = snapHair(y);
      ctx.moveTo(0, sy);
      ctx.lineTo(width, sy);
    }
    ctx.stroke();

    const mOffX = ((scrollX % majorGs) + majorGs) % majorGs;
    const mOffY = ((scrollY % majorGs) + majorGs) % majorGs;
    ctx.globalAlpha = 0.9;
    ctx.strokeStyle =
      theme === 'dark' ? 'rgba(148, 163, 184, 0.11)' : 'rgba(15, 23, 42, 0.075)';
    ctx.beginPath();
    for (let x = mOffX; x < width; x += majorGs) {
      const sx = snapHair(x);
      ctx.moveTo(sx, 0);
      ctx.lineTo(sx, height);
    }
    for (let y = mOffY; y < height; y += majorGs) {
      const sy = snapHair(y);
      ctx.moveTo(0, sy);
      ctx.lineTo(width, sy);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (gridStyle === 'isometric') {
    const isoStep = Math.max(20, gs * 1.45);
    const slope = Math.tan(Math.PI / 6);
    ctx.save();
    ctx.strokeStyle = theme === 'dark' ? 'rgba(241,243,246,0.065)' : 'rgba(20,23,26,0.065)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const diagSpan = width + height / slope;
    const isoOff = (((scrollX + scrollY) % isoStep) + isoStep) % isoStep;
    for (let x = -height / slope + isoOff; x < diagSpan; x += isoStep) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x + height / slope, height);
      ctx.moveTo(x, height);
      ctx.lineTo(x + height / slope, 0);
    }
    ctx.stroke();
    ctx.restore();
  }
}

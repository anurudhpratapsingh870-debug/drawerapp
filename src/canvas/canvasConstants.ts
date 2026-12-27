import type { CanvasGridStyle } from '../types/excalidraw';
import {
  CALM_CANVAS_BACKGROUNDS,
  CALM_STROKE_SWATCHES,
  CALM_SURFACE_SWATCHES,
  STUDIO_CALM_ACCENTS,
} from '../../packages/canvas-engine/src/index';

export const STROKE_COLORS: string[] = [...CALM_STROKE_SWATCHES];
export const BG_COLORS: string[] = [...CALM_SURFACE_SWATCHES];
export const CANVAS_BG_SWATCHES: string[] = [...CALM_CANVAS_BACKGROUNDS];
export const GRID_CYCLE: CanvasGridStyle[] = ['grid', 'blueprint', 'dots', 'isometric', 'none'];

export function resolveStudioAccentHex(
  mode: 'pro' | 'sketch' | 'workshop',
  theme: 'light' | 'dark'
): string {
  const key = mode === 'pro' ? 'schema' : mode;
  return STUDIO_CALM_ACCENTS[key][theme];
}
